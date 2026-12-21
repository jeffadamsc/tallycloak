import { test } from "node:test";
import assert from "node:assert/strict";
import { suggestedFeats } from "../packages/domain/builder.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { featActivity } from "../packages/domain/feat-rules.ts";
import {
  archetypeEntry,
  validateArchetype,
  applyArchetypeRanks,
} from "../packages/domain/archetypes.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { ritualCheck } from "../packages/domain/rituals.ts";
test("Remastered class and heritage choices observe ownership, level and action timing", () => {
  assert.ok(
    suggestedFeats("Class", "Fighter", "Human", 6).includes(
      "Advantageous Assault",
    ),
  );
  assert.ok(
    !suggestedFeats("Class", "Ranger", "Human", 6).includes(
      "Advantageous Assault",
    ),
  );
  assert.ok(
    !suggestedFeats("Class", "Fighter", "Human", 5).includes(
      "Advantageous Assault",
    ),
  );
  assert.ok(
    suggestedFeats("Ancestry", "Fighter", "Human", 9, "Changeling").includes(
      "Accursed Claws",
    ),
  );
  assert.equal(featFact("Flying Kick")?.cost, 2);
  assert.equal(featActivity(rangerSample(), "Coven Spell")?.cost, -1);
});
test("Archaeologists need both skills and become expert in each. Ritualists use a circumstance bonus", () => {
  const s = rangerSample(),
    p = s.progress!;
  p.skills.Society = 1;
  p.skills.Thievery = 0;
  assert.throws(
    () => validateArchetype("Archaeologist Dedication", "Ranger", p, 2),
    /Society/,
  );
  p.skills.Thievery = 1;
  assert.ok(validateArchetype("Archaeologist Dedication", "Ranger", p, 2));
  p.feats.push({
    label: "Archaeologist Dedication",
    kind: "Archetype",
    level: 2,
  });
  applyArchetypeRanks(p, 2);
  assert.equal(p.skills.Society, 2);
  assert.equal(p.skills.Thievery, 2);
  assert.equal(archetypeEntry("Eldritch Archer Dedication")?.level, 6);
  assert.equal(archetypeEntry("Ritualist Dedication")?.level, 4);
  p.feats = [{ label: "Ritualist Dedication", kind: "Archetype", level: 4 }];
  const o = {
    kind: "ritual" as const,
    id: 107,
    skill: "Arcana",
    target: 1,
    rank: 2,
    face: 11,
    assist: "Crafting",
    results: [],
  };
  assert.equal(ritualCheck(s, o).bonus, 2);
});
test("Activating a daily focus recovery spends its free action frequency", () => {
  const s = rangerSample();
  s.progress!.feats.push({ label: "Surging Focus", level: 8, kind: "Class" });
  s.pools.find((p) => p.label === "Focus Points")!.current = 0;
  const op = { kind: "activity" as const, label: "Surging Focus", cost: 0 };
  const next = act(s, [op]).state;
  assert.equal(next.pools.at(-1)?.current, 1);
  assert.throws(() => act(next, [op]));
});

test("Variable-length feats use only their printed costs and debit the chosen amount", () => {
  for (const [label, costs] of [
    ["One-Inch Punch", [2, 3]],
    ["Furious Sprint", [2, 3]],
    ["Doctor’s Visitation", [1, 2]],
    ["To Battle!", [1, 2]],
  ] as const) {
    const s = rangerSample();
    if (label === "Furious Sprint")
      s.effects.push({ label: "Rage", value: 2, until: s.time + 60 });
    s.progress!.feats.push({ label, kind: "Class", level: 10 });
    for (const cost of [1, 2, 3]) {
      const tryAction = () =>
        act(s, [
          { kind: "mode", mode: "Encounter" },
          { kind: "activity", label, cost },
        ]).state;
      if (costs.some((n) => n === cost))
        assert.equal(tryAction().turn?.actions, 3 - cost, label);
      else assert.throws(tryAction, /listed feat cost/, label);
    }
  }
});

import { eligible } from "../packages/domain/planner.ts";
test("Skill feat requirements use attributes, training and the restricted class skill slots", () => {
  const attrs = { Str: 2, Int: 1, Dex: 2, Wis: 2, Cha: 1, Con: 1 };
  const skills = { Intimidation: 2, Medicine: 3, Arcana: 2, Acrobatics: 2 };
  const options = (slot: "Skill" | "Skillful lesson" | "Stylish tricks") =>
    eligible(
      slot,
      "Investigator",
      "Human",
      8,
      skills,
      [],
      "Intimidation",
      "",
      attrs,
    );
  assert.ok(!options("Skill").includes("Intimidating Prowess"));
  attrs.Str = 3;
  assert.ok(options("Skill").includes("Intimidating Prowess"));
  assert.ok(!options("Stylish tricks").includes("Advanced First Aid"));
  assert.ok(options("Skillful lesson").includes("Advanced First Aid"));
  assert.ok(options("Stylish tricks").includes("Intimidating Prowess"));
});

import { grantDedication } from "../packages/domain/archetypes.ts";
test("Dedication skill grants preserve higher proficiencies and advance Lore at the proper levels", () => {
  const s = rangerSample(),
    p = s.progress!;
  p.skills.Deception = 1;
  p.skills.Society = 0;
  grantDedication(p, "Dandy Dedication", undefined, () => {});
  assert.equal(p.skills.Deception, 2);
  assert.equal(p.skills.Society, 1);
  grantDedication(p, "Linguist Dedication", undefined, () => {});
  assert.equal(p.skills.Society, 2);
  p.skills.Athletics = 3;
  p.skills.Nature = 1;
  p.feats = ["Viking", "Gladiator", "Herbalist", "Wrestler"].map((x) => ({
    label: x + " Dedication",
    level: 2,
    kind: "Archetype",
  }));
  for (const level of [2, 3, 7, 15]) {
    applyArchetypeRanks(p, level);
    assert.equal(p.skills.Athletics, 3);
    assert.equal(p.skills.Nature, 2);
    for (const lore of ["Gladiatorial Lore", "Sailing Lore", "Warfare Lore"])
      assert.equal(p.skills[lore], [2, 3, 7, 15].indexOf(level) + 1);
  }
});

test("Each barbarian sees only feats for their own instinct", () => {
  const feats = (path: string) =>
    eligible("Class", "Barbarian", "Human", 12, {}, [], "", path);
  assert.ok(feats("Superstition").includes("Mage Hunter"));
  assert.ok(feats("Superstition").includes("Sunder Spell"));
  assert.ok(!feats("Superstition").includes("Animal Skin"));
  assert.ok(!feats("Fury").includes("Mage Hunter"));
  assert.ok(feats("Fury").includes("Scars of Steel"));
});
