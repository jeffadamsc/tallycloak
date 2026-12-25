import { propsByKind, type propFacings } from "./map-props.ts";
import type { MapMiniature } from "./map-miniatures.ts";
export {
  mapMiniatures,
  miniatureGroups,
  type MapMiniature,
} from "./map-miniatures.ts";

export const mapThemes = [
  "Dungeon",
  "Forest",
  "Tavern",
  "Coast",
  "Desert",
  "Tundra",
  "Volcano",
  "Marsh",
  "Crypt",
  "Palace",
  "Underdark",
  "Meadow",
] as const;
export type MapTheme = (typeof mapThemes)[number];
export const mapFloors = [
  "stone",
  "wood",
  "grass",
  "sand",
  "water",
  "ice",
  "lava",
  "mud",
  "marble",
  "dirt",
  "roof",
  "void",
] as const;
export type MapFloor = (typeof mapFloors)[number]; // void impassable
export const mapKinds = [
  "wall",
  "stairs",
  "rope",
  ...propsByKind.keys(),
] as const;
export type MapKind = (typeof mapKinds)[number];
export function isDoor(kind: MapKind) {
  return [
    "door",
    "cell-door",
    "tomb-door",
    "portcullis",
    "cemetery-gate",
    "sewer-gate",
    "sluice-gate",
  ].includes(kind);
}

export function canResizeObject(kind: MapKind) {
  return !["wall", "fence", "stairs", "ladder", "rope", "portal"].includes(
    kind,
  );
}

export const mapSkills = [
  "Perception",
  "Arcana",
  "Nature",
  "Religion",
  "Occultism",
  "Thievery",
  "Athletics",
  "Society",
  "Crafting",
] as const;
export type MapSkill = (typeof mapSkills)[number];
export const mapPassages = [
  "free",
  "blocked",
  "climb",
  "leap",
  "swim",
  "squeeze",
  "fly",
] as const;
export type MapPassage = (typeof mapPassages)[number];
// Continuous tile coordinates start in the upper left. The first center is (0.5, 0.5).
export type Point = { x: number; y: number };
export type MapPosition = Point & { layer: string };
export type MapObject = {
  id: string;
  kind: MapKind;
  facing?: (typeof propFacings)[number];
  width?: number;
  height?: number;
  name: string;
  passage: MapPassage;
  opaque: boolean;
  hidden: boolean;
  open?: boolean;
  locked?: boolean;
  armed?: boolean; // Live GM-only trap state.
  skill?: MapSkill;
  dc?: number;
  range?: number;
  clue?: string;
  destination?: MapPosition;
};
export type MapTile = { floor?: MapFloor; object?: MapObject };
export type OccupiedTile = MapTile & { offset?: Point; solid?: true };

export function* footprint(
  at: Point,
  { width = 1, height = 1 }: Pick<MapObject, "width" | "height">,
) {
  const left = Math.floor(at.x),
    top = Math.floor(at.y);
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++) yield { x, y };
}

// Store an object once in its northwest tile. The derived cells share the
// same object so interaction at any edge changes exactly one saved record.
export function occupiedTiles({
  tiles,
}: MapLook): Record<string, OccupiedTile> {
  const covered: Record<string, OccupiedTile> = { ...tiles };
  for (const [key, { object }] of Object.entries(tiles)) {
    if (!object || !isLarge(object)) continue;
    const [x, y] = key.split(",").map(Number);
    for (const p of footprint({ x, y }, object)) {
      if (p.x === x && p.y === y) continue;
      const cell = p.x + "," + p.y;
      if (covered[cell]?.object)
        throw Error("Objects cannot overlap. Choose clear tiles.");
      covered[cell] = {
        ...tiles[cell],
        object,
        offset: { x: p.x - x, y: p.y - y },
      };
    }
  }
  return covered;
}

export function isLarge({
  width = 1,
  height = 1,
}: Pick<MapObject, "width" | "height">) {
  return width > 1 || height > 1;
}
export function objectOrigin(at: Point, tile?: { offset?: Point }) {
  return {
    x: Math.floor(at.x) - (tile?.offset?.x ?? 0) + 0.5,
    y: Math.floor(at.y) - (tile?.offset?.y ?? 0) + 0.5,
  };
}
// Sparse integer x,y keys. The exterior is derived from the layer order.
export type MapLook = {
  id: string;
  name: string;
  tiles: Record<string, MapTile>;
};
export const lightLevels = ["bright", "dim", "dark"] as const;
export const visionTypes = ["ordinary", "low-light", "darkvision"] as const;
export type MapLight = (typeof lightLevels)[number];
export type MapVision = (typeof visionTypes)[number];
export type MapLayer = {
  id: string;
  name: string;
  theme: MapTheme;
  looks: MapLook[];
  active: string;
  light?: MapLight;
};
export type MapToken = MapPosition & {
  id: string;
  name: string;
  kind: "player" | "npc" | "creature";
  seat?: string;
  guest?: string;
  npc?: string; // GM-only campaign card. Name and art are public snapshots.
  art?: MapMiniature;
  suggestedArt?: MapMiniature;
  vision?: MapVision;
  light?: number; // Carried light, bright radius in feet.
  reserve: boolean;
};
export type MapPlan = {
  name: string;
  width: number;
  height: number;
  feet: number;
  sight: number;
  layers: MapLayer[];
  groundLayer?: string; // Stable zero for the GM's floor labels, even after a rename.
  tokens: MapToken[];
};
// Only resolve the exterior for rendering and play. Editing, placement and
// cropping must see just the authored tiles. Legacy sessions without a fixed
// ground retain their terrain until the map is opened in the editor.
// A few early saves used the first player start to identify the entrance.
export function groundFloor(plan: MapPlan) {
  return (
    plan.layers.find((l) => l.id === plan.groundLayer) ??
    plan.layers.find((l) => l.name === "Ground floor") ??
    plan.layers.find(
      (l) => l.id === plan.tokens.find((t) => t.kind === "player")?.layer,
    ) ??
    plan.layers[0]
  );
}
export function layerTiles(plan: MapPlan, layer: MapLayer, look: MapLook) {
  const tiles = occupiedTiles(look);
  const ground = plan.layers.findIndex((l) => l.id === plan.groundLayer);
  const level = plan.layers.indexOf(layer) - ground;
  if (ground < 0 || !level) return tiles;

  // Trace in from all four edges. Rooms enclosed with the wall tool keep
  // their themed floor, even when a door opens. A secret cannot give away
  // its position by changing the surrounding terrain.
  const { width, height } = plan;
  const visited = new Uint8Array(width * height);
  const queue: number[] = [];
  function visit(x: number, y: number) {
    const index = y * width + x;
    if (visited[index]) return;
    visited[index] = 1;
    const key = x + "," + y;
    const tile = tiles[key];
    const object = tile?.object;
    if (object && !object.hidden) {
      if (object.kind === "wall" || isDoor(object.kind)) return;
    } else if (!tile?.floor) {
      tiles[key] =
        level > 0 ? { ...tile, floor: "void" } : { ...tile, solid: true };
    }
    queue.push(index);
  }
  for (let x = 0; x < width; x++) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    visit(0, y);
    visit(width - 1, y);
  }
  for (const index of queue) {
    const x = index % width,
      y = Math.floor(index / width);
    if (x > 0) visit(x - 1, y);
    if (x + 1 < width) visit(x + 1, y);
    if (y > 0) visit(x, y - 1);
    if (y + 1 < height) visit(x, y + 1);
  }
  return tiles;
}

// GM-only record, including the name at the time of the roll.
export type MapCheck = {
  name?: string;
  request?: string;
  secret?: boolean;
  entered?: boolean;
  id: string;
  token: string;
  skill: MapSkill;
  die: number;
  total: number;
  matches: { layer: string; look: string; object: string; success: boolean }[];
};
export type MapCheckRequest = {
  id: string;
  seat: string;
  token: string;
  area: MapPosition;
  radius: number;
  skill: MapSkill;
  secret: boolean;
  status: "pending" | "cancelled" | "rolled" | "ruled";
  ruling?: string;
  roll?: { die: number; total: number };
};
export type MapRun = {
  plan: MapPlan;
  checks: MapCheck[];
  requests?: MapCheckRequest[];
};
export type LinkDirection = "up" | "down";
export type LayerOrder = { layers: MapLayer[]; current: string };
export type SeenObject = Pick<
  MapObject,
  | "kind"
  | "facing"
  | "width"
  | "height"
  | "name"
  | "open"
  | "locked"
  | "passage"
  | "opaque"
  | "skill"
  | "range"
  | "clue"
> & { direction?: LinkDirection }; // NO IDs or destination.

// Layers are in order from lowest to highest. A same-layer link has no rise.
export function linkDirection(
  layers: MapLayer[],
  sourceId: string,
  destinationId: string,
): LinkDirection | undefined {
  const from = layers.findIndex((l) => l.id === sourceId);
  const to = layers.findIndex((l) => l.id === destinationId);
  if (from < 0 || to < 0 || from === to) return;
  return to > from ? "up" : "down";
}

export function passageDirection(
  object: MapObject | SeenObject,
  level?: LayerOrder,
) {
  // Player tiles carry only what was seen, including in shadow memory.
  if (!("id" in object)) return object.direction;
  if (!level || !object.destination || object.kind === "portal") return;
  return linkDirection(level.layers, level.current, object.destination.layer);
}

export type SeenTile = {
  dim?: true;
  solid?: true;
  floor?: MapFloor;
  object?: SeenObject;
  offset?: Point;
  shadow?: boolean;
};
export type SeenToken = Point & {
  name: string;
  kind: MapToken["kind"];
  art?: MapMiniature;
  self?: boolean;
};
// Only the current layer. Missing tiles are fog, shadow tiles are snapshots.
export type MapView = Pick<
  MapPlan,
  "name" | "width" | "height" | "feet" | "sight"
> & {
  layer: string;
  theme: MapTheme;
  vision: MapVision;
  light: MapLight;
  carriedLight: number;
  suggestedArt: MapMiniature;
  check?: Omit<MapCheckRequest, "seat" | "token" | "area"> & { area: Point };
  tiles: Record<string, SeenTile>;
  tokens: SeenToken[];
};
export type MapMemory = Record<string, Record<string, SeenTile>>; // seat-specific memory keyed by layer ID then "x,y" (root manages persistence)
export type MapMove =
  | { action: "move"; x: number; y: number; passage: MapPassage }
  | { action: "interact" | "travel"; x: number; y: number }
  | { action: "miniature"; art: MapMiniature }
  | { action: "check"; request: string; die?: number };
export type MapOrder =
  | ({ action: "requestCheck" } & Pick<
      MapCheckRequest,
      "seat" | "skill" | "area" | "radius" | "secret"
    >)
  | { action: "cancelCheck"; request: string }
  | { action: "ruleCheck"; request: string; ruling: string }
  | { action: "lighting"; layer: string; light: MapLight }
  | { action: "senses"; token: string; vision: MapVision; light: number }
  | { action: "placeNpc"; name: string; art?: MapMiniature; to: MapPosition }
  | { action: "placePlayer"; seat: string; to: MapPosition }
  | { action: "place"; token: string; to: MapPosition }
  | { action: "assign"; token: string; seat: string }
  | { action: "spawn" | "withdraw"; token: string }
  | { action: "look"; layer: string; look: string }
  | { action: "toggle" | "unlock"; layer: string; x: number; y: number }
  | { action: "reveal"; check: string; object: string };

export type MapInstance = {
  occurrences: import("./map-transition.ts").Occurrence[];
  id: string;
  name: string;
  revision: number;
  paused: boolean;
  run: MapRun;
};
