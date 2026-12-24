import {
  type MapFloor,
  type MapKind,
  type MapLayer,
  type MapLook,
  type MapObject,
  type MapPlan,
  type MapPosition,
  type MapToken,
  type Point,
} from "../../packages/domain/maps.ts";

export type Seat = { id: string; name: string };
export type Spawn = Pick<MapToken, "kind" | "name" | "seat" | "reserve">;
export type Stroke = "Line" | "Area" | "Outline";
export type Brush =
  | { floor: MapFloor }
  | { object: MapObject }
  | { erase: "Object" | "Floor" | "Tokens" | "Everything" };

export function newLayer(name: string): MapLayer {
  const look = { id: crypto.randomUUID(), name: "Base", tiles: {} };
  return {
    id: crypto.randomUUID(),
    name,
    theme: "Dungeon",
    looks: [look],
    active: look.id,
  };
}

export function blankMap(): MapPlan {
  return {
    name: "New map",
    width: 16,
    height: 10,
    feet: 5,
    sight: 60,
    layers: [newLayer("Ground floor")],
    tokens: [],
  };
}

export function objectPreset(kind: MapKind): MapObject {
  return {
    id: crypto.randomUUID(),
    kind,
    name: kind.charAt(0).toUpperCase() + kind.slice(1),
    passage:
      kind === "fence" || kind === "boulder"
        ? "climb"
        : kind === "pit"
          ? "leap"
          : [
                "wall",
                "door",
                "crate",
                "tree",
                "pillar",
                "table",
                "statue",
              ].includes(kind)
            ? "blocked"
            : "free",
    opaque: ["wall", "door", "boulder", "tree", "pillar"].includes(kind),
    hidden: false,
  };
}

export function tileKey(p: Point) {
  return Math.floor(p.x) + "," + Math.floor(p.y);
}

export function center(p: Point) {
  return { x: Math.floor(p.x) + 0.5, y: Math.floor(p.y) + 0.5 };
}

function* stroke(from: Point, to: Point, shape: Stroke) {
  const ax = Math.floor(from.x),
    ay = Math.floor(from.y),
    bx = Math.floor(to.x),
    by = Math.floor(to.y);
  if (shape === "Line") {
    const steps = Math.max(Math.abs(ax - bx), Math.abs(ay - by));
    yield { x: ax, y: ay };
    for (let i = 1; i <= steps; i++)
      yield {
        x: Math.round(ax + ((bx - ax) * i) / steps),
        y: Math.round(ay + ((by - ay) * i) / steps),
      };
  } else {
    for (let y = Math.min(ay, by); y <= Math.max(ay, by); y++)
      for (let x = Math.min(ax, bx); x <= Math.max(ax, bx); x++)
        if (shape === "Area" || x === ax || x === bx || y === ay || y === by)
          yield { x, y };
  }
}

// Each command operates on an editor draft. One drag is one undo step.
export function paint(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  brush: Brush,
  from: Point,
  to: Point,
  shape: Stroke,
) {
  for (const point of stroke(from, to, shape)) {
    const key = tileKey(point),
      tile = look.tiles[key] ?? {};
    if ("floor" in brush) tile.floor = brush.floor;
    else if ("object" in brush)
      tile.object = { ...brush.object, id: crypto.randomUUID() };
    else {
      if (brush.erase === "Everything" || brush.erase === "Object")
        delete tile.object;
      if (brush.erase === "Everything" || brush.erase === "Floor")
        delete tile.floor;
      if (brush.erase === "Everything" || brush.erase === "Tokens")
        plan.tokens = plan.tokens.filter(
          (t) => t.layer !== layer.id || tileKey(t) !== key,
        );
    }
    if (tile.floor || tile.object) look.tiles[key] = tile;
    else delete look.tiles[key];
  }
}

export function placeSpawn(plan: MapPlan, at: MapPosition, spawn: Spawn) {
  const previous = spawn.seat && plan.tokens.find((t) => t.seat === spawn.seat);
  if (previous) Object.assign(previous, at, spawn);
  else {
    if (plan.tokens.length >= 100)
      throw Error("Remove a token first. Maps hold up to 100 tokens.");
    plan.tokens.push({ id: crypto.randomUUID(), ...at, ...spawn });
  }
}

export function placeLink(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  at: Point,
  object: MapObject,
  destination: MapPosition,
  paired: boolean,
) {
  const target = plan.layers.find((l) => l.id === destination.layer)!;
  const landing =
    target === layer ? look : target.looks.find((v) => v.id === target.active)!;
  const tile = landing.tiles[tileKey(destination)];
  if (target === layer && tileKey(at) === tileKey(destination))
    throw Error("Choose a different landing tile.");
  if (tile?.floor === "void" || (tile?.object && paired))
    throw Error("Choose a clear landing tile for this link.");
  paint(
    plan,
    layer,
    look,
    { object: { ...object, destination } },
    at,
    at,
    "Line",
  );
  if (paired)
    paint(
      plan,
      target,
      landing,
      {
        object: { ...object, destination: { layer: layer.id, ...center(at) } },
      },
      destination,
      destination,
      "Line",
    );
}

export function fitsMap(plan: MapPlan, width: number, height: number) {
  const inside = (point: Point) => point.x < width && point.y < height;
  return (
    plan.tokens.every(inside) &&
    plan.layers.every((l) =>
      l.looks.every((v) =>
        Object.entries(v.tiles).every(([key, tile]) => {
          const [x, y] = key.split(",").map(Number);
          return (
            inside({ x, y }) &&
            (!tile.object?.destination || inside(tile.object.destination))
          );
        }),
      ),
    )
  );
}

export function archiveExample(party: Seat[]): MapPlan {
  const plan = blankMap(),
    hall = plan.layers[0],
    vault = newLayer("Flooded vault");
  plan.name = "The Sunken Archive";
  hall.name = "Hall of echoes";
  hall.theme = "Palace";
  vault.theme = "Crypt";
  plan.layers.push(vault);
  const illusion = hall.looks[0],
    cellar = vault.looks[0];
  illusion.name = "False wall";
  const wall = { object: objectPreset("wall") };
  for (const l of plan.layers)
    paint(
      plan,
      l,
      l.looks[0],
      wall,
      { x: 0, y: 0 },
      { x: 15, y: 9 },
      "Outline",
    );
  paint(plan, hall, illusion, wall, { x: 4, y: 1 }, { x: 4, y: 8 }, "Line");
  paint(
    plan,
    hall,
    illusion,
    { floor: "marble" },
    { x: 1, y: 4 },
    { x: 14, y: 5 },
    "Area",
  );
  for (const y of [2, 7]) {
    for (const x of [6, 9, 12])
      illusion.tiles[x + "," + y] = { object: objectPreset("pillar") };
    paint(
      plan,
      vault,
      cellar,
      { floor: "water" },
      { x: 1, y },
      { x: 14, y },
      "Area",
    );
  }
  illusion.tiles["3,4"].object = {
    ...objectPreset("rune"),
    name: "Silver inscription",
    hidden: true,
    skill: "Perception",
    dc: 1,
    range: 10,
    clue: "The center wall casts no shadow.",
  };
  illusion.tiles["4,4"].object = objectPreset("door");
  illusion.tiles["7,4"].object = {
    ...objectPreset("statue"),
    name: "Warden of the tide",
    skill: "Arcana",
    dc: 15,
    range: 15,
    clue: "The vault opens at low tide.",
  };
  placeLink(
    plan,
    hall,
    illusion,
    { x: 13, y: 4 },
    objectPreset("stairs"),
    { layer: vault.id, x: 13.5, y: 4.5 },
    true,
  );
  const truth = structuredClone(illusion);
  truth.id = crypto.randomUUID();
  truth.name = "Illusion broken";
  hall.looks.push(truth);
  paint(plan, hall, illusion, wall, { x: 9, y: 3 }, { x: 9, y: 6 }, "Line");
  cellar.tiles["3,4"] = {
    object: { ...objectPreset("chest"), name: "Pearl coffer", locked: true },
  };
  cellar.tiles["6,4"] = { object: objectPreset("pit") };
  cellar.tiles["10,5"] = { object: objectPreset("lever") };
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
    { kind: "npc", name: "Archivist", reserve: false },
  );
  placeSpawn(
    plan,
    { layer: vault.id, x: 8.5, y: 4.5 },
    { kind: "creature", name: "Vault sentinel", reserve: true },
  );
  return plan;
}
