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
export type Spawn = Pick<
  MapToken,
  "kind" | "name" | "seat" | "reserve" | "npc" | "art"
>;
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

export const mapSizes = {
  Small: { width: 16, height: 10 },
  Medium: { width: 32, height: 24 },
  Large: { width: 48, height: 36 },
};

export function blankMap(): MapPlan {
  return {
    name: "New map",
    ...mapSizes.Medium,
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

export function* stroke(from: Point, to: Point, shape: Stroke) {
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

// Objects are unique per tile and look. A token needs its own identity since
// several tokens can share a tile, including one with an object underneath.
export type MapPick = Point & { tokenId?: string };

export function pickKey(p: MapPick) {
  return p.tokenId ?? tileKey(p);
}

export function itemsIn(
  look: MapLook,
  tokens: MapToken[],
  from: Point,
  to = from,
): MapPick[] {
  const cells = Array.from(stroke(from, to, "Area"));
  const keys = new Set(cells.map(tileKey));
  // The last token in drawing order is on top.
  const hits: MapPick[] = tokens
    .filter((t) => keys.has(tileKey(t)))
    .reverse()
    .map((t) => ({ ...center(t), tokenId: t.id }));
  for (const cell of cells)
    if (look.tiles[tileKey(cell)]?.object) hits.push(center(cell));
  return hits;
}

function clearObject(look: MapLook, key: string) {
  const tile = look.tiles[key];
  if (tile.floor) delete tile.object;
  else delete look.tiles[key];
}

export function deleteSelection(
  plan: MapPlan,
  look: MapLook,
  selection: MapPick[],
) {
  const selected = new Set(selection.map(pickKey));
  plan.tokens = plan.tokens.filter((t) => !selected.has(t.id));
  for (const item of selection)
    if (!item.tokenId) clearObject(look, tileKey(item));
}

// A return is identified by both endpoints. Other one-way passages may land
// on this tile and must keep their own destinations.
function returnLinks(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  key: string,
  destination: MapPosition,
) {
  const target = plan.layers.find((l) => l.id === destination.layer)!;
  const landing = tileKey(destination);
  const returns: MapPosition[] = [];
  for (const v of target === layer ? [look] : target.looks) {
    const back = v.tiles[landing]?.object?.destination;
    if (back?.layer === layer.id && tileKey(back) === key) returns.push(back);
  }
  if (returns.length && target !== layer) {
    const shared = layer.looks.find((other) => {
      const end = other.tiles[key]?.object?.destination;
      return (
        other !== look && end?.layer === target.id && tileKey(end) === landing
      );
    });
    if (shared)
      throw Error(
        `This link shares its return with “${shared.name}”. Remove that copy first or move the other end.`,
      );
  }
  return returns;
}

export function moveSelection(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  selection: MapPick[],
  from: Point,
  to: Point,
) {
  const dx = Math.floor(to.x) - Math.floor(from.x),
    dy = Math.floor(to.y) - Math.floor(from.y);
  const selected = new Set(selection.map(pickKey));
  const occupied = new Set(
    plan.tokens
      .filter((t) => t.layer === layer.id && !selected.has(t.id))
      .map(tileKey),
  );
  const moves: { key: string; target: string; object: MapObject }[] = [];
  const returns: MapPosition[] = [];
  const moved = selection.map((item) => {
    const next = { ...item, x: item.x + dx, y: item.y + dy };
    if (
      next.x < 0 ||
      next.y < 0 ||
      next.x >= plan.width ||
      next.y >= plan.height
    )
      throw Error("Keep the whole selection inside the map.");
    const key = tileKey(item),
      target = tileKey(next),
      tile = look.tiles[target];
    if (occupied.has(target) || (tile?.object && !selected.has(target)))
      throw Error(
        "Move to a clear tile. Another object or token is in the way.",
      );
    const object = item.tokenId ? undefined : look.tiles[key]?.object;
    if (tile?.floor === "void" && (item.tokenId || object?.destination))
      throw Error("Tokens and links need solid ground.");
    if (object) moves.push({ key, target, object });
    const dest = object?.destination;
    if (dest) {
      const back = returnLinks(plan, layer, look, key, dest);
      if (dest.layer === layer.id && tileKey(dest) === target && !back.length)
        throw Error("Keep the link separate from its landing.");
      returns.push(...back);
    }
    return next;
  });
  // Validate the complete drag before changing any tiles. Removing all
  // originals first allows a wall to move one tile along its own length.
  for (const move of moves) clearObject(look, move.key);
  for (const move of moves)
    (look.tiles[move.target] ??= {}).object = move.object;
  for (const t of plan.tokens)
    if (selected.has(t.id)) {
      t.x += dx;
      t.y += dy;
    }
  for (const back of returns) {
    back.x += dx;
    back.y += dy;
  }
  return moved;
}

export function minimumMapSize(plan: MapPlan) {
  let width = 4,
    height = 4;
  function include(p: Point) {
    width = Math.max(width, Math.floor(p.x) + 1);
    height = Math.max(height, Math.floor(p.y) + 1);
  }
  plan.tokens.forEach(include);
  for (const layer of plan.layers)
    for (const look of layer.looks)
      for (const [key, tile] of Object.entries(look.tiles)) {
        const [x, y] = key.split(",").map(Number);
        include({ x, y });
        if (tile.object?.destination) include(tile.object.destination);
      }
  return { width, height };
}

export function validMapSize(width: number, height: number) {
  return [width, height].every((n) => Number.isInteger(n) && n >= 4 && n <= 48);
}

export function fitsMap(plan: MapPlan, width: number, height: number) {
  if (!validMapSize(width, height)) return false;
  const min = minimumMapSize(plan);
  return width >= min.width && height >= min.height;
}

// Resizing keeps the northwest corner fixed. A link can be cut at either
// end, including a one-way destination on a different layer.
function* clippedTiles(plan: MapPlan, width: number, height: number) {
  for (const layer of plan.layers)
    for (const look of layer.looks)
      for (const [key, tile] of Object.entries(look.tiles)) {
        const [x, y] = key.split(",").map(Number);
        const outside = x >= width || y >= height;
        const end = tile.object?.destination;
        if (outside || (end && (end.x >= width || end.y >= height)))
          yield { look, key, tile, outside };
      }
}

export function mapCrop(plan: MapPlan, width: number, height: number) {
  const loss = { floors: 0, objects: 0, links: 0, tokens: 0 };
  for (const { tile, outside } of clippedTiles(plan, width, height)) {
    if (outside && tile.floor) loss.floors++;
    if (tile.object?.destination) loss.links++;
    else if (tile.object) loss.objects++;
  }
  loss.tokens = plan.tokens.filter((t) => t.x >= width || t.y >= height).length;
  return loss;
}

export function resizeMap(
  plan: MapPlan,
  width: number,
  height: number,
  allowCrop = false,
) {
  if (!validMapSize(width, height))
    throw Error("Use 4 to 48 columns and rows.");
  if (!allowCrop && !fitsMap(plan, width, height))
    throw Error("Confirm the crop before resizing.");
  if (allowCrop) {
    for (const { look, key, outside } of clippedTiles(plan, width, height)) {
      if (outside) delete look.tiles[key];
      else clearObject(look, key);
    }
    plan.tokens = plan.tokens.filter((t) => t.x < width && t.y < height);
  }
  plan.width = width;
  plan.height = height;
}

export function archiveExample(party: Seat[]): MapPlan {
  const plan = blankMap(),
    hall = plan.layers[0],
    vault = newLayer("Flooded vault");
  Object.assign(plan, mapSizes.Small, { name: "The Sunken Archive" });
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
