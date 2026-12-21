import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { type State, frame } from "../packages/domain/model.ts";
import { active } from "../packages/domain/turn.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { restBlocker } from "../packages/domain/recovery.ts";
import { rollRange } from "../packages/domain/dice.ts";
import {
  persistentChoice,
  resolveTick,
} from "../packages/domain/persistent.ts";
const add = (s: State, label: string, formula: string, replace = false) =>
  act(s, [{ kind: "persistent", label, formula, replace }]).state;
const fire = { label: "fire", face: 14, dc: 15, faces: [4] };
const bleed = { label: "bleed", face: 15, dc: 15, faces: [] };
const both = () =>
  add(
    add(
      {
        ...sample,
        temp: 1,
        hp: 10,
        profile: { resistances: "fire 2, physical 1" },
      },
      "Fire",
      "1d6",
    ),
    "bleed",
    "3",
  );
test("Damage type determines stacking, ambiguous dice require a GM choice", () => {
  assert.deepEqual(rollRange("2d6 - d4 + 3"), { min: 1, max: 14 });
  assert.deepEqual(rollRange("4"), { min: 4, max: 4 });
  assert.equal(persistentChoice("1d6", "7"), "higher");
  assert.equal(persistentChoice("4", "3"), "lower");
  assert.equal(persistentChoice("1d6", "1d8"), "choose");
  assert.throws(() => add(sample, "acid", "0"));
  assert.throws(() => add(sample, "acid", "2d1"));
  assert.throws(() => add(sample, "acid", "2d6-5"));
  const s = both();
  assert.throws(() => add(s, "Bleed", "2", true), /higher/);
  assert.throws(() => add(s, "FIRE", "3"), /GM/);
  assert.equal(add(s, "Fire", "4", true).persistent?.length, 2);
  assert.equal(
    add(s, "bleed", "6").persistent?.find((x) => x.label === "bleed")?.formula,
    "6",
  );
  assert.throws(() =>
    frame.parse({ ...s, persistent: [...s.persistent!, s.persistent![0]] }),
  );
  assert.match(restBlocker(s)!, /persistent/);
});
test("End turn requires all rolls, each type recovers separately, temporary HP applies once", () => {
  const s = act(both(), [{ kind: "mode", mode: "Encounter" }]).state;
  assert.throws(() => act(s, [{ kind: "nextTurn" }]), /persistent/);
  assert.throws(
    () => act(s, [{ kind: "persistentTick", rolls: [fire, bleed] }]),
    /turn/i,
  );
  for (const rolls of [
    [fire],
    [fire, fire],
    [{ ...fire, faces: [8] }, bleed],
    [{ ...fire, amount: 10, faces: undefined }, bleed],
  ])
    assert.throws(() => act(s, [{ kind: "nextTurn", rolls }]));
  const t = act(s, [{ kind: "nextTurn", rolls: [bleed, fire] }]).state;
  assert.equal(t.hp, 7);
  assert.equal(t.temp, 0);
  assert.equal(t.turn?.number, 2);
  assert.equal(t.persistent?.length, 1);
  const healed = act(both(), [{ kind: "heal", amount: 100 }]).state;
  assert.equal(healed.persistent?.length, 1);
  assert.equal(healed.persistent?.[0].label, "fire");
  const dying = act({ ...s, hp: 1, temp: 0 }, [
    { kind: "nextTurn", rolls: [bleed, fire] },
  ]).state;
  assert.equal(active(dying, "Dying")?.value, 1);
  const next = act(dying, [
    {
      kind: "nextTurn",
      rolls: [{ ...fire, face: 10, dc: 10, faces: undefined, amount: 3 }],
    },
  ]).state;
  assert.equal(active(next, "Dying")?.value, 2);
  assert.equal(next.persistent, undefined);
});
test("Assisted recovery spends two actions for self, allows one extra check, no damage", () => {
  const s = act(both(), [{ kind: "mode", mode: "Encounter" }]).state;
  const op = {
    kind: "assistPersistent" as const,
    label: "fire",
    face: 1,
    dc: 10,
    self: true,
  };
  const t = act(s, [op]).state;
  assert.equal(t.hp, s.hp);
  assert.equal(t.turn?.actions, 1);
  assert.throws(() => act(t, [{ ...op, self: false }]), /once/);
  const next = act(t, [{ kind: "nextTurn", rolls: [fire, bleed] }]).state;
  assert.equal(
    act(next, [{ ...op, self: false, face: 10 }]).state.persistent,
    undefined,
  );
  assert.throws(() => act(next, [{ kind: "endPersistent", label: "cold" }]));
  assert.equal(
    act(next, [{ kind: "endPersistent", label: "fire" }]).state.persistent,
    undefined,
  );
});
test("Manual totals and digital faces both work outside combat, missing or extra rolls rejected", () => {
  const s = add(sample, "acid", "1d6");
  const rolls = [{ ...fire, label: "acid", face: 20 }];
  assert.equal(
    act(s, [{ kind: "persistentTick", rolls }]).state.persistent,
    undefined,
  );
  assert.throws(() => resolveTick(sample, rolls));
  assert.throws(() => resolveTick(s, [{ ...rolls[0], amount: 2 }]));
  assert.equal(
    resolveTick(s, [{ ...rolls[0], amount: 2, faces: undefined }]).amount,
    2,
  );
});
test("Immunity prevents the tick without skipping the recovery check", () => {
  const s = add({ ...sample, profile: { immunities: "fire" } }, "fire", "1d6");
  const continued = act(s, [{ kind: "persistentTick", rolls: [fire] }]);
  assert.equal(continued.state.hp, s.hp);
  assert.equal(continued.state.persistent?.length, 1);
  assert.ok(continued.changes.some((c) => String(c.before).includes("immune")));
  const recovered = act(continued.state, [
    { kind: "persistentTick", rolls: [{ ...fire, face: 15 }] },
  ]).state;
  assert.equal(recovered.hp, s.hp);
  assert.equal(recovered.persistent, undefined);
});
test("A doubled persistent spell multiplies the same dice instead of rolling another set", () => {
  const s = act(sample, [
    { kind: "persistent", label: "fire", formula: "1d6", multiplier: 2 },
  ]).state;
  assert.equal(resolveTick(s, [fire]).amount, 8);
  assert.throws(() =>
    resolveTick(s, [{ ...fire, faces: undefined, amount: 5 }]),
  );
  const t = act(s, [{ kind: "persistentTick", rolls: [fire] }]).state;
  assert.equal(t.persistent?.[0].multiplier, 2);
  assert.throws(() => add(t, "fire", "2"));
  assert.equal(add(t, "fire", "15").persistent?.[0].multiplier, undefined);
});
