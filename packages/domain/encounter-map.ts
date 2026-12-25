import { z } from "zod";
import { mapMiniatures, mapSkills } from "./maps.ts";
import type { GmState } from "./gm-session.ts";
const id = z.string().min(1).max(100);
export const atPoint = z.object({
  layer: id,
  x: z.number().finite().nonnegative(),
  y: z.number().finite().nonnegative(),
});
export const placementSchema = z.object({
  id,
  kind: z.enum(["seat", "guest", "npc", "entry"]),
  participant: id.optional(),
  at: atPoint.optional(),
  alias: z.string().trim().min(1).max(80).optional(),
  art: z.enum(mapMiniatures).optional(),
  creature: z.boolean().optional(),
});
export type Placement = z.infer<typeof placementSchema>;
const scope = { id, layer: id, look: id };
export const environmentSchema = z.discriminatedUnion("kind", [
  z.object({ ...scope, kind: z.literal("look") }).strict(),
  z
    .object({
      ...scope,
      kind: z.literal("object"),
      object: id,
      locked: z.boolean().optional(),
      open: z.boolean().optional(),
      armed: z.boolean().optional(),
      discovery: z
        .union([
          z.object({ mode: z.literal("public") }),
          z.object({
            mode: z.enum(["hidden", "mystery"]),
            skill: z.enum(mapSkills),
            dc: z.number().int().min(1).max(60),
            range: z.number().positive().max(120),
          }),
        ])
        .optional(),
    })
    .strict(),
]);
export type EnvironmentChange = z.infer<typeof environmentSchema>;
export const setupSchema = z.object({
  instance: z.string().uuid(),
  placements: z.array(placementSchema).max(100),
  changes: z.array(environmentSchema).max(500),
});
export type EncounterSetup = z.infer<typeof setupSchema>;
export function namedPlan(state: GmState, id: string) {
  const plan =
    state.activeEncounter === id
      ? state
      : state.savedEncounters?.find((p) => p.id === id);
  if (!plan) throw Error("Choose a saved encounter.");
  return plan;
}
// A hazard ID belongs to one plan. Fight IDs also distinguish two copies
// of the same alarm when multiple plans are active.
export function hazardSource(state: GmState, fighter: string) {
  const record = state.battleSource?.participants.find(
    (p) => p.fighter === fighter,
  );
  if (!record) return;
  const entry = state.battle?.fighters.find((f) => f.id === fighter);
  if (entry && (entry.kind === "simple" || entry.kind === "complex"))
    return { plan: record.plan, hazard: record.participant };
}
export function hazardCredited(state: GmState, fighter: string) {
  const ref = hazardSource(state, fighter);
  const plan = ref ? namedPlan(state, ref.plan) : state;
  return plan.hazards.some(
    (h) => h.id === (ref?.hazard ?? fighter) && h.credited,
  );
}
export function planLinks(state: GmState) {
  const result = new Map<string, string | undefined>();
  if (state.activeEncounter)
    result.set(state.activeEncounter, state.mapSetupId);
  for (const plan of state.savedEncounters ?? [])
    result.set(plan.id, plan.mapSetupId);
  return result;
}
