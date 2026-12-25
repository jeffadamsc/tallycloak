import assert from "node:assert/strict";
import { test } from "node:test";
import {
  archiveExample,
  blankMap,
  center,
  deleteSelection,
  fitsMap,
  mapCrop,
  resizeMap,
  itemsIn,
  minimumMapSize,
  moveSelection,
  newLayer,
  objectPreset,
  paint,
  placeLink,
  placeSpawn,
  tileKey,
} from "../apps/web/map-editor-tools.ts";
import { validateMap } from "../apps/api/map-schema.ts";
import { directMap, mapView, playMap } from "../packages/domain/map-play.ts";
import type { MapRun } from "../packages/domain/maps.ts";

const seat = "a".repeat(32);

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

test("The archive example can be saved and played through from either end of the stairs", () => {
  const plan = validateMap(archiveExample([{ id: seat, name: "Ari" }]));
  const run: MapRun = { plan, checks: [] },
    [hall, vault] = plan.layers;
  const view = () => mapView(run, seat, {})!;
  const roll = () => ({ id: "roll", die: 10, total: 12 });
  assert.equal(view().tiles["3,4"].object, undefined);
  playMap(run, seat, { action: "check", skill: "Perception" }, roll);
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
