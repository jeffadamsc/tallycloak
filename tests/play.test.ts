import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  actionModifiers,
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
import {
  activities,
  conditions,
  conditionTitle,
  valueLabel,
} from "../packages/content/play.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";

test("Only numbered conditions, fixed persistent damage and custom amounts display a number", () => {
  assert.deepEqual(
    [...conditions.keys()].filter((name) => valueLabel(name)),
    [
      "Clumsy",
      "Doomed",
      "Drained",
      "Dying",
      "Enfeebled",
      "Frightened",
      "Persistent Damage",
      "Sickened",
      "Slowed",
      "Stunned",
      "Stupefied",
      "Wounded",
    ],
  );
  assert.equal(conditionTitle("Blinded", 1), "Blinded");
  assert.equal(conditionTitle("prone", 2), "prone");
  assert.equal(conditionTitle("Stunned", 2), "Stunned 2");
  assert.equal(conditionTitle("Stunned", 1, true), "Stunned");
  assert.equal(conditionTitle("Slowed", 2, true), "Slowed 2");
  assert.equal(
    conditionTitle("Shield spell", 5, true),
    "Shield spell Hardness 5",
  );
  assert.equal(conditionTitle("Custom counter", 3), "Custom counter 3");
  const added = act(rangerSample(), [
    { kind: "condition", label: "Blinded", value: 1, seconds: 6 },
  ]);
  assert.equal(added.summary, "Blinded");
  assert.equal(
    added.changes.find((c) => c.field === "Blinded")?.after,
    "Active",
  );
  const expired = act(added.state, [{ kind: "advance", seconds: 6 }]);
  assert.equal(
    expired.changes.find((c) => c.field === "Blinded")?.before,
    "Active",
  );
  assert.ok(!expired.state.effects.some((e) => e.label === "Blinded"));
});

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
test("Cooperative Nature competes with other circumstance bonuses only on the helper’s Aid check", () => {
  const s = assemble(recommend({ role: "Fighter", name: "Mara" }), []);
  const aid = actionModifiers(s, "Aid");
  assert.deepEqual(actionModifiers(s, "Make an Impression"), []);
  assert.deepEqual(actionModifiers(rangerSample(), "Aid"), []);
  assert.equal(checkInfo(s, "Diplomacy").total, 0);
  assert.equal(checkInfo(s, "Diplomacy", aid).total, 4);
  assert.equal(checkInfo(s, "Athletics", aid).total, 11);
  assert.equal(checkInfo(s, "Flat check", aid).total, 0);
  for (const amount of [2, 4, 5]) {
    const boosted = act(s, [
      {
        kind: "condition",
        label: "Teamwork",
        value: 1,
        seconds: 60,
        adjustment: { type: "circumstance", targets: ["Diplomacy"], amount },
      },
    ]).state;
    const info = checkInfo(boosted, "Diplomacy", [
      ...aid,
      { source: "Distraction", type: "circumstance", value: -1 },
      { source: "Heroism", type: "status", value: 2 },
    ]);
    assert.equal(info.total, Math.max(4, amount) + 1);
    assert.match(info.explanation, /Cooperative Nature \+4/);
    assert.match(info.explanation, /doesn’t stack/);
    if (amount === 5)
      assert.match(info.explanation, /Teamwork \+5 circumstance/);
  }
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

import { checks, castingInfo, medicineDice } from "../packages/domain/play.ts";
import {
  defenses,
  skillCheck,
  rewriteModifier,
  effectInfo,
} from "../packages/domain/engine.ts";
test("Missing values stay unknown and neither nonexistent pools nor empty changes create an entry", () => {
  const s = rangerSample();
  s.build.Will = null;
  s.build.Speed = null;
  assert.equal(defenses(s).find((x) => x.name === "Will")!.adjustment, null);
  assert.match(
    actionList(s).find((x) => x.name === "Stride")!.hint,
    /your Speed/,
  );
  assert.equal(rewriteModifier(s, "Will"), null);
  assert.equal(rewriteModifier(sample, "Stealth"), null);
  assert.equal(incomingDamage(0, 2, false, 6, 0, 0).final, 0);
  assert.throws(
    () => act(s, [{ kind: "resource", label: "Absent pool", delta: -1 }]),
    /Unknown resource/,
  );
  assert.throws(
    () => act({ ...s, hp: s.build.maxHP }, [{ kind: "heal", amount: 4 }]),
    /No change/,
  );
  assert.match(effectInfo("Antidote (lesser)", 1, "Remaster"), /poison/i);
  assert.equal(medicineDice("Success", 15), "2d8");
  assert.equal(medicineDice("Critical success", 15), "4d8");
});
test("Esoteric Lore uses Charisma and mythic checks without level retain skill potency", () => {
  const s = assemble(recommend({ role: "Thaumaturge", name: "Aster" }), []);
  const p = s.progress!;
  p.origin!.withoutLevel = true;
  p.origin!.mythic = true;
  p.origin!.automaticBonus = true;
  p.potency = { "Esoteric Lore": 2 };
  assert.equal(skillCheck(s, "Esoteric Lore")!.attr, "Cha");
  assert.match(checkInfo(s, "Esoteric Lore").explanation, /Potency \+2/);
  assert.equal(rewriteModifier(s, "Esoteric Lore"), 10 + p.attributes.Cha + 2);
  assert.equal(
    skillCheck(s, "Arcana")!.base,
    p.attributes.Int + skillCheck(s, "Arcana")!.trained,
  );
  s.build.Will = null;
  assert.equal(rewriteModifier(s, "Will"), null);
});
test("Magus uses Intelligence to cast and receives its recharge action. Ancestry grants still surface alongside class actions", () => {
  const s = assemble(recommend({ role: "Magus", name: "Fen" }), []);
  assert.match(castingInfo(s)!.attackText, /Int /);
  s.progress!.heritage = "Ancient-Blooded Dwarf";
  const list = actionList(s).map((x) => x.name);
  assert.ok(list.includes("Recharge Spellstrike"));
  assert.ok(list.includes("Call on Ancient Blood"));
  const p = s.progress!;
  p.skills["Forge Lore"] = 1;
  assert.ok(
    checks({ ...s, candidate: p, progress: undefined }).includes("Forge Lore"),
  );
});

test("Checks include imported Lore exactly once and a second class contributes its own actions", async () => {
  const { durationText } = await import("../packages/content/play.ts");
  const { secondClass } = await import("../packages/domain/planner.ts");
  const s = rangerSample();
  s.progress!.origin!.dual = secondClass("Fighter");
  assert.ok(actionList(s).some((x) => x.name === "Reactive Strike"));
  s.progress!.skills["Forest Lore"] = 1;
  s.candidate = s.progress;
  delete s.progress;
  assert.equal(checks(s).filter((x) => x === "Forest Lore").length, 1);
  delete s.candidate;
  assert.ok(checks(s).includes("Perception"));
  assert.ok(!checks(s).includes("Forest Lore"));
  assert.equal(durationText(86400), "1 day");
  assert.equal(durationText(3 * 86400), "3 days");
});

import { lockProgress, diverseLore } from "../packages/domain/play.ts";
test("Pick a Lock counts two successes on a critical success without losing prior progress on failure", () => {
  const s = assemble(recommend({ role: "Rogue", name: "Pip" }), []);
  const first = lockProgress(s, "Vault", 4, "Success");
  const after = act(s, first.ops).state;
  assert.equal(lockProgress(after, "vault ", 1).current, 1);
  assert.equal(lockProgress(after, "Gate", 1).current, 0);
  assert.deepEqual(lockProgress(after, "Vault", 1, "Critical failure").ops, []);
  const again = lockProgress(after, "Vault", 1, "Critical success");
  assert.equal(again.next, 3);
  const third = act(after, again.ops).state;
  assert.equal(lockProgress(third, "Vault", 1, "Critical success").next, 4);
  assert.deepEqual(lockProgress(s, " ", 2, "Success").ops, []);
  s.pools.push({
    label: "Lock · Vault",
    recovery: "Daily",
    current: 1,
    max: 2,
  });
  assert.deepEqual(lockProgress(s, "Vault", 2, "Success").ops, []);
  assert.equal(lockProgress(s, "Vault", 2).conflict, true);
});

test("Diverse Lore applies only to a trained character's opted-in Esoteric Lore recall", () => {
  const s = assemble(recommend({ role: "Thaumaturge", name: "Root" }), []);
  const label = "Esoteric Lore";
  const mods = diverseLore(s, "Recall Knowledge", label);
  assert.ok(mods);
  assert.equal(checkInfo(s, label, [mods]).total, 5);
  assert.equal(checkInfo(s, label).total, 7);
  assert.equal(diverseLore(s, "Recall Knowledge", "Arcana"), undefined);
  assert.equal(diverseLore(s, "Aid", label), undefined);
  s.progress!.feats = [];
  assert.equal(diverseLore(s, "Recall Knowledge", label), undefined);
});

test("Lantern Court keeps an adjustment source in check history and excludes it from a shared roll", () => {
  const check = {
    kind: "check",
    label: "Acrobatics",
    face: 4,
    modifier: 9,
    dc: 15,
    adjustment: {
      type: "circumstance",
      value: 2,
      source: "Hester's rope",
      base: 7,
    },
  } as const;
  const result = act(rangerSample(), [check]);
  assert.ok(
    result.changes.some(
      (c) => c.field.includes("Hester's rope") && c.after.includes("+9"),
    ),
  );
  assert.match(result.rollSummary!, /\+9 = 13/);
  assert.doesNotMatch(result.rollSummary!, /rope|Hester/);
  assert.match(result.rollSummary!, /Includes \+2 circumstance/);
  const aided = {
    ...check,
    face: 10,
    modifier: 4,
    adjustment: {
      ...check.adjustment,
      base: 3,
      value: 1,
      label: "Aid" as const,
    },
  };
  const shared = act(rangerSample(), [aided]).rollSummary!;
  assert.match(shared, /d20 \(10\) \+4 = 14 .*Includes Aid \+1 circumstance/);
  assert.doesNotMatch(shared, /Hester|rope|DC/);
  assert.match(
    act(rangerSample(), [{ ...aided, modifier: 3 }]).rollSummary!,
    /Aid \+1 circumstance doesn’t stack/,
  );
  assert.match(
    act(rangerSample(), [{ ...check, modifier: 8 }]).rollSummary!,
    /Includes \+2 circumstance \(net \+1\)/,
  );
  assert.throws(
    () => act(rangerSample(), [{ ...check, flat: true }]),
    /adjustment/i,
  );
});
