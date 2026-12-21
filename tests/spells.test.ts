import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  secondClass,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import {
  learn,
  learnGroup,
  magicChoices,
  spellSource,
  validateSpell,
  castCost,
  toggleSignature,
  suggestMagic,
  planSpells,
} from "../packages/domain/spells.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import type { Spell } from "../packages/domain/model.ts";

const wizard = () =>
  assemble(
    recommend({ name: "Sen", role: "Wizard", path: "School of Battle Magic" }),
    [],
  );
const noChange = () => assert.fail("Unexpected assignment");

test("Curriculum slots reject the wrong rank, a spell outside the school, a duplicate and non-wizards", () => {
  const s = wizard();
  const g = { mode: "curriculum" as const, rank: 1, labels: ["Force Barrage"] };
  assert.throws(
    () => learnGroup(s, { ...g, rank: 2 }, noChange),
    /class, level/,
  );
  assert.throws(
    () => learnGroup(s, { ...g, labels: ["Heal"] }, noChange),
    /school curriculum/,
  );
  assert.throws(() => learnGroup(sample, g, noChange), /class, level/);
  assert.equal(magicChoices(sample, { ...g, rank: 0 }).capacity, 0);
  assert.equal(magicChoices(sample, g).capacity, 0);
  const before = structuredClone(s);
  learnGroup(s, g, () => {});
  assert.throws(() => learnGroup(s, g, noChange), /No remaining curriculum/);
  assert.equal(s.spells.length, before.spells.length + 1);
  assert.equal(s.spells.at(-1)?.cost, "Curriculum · Rank 1");
  assert.deepEqual(planSpells(s, 11), []);
});

test("Ordinary and bonus slots enforce different requirements and protect a cantrip from duplicate assignment", () => {
  const s = wizard();
  const first = planSpells(s, 0)[0];
  assert.throws(() => learn(s, 0, [first, first], noChange), /distinct spells/);
  const fireball = {
    label: "Fireball",
    rank: 1,
    source: "Wizard",
    cost: "Wizard · Rank 1",
    prepared: true,
  };
  assert.throws(() => validateSpell(s, fireball), /minimum spell rank/);
  for (const cost of ["Focus Points", "Innate · Rank 1", null]) {
    assert.doesNotThrow(() => validateSpell(s, { ...fireball, cost }));
  }
  const manual = structuredClone(s);
  delete manual.progress;
  assert.doesNotThrow(() => validateSpell(manual, fireball));
  assert.ok(!s.spells.some((x) => x.label === first));
});

test("A signature belongs to its own rank and switching or clearing it leaves other ranks intact", () => {
  let s = assemble(recommend({ name: "Echo", role: "Bard" }), []);
  for (let n = 2; n <= 3; n++) s = nextLevel(s, propose(s));
  const one: Spell = {
    source: "Bard",
    rank: 1,
    label: "Soothe",
    cost: "Bard · Rank 1",
  };
  const two: Spell = { ...one, label: "Fear" };
  const higher: Spell = {
    ...one,
    rank: 2,
    label: "Invisibility",
    cost: "Bard · Rank 2",
    signature: true,
  };
  s.spells.push(one, two, higher);
  toggleSignature(s, one, () => {});
  assert.equal(castCost(s, one, 2), higher.cost);
  assert.throws(
    () => castCost(s, { ...higher, label: "Custom spell" }, 1),
    /Unavailable signature/,
  );
  toggleSignature(s, two, () => {});
  assert.equal(one.signature, undefined);
  assert.equal(two.signature, true);
  toggleSignature(s, two, () => {});
  assert.equal(two.signature, undefined);
  assert.equal(higher.signature, true);
});

test("Dual-class spell attribution follows curriculum, ranked pools and class grants separately", () => {
  const secondary = secondClass("Wizard", "School of Battle Magic");
  const s = assemble(
    recommend({ name: "Linn", role: "Bard", dual: secondary }),
    [],
  );
  const x = {
    source: "Curriculum",
    rank: 1,
    label: "Force Barrage",
    cost: "Curriculum · Rank 1",
  };
  assert.equal(spellSource(s, x).build.role, "Wizard");
  assert.equal(
    spellSource(s, { ...x, source: "Wizard", cost: null }).build.role,
    "Wizard",
  );
  assert.equal(
    spellSource(s, { ...x, source: "Wizard · Focus", cost: "Focus Points" })
      .build.role,
    "Wizard",
  );
  assert.equal(
    spellSource(s, { ...x, cost: "Wizard · Rank 1" }).build.role,
    "Wizard",
  );
  assert.equal(
    spellSource(s, { ...x, source: "Bard", cost: "Bard · Rank 1" }).build.role,
    "Bard",
  );
  const later = nextLevel(s, propose(s));
  assert.ok(suggestMagic(later, s).every((g) => g.rank <= 1));
  assert.equal(s.build.role, "Bard");
});

test("Wizard recommendations skip a cantrip curriculum when every option is already learned as a class cantrip", () => {
  const s = wizard();
  for (const label of ["Shield", "Telekinetic Projectile"])
    s.spells.push({ label, rank: 0, source: "Wizard", cost: null });
  const plan = suggestMagic(s);
  assert.ok(!plan.some((x) => x.rank === 0 && x.mode === "curriculum"));
  assert.ok(plan.some((x) => x.rank === 1 && x.mode === "curriculum"));
});
