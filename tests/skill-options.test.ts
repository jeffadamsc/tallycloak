import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  eligible,
  nextLevel,
  propose,
  secondClass,
} from "../packages/domain/planner.ts";
import {
  checkOptions,
  prerequisiteSkills,
} from "../packages/domain/skill-options.ts";
import { act } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/turn.ts";

test("Versatile Performance substitutes only on three actions and for skill feat prerequisites", () => {
  const s = assemble(
    recommend({ name: "Lark", role: "Bard", path: "Polymath" }),
    [],
  );
  for (const [action, skill] of [
    ["Make an Impression", "Diplomacy"],
    ["Impersonate", "Deception"],
    ["Demoralize", "Intimidation"],
  ]) {
    assert.deepEqual(checkOptions(s, action, skill), [skill, "Performance"]);
  }
  assert.equal(checkOptions(s, "Coerce", "Intimidation"), undefined);
  const p = s.progress!,
    feats = p.feats.map((f) => f.label);
  assert.equal(p.skills.Intimidation, undefined);
  assert.equal(
    prerequisiteSkills(p.skills, feats, p.origin!, false).Intimidation,
    undefined,
  );
  assert.ok(
    eligible("Skill", "Bard", "Human", 2, p.skills, feats).includes(
      "Intimidating Glare",
    ),
  );
  const step = propose(s);
  step.choices.Skill = "Intimidating Glare";
  const up = nextLevel(s, step);
  assert.equal(up.progress!.skills.Intimidation, undefined);
  assert.equal(up.progress!.skills.Performance, 1);
});
test("Chirurgeon can use Crafting on Medicine checks and prerequisites. Natural Medicine is limited to Treat Wounds", () => {
  const d = recommend({
    name: "Sage",
    role: "Alchemist",
    path: "Chirurgeon",
    background: "Herbalist",
  });
  d.trained = d.trained.map((k) => (k === "Medicine" ? "Thievery" : k));
  d.heritageSkill = "Thievery";
  const s = assemble(d, []);
  const p = s.progress!,
    feats = p.feats.map((f) => f.label);
  assert.deepEqual(checkOptions(s, "Treat Wounds", "Medicine"), [
    "Medicine",
    "Nature",
    "Crafting",
  ]);
  assert.deepEqual(checkOptions(s, "Battle Medicine", "Medicine"), [
    "Medicine",
    "Crafting",
  ]);
  assert.deepEqual(checkOptions(s, "Treat Disease", "Medicine"), [
    "Medicine",
    "Crafting",
  ]);
  const offered = (path: string) =>
    eligible("Skill", "Alchemist", "Human", 2, p.skills, feats, "", path);
  assert.ok(offered("Chirurgeon").includes("Battle Medicine"));
  assert.ok(!offered("Bomber").includes("Battle Medicine"));
  assert.equal(
    prerequisiteSkills(
      { Crafting: 3, Medicine: 1 },
      [],
      {
        role: "Wizard",
        path: "",
        dual: secondClass("Alchemist", "Chirurgeon"),
      },
      false,
    ).Medicine,
    3,
  );
  const step = propose(s);
  step.choices.Skill = "Battle Medicine";
  assert.equal(nextLevel(s, step).progress!.skills.Medicine, undefined);
  const b = assemble({ ...d, path: "Bomber" }, []);
  assert.equal(checkOptions(b, "Battle Medicine", "Medicine"), undefined);
  assert.deepEqual(checkOptions(b, "Treat Wounds", "Medicine"), [
    "Medicine",
    "Nature",
  ]);
  assert.throws(() => nextLevel(b, step), /Medicine/);
});
test("An unused Sure Strike cannot replace a skill check, including with competing misfortune", () => {
  const s = assemble(recommend({ name: "Sage" }), []);
  const spell = act(s, [
    { kind: "condition", label: "Sure Strike", value: 1, seconds: 6 },
  ]).state;
  const skill = {
    kind: "check" as const,
    rollType: "skill" as const,
    label: "Athletics",
    face: 14,
    modifier: 5,
    dc: 18,
  };
  assert.throws(
    () => act(spell, [{ ...skill, sureStrike: [14, 2] }]),
    /Sure Strike/,
  );
  const bad = act(spell, [
    { kind: "condition", label: "Ill Omen", value: 1, seconds: 6 },
  ]).state;
  assert.throws(
    () => act(bad, [{ ...skill, sureStrike: [14, 2] }]),
    /Ill Omen/,
  );
  const resolved = act(bad, [{ ...skill, illOmen: [14, 17] }]).state;
  assert.ok(active(resolved, "Sure Strike"));
  assert.ok(!active(resolved, "Ill Omen"));
});
