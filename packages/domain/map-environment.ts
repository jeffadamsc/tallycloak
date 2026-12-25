import { isDoor, occupiedTiles, type MapRun } from "./maps.ts";
import type { EnvironmentChange } from "./encounter-map.ts";
export function changeEnvironment(
  run: MapRun,
  changes: EnvironmentChange[],
): MapRun {
  const next = structuredClone(run);
  const targets = new Set<string>();
  if (new Set(changes.map((c) => c.id)).size !== changes.length)
    throw Error("Use distinct change IDs.");
  const ordered = [...changes].sort(
    (a, b) => Number(b.kind === "look") - Number(a.kind === "look"),
  );
  for (const c of ordered) {
    const layer = next.plan.layers.find((l) => l.id === c.layer);
    const look = layer?.looks.find((l) => l.id === c.look);
    if (!layer || !look) throw Error("Choose an existing room look.");
    const target = JSON.stringify(
      c.kind === "look" ? [layer.id] : [layer.id, look.id, c.object],
    );
    if (targets.has(target)) throw Error("Combine changes to the same target.");
    targets.add(target);
    if (c.kind === "look") {
      occupiedTiles(look);
      layer.active = look.id;
      continue;
    }
    const o = Object.values(look.tiles).find(
      (t) => t.object?.id === c.object,
    )?.object;
    if (!o) throw Error("Choose an object in this look.");
    if (c.open !== undefined || c.locked !== undefined) {
      if (
        !isDoor(o.kind) &&
        !["chest", "lever", "stairs", "rope", "ladder", "portal"].includes(
          o.kind,
        )
      )
        throw Error("Choose a door, passage, chest or lever.");
      if (c.open !== undefined) o.open = c.open;
      if (c.locked !== undefined) o.locked = c.locked;
      if (o.open && o.locked) throw Error("Close the door before locking it.");
    }
    if (c.armed !== undefined) {
      if (!["trap", "pit", "dart-trap", "trapdoor"].includes(o.kind))
        throw Error("Choose a trap.");
      o.armed = c.armed;
    }
    const d = c.discovery;
    if (d) {
      o.hidden = d.mode === "hidden";
      if (d.mode === "public") {
        delete o.skill;
        delete o.dc;
        delete o.range;
      } else {
        o.skill = d.skill;
        o.dc = d.dc;
        o.range = d.range;
      }
      for (const check of next.checks)
        check.matches = check.matches.filter(
          (m) =>
            m.layer !== layer.id || m.look !== look.id || m.object !== o.id,
        );
    }
  }
  return next;
}
