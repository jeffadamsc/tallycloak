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

import { stats } from "../packages/domain/engine.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { outcomeEffect } from "../packages/domain/play.ts";

test("Acid Grip limits Speed only while its own persistent acid survives", () => {
  const s = act(sample, [
    { kind: "persistent", label: "acid", formula: "1d6", origin: "Acid Grip" },
  ]).state;
  const t = act(s, [
    { kind: "persistentTick", rolls: [{ ...fire, label: "acid" }] },
  ]).state;
  assert.equal(stats(t, "Speed").total, 20);
  assert.equal(stats(add(t, "acid", "7"), "Speed").total, 30);
  const recovered = act(t, [
    { kind: "assistPersistent", label: "acid", face: 15, dc: 15, self: false },
  ]).state;
  assert.equal(stats(recovered, "Speed").total, 30);
  assert.throws(
    () =>
      frame.parse({
        ...s,
        persistent: [...s.persistent!, { label: "acid", formula: "7" }],
      }),
    /Duplicate/,
  );
});

test("Phantom Pain uses its caster DC and ends on recovery or timeout independently of other Sickened sources", () => {
  const s = act(sample, [
    {
      kind: "persistent",
      label: "mental",
      formula: "1d4",
      origin: "Phantom Pain",
    },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Phantom Pain",
      sourceDC: 24,
      seconds: 60,
      value: 2,
    },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Nausea",
      seconds: 0,
      value: 1,
    },
  ]).state;
  const partial = act(s, [
    { kind: "condition", ...outcomeEffect(s, "Retch", "Success")! },
  ]).state;
  assert.equal(
    partial.effects.find((e) => e.origin === "Phantom Pain")?.sourceDC,
    24,
  );
  assert.equal(partial.persistent?.[0].until, s.time + 60);
  const remove = {
    kind: "condition" as const,
    label: "Sickened",
    origin: "Phantom Pain",
    seconds: 0,
    value: 0,
  };
  const well = act(partial, [remove]).state;
  assert.equal(well.persistent, undefined);
  assert.equal(active(well, "Sickened")?.origin, "Nausea");
  assert.equal(
    act(add(s, "mental", "12"), [remove]).state.persistent?.[0].formula,
    "12",
  );
  const timed = act(s, [{ kind: "advance", seconds: 60 }]).state;
  assert.equal(timed.persistent, undefined);
  assert.equal(timed.effects.length, 1);
});
test("Scar-Thick Skin only lowers bleed recovery DC, including especially effective help", async () => {
  const { persistentRecoveryDC } =
    await import("../packages/domain/persistent.ts");
  const s = rangerSample();
  assert.equal(persistentRecoveryDC(s, "bleed"), 15);
  s.progress!.feats.push({
    label: "Scar-Thick Skin",
    kind: "Ancestry",
    level: 5,
  });
  assert.equal(persistentRecoveryDC(s, "bleed"), 10);
  assert.equal(persistentRecoveryDC(s, "bleed", true), 5);
  assert.equal(persistentRecoveryDC(s, "fire", true), 10);
});

test("Ongoing damage explains its source, remaining time and effects without changing ordinary damage", async () => {
  const { lastingEffect } = await import("../packages/domain/persistent.ts");
  assert.match(
    lastingEffect({ label: "acid", formula: "1d6", origin: "Acid Grip" }, 0)!,
    /−10 feet/,
  );
  assert.match(
    lastingEffect(
      { label: "mental", formula: "1d4", origin: "Phantom Pain", until: 60 },
      48,
    )!,
    /12s/,
  );
  assert.equal(lastingEffect({ label: "acid", formula: "1d6" }, 0), undefined);
});
