import { test } from "node:test";
import assert from "node:assert/strict";
import {
  counteractGuide,
  counteractResult,
} from "../packages/domain/counteract.ts";
import { degrees } from "../packages/domain/dice.ts";
import { act } from "../packages/domain/engine.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("Counteract limits reflect the four degrees, relative rank and short suppression exceptions", () => {
  assert.deepEqual(
    degrees.map((g) => counteractResult(3, g)),
    [
      "Counteract failed",
      "Counteracts through rank 2",
      "Counteracts through rank 4",
      "Counteracts through rank 6",
    ],
  );
  for (const [i, g] of degrees.entries()) {
    for (let r = 0; r <= 10; r++) {
      const max = [-1, 2, 4, 6][i];
      assert.equal(
        counteractResult(3, g, r).startsWith("Counteracted"),
        r <= max,
      );
      assert.equal(
        counteractResult(3, g, r, true).startsWith("Suppressed"),
        i !== 0 && r > max && r <= max + 2,
      );
    }
  }
  assert.ok(counteractGuide("Dispel Magic", 2));
  assert.equal(counteractGuide("Cleanse Affliction", 2), undefined);
  assert.doesNotMatch(counteractGuide("Cleanse Affliction", 3)!, /curse/);
  assert.match(counteractGuide("Cleanse Affliction", 4)!, /curse/);
  for (const label of ["Sound Body", "Clear Mind"])
    assert.match(counteractGuide(label, 2)!, /condition/);
  assert.equal(counteractGuide("Slow", 3), undefined);
});
test("Casting checks share proficiency but counteracting ignores attack-only adjustments", () => {
  assert.equal(castingInfo(sample), undefined);
  const s = rangerSample();
  const base = castingInfo(s)!;
  const t = act(s, [
    {
      kind: "condition",
      label: "Blessing",
      value: 1,
      seconds: 0,
      adjustment: { targets: ["Spell attacks"], type: "status", amount: 2 },
    },
    { kind: "condition", label: "Frightened", value: 1, seconds: 0 },
  ]).state;
  const magic = castingInfo(t, t.spells[0])!;
  assert.equal(magic.counteract, base.counteract - 1);
  assert.equal(magic.attack, base.attack + 1);
  assert.equal(magic.dc, base.dc - 1);
  assert.match(magic.attackText, /Blessing/);
});

import { spellChoices } from "../packages/domain/spell-effects.ts";
import { frame } from "../packages/domain/model.ts";
import {
  sourceFor,
  afflictionGuides,
} from "../packages/content/affliction-guides.ts";
test("Counteracting one effect removes its conditions together. Suppression pauses their clocks and persistent damage until next turn", () => {
  const s = act(sample, [
    { kind: "mode", mode: "Encounter" },
    {
      kind: "condition",
      label: "Sickened",
      value: 2,
      origin: "Phantom Pain",
      sourceDC: 29,
      sourceRank: 5,
      seconds: 60,
    },
    {
      kind: "persistent",
      label: "mental",
      origin: "Phantom Pain",
      formula: "5d4",
    },
    {
      kind: "condition",
      label: "Sickened",
      value: 1,
      origin: "Other",
      seconds: 0,
    },
  ]).state;
  const option = spellChoices(s, "Sound Body", 2).find((x) =>
    x.label.includes("Phantom Pain"),
  )!;
  assert.equal(option.dc, 29);
  assert.equal(option.rank, 5);
  assert.equal(option.op.kind, "counteractCondition");
  if (option.op.kind !== "counteractCondition")
    throw Error("Unexpected operation");
  const target = option.op;
  const paused = act(s, [{ ...target, suppress: true }]).state;
  assert.equal(paused.effects.length, 1);
  assert.equal(paused.persistent, undefined);
  assert.equal(paused.suspensions?.[0].until, s.time + 6);
  assert.equal(frame.parse(paused).suspensions?.length, 1);
  const back = act(paused, [{ kind: "nextTurn" }]).state;
  assert.equal(back.suspensions, undefined);
  assert.equal(
    back.effects.find((x) => x.origin === "Phantom Pain")?.until,
    back.time + 60,
  );
  assert.equal(back.persistent?.[0].until, back.time + 60);
  const cured = act(back, [option.op]).state;
  assert.equal(cured.effects.length, 1);
  assert.equal(cured.persistent, undefined);
  assert.throws(() => act(cured, [option.op]), /eligible/);
  assert.throws(() => act(s, [{ ...target, spell: "clear mind" }]), /eligible/);
  const later = act(paused, [{ kind: "advance", seconds: 70 }]).state;
  assert.equal(later.effects.length, 1);
  assert.equal(later.persistent, undefined);
});
test("Clear Mind ends one named cause. Sound Body targets a poison once and excludes a disease", () => {
  const s = act(sample, [
    {
      kind: "condition",
      label: "Fleeing",
      value: 1,
      seconds: 6,
      origin: "Fear",
    },
    {
      kind: "condition",
      label: "Frightened",
      value: 3,
      seconds: 0,
      origin: "Fear",
    },
    { kind: "condition", label: "Frightened", value: 2, seconds: 0 },
  ]).state;
  const options = spellChoices(s, "Clear Mind", 2);
  assert.equal(options.length, 2);
  assert.deepEqual(
    act(s, [options[0].op]).state.effects.map((x) => x.origin),
    [undefined],
  );
  const paused = act(s, [
    {
      kind: "counteractCondition",
      spell: "clear mind",
      rank: 2,
      label: "Frightened",
      suppress: true,
    },
  ]).state;
  const returned = act(paused, [{ kind: "advance", seconds: 6 }]).state;
  assert.equal(returned.effects.find((x) => !x.origin)?.value, 2);
  const venomed = act(sample, [
    {
      kind: "affliction",
      source: sourceFor(afflictionGuides.get(3346)!),
      exposure: true,
      grade: "Critical failure",
      hits: [5],
    },
  ]).state;
  const choices = spellChoices(venomed, "Sound Body", 2);
  assert.equal(choices.length, 1);
  assert.equal(act(venomed, [choices[0].op]).state.afflictions, undefined);
  assert.equal(
    spellChoices(
      {
        ...venomed,
        afflictions: venomed.afflictions!.map((x) => ({
          ...x,
          type: "Disease" as const,
        })),
      },
      "Sound Body",
      2,
    ).length,
    0,
  );
});

test("Resuming a suppressed spell respects new overlapping effects and rejects malformed timers", () => {
  const s = act(sample, [
    {
      kind: "condition",
      label: "Sickened",
      value: 1,
      origin: "Phantom Pain",
      seconds: 60,
    },
    {
      kind: "persistent",
      label: "mental",
      origin: "Phantom Pain",
      formula: "1d4",
    },
    {
      kind: "counteractCondition",
      spell: "sound body",
      rank: 2,
      label: "Sickened",
      origin: "Phantom Pain",
      suppress: true,
    },
  ]).state;
  const advance = { kind: "advance" as const, seconds: 6 };
  for (const [formula, expected] of [
    ["6", "6"],
    ["1d8", "1d8"],
    ["1", "1d4"],
  ]) {
    const next = act(s, [
      { kind: "persistent", label: "mental", formula },
      advance,
    ]).state;
    assert.equal(next.persistent?.[0].formula, expected);
  }
  for (const value of [1, 2]) {
    const next = act(s, [
      {
        kind: "condition",
        label: "Sickened",
        value,
        origin: "Phantom Pain",
        seconds: 30,
      },
      advance,
    ]).state;
    assert.equal(next.effects.length, 1);
    assert.equal(next.effects[0].value, value);
  }
  assert.equal(
    act(s, [{ kind: "advance", seconds: 3 }]).state.suspensions?.length,
    1,
  );
  assert.throws(
    () => frame.parse({ ...s, time: s.time + 6 }),
    /Invalid suppressed/,
  );
});

test("Stage-bound sources require their own removal action and renewed effects never shorten existing timers", () => {
  const s = act(sample, [
    {
      kind: "condition",
      label: "Frightened",
      origin: "Aura",
      value: 1,
      seconds: 0,
    },
  ]).state;
  const op = {
    kind: "counteractCondition" as const,
    spell: "clear mind" as const,
    rank: 2,
    label: "Frightened",
    origin: "Aura",
    suppress: true as const,
  };
  const source = {
    label: "Aura",
    type: "Curse" as const,
    dc: null,
    save: "Will" as const,
    virulent: false,
    maxStage: 1,
    stage: 1,
  };
  assert.throws(() => act({ ...s, afflictions: [source] }, [op]), /eligible/);
  const returned = act(s, [
    op,
    {
      kind: "condition",
      label: "Frightened",
      origin: "Aura",
      value: 1,
      seconds: 0,
    },
    { kind: "advance", seconds: 6 },
  ]).state;
  assert.equal(returned.effects.length, 1);
  assert.equal(returned.effects[0].until, null);
});
