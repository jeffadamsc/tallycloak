import { propFacings } from "../../packages/domain/map-props.ts";
import { z } from "zod";
import {
  canResizeObject,
  isLarge,
  occupiedTiles,
  mapFloors,
  mapKinds,
  mapMiniatures,
  mapPassages,
  mapSkills,
  mapThemes,
  lightLevels,
  visionTypes,
  type MapPlan,
  type MapPosition,
} from "../../packages/domain/maps.ts";

const uuid = z.string().uuid();
const key = z
  .string()
  .regex(/^[a-zA-Z0-9_-]{1,64}$/)
  .refine((value) => !(value in Object.prototype), "Reserved identifier");
const name = z.string().trim().min(1).max(80);
const seat = z.string().regex(/^[a-f0-9]{32}$/);
const distance = z.number().finite().nonnegative();
const point = { x: distance, y: distance };
const position = z.object({ ...point, layer: key });
const tile = { x: distance.int(), y: distance.int() };
const object = z
  .object({
    id: key,
    kind: z.enum(mapKinds),
    facing: z.enum(propFacings).optional(),
    width: z.number().int().min(1).max(48).optional(),
    height: z.number().int().min(1).max(48).optional(),
    name,
    passage: z.enum(mapPassages),
    opaque: z.boolean(),
    hidden: z.boolean(),
    open: z.boolean().optional(),
    locked: z.boolean().optional(),
    skill: z.enum(mapSkills).optional(),
    dc: z.number().int().min(1).max(60).optional(),
    range: distance.min(1).max(120).optional(),
    clue: z.string().max(400).optional(),
    destination: position.optional(),
  })
  .refine(
    (o) => !(o.hidden || o.skill) || !!(o.skill && o.dc && o.range),
    "Choose a skill, DC and range for each secret.",
  )
  .refine(
    (o) =>
      ["stairs", "ladder", "rope", "portal"].includes(o.kind) ===
      !!o.destination,
    "Choose a destination for each passage between layers.",
  )
  .refine(
    (o) => !isLarge(o) || canResizeObject(o.kind),
    "Keep walls, fences and links to one tile.",
  )
  .refine((o) => !(o.locked && o.open), "Close an object before locking it.");
const look = z.object({
  id: key,
  name,
  tiles: z.record(
    z.string().regex(/^(0|[1-9]\d?),(0|[1-9]\d?)$/),
    z.object({
      floor: z.enum(mapFloors).optional(),
      object: object.optional(),
    }),
  ),
});
const layer = z.object({
  id: key,
  name,
  theme: z.enum(mapThemes),
  active: key,
  light: z.enum(lightLevels).optional(),
  looks: z.array(look).min(1).max(8),
});
const token = position
  .extend({
    id: key,
    name,
    kind: z.enum(["player", "npc", "creature"]),
    seat: seat.optional(),
    npc: z.string().trim().min(1).max(100).optional(),
    art: z.enum(mapMiniatures).optional(),
    reserve: z.boolean(),
  })
  .refine(
    (t) => (t.kind === "player" ? !t.reserve && !t.npc : !t.seat),
    "Only player starts may have a seat. Only NPCs and creatures may use cards or be reserves.",
  );
const dimension = z.number().int().min(4).max(48);

function distinct(ids: string[]) {
  if (new Set(ids).size !== ids.length)
    throw Error(
      "Use distinct identifiers and assign each player and NPC only once.",
    );
}

import { AccountError } from "./accounts.ts";
export function validateDesign(value: unknown, autosave = false) {
  const plan = validateMap(value);
  if (plan.tokens.length)
    throw new AccountError(
      autosave ? 422 : 409,
      "Place figures in the encounter setup or during play.",
    );
  return plan;
}
export const legacyRef = z.object({
  id: uuid,
  map: uuid,
  revision: z.number().int().nonnegative(),
});
export function validateMap(value: unknown): MapPlan {
  if (Buffer.byteLength(JSON.stringify(value) ?? "") > 1024 * 1024)
    throw Error("Keep each map under 1 MiB.");
  const plan = z
    .object({
      name,
      width: dimension,
      height: dimension,
      feet: distance.min(1).max(50),
      sight: distance.min(5).max(500),
      layers: z.array(layer).min(1).max(8),
      groundLayer: key.optional(),
      tokens: z.array(token).max(100),
    })
    .parse(value);
  const layers = plan.layers.map((l) => l.id);
  distinct(layers);
  if (plan.groundLayer && !layers.includes(plan.groundLayer))
    throw Error("Choose an existing layer as ground level.");
  distinct(plan.tokens.map((t) => t.id));
  distinct(plan.tokens.flatMap((t) => (t.seat ? [t.seat] : [])));
  distinct(plan.tokens.flatMap((t) => (t.npc ? [t.npc] : [])));
  function inside({ layer, x, y }: MapPosition) {
    if (!layers.includes(layer) || x >= plan.width || y >= plan.height)
      throw Error(
        "Keep each token and destination on an existing layer within the map.",
      );
  }
  plan.tokens.forEach(inside);
  for (const l of plan.layers) {
    distinct(l.looks.map((v) => v.id));
    if (!l.looks.some((v) => v.id === l.active))
      throw Error("Select a valid look for each layer.");
    for (const v of l.looks) {
      const objects: string[] = [];
      for (const [coord, { object }] of Object.entries(v.tiles)) {
        const [x, y] = coord.split(",").map(Number);
        if (
          x + (object?.width ?? 1) > plan.width ||
          y + (object?.height ?? 1) > plan.height
        )
          throw Error("Tiles must fit inside the map.");
        if (object) objects.push(object.id);
        if (object?.destination) inside(object.destination);
      }
      distinct(objects);
      occupiedTiles(v);
    }
  }
  return plan;
}

const move = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("move"),
    ...point,
    passage: z.enum(mapPassages),
  }),
  z.object({ action: z.enum(["travel", "interact"]), ...tile }),
  z.object({ action: z.literal("miniature"), art: z.enum(mapMiniatures) }),
  z
    .object({
      action: z.literal("check"),
      request: uuid,
      die: z.number().int().min(1).max(20).optional(),
    })
    .strict(),
]);
const order = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("requestCheck"),
    seat,
    skill: z.enum(mapSkills),
    area: position,
    radius: distance.max(500),
    secret: z.boolean(),
  }),
  z.object({ action: z.literal("cancelCheck"), request: uuid }),
  z.object({
    action: z.literal("ruleCheck"),
    request: uuid,
    ruling: z.string().trim().min(1).max(400),
  }),
  z.object({
    action: z.literal("lighting"),
    layer: key,
    light: z.enum(lightLevels),
  }),
  z.object({
    action: z.literal("senses"),
    token: key,
    vision: z.enum(visionTypes),
    light: distance.max(500),
  }),
  z.object({
    action: z.literal("placeNpc"),
    name,
    to: position,
    art: z.enum(mapMiniatures).optional(),
  }),
  z.object({ action: z.literal("placePlayer"), seat, to: position }),
  z.object({ action: z.literal("place"), token: key, to: position }),
  z.object({
    action: z.literal("assign"),
    token: key,
    seat: seat.or(z.literal("")),
  }),
  z.object({ action: z.enum(["spawn", "withdraw"]), token: key }),
  z.object({ action: z.literal("look"), layer: key, look: key }),
  z.object({ action: z.enum(["toggle", "unlock"]), layer: key, ...tile }),
  z.object({ action: z.literal("reveal"), check: uuid, object: key }),
]);
const id = uuid;
const revision = z.number().int().nonnegative();
import { transitionSchema } from "../../packages/domain/map-transition.ts";
const transitionFields = {
  id,
  instance: uuid,
  command: transitionSchema,
  requestId: uuid,
  gmRevision: revision,
  instanceRevision: revision,
  visit: revision,
};
export const mapRequest = z.discriminatedUnion("action", [
  z.object({ ...transitionFields, action: z.literal("previewTransition") }),
  z.object({
    ...transitionFields,
    action: z.literal("confirmTransition"),
    review: z.string().length(64),
  }),
  z.object({
    action: z.literal("readSetup"),
    id,
    plan: z.string().min(1).max(100),
  }),
  z.object({ action: z.literal("library"), id }),
  z.object({ action: z.literal("inspectInstance"), id, instance: uuid }),
  z.object({
    action: z.literal("createInstance"),
    id,
    map: uuid,
    revision,
    name,
  }),
  z.object({
    action: z.literal("showInstance"),
    entry: position.optional(),
    id,
    instance: uuid,
    revision,
    visit: revision,
  }),
  z.object({
    action: z.literal("recoverDraft"),
    id,
    map: uuid,
    revision,
    plan: z.unknown(),
  }),
  z.object({ action: z.literal("inspectLegacy"), id, source: legacyRef }),
  z.object({ action: z.literal("edit"), id, map: uuid }),
  z.object({
    action: z.literal("save"),
    id,
    map: uuid.optional(),
    revision,
    plan: z.unknown(),
  }),
  z.object({
    action: z.literal("autosave"),
    id,
    map: uuid,
    revision,
    plan: z.unknown(),
  }),
  z.object({ action: z.enum(["start", "delete"]), id, map: uuid, revision }),
  z.object({ action: z.enum(["pause", "resume", "finish"]), id, revision }),
  z.object({ action: z.literal("order"), id, revision, order }),
  z.object({ action: z.literal("view"), id, actor: uuid }),
  z.object({
    action: z.literal("play"),
    id,
    actor: uuid,
    stamp: z.string().length(64),
    move,
  }),
]);
