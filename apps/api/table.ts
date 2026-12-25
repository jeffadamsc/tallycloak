import { randomUUID } from "node:crypto";
import { z } from "zod";
import { die } from "../../packages/domain/dice.ts";
import { initiative } from "../../packages/domain/engine.ts";
import {
  decisionSchema,
  messageSchema,
  offerSchema,
  recordedInitiative,
  statusSchema,
  type TableItem,
  type GmItem,
  type GmMail,
  type PlayerMail,
} from "../../packages/domain/table.ts";
import type { Store, Preview } from "../../packages/storage/store.ts";
import { AccountError } from "./accounts.ts";
import { readGmState } from "./gm-session.ts";
import { playerSeat, seatStamp } from "./participation.ts";

export function setupTable(store: Store) {
  store.db.exec(`
  CREATE TABLE IF NOT EXISTS encounter_messages (
    id TEXT PRIMARY KEY, seat TEXT NOT NULL REFERENCES encounter_seats(id) ON DELETE CASCADE,
    request TEXT NOT NULL, offer INTEGER NOT NULL, body TEXT NOT NULL,
    battle TEXT, round INTEGER, revision INTEGER NOT NULL, status TEXT NOT NULL,
    review TEXT, plan TEXT, UNIQUE(seat,request)
  );
  CREATE INDEX IF NOT EXISTS encounter_mail ON encounter_messages(seat,status);
  `);
}

const activeSeats = `SELECT s.id FROM encounter_seats s JOIN campaign_members m ON m.id=s.member
 WHERE m.campaign=? AND m.active=1`;

// Run in the GM transaction. Ending a battle retires its proposals without
// claiming that the GM accepted them. Undo restores only those auto-closed.
export function onTableChange(
  store: Store,
  campaign: string,
  before: string | undefined,
  after: string | undefined,
  revisionBeingUndone?: number,
) {
  if (before !== after) {
    const update = store.db.prepare(
      `UPDATE encounter_messages SET status=?
       WHERE offer=0 AND status=? AND battle=? AND seat IN (${activeSeats})
       AND json_extract(body, '$.kind')='initiative'`,
    );
    if (before) update.run("closed", "pending", before, campaign);
    if (after && revisionBeingUndone !== undefined)
      update.run("pending", "closed", after, campaign);
  }
  if (revisionBeingUndone === undefined) return;
  store.db
    .prepare(
      `UPDATE encounter_messages SET
    status=CASE WHEN status='confirmed' THEN 'correction' ELSE 'withdrawn' END
    WHERE offer=1 AND status IN ('pending','confirmed') AND revision=? AND seat IN (${activeSeats})`,
    )
    .run(revisionBeingUndone, campaign);
}

const id = z.string().uuid(),
  key = id,
  message = id;
const player = { id, actor: id };
const request = z.discriminatedUnion("action", [
  z.object({ action: z.literal("gmRead"), id }),
  z.object({
    action: z.literal("offer"),
    id,
    key,
    seat: z.string().regex(/^[a-f0-9]{32}$/),
    revision: z.number().int().nonnegative(),
    body: offerSchema,
  }),
  z.object({ action: z.enum(["review", "withdraw", "resolve"]), id, message }),
  z.object({
    action: z.literal("keep"),
    id,
    message,
    revision: z.number().int().nonnegative(),
  }),
  z.object({ action: z.literal("playerRead"), ...player }),
  z.object({
    action: z.literal("decide"),
    ...player,
    key,
    stamp: z.string().length(64),
    body: decisionSchema,
  }),
  z.object({ action: z.enum(["preview", "dismiss"]), ...player, message }),
  z.object({
    action: z.literal("confirm"),
    ...player,
    message,
    key,
    confirm: z.literal(true),
  }),
]);
type Request = z.infer<typeof request>;
type Confirmation = Extract<Request, { action: "confirm" }>;
export type OfferReview = Omit<
  Preview,
  "id" | "origin" | "actor" | "revision"
> & { key: string };

function stale(): never {
  throw new AccountError(409, "The table changed. Refresh and review again.");
}

function messages(store: Store, scope: string, value: string): GmItem[] {
  return store.db
    .prepare(
      `
    SELECT id,seat,body,status,battle,round FROM encounter_messages WHERE rowid IN (
      SELECT rowid FROM encounter_messages WHERE ${scope} AND status IN ('pending','correction')
      UNION
      SELECT * FROM (SELECT rowid FROM encounter_messages WHERE ${scope} ORDER BY rowid DESC LIMIT 30)
    ) ORDER BY rowid DESC
  `,
    )
    .all(value, value)
    .map((row) => ({
      id: String(row.id),
      seat: String(row.seat),
      status: statusSchema.parse(row.status),
      body: messageSchema.parse(JSON.parse(String(row.body))),
      battle: row.battle === null ? null : String(row.battle),
      round: row.round === null ? null : Number(row.round),
    }));
}

function playerItem({ id, status, body, battle }: GmItem): TableItem {
  return {
    id,
    status,
    body,
    ...(body.kind === "initiative" && battle === null && { early: true }),
  };
}

function send(
  store: Store,
  seat: string,
  op: Extract<Request, { action: "offer" | "decide" }>,
) {
  const { db } = store;
  const { revision, state } = readGmState(store, op.id);
  const offer = op.action === "offer";
  if (offer ? op.revision !== revision : op.stamp !== seatStamp(seat, revision))
    stale();
  if (
    db
      .prepare("SELECT 1 FROM encounter_messages WHERE seat=? AND request=?")
      .get(seat, op.key)
  )
    stale();
  if (
    db
      .prepare(
        "SELECT 1 FROM encounter_messages WHERE seat=? AND offer=? AND status='pending' LIMIT 1 OFFSET 19",
      )
      .get(seat, +offer)
  )
    throw new Error("Review pending messages before sending more.");
  let body: TableItem["body"];
  if (!offer && op.body.kind === "initiative") {
    const { skill } = op.body;
    let total = op.body.total;
    if (total === undefined) {
      const check = initiative(store.view(op.actor).state, skill);
      if (!check)
        throw new Error(
          "Enter a physical total for a skill missing from your sheet.",
        );
      total = die(20) + check.total + (op.body.adjustment ?? 0);
    }
    // Share only the chosen skill and total, never the sheet calculation.
    body = messageSchema.parse({
      kind: "initiative",
      skill,
      total,
      rolled: op.body.total === undefined,
    });
  } else body = messageSchema.parse(op.body);
  const item: GmItem = {
    id: randomUUID(),
    seat,
    body,
    status: "pending",
    battle: state.battle?.id ?? null,
    round:
      state.battle?.phase === "initiative"
        ? null
        : (state.battle?.round ?? null),
  };
  // After an undo the state has a new version, but the next undo crosses
  // the most recent remaining save, not that new version.
  const anchor = db
    .prepare(
      "SELECT COALESCE(MAX(revision)+1,0) AS revision FROM gm_undo WHERE campaign=?",
    )
    .get(op.id)!;
  db.prepare(
    `INSERT INTO encounter_messages(id,seat,request,offer,body,battle,round,revision,status)
   VALUES(?,?,?,?,?,?,?,?,?)`,
  ).run(
    item.id,
    seat,
    op.key,
    +offer,
    JSON.stringify(body),
    item.battle,
    item.round,
    anchor.revision,
    item.status,
  );
  return offer ? item : playerItem(item);
}

function gm(store: Store, op: Exclude<Request, { actor: string }>) {
  const { db } = store;
  if (
    !db
      .prepare("SELECT 1 FROM campaigns WHERE id=? AND gm=?")
      .get(op.id, store.owner)
  )
    throw new AccountError(403, "Only the GM can manage this table.");
  if (op.action === "gmRead") {
    const row = db
      .prepare("SELECT revision FROM gm_sessions WHERE campaign=?")
      .get(op.id);
    return {
      revision: Number(row?.revision ?? 0),
      items: messages(store, `seat IN (${activeSeats})`, op.id),
    } satisfies GmMail;
  }
  if (op.action === "offer") {
    if (!db.prepare(activeSeats + " AND s.id=?").get(op.id, op.seat)) stale();
    return send(store, op.seat, op);
  }
  const status = {
    review: "reviewed",
    keep: "reviewed",
    withdraw: "withdrawn",
    resolve: "resolved",
  }[op.action];
  const item = db
    .prepare(
      `UPDATE encounter_messages SET status=? WHERE id=? AND status=? AND offer=? AND seat IN (${activeSeats})
        RETURNING seat,body,battle`,
    )
    .get(
      status,
      op.message,
      op.action === "resolve" ? "correction" : "pending",
      +(op.action === "resolve" || op.action === "withdraw"),
      op.id,
    );
  if (!item) stale();
  if (op.action === "keep") {
    const { revision, state } = readGmState(store, op.id);
    if (
      revision !== op.revision ||
      !recordedInitiative(state.battle, {
        seat: String(item.seat),
        body: messageSchema.parse(JSON.parse(String(item.body))),
        battle: item.battle as string | null,
      })
    )
      stale();
  }
  return {};
}

function offerFor(
  store: Store,
  op: Extract<Request, { message: string; actor: string }>,
) {
  const seat = playerSeat(store, op.id, op.actor);
  const row = store.db
    .prepare(
      "SELECT status,body,review,plan FROM encounter_messages WHERE id=? AND offer=1 AND seat=?",
    )
    .get(op.message, seat.id);
  if (!row) stale();
  return row;
}

function confirm(store: Store, op: Confirmation) {
  const row = offerFor(store, op);
  if (row.review !== op.key) stale();
  if (row.status !== "pending") {
    if (["confirmed", "correction", "resolved"].includes(String(row.status)))
      return store.view(op.actor);
    stale();
  }
  return store.execute(String(row.plan), () => {
    const seat = playerSeat(store, op.id, op.actor);
    if (
      !store.db
        .prepare(
          `UPDATE encounter_messages SET status='confirmed'
        WHERE id=? AND seat=? AND offer=1 AND status='pending' AND review=? AND plan=?`,
        )
        .run(op.message, seat.id, op.key, row.plan).changes
    )
      stale();
  });
}

export function table(store: Store, body: unknown) {
  const op = request.parse(body);
  // execute owns its write transaction and calls the claim inside it.
  if (op.action === "confirm") return confirm(store, op);
  return store.write(() => {
    if (!("actor" in op)) return gm(store, op);
    if (op.action === "playerRead" || op.action === "decide") {
      const seat = playerSeat(store, op.id, op.actor);
      if (op.action === "decide") return send(store, seat.id, op);
      const row = store.db
        .prepare(
          "SELECT revision,json_extract(state,'$.battle.id') AS battle FROM gm_sessions WHERE campaign=?",
        )
        .get(op.id);
      const items = messages(store, "seat=?", seat.id);
      const submitted = items.find(
        (item) =>
          item.battle &&
          item.battle === row?.battle &&
          item.status === "pending" &&
          item.body.kind === "initiative",
      );
      return {
        stamp: seatStamp(seat.id, Number(row?.revision ?? 0)),
        items: items.map(playerItem),
        submitted: submitted?.id,
      } satisfies PlayerMail;
    }
    const row = offerFor(store, op);
    if (row.status !== "pending") stale();
    if (op.action === "dismiss") {
      store.db
        .prepare("UPDATE encounter_messages SET status='dismissed' WHERE id=?")
        .run(op.message);
      if (row.plan) store.cancel(String(row.plan));
      return {};
    }
    const offer = offerSchema.parse(JSON.parse(String(row.body)));
    const plan = store.preview(
      op.actor,
      store.view(op.actor).revision,
      // The public explanation belongs to the message, never to a sheet operation.
      [offer.kind === "xp" ? { kind: "xp", amount: offer.amount } : offer],
      "ui",
    );
    // Never expose the ordinary /confirm key. A new review supersedes the
    // previous one, even when two tabs have opened the same offer.
    const key = randomUUID();
    store.db
      .prepare("UPDATE encounter_messages SET review=?,plan=? WHERE id=?")
      .run(key, plan.id, op.message);
    if (row.plan) store.cancel(String(row.plan));
    return {
      key,
      summary: plan.summary,
      changes: plan.changes,
      warnings: plan.warnings,
      expires: plan.expires,
    } satisfies OfferReview;
  });
}
