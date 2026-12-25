import { blankMap, objectPreset } from "../apps/web/map-editor-tools.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import { createEncounter } from "../packages/domain/encounter-book.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import type { MapInstance } from "../packages/domain/maps.ts";
import type { EncounterSetup } from "../packages/domain/encounter-map.ts";
export function bank() {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0],
    door = objectPreset("door");
  look.tiles["8,4"] = { object: door };
  const location: MapInstance = {
    name: "Bank",
    id: crypto.randomUUID(),
    revision: 1,
    paused: false,
    run: { plan, checks: [] },
    occurrences: [],
  };
  const at = (x: number) => ({ layer: layer.id, x, y: 4.5 });
  const party = [{ id: "a".repeat(32), name: "PC", level: 5 }];
  const initial = emptySession();
  initial.npcs = ["guard", "one", "two", "three"].map((id) =>
    createNpc("guard", 3, id, id),
  );
  initial.guests = [{ id: "guest", name: "Guest", level: 5 }];
  const day = createEncounter(initial, "Day");
  day.slots = [planSlot({ id: "guard" })];
  const night = createEncounter(day, "Night");
  night.slots = [planSlot({ id: "guard", side: "neutral" })];
  const state = createEncounter(night, "Heist");
  state.slots = initial.npcs
    .slice(1)
    .map((n) => planSlot({ id: n.id, reserve: true }));
  const shifts = [day, night, state].map((s) => s.activeEncounter!);
  const savedSeat = party[0].id;
  const setup = (index: number): EncounterSetup => ({
    instance: location.id,
    placements:
      index === 2
        ? ["one", "two", "three"].map((participant, i) => ({
            id: participant,
            participant,
            kind: "npc",
            at: i === 0 ? at(6) : undefined,
          }))
        : [
            {
              kind: "npc",
              id: "guard",
              participant: "guard",
              at: at(index + 2),
              alias: index ? "Porter" : "Bank guard",
            },
            {
              kind: "seat",
              id: "pc",
              participant: savedSeat,
              at: at(index + 4),
            },
            { kind: "guest", id: "paper", participant: "guest", at: at(7) },
          ],
    changes:
      index === 2
        ? []
        : [
            {
              kind: "object",
              id: "lock",
              object: door.id,
              layer: layer.id,
              look: look.id,
              locked: !!index,
              open: false,
            },
          ],
  });
  return { location, state, party, at, shifts, setup };
}
