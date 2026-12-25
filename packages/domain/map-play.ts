import { degreeFromTotal } from "./dice.ts";
import {
  isDoor,
  layerTiles,
  passageDirection,
  type OccupiedTile,
} from "./maps.ts";
import type {
  LayerOrder,
  MapCheck,
  MapCheckRequest,
  MapLayer,
  MapLook,
  MapMemory,
  MapMove,
  MapObject,
  MapOrder,
  MapPosition,
  MapPlan,
  MapRun,
  MapSkill,
  MapToken,
  MapView,
  Point,
  SeenTile,
} from "./maps.ts";

function inside(plan: MapPlan, p: Point) {
  return p.x >= 0 && p.x < plan.width && p.y >= 0 && p.y < plan.height;
}

function activeLayer(plan: MapPlan, id: string) {
  const layer = plan.layers.find((l) => l.id === id);
  const look = layer?.looks.find((l) => l.id === layer.active);
  if (!layer || !look) throw Error("Choose an available layer.");
  return { layer, look: { ...look, tiles: layerTiles(plan, layer, look) } };
}

function player(plan: MapPlan, seat: string) {
  return plan.tokens.find(
    (t) => t.kind === "player" && !t.reserve && t.seat && t.seat === seat,
  );
}

function obstacle(tile?: OccupiedTile | SeenTile) {
  if (tile?.solid)
    return { kind: "wall", opaque: true, passage: "blocked" } as const;
  const o = tile?.object;
  if (o && (("hidden" in o && o.hidden) || (o.open && isDoor(o.kind)))) return;
  return o;
}

export function passage(tile?: OccupiedTile | SeenTile) {
  const o = obstacle(tile);
  if (tile?.floor === "void" || (o && isDoor(o.kind))) return "blocked";
  return o?.passage ?? "free";
}

export function clearStart(plan: MapPlan, p: MapPosition) {
  if (!inside(plan, p) || !plan.layers.some((l) => l.id === p.layer))
    return false;
  const { look } = activeLayer(plan, p.layer);
  return (
    passage(look.tiles[Math.floor(p.x) + "," + Math.floor(p.y)]) !== "blocked"
  );
}
function sameTile(p: Point, x: number, y: number) {
  return Math.floor(p.x) === x && Math.floor(p.y) === y;
}

// Walk grid boundaries in segment order, including both sides of a corner.
// Measuring each crossing from the start avoids drift on long diagonals.
function clear(
  from: Point,
  to: Point,
  allows: (x: number, y: number) => boolean,
) {
  let x = Math.floor(from.x),
    y = Math.floor(from.y);
  const endX = Math.floor(to.x),
    endY = Math.floor(to.y);
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const sx = Math.sign(dx),
    sy = Math.sign(dy);
  // The GM may have changed the starting tile since the last move.
  if (!allows(x, y)) return false;
  while (x !== endX || y !== endY) {
    const tx = x === endX ? Infinity : (x + (sx > 0 ? 1 : 0) - from.x) / dx;
    const ty = y === endY ? Infinity : (y + (sy > 0 ? 1 : 0) - from.y) / dy;
    if (Math.abs(tx - ty) < 1e-10) {
      if (!allows(x + sx, y) || !allows(x, y + sy)) return false;
      x += sx;
      y += sy;
    } else if (tx < ty) x += sx;
    else y += sy;
    if (!allows(x, y)) return false;
  }
  return true;
}

function lineOfSight(
  plan: MapPlan,
  look: MapLook,
  from: Point,
  to: Point,
  range = plan.sight,
) {
  const distance = Math.hypot(to.x - from.x, to.y - from.y) * plan.feet;
  // The surface of an opaque destination is itself visible.
  return (
    distance <= range &&
    clear(from, to, (x, y) => {
      const tile = look.tiles[x + "," + y];
      return (
        sameTile(to, x, y) ||
        !obstacle(tile)?.opaque ||
        (sameTile(from, x, y) && passage(tile) !== "blocked")
      );
    })
  );
}

// Use the same lighting and obstruction tests for the view, search and
// movement. A carried light can illuminate a surface beyond its bearer's
// sight, but it cannot shine through a closed door or a wall.
function observer(
  plan: MapPlan,
  layer: MapLayer,
  look: MapLook,
  actor: MapToken,
) {
  const ambient = layer.light ?? "bright";
  const sources = plan.tokens.filter(
    (t) =>
      t.layer === layer.id &&
      t.light &&
      !t.reserve &&
      (t.kind !== "player" || t.seat || t.guest),
  );
  return (to: Point, range = plan.sight) => {
    if (!lineOfSight(plan, look, actor, to, Math.min(range, plan.sight)))
      return;
    if (ambient === "bright" || actor.vision === "darkvision") return "bright";
    let lit = ambient === "dim";
    for (const source of sources) {
      const radius = source.light!;
      if (!lineOfSight(plan, look, source, to, 2 * radius)) continue;
      if (Math.hypot(to.x - source.x, to.y - source.y) * plan.feet <= radius)
        return "bright";
      lit = true;
    }
    if (lit) return actor.vision === "low-light" ? "bright" : "dim";
  };
}

function observation(level: LayerOrder, tile?: OccupiedTile): SeenTile {
  const seen: SeenTile = {};
  if (tile?.solid) seen.solid = true;
  if (tile?.floor) seen.floor = tile.floor;
  const o = tile?.object;
  if (o && !o.hidden) {
    const { kind, name, open, locked, passage, opaque, skill, range, clue } = o;
    seen.object = { kind, name, passage, opaque };
    if (o.facing) seen.object.facing = o.facing;
    if (o.width) seen.object.width = o.width;
    if (o.height) seen.object.height = o.height;
    if (tile?.offset) seen.offset = tile.offset;
    const direction = passageDirection(o, level);
    if (direction) seen.object.direction = direction;
    if (open !== undefined) seen.object.open = open;
    if (locked !== undefined) seen.object.locked = locked;
    if (skill) Object.assign(seen.object, { skill, range });
    else if (clue) seen.object.clue = clue;
  }
  return seen;
}

export function mapView(
  { plan, requests }: MapRun,
  seat: string,
  memory: MapMemory,
): MapView | null {
  const self = player(plan, seat);
  if (!self) return null;
  const { layer, look } = activeLayer(plan, self.layer);
  const visible = observer(plan, layer, look, self);
  const level = { layers: plan.layers, current: layer.id };
  const { name, width, height, feet, sight } = plan;
  // Only the observed, public static state goes into this seat's memory.
  const prior = (memory[layer.id] ??= {});
  const tiles: MapView["tiles"] = {};
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const key = x + "," + y;
      const light = visible(
        sameTile(self, x, y) ? self : { x: x + 0.5, y: y + 0.5 },
      );
      if (light) {
        const seen = (prior[key] = observation(level, look.tiles[key]));
        tiles[key] = light === "dim" ? { ...seen, dim: true } : seen;
      } else if (prior[key]) tiles[key] = { ...prior[key], shadow: true };
    }
  }
  const tokens: MapView["tokens"] = [];
  for (const t of plan.tokens) {
    if (
      t.layer !== layer.id ||
      t.reserve ||
      (t.kind === "player" && !t.seat && !t.guest)
    )
      continue;
    const x = Math.floor(t.x),
      y = Math.floor(t.y),
      key = x + "," + y;
    // A visible tile center doesn't guarantee sight to an off-center token.
    if (
      t !== self &&
      (!tiles[key] ||
        tiles[key].shadow ||
        !visible(t) ||
        (!sameTile(self, x, y) && obstacle(look.tiles[key])?.opaque))
    )
      continue;
    tokens.push({
      x: t.x,
      y: t.y,
      name: t.name,
      kind: t.kind,
      ...(t.art && { art: t.art }),
      ...(t === self && { self: true }),
    });
  }
  const request = requests?.find((r) => r.seat === seat && r.token === self.id);
  let check: MapView["check"];
  if (request) {
    const { id, skill, secret, status, ruling, radius, area, roll } = request;
    check = {
      id,
      skill,
      secret,
      status,
      radius,
      area: { x: area.x, y: area.y },
      ...(ruling && { ruling }),
      ...(!secret && roll && { roll }),
    };
  }
  return {
    name,
    width,
    height,
    feet,
    sight,
    layer: layer.name,
    vision: self.vision ?? "ordinary",
    carriedLight: self.light ?? 0,
    suggestedArt: self.suggestedArt ?? "adventurer",
    light: layer.light ?? "bright",
    ...(check && { check }),
    theme: layer.theme,
    tiles,
    tokens,
  };
}

function checkNearby(
  plan: MapPlan,
  look: MapLook,
  actor: MapToken,
  check: MapCheck,
  { area, radius }: MapCheckRequest,
  visible: ReturnType<typeof observer>,
) {
  const matched = new Set<string>();
  for (const [key, { object: o }] of Object.entries(look.tiles)) {
    if (!o || matched.has(o.id) || o.skill !== check.skill || !o.range || !o.dc)
      continue;
    const [x, y] = key.split(",").map(Number);
    const center = { x: x + 0.5, y: y + 0.5 };
    if (
      Math.hypot(center.x - area.x, center.y - area.y) * plan.feet > radius ||
      !visible(center, o.range)
    )
      continue;
    matched.add(o.id);
    const grade = degreeFromTotal(check.total, o.dc, check.die);
    check.matches.push({
      layer: actor.layer,
      look: look.id,
      object: o.id,
      success: grade === "Success" || grade === "Critical success",
    });
  }
}

function toggle(o?: MapObject) {
  if (
    !o ||
    o.hidden ||
    o.locked ||
    (!isDoor(o.kind) && o.kind !== "chest" && o.kind !== "lever")
  )
    throw Error("Choose an unlocked door, chest or lever.");
  o.open = !o.open;
}

export function playMap(
  run: MapRun,
  seat: string,
  move: MapMove,
  roll: (
    skill: MapSkill,
    die?: number,
  ) => { id: string; die: number; total: number },
): void {
  const { plan } = run;
  const actor = player(plan, seat);
  if (!actor) throw Error("This character is not on the map.");
  const { layer, look } = activeLayer(plan, actor.layer);
  const visible = observer(plan, layer, look, actor);
  if (move.action === "miniature") {
    actor.art = move.art;
    return;
  }
  if (move.action === "check") {
    const request = run.requests?.find(
      (r) => r.id === move.request && r.seat === seat && r.token === actor.id,
    );
    if (
      !request ||
      request.status !== "pending" ||
      request.area.layer !== actor.layer
    )
      throw Error("Wait for a current map check from the GM.");
    if (move.die !== undefined && request.secret)
      throw Error("Secret map checks use the server die.");
    // Roll once even when nothing matches, without disclosing nearby secrets.
    const check: MapCheck = {
      ...roll(request.skill, move.die),
      request: request.id,
      secret: request.secret,
      entered: move.die !== undefined,
      token: actor.id,
      skill: request.skill,
      matches: [],
    };
    checkNearby(plan, look, actor, check, request, visible);
    request.status = "rolled";
    request.roll = { die: check.die, total: check.total };
    run.checks.unshift(check);
    run.checks.splice(50);
    return;
  }
  if (move.action === "move") {
    if (
      move.passage === "blocked" ||
      !inside(plan, move) ||
      !visible(move) ||
      !clear(actor, move, (x, y) => {
        const required = passage(look.tiles[x + "," + y]);
        if (required === "blocked") return false;
        // Entry paid for the starting obstacle. A new move can leave it
        // using another action, e.g. leap from a climbed boulder.
        if (sameTile(actor, x, y) && !sameTile(move, x, y)) return true;
        return required === "free" || required === move.passage;
      })
    )
      throw Error("Choose a visible point and a clear path for this movement.");
    actor.x = move.x;
    actor.y = move.y;
    return;
  }
  const { x, y } = move;
  const o = look.tiles[x + "," + y]?.object;
  if (
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    !o ||
    o.hidden ||
    !visible({ x: x + 0.5, y: y + 0.5 }, plan.feet)
  )
    throw Error("Choose a visible object within reach.");
  if (move.action === "interact") return toggle(o);
  const to = o.destination;
  if (
    o.locked ||
    !to ||
    !inside(plan, to) ||
    !["stairs", "ladder", "rope", "portal"].includes(o.kind)
  )
    throw Error("Choose a connected passage.");
  const target = activeLayer(plan, to.layer).look;
  if (
    passage(target.tiles[Math.floor(to.x) + "," + Math.floor(to.y)]) ===
    "blocked"
  )
    throw Error("This passage is unavailable.");
  actor.x = to.x;
  actor.y = to.y;
  actor.layer = to.layer;
  reconcileMapChecks(run);
}

// A changed assignment or floor must never transfer a request to a
// different character. Encounter starts can move figures too.
export function reconcileMapChecks(run: MapRun) {
  if (!run.requests) return;
  run.requests = run.requests.filter((request) => {
    const actor = player(run.plan, request.seat);
    if (actor?.id !== request.token) return false;
    if (request.status === "pending" && actor.layer !== request.area.layer)
      request.status = "cancelled";
    return true;
  });
}

function reveal(run: MapRun, id: string, object: string) {
  const check = run.checks.find((c) => c.id === id);
  const match = check?.matches.find((m) => m.object === object && m.success);
  if (!match) throw Error("Choose a successful check for this object.");
  const { look } = activeLayer(run.plan, match.layer);
  const o = Object.values(look.tiles).find(
    (t) => t.object?.id === object,
  )?.object;
  if (look.id !== match.look || !o?.skill || o.skill !== check?.skill)
    throw Error("This discovery is no longer available.");
  o.hidden = false;
  delete o.skill;
  delete o.dc;
  delete o.range;
}

export function directMap(run: MapRun, order: MapOrder): void {
  const { plan } = run;
  if (order.action === "requestCheck") {
    const { seat, area, radius, skill, secret } = order;
    const actor = player(plan, seat);
    if (!actor || actor.layer !== area.layer || !inside(plan, area))
      throw Error("Pick a search area on this character’s floor.");
    const requests = run.requests ?? [];
    if (
      requests.some(
        (r) =>
          r.seat === seat && (r.status === "pending" || r.status === "rolled"),
      )
    )
      throw Error("Finish the current map check first.");
    run.requests = [
      {
        id: crypto.randomUUID(),
        seat,
        token: actor.id,
        area: {
          layer: area.layer,
          x: Math.floor(area.x) + 0.5,
          y: Math.floor(area.y) + 0.5,
        },
        radius,
        skill,
        secret,
        status: "pending",
      },
      ...requests.filter((r) => r.seat !== seat),
    ];
    return;
  }
  if (order.action === "cancelCheck" || order.action === "ruleCheck") {
    const request = run.requests?.find((r) => r.id === order.request);
    if (
      !request ||
      request.status !== (order.action === "cancelCheck" ? "pending" : "rolled")
    )
      throw Error("Choose a current map check.");
    if (order.action === "cancelCheck") request.status = "cancelled";
    else {
      request.status = "ruled";
      request.ruling = order.ruling;
    }
    return;
  }
  if (order.action === "reveal") return reveal(run, order.check, order.object);
  if ("layer" in order) {
    const { layer, look } = activeLayer(plan, order.layer);
    if (order.action === "lighting") {
      layer.light = order.light;
      return;
    }
    if (order.action === "look") {
      if (!layer.looks.some((l) => l.id === order.look))
        throw Error("Choose an available appearance.");
      if (layer.active !== order.look) {
        for (const request of run.requests ?? [])
          if (request.status === "pending" && request.area.layer === layer.id)
            request.status = "cancelled";
        layer.active = order.look;
      }
      return;
    }
    const o = look.tiles[order.x + "," + order.y]?.object;
    if (order.action === "toggle") return toggle(o);
    if (!o?.locked) throw Error("Choose a locked object.");
    o.locked = false;
    return;
  }
  if (order.action === "placeNpc") {
    activeLayer(plan, order.to.layer);
    if (!inside(plan, order.to) || plan.tokens.length >= 100)
      throw Error(
        "Choose a point inside the map and keep at most 100 figures.",
      );
    plan.tokens.push({
      ...order.to,
      kind: "npc",
      name: order.name,
      art: order.art,
      id: crypto.randomUUID(),
      reserve: false,
    });
    return;
  }
  if (order.action === "placePlayer") {
    activeLayer(plan, order.to.layer);
    if (
      !inside(plan, order.to) ||
      plan.tokens.length >= 100 ||
      plan.tokens.some((t) => t.seat === order.seat)
    )
      throw Error("Choose an unplaced player and a point inside the map.");
    plan.tokens.push({
      ...order.to,
      seat: order.seat,
      kind: "player",
      id: crypto.randomUUID(),
      name: "Player",
      reserve: false,
    });
    return;
  }
  const t = plan.tokens.find((t) => t.id === order.token);
  if (!t) throw Error("Choose an existing token.");
  if (order.action === "senses") {
    t.vision = order.vision;
    t.light = order.light;
  } else if (order.action === "place") {
    const { x, y, layer } = order.to;
    activeLayer(plan, layer);
    if (!inside(plan, order.to)) throw Error("Place the token inside the map.");
    Object.assign(t, { x, y, layer });
    reconcileMapChecks(run);
  } else if (order.action === "assign") {
    if (t.kind !== "player") throw Error("Choose a player token.");
    if (
      order.seat &&
      plan.tokens.some((other) => other !== t && other.seat === order.seat)
    )
      throw Error("That player already has a token.");
    if (order.seat !== t.seat) {
      delete t.art;
      delete t.suggestedArt;
      delete t.vision;
      delete t.light;
    }
    if (order.seat) t.seat = order.seat;
    else delete t.seat;
    reconcileMapChecks(run);
  } else {
    if (t.kind === "player") throw Error("Choose an NPC or creature.");
    t.reserve = order.action === "withdraw";
  }
}
