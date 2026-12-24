import assert from "node:assert/strict";
import { test } from "node:test";
import {
  archiveExample,
  blankMap,
  center,
  fitsMap,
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
