import { test } from "node:test";
import assert from "node:assert/strict";
import { act, rewriteModifier } from "../packages/domain/engine.ts";
import { nextTrial } from "../packages/domain/mythic.ts";
import {
  assemble,
  classOrigin,
  nextLevel,
  propose,
  recommend,
  savedPlanIssue,
} from "../packages/domain/planner.ts";
import { allowance, outfit } from "../packages/domain/starting.ts";
import { actionList } from "../packages/domain/play.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { staminaLimits, currentMaxHP } from "../packages/domain/health.ts";
import { classes } from "../packages/content/creation.ts";
import { frame } from "../packages/domain/model.ts";
const commoner = recommend({ name: "Jun", levelZero: "Dagger" });
const start = assemble(commoner, []);
const promote = {
  kind: "takeClass" as const,
  reviewed: true as const,
  origin: classOrigin(commoner, "Wizard"),
  method: "milestone" as const,
};

test("Commoners use ancestry HP plus Constitution, have no class boost and train in a simple weapon", () => {
  const p = start.progress!;
  assert.equal(start.build.level, 0);
  assert.equal(start.build.role, "Commoner");
  assert.equal(start.copper, 500);
  assert.equal(allowance(0, "lump"), 5);
  assert.equal(start.hp, 8 + p.attributes.Con);
  assert.equal(start.build.Fortitude, 2 + p.attributes.Con);
  assert.equal(start.build.AC, 12 + p.attributes.Dex);
  assert.equal(start.build.Reflex, 2 + p.attributes.Dex);
  assert.equal(start.build.Perception, 2 + p.attributes.Wis);
  assert.equal(start.build.Will, 2 + p.attributes.Wis);
  assert.equal(p.attributes.Str, 3);
  assert.equal(commoner.trained.length, 4 + p.attributes.Int);
  assert.ok(!p.feats.some((x) => x.kind === "Class"));
  assert.ok(!start.spells.length);
  assert.throws(
    () => assemble({ ...commoner, levelZero: "Longsword" }, []),
    /simple weapon/,
  );
  assert.throws(
    () => assemble({ ...commoner, stamina: "Standard" }, []),
    /commoner/,
  );
  assert.throws(() => nextLevel(start, propose(start)), /class/);
  const s = outfit(start, {
    funds: "standard",
    purchases: ["Dagger"],
    extras: ["Club"],
  });
  assert.equal(s.copper, 480);
  const holding = act(s, [{ kind: "equip", index: 1 }]).state;
  const attacks = strikes(holding);
  assert.equal(attacks.find((x) => x.name === "Fist")?.rank, 1);
  assert.equal(attacks.find((x) => x.name === "Dagger")?.rank, 1);
  assert.equal(attacks.find((x) => x.name === "Club")?.rank, 0);
  assert.ok(actionList(holding).length);
  assert.throws(
    () => frame.parse({ ...s, build: { ...s.build, level: 1 } }),
    /level 0/,
  );
});

test("Level zero to one preserves gear, prequel skills, XP, damage and money, including the 800 XP option", () => {
  const s = act(outfit(start, { funds: "standard", purchases: ["Dagger"] }), [
    { kind: "damage", amount: 2 },
    { kind: "xp", amount: 850 },
  ]).state;
  assert.throws(() => act(s, [{ ...promote, method: "xp" }]), /1000/);
  const t = act(s, [{ ...promote, method: "fast" }]).state;
  assert.equal(t.build.level, 1);
  assert.equal(t.build.role, "Wizard");
  assert.equal(t.hp, t.build.maxHP - 2);
  assert.equal(t.copper, s.copper);
  assert.equal(t.xp, 50);
  assert.deepEqual(t.items, s.items);
  assert.ok(t.pools.some((x) => x.label === "Wizard · Rank 1"));
  assert.ok(commoner.trained.every((x) => t.progress!.skills[x] === 1));
  assert.equal(savedPlanIssue(t), undefined);
  assert.throws(() => act(t, [promote]), /level 0/);
  for (const change of [
    { background: "Acrobat" },
    { freeBoosts: [] },
    { trained: [] },
  ])
    assert.throws(
      () => act(s, [{ ...promote, origin: { ...promote.origin, ...change } }]),
      /Keep/,
    );
  for (const role of Object.keys(classes)) {
    const hero = act(start, [
      { ...promote, origin: classOrigin(commoner, role) },
    ]).state;
    assert.equal(hero.build.role, role);
    assert.equal(savedPlanIssue(hero), undefined);
  }
});

test("Stamina can start at creation and stays full for higher-level starting builds", () => {
  for (const stamina of ["Standard", "Stabilize", "No limit"] as const) {
    let s = assemble(recommend({ name: "Jan", stamina }), []);
    for (let level = 1; level <= 20; level++) {
      assert.equal(s.stamina!.current, staminaLimits(s).max);
      assert.equal(s.hp, currentMaxHP(s));
      assert.equal(
        s.stamina!.resolve,
        stamina === "No limit" ? 0 : staminaLimits(s).resolve,
      );
      assert.equal(s.stamina!.stabilize, stamina === "Stabilize");
      assert.equal(frame.safeParse(s).success, true);
      if (level < 20) s = nextLevel(s, propose(s));
    }
  }
  const plain = assemble(recommend({ name: "Jan" }), []);
  assert.equal(plain.stamina, undefined);
  assert.throws(
    () =>
      act(plain, [
        {
          kind: "rebuild",
          origin: { ...plain.progress!.origin!, stamina: "Standard" },
          levels: [],
          reviewed: true,
        },
      ]),
    /Stamina/,
  );
});

test("Mythic trials grant a Calling, feat gates and one destiny independent of level", () => {
  const d = recommend({ name: "Jan", mythicTrials: true });
  let s = assemble(d, []);
  assert.equal(rewriteModifier(s, "Arcana"), null);
  assert.throws(() => act(s, [{ kind: "mythicTrial" }]), /selection/);
  assert.throws(
    () =>
      act(assemble({ ...d, mythicTrials: false }, []), [
        { kind: "mythicTrial" },
      ]),
    /does not/,
  );
  const marks = [1, 3, 5, 7, 9, 11, 14, 17, 20, 23, 27];
  for (let count = 1; count <= 27; count++) {
    const next = nextTrial(s.progress!);
    assert.equal(!!next.options.length, marks.includes(count));
    if (count === 3) {
      assert.ok(!next.options.includes("Godspeed"));
      assert.ok(!next.options.includes("Feet That Stride the Sky"));
    }
    const choice = count === 3 ? "We’ve Met Before" : next.options[0];
    s = act(s, [{ kind: "mythicTrial", choice }]).state;
    assert.equal(
      s.progress!.trials!.choices.length,
      marks.filter((x) => x <= count).length,
    );
    assert.ok(!s.pools.some((x) => x.label === "Hero Points"));
    assert.equal(s.pools.find((x) => x.label === "Mythic Points")?.current, 3);
    assert.equal(s.build.level, 1);
    assert.equal(rewriteModifier(s, "Arcana"), 11 + s.progress!.attributes.Int);
  }
  assert.equal(s.progress!.trials!.choices[6], "Eternal Legend Dedication");
  assert.equal(s.progress!.trials!.choices[10], "Finish Their Story!");
  assert.throws(() => act(s, [{ kind: "mythicTrial" }]), /tier 10/);
  assert.ok(actionList(s).some((x) => x.name === "We’ve Met Before"));
  const revised = act(s, [
    {
      kind: "rebuild",
      origin: { ...d, name: "New" },
      levels: [],
      reviewed: true,
    },
  ]).state;
  assert.deepEqual(revised.progress!.trials, s.progress!.trials);
  const step = propose(revised);
  assert.equal(step.features?.["Mythic feat"], undefined);
  assert.deepEqual(
    nextLevel(revised, step).progress!.trials,
    s.progress!.trials,
  );
  assert.throws(
    () =>
      frame.parse({
        ...s,
        progress: {
          ...s.progress,
          trials: { count: 27, choices: ["Guardian’s Calling"] },
        },
      }),
    /trial/,
  );
});
