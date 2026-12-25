import { test } from "node:test";
import assert from "node:assert/strict";
import { changeEnvironment } from "../packages/domain/map-environment.ts";
import { mapView, directMap } from "../packages/domain/map-play.ts";
import { blankMap, objectPreset } from "../apps/web/map-editor-tools.ts";
import type { MapRun } from "../packages/domain/maps.ts";
test("Close the night entrance only", () => {
  const plan = blankMap(),
    layer = plan.layers[0],
    day = layer.looks[0];
  const door = objectPreset("door"),
    vault = { ...objectPreset("door"), locked: false },
    trap = objectPreset("trap");
  day.tiles = {
    "1,1": { object: door },
    "3,1": { object: vault },
    "2,1": { object: trap },
  };
  layer.looks.push({ ...structuredClone(day), id: "night" });
  plan.tokens = [
    {
      kind: "player",
      id: "hero",
      name: "Hero",
      seat: "pc",
      reserve: false,
      layer: layer.id,
      x: 2.5,
      y: 2.5,
    },
  ];
  const scope = { layer: layer.id, look: "night" };
  const run: MapRun = {
    plan,
    checks: [
      {
        id: "old",
        token: "hero",
        skill: "Perception",
        die: 20,
        total: 28,
        matches: [{ ...scope, object: trap.id, success: true }],
      },
    ],
  };
  const before = structuredClone(run);
  const lock = {
    ...scope,
    id: "lock",
    kind: "object" as const,
    object: door.id,
    locked: true,
    open: false,
  };
  const next = changeEnvironment(run, [
    lock,
    { ...scope, id: "night", kind: "look" },
    {
      ...scope,
      id: "trap",
      kind: "object",
      object: trap.id,
      armed: true,
      discovery: { mode: "hidden", skill: "Perception", dc: 15, range: 10 },
    },
  ]);
  assert.deepEqual(run, before);
  const [same, night] = next.plan.layers[0].looks;
  assert.deepEqual(same, day);
  assert.equal(night.tiles["1,1"].object!.locked, true);
  assert.equal(night.tiles["3,1"].object!.locked, false);
  assert.equal(mapView(next, "pc", {})!.tiles["2,1"].object, undefined);
  assert.throws(
    () => directMap(next, { action: "reveal", check: "old", object: trap.id }),
    /successful/,
  );
  const shown = changeEnvironment(next, [
    {
      ...scope,
      kind: "object",
      id: "show",
      object: trap.id,
      discovery: { mode: "public" },
    },
  ]);
  assert.equal(mapView(shown, "pc", {})!.tiles["2,1"].object!.kind, "trap");
  assert.doesNotMatch(JSON.stringify(mapView(shown, "pc", {})), /armed/);
  assert.throws(() => changeEnvironment(next, [lock, lock]));
  assert.throws(() => changeEnvironment(next, [{ ...lock, open: true }]));
  assert.throws(() => changeEnvironment(next, [{ ...lock, object: "gone" }]));
  assert.deepEqual(changeEnvironment(next, []), next);
});
