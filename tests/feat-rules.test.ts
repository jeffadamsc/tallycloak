import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "../packages/domain/engine.ts";
import { batch, type State } from "../packages/domain/model.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { assurance } from "../packages/domain/feat-rules.ts";

function withFeats(...names: string[]) {
  const s = rangerSample();
  for (const label of names)
    s.progress!.feats.push({ label, kind: "Skill", level: 1 });
  return s;
}
test("Assurance replaces all modifiers and can't be combined with a reroll, an attack or the wrong skill", () => {
  const s = withFeats("Assurance (Athletics)");
  s.progress!.skills.Athletics = 2;
  s.effects.push({ label: "Frightened", value: 3, until: null });
  const bonus = s.build.level + 4;
  assert.equal(assurance(s, "Athletics"), bonus);
  assert.equal(assurance(s, "Arcana"), undefined);
  const op = {
    kind: "check",
    label: "Athletics",
    assurance: "Athletics",
    face: 10,
    modifier: bonus,
    dc: bonus + 10,
  };
  const r = act(s, batch.parse([op]));
  assert.match(r.changes[0].before, /Assurance/);
  assert.match(r.changes[0].after, /Success/);
  assert.deepEqual(r.state.pools, s.pools);
  for (const change of [
    { label: "Arcana" },
    { heroReroll: 3 },
    { mythic: true },
    { face: 12 },
    { modifier: bonus + 1 },
    { ammo: { strike: 0 } },
  ]) {
    assert.throws(
      () => act(s, batch.parse([{ ...op, ...change }])),
      /Assurance/,
    );
  }
  s.progress!.origin!.withoutLevel = true;
  assert.equal(assurance(s, "Athletics"), 4);
  s.progress!.skills.Athletics = 0;
  assert.equal(assurance(s, "Athletics"), undefined);
  assert.equal(
    assurance({ ...s, progress: undefined } as State, "Athletics"),
    undefined,
  );
});

import { actionList, actionType } from "../packages/domain/play.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { records } from "../packages/content/catalog.ts";
import { unavailable } from "../packages/domain/turn.ts";
import { featReminder, featDuration } from "../packages/domain/feat-rules.ts";

test("Selected feat benefits never masquerade as variable-cost activations", () => {
  const s = withFeats(
    "Fleet",
    "Assurance (Athletics)",
    "Bon Mot",
    "Cat Nap",
    "Orc Ferocity",
    "Kip Up",
    "Halfling Luck",
    "Double Slice",
  );
  const rows = actionList(s);
  for (const [name, type] of Object.entries({
    Fleet: "Benefits",
    "Assurance (Athletics)": "Benefits",
    "Bon Mot": "Single actions",
    "Cat Nap": "Exploration",
    "Orc Ferocity": "Reactions",
    "Kip Up": "Free actions",
    "Halfling Luck": "Free actions",
    "Double Slice": "Activities",
  })) {
    const row = rows.find((row) => row.name === name)!;
    assert.equal(actionType(row), type, name);
    assert.ok(!row.chooseCost);
    assert.match(row.source!, /https:/);
  }
  assert.equal(rows.find((r) => r.name === "Bon Mot")?.check, "Diplomacy");
  assert.equal(rows.find((r) => r.name === "Cat Nap")?.minutes, 10);
  assert.equal(
    rows.find((r) => r.name === "Halfling Luck")?.timing,
    "Triggered free",
  );
});
test("A feat's daily or hourly limit survives changing modes and the daily reset honors a paused clock", () => {
  const s = withFeats(
    "Halfling Luck",
    "Cat Nap",
    "Orc Ferocity",
    "Incredible Ferocity",
  );
  const used = act(s, [
    {
      kind: "activity",
      label: "Halfling Luck",
      cost: 0,
      timing: "Triggered free",
    },
    { kind: "activity", label: "Cat Nap", cost: 0, timing: "Exploration" },
  ]).state;
  assert.equal(featDuration(s, "Orc Ferocity"), 3600);
  assert.match(unavailable(used, 0, "Halfling Luck"), /daily/i);
  assert.match(unavailable(used, 0, "Cat Nap"), /60 min/);
  assert.throws(
    () => act(used, [{ kind: "activity", cost: 0, label: "Halfling Luck" }]),
    /daily/i,
  );
  const after = act(used, [{ kind: "advance", seconds: 3600 }]).state;
  assert.equal(unavailable(after, 0, "Cat Nap"), "");
  assert.match(unavailable(after, 0, "Halfling Luck"), /daily/i);
  const fresh = act(
    after,
    batch.parse([
      { kind: "longRest", prepare: true, advance: false, healing: 0 },
    ]),
  ).state;
  assert.equal(unavailable(fresh, 0, "Halfling Luck"), "");
  assert.equal(fresh.time, after.time);
});
test("Stances replace one another after the one-round lock, end with combat and respect Press and Flourish", () => {
  const s = withFeats(
    "Point Blank Stance",
    "Crane Stance",
    "Exacting Strike",
    "Vicious Swing",
    "Double Shot",
  );
  const point = {
    kind: "activity",
    label: "Point Blank Stance",
    cost: 1,
  } as const;
  const crane = { ...point, label: "Crane Stance" };
  const started = act(s, [{ kind: "mode", mode: "Encounter" }, point]).state;
  assert.ok(started.effects.some((e) => e.label === point.label));
  assert.throws(() => act(started, [crane]), /stance/i);
  const next = act(started, [{ kind: "nextTurn" }, crane]).state;
  assert.ok(!next.effects.some((e) => e.label === point.label));
  assert.match(unavailable(next, 1, "Exacting Strike"), /attack/i);
  const swung = act(next, [
    { kind: "activity", label: "Vicious Swing", cost: 2, attacks: 2 },
  ]).state;
  assert.match(unavailable(swung, 2, "Double Shot"), /Flourish/);
  assert.ok(
    !act(next, [{ kind: "mode", mode: "Exploration" }]).state.effects.some(
      (e) => e.label === crane.label,
    ),
  );
});
test("Every feat in the builder has a sourced timing decision and an individual play prompt or benefit", () => {
  const feats = records.filter((r) => r.kind.endsWith(" feat"));
  assert.ok(feats.length >= 898);
  for (const r of feats) {
    const data = featFact(r.name);
    assert.ok(data, r.name);
    const note = featReminder(r.name);
    assert.ok(note && note.length > 12, r.name);
  }
});

import { active } from "../packages/domain/turn.ts";
import { strikes } from "../packages/domain/strikes.ts";
function barbarian(path = "Fury") {
  const s = withFeats("Wounded Rage", "Renewed Vigor");
  s.build.role = "Barbarian";
  s.progress!.path = path;
  s.items[5].equipped = true;
  return act(s, [{ kind: "mode", mode: "Encounter" }]).state;
}
const rage = { kind: "activity", label: "Rage", cost: 1 } as const;
test("Rage grants temporary HP and agile damage, gates concentration, ends with combat and delays only its HP grant", () => {
  const s = barbarian();
  const r = act(s, [rage]).state;
  assert.equal(r.temp, s.build.level + s.progress!.attributes.Con);
  assert.equal(active(r, "Rage")?.value, 3);
  assert.equal(strikes(r).find((x) => x.key === "Dagger")!.rageBonus, 1);
  assert.match(unavailable(r, 1, "Rage"), /already/i);
  assert.match(unavailable(r, 1, "Demoralize"), /concentrate/i);
  assert.equal(unavailable(r, 1, "Seek"), "");
  r.progress!.feats.push({
    label: "Raging Intimidation",
    level: 1,
    kind: "Class",
  });
  assert.equal(unavailable(r, 1, "Demoralize"), "");
  const end = act(r, [{ kind: "mode", mode: "Exploration" }]).state;
  assert.equal(end.temp, 0);
  assert.equal(active(end, "Rage"), undefined);
  const again = act(end, [{ kind: "mode", mode: "Encounter" }, rage]).state;
  assert.equal(again.temp, 0);
  const ready = act(again, [{ kind: "advance", seconds: 120 }, rage]).state;
  assert.equal(ready.temp, r.temp);
  assert.throws(
    () =>
      act(s, [
        { kind: "condition", label: "Fatigued", value: 1, seconds: 0 },
        rage,
      ]),
    /fatigued/i,
  );
});
test("Rage duration, optional instincts, initiative trigger, independent temp sources and unconsciousness", () => {
  const s = barbarian("Spirit");
  const quick = {
    ...rage,
    label: "Quick-Tempered",
    cost: 0,
    timing: "Triggered free",
  } as const;
  assert.equal(active(act(s, [quick]).state, "Rage")!.value, 2);
  const intense = act(s, [{ ...quick, instinct: true }]).state;
  assert.equal(active(intense, "Rage")!.value, 3);
  const down = act(intense, [
    { kind: "damage", amount: intense.hp + intense.temp },
  ]).state;
  assert.equal(active(down, "Rage"), undefined);
  const expired = act(intense, [
    { kind: "temp", amount: 22 },
    { kind: "advance", seconds: 60 },
  ]).state;
  assert.equal(expired.temp, 22);
  assert.equal(unavailable(expired, 1, "Rage"), "");
  s.effects.push({ label: "Encumbered", value: 1, until: null });
  assert.match(unavailable(s, 0, "Quick-Tempered"), /encumbered/i);
  assert.throws(
    () => act(barbarian(), [{ ...rage, instinct: true }]),
    /instinct/i,
  );
});
test("Timed feat HP respects the current grant and the activity time", () => {
  const s = withFeats(
    "Cat Nap",
    "Tough Cookie",
    "Benefactor’s Majesty",
    "Vivacious Bravado",
  );
  const nap = act(s, [
    { kind: "activity", cost: 0, label: "Cat Nap", timing: "Exploration" },
    { kind: "advance", seconds: 600 },
  ]).state;
  assert.equal(nap.temp, s.build.level);
  assert.equal(active(nap, "Cat Nap")!.until, nap.time + 3600);
  assert.match(unavailable(s, 2, "Tough Cookie"), /half/i);
  s.hp = 2;
  const tough = act(s, [
    { kind: "activity", cost: 2, label: "Tough Cookie" },
  ]).state;
  assert.equal(tough.temp, Math.floor(s.build.maxHP / 2));
  const use = {
    kind: "activity",
    label: "Benefactor’s Majesty",
    cost: 1,
  } as const;
  assert.equal(act(tough, [use]).state.temp, tough.temp);
  assert.equal(
    act(tough, [{ ...use, replaceTemp: true }]).state.temp,
    s.build.level,
  );
  assert.equal(
    act(s, [{ kind: "activity", cost: 1, label: "Vivacious Bravado" }]).state
      .temp,
    s.build.level + s.progress!.attributes.Cha,
  );
});
test("Orc Ferocity is one atomic reaction to a knockout after temporary HP", () => {
  const s = withFeats("Orc Ferocity", "Undying Ferocity");
  const fight = act(s, [
    { kind: "mode", mode: "Encounter" },
    { kind: "temp", amount: 4 },
  ]).state;
  const rescue = { kind: "damage", amount: s.hp + 4, ferocity: true } as const;
  assert.throws(() => act(fight, [{ ...rescue, amount: s.hp }]), /knock/i);
  const saved = act(fight, [rescue]).state;
  assert.equal(saved.hp, 1);
  assert.equal(saved.temp, s.build.level);
  assert.equal(saved.turn!.reaction, false);
  assert.equal(active(saved, "Wounded")?.value, 1);
  assert.ok(!active(saved, "Dying"));
  assert.throws(() => act(saved, [rescue]), /daily/i);
  assert.throws(() => act(rangerSample(), [rescue]), /Ferocity/);
});
test("Luck uses the appropriate die on a failed roll and never spends a Hero Point", () => {
  const s = withFeats("Cat’s Luck", "Halfling Luck");
  const cat = {
    kind: "check",
    label: "Fireball · Reflex",
    modifier: 10,
    face: 6,
    dc: 20,
    luck: { feat: "Cat’s Luck", check: "Reflex", dice: [6, 2] },
  };
  const after = act(s, batch.parse([cat])).state;
  assert.deepEqual(after.pools, s.pools);
  assert.throws(() => act(after, batch.parse([cat])), /daily/i);
  for (const bad of [
    { face: 2 },
    { dc: 12 },
    { heroReroll: 6 },
    { label: "Fortitude" },
    { mythic: true },
    { luck: { ...cat.luck, check: "Fortitude" } },
  ])
    assert.throws(() => act(s, batch.parse([{ ...cat, ...bad }])), /luck/i);
  const half = {
    ...cat,
    label: "Arcana",
    face: 2,
    luck: { ...cat.luck, feat: "Halfling Luck", check: "Arcana" },
  };
  assert.ok(active(act(s, batch.parse([half])).state, "Used · Halfling Luck"));
  assert.throws(() => act(s, batch.parse([{ ...half, face: 6 }])), /luck/i);
  assert.throws(() => act(rangerSample(), batch.parse([half])), /luck/i);
});

import {
  featActivity,
  featOutcome,
  limitText,
  temporaryGrant,
  rageOption,
} from "../packages/domain/feat-rules.ts";
import { outcomeEffect, selfEffect } from "../packages/domain/play.ts";
import { degrees } from "../packages/domain/dice.ts";
test("Quick Jump removes the run-up from both jump actions and preserves distance guidance", () => {
  const jump = actionList(withFeats("Quick Jump")).filter((a) =>
    ["High Jump", "Long Jump"].includes(a.name),
  );
  assert.equal(jump.length, 2);
  assert.ok(jump.every((x) => x.cost === 1));
  for (const action of jump) {
    assert.match(action.hint, /Quick Jump/);
    assert.doesNotMatch(action.hint, /Stride (and|at least)/i);
  }
  assert.match(jump.find((x) => x.name === "Long Jump")!.hint, /DC 15/);
  const ordinary = actionList(withFeats()).find((x) => x.name === "Long Jump")!;
  assert.equal(ordinary.cost, 2);
  assert.match(ordinary.hint, /Stride at least 10 feet/);
});
test("Diplomacy, intimidation, acrobatics and sabotage give degree-specific resolution, including self penalties", () => {
  const s = withFeats("Bon Mot", "Quick Jump");
  for (const name of [
    "Bon Mot",
    "No Cause for Alarm",
    "Scare to Death",
    "Predictable!",
    "Sabotage",
    "Catfolk Dance",
  ]) {
    for (const grade of degrees)
      assert.ok(featOutcome(s, name, grade), name + " " + grade);
  }
  assert.match(
    featOutcome({ ...s, progress: undefined }, "Sabotage", "Success")!,
    /Thievery/,
  );
  assert.equal(featOutcome(s, "Jump", "Success"), undefined);
  assert.match(
    featOutcome(s, "Scare to Death", "Critical success")!,
    /Fortitude/,
  );
  assert.match(featOutcome(s, "Bon Mot", "Critical success")!, /−3/);
  const debuff = outcomeEffect(s, "Bon Mot", "Critical failure")!;
  assert.deepEqual(debuff.adjustment?.targets, ["Perception", "Will"]);
  const hit = act(s, [{ kind: "condition", ...debuff }]).state;
  assert.equal(outcomeEffect(hit, "Bon Mot", "Success")?.value, 0);
  assert.equal(
    outcomeEffect(s, "Delay Trap", "Critical failure")?.label,
    "Off-guard",
  );
  assert.equal(selfEffect(s, "Raise Symbol")?.adjustment?.amount, 2);
  assert.equal(selfEffect(s, "Shed Tail")?.value, 0);
  assert.equal(selfEffect(s, "Hop Up")?.value, 0);
  assert.equal(
    featReminder("Assurance (River Lore)")?.includes("10 + proficiency"),
    true,
  );
  assert.equal(featActivity(s, "My custom feat"), undefined);
  assert.equal(featActivity(s, "Assurance")?.benefit, true);
  assert.equal(limitText(86400), "Once per day");
  assert.equal(limitText(600), "Once per 10 min");
  assert.equal(limitText(6), "Once per round");
});
test("Shake It Off reduces fear independently of the sickened save, and Renewed Vigor only works during Rage", () => {
  const s = barbarian();
  s.progress!.feats.push({ label: "Shake It Off", kind: "Class", level: 2 });
  assert.match(unavailable(s, 1, "Renewed Vigor"), /Rage/);
  const start = act(s, [
    rage,
    { kind: "condition", label: "Sickened", value: 3, seconds: 0 },
    { kind: "condition", label: "Frightened", value: 1, seconds: 0 },
  ]).state;
  assert.equal(featActivity(start, "Shake It Off")?.check, "Fortitude");
  const result = act(start, [
    { kind: "activity", label: "Shake It Off", cost: 1 },
  ]).state;
  assert.equal(active(result, "Frightened"), undefined);
  assert.equal(outcomeEffect(result, "Shake It Off", "Failure")?.value, 2);
  assert.equal(outcomeEffect(result, "Shake It Off", "Success")?.value, 1);
  assert.equal(
    outcomeEffect(result, "Shake It Off", "Critical success")?.value,
    0,
  );
  assert.equal(
    outcomeEffect(result, "Shake It Off", "Critical failure"),
    undefined,
  );
  const amount = temporaryGrant(result, "Renewed Vigor")!.amount;
  result.turn!.attacks = 1;
  assert.equal(temporaryGrant(result, "Renewed Vigor")!.amount, amount + 3);
  assert.equal(rageOption(barbarian("Animal"), "Rage")?.amount, 2);
  assert.equal(rageOption(barbarian("Dragon"), "Rage")?.amount, 4);
  const giant = barbarian("Giant");
  giant.build.level = 15;
  assert.equal(rageOption(giant, "Rage")?.amount, 18);
  giant.build.level = 7;
  assert.equal(rageOption(giant, "Rage")?.amount, 10);
});

import {
  strikeEligibility,
  strikeResult,
  proficiencyChange,
} from "../packages/domain/strike-feats.ts";
test("Subordinate Strikes select weapons by requirement and distinguish the roll from the target effect", () => {
  const s = withFeats(
    "Intimidating Strike",
    "Combat Grab",
    "Head Stomp",
    "Parting Shot",
    "Lunge",
  );
  s.items[5].equipped = true;
  const weapon = strikes(s);
  const bow = weapon.find((x) => x.ranged)!,
    fist = weapon.find((x) => !x.weapon)!,
    knife = weapon.find((x) => x.key === "Dagger")!;
  assert.equal(strikeEligibility("Head Stomp", fist), true);
  assert.equal(strikeEligibility("Head Stomp", knife), false);
  assert.equal(strikeEligibility("Parting Shot", bow), true);
  assert.equal(strikeEligibility("Parting Shot", knife), false);
  assert.equal(strikeEligibility("Lunge", fist), false);
  assert.equal(strikeEligibility("Lunge", knife), true);
  assert.equal(strikeEligibility("Combat Grab", knife), true);
  assert.equal(strikeEligibility("Skirmish Strike", bow), true);
  assert.equal(strikeEligibility("Mug", bow), false);
  assert.equal(strikeEligibility("Mythic Strike", fist), true);
  assert.equal(
    proficiencyChange(s, knife, "Mythic Strike"),
    s.build.level + 10 - knife.trained,
  );
  assert.equal(proficiencyChange(s, bow, "Parting Shot"), 0);
  s.progress!.origin!.withoutLevel = true;
  assert.equal(
    proficiencyChange(s, knife, "Mythic Strike"),
    10 - knife.trained,
  );
  for (const [name, term] of [
    ["Combat Grab", "grabbed"],
    ["Intimidating Strike", "frightened 2"],
    ["Head Stomp", "stupefied 2"],
    ["Disrupt Prey", "Disrupt"],
    ["Mug", "Steal"],
  ]) {
    assert.ok(strikeResult(name, "Critical success")?.includes(term), name);
    assert.equal(strikeResult(name, "Failure"), undefined);
  }
  assert.match(strikeResult("Intimidating Strike", "Success")!, /frightened 1/);
  assert.match(strikeResult("Head Stomp", "Success")!, /stupefied 1/);
  assert.equal(strikeResult("Disrupt Prey", "Success"), undefined);
  assert.equal(strikeResult("Lunge", "Success"), undefined);
});
test("A separate granted ability inherits its source, keeps the passive and owns its use counter", () => {
  const s = withFeats(
    "Tengu Feather Fan",
    "Anchoring Roots",
    "Steel on Steel",
    "Read Disaster",
  );
  const rows = actionList(s);
  const parent = rows.find((x) => x.name === "Tengu Feather Fan")!;
  const fan = rows.find((x) => x.name === "Wave Fan")!;
  assert.ok(parent.benefit);
  assert.equal(fan.cost, 1);
  assert.equal(fan.source, parent.source);
  assert.equal(rows.find((a) => a.name === "Anchor")!.cost, 1);
  assert.equal(rows.find((a) => a.name === "Ringing Challenge")!.cost, 2);
  assert.equal(rows.find((a) => a.name === "Read Disaster")!.minutes, 10);
  s.progress!.skills.Religion = 4;
  assert.equal(featActivity(s, "Read Disaster")?.minutes, 1);
  const after = act(s, [{ kind: "activity", label: fan.name, cost: 1 }]).state;
  assert.match(unavailable(after, 1, fan.name), /daily/);
  assert.throws(
    () => act(s, [{ kind: "activity", label: fan.name, cost: 0 }]),
    /cost/,
  );
  assert.throws(
    () => act(s, [{ kind: "activity", label: parent.name, cost: 1 }]),
    /benefit/i,
  );
});
test("Class-specific companion sources, durations and level gates use the right printing", () => {
  const s = withFeats("Mature Animal Companion");
  s.build.role = "Druid";
  assert.equal(featFact("Mature Animal Companion", "Druid")?.level, 4);
  assert.match(featActivity(s, "Mature Animal Companion")!.source!, /ID=322/);
  assert.equal(featFact("Incredible Companion", "Druid")?.level, 8);
  assert.equal(featFact("Specialized Companion", "Druid")?.level, 14);
  assert.equal(featFact("Specialized Companion", "Ranger")?.level, 16);
  assert.equal(featActivity(s, "Bonded Animal")?.minutes, 10080);
  assert.equal(featActivity(s, "Consult Celestial Advisor")?.minutes, 30);
});
test("Timed feats can record their duration and Assurance recognizes the skill in a movement or travel log", () => {
  const s = withFeats("Read Disaster", "Assurance (Athletics)");
  s.progress!.skills.Athletics = 2;
  const used = act(s, [
    {
      kind: "activity",
      label: "Read Disaster",
      cost: 0,
      timing: "Exploration",
    },
    { kind: "advance", seconds: 600 },
  ]).state;
  assert.equal(used.time, s.time + 600);
  const roll = {
    kind: "check",
    label: "Climb · Athletics",
    assurance: "Athletics",
    modifier: assurance(s, "Athletics")!,
    face: 10,
    dc: 15,
  } as const;
  assert.ok(act(s, [roll]).summary.includes("Athletics"));
  assert.throws(
    () => act(s, [{ ...roll, label: "Climb · Athletics Lore" }]),
    /Assurance/,
  );
});

import { damageParts } from "../packages/domain/damage.ts";
test("Cringe applies a single penalty after critical damage and before a resistance", () => {
  const s = withFeats("Cringe"),
    hit = [{ type: "fire", amount: 10 }];
  const adjusted = damageParts(s, hit, 2, "", {}, 0, {
    cringe: true,
    resistance: 3,
  });
  assert.equal(adjusted.scaled, 13);
  assert.equal(adjusted.final, 10);
  assert.equal(damageParts(s, hit, 1, "", {}, 0, { cringe: true }).final, 10);
  assert.equal(
    damageParts(s, hit, 2, "", {}, 0, { cringe: true, resolved: true }).final,
    3,
  );
  assert.equal(
    damageParts(s, hit, 2, "", {}, 0, { cringe: true, attack: false }).final,
    20,
  );
  assert.equal(
    damageParts(rangerSample(), hit, 2, "", {}, 0, { cringe: true }).final,
    20,
  );
});

import { patientTracker } from "../packages/domain/feat-rules.ts";
test("Treat Wounds overlaps treatment time, Continual Recovery shortens the window and Battle Medicine is independent per patient", () => {
  const s = rangerSample();
  s.progress!.feats = s.progress!.feats.filter(
    (x) => x.label !== "Continual Recovery",
  );
  const care = {
    kind: "activity",
    label: "Treat Wounds",
    timing: "Exploration",
    cost: 0,
    patient: "Self",
  } as const;
  const combat = {
    kind: "activity",
    label: "Battle Medicine",
    cost: 1,
    patient: "Self",
  } as const;
  const ten = { kind: "advance", seconds: 600 } as const;
  const treated = act(s, [care, ten]).state;
  assert.equal(patientTracker(treated, care.label, "Self")?.remaining, 3000);
  assert.throws(() => act(treated, [care]), /immune/i);
  const healed = act(treated, [combat, { ...combat, patient: "Sam" }]).state;
  assert.throws(() => act(healed, [{ ...combat, patient: "sam" }]), /immune/i);
  assert.equal(patientTracker(healed, combat.label, "Self")?.remaining, 86400);
  const hour = act(healed, [{ kind: "advance", seconds: 3000 }]).state;
  assert.equal(patientTracker(hour, care.label, "Self")?.remaining, 0);
  assert.throws(() => act(hour, [combat]), /immune/i);
  assert.throws(() => act(s, [{ ...care, label: "Scout" }]), /patient/);
  const continual = act(rangerSample(), [care, ten, care, ten]).state;
  assert.equal(patientTracker(continual, care.label, "Self")?.remaining, 0);
});

import { secondClass } from "../packages/domain/planner.ts";
import { luckApplies } from "../packages/domain/feat-rules.ts";
test("A dual-class barbarian uses the second instinct and loses Rage-only bonuses on exit", () => {
  const s = withFeats("Come and Get Me");
  s.progress!.origin!.dual = secondClass("Barbarian", "Spirit");
  assert.equal(rageOption(s, "Rage")?.amount, 3);
  const angry = act(s, [
    { kind: "mode", mode: "Encounter" },
    { ...rage, instinct: true },
  ]).state;
  assert.equal(active(angry, "Rage")?.value, 3);
  angry.effects.push({ label: "Come and Get Me", value: 1, until: null });
  const calm = act(angry, [{ kind: "mode", mode: "Exploration" }]).state;
  assert.equal(active(calm, "Come and Get Me"), undefined);
  assert.equal(active(calm, "Rage"), undefined);
  assert.ok(active(calm, "Rage recovery"));
});
test("Quick-Tempered checks the underlying heavy armor even if it has been renamed", () => {
  const s = barbarian();
  const suit = {
    label: "Guard suit",
    stockId: "Full plate",
    category: "Armor" as const,
    equipped: true,
    quantity: 1,
  };
  s.items = [suit];
  assert.match(unavailable(s, 0, "Quick-Tempered"), /heavy armor/);
  s.progress!.feats.push({
    label: "Invulnerable Rager",
    kind: "Class",
    level: 1,
  });
  assert.equal(unavailable(s, 0, "Quick-Tempered"), "");
});
test("Legacy naming, alternate feat sources, saving throws and indefinite patient immunities remain explicit", () => {
  const s = withFeats("Bonded Animal");
  assert.ok(featReminder("Legendary Negotiator"));
  assert.equal(
    featReminder("Legendary Negotiator"),
    featReminder("Legendary Negotiation"),
  );
  assert.match(featActivity(s, "Flowing Kinetics")!.source!, /Playtest/);
  assert.ok(luckApplies("Halfling Luck", "Will"));
  assert.ok(!luckApplies("Halfling Luck", "AC"));
  s.effects.push({ label: "Treat Wounds immunity · A", value: 1, until: null });
  assert.equal(patientTracker(s, "Treat Wounds", "a")!.remaining, Infinity);
  assert.doesNotThrow(() =>
    act(s, [
      { kind: "activity", cost: 0, timing: "Downtime", label: "Bonded Animal" },
    ]),
  );
});

test("Quick-Tempered recognizes legacy armor without a catalog ID", () => {
  const s = barbarian();
  s.items = [
    { label: "Full plate", category: "Armor", quantity: 1, equipped: true },
  ];
  assert.match(unavailable(s, 0, "Quick-Tempered"), /heavy armor/);
  s.items[0].equipped = false;
  assert.equal(unavailable(s, 0, "Quick-Tempered"), "");
});

import { saveModifiers } from "../packages/domain/save-benefits.ts";
import { paths } from "../packages/content/creation.ts";
test("Superstition grants healing only on gaining Rage HP and applies its magic bonus only during Rage", () => {
  assert.ok(paths.Barbarian.includes("Superstition"));
  const s = barbarian("Superstition");
  s.hp = 1;
  const r = act(s, [rage]).state;
  assert.equal(r.hp, 1 + r.temp);
  assert.deepEqual(saveModifiers(r, "Will", "", "", true), [
    { source: "Superstition", type: "status", value: 2 },
  ]);
  assert.deepEqual(saveModifiers(r, "Reflex", "trap", "", false), []);
  assert.equal(
    saveModifiers(r, "Fortitude", "magical", "", false)[0]?.value,
    2,
  );
  const later = act(r, [{ kind: "advance", seconds: 120 }, rage]).state;
  assert.equal(later.hp, r.hp);
  assert.equal(later.temp, r.temp);
  const ready = act(later, [{ kind: "advance", seconds: 480 }]).state;
  assert.deepEqual(saveModifiers(ready, "Will", "", "", true), []);
  assert.equal(act(ready, [rage]).state.hp, r.hp + r.temp);
  s.temp = 3;
  assert.equal(act(s, [rage]).state.hp, 1);
  assert.equal(act(s, [{ ...rage, replaceTemp: true }]).state.hp, r.hp);
});
test("Superstition checks the last hour separately for each target and halves agile damage last", () => {
  for (const [level, normal, seen] of [
    [1, 3, 4],
    [7, 7, 8],
    [15, 13, 16],
  ]) {
    const s = barbarian("Superstition");
    s.build.level = level;
    const r = act(s, [rage]).state;
    assert.equal(active(r, "Rage")!.value, normal);
    const dagger = (witnessedSpell: boolean) =>
      strikes(r, false, { witnessedSpell }).find((x) => x.key === "Dagger")!;
    assert.equal(dagger(true).rageBonus, seen / 2);
    assert.equal(dagger(false).rageBonus, Math.floor(normal / 2));
  }
});

test("Raging Resistance is shared across damage types from a chosen tradition at level nine", () => {
  const s = barbarian("Superstition");
  const parts = [
    { type: "cold", amount: 40 },
    { type: "fire", amount: 30 },
  ];
  s.build.level = 9;
  const r = act(s, [rage]).state;
  const tags = "spells, chosen tradition";
  assert.equal(damageParts(s, parts, 1, tags).mitigated, 70);
  assert.equal(damageParts(r, parts, 1, "spells").mitigated, 70);
  assert.equal(
    damageParts(r, parts, 1, tags).mitigated,
    70 - 3 - s.progress!.attributes.Con,
  );
  s.effects.push({ label: "Broken anathema", value: 1, until: null });
  const broken = act(s, [rage]).state;
  assert.equal(active(broken, "Rage")?.value, 2);
  assert.deepEqual(saveModifiers(broken, "Will", "magic", "", true), []);
  assert.equal(damageParts(broken, parts, 1, tags).mitigated, 70);
});

import { featRestriction } from "../packages/domain/feat-rules.ts";
test("Broken anathema suspends Superstition feats until re-centering", () => {
  const s = barbarian("Superstition");
  assert.match(featRestriction(s, "Mage Hunter")!, /Rage/);
  s.effects.push({ label: "Broken anathema", value: 1, until: null });
  assert.match(featRestriction(s, "Mage Hunter")!, /anathema/);
  assert.match(featRestriction(s, "Sunder Spell")!, /anathema/);
  assert.equal(featRestriction(s, "Rage"), "");
});
test("Archetype versions of shared actions get the same guidance", () => {
  const base = featReminder("Double Shot");
  assert.ok(base);
  assert.equal(featReminder("Double Shot (Archer)"), base);
});
