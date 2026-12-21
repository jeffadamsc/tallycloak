import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats } from "../packages/domain/engine.ts";
import { rituals, recipe } from "../packages/content/rituals.ts";
import { ritualCheck } from "../packages/domain/rituals.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import type { Op } from "../packages/domain/model.ts";
import { currentMaxHP } from "../packages/domain/health.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import {
  assemble,
  recommend,
  secondClass,
} from "../packages/domain/planner.ts";
import { spellChoices, applySpell } from "../packages/domain/spell-effects.ts";
import { degrees } from "../packages/domain/dice.ts";
test("All Player Core rituals have ranked casting profiles, check roles and four results", () => {
  assert.equal(rituals.length, 32);
  for (const r of rituals) {
    for (let rank = r.rank; rank <= 10; rank++)
      for (const skill of r.skills) {
        const profile = recipe(r.id, rank, skill, 1);
        assert.equal(profile.outcomes.length, 4);
        assert.ok(profile.count >= profile.assists.length);
        assert.ok(profile.cost >= 0);
      }
    assert.throws(() => recipe(r.id, r.rank - 1, r.skills[0], 1), /rank/);
  }
  assert.equal(recipe(123, 7, "Religion", 14).cost, 2800);
  assert.equal(recipe(123, 10, "Religion", 20).count, 16);
  assert.equal(recipe(109, 6, "Nature", 8).cost, 300);
  assert.equal(recipe(115, 7, "Religion", 1).cost, 1400);
  assert.throws(() => recipe(107, 2, "Arcana", 2), /level/);
  assert.equal(recipe(124, 3, "Nature", 4).cost, 20);
  assert.throws(() => recipe(124, 3, "Nature", 11), /rank/);
});
test("A primary ritual requires knowledge, training and participants and charges exactly once even on failure", () => {
  const s = rangerSample();
  const op: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 107,
    rank: 2,
    skill: "Arcana",
    target: 0,
    face: 3,
    results: ["Failure"],
    pay: true,
    advance: true,
  };
  assert.throws(() => act(s, [op]), /Learn/);
  const trained = act(s, [{ kind: "learnRitual", id: 107 }]).state;
  assert.throws(() => act(trained, [op]), /expert/i);
  trained.progress!.skills.Arcana = 2;
  assert.throws(() => act(trained, [{ ...op, results: [] }]), /secondary/);
  assert.throws(() => act(trained, [{ ...op, rank: 4 }]), /level/);
  const next = act(trained, [op]).state;
  assert.equal(next.copper, trained.copper - 1500);
  assert.equal(next.time, trained.time + 28800);
  assert.deepEqual(next.spells, trained.spells);
  assert.throws(() => act(next, [op]), /coins/);
});
test("Secondary checks do not require a primary caster level or consume components and use ordinary DC", () => {
  const o: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 125,
    rank: 10,
    skill: "Arcana",
    target: 1,
    face: 19,
    results: [],
    assist: "Diplomacy",
  };
  const view = ritualCheck(rangerSample(), o);
  assert.equal(view.dc, 40);
  assert.equal(view.cost, 0);
  assert.throws(
    () => act(rangerSample(), [{ ...o, assist: "Deception" }]),
    /secondary/,
  );
  for (const face of [1, 3, 15, 20]) {
    const r = act(rangerSample(), [{ ...o, face, dc: 15 }]);
    assert.ok(r.changes.length);
    assert.equal(r.state.time, 28800);
  }
});
test("Secondary penalties stack with one bonus, critical failure downgrades after a natural 20 and brief buffs expire", () => {
  const s = rangerSample();
  s.build.level = 20;
  s.progress!.skills.Religion = 4;
  s.rituals = [123];
  const o: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 123,
    rank: 5,
    skill: "Religion",
    target: 10,
    face: 20,
    results: ["Critical failure", "Critical success"],
    dc: 12,
  };
  const base = ritualCheck(s, o);
  assert.equal(base.grade, "Success");
  assert.equal(base.dc, 12);
  s.effects.push({ label: "Frightened", value: 2, until: s.time + 600 });
  assert.equal(ritualCheck(s, o).total, base.total);
  for (const g of degrees)
    assert.ok(ritualCheck(s, { ...o, results: [g, g] }).outcome);
});
test("Receiving Resurrect preserves unrelated debilities and protects week-long penalties even through rest", () => {
  const dead = act(sample, [{ kind: "damage", amount: 48 }]).state;
  const revived = act(dead, [
    { kind: "revive", rank: 5, critical: false },
  ]).state;
  assert.equal(revived.hp, 1);
  assert.equal(currentMaxHP(revived), 43);
  assert.ok(revived.pools.every((x) => !x.current));
  assert.throws(
    () =>
      act(revived, [
        {
          kind: "condition",
          label: "Drained",
          value: 0,
          origin: "Resurrect",
          seconds: 0,
        },
      ]),
    /week/,
  );
  const night = act(revived, [
    { kind: "longRest", advance: false, prepare: false, healing: 1 },
  ]).state;
  assert.equal(currentMaxHP(night), 43);
  assert.equal(
    currentMaxHP(act(night, [{ kind: "advance", seconds: 604800 }]).state),
    48,
  );
  const good = act(dead, [{ kind: "revive", rank: 5, critical: true }]).state;
  assert.equal(good.hp, 48);
  assert.equal(stats(good, "Will").total, 10);
  assert.deepEqual(good.pools, dead.pools);
  assert.equal(
    currentMaxHP(
      act(dead, [{ kind: "revive", rank: 9, critical: false }]).state,
    ),
    48,
  );
});

test("Ritual knowledge can be removed, checks require downtime, unknown skills need a modifier", () => {
  const learn = { kind: "learnRitual", id: 108 } as const;
  const known = act(sample, [learn]).state;
  assert.throws(() => act(known, [learn]), /known/);
  const gone = act(known, [{ ...learn, forget: true }]).state;
  assert.equal(gone.rituals, undefined);
  assert.throws(() => act(gone, [{ ...learn, forget: true }]), /Unknown/);
  const o = {
    kind: "ritual",
    id: 108,
    skill: "Religion",
    rank: 4,
    target: 1,
    proficiency: 4,
    results: ["Success"],
    face: 15,
  } as const;
  const attempt: Extract<Op, { kind: "ritual" }> = {
    ...o,
    results: [...o.results],
  };
  assert.throws(
    () =>
      ritualCheck(
        act(known, [{ kind: "mode", mode: "Encounter" }]).state,
        attempt,
      ),
    /encounter/,
  );
  const s = { ...known, build: { ...known.build, level: 10 } };
  assert.throws(() => ritualCheck(s, attempt), /modifier/);
  assert.equal(
    ritualCheck(s, { ...attempt, modifier: 20, retry: true }).bonus,
    4,
  );
  assert.throws(() => recipe(108, 4, "Arcana", 1), /skill/);
  assert.throws(() => recipe(124, 3, "Nature", 0), /rank/);
  assert.throws(() => recipe(124, 3, "Nature", 1.5), /rank/);
});
test("Ritual saves use matching spellcasting, destination knowledge upgrades Planar Displacement, and unwilling souls preserve components", () => {
  const s = assemble(
    recommend({ name: "Ibis", role: "Bard", dual: secondClass("Wizard") }),
    [],
  );
  s.build.level = 20;
  s.rituals = [119, 123];
  s.progress!.skills.Arcana = 4;
  s.progress!.skills.Religion = 4;
  const o = {
    kind: "ritual" as const,
    id: 119,
    skill: "Arcana",
    face: 10,
    rank: 7,
    modifier: 15,
    dc: 25,
    target: 1,
    results: ["Success" as const, "Failure" as const],
  };
  const plan = { ...o, results: ["Success" as const, "Success" as const] };
  assert.equal(ritualCheck(s, plan).grade, "Success");
  assert.equal(
    ritualCheck(s, { ...plan, destination: 0 }).grade,
    "Critical success",
  );
  assert.ok(ritualCheck(s, plan).save);
  assert.equal(
    ritualCheck(s, {
      ...o,
      id: 123,
      skill: "Religion",
      face: 20,
      unwilling: true,
    }).cost,
    0,
  );
  assert.equal(
    ritualCheck(s, { ...o, assist: "Sailing Lore", results: [] }).cost,
    0,
  );
});
test("Commune backlash survives counteracting and repeated failures until the week expires", () => {
  const s = rangerSample();
  s.build.level = 12;
  s.rituals = [114];
  s.progress!.skills.Nature = 4;
  const op: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 114,
    skill: "Nature",
    face: 1,
    rank: 6,
    dc: 90,
    target: 1,
    results: ["Critical failure"],
  };
  const fail = act(s, [op]).state;
  const first = fail.effects.find((e) => e.origin === "Commune")!;
  assert.equal(first.value, 4);
  assert.equal(spellChoices(fail, "Clear Mind", 9).length, 0);
  const repeat = act(fail, [op]).state;
  assert.equal(repeat.effects.filter((e) => e.origin === "Commune").length, 1);
  delete first.ritualLock;
  assert.throws(() => act(fail, [op]), /existing/);
});
test("Resurrection requires a deceased subject and spends prepared spells. Moment of Renewal preserves the locked penalties", () => {
  const o = { kind: "revive" as const, rank: 5, critical: false };
  assert.throws(() => act(sample, [o]), /deceased/);
  const s = assemble(recommend({ name: "Wren", role: "Wizard" }), []);
  s.spells.push({
    label: "Fear",
    rank: 1,
    prepared: true,
    source: "Wizard",
    cost: "Wizard · Rank 1",
  });
  const dead = act(s, [{ kind: "damage", amount: s.hp }]).state;
  const revived = act(dead, [o]).state;
  assert.ok(revived.spells.some((x) => x.prepared && x.spent));
  const renewed = act(
    revived,
    applySpell(revived, "Moment of Renewal", 8),
  ).state;
  assert.equal(renewed.effects.filter((e) => e.ritualLock).length, 3);
});

test("Ritual costs, benefit and neutral adjustments appear in the review, and revival checks the recipient’s air and maximum HP", () => {
  assert.throws(() => recipe(126, 4, "Religion", 1), /Unknown/);
  const s = rangerSample();
  s.rituals = [107];
  s.progress!.skills.Arcana = 2;
  for (const g of ["Success", "Critical success"] as const) {
    const op: Extract<Op, { kind: "ritual" }> = {
      kind: "ritual",
      id: 107,
      skill: "Arcana",
      rank: 2,
      face: 13,
      results: [g],
      target: 0,
    };
    const review = act(s, [op]);
    assert.ok(
      review.changes.some(
        (x) =>
          x.field === "Secondary checks" &&
          x.after === (g === "Success" ? "No change" : "+2"),
      ),
    );
  }
  const op = { kind: "revive" as const, rank: 5, critical: false };
  const dead = act(sample, [{ kind: "damage", amount: sample.hp }]).state;
  assert.throws(
    () => act({ ...dead, air: { rounds: 0, saves: 1 } }, [op]),
    /access to air/,
  );
  const frail = { ...dead, build: { ...dead.build, maxHP: 5 } };
  assert.throws(() => act(frail, [op]), /maximum HP/);
});
test("Player Core 2 rituals calculate expenses, duration, participants and heightening", () => {
  assert.equal(recipe(144, 5, "Arcana", 8, false, [4, 3, 0]).cost, 80);
  assert.throws(
    () => recipe(144, 5, "Arcana", 8, false, [1, 2, 3, 4, 5, 6]),
    /targets/,
  );
  assert.equal(recipe(145, 9, "Crafting", 20).hours, 56);
  assert.equal(recipe(146, 10, "Arcana", 1).cost, 100000);
  assert.deepEqual(recipe(147, 5, "Crafting", 1).assists, [
    ["Alcohol Lore", "Crafting", "Society"],
  ]);
  assert.equal(recipe(148, 9, "Arcana", 18).cost, 15000);
  assert.equal(recipe(149, 6, "Nature", 4).cost, 1200);
  assert.equal(recipe(150, 3, "Religion", 6).assists.length, 0);
  assert.equal(recipe(151, 6, "Occultism", 1).cost, 30);
  assert.throws(() => recipe(152, 3, "Nature", 9), /level/);
  assert.equal(recipe(152, 6, "Nature", 14).cost, 1750);
  assert.equal(recipe(153, 4, "Religion", 12).cost, 300);
  assert.equal(recipe(154, 4, "Arcana", 1).assists.length, 3);
  assert.equal(recipe(155, 10, "Arcana", 1).cost, 10000);
  assert.equal(recipe(156, 8, "Nature", 1).cost, 150);
});
test("Teleportation Circle upgrades success only with a successful Survival check at the destination", () => {
  const s = structuredClone(sample);
  s.build.level = 20;
  s.rituals = [155];
  const o: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 155,
    rank: 7,
    skill: "Arcana",
    target: 1,
    face: 10,
    modifier: 15,
    dc: 25,
    proficiency: 4,
    results: ["Success", "Success"],
  };
  assert.equal(ritualCheck(s, o).grade, "Success");
  assert.equal(
    ritualCheck(s, { ...o, destination: 1 }).grade,
    "Critical success",
  );
  assert.throws(() => ritualCheck(s, { ...o, destination: 0 }), /Survival/);
});

test("An incomplete new ritual entry cannot silently use another ritual's cost", () => {
  const extra = { ...rituals[0], id: 999 };
  rituals.push(extra);
  try {
    assert.throws(
      () => recipe(extra.id, extra.rank, extra.skills[0], 1),
      /Unknown ritual/,
    );
  } finally {
    rituals.pop();
  }
});

test("Heartbond needs at least two participants even when the player is assisting", () => {
  const op: Extract<Op, { kind: "ritual" }> = {
    kind: "ritual",
    id: 149,
    rank: 2,
    skill: "Nature",
    target: 1,
    face: 8,
    results: [],
    assist: "Diplomacy",
  };
  assert.throws(() => ritualCheck(rangerSample(), op), /two participants/);
  const check = ritualCheck(rangerSample(), { ...op, target: 2 });
  assert.equal(check.cost, 0);
});
test("A Crafting ritual uses the highest mental attribute for its save DC", () => {
  const s = rangerSample();
  s.build.level = 20;
  s.rituals = [147];
  s.progress!.skills.Crafting = 4;
  s.progress!.attributes.Int = 5;
  const view = ritualCheck(s, {
    kind: "ritual",
    id: 147,
    rank: 5,
    skill: "Crafting",
    target: 1,
    face: 15,
    results: ["Success"],
  });
  assert.equal(view.save, 37);
});
