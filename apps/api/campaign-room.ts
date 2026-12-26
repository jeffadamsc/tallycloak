import { randomUUID } from "node:crypto";
import { z } from "zod";
import { die } from "../../packages/domain/dice.ts";
import { skillCheck, stats } from "../../packages/domain/engine.ts";
import { validSkill } from "../../packages/domain/progression.ts";
import type { Store } from "../../packages/storage/store.ts";
import { AccountError } from "./accounts.ts";
import { campaignMap } from "./maps.ts";
import { playerSeat } from "./participation.ts";

// A chat seat has exactly the lifetime of a character selection. Materialize
// the audience when speaking, so returning to a scene cannot reveal a clue.
export function setupRooms(store: Store) {
  store.db.exec(`
  CREATE TABLE IF NOT EXISTS campaign_rooms(
    campaign TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
    revision INTEGER NOT NULL, phase TEXT NOT NULL, notes TEXT NOT NULL, away TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS room_posts(
    seq INTEGER PRIMARY KEY, campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    author TEXT NOT NULL, client TEXT NOT NULL, name TEXT NOT NULL, message TEXT NOT NULL,
    audience TEXT NOT NULL, recipient TEXT, reply INTEGER, UNIQUE(campaign,author,client), UNIQUE(campaign,author,reply));
  CREATE INDEX IF NOT EXISTS room_history ON room_posts(campaign,seq);
  CREATE TABLE IF NOT EXISTS room_checks(
    id TEXT PRIMARY KEY, campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    seat TEXT NOT NULL REFERENCES encounter_seats(id) ON DELETE CASCADE, body TEXT NOT NULL);
  CREATE INDEX IF NOT EXISTS room_requests ON room_checks(campaign,seat);
  CREATE TABLE IF NOT EXISTS room_agents(
    campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE, seat TEXT NOT NULL,
    status TEXT NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(campaign,seat));
  CREATE TEMP TABLE IF NOT EXISTS room_typing(
    campaign TEXT NOT NULL, seat TEXT NOT NULL, expires INTEGER NOT NULL, PRIMARY KEY(campaign,seat));
  `);
}
const uuid = z.string().uuid();
const seat = z.string().regex(/^[0-9a-f]{32}$/);
const address = z.union([seat, z.literal("gm")]);
const revision = z.number().int().nonnegative();
const phase = z.enum(["opening", "play", "epilogue", "complete"]);
const text = z.string().trim().min(1).max(3000);
const checkRequest = z.object({
  seat,
  skill: z
    .string()
    .trim()
    .max(100)
    .refine((s) => s === "Perception" || validSkill(s)),
  secret: z.boolean(),
  intent: text.max(400),
  stakes: text.max(400),
});
const mapAction = z.discriminatedUnion("action", [
  z.object({ action: z.enum(["pause", "resume"]), revision }),
  z.object({
    action: z.literal("showInstance"),
    instance: uuid,
    visit: revision,
    revision,
    entry: z.unknown().optional(),
  }),
  z.object({
    action: z.literal("order"),
    revision,
    order: z
      .object({
        action: z.enum([
          "placeNpc",
          "place",
          "withdraw",
          "spawn",
          "requestCheck",
          "cancelCheck",
          "ruleCheck",
        ]),
      })
      .passthrough(),
  }),
]);
const direction = z
  .object({
    phase: phase.optional(),
    notes: z.string().trim().max(8000).optional(),
    away: z.array(seat).optional(),
    request: checkRequest.optional(),
    rule: z.object({ id: uuid, ruling: text.max(500).nullable() }).optional(),
    map: mapAction.optional(),
  })
  .strict();
const common = { id: uuid, actor: uuid.optional() };
const status = z.enum([
  "ready",
  "generating",
  "timed out",
  "retrying",
  "manual handoff",
  "disconnected",
]);
const opSchema = z.discriminatedUnion("action", [
  z.object({ ...common, action: z.literal("read") }),
  z.object({ ...common, action: z.literal("status"), status, as: address }),
  z.object({
    ...common,
    action: z.literal("typing"),
    as: address,
    active: z.boolean(),
  }),
  z.object({
    ...common,
    action: z.literal("retry"),
    as: address,
    seat: address,
    seq: revision,
  }),
  z.object({
    ...common,
    action: z.literal("post"),
    as: address,
    key: uuid,
    revision,
    reply: revision.optional(),
    message: text.optional(),
    to: z.union([address, z.literal("table")]).optional(),
    direct: direction.optional(),
  }),
  z.object({
    ...common,
    actor: uuid,
    action: z.literal("roll"),
    check: uuid,
    original: z
      .object({
        die: z.number().int().min(1).max(20),
        modifier: z.number().int().min(-100).max(200),
      })
      .optional(),
  }),
]);
type Check = z.infer<typeof checkRequest> & {
  id: string;
  sent?: boolean;
  roll?: { die: number; modifier: number; total: number };
  ruling?: string;
  cancelled?: boolean;
};
type Phase = z.infer<typeof phase>;
type Post = {
  seq: number;
  author: string;
  name: string;
  message: string;
  recipient: string | null;
  reply: number | null;
};
// Only the GM's queued receipt needs a link to its check. Keep the link
// out of witnessed messages, including the public consequence.
type Pending = Post & { checkId?: string | null };
export type Room = {
  as: string;
  revision: number;
  phase: Phase;
  notes?: string;
  seats: {
    id: string;
    name: string;
    present: boolean;
    status?: string;
    typing?: boolean;
  }[];
  retry?: { seat: string; seq: number };
  messages: Post[];
  checks: Check[];
  pending?: Pending;
};
function stale(): never {
  throw new AccountError(
    409,
    "The scene or party changed. Refresh the chat before continuing.",
  );
}
function agentStatus(agent: Record<string, unknown>, now: number) {
  return Number(agent.updated) < now - 30000
    ? "disconnected"
    : agent.status === "retry requested"
      ? "retrying"
      : String(agent.status);
}

// Approved players can check the destination before they build. No character
// names, chat, check results or selection identifiers cross this boundary.
export function roomReadiness(store: Store, body: unknown, now = Date.now()) {
  const { id } = z.object({ id: uuid }).parse(body);
  const campaign = store.db
    .prepare(
      `SELECT level FROM campaigns c WHERE c.id=? AND (c.gm=? OR EXISTS(
   SELECT 1 FROM campaign_members m WHERE m.campaign=c.id AND m.active=1 AND m.player=?))`,
    )
    .get(id, store.owner, store.owner);
  if (!campaign)
    throw new AccountError(
      403,
      "Wait for campaign approval before checking the room.",
    );
  const agents = store.db
    .prepare(
      `SELECT seat,status,updated FROM room_agents a WHERE a.campaign=? AND
   (a.seat='gm' OR EXISTS(SELECT 1 FROM encounter_seats s JOIN campaign_members m ON m.id=s.member
   WHERE s.id=a.seat AND m.campaign=a.campaign AND m.active=1))`,
    )
    .all(id);
  const gm = agents.find((a) => a.seat === "gm");
  const companions = agents.filter((a) => a.seat !== "gm");
  return {
    level: Number(campaign.level),
    gm: gm ? agentStatus(gm, now) : "manual",
    companions: companions.length,
    connected: companions.filter(
      (a) => !["disconnected", "manual handoff"].includes(agentStatus(a, now)),
    ).length,
  };
}
export type Readiness = ReturnType<typeof roomReadiness>;
export function campaignRoom(
  store: Store,
  body: unknown,
  now = Date.now(),
): Room {
  const op = opSchema.parse(body);
  const { db } = store;
  const id = op.id;
  return store.write(() => {
    const me = op.actor ? playerSeat(store, id, op.actor).id : "gm";
    const gm = me === "gm";
    if (
      gm &&
      !db
        .prepare("SELECT 1 FROM campaigns WHERE id=? AND gm=?")
        .get(id, store.owner)
    )
      throw new AccountError(403, "Only the campaign GM can direct play.");
    if ("as" in op && op.as !== me) stale();
    const row = db
      .prepare("SELECT * FROM campaign_rooms WHERE campaign=?")
      .get(id);
    let version = Number(row?.revision ?? 0);
    let stage = (row?.phase ?? "opening") as Phase;
    let notes = String(row?.notes ?? "");
    let away: string[] = JSON.parse(String(row?.away ?? "[]"));
    const party = db
      .prepare(
        `SELECT s.id,m.player,m.actor FROM encounter_seats s JOIN campaign_members m ON s.member=m.id
   WHERE m.campaign=? AND m.active=1 ORDER BY m.rowid`,
      )
      .all(id)
      .map((m) => ({
        id: String(m.id),
        name: store.forOwner(String(m.player)).characterSummary(String(m.actor))
          .name,
      }));
    const people = [{ id: "gm", name: "GM" }, ...party];
    const present = (key: string) =>
      people.some((p) => p.id === key) && !away.includes(key);
    const name = people.find((p) => p.id === me)!.name;
    const checks = db
      .prepare(
        `SELECT body FROM room_checks WHERE campaign=? AND (? OR seat=?)
     AND (json_extract(body,'$.ruling') IS NULL AND json_extract(body,'$.cancelled') IS NULL OR rowid IN
     (SELECT rowid FROM room_checks WHERE campaign=? AND (? OR seat=?) ORDER BY rowid DESC LIMIT 20)) ORDER BY rowid DESC`,
      )
      .all(id, +gm, me, id, +gm, me)
      .map((r) => JSON.parse(String(r.body)) as Check);
    function save(check: Check) {
      db.prepare(
        "INSERT INTO room_checks VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body",
      ).run(check.id, id, check.seat, JSON.stringify(check));
    }
    // A recipient is a cue for a reply. Normal speech is audible to everyone
    // present. Roll receipts are private between the roller and the GM.
    function post(
      key: string,
      message: string,
      audience: string[],
      recipient?: string,
      reply?: number,
    ) {
      db.prepare(
        `INSERT INTO room_posts(campaign,author,client,name,message,audience,recipient,reply) VALUES(?,?,?,?,?,?,?,?)`,
      ).run(
        id,
        me,
        key,
        name,
        message,
        JSON.stringify(audience),
        recipient ?? null,
        reply ?? null,
      );
    }
    const next = (recipient = me) =>
      db
        .prepare(
          `SELECT seq,author,name,message,recipient,reply,
       CASE WHEN p.client LIKE 'check:%' THEN substr(p.client,7) END AS checkId
     FROM room_posts p
     WHERE campaign=? AND (recipient=? OR (?='gm' AND recipient='table' AND author<>'gm'))
       AND (p.client NOT LIKE 'check:%' OR EXISTS(
         SELECT 1 FROM room_checks c WHERE c.id=substr(p.client,7)
           AND json_extract(c.body,'$.ruling') IS NULL AND json_extract(c.body,'$.cancelled') IS NULL))
       AND NOT EXISTS(
       SELECT 1 FROM room_posts r WHERE r.campaign=p.campaign AND r.author=? AND r.reply=p.seq)
       ORDER BY seq LIMIT 1`,
        )
        .get(id, recipient, recipient, recipient) as Pending | undefined;
    const canRetry = (key: string) => {
      if (!present(me) || !present(key) || stage === "complete") return;
      const pending = next(key);
      if (pending?.author === me) return { seat: key, seq: pending.seq };
    };
    if (op.action === "retry") {
      if (canRetry(op.seat)?.seq !== op.seq) stale();
      const result = db
        .prepare(
          `UPDATE room_agents SET status='retry requested'
        WHERE campaign=? AND seat=? AND status='manual handoff' AND updated>=?`,
        )
        .run(id, op.seat, now - 30000);
      if (!result.changes) stale();
    }
    if (op.action === "typing") {
      if (!present(me) || stage === "complete") stale();
      db.prepare(
        "DELETE FROM room_typing WHERE expires<=? OR (campaign=? AND seat=?)",
      ).run(now, id, me);
      if (op.active)
        db.prepare("INSERT INTO room_typing VALUES(?,?,?)").run(
          id,
          me,
          now + 6500,
        );
    }
    if (op.action === "status") {
      // A heartbeat already in flight must not erase the player's retry.
      db.prepare(
        `INSERT INTO room_agents VALUES(?,?,?,?) ON CONFLICT(campaign,seat)
       DO UPDATE SET status=CASE WHEN room_agents.status='retry requested' AND excluded.status='manual handoff'
         THEN room_agents.status ELSE excluded.status END,updated=excluded.updated`,
      ).run(id, me, op.status, now);
    }
    if (op.action === "roll") {
      const c = checks.find((x) => x.id === op.check);
      if (!c || c.cancelled) stale();
      if (!c.roll) {
        if (!present(me) || stage === "complete") stale();
        if (c.secret && op.original)
          throw new AccountError(400, "Only the GM receives a secret roll.");
        let result = op.original;
        if (!result) {
          const { state } = store.view(op.actor);
          const modifier = (
            c.skill === "Perception"
              ? stats(state, c.skill)
              : skillCheck(state, c.skill)
          )?.total;
          if (modifier == null)
            throw new AccountError(
              400,
              "No sheet modifier. Agree on an open roll with the GM.",
            );
          result = { die: die(20), modifier };
        }
        c.roll = { ...result, total: result.die + result.modifier };
        save(c);
        post("check:" + c.id, c.skill + " sent for a ruling.", [me], "gm");
      }
    }
    if (
      op.action === "post" &&
      !db
        .prepare(
          "SELECT 1 FROM room_posts WHERE campaign=? AND author=? AND client=?",
        )
        .get(id, me, op.key)
    ) {
      if (!gm && op.direct)
        throw new AccountError(403, "Only the GM can direct a scene.");
      if (!present(me) || op.revision !== version || stage === "complete")
        stale();
      const d = op.direct;
      const pending = next();
      if (op.reply !== undefined && op.reply !== pending?.seq) stale();
      if (d?.away) {
        if (d.away.some((key) => !party.some((p) => p.id === key))) stale();
        away = d.away;
      }
      if (op.to && op.to !== "table" && (!present(op.to) || op.to === me))
        stale();
      if (d?.request) {
        if (
          !present(d.request.seat) ||
          checks.filter((c) => !c.ruling && !c.cancelled).length >= 20
        )
          stale();
        const c = { ...d.request, id: randomUUID() };
        save(c);
        checks.unshift(c);
      }
      if (d?.rule) {
        const c = checks.find((x) => x.id === d.rule!.id);
        if (!c || c.cancelled || c.ruling) stale();
        if (d.rule.ruling === null) c.cancelled = true;
        else {
          if (!c.roll) stale();
          c.ruling = d.rule.ruling;
        }
        save(c);
      }
      if (d?.map) campaignMap(store, { ...d.map, id });
      if (d) {
        stage = d.phase ?? stage;
        notes = d.notes ?? notes;
        if (
          stage === "complete" &&
          (!op.message || checks.some((c) => !c.ruling && !c.cancelled))
        )
          throw new AccountError(
            409,
            "Resolve or cancel outstanding checks and give the party a closing message.",
          );
        db.prepare(
          `INSERT INTO campaign_rooms VALUES(?,?,?,?,?) ON CONFLICT(campaign)
         DO UPDATE SET revision=excluded.revision,phase=excluded.phase,notes=excluded.notes,away=excluded.away`,
        ).run(id, ++version, stage, notes, JSON.stringify(away));
      }
      if (!op.message && !d) throw new AccountError(400, "Write a message.");
      db.prepare(
        "DELETE FROM room_typing WHERE campaign=? AND (seat=? OR ?)",
      ).run(id, me, +(!!d?.away || stage === "complete"));
      const audience = op.message
        ? party.filter((p) => present(p.id)).map((p) => p.id)
        : [];
      post(
        op.key,
        op.message ?? "",
        audience,
        op.to ?? (gm || op.reply !== undefined ? undefined : "gm"),
        op.reply ?? (op.message ? pending?.seq : undefined),
      );
    }
    const agents = db
      .prepare("SELECT * FROM room_agents WHERE campaign=?")
      .all(id);
    const typing = new Set(
      present(me) && stage !== "complete"
        ? db
            .prepare(
              "SELECT seat FROM room_typing WHERE campaign=? AND expires>?",
            )
            .all(id, now)
            .map((t) => String(t.seat))
        : [],
    );
    const seats = people.map((p) => {
      const agent = agents.find((a) => a.seat === p.id);
      return {
        ...p,
        present: present(p.id),
        ...(p.id !== me &&
          present(p.id) &&
          typing.has(p.id) && { typing: true }),
        status: agent ? agentStatus(agent, now) : undefined,
      };
    });
    const messages = (
      db
        .prepare(
          `SELECT seq,author,name,message,recipient,reply FROM room_posts
     WHERE campaign=? AND message<>'' AND (? OR EXISTS(SELECT 1 FROM json_each(audience) WHERE value=?))
     ORDER BY seq DESC LIMIT 100`,
        )
        .all(id, +gm, me) as Post[]
    ).reverse();
    return {
      as: me,
      revision: version,
      phase: stage,
      ...(gm && { notes }),
      seats,
      retry: seats
        .filter((s) => s.status === "manual handoff")
        .map((s) => canRetry(s.id))
        .find(Boolean),
      messages,
      checks: checks.map((c) =>
        !gm && c.secret ? { ...c, roll: undefined, sent: !!c.roll } : c,
      ),
      pending: present(me) && stage !== "complete" ? next() : undefined,
    };
  });
}
