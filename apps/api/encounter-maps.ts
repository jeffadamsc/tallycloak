import { changeEnvironment } from "../../packages/domain/map-environment.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { Store } from "../../packages/storage/store.ts";
import {
  namedPlan,
  setupSchema,
  planLinks,
  type EncounterSetup,
} from "../../packages/domain/encounter-map.ts";
import type { GmState, PartyMember } from "../../packages/domain/gm-session.ts";
import { readLocation } from "./map-instances.ts";
import { AccountError } from "./accounts.ts";
export function setupPlacements(store: Store) {
  store.db.exec(`CREATE TABLE IF NOT EXISTS encounter_setups(
 campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 id TEXT PRIMARY KEY, instance TEXT NOT NULL REFERENCES map_instances(id),setup TEXT NOT NULL)`);
}
import { importBoard } from "./map-legacy.ts";
import { legacyRef } from "./map-schema.ts";
export const saveSetupSchema = z.object({
  importFrom: z
    .object({
      source: legacyRef,
      links: z.array(z.string().min(1).max(100).nullable()).max(100),
    })
    .optional(),
  action: z.literal("saveSetup"),
  id: z.string().uuid(),
  revision: z.number().int().nonnegative(),
  plan: z.string().min(1).max(100),
  setup: setupSchema.nullable(),
  reserveEdits: z
    .array(z.object({ participant: z.string(), reserve: z.boolean() }))
    .max(500)
    .default([]),
});
export function readSetup(
  store: Store,
  campaign: string,
  plan: string,
): EncounterSetup | null {
  const row = store.db
    .prepare("SELECT state FROM gm_sessions WHERE campaign=?")
    .get(campaign);
  if (!row) throw Error("Save an encounter first.");
  const { mapSetupId } = namedPlan(JSON.parse(String(row.state)), plan);
  if (!mapSetupId) return null;
  const ref = store.db
    .prepare("SELECT setup FROM encounter_setups WHERE campaign=? AND id=?")
    .get(campaign, mapSetupId);
  if (!ref) throw new AccountError(409, "Encounter setup unavailable.");
  return setupSchema.parse(JSON.parse(String(ref.setup)));
}
export function checkLinks(before: GmState, next: GmState) {
  const prior = planLinks(before);
  if (!next.activeEncounter && next.mapSetupId)
    throw Error("Save an encounter first.");
  for (const [id, ref] of planLinks(next)) {
    if (
      prior.has(id) ? prior.get(id) !== ref : ref && ref !== before.mapSetupId
    )
      throw Error("Use Map setup to change placements.");
  }
}
export function protectOccurrences(
  store: Store,
  id: string,
  before: GmState,
  next: GmState,
) {
  const refs = planLinks(next);
  for (const [plan, old] of planLinks(before)) {
    const ref = refs.get(plan);
    if (!old || old === ref) continue;
    const removed = store.db
      .prepare(
        `SELECT 1 FROM encounter_setups s JOIN map_cast c ON s.instance=c.instance, json_each(c.data) o WHERE s.campaign=? AND s.id=? AND json_extract(o.value,'$.plan')=? AND json_extract(o.value,'$.status')!='completed' AND NOT EXISTS (SELECT 1 FROM encounter_setups n WHERE n.campaign=s.campaign AND n.id=? AND n.instance=s.instance)`,
      )
      .get(id, old, plan, ref ?? null);
    if (removed)
      throw Error(
        "Complete the encounter at its location before removing the setup.",
      );
  }
}
export function saveSetup(
  store: Store,
  state: GmState,
  party: PartyMember[],
  op: z.infer<typeof saveSetupSchema>,
) {
  if (state.activeEncounter !== op.plan)
    throw Error("Open this encounter first.");
  const next = structuredClone(state);
  let setup = op.setup;
  let edits = op.reserveEdits;
  if (op.importFrom) {
    const { source, links } = op.importFrom;
    const { instance, placements } = importBoard(store, op.id, source, op.plan);
    if (links.length !== placements.length)
      throw Error("Link or omit each figure.");
    const imported: EncounterSetup = { instance, changes: [], placements: [] };
    edits = [];
    placements.forEach((token, i) => {
      const participant = links[i];
      if (!participant) return;
      const { x, y, layer, art } = token;
      const player = token.kind === "player";
      imported.placements.push({
        id: randomUUID(),
        at: { x, y, layer },
        art,
        participant,
        kind: player ? "seat" : "npc",
        alias: player ? undefined : token.name,
        creature: token.kind === "creature",
      });
      if (!player && !state.slots.find((s) => s.id === participant)?.minion)
        edits.push({ participant, reserve: token.reserve });
    });
    setup = setupSchema.parse(imported);
  }
  delete next.mapSetupId;
  if (!setup) return next;
  const { plan } = readLocation(store, op.id, setup.instance).run;
  changeEnvironment({ plan, checks: [] }, setup.changes);
  const included = (id: string) =>
    !state.slots.some((s) => s.id === id && s.absent);
  const npc = (id: string) =>
    state.npcs.some((n) => n.id === id) &&
    state.slots.some((s) => s.id === id && !s.absent);
  const ids = new Set<string>(),
    actors = new Set<string>();
  for (const p of setup.placements) {
    const key = p.participant;
    if (ids.has(p.id) || (key && actors.has(key)))
      throw Error("Place each participant only once.");
    ids.add(p.id);
    if (p.kind === "entry") {
      if (key || !p.at) throw Error("Choose an empty entry point.");
    } else {
      if (
        !key ||
        !included(key) ||
        !(p.kind === "npc"
          ? npc(key)
          : p.kind === "seat"
            ? party.some((m) => m.id === key)
            : state.guests.some((g) => g.id === key))
      )
        throw Error("Choose a participant in this encounter.");
      actors.add(key);
    }
    const at = p.at;
    if (
      at &&
      (!plan.layers.some((l) => l.id === at.layer) ||
        at.x >= plan.width ||
        at.y >= plan.height)
    )
      throw Error("Choose a point inside this location.");
  }
  for (const edit of edits) {
    const slot = next.slots.find((s) => s.id === edit.participant);
    if (!slot || !npc(slot.id) || slot.minion)
      throw Error("Choose an independent NPC.");
    slot.reserve = edit.reserve;
  }
  next.mapSetupId = randomUUID();
  store.db
    .prepare("INSERT INTO encounter_setups VALUES(?,?,?,?)")
    .run(op.id, next.mapSetupId, setup.instance, JSON.stringify(setup));
  return next;
}
