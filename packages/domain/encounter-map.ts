import { z } from "zod";
import { mapMiniatures } from "./maps.ts";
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
export const setupSchema = z.object({
  instance: z.string().uuid(),
  placements: z.array(placementSchema).max(100),
  changes: z.array(z.never()),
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
export function planLinks(state: GmState) {
  const result = new Map<string, string | undefined>();
  if (state.activeEncounter)
    result.set(state.activeEncounter, state.mapSetupId);
  for (const plan of state.savedEncounters ?? [])
    result.set(plan.id, plan.mapSetupId);
  return result;
}
