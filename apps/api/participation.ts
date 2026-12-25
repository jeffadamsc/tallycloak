import { createHash } from "node:crypto";
import { z } from "zod";
import type { Store } from "../../packages/storage/store.ts";
import { stats } from "../../packages/domain/engine.ts";
import { currentMaxHP } from "../../packages/domain/health.ts";
import { playerDisplay } from "../../packages/domain/participation.ts";
import { messageSchema } from "../../packages/domain/table.ts";
import { AccountError } from "./accounts.ts";
import type { PartyMember, GmState } from "../../packages/domain/gm-session.ts";

export function setupParticipation(store: Store) {
  // An opaque seat is valid for exactly one selection. A previously offered
  // reward must not follow a player to their next character.
  store.db.exec(`
 CREATE TABLE IF NOT EXISTS encounter_seats(
 id TEXT PRIMARY KEY, member TEXT NOT NULL UNIQUE REFERENCES campaign_members(id) ON DELETE CASCADE,
 shared INTEGER NOT NULL DEFAULT 0);
 INSERT OR IGNORE INTO encounter_seats(id,member)
 SELECT lower(hex(randomblob(16))),id FROM campaign_members WHERE actor IS NOT NULL AND active=1;
 CREATE TRIGGER IF NOT EXISTS encounter_selection AFTER UPDATE OF actor ON campaign_members
 WHEN OLD.actor IS NOT NEW.actor
 BEGIN
 DELETE FROM encounter_seats WHERE member=NEW.id;
 INSERT INTO encounter_seats(id,member) SELECT lower(hex(randomblob(16))),NEW.id WHERE NEW.actor IS NOT NULL AND NEW.active=1;
 END;
 `);
}
const seats = `SELECT s.id,s.shared,m.actor,m.player FROM encounter_seats s
 JOIN campaign_members m ON m.id=s.member WHERE m.campaign=? AND m.active=1`;

// Sharing follows a single selection. Decisions also require the exact
// revision used to build the player's displayed encounter.
export function seatStamp(seat: string, scope: number | "selection") {
  return createHash("sha256")
    .update(seat + ":" + scope)
    .digest("hex");
}

export function playerSeat(store: Store, id: string, actor: string) {
  const seat = store.db.prepare(seats + " AND m.player=?").get(id, store.owner);
  if (
    !seat &&
    !store.db
      .prepare(
        "SELECT 1 FROM campaign_members WHERE campaign=? AND player=? AND active=1",
      )
      .get(id, store.owner)
  )
    throw new AccountError(403, "Join the campaign to participate.");
  if (!seat || seat.actor !== actor)
    throw new AccountError(
      409,
      "Character selection changed. Refresh campaigns.",
    );
  return { id: String(seat.id), shared: !!seat.shared };
}

export function attendees(
  store: Store,
  id: string,
  actors: Map<string, string>,
): PartyMember[] {
  return store.db
    .prepare(seats + " ORDER BY m.rowid")
    .all(id)
    .map((row) => {
      const own = store.forOwner(String(row.player));
      const actor = String(row.actor);
      actors.set(String(row.id), actor);
      const { name, level, backstory } = own.characterSummary(actor);
      const member = {
        id: String(row.id),
        name,
        level,
        ...(backstory && { backstory }),
      };
      if (!row.shared) return member;
      const { state } = own.view(actor);
      return {
        ...member,
        stats: {
          hp: state.hp,
          maxHp: currentMaxHP(state),
          tempHp: state.temp,
          ac: stats(state, "AC").total ?? undefined,
          perception: stats(state, "Perception").total ?? undefined,
          fortitude: stats(state, "Fortitude").total ?? undefined,
          reflex: stats(state, "Reflex").total ?? undefined,
          will: stats(state, "Will").total ?? undefined,
          speed: stats(state, "Speed").total ?? undefined,
        },
      };
    });
}
const common = { id: z.string().uuid(), actor: z.string().uuid() };

// Resolve an accepted roll from the owner's message, even after it leaves
// recent history. Never use a GM-entered number as the player's receipt.
function initiativeReceipt(store: Store, state: GmState, seat: string) {
  const battle = state.battle;
  const actor = battle?.fighters.find((f) => f.id === seat);
  if (!battle || !actor?.initiativeMessage) return;
  const row = store.db
    .prepare(
      "SELECT body FROM encounter_messages WHERE id=? AND seat=? AND battle=? AND status='reviewed'",
    )
    .get(actor.initiativeMessage, seat, battle.id);
  if (!row) return;
  const body = messageSchema.parse(JSON.parse(String(row.body)));
  if (
    body.kind === "initiative" &&
    body.total === actor.initiative &&
    body.skill === actor.skill
  )
    return { id: actor.initiativeMessage, body };
}

const opSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("project"), id: common.id }),
  z.object({ action: z.literal("read"), ...common }),
  z.object({
    action: z.literal("share"),
    enabled: z.boolean(),
    selection: z.string().length(64),
    ...common,
  }),
]);
export function participation(
  store: Store,
  body: unknown,
  read: (
    store: Store,
    campaign: string,
  ) => { state: GmState; revision: number },
) {
  const op = opSchema.parse(body);
  if (op.action === "project") {
    if (
      !store.db
        .prepare("SELECT 1 FROM campaigns WHERE id=? AND gm=?")
        .get(op.id, store.owner)
    )
      throw new AccountError(403, "Only the GM can open the table display.");
    return playerDisplay(read(store, op.id).state);
  }
  return store.write(() => {
    const seat = playerSeat(store, op.id, op.actor);
    const selection = seatStamp(seat.id, "selection");
    if (op.action === "share") {
      if (op.selection !== selection)
        throw new AccountError(
          409,
          "Character selection changed. Refresh campaigns.",
        );
      store.db
        .prepare("UPDATE encounter_seats SET shared=? WHERE id=?")
        .run(+op.enabled, seat.id);
      seat.shared = op.enabled;
    }
    const { state, revision } = read(store, op.id);
    const display = playerDisplay(state, seat.id);
    return {
      shared: seat.shared,
      selection,
      stamp: seatStamp(seat.id, revision),
      display,
      accepted: display.battle?.order.some((row) => row.initiativeRecorded)
        ? initiativeReceipt(store, state, seat.id)
        : undefined,
    };
  });
}
export type Participation = Extract<
  ReturnType<typeof participation>,
  { shared: boolean }
>;
