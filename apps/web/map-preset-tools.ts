import type { MapPreset } from "../../packages/domain/map-presets.ts";
import {
  occupiedTiles,
  type MapFloor,
  type MapKind,
  type MapLayer,
  type MapLook,
  type MapPlan,
  type Point,
} from "../../packages/domain/maps.ts";
import {
  addFloor,
  blankMap,
  center,
  newLayer,
  objectPreset,
  placeLink,
  tileKey,
} from "./map-editor-tools.ts";

const surfaces: Record<string, MapFloor> = {
  "~": "water",
  ":": "dirt",
  _: "wood",
  ",": "grass",
  "=": "stone",
};
const structures: Partial<Record<string, MapKind>> = {
  "#": "wall",
  "+": "door",
  "!": "door",
  "|": "fence",
};

// Compile the chosen layout once, in local coordinates. Both the picker and
// the pointer preview can use the same renderer as the finished board.
export function buildPreset(preset: MapPreset) {
  const { floors } = preset;
  const base = floors.findIndex((f) => f.level === 0);
  const layers = floors.map((f) => newLayer(f.name));
  const width = floors[0].rows[0].length,
    height = floors[0].rows.length;
  const plan: MapPlan = {
    ...blankMap(),
    name: preset.name,
    width,
    height,
    layers,
    groundLayer: layers[base].id,
  };
  const stairs: { index: number; point: Point }[] = [];
  for (const [index, { rows, legend, material, level }] of floors.entries()) {
    if (
      level !== index - base ||
      rows.length !== height ||
      rows.some((row) => row.length !== width)
    )
      throw Error("Check the levels and row lengths in " + preset.name);
    const look = layers[index].looks[0];
    rows.forEach((row, y) =>
      [...row].forEach((symbol, x) => {
        look.tiles[x + "," + y] = { floor: surfaces[symbol] ?? material };
        if (symbol === "^") stairs.push({ index, point: { x, y } });
        else if (symbol !== "." && !surfaces[symbol]) {
          const piece = structures[symbol] ?? legend[symbol];
          if (!piece)
            throw Error("Unknown symbol " + symbol + " in " + preset.name);
          const [kind, w, h] = typeof piece === "string" ? [piece] : piece;
          const object = objectPreset(kind);
          if (w) object.width = w;
          if (h) object.height = h;
          if (symbol === "!") object.locked = true;
          look.tiles[x + "," + y].object = object;
        }
      }),
    );
  }
  for (const { index, point } of stairs) {
    const lower = layers[index],
      upper = layers[index + 1];
    placeLink(
      plan,
      lower,
      lower.looks[0],
      point,
      objectPreset("stairs"),
      { ...center(point), layer: upper.id },
      true,
    );
  }
  return { plan, base };
}
export type BuiltPreset = ReturnType<typeof buildPreset>;

function active(layer: MapLayer) {
  return layer.looks.find((l) => l.id === layer.active)!;
}

// Check all floors, including objects anchored outside the rectangle and
// one-way landings that have no visible return object of their own.
export function presetSite(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  preset: BuiltPreset,
  replaceFloors: boolean,
) {
  const first = plan.layers.indexOf(layer) - preset.base;
  const { width, height, layers } = preset.plan;
  const targets = layers.map((source, i) => {
    const destination: MapLayer | undefined = plan.layers[first + i];
    const occupied = new Set<string>();
    if (destination) {
      const target = destination === layer ? look : active(destination);
      for (const [key, tile] of Object.entries(occupiedTiles(target)))
        if (tile.object || (!replaceFloors && tile.floor)) occupied.add(key);
      for (const token of plan.tokens)
        if (token.layer === destination.id) occupied.add(tileKey(token));
      for (const other of plan.layers)
        for (const version of other.looks)
          for (const { object } of Object.values(version.tiles)) {
            const end = object?.destination;
            if (end?.layer === destination.id) occupied.add(tileKey(end));
          }
    }
    return { source, destination, occupied };
  });
  const added = targets.filter((t) => !t.destination).length;
  function issue(at: Point) {
    if (added + plan.layers.length > 8)
      return "This preset needs more than the map’s eight layers.";
    const left = Math.floor(at.x),
      top = Math.floor(at.y);
    if (
      left < 0 ||
      top < 0 ||
      left + width > plan.width ||
      top + height > plan.height
    )
      return `Allow ${width} × ${height} tiles from the upper-left corner. Move inward or resize the map.`;
    for (const { destination, occupied } of targets) {
      if (!destination || !occupied.size) continue;
      for (let y = top; y < top + height; y++)
        for (let x = left; x < left + width; x++)
          if (occupied.has(x + "," + y))
            return `“${destination.name}” is occupied at tile ${x + 1}, ${y + 1}. Choose a clear area.`;
    }
  }
  return { preset, targets, added, issue };
}
export type PresetSite = ReturnType<typeof presetSite>;

export function placePreset(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  preset: BuiltPreset,
  at: Point,
  replaceFloors = false,
) {
  const { targets, issue } = presetSite(
    plan,
    layer,
    look,
    preset,
    replaceFloors,
  );
  const error = issue(at);
  if (error) throw Error(error);
  const dx = Math.floor(at.x),
    dy = Math.floor(at.y);
  const mapped = new Map<string, MapLayer>();
  function assign(index: number) {
    const { source, destination } = targets[index];
    const below = index < preset.base;
    const target =
      destination ??
      addFloor(
        plan,
        below ? plan.layers[0] : plan.layers.at(-1)!,
        below ? "down" : "up",
      );
    if (!destination && !plan.layers.some((l) => l.name === source.name))
      target.name = source.name;
    mapped.set(source.id, target);
  }
  // Extend from the current floor outwards so a basement never shifts
  // the mapping for a floor that already existed.
  for (let i = preset.base; i < targets.length; i++) assign(i);
  for (let i = preset.base - 1; i >= 0; i--) assign(i);
  for (const { source } of targets) {
    const target = mapped.get(source.id)!;
    const output = target === layer ? look : active(target);
    for (const [key, tile] of Object.entries(source.looks[0].tiles)) {
      const [x, y] = key.split(",").map(Number);
      const copy = structuredClone(tile);
      if (copy.object) {
        copy.object.id = crypto.randomUUID();
        const end = copy.object.destination;
        if (end) {
          end.layer = mapped.get(end.layer)!.id;
          end.x += dx;
          end.y += dy;
        }
      }
      output.tiles[x + dx + "," + (y + dy)] = copy;
    }
  }
}
