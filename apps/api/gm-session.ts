import { createHash } from "node:crypto";
import { z } from "zod";
import type { Store } from "../../packages/storage/store.ts";
import {
  emptySession,
  maxEncounterBytes,
  sessionSchema,
  type GmState,
} from "../../packages/domain/gm-session.ts";
import { retainParticipants } from "../../packages/domain/encounter-book.ts";
import { attendees, setupParticipation } from "./participation.ts";
import { combatStat } from "../../packages/domain/battle.ts";
import { importCombatStats } from "../../packages/domain/combat-stats.ts";
import {
  initiativeProposal,
  messageSchema,
} from "../../packages/domain/table.ts";
import { AccountError } from "./accounts.ts";
import type { onTableChange } from "./table.ts";

const id = z.string().uuid(),
  revision = z.number().int().nonnegative();
const seatId = /^[0-9a-f]{32}$/;
import {
  protectOccurrences,
  saveSetupSchema,
  saveSetup,
  checkLinks,
  readSetup,
} from "./encounter-maps.ts";
import { stageLocation } from "../../packages/domain/location-combat.ts";
import { readLocation } from "./map-instances.ts";
const change = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("stageLocation"),
    id,
    revision,
    instance: id,
    instanceRevision: revision,
    selected: z.array(z.string().min(1).max(100)).min(1).max(500),
  }),
  saveSetupSchema,
  z.object({ action: z.literal("read"), id }),
  z.object({
    action: z.literal("save"),
    id,
    revision,
    reason: z.string().trim().min(1).max(200),
    state: z.unknown(),
  }),
  z.object({ action: z.literal("accept"), id, revision, message: id }),
  z.object({
    action: z.literal("importStats"),
    id,
    revision,
    seat: z.string().regex(seatId),
    values: z.record(combatStat, z.number().int()),
  }),
  z.object({ action: z.literal("undo"), id, revision }),
]);
export type GmSession = {
  party: ReturnType<typeof attendees>;
  revision: number;
  state: GmState;
  undo: string | null;
};
export function setupGmSessions(store: Store) {
  setupParticipation(store);
  store.db.exec(`
 CREATE TABLE IF NOT EXISTS gm_sessions(
  campaign TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL, state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS gm_undo(
  campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  revision INTEGER NOT NULL, reason TEXT NOT NULL, state TEXT NOT NULL,
  PRIMARY KEY(campaign,revision));
 `);
}

// Keep a battle-scoped fingerprint for each deployed seat in this snapshot
// and its bounded undo history. Neither actor IDs nor fingerprints go to the GM.
const stored = sessionSchema.and(
  z.object({
    lineup: z
      .array(z.tuple([z.string().regex(seatId), z.string().length(64)]))
      .max(500)
      .default([]),
  }),
);
function unpack(json: string) {
  const { lineup, ...state } = stored.parse(JSON.parse(json));
  return { state, lineup: new Map(lineup) };
}
function load(store: Store, campaign: string) {
  const row = store.db
    .prepare("SELECT revision,state FROM gm_sessions WHERE campaign=?")
    .get(campaign);
  return row
    ? {
        revision: Number(row.revision),
        ...unpack(String(row.state)),
      }
    : { revision: 0, state: emptySession(), lineup: new Map<string, string>() };
}
export function readGmState(store: Store, campaign: string) {
  const { revision, state } = load(store, campaign);
  return { revision, state };
}

function identity(campaign: string, battle: string, actor: string) {
  return createHash("sha256")
    .update(JSON.stringify([campaign, battle, actor]))
    .digest("hex");
}

function checkLineup(
  campaign: string,
  actors: Map<string, string>,
  prior: ReturnType<typeof load>,
  next: GmState,
) {
  const lineup = new Map<string, string>();
  const battle = next.battle;
  if (!battle) return lineup;
  const retained =
    prior.state.battle?.id === battle.id ? prior.state.battle.fighters : [];
  const deployed = new Set<string>();
  for (const f of battle.fighters) {
    // Guests use UUIDs or local labels. The 32-hex seat namespace is reserved.
    if (f.kind !== "pc" || !seatId.test(f.id)) continue;
    const existing = retained.find(
      (old) => old.kind === "pc" && old.id === f.id,
    );
    const actor = actors.get(f.id);
    if (!actor && !existing)
      throw new AccountError(
        409,
        "Character selection changed. Reload the encounter before deploying the party.",
      );
    const key = actor
      ? identity(campaign, battle.id, actor)
      : prior.lineup.get(f.id);
    if (!key) continue; // A retired seat in a pre-upgrade snapshot.
    if (deployed.has(key))
      throw new AccountError(
        409,
        "A selected character is already in this encounter. Reload the encounter.",
      );
    deployed.add(key);
    lineup.set(f.id, key);
  }
  return lineup;
}
function currentRosters(state: GmState, actors: Map<string, string>) {
  const people = new Set([
    ...actors.keys(),
    ...state.guests.map((g) => g.id),
    ...state.npcs.map((n) => n.id),
  ]);
  // Old unlabelled drafts may have local labels. Retired opaque seats must
  // never supply deployment overrides for a newly selected character.
  return retainParticipants(
    state,
    (id) => people.has(id) || (!state.activeEncounter && !seatId.test(id)),
  );
}

function checkBattleSource(previous: GmState, next: GmState) {
  const source = previous.battleSource;
  if (!next.battle) return !next.battleSource;
  if (!source) return !next.battleSource;
  if (
    next.battle.id !== previous.battle?.id ||
    JSON.stringify(next.battleSource) !== JSON.stringify(source)
  )
    return false;
  const from = new Set(source.participants.map((p) => p.fighter));
  return next.battle.fighters.every((f) => from.has(f.id));
}
function checkPlans(previous: GmState, next: GmState) {
  const saved = next.savedEncounters ?? [];
  if (
    [
      ...next.guests,
      ...next.npcs,
      ...next.hazards,
      ...saved.flatMap((p) => p.hazards),
    ].some((card) => seatId.test(card.id))
  )
    throw new Error("A campaign card cannot use a player seat ID.");
  if (!previous.battle) return;
  const others = previous.savedEncounters ?? [];
  if (
    previous.activeEncounter !== next.activeEncounter ||
    (previous.activeEncounter && previous.scene.name !== next.scene.name) ||
    others.length !== saved.length ||
    others.some(
      (plan, i) =>
        plan.id !== saved[i].id || plan.scene.name !== saved[i].scene.name,
    )
  )
    throw new AccountError(
      409,
      "Finish or cancel the current encounter before changing plans.",
    );
}

function previous(store: Store, campaign: string) {
  return store.db
    .prepare(
      "SELECT revision,reason FROM gm_undo WHERE campaign=? ORDER BY revision DESC LIMIT 1",
    )
    .get(campaign);
}
export function gmSession(
  store: Store,
  body: unknown,
  updateTable: typeof onTableChange,
): GmSession {
  const op = change.parse(body);
  const { db, owner } = store;
  return store.write(() => {
    const campaign = db
      .prepare("SELECT level FROM campaigns WHERE id=? AND gm=?")
      .get(op.id, owner);
    if (!campaign)
      throw new AccountError(403, "Only the GM can manage this encounter.");
    const actors = new Map<string, string>();
    const party = attendees(store, op.id, actors);
    const prior = load(store, op.id);
    const { revision } = prior;
    const state = currentRosters(prior.state, actors);
    function participants(state: GmState, lineup: Map<string, string>) {
      const battle = state.battle;
      if (!battle || battle.phase === "initiative") return party;
      const committed = new Set(
        battle.fighters
          .filter(
            (f) => f.acted || f.delayed || f.out || battle.order.includes(f.id),
          )
          .map((f) => lineup.get(f.id)),
      );
      return party.map((p) =>
        !lineup.has(p.id) &&
        committed.has(identity(op.id, battle.id, actors.get(p.id)!))
          ? { ...p, alreadyFighting: true }
          : p,
      );
    }
    const last = previous(store, op.id);
    if (op.action === "read")
      return {
        party: participants(state, prior.lineup),
        revision,
        state,
        undo: last ? String(last.reason) : null,
      };
    if (op.revision !== revision)
      throw new AccountError(
        409,
        "The encounter changed. Reload the encounter before continuing.",
      );
    let next: GmState;
    let lineup: Map<string, string>;
    if (op.action !== "undo") {
      let reason: string;
      const source = () =>
        state.battleSource?.instance ??
        (state.mapSetupId && state.activeEncounter
          ? readSetup(store, op.id, state.activeEncounter)?.instance
          : undefined);
      if (op.action === "stageLocation") {
        if (source() !== op.instance)
          throw new AccountError(
            409,
            "Combat location changed. Review the lineup.",
          );
        const location = readLocation(store, op.id, op.instance);
        if (location.revision !== op.instanceRevision)
          throw new AccountError(409, "Location changed. Review the lineup.");
        next = stageLocation(
          state,
          location,
          participants(state, prior.lineup),
          Number(campaign.level),
          op.selected,
        );
        reason = state.battle ? "Update reinforcements" : "Start initiative";
      } else if (op.action === "saveSetup") {
        next = saveSetup(store, state, party, op);
        reason = "Save map setup";
      } else if (op.action === "accept") {
        // A seat can disappear or a message can be reviewed without changing
        // the GM revision. Claim the exact proposal alongside the order edit.
        const item = db
          .prepare(
            `UPDATE encounter_messages SET status='reviewed'
          WHERE id=? AND status='pending' AND offer=0
          AND seat IN (SELECT s.id FROM encounter_seats s
            JOIN campaign_members m ON m.id=s.member WHERE m.campaign=? AND m.active=1)
          RETURNING seat,body,battle,round`,
          )
          .get(op.message, op.id);
        const member = party.find((p) => p.id === item?.seat);
        const apply =
          item &&
          member &&
          initiativeProposal(state.battle, {
            id: op.message,
            seat: member.id,
            body: messageSchema.parse(JSON.parse(String(item.body))),
            battle: item.battle as string | null,
            round: item.round as number | null,
            status: "pending",
          });
        if (!apply || !member)
          throw new AccountError(
            409,
            "This initiative roll is no longer available. Refresh the table.",
          );
        next = { ...state, battle: apply() };
        reason = "Accept initiative for " + member.name;
      } else if (op.action === "importStats") {
        // Consent, selection and sheet changes do not bump the GM revision.
        // Check the exact reviewed values inside the same write transaction.
        const member = party.find((p) => p.id === op.seat);
        if (
          !state.battle ||
          !member?.stats ||
          combatStat.options.some(
            (key) =>
              op.values[key] !== undefined &&
              op.values[key] !== member.stats![key],
          )
        )
          throw new AccountError(
            409,
            "Shared stats changed or are unavailable. Refresh shared stats and review again.",
          );
        next = {
          ...state,
          battle: importCombatStats(state.battle, op.seat, op.values),
        };
        reason = "Import combat stats for " + member.name;
      } else {
        next = sessionSchema.parse(op.state);
        checkPlans(state, next);
        if (!checkBattleSource(state, next))
          throw Error("Use the combat lineup to change a battle source.");
        if (next.battle && !state.battle) {
          const instance = source();
          if (
            instance &&
            readLocation(store, op.id, instance).occurrences.some(
              (o) => o.plan === state.activeEncounter && o.status === "active",
            )
          )
            throw new AccountError(409, "Use this location's combat lineup.");
        }
        checkLinks(state, next);
        next = currentRosters(next, actors);
        reason = op.reason;
      }
      lineup = checkLineup(op.id, actors, prior, next);
      db.prepare(
        "INSERT INTO gm_undo(campaign,revision,reason,state) VALUES(?,?,?,?)",
      ).run(
        op.id,
        revision,
        reason,
        JSON.stringify({ ...state, lineup: [...prior.lineup] }),
      );
      db.prepare(
        "DELETE FROM gm_undo WHERE campaign=? AND revision IN (SELECT revision FROM gm_undo WHERE campaign=? ORDER BY revision DESC LIMIT -1 OFFSET 20)",
      ).run(op.id, op.id);
    } else {
      if (!last) throw new Error("No decision left to undo.");
      const undo = db
        .prepare(
          "DELETE FROM gm_undo WHERE campaign=? AND revision=? RETURNING state",
        )
        .get(op.id, last.revision)!;
      ({ state: next, lineup } = unpack(String(undo.state)));
      next = currentRosters(next, actors);
    }
    protectOccurrences(store, op.id, state, next);
    updateTable(
      store,
      op.id,
      state.battle?.id,
      next.battle?.id,
      op.action === "undo" ? Number(last!.revision) + 1 : undefined,
    );
    const json = JSON.stringify({ ...next, lineup: [...lineup] });
    if (Buffer.byteLength(json) > maxEncounterBytes)
      throw new Error(
        "Encounter storage is full. Remove unused templates or old history.",
      );
    // Undo is a new revision. A retry of the original change must still fail.
    db.prepare(
      `INSERT INTO gm_sessions(campaign,revision,state) VALUES(?,?,?)
  ON CONFLICT(campaign) DO UPDATE SET revision=excluded.revision,state=excluded.state`,
    ).run(op.id, revision + 1, json);
    const undo = previous(store, op.id);
    return {
      party: participants(next, lineup),
      state: next,
      revision: revision + 1,
      undo: undo ? String(undo.reason) : null,
    };
  });
}
