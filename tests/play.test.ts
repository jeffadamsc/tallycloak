import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  actionList,
  checkInfo,
  mitigation,
  resolveSave,
  saveBenefit,
  incomingDamage,
  incomingCheck,
  selfEffect,
} from "../packages/domain/play.ts";
import { degrees } from "../packages/domain/dice.ts";
import { spellGuide, healingDice } from "../packages/content/guidance.ts";
import { activities } from "../packages/content/play.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";

test("Action browser includes basic, skill and character actions and reactions", () => {
  const list = actionList(sample);
  for (const name of activities.keys())
    assert.ok(
      list.some((a) => a.name === name),
      name,
    );
  const ranger = actionList(rangerSample());
  assert.equal(
    ranger.find((x) => x.name === "Battle Medicine")?.check,
    "Medicine",
  );
  assert.equal(ranger.find((x) => x.name === "Aid")?.cost, -1);
  assert.equal(ranger.find((x) => x.name === "Trip")?.attack, true);
  assert.ok(!ranger.some((x) => x.name === "Reactive Strike"));
  assert.ok(
    actionList(
      assemble(recommend({ role: "Fighter", name: "Ava", reviewed: true }), []),
    ).some((x) => x.name === "Reactive Strike"),
  );
});
test("Live skills explain attribute, proficiency and suppressed modifiers", () => {
  const s = act(rangerSample(), [
    { kind: "condition", label: "Frightened", value: 1, seconds: 0 },
    { kind: "condition", label: "Stupefied", value: 2, seconds: 0 },
  ]).state;
  assert.equal(checkInfo(s, "Arcana").total, -1);
  assert.match(
    checkInfo(s, "Arcana").explanation,
    /Int \+1.*Stupefied -2.*Frightened -1.*stack/,
  );
  assert.equal(checkInfo(s, "Perception").total, 10);
  assert.equal(checkInfo(sample, "Arcana").total, null);
  assert.equal(checkInfo(s, "Flat check").total, 0);
});
test("Basic saves, enemy attacks, class upgrades and typed mitigation are distinguished", () => {
  assert.deepEqual(
    degrees.map((g) => resolveSave("Reflex", true, g).factor),
    [2, 1, 0.5, 0],
  );
  assert.deepEqual(
    degrees.map((g) => resolveSave("AC", false, g).factor),
    [0, 0, 1, 2],
  );
  assert.equal(resolveSave("Will", false, "Success").factor, 1);
  const s = rangerSample();
  s.build.level = 7;
  const bonus = saveBenefit(s, "Reflex", "fire");
  assert.deepEqual(resolveSave("Reflex", true, "Success", bonus), {
    outcome: "Critical success",
    factor: 0,
  });
  assert.equal(
    saveBenefit(
      { ...s, build: { ...s.build, role: "Fighter" } },
      "Will",
      "emotion, fear, mental",
    ),
    "Bravery",
  );
  s.profile = {
    resistances: "Fire 3, fire 5, cold 7 except magic",
    immunities: "mental",
    weaknesses: "Fire 4",
  };
  assert.deepEqual(mitigation(s, "fire", "fear, mental"), {
    resistance: 5,
    weakness: 4,
    immune: "mental",
  });
  assert.equal(mitigation(s, "cold", "").resistance, 0);
  assert.deepEqual(incomingDamage(23, 0.5, false, 4, 5, 3), {
    scaled: 11,
    mitigated: 10,
    final: 7,
  });
  assert.equal(incomingDamage(3, 0, true, 10, 0, 0).final, 0);
  assert.equal(incomingDamage(1, 0.5, false, 0, 0, 0).final, 1);
  assert.equal(incomingDamage(18, 1, true, 4, 0, 0).final, 0);
});
test("Spell prompts scale with rank, distinguish attack and saves and map conditions by outcome", () => {
  assert.equal(spellGuide(" FIREBALL ", 4)?.damage, "8d6");
  assert.equal(spellGuide("Force Barrage", 3, 3)?.damage, "6d4+6");
  assert.equal(spellGuide("Heal", 2, 2)?.healing, "2d8+16");
  assert.equal(spellGuide("Ignition", 3)?.defense, "AC");
  assert.deepEqual(spellGuide("Fear", 1)?.effects?.("Critical failure"), [
    { label: "Frightened", value: 3, seconds: 0 },
    { label: "Fleeing", value: 1, seconds: 6 },
  ]);
  assert.deepEqual(spellGuide("Slow", 3)?.effects?.("Success"), [
    { label: "Slowed", value: 1, seconds: 6 },
  ]);
  assert.equal(spellGuide("Homebrew", 3), undefined);
  assert.equal(healingDice("Healing potion (lesser)"), "2d8+5");
});
test("Heritage and feat save bonuses use effect traits, typed stacking, and the selected reaction", () => {
  const s = rangerSample();
  s.progress!.heritage = "Ancient-Blooded Dwarf";
  assert.equal(
    incomingCheck(s, "Will", "magic", "Call on Ancient Blood").total,
    13,
  );
  s.progress!.feats.push({ label: "Forlorn", kind: "Ancestry", level: 1 });
  assert.equal(
    incomingCheck(s, "Will", "emotion, mental", "Call on Ancient Blood").total,
    13,
  );
  assert.equal(incomingCheck(s, "Will", "mental", "").total, 12);
  assert.equal(saveBenefit(s, "Will", "emotion"), "Forlorn");
  s.progress!.heritage = "Arctic Elf";
  assert.equal(mitigation(s, "cold", "").resistance, 2);
});

test("Self effects distinguish spells from ordinary actions and use the cast rank", () => {
  const s = rangerSample();
  assert.equal(selfEffect(s, "Shield"), undefined);
  assert.equal(selfEffect(s, "Raise a Shield"), undefined);
  assert.equal(selfEffect(s, "Shield", 3)?.value, 10);
  assert.equal(selfEffect(s, "Heroism", 6)?.adjustment?.amount, 2);
  assert.equal(selfEffect(s, "Stand")?.value, 0);
});
