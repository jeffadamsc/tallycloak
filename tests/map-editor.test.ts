import { archiveExample, placeSpawn } from "./legacy-map-fixture.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addFloor,
  adjacentFloor,
  groundFloor,
  growMap,
  highestFirst,
  blankMap,
  center,
  deleteSelection,
  fitsMap,
  isPairedLink,
  itemsIn,
  mapCrop,
  minimumMapSize,
  moveSelection,
  newLayer,
  objectPreset,
  paint,
  placeLink,
  removeLook,
  resizeMap,
  retargetLink,
  tileKey,
  setObjectSize,
} from "../apps/web/map-editor-tools.ts";
import { presetGroups } from "../packages/domain/map-presets.ts";
import {
  buildPreset,
  placePreset,
  presetAngles,
  presetSite,
} from "../apps/web/map-preset-tools.ts";
import { validateMap } from "../apps/api/map-schema.ts";
import { directMap, mapView, playMap } from "../packages/domain/map-play.ts";
import {
  propGroups,
  propViewIndex,
  propViewSheets,
  propsByKind,
  propSheets,
} from "../packages/domain/map-props.ts";
import {
  isDoor,
  layerTiles,
  mapKinds,
  occupiedTiles,
  type MapRun,
} from "../packages/domain/maps.ts";

const seat = "a".repeat(32);

test("Floor creation extends only the ends and keeps ground fixed through a rename", () => {
  const plan = blankMap(),
    ground = plan.layers[0];
  const basement = addFloor(plan, ground, "down");
  assert.equal(adjacentFloor(plan.layers, basement, "up"), ground);
  assert.equal(adjacentFloor(plan.layers, ground, "down"), basement);
  const before = structuredClone(plan);
  assert.throws(() => addFloor(plan, basement, "up"), /highest or lowest/);
  assert.throws(() => addFloor(plan, ground, "down"), /highest or lowest/);
  assert.deepEqual(plan, before);
  const cellar = addFloor(plan, basement, "down");
  const roof = addFloor(plan, ground, "up");
  ground.name = "Atrium";
  assert.deepEqual(highestFirst(plan.layers), [roof, ground, basement, cellar]);
  assert.deepEqual(plan.layers, [cellar, basement, ground, roof]);
  assert.equal(groundFloor(validateMap(plan)).id, ground.id);
  for (let i = 0; i < 4; i++) addFloor(plan, plan.layers.at(-1)!, "up");
  assert.throws(() => addFloor(plan, cellar, "down"), /8 layers/);
  assert.equal(plan.layers.length, 8);
  assert.throws(
    () => validateMap({ ...plan, groundLayer: "missing" }),
    /ground level/,
  );
});

test("A placed inn leaves themed ground, solid basement rock and upper void outside its walls", () => {
  const plan = blankMap(),
    entry = plan.layers[0];
  placePreset(
    plan,
    entry,
    entry.looks[0],
    buildPreset(presetGroups.Inn[1], 90),
    { x: 3, y: 2 },
  );
  const [cellar, ground, loft, roof] = plan.layers;
  const at = (layer: typeof entry, key: string) =>
    layerTiles(plan, layer, layer.looks[0])[key];
  assert.deepEqual(at(cellar, "0,0"), { solid: true });
  assert.equal(at(ground, "0,0"), undefined);
  assert.deepEqual(at(loft, "0,0"), { floor: "void" });
  assert.deepEqual(at(roof, "0,0"), { floor: "void" });
  for (const [i, l] of plan.layers.entries()) {
    assert.equal(at(l, "3,2")?.floor, ["stone", "wood", "wood", "roof"][i]);
    assert.equal(l.looks[0].tiles["0,0"], undefined);
  }
  growMap(plan, "left");
  assert.deepEqual(at(cellar, "0,0"), { solid: true });
  assert.equal(at(roof, "3,2")?.floor, "void");
  assert.equal(at(roof, "4,2")?.floor, "roof");
  plan.groundLayer = loft.id;
  assert.equal(at(loft, "0,0"), undefined);
  assert.equal(at(ground, "0,0")?.solid, true);
  plan.layers.reverse();
  assert.equal(at(ground, "0,0")?.floor, "void");
  assert.equal(at(roof, "0,0")?.solid, true);
  validateMap(plan);
});

test("Unpainted rooms, custom floors and one-way landings survive the exterior fill", () => {
  const plan = blankMap(),
    ground = plan.layers[0],
    upper = addFloor(plan, ground, "up"),
    lower = addFloor(plan, ground, "down");
  const here = { x: 1, y: 1 };
  for (const l of [upper, lower]) {
    const look = l.looks[0];
    const get = (key: string) => layerTiles(plan, l, look)[key];
    const exterior = l === upper ? { floor: "void" } : { solid: true };
    assert.deepEqual(get("0,0"), exterior);
    assert.deepEqual(itemsIn(look, [], here), []);
    paint(
      plan,
      l,
      look,
      { object: objectPreset("wall") },
      here,
      { x: 6, y: 6 },
      "Outline",
    );
    look.tiles["3,1"].object = { ...objectPreset("door"), open: true };
    assert.equal(get("3,3"), undefined);
    assert.deepEqual(get("3,0"), exterior);
    paint(
      plan,
      l,
      look,
      { floor: "wood" },
      { x: 3, y: 0 },
      { x: 3, y: 0 },
      "Area",
    );
    assert.deepEqual(get("3,0"), { floor: "wood" });
    paint(
      plan,
      l,
      look,
      { erase: "Floor" },
      { x: 3, y: 0 },
      { x: 3, y: 0 },
      "Area",
    );
    assert.deepEqual(get("3,0"), exterior);
    const other = newLayer("Other").looks[0];
    l.looks.push(other);
    assert.deepEqual(layerTiles(plan, l, other)["3,3"], exterior);
    assert.deepEqual(other.tiles, {});
  }
  const link = { layer: upper.id, x: 10.5, y: 6.5 };
  placeLink(
    plan,
    ground,
    ground.looks[0],
    here,
    objectPreset("portal"),
    link,
    false,
  );
  assert.deepEqual(upper.looks[0].tiles["10,6"], { floor: "stone" });
  retargetLink(
    plan,
    ground,
    ground.looks[0],
    here,
    { ...link, layer: lower.id },
    false,
  );
  assert.deepEqual(lower.looks[0].tiles["10,6"], { floor: "stone" });
  validateMap(plan);
});

test("Older maps infer ground without reordering their existing connections", () => {
  const plan = blankMap();
  delete plan.groundLayer;
  const ground = plan.layers[0];
  const basement = newLayer("Undercroft");
  plan.layers.unshift(basement);
  assert.equal(groundFloor(validateMap(plan)).id, ground.id);
  ground.name = "Lobby";
  placeSpawn(
    plan,
    { layer: ground.id, x: 0.5, y: 0.5 },
    { kind: "player", name: "Guide", reserve: false },
  );
  assert.equal(groundFloor(validateMap(plan)).id, ground.id);
  addFloor(plan, basement, "down");
  assert.equal(plan.groundLayer, ground.id);
});

test("New maps have room for a party and resizing preserves every look and landing", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  assert.equal(plan.width, 32);
  assert.equal(plan.height, 24);
  assert.equal(fitsMap(plan, 4, 4), true);
  assert.equal(fitsMap(plan, 3, 48), false);
  assert.equal(fitsMap(plan, 48, 49), false);
  assert.equal(fitsMap(plan, 10.5, 10), false);
  layer.looks.push({
    id: "copy",
    name: "Winter",
    tiles: { "4,12": { floor: "ice" } },
  });
  placeLink(
    plan,
    layer,
    look,
    { x: 1, y: 1 },
    objectPreset("portal"),
    { layer: layer.id, x: 21.75, y: 4.25 },
    false,
  );
  assert.deepEqual(minimumMapSize(plan), { width: 22, height: 13 });
  assert.equal(fitsMap(plan, 21, 13), false);
  assert.equal(fitsMap(plan, 22, 12), false);
  assert.equal(fitsMap(plan, 22, 13), true);
  const example = archiveExample([]);
  assert.equal(example.width, 16);
  assert.equal(example.height, 10);
  assert.deepEqual(
    example.tokens.map((t) => t.art),
    [undefined, "scholar", "clockwork"],
  );
});

test("A confirmed crop removes only outlying tiles, tokens and broken passages across every look", () => {
  const plan = blankMap(),
    main = plan.layers[0],
    base = main.looks[0],
    cellar = newLayer("Cellar");
  plan.layers.push(cellar);
  placeLink(
    plan,
    main,
    base,
    { x: 1, y: 1 },
    objectPreset("ladder"),
    { layer: cellar.id, x: 10.5, y: 4.5 },
    true,
  );
  base.tiles["1,1"].floor = "wood";
  base.tiles["7,6"] = { floor: "stone", object: objectPreset("chest") };
  base.tiles["9,7"] = { object: objectPreset("door") };
  cellar.looks.push({
    id: "cold",
    name: "Frozen",
    tiles: { "0,8": { floor: "ice" } },
  });
  for (const x of [7.95, 8])
    placeSpawn(
      plan,
      { x, y: 3.5, layer: main.id },
      { kind: "npc", name: "Guard", reserve: false },
    );
  const original = structuredClone(plan);
  assert.deepEqual(mapCrop(plan, 8, 8), {
    floors: 1,
    objects: 1,
    links: 2,
    tokens: 1,
  });
  assert.throws(() => resizeMap(plan, 8, 8), /crop/i);
  assert.throws(() => resizeMap(plan, 3, 75, true), /4.*48/);
  assert.deepEqual(plan, original);
  resizeMap(plan, 8, 8, true);
  assert.deepEqual(base.tiles["1,1"], { floor: "wood" });
  assert.deepEqual(base.tiles["7,6"], original.layers[0].looks[0].tiles["7,6"]);
  assert.equal(base.tiles["9,7"], undefined);
  assert.deepEqual(plan.tokens, original.tokens.slice(0, 1));
  assert.ok(cellar.looks.every((v) => !Object.keys(v.tiles).length));
  validateMap(plan);
  resizeMap(plan, 48, 48);
  assert.deepEqual(minimumMapSize(plan), { width: 8, height: 7 });
  validateMap(plan);
});

test("A stacked token can move and be deleted without disturbing the floor or object beneath it", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const p = { x: 2.75, y: 3.25 },
    to = { x: 6, y: 4 };
  const npc = {
    kind: "npc",
    name: "Courier",
    reserve: true,
    npc: "courier",
  } as const;
  look.tiles["2,3"] = { object: objectPreset("rune"), floor: "ice" };
  placeSpawn(
    plan,
    { layer: layer.id, ...p },
    { kind: "player", name: "Ari", seat, reserve: false },
  );
  placeSpawn(plan, { layer: layer.id, ...p }, npc);
  assert.throws(
    () => placeSpawn(plan, { layer: layer.id, ...to }, npc),
    /already/,
  );
  const [first, last] = plan.tokens;
  const stack = itemsIn(look, plan.tokens, p);
  assert.deepEqual(
    stack.map((s) => s.tokenId),
    [last.id, first.id, undefined],
  );
  const moved = moveSelection(plan, layer, look, [stack[0]], p, to);
  assert.deepEqual(moved, [{ x: 6.5, y: 4.5, tokenId: last.id }]);
  assert.deepEqual(last, {
    ...npc,
    id: last.id,
    layer: layer.id,
    x: 6.75,
    y: 4.25,
  });
  assert.equal(first.x, p.x);
  assert.equal(look.tiles["2,3"].object?.kind, "rune");
  deleteSelection(plan, look, [...moved, stack[2]]);
  assert.deepEqual(plan.tokens, [first]);
  assert.deepEqual(look.tiles, { "2,3": { floor: "ice" } });
  validateMap(plan);
});

test("A one-way link cannot land on itself even when dragging a group", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const a = { x: 1.5, y: 1.5 },
    b = { x: 2.5, y: 1.5 };
  look.tiles["2,1"] = { object: objectPreset("rune") };
  placeLink(
    plan,
    layer,
    look,
    a,
    objectPreset("portal"),
    { layer: layer.id, ...b },
    false,
  );
  const before = structuredClone(plan);
  assert.throws(
    () => moveSelection(plan, layer, look, [a, b], a, b),
    /separate/,
  );
  assert.deepEqual(plan, before);
  moveSelection(plan, layer, look, [a, b], a, { x: 0.5, y: 1.5 });
  assert.deepEqual(look.tiles["0,1"].object?.destination, {
    layer: layer.id,
    ...b,
  });
});

test("A marquee can move overlapping groups atomically while preserving both floors and item IDs", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const a = { x: 2, y: 2 },
    b = { x: 3, y: 2 };
  const chest = { ...objectPreset("chest"), locked: true },
    wall = objectPreset("wall");
  look.tiles["2,2"] = { floor: "wood", object: chest };
  look.tiles["3,2"] = { object: wall };
  look.tiles["4,2"] = { floor: "sand" };
  placeSpawn(
    plan,
    { layer: layer.id, x: 2.5, y: 3.5 },
    { kind: "npc", name: "Guide", reserve: false },
  );
  const picks = itemsIn(look, plan.tokens, { x: 4, y: 4 }, { x: 1, y: 1 });
  const moved = moveSelection(plan, layer, look, picks, a, b);
  assert.deepEqual(look.tiles, {
    "2,2": { floor: "wood" },
    "3,2": { object: chest },
    "4,2": { floor: "sand", object: wall },
  });
  assert.equal(plan.tokens[0].x, 3.5);
  look.tiles["6,2"] = { object: objectPreset("door") };
  look.tiles["3,5"] = { floor: "void" };
  placeSpawn(
    plan,
    { layer: layer.id, x: 7.5, y: 2.5 },
    { kind: "npc", name: "Guard", reserve: true },
  );
  const before = structuredClone(plan);
  for (const target of [
    { x: 5, y: 2 },
    { x: 6, y: 2 },
    { x: 3, y: 4 },
    { x: 31, y: 2 },
    { x: 3, y: 23 },
  ]) {
    assert.throws(
      () => moveSelection(plan, layer, look, moved, b, target),
      /clear tile|solid ground|inside/,
    );
    assert.deepEqual(plan, before);
  }
  deleteSelection(plan, look, moved);
  assert.equal(plan.tokens[0].name, "Guard");
  assert.deepEqual(look.tiles["4,2"], { floor: "sand" });
  assert.equal(look.tiles["3,2"], undefined);
  validateMap(plan);
});

test("Moving paired links updates both ends together and protects a return shared by copied looks", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const a = { x: 2.5, y: 2.5 },
    b = { x: 3.5, y: 2.5 };
  placeLink(
    plan,
    layer,
    look,
    a,
    objectPreset("rope"),
    { layer: layer.id, ...b },
    true,
  );
  moveSelection(plan, layer, look, [a, b], a, b);
  assert.deepEqual(look.tiles["3,2"].object?.destination, {
    layer: layer.id,
    x: 4.5,
    y: 2.5,
  });
  assert.deepEqual(look.tiles["4,2"].object?.destination, {
    layer: layer.id,
    ...b,
  });
  const cellar = newLayer("Cellar"),
    stairs = { x: 5.5, y: 5.5 };
  plan.layers.push(cellar);
  placeLink(
    plan,
    layer,
    look,
    a,
    objectPreset("stairs"),
    { layer: cellar.id, ...stairs },
    true,
  );
  layer.looks.push({ ...structuredClone(look), id: "night", name: "Night" });
  const before = structuredClone(plan);
  assert.throws(
    () => moveSelection(plan, layer, look, [a], a, stairs),
    /shares its return/,
  );
  assert.deepEqual(plan, before);
  moveSelection(plan, cellar, cellar.looks[0], [stairs], stairs, b);
  for (const v of layer.looks)
    assert.deepEqual(v.tiles["2,2"].object?.destination, {
      layer: cellar.id,
      ...b,
    });
  deleteSelection(plan, layer.looks[1], [a]);
  moveSelection(plan, layer, look, [a], a, stairs);
  assert.deepEqual(cellar.looks[0].tiles["3,2"].object?.destination, {
    layer: layer.id,
    ...stairs,
  });
  validateMap(plan);
});

function stackedMap() {
  const plan = blankMap(),
    lower = plan.layers[0],
    upper = newLayer("Tower"),
    base = lower.looks[0],
    top = upper.looks[0],
    at = { x: 3.5, y: 5.5 },
    destination = { layer: upper.id, ...at };
  plan.layers.push(upper);
  return { plan, lower, upper, base, top, at, destination };
}

test("Both endpoints of a new pair need solid, unoccupied tiles", () => {
  const { plan, lower, base, top, at, destination } = stackedMap();
  const add = () =>
    placeLink(plan, lower, base, at, objectPreset("stairs"), destination, true);
  for (const look of [base, top]) {
    for (const obstacle of [
      { floor: "void" } as const,
      { object: objectPreset("rune") },
    ]) {
      look.tiles["3,5"] = obstacle;
      const before = structuredClone(plan);
      assert.throws(add, /clear/);
      assert.deepEqual(plan, before);
      delete look.tiles["3,5"];
    }
  }
  add();
  assert.ok(isPairedLink(plan, lower, base, at));
  assert.equal(isPairedLink(plan, lower, base, { x: 0, y: 0 }), false);
  validateMap(plan);
});

test("Editing a landing preserves both ends' details and can switch between paired and one-way", () => {
  const { plan, lower, upper, base, top, at, destination } = stackedMap();
  const roof = newLayer("Roof");
  plan.layers.push(roof);
  top.tiles["3,5"] = { floor: "wood" };
  placeLink(
    plan,
    lower,
    base,
    at,
    { ...objectPreset("stairs"), name: "Spiral" },
    destination,
    true,
  );
  const source = structuredClone(base.tiles["3,5"].object!);
  top.tiles["3,5"].object!.name = "Secret spiral";
  const back = structuredClone(top.tiles["3,5"].object!);
  const next = { layer: roof.id, x: 6.25, y: 1.75 };
  const landing = roof.looks[0];
  landing.tiles["6,1"] = { floor: "stone", object: objectPreset("wall") };
  const before = structuredClone(plan);
  for (const blocked of [
    next,
    { ...at, layer: lower.id },
    { ...next, x: -1 },
    { ...next, layer: "missing" },
  ]) {
    assert.throws(
      () => retargetLink(plan, lower, base, at, blocked, true),
      /clear|different|inside/,
    );
    assert.deepEqual(plan, before);
  }
  delete landing.tiles["6,1"].object;
  retargetLink(plan, lower, base, at, next, true);
  assert.deepEqual(base.tiles["3,5"].object, { ...source, destination: next });
  assert.deepEqual(top.tiles["3,5"], { floor: "wood" });
  assert.deepEqual(landing.tiles["6,1"].object, back);
  assert.equal(isPairedLink(plan, upper, top, at), false);
  assert.ok(isPairedLink(plan, roof, landing, next));
  retargetLink(plan, lower, base, at, next, true);
  assert.deepEqual(landing.tiles["6,1"].object, back);
  retargetLink(plan, lower, base, at, next, false);
  assert.deepEqual(landing.tiles["6,1"], { floor: "stone" });
  assert.equal(isPairedLink(plan, lower, base, at), false);
  retargetLink(plan, lower, base, at, destination, true);
  assert.deepEqual(top.tiles["3,5"].object?.destination, {
    ...at,
    layer: lower.id,
  });
  assert.deepEqual(base.tiles["3,5"].object, source);
  validateMap(plan);
});

test("A copied departure can be retargeted without disconnecting another look", () => {
  const { plan, lower, upper, base, top, at, destination } = stackedMap();
  placeLink(plan, lower, base, at, objectPreset("ladder"), destination, true);
  const night = { ...structuredClone(base), id: "night", name: "Night" };
  lower.looks.push(night);
  const old = structuredClone(top.tiles["3,5"]);
  const other = { layer: upper.id, x: 6.5, y: 5.5 };
  assert.throws(
    () => retargetLink(plan, lower, night, at, destination, false),
    /shares its return/,
  );
  retargetLink(plan, lower, night, at, other, true);
  assert.deepEqual(top.tiles["3,5"], old);
  assert.notEqual(top.tiles["6,5"].object?.id, old.object?.id);
  assert.deepEqual(top.tiles["6,5"].object?.destination, {
    ...at,
    layer: lower.id,
  });
  assert.deepEqual(base.tiles["3,5"].object?.destination, destination);
  assert.deepEqual(night.tiles["3,5"].object?.destination, other);
  assert.ok(isPairedLink(plan, lower, night, at));
  assert.ok(isPairedLink(plan, lower, base, at));
  retargetLink(plan, lower, night, at, destination, true);
  assert.deepEqual(top.tiles, { "3,5": old });
  assert.ok(isPairedLink(plan, lower, night, at));
  validateMap(plan);
});

test("Removing a look keeps returns only while another matching departure remains", () => {
  const { plan, lower, base, top, at, destination } = stackedMap();
  placeLink(plan, lower, base, at, objectPreset("stairs"), destination, true);
  const original = structuredClone(plan);
  assert.throws(() => removeLook(plan, lower, base), /one look/);
  assert.deepEqual(plan, original);
  const night = { ...structuredClone(base), id: "night" };
  const winter = { id: "winter", name: "Winter", tiles: {} };
  lower.looks.push(night, winter);
  assert.equal(removeLook(plan, lower, base), night);
  assert.equal(lower.active, night.id);
  assert.ok(isPairedLink(plan, lower, night, at));
  assert.equal(removeLook(plan, lower, night), winter);
  assert.deepEqual(top.tiles, {});
  validateMap(plan);
});

test("Retargeting a link with a return only in another look keeps that layout intact", () => {
  const { plan, lower, upper, base, top, at, destination } = stackedMap();
  placeLink(plan, lower, base, at, objectPreset("rope"), destination, true);
  const summer = { id: "summer", name: "Summer", tiles: {} };
  upper.looks.push(summer);
  upper.active = summer.id;
  const next = { ...destination, x: 5.5 };
  const back = structuredClone(top.tiles["3,5"]);
  retargetLink(plan, lower, base, at, next, true);
  assert.deepEqual(top.tiles, { "5,5": back });
  assert.deepEqual(summer.tiles, {});
  assert.ok(isPairedLink(plan, lower, base, at));
  validateMap(plan);
});

test("A group can slide overlapping stair pairs without overwriting a blocked landing", () => {
  const { plan, lower, upper, base, top, at, destination } = stackedMap();
  const second = { ...at, x: 4.5 };
  for (const start of [at, second])
    placeLink(
      plan,
      lower,
      base,
      start,
      objectPreset("stairs"),
      { ...destination, ...start },
      true,
    );
  placeSpawn(
    plan,
    { layer: upper.id, x: 5.5, y: 5.5 },
    { kind: "npc", name: "Guard", reserve: false },
  );
  const before = structuredClone(plan);
  const slide = () =>
    moveSelection(plan, lower, base, [at, second], at, second);
  assert.throws(slide, /token/);
  assert.deepEqual(plan, before);
  plan.tokens = [];
  slide();
  for (const look of [base, top]) {
    assert.equal(look.tiles["3,5"], undefined);
    assert.equal(look.tiles["4,5"].object?.destination?.x, 4.5);
    assert.equal(look.tiles["5,5"].object?.destination?.x, 5.5);
  }
  validateMap(plan);
});

test("Dragging stairs, ropes or ladders moves both ends in matching looks and checks every landing first", () => {
  for (const kind of ["stairs", "rope", "ladder"] as const) {
    const { plan, lower, upper, base, top, at, destination } = stackedMap();
    placeLink(plan, lower, base, at, objectPreset(kind), destination, true);
    const night = { ...structuredClone(base), id: "night", name: "Night" };
    const winter = { ...structuredClone(top), id: "winter", name: "Winter" };
    lower.looks.push(night);
    upper.looks.push(winter);
    const to = { x: 8.5, y: 4.5 };
    for (const obstacle of [
      { floor: "void" } as const,
      { object: objectPreset("chest") },
    ]) {
      winter.tiles["8,4"] = obstacle;
      const before = structuredClone(plan);
      assert.throws(
        () => moveSelection(plan, lower, base, [at], at, to),
        /clear|solid/,
      );
      assert.deepEqual(plan, before);
    }
    winter.tiles["8,4"] = { floor: "ice" };
    night.tiles["3,5"].floor = "wood";
    const original = structuredClone(plan);
    moveSelection(plan, upper, top, [at], at, to);
    for (const look of [base, night, top, winter]) {
      const other = lower.looks.includes(look) ? upper : lower;
      assert.deepEqual(look.tiles["8,4"].object?.destination, {
        layer: other.id,
        ...to,
      });
      assert.equal(look.tiles["3,5"]?.object, undefined);
    }
    assert.deepEqual(night.tiles["3,5"], { floor: "wood" });
    moveSelection(plan, lower, night, [to], to, at);
    assert.deepEqual(plan, original);
    validateMap(plan);
  }
});

test("Deleting, erasing or replacing the last aligned departure clears only its reciprocal", () => {
  for (const brush of [
    { erase: "Object" },
    { erase: "Everything" },
    { object: objectPreset("wall") },
  ] as const) {
    const { plan, lower, upper, base, top, at, destination } = stackedMap();
    top.tiles["3,5"] = { floor: "sand" };
    placeLink(plan, lower, base, at, objectPreset("stairs"), destination, true);
    const other = { ...structuredClone(base), id: "other" };
    lower.looks.push(other);
    const reverse = { ...structuredClone(top), id: "reverse" };
    upper.looks.push(reverse);
    const unrelated = { ...structuredClone(top), id: "unrelated" };
    unrelated.tiles["3,5"].object!.destination!.x = 4.5;
    upper.looks.push(unrelated);
    deleteSelection(plan, other, [at]);
    assert.ok(isPairedLink(plan, lower, base, at));
    paint(plan, lower, base, brush, at, at, "Line");
    assert.deepEqual(top.tiles["3,5"], { floor: "sand" });
    assert.deepEqual(reverse.tiles["3,5"], { floor: "sand" });
    assert.equal(unrelated.tiles["3,5"].object?.destination?.x, 4.5);
    assert.equal(
      base.tiles["3,5"]?.object?.kind,
      "object" in brush ? "wall" : undefined,
    );
    validateMap(plan);
  }
});

test("A portal keeps its landing when dragged or removed, even on matching coordinates", () => {
  const { plan, lower, base, top, at, destination } = stackedMap();
  placeLink(plan, lower, base, at, objectPreset("portal"), destination, true);
  const to = { x: 8.5, y: 5.5 };
  moveSelection(plan, lower, base, [at], at, to);
  assert.deepEqual(base.tiles["8,5"].object?.destination, destination);
  assert.deepEqual(top.tiles["3,5"].object?.destination, {
    layer: lower.id,
    ...to,
  });
  moveSelection(plan, lower, base, [to], to, at);
  deleteSelection(plan, base, [at]);
  assert.equal(top.tiles["3,5"].object?.kind, "portal");
  validateMap(plan);
});

test("The archive example can be saved and played through from either end of the stairs", () => {
  const plan = validateMap(archiveExample([{ id: seat, name: "Ari" }]));
  const run: MapRun = { plan, checks: [] },
    [vault, hall] = plan.layers;
  assert.equal(vault.name, "Flooded vault");
  assert.equal(hall.name, "Hall of echoes");
  const view = () => mapView(run, seat, {})!;
  const roll = () => ({ id: "roll", die: 10, total: 12 });
  assert.equal(view().tiles["3,4"].object, undefined);
  directMap(run, {
    action: "requestCheck",
    seat,
    area: plan.tokens[0],
    radius: 10,
    skill: "Perception",
    secret: false,
  });
  playMap(run, seat, { action: "check", request: view().check!.id }, roll);
  const [match] = run.checks[0].matches;
  assert.equal(match.success, true);
  directMap(run, { action: "reveal", check: "roll", object: match.object });
  assert.match(view().tiles["3,4"].object!.clue!, /shadow/);
  const move = (x: number, y: number) =>
    playMap(run, seat, { action: "move", passage: "free", x, y }, roll);
  move(3.5, 4.5);
  playMap(run, seat, { action: "interact", x: 4, y: 4 }, roll);
  move(5.5, 4.5);
  move(5.5, 5.5);
  assert.throws(() => move(13.5, 5.5), /path/);
  directMap(run, { action: "look", layer: hall.id, look: hall.looks[1].id });
  move(13.5, 5.5);
  const stairs = () =>
    playMap(run, seat, { action: "travel", x: 13, y: 4 }, roll);
  stairs();
  assert.equal(view().layer, vault.name);
  assert.ok(!view().tokens.some((t) => t.kind === "creature"));
  stairs();
  assert.equal(view().layer, hall.name);
  assert.equal(validateMap(archiveExample([])).tokens[0].seat, undefined);
});

test("Painting in reverse preserves floors and objects separately and gives each wall a distinct ID", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const a = { x: 4.9, y: 3.01 },
    b = { x: 1.1, y: 1.95 };
  paint(plan, layer, look, { object: objectPreset("wall") }, a, b, "Outline");
  assert.equal(Object.keys(look.tiles).length, 10);
  paint(plan, layer, look, { floor: "ice" }, b, a, "Area");
  assert.equal(Object.keys(look.tiles).length, 12);
  assert.deepEqual(look.tiles["3,2"], { floor: "ice" });
  assert.equal(look.tiles["1,1"].object?.kind, "wall");
  validateMap(plan);
  paint(plan, layer, look, { erase: "Floor" }, b, a, "Area");
  assert.equal(Object.keys(look.tiles).length, 10);
  paint(plan, layer, look, { erase: "Object" }, a, b, "Outline");
  assert.deepEqual(look.tiles, {});
  paint(plan, layer, look, { floor: "water" }, a, b, "Line");
  assert.deepEqual(Object.keys(look.tiles), ["4,3", "3,2", "2,2", "1,1"]);
});

test("Paired links land on the starting look, protect existing objects and constrain resizing", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0],
    target = newLayer("Treehouse");
  const base = target.looks[0];
  target.looks.unshift({ name: "Winter", id: "winter", tiles: {} });
  plan.layers.push(target);
  const point = { x: 0.1, y: 1.1 },
    dest = { layer: target.id, x: 8.5, y: 1.5 };
  const ladder = objectPreset("ladder");
  placeLink(plan, layer, look, point, ladder, dest, true);
  assert.equal(target.looks[0].tiles[tileKey(dest)], undefined);
  assert.deepEqual(base.tiles[tileKey(dest)].object?.destination, {
    ...center(point),
    layer: layer.id,
  });
  assert.throws(
    () => placeLink(plan, layer, look, point, ladder, dest, true),
    /clear/,
  );
  assert.throws(
    () =>
      placeLink(
        plan,
        layer,
        look,
        point,
        ladder,
        { ...point, layer: layer.id },
        true,
      ),
    /different/,
  );
  paint(plan, target, base, { erase: "Object" }, dest, dest, "Line");
  assert.equal(fitsMap(plan, 8, 6), false);
  assert.equal(fitsMap(plan, 9, 6), true);
  validateMap(plan);
});

test("Assigned players move between layers without duplication and erasing respects layer boundaries", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    lower = newLayer("Cellar");
  plan.layers.push(lower);
  const player = {
    kind: "player",
    name: "Scout",
    reserve: false,
    seat,
  } as const;
  const point = { x: 5.5, y: 1.5, layer: layer.id },
    below = { ...point, layer: lower.id };
  placeSpawn(plan, point, player);
  placeSpawn(plan, below, player);
  assert.equal(plan.tokens.length, 1);
  assert.equal(fitsMap(plan, 5, 4), false);
  const npc = { kind: "npc", name: "Warden", reserve: true } as const;
  placeSpawn(plan, point, npc);
  paint(
    plan,
    layer,
    layer.looks[0],
    { erase: "Everything" },
    point,
    point,
    "Area",
  );
  assert.equal(plan.tokens.length, 1);
  assert.equal(plan.tokens[0].layer, lower.id);
  for (let i = 1; i < 100; i++) placeSpawn(plan, point, npc);
  assert.throws(() => placeSpawn(plan, point, npc), /100/);
  placeSpawn(plan, point, player);
  validateMap(plan);
});

test("The scenery catalogue has unique saved kinds, complete sheets and valid presets", () => {
  const plan = blankMap(),
    look = plan.layers[0].looks[0];
  assert.equal(new Set(propSheets).size, propGroups.length);
  for (const sheet of propViewSheets) {
    const cells = [...propViewIndex.values()].filter(
      (v) => v.left === sheet || v.back === sheet,
    );
    assert.deepEqual(
      cells.map((v) => v.index),
      Array.from({ length: 16 }, (_, i) => i),
    );
  }
  assert.equal(mapKinds.length, propGroups.length * 16 + 3);
  let n = 0;
  for (const { sheet, props } of propGroups) {
    assert.equal(props.length, 16);
    for (const [index, [kind]] of props.entries()) {
      const art = propsByKind.get(kind)!;
      assert.equal(art.sheet, sheet);
      assert.equal(art.index, index);
      if (kind === "ladder" || kind === "portal") continue;
      const object = objectPreset(kind);
      assert.ok(!object.name.includes("-"));
      look.tiles[(n % plan.width) + "," + Math.floor(n / plan.width)] = {
        object,
      };
      n++;
    }
  }
  assert.equal(objectPreset("ships-wheel").name, "Ship's wheel");
  assert.equal(objectPreset("bookcase").opaque, true);
  assert.equal(objectPreset("rug").passage, "free");
  assert.equal(objectPreset("spike-pit").passage, "leap");
  assert.deepEqual(validateMap(plan), plan);
});

test("One large table can be selected, resized, moved and erased from any covered tile", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    look = layer.looks[0];
  const start = { x: 2, y: 2 },
    edge = { x: 4, y: 3 };
  const object = { ...objectPreset("table"), width: 3, height: 2 };
  paint(plan, layer, look, { object }, { x: 0, y: 0 }, start, "Line");
  paint(plan, layer, look, { floor: "wood" }, start, edge, "Area");
  const table = look.tiles["2,2"].object!;
  const tiles = occupiedTiles(look);
  assert.equal(tiles["4,3"].object, table);
  assert.equal(look.tiles["4,3"].object, undefined);
  assert.deepEqual(validateMap(plan), plan);
  const picks = itemsIn(look, [], edge);
  assert.deepEqual(picks, [center(start)]);
  assert.deepEqual(itemsIn(look, [], start, edge), picks);
  assert.throws(
    () =>
      paint(
        plan,
        layer,
        look,
        { object: objectPreset("crate") },
        edge,
        edge,
        "Line",
      ),
    /large object/,
  );
  assert.throws(
    () => paint(plan, layer, look, { object }, start, start, "Line"),
    /clear/,
  );
  assert.throws(
    () =>
      placeLink(
        plan,
        layer,
        look,
        edge,
        objectPreset("portal"),
        { layer: layer.id, x: 1, y: 1 },
        false,
      ),
    /clear starting/,
  );
  assert.throws(
    () =>
      placeLink(
        plan,
        layer,
        look,
        { x: 1, y: 1 },
        objectPreset("portal"),
        { layer: layer.id, ...edge },
        true,
      ),
    /landing/,
  );
  assert.throws(
    () => moveSelection(plan, layer, look, picks, edge, { x: 32, y: 3 }),
    /inside/,
  );
  look.tiles["5,3"] = { object: objectPreset("barrel") };
  assert.throws(
    () => moveSelection(plan, layer, look, picks, edge, { x: 5, y: 3 }),
    /in the way/,
  );
  assert.throws(
    () => setObjectSize(plan, look, start, { ...table, width: 4 }),
    /clear/,
  );
  assert.throws(
    () => setObjectSize(plan, look, start, { ...table, width: 32 }),
    /inside/,
  );
  setObjectSize(plan, look, start, { ...table, width: 2 });
  const moved = moveSelection(plan, layer, look, picks, { x: 3, y: 3 }, edge);
  assert.deepEqual(moved, [{ x: 3.5, y: 2.5 }]);
  assert.equal(look.tiles["3,2"].object!.id, table.id);
  assert.equal(look.tiles["2,2"].floor, "wood");
  paint(plan, layer, look, { erase: "Object" }, edge, edge, "Line");
  assert.deepEqual(look.tiles["3,2"], { floor: "wood" });
  assert.deepEqual(look.tiles["4,3"], { floor: "wood" });
});

test("A crop removes a partly clipped object once and preserves the floors inside", () => {
  const plan = blankMap(),
    look = plan.layers[0].looks[0];
  look.tiles["3,2"] = {
    floor: "marble",
    object: { ...objectPreset("feast-table"), width: 4, height: 3 },
  };
  look.tiles["6,4"] = { floor: "stone" };
  assert.deepEqual(minimumMapSize(plan), { width: 7, height: 5 });
  assert.deepEqual(mapCrop(plan, 5, 4), {
    floors: 1,
    objects: 1,
    links: 0,
    tokens: 0,
  });
  assert.throws(() => resizeMap(plan, 5, 4), /crop/);
  resizeMap(plan, 5, 4, true);
  assert.deepEqual(look.tiles, { "3,2": { floor: "marble" } });
});

test("The server rejects overlaps, invalid extents and large connecting pieces", () => {
  const plan = blankMap(),
    look = plan.layers[0].looks[0];
  const object = { ...objectPreset("table"), width: 3, height: 2 };
  look.tiles["2,2"] = { object };
  look.tiles["4,3"] = { object: objectPreset("chair") };
  assert.throws(() => validateMap(plan), /overlap/);
  delete look.tiles["4,3"];
  for (const change of [
    { width: 31 },
    { height: 23 },
    { height: 1.5 },
    { width: 0 },
    { kind: "fence" },
    { kind: "wall" },
    { kind: "ladder", destination: { layer: plan.layers[0].id, x: 5, y: 5 } },
  ]) {
    look.tiles["2,2"].object = Object.assign({}, object, change);
    assert.throws(() => validateMap(plan));
  }
});

test("Every scene has distinct variations that fit a small map and connect their floors", () => {
  const names = new Set<string>();
  for (const [category, variants] of Object.entries(presetGroups)) {
    assert.ok(variants.length >= 2, category);
    const layouts = new Set(
      variants.map((v) => JSON.stringify(v.floors.map((f) => f.rows))),
    );
    assert.equal(layouts.size, variants.length, category);
    for (const variant of variants) {
      const { name } = variant;
      assert.ok(!names.has(name), name);
      names.add(name);
      const built = buildPreset(variant);
      const { layers, width, height } = validateMap(built.plan);
      const plan = blankMap(),
        layer = plan.layers[0];
      resizeMap(plan, 16, 10, false);
      placePreset(plan, layer, layer.looks[0], built, {
        x: 16 - width,
        y: 10 - height,
      });
      validateMap(plan);
      assert.equal(plan.layers[built.base], layer, name);
      if (category === "House" || category === "Inn")
        assert.ok(layers.length > 1, name);
      if (category === "Tavern" || category === "Cottage")
        assert.equal(layers.length, 1, name);
      if (category === "Bank")
        assert.ok(
          Object.values(layers[0].looks[0].tiles).some((t) => t.object?.locked),
          name,
        );
      // Doors can be opened by the GM. Walk from the edge on the entry
      // floor and from the first landing on every other floor.
      for (const [i, floor] of layers.entries()) {
        const tiles = occupiedTiles(floor.looks[0]);
        const walkable = new Set(
          Object.keys(tiles).filter((key) => {
            const o = tiles[key].object;
            return !o || isDoor(o.kind) || o.passage === "free";
          }),
        );
        const stairs = Object.keys(tiles).filter(
          (key) => tiles[key].object?.kind === "stairs",
        );
        const reachable = new Set(
          i === built.base
            ? [...walkable].filter((k) => {
                const [x, y] = k.split(",").map(Number);
                return !x || !y || x === width - 1 || y === height - 1;
              })
            : stairs.slice(0, 1),
        );
        assert.ok(reachable.size, name);
        for (const key of reachable) {
          const [x, y] = key.split(",").map(Number);
          for (const neighbor of [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
          ]) {
            const next = neighbor.join(",");
            if (walkable.has(next)) reachable.add(next);
          }
        }
        if (i > 0)
          assert.ok(
            stairs.some(
              (key) =>
                tiles[key].object!.destination?.layer === layers[i - 1].id,
            ),
            name,
          );
        for (const key of stairs) {
          assert.ok(reachable.has(key), name + " " + key);
          const [x, y] = key.split(",").map(Number);
          assert.ok(
            isPairedLink(
              built.plan,
              built.plan.layers[i],
              built.plan.layers[i].looks[0],
              { x, y },
            ),
            name,
          );
        }
      }
    }
  }
});

test("Placing an inn above ground reuses adjacent levels, the edited look and neighboring starting looks", () => {
  const plan = blankMap(),
    ground = plan.layers[0];
  const here = addFloor(plan, ground, "up");
  const alt = newLayer("Alternate").looks[0],
    cellar = newLayer("Cellar").looks[0];
  here.looks.push(alt);
  ground.looks.push(cellar);
  ground.active = cellar.id;
  const preset = buildPreset(presetGroups.Inn[1]);
  assert.equal(presetSite(plan, here, alt, preset, false).added, 2);
  placePreset(plan, here, alt, preset, { x: 1.9, y: 2.3 });
  const top = plan.layers[2];
  assert.deepEqual(
    plan.layers.map((l) => l.name),
    ["Ground floor", "Upper floor", "Sleeping loft", "Roof"],
  );
  assert.equal(groundFloor(plan), ground);
  assert.deepEqual(ground.looks[0].tiles, {});
  assert.deepEqual(here.looks[0].tiles, {});
  assert.equal(alt.tiles["1,2"].floor, "wood");
  assert.equal(cellar.tiles["1,2"].floor, "stone");
  assert.deepEqual(cellar.tiles["4,7"].object?.destination, {
    layer: here.id,
    x: 4.5,
    y: 7.5,
  });
  assert.deepEqual(alt.tiles["4,7"].object?.destination, {
    layer: ground.id,
    x: 4.5,
    y: 7.5,
  });
  assert.deepEqual(top.looks[0].tiles["9,7"].object?.destination, {
    layer: here.id,
    x: 9.5,
    y: 7.5,
  });
  assert.equal(presetSite(plan, here, alt, preset, false).added, 0);
  placePreset(plan, here, alt, preset, { x: 12, y: 2 });
  assert.equal(plan.layers.length, 4);
  assert.equal(plan.layers[3].looks[0].tiles["12,2"].floor, "roof");
  assert.notEqual(alt.tiles["1,2"].object?.id, alt.tiles["12,2"].object?.id);
  assert.equal(cellar.tiles["15,7"].object?.destination?.x, 15.5);
  validateMap(plan);
});

test("A rejected preset leaves all levels intact, even for conflicts away from the entrance", () => {
  const plan = blankMap(),
    ground = plan.layers[0],
    look = ground.looks[0];
  const inn = buildPreset(presetGroups.Inn[1]),
    at = { x: 2, y: 2 };
  function rejected(message: RegExp, replace = true, position = at) {
    const before = structuredClone(plan);
    assert.match(
      presetSite(plan, ground, look, inn, replace).issue(position) ?? "",
      message,
    );
    assert.throws(
      () => placePreset(plan, ground, look, inn, position, replace),
      message,
    );
    assert.deepEqual(plan, before);
  }
  rejected(/Move inward/, true, { x: 23, y: 2 });
  rejected(/Move inward/, true, { x: -1, y: 4 });
  const upper = addFloor(plan, ground, "up"),
    upstairs = upper.looks[0];
  upstairs.tiles["0,3"] = {
    object: { ...objectPreset("feast-table"), width: 3 },
  };
  rejected(/Upper floor.*3, 4/);
  delete upstairs.tiles["0,3"];
  placeSpawn(
    plan,
    { layer: upper.id, x: 3.5, y: 4.5 },
    { kind: "npc", name: "Guard", reserve: true },
  );
  rejected(/Upper floor/);
  plan.tokens = [];
  placeLink(
    plan,
    ground,
    look,
    { x: 0, y: 0 },
    objectPreset("stairs"),
    { layer: upper.id, x: 6.5, y: 5.5 },
    false,
  );
  rejected(/Upper floor/);
  delete look.tiles["0,0"];
  upstairs.tiles["2,2"] = { floor: "grass" };
  rejected(/Upper floor/, false);
  const full = structuredClone(plan);
  while (plan.layers.length < 8) addFloor(plan, plan.layers.at(-1)!, "up");
  rejected(/eight layers/);
  const base = full.layers[0];
  placePreset(full, base, base.looks[0], inn, at, true);
  assert.deepEqual(
    full.layers.map((l) => l.name),
    ["Wine cellar", "Ground floor", "Upper floor", "Roof"],
  );
  assert.equal(full.layers[2].looks[0].tiles["2,2"].floor, "wood");
  assert.equal(groundFloor(full), base);
  validateMap(full);
});

test("Every quarter-turn carries all floor tiles, object footprints and paired stairs to their new coordinates", () => {
  for (const preset of Object.values(presetGroups).flat()) {
    // Compare consecutive orientations tile by tile, including 270° back
    // to the original. Expanding footprints catches incorrect anchors.
    let previous = buildPreset(preset, 270).plan;
    for (const angle of presetAngles) {
      const { plan, base } = buildPreset(preset, angle);
      validateMap(plan);
      assert.equal(plan.layers[base].id, plan.groundLayer);
      assert.equal(plan.width, previous.height);
      assert.equal(plan.height, previous.width);
      for (const [i, layer] of plan.layers.entries()) {
        const before = occupiedTiles(previous.layers[i].looks[0]);
        const look = layer.looks[0],
          after = occupiedTiles(look);
        assert.equal(Object.keys(after).length, plan.width * plan.height);
        for (const [key, tile] of Object.entries(before)) {
          const [x, y] = key.split(",").map(Number);
          const at = { x: previous.height - 1 - y, y: x };
          const rotated = after[tileKey(at)];
          assert.equal(rotated.floor, tile.floor, preset.name);
          assert.equal(rotated.object?.kind, tile.object?.kind, preset.name);
          assert.equal(rotated.object?.locked, tile.object?.locked);
          if (!tile.object) continue;
          // Every multi-tile piece in the catalogue other than the flat,
          // round summoning circle has a distinct side and rear view.
          if (tile.offset && tile.object.kind !== "summoning-circle")
            assert.ok(propViewIndex.has(tile.object.kind), tile.object.kind);
          const facing = propViewIndex.has(tile.object.kind)
            ? [undefined, "left", "back", "right"][angle / 90]
            : undefined;
          assert.equal(rotated.object?.facing, facing, tile.object.kind);
          assert.equal(rotated.object?.width ?? 1, tile.object.height ?? 1);
          assert.equal(rotated.object?.height ?? 1, tile.object.width ?? 1);
          const landing = tile.object.destination;
          if (landing) {
            const target = previous.layers.findIndex(
              (l) => l.id === landing.layer,
            );
            assert.deepEqual(rotated.object?.destination, {
              ...center(at),
              layer: plan.layers[target].id,
            });
            assert.ok(isPairedLink(plan, layer, look, at), preset.name);
          }
        }
      }
      previous = plan;
    }
  }
});

test("Rotating a preset updates fit and upstairs collisions without changing the map", () => {
  const plan = blankMap(),
    ground = plan.layers[0],
    look = ground.looks[0];
  const upper = addFloor(plan, ground, "up");
  upper.looks[0].tiles["1,10"] = { object: objectPreset("statue") };
  const before = structuredClone(plan);
  const normal = buildPreset(presetGroups.Inn[0]);
  const sideways = buildPreset(presetGroups.Inn[0], 270);
  const site = presetSite(plan, ground, look, normal, false);
  const rotated = presetSite(plan, ground, look, sideways, false);
  assert.equal(site.issue({ x: 0, y: 0 }), undefined);
  assert.match(rotated.issue({ x: 0, y: 0 })!, /Upper floor/);
  const corner = { x: 22, y: 12 };
  assert.match(site.issue(corner)!, /12 × 10/);
  assert.equal(rotated.issue(corner), undefined);
  assert.deepEqual(plan, before);
  placePreset(plan, ground, look, sideways, corner);
  const bar = look.tiles["25,20"].object;
  assert.equal(bar?.kind, "bar-counter");
  assert.equal(bar.width, 2);
  assert.equal(bar.height, 3);
  assert.equal(occupiedTiles(look)["26,22"].object, bar);
  assert.deepEqual(look.tiles["23,13"].object?.destination, {
    layer: upper.id,
    x: 23.5,
    y: 13.5,
  });
  validateMap(plan);
});

test("Growing on all sides shifts every look, paired stairs, one-way destinations and fractional tokens together", () => {
  const plan = blankMap(),
    ground = plan.layers[0],
    look = ground.looks[0];
  placePreset(plan, ground, look, buildPreset(presetGroups.Inn[0]), {
    x: 0,
    y: 0,
  });
  const [, upper, roof] = plan.layers;
  const copy = structuredClone(look);
  copy.id = crypto.randomUUID();
  ground.looks.push(copy);
  placeLink(
    plan,
    ground,
    look,
    { x: 14, y: 4 },
    objectPreset("portal"),
    { layer: roof.id, x: 20.25, y: 12.75 },
    false,
  );
  placeSpawn(
    plan,
    { layer: upper.id, x: 13.25, y: 7.75 },
    { name: "Bard", reserve: true, kind: "npc" },
  );
  const bar = look.tiles["1,3"].object;
  growMap(plan, "right", 2);
  growMap(plan, "bottom");
  assert.equal(look.tiles["1,3"].object, bar);
  growMap(plan, "left", 3);
  growMap(plan, "top", 5);
  assert.equal(plan.width, 37);
  assert.equal(plan.height, 30);
  for (const l of ground.looks) {
    assert.equal(l.tiles["4,8"].object?.id, bar?.id);
    assert.equal(occupiedTiles(l)["6,9"].object?.id, bar?.id);
    assert.deepEqual(l.tiles["13,6"].object?.destination, {
      layer: upper.id,
      x: 13.5,
      y: 6.5,
    });
  }
  assert.deepEqual(upper.looks[0].tiles["13,6"].object?.destination, {
    layer: ground.id,
    x: 13.5,
    y: 6.5,
  });
  assert.equal(roof.looks[0].tiles["3,5"].floor, "roof");
  assert.deepEqual(look.tiles["17,9"].object?.destination, {
    layer: roof.id,
    x: 23.25,
    y: 17.75,
  });
  assert.equal(plan.tokens[0].x, 16.25);
  assert.equal(plan.tokens[0].y, 12.75);
  validateMap(plan);
  const before = structuredClone(plan);
  for (const n of [0, -1, 1.25, 12])
    assert.throws(() => growMap(plan, "left", n), /48/);
  assert.deepEqual(plan, before);
});

test("Roof sections follow the building around all turns, leaving outdoor tiles open", () => {
  for (const angle of presetAngles) {
    const plan = blankMap(),
      layer = plan.layers[0];
    const cottage = buildPreset(presetGroups.Cottage[1], angle);
    placePreset(plan, layer, layer.looks[0], cottage, { x: 2, y: 3 });
    const [, roof] = plan.layers;
    const tiles = roof.looks[0].tiles;
    assert.equal(Object.keys(tiles).length, 35);
    for (const [key, tile] of Object.entries(layer.looks[0].tiles)) {
      if (tile.object?.kind === "wall" || tile.object?.kind === "door")
        assert.equal(tiles[key]?.floor, "roof");
      if (tile.floor === "grass" || tile.object?.kind === "wildflowers")
        assert.equal(tiles[key], undefined);
    }
    validateMap(plan);
  }
  for (const group of [
    presetGroups.Forest,
    presetGroups.Ship,
    presetGroups.Graveyard,
  ]) {
    for (const variant of group)
      assert.equal(buildPreset(variant).cover, undefined);
  }
  const plan = blankMap(),
    ground = plan.layers[0];
  placePreset(
    plan,
    ground,
    ground.looks[0],
    buildPreset(presetGroups.Tavern[0], 0, false),
    { x: 0, y: 0 },
  );
  assert.equal(plan.layers.length, 1);
});

test("A new underground room fills the surface above without replacing objects, landings or finished floors", () => {
  for (const variant of [...presetGroups.Sewer, ...presetGroups.Mine]) {
    const plan = blankMap(),
      surface = plan.layers[0],
      street = surface.looks[0];
    const lower = addFloor(plan, surface, "down");
    street.tiles["1,2"] = { floor: "void" };
    street.tiles["2,3"] = { floor: "grass", object: objectPreset("tree") };
    placeLink(
      plan,
      surface,
      street,
      { x: 1, y: 1 },
      objectPreset("portal"),
      { layer: surface.id, x: 9.5, y: 5.5 },
      false,
    );
    const before = structuredClone(street.tiles["2,3"]);
    const room = buildPreset(variant);
    placePreset(plan, lower, lower.looks[0], room, { x: 0, y: 0 });
    assert.equal(plan.layers.at(-1), surface);
    assert.deepEqual(street.tiles["2,3"], before);
    assert.equal(street.tiles["1,1"].object?.destination?.x, 9.5);
    assert.equal(street.tiles["1,2"].floor, variant.cover!.material);
    assert.equal(
      Object.keys(street.tiles).length,
      room.plan.width * room.plan.height,
    );
    assert.ok(
      Object.values(street.tiles).every(
        (tile) => tile.floor && tile.floor !== "void",
      ),
    );
    validateMap(plan);
  }
});
