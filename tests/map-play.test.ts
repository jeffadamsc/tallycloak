import { test } from "node:test";
import assert from "node:assert/strict";
import { directMap, mapView, playMap } from "../packages/domain/map-play.ts";
import { linkDirection, passageDirection } from "../packages/domain/maps.ts";
import type {
  MapMemory,
  MapMove,
  MapObject,
  MapRun,
  MapSkill,
  MapTile,
} from "../packages/domain/maps.ts";

function object(
  kind: MapObject["kind"],
  changes: Partial<MapObject> = {},
): MapTile {
  return {
    object: {
      id: kind + "-secret-id",
      name: kind,
      kind,
      passage: "blocked",
      opaque: true,
      hidden: false,
      ...changes,
    },
  };
}

const start = { layer: "vault-id", x: 1.5, y: 1.5 };
function game(tiles: Record<string, MapTile> = {}) {
  const run: MapRun = {
    checks: [],
    plan: {
      name: "Citadel",
      width: 10,
      height: 8,
      sight: 40,
      feet: 5,
      layers: [
        {
          id: start.layer,
          name: "Vault",
          theme: "Crypt",
          active: "dry",
          looks: [{ id: "dry", name: "Dry vault", tiles }],
        },
      ],
      tokens: [
        {
          ...start,
          id: "p1",
          seat: "seat1",
          kind: "player",
          name: "Pip",
          reserve: false,
        },
      ],
    },
  };
  const memory: MapMemory = {};
  const view = () => mapView(run, "seat1", memory)!;
  const request = (skill: MapSkill) => {
    const current = view().check;
    if (current?.status === "rolled")
      directMap(run, {
        action: "ruleCheck",
        request: current.id,
        ruling: "Done.",
      });
    directMap(run, {
      action: "requestCheck",
      seat: "seat1",
      skill,
      area: start,
      radius: 40,
      secret: false,
    });
    return { action: "check", request: view().check!.id } as const;
  };
  const play = (move: MapMove, die = 10, total = 20) =>
    playMap(run, "seat1", move, () => ({
      id: "roll-" + run.checks.length,
      die,
      total,
    }));
  return {
    run,
    memory,
    view,
    play,
    request,
    actor: run.plan.tokens[0],
    layer: run.plan.layers[0],
  };
}

test("Basement rock blocks sight, upper void only blocks movement, and secrets stay hidden", () => {
  for (const below of [true, false]) {
    const { run, layer, actor, play, view } = game({
      "1,1": { floor: "stone" },
      "2,1": object("chest", { hidden: true }),
      "3,1": { floor: "wood" },
    });
    const ground = {
      ...layer,
      id: "ground",
      looks: [{ id: "dry", name: "Base", tiles: {} }],
    };
    run.plan.groundLayer = ground.id;
    run.plan.layers = below ? [layer, ground] : [ground, layer];
    const first = view();
    assert.deepEqual(
      first.tiles["2,1"],
      below ? { solid: true } : { floor: "void" },
    );
    assert.deepEqual(first.tiles["3,1"], below ? undefined : { floor: "wood" });
    assert.equal(JSON.stringify(first).includes("chest"), false);
    for (const x of [2.5, 3.5])
      assert.throws(
        () => play({ action: "move", passage: "free", x, y: 1.5 }),
        /clear path/,
      );
    actor.x = 8.5;
    run.plan.sight = 5;
    layer.looks[0].tiles["2,1"] = { floor: "grass" };
    assert.deepEqual(view().tiles["2,1"], {
      ...first.tiles["2,1"],
      shadow: true,
    });
    actor.x = 1.5;
    run.plan.sight = 40;
    play({ action: "move", passage: "free", x: 3.5, y: 1.5 });
    assert.equal(view().tiles["2,1"].floor, "grass");
  }
});

test("Free movement uses actual points and distance in feet, with no snapping", () => {
  const { run, play, actor } = game();
  run.plan.feet = 7;
  run.plan.sight = 35;
  const action = { action: "move", passage: "free" } as const;
  for (const position of [
    { x: 4.5, y: 5.501 },
    { x: -0.1, y: 2 },
    { x: 1, y: 8 },
    { x: 10, y: 0 },
    { x: NaN, y: 2 },
  ])
    assert.throws(() => play({ ...action, ...position }));
  play({ ...action, x: 4.5, y: 5.5 });
  play({ ...action, x: 3.126, y: 4.92 });
  assert.equal(actor.x, 3.126);
  assert.equal(actor.y, 4.92);
});

test("Check every crossed tile, even where a segment only grazes an obstacle", () => {
  const { play, actor } = game({
    "2,1": object("wall"),
    "1,3": { floor: "void" },
    "0,1": object("crate", { opaque: false }),
  });
  const action = { action: "move", passage: "free" } as const;
  for (const position of [
    { x: 3.5, y: 1.5 },
    { x: 2.5, y: 2.5 },
    { x: 3.5, y: 3.499999 },
    { x: 1.5, y: 4.5 },
  ])
    assert.throws(() => play({ ...action, ...position }));
  assert.throws(() => play({ ...action, x: 0.2, y: 1.1, passage: "blocked" }));
  assert.equal(actor.x, start.x);
  play({ ...action, x: 3.5, y: 3.500001 });
  assert.throws(() => play({ ...action, x: 1.5, y: 1.499999 }));
  assert.equal(actor.y, 3.500001);
});

test("Crossing terrain needs its particular action for the whole segment", () => {
  for (const passage of ["climb", "leap", "swim", "squeeze", "fly"] as const) {
    const { play } = game({
      "2,1": object("fence", { opaque: false, passage }),
      "4,1": object("pit", {
        opaque: false,
        passage: passage === "fly" ? "leap" : "fly",
      }),
    });
    const move = { action: "move", x: 3.5, y: 1.5 } as const;
    assert.throws(() => play({ ...move, passage: "free" }));
    assert.throws(() => play({ ...move, passage, x: 5.5 }));
    play({ ...move, passage });
  }
});

test("Player views hide private IDs, secret objects, unseen tokens and off-center tokens behind corners", () => {
  const { run, view, actor } = game({
    "2,1": object("wall"),
    "1,2": object("rune", {
      name: "Unknown sigil",
      skill: "Arcana",
      range: 10,
      dc: 17,
      clue: "Private answer",
      opaque: false,
    }),
    "1,3": object("trap", {
      name: "Secret snare",
      hidden: true,
      skill: "Perception",
      range: 20,
      dc: 17,
    }),
    "0,1": object("stairs", {
      destination: { layer: start.layer, x: 4, y: 2 },
    }),
  });
  actor.x = 1.6;
  run.plan.tokens.push(
    { ...actor, id: "p2", name: "Unassigned", seat: undefined },
    { ...actor, id: "p3", name: "Friend", seat: "seat2", x: 1.25 },
    {
      ...actor,
      id: "reserve",
      kind: "npc",
      name: "Reserved",
      reserve: true,
      seat: undefined,
    },
    {
      ...actor,
      id: "out",
      kind: "npc",
      name: "Outside",
      x: 2.99,
      y: 3.05,
      seat: undefined,
    },
    {
      ...actor,
      id: "inside",
      kind: "creature",
      name: "Shade",
      x: 2.25,
      y: 3.3,
      seat: undefined,
    },
  );
  // (2,3) center is clear, but a token near its upper right corner is hidden.
  const snapshot = view();
  assert.equal(snapshot.layer, "Vault");
  assert.ok(snapshot.tiles["2,3"]);
  assert.ok(!snapshot.tiles["3,1"]);
  assert.ok(!snapshot.tiles["2,2"]);
  assert.equal(snapshot.tiles["1,2"].object?.skill, "Arcana");
  assert.deepEqual(snapshot.tiles["1,3"], {});
  assert.deepEqual(
    snapshot.tokens.map((t) => t.name),
    ["Pip", "Friend", "Shade"],
  );
  assert.equal(snapshot.tokens[0].self, true);
  assert.doesNotMatch(
    JSON.stringify(snapshot),
    /secret-id|vault-id|destination|seat|dry|Private answer|Secret snare|dc/,
  );
  assert.equal(mapView(run, "", {}), null);
  assert.equal(mapView(run, "missing", {}), null);
  assert.throws(() =>
    playMap(run, "missing", { action: "check", request: "missing" }, () =>
      assert.fail(),
    ),
  );
});

test("Fog remembers static observations separately by seat, without tracking later changes", () => {
  const { run, view, actor, memory, layer } = game({
    "2,1": object("door", { open: true }),
    "3,1": {
      floor: "wood",
      ...object("chest", { open: false, opaque: false, passage: "free" }),
    },
  });
  run.plan.tokens.push({
    ...actor,
    id: "p2",
    seat: "seat2",
    name: "Sage",
    x: 3.5,
  });
  assert.equal(view().tokens.length, 2);
  const toggle = { action: "toggle", layer: start.layer, x: 2, y: 1 } as const;
  directMap(run, toggle);
  directMap(run, { ...toggle, x: 3 });
  assert.equal(view().tokens.length, 1);
  const remembered = view().tiles["3,1"];
  assert.equal(remembered.shadow, true);
  assert.equal(remembered.object?.open, false);
  assert.equal(remembered.floor, "wood");
  assert.equal(mapView(run, "seat2", {})?.tiles["3,1"].object?.open, true);
  layer.looks.push({
    id: "burned",
    name: "Burned",
    tiles: { "2,1": object("wall"), "3,1": { floor: "lava" } },
  });
  directMap(run, { action: "look", layer: start.layer, look: "burned" });
  assert.equal(view().tiles["2,1"].object?.kind, "wall");
  assert.deepEqual(view().tiles["3,1"], remembered);
  assert.equal(mapView(run, "seat1", {})?.tiles["3,1"], undefined);
  directMap(run, { action: "place", token: "p1", to: { ...start, x: 4.5 } });
  assert.deepEqual(view().tiles["3,1"], { floor: "lava" });
  assert.deepEqual(memory[start.layer]["3,1"], { floor: "lava" });
});

test("Interactions use actual reach, line of sight and lock state", () => {
  const { run, play, view, actor } = game({
    "2,1": object("door", { locked: true }),
    "3,1": object("chest", { opaque: false }),
    "1,2": object("lever", { opaque: false }),
    "0,1": object("wall"),
  });
  const interact = { action: "interact", x: 2, y: 1 } as const;
  const toggle = { action: "toggle", layer: start.layer, x: 2, y: 1 } as const;
  assert.throws(() => play(interact));
  assert.throws(() => play({ ...interact, x: 3 }));
  assert.throws(() => play({ ...interact, x: 0 }));
  assert.throws(() => play({ ...interact, x: 1.5 }));
  assert.throws(() => directMap(run, toggle));
  directMap(run, { ...toggle, action: "unlock" });
  assert.throws(() => directMap(run, { ...toggle, action: "unlock" }));
  play({ ...interact, x: 1, y: 2 });
  assert.equal(view().tiles["1,2"].object?.open, true);
  actor.y += 0.02;
  assert.throws(() => play(interact));
  actor.y -= 0.02;
  play(interact);
  assert.equal(view().tiles["2,1"].object?.open, true);
  play({ action: "move", passage: "free", x: 2.5, y: 1.5 });
  play({ ...interact, x: 3 });
  assert.equal(view().tiles["3,1"].object?.open, true);
  play({ ...interact, x: 3 });
  assert.equal(view().tiles["3,1"].object?.open, false);
});

test("Passage markers use layer order and stay neutral for same-level or incomplete links", () => {
  const { layer } = game();
  const layers = [{ ...layer, id: "z" }, layer, { ...layer, id: "a" }];
  assert.equal(linkDirection(layers, "z", "a"), "up");
  assert.equal(linkDirection(layers, "a", "z"), "down");
  assert.equal(linkDirection(layers, "a", "a"), undefined);
  assert.equal(linkDirection(layers, "unknown", "z"), undefined);
  assert.equal(linkDirection(layers, "z", "unknown"), undefined);
  const level = { layers, current: layer.id };
  const stairs = object("stairs").object!;
  assert.equal(passageDirection(stairs, level), undefined);
  stairs.destination = start;
  assert.equal(passageDirection(stairs, level), undefined);
  stairs.destination = { ...start, layer: "z" };
  assert.equal(passageDirection(stairs, level), "down");
  assert.equal(passageDirection(stairs), undefined);
  assert.equal(
    passageDirection({ ...stairs, kind: "portal" }, level),
    undefined,
  );
});

test("Players see and remember the direction of a visible stairway without its destination", () => {
  const destination = { layer: "private-id", x: 7.25, y: 6.75 };
  const { run, view, layer, memory } = game({
    "2,1": object("door", { open: true }),
    "3,1": object("stairs", { destination, name: "Spiral stair" }),
    "1,2": object("stairs", { destination, hidden: true }),
    "0,1": object("stairs", { destination: start }),
  });
  run.plan.layers.push({
    ...layer,
    id: destination.layer,
    name: "Private loft",
  });
  const first = view();
  const stair = first.tiles["3,1"].object!;
  assert.deepEqual(stair, {
    kind: "stairs",
    name: "Spiral stair",
    passage: "blocked",
    opaque: true,
    direction: "up",
  });
  assert.equal(passageDirection(stair), "up");
  assert.deepEqual(first.tiles["1,2"], {});
  assert.equal("direction" in first.tiles["0,1"].object!, false);
  const forbidden =
    /destination|private-id|secret-id|vault-id|Private loft|7\.25|6\.75/;
  assert.doesNotMatch(JSON.stringify(first), forbidden);
  assert.doesNotMatch(JSON.stringify(memory[layer.id]), forbidden);

  const door = { action: "toggle", layer: layer.id, x: 2, y: 1 } as const;
  directMap(run, door);
  run.plan.layers.reverse();
  const shadow = mapView(run, "seat1", structuredClone(memory))!.tiles["3,1"];
  assert.equal(shadow.shadow, true);
  assert.equal(passageDirection(shadow.object!), "up");
  assert.deepEqual(shadow.object, stair);
  directMap(run, door);
  assert.equal(view().tiles["3,1"].object?.direction, "down");
});

test("Travel links use their exact destination on the active layer appearance", () => {
  for (const kind of ["stairs", "rope", "ladder", "portal"] as const) {
    const destination = { layer: "tower", x: 3.18, y: 6.6 };
    const { run, actor, play, view, layer } = game({
      "1,2": object(kind, { destination, passage: "free", opaque: false }),
    });
    run.plan.layers.push({
      ...layer,
      id: "tower",
      name: "Tower",
      looks: [
        { id: "dry", name: "Upper", tiles: { "3,6": object("wall") } },
        { id: "clear", name: "Clear", tiles: {} },
      ],
    });
    const seen = view().tiles["1,2"].object!;
    assert.equal(seen.direction, kind === "portal" ? undefined : "up");
    assert.equal("destination" in seen, false);
    const travel = { action: "travel", x: 1, y: 2 } as const;
    assert.throws(() => play(travel));
    assert.equal(actor.layer, start.layer);
    directMap(run, { action: "look", layer: "tower", look: "clear" });
    play(travel);
    assert.equal(view().layer, "Tower");
    assert.equal(actor.x, destination.x);
    assert.equal(actor.y, destination.y);
    assert.deepEqual(view().tiles["1,2"], {});
    assert.throws(() => play(travel));
  }
});

test("Nearby mysteries share one PF2e roll and require explicit GM revelation for the exact look", () => {
  const secret = {
    hidden: true,
    skill: "Perception",
    range: 5,
    dc: 18,
    clue: "Hidden text",
  } as const;
  const { run, view, play, layer, request } = game({
    "1,2": object("trap", secret),
    "1,3": object("rune", secret),
    "0,1": object("lever", { ...secret, hidden: false, dc: 26 }),
    "1,0": object("statue", { ...secret, skill: "Society" }),
    "2,1": object("wall"),
    "3,1": object("chest", { ...secret, range: 20 }),
  });
  const reveal = {
    action: "reveal",
    check: "roll-0",
    object: "trap-secret-id",
  } as const;
  assert.throws(() => play({ action: "interact", x: 1, y: 2 }));
  play(request("Perception"), 1, 18);
  assert.deepEqual(
    run.checks[0].matches.map((m) => m.success),
    [false, false],
  );
  assert.throws(() => directMap(run, reveal));
  play(request("Perception"), 20, 17);
  assert.deepEqual(
    run.checks[0].matches.map((m) => m.success),
    [true, true],
  );
  assert.doesNotMatch(JSON.stringify(view()), /Hidden text/);
  const success = { ...reveal, check: "roll-1" };
  assert.throws(() => directMap(run, { ...success, object: "rune-secret-id" }));
  layer.looks.push({ ...structuredClone(layer.looks[0]), id: "wet" });
  directMap(run, { action: "look", layer: start.layer, look: "wet" });
  assert.throws(() => directMap(run, success));
  directMap(run, { action: "look", layer: start.layer, look: "dry" });
  directMap(run, success);
  assert.throws(() => directMap(run, success));
  assert.equal(view().tiles["1,2"].object?.clue, "Hidden text");
  directMap(run, { ...success, object: "lever-secret-id" });
  assert.equal(view().tiles["0,1"].object?.skill, undefined);
  assert.equal(view().tiles["0,1"].object?.clue, "Hidden text");
  for (let i = 0; i < 51; i++) play(request("Perception"));
  assert.equal(run.checks.length, 50);
  assert.deepEqual(run.checks[0].matches, []);
});

test("GM orders preserve one active token per player and control reserves and locations", () => {
  const { run, view, actor } = game();
  run.plan.tokens.push(
    { ...actor, id: "p2", name: "Unassigned", seat: undefined },
    {
      ...actor,
      id: "rat",
      name: "Rat",
      kind: "creature",
      reserve: true,
      seat: undefined,
    },
  );
  directMap(run, { action: "spawn", token: "rat" });
  assert.equal(view().tokens.length, 2);
  directMap(run, { action: "withdraw", token: "rat" });
  assert.equal(view().tokens.length, 1);
  assert.throws(() =>
    directMap(run, { action: "assign", token: "p2", seat: "seat1" }),
  );
  assert.throws(() =>
    directMap(run, { action: "assign", token: "rat", seat: "seat2" }),
  );
  assert.throws(() => directMap(run, { action: "withdraw", token: "p1" }));
  assert.throws(() => directMap(run, { action: "spawn", token: "unknown" }));
  assert.throws(() =>
    directMap(run, { action: "look", layer: start.layer, look: "unknown" }),
  );
  assert.throws(() =>
    directMap(run, { action: "place", token: "p1", to: { ...start, x: 10 } }),
  );
  assert.throws(() =>
    directMap(run, {
      action: "place",
      token: "p1",
      to: { ...start, layer: "unknown" },
    }),
  );
  directMap(run, { action: "assign", token: "p1", seat: "" });
  assert.equal(view(), null);
  directMap(run, { action: "assign", token: "p2", seat: "seat1" });
  assert.equal(view().tokens[0].name, "Unassigned");
});

test("A door closing or wall appearing under a token blocks movement and sight until cleared", () => {
  const { run, play, view, layer, request } = game({
    "1,1": object("door", { open: true }),
    "2,1": object("rune", {
      skill: "Arcana",
      dc: 15,
      range: 10,
      opaque: false,
      passage: "free",
    }),
  });
  const step = { action: "move", passage: "free", x: 2.05, y: 1.5 } as const;
  const close = { action: "toggle", layer: start.layer, x: 1, y: 1 } as const;
  directMap(run, close);
  assert.equal(view().tiles["2,1"], undefined);
  assert.throws(() => play(step));
  play(request("Arcana"));
  assert.deepEqual(run.checks[0].matches, []);
  play({ action: "interact", x: 1, y: 1 });
  assert.equal(view().tiles["2,1"].object?.kind, "rune");
  layer.looks.push({
    id: "collapse",
    name: "Collapse",
    tiles: { "1,1": object("wall") },
  });
  directMap(run, { action: "look", layer: start.layer, look: "collapse" });
  assert.equal(view().tiles["2,1"].shadow, true);
  assert.throws(() => play(step));
  directMap(run, { action: "place", token: "p1", to: { ...start, x: 2.5 } });
  play(step);
});

test("A short sight radius applies to actual points even on a large tile", () => {
  const { run, play, actor, view } = game();
  run.plan.sight = 5;
  run.plan.feet = 20;
  actor.x = 1.9;
  run.plan.tokens.push({
    ...actor,
    id: "rat",
    name: "Rat",
    kind: "creature",
    seat: undefined,
    x: 1.6,
  });
  assert.equal(view().tokens.length, 1);
  assert.deepEqual(Object.keys(view().tiles), ["1,1"]);
  play({ action: "move", passage: "free", x: 2.1, y: 1.5 });
  assert.equal(view().tiles["1,1"].shadow, true);
  assert.deepEqual(view().tiles["2,1"], {});
  assert.equal(view().tokens[0].self, true);
});

test("Valid travel needs a connection and no opaque tile between actor and object", () => {
  const { actor, play } = game({
    "1,1": object("wall"),
    "1,2": object("portal", { destination: { ...start, x: 4.8 } }),
    "0,1": object("lever", { passage: "free", opaque: false }),
  });
  actor.x = 0.9;
  actor.y = 1.8;
  assert.throws(() => play({ action: "travel", x: 1, y: 2 }));
  assert.throws(() => play({ action: "travel", x: 0, y: 1 }));
  actor.y = 2.2;
  play({ action: "travel", x: 1, y: 2 });
  assert.equal(actor.x, 4.8);
});

test("Crossing consecutive obstacles can switch movement at the boundary", () => {
  const { play } = game({
    "2,1": object("boulder", { passage: "climb" }),
    "3,1": object("pit", { passage: "leap", opaque: false }),
  });
  const enter = { action: "move", passage: "climb", x: 2.5, y: 1.5 } as const;
  play(enter);
  assert.throws(() => play({ ...enter, x: 2.9, passage: "free" }));
  assert.throws(() => play({ ...enter, x: 4.5, passage: "free" }));
  play({ ...enter, x: 4.5, passage: "leap" });
});

test("Travel cannot bypass a lock through a direct request", () => {
  const { play, run, actor } = game({
    "2,1": object("portal", {
      destination: { ...start, x: 4.2 },
      locked: true,
    }),
  });
  const travel = { action: "travel", x: 2, y: 1 } as const;
  assert.throws(() => play(travel));
  directMap(run, { ...travel, action: "unlock", layer: start.layer });
  play(travel);
  assert.equal(actor.x, 4.2);
});

test("A wide gate blocks each tile and can be unlocked and opened at its far edge", () => {
  const { view, actor, play, run, layer } = game({
    "2,0": object("tomb-door", { height: 3, locked: true }),
  });
  const forward = { action: "move", x: 3.5, y: 1.5, passage: "free" } as const;
  const order = { layer: layer.id, x: 2, y: 2 };
  assert.equal(view().tiles["3,1"], undefined);
  assert.throws(() => play(forward), /clear path/);
  assert.throws(() => play({ action: "interact", x: 2, y: 1 }), /unlocked/);
  directMap(run, { ...order, action: "unlock" });
  play({ action: "interact", x: 2, y: 1 });
  assert.equal(view().tiles["2,0"].object!.open, true);
  play(forward);
  assert.equal(actor.x, 3.5);
  directMap(run, { ...order, action: "toggle" });
  assert.equal(view().tiles["2,1"].object!.open, false);
  assert.equal(view().tiles["1,1"].shadow, true);
});

test("Discovery checks any part once, and each observed slice retains only its last public state", () => {
  const { view, play, run, actor, layer, request } = game({
    "2,0": object("feast-table", {
      facing: "right",
      width: 3,
      height: 3,
      opaque: false,
      hidden: true,
      clue: "Latch",
      skill: "Perception",
      range: 10,
      dc: 15,
    }),
  });
  assert.deepEqual(view().tiles["3,1"], {});
  play(request("Perception"));
  const check = run.checks[0];
  assert.equal(check.matches.length, 1);
  directMap(run, {
    action: "reveal",
    check: check.id,
    object: check.matches[0].object,
  });
  run.plan.sight = 5;
  // Only the middle of the near edge is in range. No other slices enter memory.
  const visible = view();
  assert.deepEqual(visible.tiles["2,1"].offset, { x: 0, y: 1 });
  assert.equal(visible.tiles["2,1"].object!.clue, "Latch");
  assert.equal(visible.tiles["2,0"].object, undefined);
  assert.equal(visible.tiles["3,1"].object, undefined);
  assert.ok(!JSON.stringify(visible).includes("secret-id"));
  assert.throws(
    () => play({ action: "move", x: 2.5, y: 1.5, passage: "free" }),
    /clear path/,
  );
  actor.x = 5.5;
  layer.looks[0].tiles["2,0"].object!.name = "New table";
  layer.looks[0].tiles["2,0"].object!.facing = "back";
  const changed = view();
  assert.equal(changed.tiles["2,1"].object!.name, "feast-table");
  assert.equal(changed.tiles["2,1"].object!.facing, "right");
  assert.equal(changed.tiles["4,1"].object!.facing, "back");
  assert.equal(changed.tiles["2,1"].shadow, true);
  assert.equal(changed.tiles["4,1"].object!.name, "New table");
  assert.deepEqual(changed.tiles["4,1"].offset, { x: 2, y: 1 });
});

test("A search request limits the skill, area and player and ends on a floor or assignment change", () => {
  const secret = {
    hidden: true,
    skill: "Perception",
    dc: 15,
    range: 20,
  } as const;
  const { run, play, view, actor, layer } = game({
    "2,1": object("trap", secret),
    "1,2": object("statue", secret),
  });
  run.plan.tokens.push({ ...actor, id: "p2", seat: "seat2" });
  const request = {
    action: "requestCheck",
    seat: "seat1",
    skill: "Perception",
    area: { ...start, x: 2.1 },
    radius: 0,
    secret: true,
  } as const;
  assert.throws(
    () => directMap(run, { ...request, area: { ...start, x: 10 } }),
    /area/,
  );
  directMap(run, request);
  assert.throws(() => directMap(run, request), /Finish/);
  const move = { action: "check", request: view().check!.id } as const;
  assert.equal(mapView(run, "seat2", {})?.check, undefined);
  assert.throws(
    () => playMap(run, "seat2", move, () => assert.fail()),
    /current/,
  );
  assert.throws(() =>
    directMap(run, {
      action: "ruleCheck",
      request: move.request,
      ruling: "Too early",
    }),
  );
  play(move);
  assert.deepEqual(
    run.checks[0].matches.map((m) => m.object),
    ["trap-secret-id"],
  );
  assert.equal(view().check!.status, "rolled");
  assert.ok(!("roll" in view().check!));
  assert.throws(() => play(move), /current/);
  assert.throws(() =>
    directMap(run, { action: "cancelCheck", request: move.request }),
  );
  directMap(run, {
    action: "ruleCheck",
    request: move.request,
    ruling: "Loose stone.",
  });
  directMap(run, request);
  layer.looks.push({ ...layer.looks[0], id: "rain" });
  directMap(run, { action: "look", layer: layer.id, look: "rain" });
  assert.equal(view().check!.status, "cancelled");
  directMap(run, request);
  run.plan.layers.push({ ...layer, id: "cellar" });
  directMap(run, {
    action: "place",
    token: actor.id,
    to: { ...start, layer: "cellar" },
  });
  assert.equal(view().check!.status, "cancelled");
  directMap(run, { action: "assign", token: actor.id, seat: "seat3" });
  assert.equal(mapView(run, "seat3", {})?.check, undefined);
});

test("A moving light only illuminates visible surfaces and never refreshes unseen memory", () => {
  const { run, view, play, actor, layer, request } = game({
    "3,1": object("chest", { opaque: false, open: false }),
    "1,2": object("lever", { opaque: false, open: false }),
    "2,1": object("trap", {
      hidden: true,
      skill: "Perception",
      range: 5,
      dc: 10,
    }),
    "4,1": object("wall"),
  });
  directMap(run, { action: "lighting", layer: layer.id, light: "dark" });
  const target = { ...start, x: 2.5 };
  assert.deepEqual(view().tiles, {});
  assert.deepEqual(
    view().tokens.map((t) => t.self),
    [true],
  );
  assert.throws(
    () => play({ action: "move", passage: "free", x: 2.5, y: 1.5 }),
    /visible/,
  );
  assert.throws(() => play({ action: "interact", x: 1, y: 2 }), /visible/);
  play(request("Perception"));
  assert.deepEqual(run.checks[0].matches, []);
  directMap(run, { action: "placeNpc", name: "Watchman", to: start });
  const light = run.plan.tokens[1];
  directMap(run, {
    action: "senses",
    token: light.id,
    vision: "ordinary",
    light: 5,
  });
  assert.equal(view().tiles["3,1"].dim, true);
  assert.equal(view().tiles["2,1"].dim, undefined);
  assert.equal(view().tiles["4,1"], undefined);
  play(request("Perception"));
  assert.equal(run.checks[0].matches.length, 1);
  directMap(run, {
    action: "senses",
    token: actor.id,
    vision: "low-light",
    light: 0,
  });
  assert.equal(view().tiles["3,1"].dim, undefined);
  directMap(run, {
    action: "place",
    token: light.id,
    to: { ...target, x: 5.5 },
  });
  directMap(run, { action: "toggle", layer: layer.id, x: 3, y: 1 });
  assert.equal(view().tiles["3,1"].shadow, true);
  assert.equal(view().tiles["3,1"].object!.open, false);
  assert.ok(!view().tokens.some((t) => t.name === "Watchman"));
  directMap(run, {
    action: "senses",
    token: actor.id,
    vision: "darkvision",
    light: 0,
  });
  assert.equal(view().tiles["3,1"].object!.open, true);
  assert.equal(view().tiles["5,1"], undefined);
  directMap(run, {
    action: "senses",
    token: actor.id,
    vision: "ordinary",
    light: 0,
  });
  directMap(run, { action: "place", token: light.id, to: start });
  directMap(run, { action: "withdraw", token: light.id });
  assert.equal(view().tiles["1,1"].shadow, true);
  directMap(run, { action: "lighting", layer: layer.id, light: "dim" });
  assert.equal(view().tiles["1,1"].dim, true);
});
