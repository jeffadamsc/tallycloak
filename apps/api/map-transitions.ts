import { createHash } from "node:crypto";
import type { z } from "zod";
import type { mapRequest } from "./map-schema.ts";
import type { Store } from "../../packages/storage/store.ts";
import type { MapInstance } from "../../packages/domain/maps.ts";
import {
  previewTransition,
  type Preview,
} from "../../packages/domain/map-transition.ts";
import { readSetup } from "./encounter-maps.ts";
import { readLocation } from "./map-instances.ts";
import { readGmState } from "./gm-session.ts";
import { attendees } from "./participation.ts";
import { AccountError } from "./accounts.ts";
export type Review = Omit<Preview, "next"> & { review: string };
export type Receipt = { requestId: string; revision: number };
type Request = Extract<
  z.infer<typeof mapRequest>,
  { action: "previewTransition" | "confirmTransition" }
>;
function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function stale(): never {
  throw new AccountError(409, "Scene changed. Review the transition again.");
}
// The caller owns the campaign permission check and a single SQLite transaction.
export function transition(
  store: Store,
  op: Request,
  visit: number,
  save: (next: MapInstance) => void,
): Review | Receipt {
  const { db } = store;
  const { id, instance, requestId, command } = op;
  const key = digest(op);
  if (op.action === "confirmTransition") {
    const prior = db
      .prepare(
        "SELECT fingerprint,revision FROM map_receipts WHERE campaign=? AND request=?",
      )
      .get(id, requestId);
    if (prior) {
      if (prior.fingerprint !== key) stale();
      return { requestId, revision: Number(prior.revision) };
    }
  }
  const gm = readGmState(store, id);
  const location = readLocation(store, id, instance);
  if (
    op.visit !== visit ||
    gm.revision !== op.gmRevision ||
    location.revision !== op.instanceRevision
  )
    stale();
  const party = attendees(store, id, new Map()).map(({ id, name, level }) => ({
    id,
    name,
    level,
  }));
  const seats = new Set(party.map((p) => p.id));
  location.run.plan.tokens = location.run.plan.tokens.filter(
    (t) => !t.seat || seats.has(t.seat),
  );
  const setup =
    command.action === "start"
      ? readSetup(store, id, command.plan)
      : location.occurrences.find((o) => o.plan === command.plan)?.setup;
  if (!setup || setup.instance !== instance) stale();
  const { next, changes, issues } = previewTransition(
    location,
    gm.state,
    party,
    setup,
    command,
  );
  const review = digest([
    id,
    requestId,
    visit,
    gm.revision,
    instance,
    location.revision,
    command,
    party,
    changes,
    issues,
    next,
  ]);
  if (op.action === "previewTransition") return { review, issues, changes };
  if (op.review !== review || !next) stale();
  next.revision++;
  save(next);
  db.prepare("INSERT INTO map_receipts VALUES(?,?,?,?)").run(
    id,
    requestId,
    key,
    next.revision,
  );
  return { requestId, revision: next.revision };
}
