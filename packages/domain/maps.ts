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
  "void",
] as const;
export type MapFloor = (typeof mapFloors)[number]; // void impassable
export const mapKinds = [
  "wall",
  "door",
  "chest",
  "crate",
  "boulder",
  "tree",
  "pillar",
  "fence",
  "pit",
  "rubble",
  "table",
  "statue",
  "rune",
  "lever",
  "trap",
  "stairs",
  "ladder",
  "rope",
  "portal",
] as const;
export type MapKind = (typeof mapKinds)[number];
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
  name: string;
  passage: MapPassage;
  opaque: boolean;
  hidden: boolean;
  open?: boolean;
  locked?: boolean;
  skill?: MapSkill;
  dc?: number;
  range?: number;
  clue?: string;
  destination?: MapPosition;
};
export type MapTile = { floor?: MapFloor; object?: MapObject };
// Sparse integer x,y keys. Omitted tiles use the layer's themed surface.
export type MapLook = {
  id: string;
  name: string;
  tiles: Record<string, MapTile>;
};
export type MapLayer = {
  id: string;
  name: string;
  theme: MapTheme;
  looks: MapLook[];
  active: string;
};
export type MapToken = MapPosition & {
  id: string;
  name: string;
  kind: "player" | "npc" | "creature";
  seat?: string;
  npc?: string; // GM-only campaign card. Name and art are public snapshots.
  art?: MapMiniature;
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
// GM-only record, including the name at the time of the roll.
export type MapCheck = {
  name?: string;
  id: string;
  token: string;
  skill: MapSkill;
  die: number;
  total: number;
  matches: { layer: string; look: string; object: string; success: boolean }[];
};
export type MapRun = { plan: MapPlan; checks: MapCheck[] };
export type LinkDirection = "up" | "down";
export type LayerOrder = { layers: MapLayer[]; current: string };
export type SeenObject = Pick<
  MapObject,
  | "kind"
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
  floor?: MapFloor;
  object?: SeenObject;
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
  tiles: Record<string, SeenTile>;
  tokens: SeenToken[];
};
export type MapMemory = Record<string, Record<string, SeenTile>>; // seat-specific memory keyed by layer ID then "x,y" (root manages persistence)
export type MapMove =
  | { action: "move"; x: number; y: number; passage: MapPassage }
  | { action: "interact" | "travel"; x: number; y: number }
  | { action: "check"; skill: MapSkill };
export type MapOrder =
  | { action: "place"; token: string; to: MapPosition }
  | { action: "assign"; token: string; seat: string }
  | { action: "spawn" | "withdraw"; token: string }
  | { action: "look"; layer: string; look: string }
  | { action: "toggle" | "unlock"; layer: string; x: number; y: number }
  | { action: "reveal"; check: string; object: string };
