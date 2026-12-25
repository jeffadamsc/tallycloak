import { archiveExample as scenery } from "../apps/web/map-editor-tools.ts";
import type {
  MapPlan,
  MapPosition,
  MapToken,
} from "../packages/domain/maps.ts";
export type Seat = { id: string; name: string };
export type Spawn = Pick<
  MapToken,
  "kind" | "name" | "seat" | "reserve" | "npc" | "art"
>;
export function placeSpawn(plan: MapPlan, at: MapPosition, spawn: Spawn) {
  if (spawn.npc && plan.tokens.some((t) => t.npc === spawn.npc))
    throw Error(
      "This NPC is already on the map. Use Select to move the token.",
    );
  const previous = spawn.seat && plan.tokens.find((t) => t.seat === spawn.seat);
  if (previous) Object.assign(previous, at, spawn);
  else {
    if (plan.tokens.length >= 100)
      throw Error("Remove a token first. Maps hold up to 100 tokens.");
    plan.tokens.push({ id: crypto.randomUUID(), ...at, ...spawn });
  }
}

export function archiveExample(party: Seat[]) {
  const plan = scenery(),
    [vault, hall] = plan.layers;
  // First seat faces the inscription. Fill the rest of the entry hall around it.
  const rows = [4, 5, 3, 6, 2, 7, 1, 8];
  for (let i = 0; i < Math.min(16, Math.max(party.length, 1)); i++)
    placeSpawn(
      plan,
      { layer: hall.id, x: i < 8 ? 2.5 : 1.5, y: rows[i % 8] + 0.5 },
      {
        kind: "player",
        name: party[i]?.name.slice(0, 80) || "Player start",
        seat: party[i]?.id,
        reserve: false,
      },
    );
  placeSpawn(
    plan,
    { layer: hall.id, x: 7.5, y: 6.5 },
    { kind: "npc", name: "Archivist", art: "scholar", reserve: false },
  );
  placeSpawn(
    plan,
    { layer: vault.id, x: 8.5, y: 4.5 },
    {
      kind: "creature",
      name: "Vault sentinel",
      art: "clockwork",
      reserve: true,
    },
  );
  return plan;
}
