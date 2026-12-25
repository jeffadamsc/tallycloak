import { objectLabel, propsByKind } from "../../packages/domain/map-props.ts";
import {
  footprint,
  isLarge,
  layerTiles,
  objectOrigin,
  occupiedTiles,
  type MapFloor,
  type MapKind,
  type LinkDirection,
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
  const ground = newLayer("Ground floor");
  return {
    name: "New map",
    ...mapSizes.Medium,
    feet: 5,
    sight: 60,
    layers: [ground],
    groundLayer: ground.id,
    tokens: [],
  };
}

// The saved order is bottom to top. All floor pickers show the roof first.
export function highestFirst(layers: MapLayer[]) {
  return layers.slice().reverse();
}

export function groundFloor(plan: MapPlan) {
  // Older maps had no ground ID. Resolve it once when opening the editor.
  return (
    plan.layers.find((l) => l.id === plan.groundLayer) ??
    plan.layers.find((l) => l.name === "Ground floor") ??
    plan.layers.find(
      (l) => l.id === plan.tokens.find((t) => t.kind === "player")?.layer,
    ) ??
    plan.layers[0]
  );
}

export function adjacentFloor(
  layers: MapLayer[],
  current: MapLayer,
  direction: LinkDirection,
): MapLayer | undefined {
  const index = layers.indexOf(current);
  if (index === -1) throw Error("Choose a layer on this map.");
  return layers[index + (direction === "up" ? 1 : -1)];
}

export function addFloor(
  plan: MapPlan,
  current: MapLayer,
  direction: LinkDirection,
) {
  const { layers } = plan;
  if (layers.length >= 8) throw Error("A map can have up to 8 layers.");
  if (adjacentFloor(layers, current, direction))
    throw Error("Select the highest or lowest floor to extend the map.");
  const base = direction === "up" ? "Upper floor" : "Lower floor";
  const ground = groundFloor(plan);
  const zero = layers.indexOf(ground);
  let distance = direction === "up" ? layers.length - zero : zero + 1;
  let name = distance === 1 ? base : base + " " + distance;
  while (layers.some((l) => l.name === name)) name = base + " " + ++distance;
  const layer = newLayer(name);
  layer.theme = current.theme;
  plan.groundLayer = ground.id;
  if (direction === "up") layers.push(layer);
  else layers.unshift(layer);
  return layer;
}

export function objectPreset(kind: MapKind): MapObject {
  const prop =
    kind === "wall" || kind === "stairs" || kind === "rope"
      ? undefined
      : propsByKind.get(kind);
  const label = objectLabel(kind);
  return {
    id: crypto.randomUUID(),
    kind,
    name: label[0].toUpperCase() + label.slice(1),
    passage: prop?.passage ?? (kind === "wall" ? "blocked" : "free"),
    opaque: prop?.opaque ?? kind === "wall",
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

// A sized brush stamps one object. Dragging positions it before release.
export function setObjectSize(
  plan: MapPlan,
  look: MapLook,
  at: Point,
  object: MapObject,
) {
  const key = tileKey(at);
  const tiles = occupiedTiles(look);
  for (const p of footprint(at, object)) {
    if (p.x < 0 || p.y < 0 || p.x >= plan.width || p.y >= plan.height)
      throw Error("Keep the entire object inside the map.");
    const existing = tiles[tileKey(p)]?.object;
    if (existing && existing.id !== object.id)
      throw Error("Choose clear tiles for the entire object.");
  }
  (look.tiles[key] ??= {}).object = object;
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
  if ("object" in brush && isLarge(brush.object)) {
    setObjectSize(plan, look, to, { ...brush.object, id: crypto.randomUUID() });
    return;
  }
  const occupied = occupiedTiles(look);
  for (const point of stroke(from, to, shape)) {
    const key = tileKey(point);
    const cell = occupied[key];
    if (cell?.object && isLarge(cell.object) && !("floor" in brush)) {
      const origin = tileKey(objectOrigin(point, cell));
      if ("object" in brush)
        throw Error("Move or erase the large object first.");
      if (
        (brush.erase === "Object" || brush.erase === "Everything") &&
        look.tiles[origin]?.object
      )
        clearObject(look, origin);
    }
    const tile = look.tiles[key] ?? {};
    if ("floor" in brush) tile.floor = brush.floor;
    else if ("object" in brush) {
      removeAlignedReturns(plan, layer, look, key);
      tile.object = { ...brush.object, id: crypto.randomUUID() };
    } else {
      if (brush.erase === "Everything" || brush.erase === "Object") {
        removeAlignedReturns(plan, layer, look, key);
        delete tile.object;
      }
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

// Links use layer and tile coordinates, not look IDs. A copied look can
// therefore share a return with the original even after other edits.
function linkAt(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  key: string,
  proposed?: MapPosition,
) {
  const object = look.tiles[key]?.object;
  if (!object?.destination) return;
  const destination = proposed ?? object.destination;
  const target = plan.layers.find((l) => l.id === destination.layer)!;
  const landing = tileKey(destination);
  const copies =
    target === layer
      ? []
      : layer.looks.filter((v) => {
          const copy = v.tiles[key]?.object;
          return (
            v !== look &&
            copy?.kind === object.kind &&
            copy.destination?.layer === target.id &&
            tileKey(copy.destination) === landing
          );
        });
  const returns = (target === layer ? [look] : target.looks).filter((v) => {
    const back = v.tiles[landing]?.object;
    return (
      back?.kind === object.kind &&
      back.destination?.layer === layer.id &&
      tileKey(back.destination) === key
    );
  });
  const aligned =
    target !== layer &&
    key === landing &&
    object.kind !== "portal" &&
    returns.length > 0;
  return { object, target, landing, copies, returns, aligned };
}

export function isPairedLink(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  at: Point,
) {
  return !!linkAt(plan, layer, look, tileKey(at))?.returns.length;
}

function removeAlignedReturns(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  key: string,
) {
  const link = linkAt(plan, layer, look, key);
  if (link?.aligned && !link.copies.length)
    for (const v of link.returns) clearObject(v, key);
}

export function removeLook(plan: MapPlan, layer: MapLayer, look: MapLook) {
  if (layer.looks.length <= 1)
    throw Error("Keep at least one look on each layer.");
  for (const key of Object.keys(look.tiles))
    removeAlignedReturns(plan, layer, look, key);
  layer.looks = layer.looks.filter((v) => v !== look);
  if (layer.active === look.id) layer.active = layer.looks[0].id;
  return layer.looks.find((v) => v.id === layer.active)!;
}

function checkLink(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  at: Point,
  destination: MapPosition,
) {
  const target = plan.layers.find((l) => l.id === destination.layer);
  if (
    !target ||
    ![at, destination].every(
      (p) => p.x >= 0 && p.y >= 0 && p.x < plan.width && p.y < plan.height,
    )
  )
    throw Error("Keep both ends of the link inside the map.");
  const landing =
    target === layer ? look : target.looks.find((v) => v.id === target.active)!;
  const key = tileKey(at),
    end = tileKey(destination);
  if (target === layer && key === end)
    throw Error("Choose a different landing tile.");
  if (
    look.tiles[key]?.floor === "void" ||
    landing.tiles[end]?.floor === "void"
  ) {
    const blocked = look.tiles[key]?.floor === "void" ? layer : target;
    throw Error(`Choose a clear tile with solid ground on “${blocked.name}”.`);
  }
  return { target, landing, key, end };
}

function newReturn(object: MapObject, layer: MapLayer, at: Point) {
  return {
    ...object,
    id: crypto.randomUUID(),
    destination: { layer: layer.id, ...center(at) },
  };
}

// A two-way passage already occupies its landing. Give an otherwise
// unsupported one-way landing a floor so the traveller can arrive there.
function supportLanding(
  plan: MapPlan,
  target: MapLayer,
  look: MapLook,
  key: string,
) {
  const tile = layerTiles(plan, target, look)[key];
  if (tile?.solid || tile?.floor === "void")
    (look.tiles[key] ??= {}).floor = "stone";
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
  const { target, landing, key, end } = checkLink(
    plan,
    layer,
    look,
    at,
    destination,
  );
  if (occupiedTiles(look)[key]?.object)
    throw Error("Choose a clear starting tile for this link.");
  if (paired && occupiedTiles(landing)[end]?.object)
    throw Error(
      `Choose a clear landing tile on “${target.name}”. That tile is occupied.`,
    );
  (look.tiles[key] ??= {}).object = {
    ...object,
    id: crypto.randomUUID(),
    destination: { ...destination },
  };
  if (paired) (landing.tiles[end] ??= {}).object = newReturn(object, layer, at);
  else supportLanding(plan, target, landing, end);
}

function sharedReturn(copy: MapLook) {
  return Error(
    `This link shares its return with “${copy.name}”. Remove that copy first or move the other end.`,
  );
}

export function retargetLink(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  at: Point,
  destination: MapPosition,
  paired: boolean,
) {
  const { target, landing, key, end } = checkLink(
    plan,
    layer,
    look,
    at,
    destination,
  );
  const old = linkAt(plan, layer, look, key);
  if (!old) throw Error("Select a link first.");
  const same = old.target === target && old.landing === end;
  const next = same ? old : linkAt(plan, layer, look, key, destination)!;
  const shared = old.copies.length > 0 && old.returns.length > 0;
  if (same && shared && !paired) throw sharedReturn(old.copies[0]);
  // A copy can rejoin an existing pair. Never claim an unrelated one-way
  // passage just because it happens to lead back to the selected tile.
  if (
    (!same && next.returns.length && (!paired || !next.copies.length)) ||
    (paired &&
      occupiedTiles(landing)[end]?.object &&
      !next.returns.includes(landing))
  )
    throw Error(
      `Choose a clear landing tile on “${target.name}”. That tile is occupied.`,
    );

  // Keep each return's own properties when changing tiles on the same
  // layer. When switching layers, carry the starting look's return over.
  const replacements = new Map<MapLook, MapObject>();
  if (paired && !next.returns.length) {
    if (old.target === target && !shared)
      for (const v of old.returns)
        replacements.set(v, v.tiles[old.landing].object!);
    if (!replacements.size) {
      const primary =
        old.returns.find((v) => v.id === old.target.active) ?? old.returns[0];
      const back = primary?.tiles[old.landing].object;
      const replacement = back
        ? structuredClone(back)
        : newReturn(old.object, layer, at);
      if (shared) replacement.id = crypto.randomUUID();
      replacements.set(landing, replacement);
    }
    for (const v of replacements.keys()) {
      const tile = occupiedTiles(v)[end];
      if (tile?.floor === "void" || tile?.object)
        throw Error(
          `Choose a clear landing tile for this link in “${v.name}”.`,
        );
    }
  }
  if (!shared && (!same || !paired))
    for (const v of old.returns) clearObject(v, old.landing);
  old.object.destination = { ...destination };
  if (!paired) supportLanding(plan, target, landing, end);
  for (const [v, back] of replacements) (v.tiles[end] ??= {}).object = back;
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
  const occupied = occupiedTiles(look);
  const found = new Set<string>();
  for (const cell of cells) {
    const tile = occupied[tileKey(cell)];
    if (!tile?.object || found.has(tile.object.id)) continue;
    found.add(tile.object.id);
    hits.push(objectOrigin(cell, tile));
  }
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
  const layer = plan.layers.find((l) => l.looks.includes(look))!;
  const selected = new Set(selection.map(pickKey));
  plan.tokens = plan.tokens.filter((t) => !selected.has(t.id));
  for (const item of selection)
    if (!item.tokenId) {
      const key = tileKey(item);
      removeAlignedReturns(plan, layer, look, key);
      clearObject(look, key);
    }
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
  const tiles = occupiedTiles(look);
  const movingObjects = new Set(
    selection.flatMap((p) =>
      p.tokenId ? [] : [look.tiles[tileKey(p)]?.object],
    ),
  );
  const occupied = new Set(
    plan.tokens
      .filter((t) => t.layer === layer.id && !selected.has(t.id))
      .map(tileKey),
  );
  const moves: {
    look: MapLook;
    key: string;
    target: string;
    object: MapObject;
  }[] = [];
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
      tile = tiles[target];
    const object = item.tokenId ? undefined : look.tiles[key]?.object;
    for (const p of footprint(next, object ?? {})) {
      if (p.x >= plan.width || p.y >= plan.height)
        throw Error("Keep the whole selection inside the map.");
      const cell = tileKey(p),
        other = tiles[cell]?.object;
      if (occupied.has(cell) || (other && !movingObjects.has(other)))
        throw Error(
          "Move to a clear tile. Another object or token is in the way.",
        );
    }
    if (tile?.floor === "void" && (item.tokenId || object?.destination))
      throw Error("Tokens and links need solid ground.");
    if (object) moves.push({ look, key, target, object });
    const link = object?.destination && linkAt(plan, layer, look, key);
    if (link?.aligned) {
      if (
        plan.tokens.some(
          (t) => t.layer === link.target.id && tileKey(t) === target,
        )
      )
        throw Error("Move to a clear tile. A token is on the landing.");
      returns.push(link.object.destination!);
      for (const v of [...link.copies, ...link.returns]) {
        const other = v.tiles[key].object!;
        moves.push({ look: v, key, target, object: other });
        returns.push(other.destination!);
      }
    } else if (link) {
      if (link.returns.length && link.copies.length)
        throw sharedReturn(link.copies[0]);
      if (
        link.target === layer &&
        link.landing === target &&
        !link.returns.length
      )
        throw Error("Keep the link separate from its landing.");
      for (const v of link.returns)
        returns.push(v.tiles[link.landing].object!.destination!);
    }
    return next;
  });
  // Validate the complete drag before changing any tiles. Removing all
  // originals first allows a wall to move one tile along its own length.
  const moving = new Set(moves.map((m) => m.object));
  for (const move of moves) {
    if (move.look === look) continue;
    const tile = occupiedTiles(move.look)[move.target];
    if (tile?.floor === "void" || (tile?.object && !moving.has(tile.object)))
      throw Error(`Move to a clear landing tile in “${move.look.name}”.`);
  }
  for (const move of moves) clearObject(move.look, move.key);
  for (const move of moves)
    (move.look.tiles[move.target] ??= {}).object = move.object;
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
        include({
          x: x + (tile.object?.width ?? 1) - 1,
          y: y + (tile.object?.height ?? 1) - 1,
        });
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
        const cut =
          x + (tile.object?.width ?? 1) > width ||
          y + (tile.object?.height ?? 1) > height;
        if (cut || (end && (end.x >= width || end.y >= height)))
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

export const mapEdges = ["top", "right", "bottom", "left"] as const;
export type MapEdge = (typeof mapEdges)[number];

export function growMap(plan: MapPlan, edge: MapEdge, count = 1) {
  const horizontal = edge === "left" || edge === "right";
  const width = plan.width + (horizontal ? count : 0),
    height = plan.height + (horizontal ? 0 : count);
  if (count < 1 || !validMapSize(width, height))
    throw Error("Maps can be up to 48 columns and 48 rows.");
  plan.width = width;
  plan.height = height;
  const dx = edge === "left" ? count : 0,
    dy = edge === "top" ? count : 0;
  if (!dx && !dy) return;
  // A new origin affects all looks and one-way destinations, including
  // landings on a different layer. Preserve sub-tile token positions.
  function shift(p: Point) {
    p.x += dx;
    p.y += dy;
  }
  for (const token of plan.tokens) shift(token);
  for (const layer of plan.layers)
    for (const look of layer.looks) {
      const moved: MapLook["tiles"] = {};
      for (const [key, tile] of Object.entries(look.tiles)) {
        const [x, y] = key.split(",").map(Number);
        moved[x + dx + "," + (y + dy)] = tile;
        if (tile.object?.destination) shift(tile.object.destination);
      }
      look.tiles = moved;
    }
}

export function archiveExample(party: Seat[]): MapPlan {
  const plan = blankMap(),
    hall = plan.layers[0],
    vault = newLayer("Flooded vault");
  Object.assign(plan, mapSizes.Small, { name: "The Sunken Archive" });
  hall.name = "Hall of echoes";
  hall.theme = "Palace";
  vault.theme = "Crypt";
  plan.layers.unshift(vault);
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
