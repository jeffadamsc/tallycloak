import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats, skillCheck } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/turn.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import type { State, Op } from "../packages/domain/model.ts";
import {
  travelPace,
  exposure,
  journeyInfo,
  movement,
  gridCost,
  hustleLimit,
  airCapacity,
  airCheck,
} from "../packages/domain/environment.ts";
import {
  travelEffects,
  followExpert,
  movementEffects,
  movementCheck,
} from "../packages/domain/travel.ts";
const trip = (minutes: number, activity = "Travel", temperature = 0) => ({
  kind: "journey" as const,
  minutes,
  activity,
  temperature,
});
const apply = (s: State, ...ops: Op[]) => act(s, ops).state;

test("Travel uses separate minute, hour and day rates, activity limits and the party's slowest pace", () => {
  assert.deepEqual(travelPace(25, "Travel", 0), {
    feet: 250,
    hour: 2.5,
    day: 20,
  });
  assert.equal(travelPace(30, "Scout", 2).hour, 0.5);
  assert.equal(travelPace(30, "Hustle", 1).feet, 300);
  assert.equal(travelPace(80, "Search", 0, 150).feet, 150);
  assert.equal(travelPace(25, "Travel", 0, 200).day, 16);
  assert.equal(hustleLimit(-2), 10);
  assert.equal(hustleLimit(3), 30);
});
test("Journey counts only travel since waking and detects fatigue from rain and travel time", () => {
  const s = rangerSample();
  const a = apply(s, trip(200), { ...trip(40), rain: true });
  assert.equal(a.time, s.time + 14400);
  assert.equal(a.journey?.minutes, 240);
  assert.ok(active(a, "Fatigued"));
  assert.throws(() => apply(a, trip(1, "Scout")), /Fatigued/);
  const b = apply({ ...a, lastWake: a.time, effects: [] }, trip(60));
  assert.equal(b.journey?.minutes, 60);
  assert.ok(!active(b, "Fatigued"));
  const rush = apply(s, { ...trip(10, "Hustle"), hustleLimit: 10 });
  assert.throws(
    () => apply(rush, { ...trip(1, "Hustle"), hustleLimit: 10 }),
    /Hustle/,
  );
  assert.throws(
    () => apply(s, { kind: "mode", mode: "Encounter" }, trip(1)),
    /encounter/i,
  );
});
test("Exposure accounts for wet weather, protective clothing, severity and partial intervals", () => {
  assert.equal(exposure(-1, { soaked: true }).interval, 60);
  assert.equal(exposure(-2, { coldGear: true }).interval, 0);
  assert.equal(exposure(-3, { coldGear: true }).interval, 60);
  assert.equal(exposure(-3).interval, 10);
  assert.equal(exposure(3).type, "fire");
  assert.equal(exposure(4).severity, "Moderate");
  assert.equal(exposure(4).fatigue, 120);
  assert.equal(exposure(-4, { coldGear: true }).interval, 1);
  assert.equal(exposure(0).fatigue, 480);
  const s = apply(rangerSample(), trip(7, "Travel", 3));
  assert.equal(journeyInfo(s, trip(2, "Travel", 3)).hits, 0);
  assert.equal(journeyInfo(s, trip(3, "Travel", 3)).hits, 1);
  assert.equal(journeyInfo(s, trip(3, "Travel", -3)).hits, 0);
  assert.equal(journeyInfo(s, trip(23, "Travel", 3)).hits, 3);
});
test("Scouting works with initiative and Follow the Expert stacks correctly on untrained and trained checks", () => {
  const s = rangerSample();
  const a = apply(s, trip(2, "Scout"), ...travelEffects(s, "Scout"));
  assert.ok(active(a, "Scouting"));
  assert.equal(travelEffects(a, "Scout").length, 0);
  const untrained = "Thievery";
  s.progress!.skills[untrained] = 0;
  assert.equal(
    followExpert(s, untrained, 2).total,
    skillCheck(s, untrained)!.total + s.build.level + 2,
  );
  s.progress!.skills[untrained] = 1;
  assert.equal(
    followExpert(s, untrained, 4).total,
    skillCheck(s, untrained)!.total + 4,
  );
});
test("Movement adds terrain per square, charges every other diagonal across actions and resets at turn start", () => {
  assert.equal(gridCost(3, 3, 2, 0), 50);
  assert.equal(gridCost(3, 3, 2, 1), 55);
  const s = apply(
    rangerSample(),
    { kind: "mode", mode: "Encounter" },
    { kind: "activity", label: "Stride", cost: 1, diagonals: 1 },
  );
  assert.equal(s.turn?.diagonals, 1);
  assert.equal(apply(s, { kind: "nextTurn" }).turn?.diagonals, undefined);
  assert.equal(movement("Swim", 20, "Success"), 10);
  assert.equal(movement("Swim", 39, "Critical success"), 15);
  assert.equal(movement("Swim", 60, "Critical success"), 25);
  assert.equal(movement("Climb", 40, "Success"), 10);
  assert.equal(movement("Climb", 40, "Failure"), 0);
  assert.equal(movement("Climb", 40, "Critical success", 25), 30);
});
test("Swim and climb speed bonuses use stacking. Critical failure can consume air or knock a climber prone", () => {
  const s = apply(rangerSample(), {
    kind: "condition",
    label: "Coach",
    value: 1,
    seconds: 0,
    adjustment: { amount: 2, type: "circumstance", targets: ["Athletics"] },
  });
  assert.equal(
    movementCheck(s, "Swim", 25).total,
    skillCheck(s, "Athletics")!.total + 2,
  );
  const a = apply(s, { kind: "breath", event: "Hold", rounds: 5 });
  assert.equal(
    apply(a, ...movementEffects(a, "Swim", "Critical failure", 0, true)).air
      ?.rounds,
    4,
  );
  assert.ok(
    active(
      apply(s, ...movementEffects(s, "Climb", "Critical failure", 0, true)),
      "Prone",
    ),
  );
  const climb = apply(s, ...movementEffects(s, "Climb", "Success", 0, false));
  assert.equal(stats(climb, "AC").total, stats(s, "AC").total! - 2);
  const landed = apply(
    climb,
    ...movementEffects(climb, "Climb", "Critical failure", 0, true),
  );
  assert.ok(active(landed, "Prone"));
  assert.equal(active(landed, "Climbing"), undefined);
});
test("Breath capacity and Breath Control account for unknown attributes and survive encounter transitions", () => {
  const s = rangerSample();
  assert.equal(airCapacity({ ...s, missingAttributes: ["Con"] }), undefined);
  assert.deepEqual(airCheck(s), { dc: 20, formula: "1d10" });
  assert.equal(airCapacity(s), 5 + s.progress!.attributes.Con);
  assert.equal(
    airCapacity({ ...sample, progress: undefined, candidate: undefined }),
    undefined,
  );
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Breath Control" });
  assert.equal(airCapacity(s), 25 * (5 + s.progress!.attributes.Con));
  let a = apply(
    s,
    { kind: "breath", event: "Hold" },
    { kind: "mode", mode: "Encounter" },
  );
  assert.equal(a.air?.rounds, airCapacity(s));
  a = apply(
    a,
    { kind: "activity", cost: 1, label: "Strike", attacks: 1 },
    { kind: "nextTurn" },
  );
  assert.equal(a.air?.rounds, airCapacity(s)! - 2);
  a = apply(
    a,
    { kind: "damage", amount: 1, impact: "critical" },
    { kind: "nextTurn" },
  );
  assert.equal(a.air?.rounds, airCapacity(s)! - 4);
  assert.equal(apply(a, { kind: "breath", event: "Restore" }).air, undefined);
});
test("Suffocation prevents waking, escalates saves, and ends on air restoration if living above 0 HP", () => {
  let s = apply(
    rangerSample(),
    { kind: "breath", event: "Hold", rounds: 1 },
    { kind: "breath", event: "Speak" },
  );
  assert.ok(active(s, "Unconscious"));
  assert.ok(active(s, "Prone"));
  assert.deepEqual(airCheck(s), { dc: 20, formula: "1d10" });
  assert.throws(
    () =>
      apply(s, {
        kind: "condition",
        label: "Unconscious",
        seconds: 0,
        value: 0,
      }),
    /air/,
  );
  s = apply(s, { kind: "breath", event: "Save", grade: "Success" });
  assert.deepEqual(airCheck(s), { dc: 25, formula: "2d10" });
  assert.match(
    act(s, [
      { kind: "breath", event: "Save", grade: "Critical failure" },
    ]).warnings.join(" "),
    /death/i,
  );
  const out = apply(s, { kind: "breath", event: "Restore" });
  assert.ok(!active(out, "Unconscious"));
  assert.ok(active(out, "Prone"));
  const atZero = apply(s, { kind: "damage", amount: s.hp });
  assert.ok(
    active(apply(atZero, { kind: "breath", event: "Restore" }), "Unconscious"),
  );
  assert.ok(active(apply(atZero, { kind: "heal", amount: 5 }), "Unconscious"));
});

import { aquaticCombat, directionCheck } from "../packages/domain/travel.ts";
import { mitigation } from "../packages/domain/damage.ts";
test("Aquatic combat grants acid/fire resistance with a separate off-guard source. Trained swimmers avoid the AC penalty.", () => {
  const s = rangerSample();
  const a = apply(s, aquaticCombat(s, false));
  assert.equal(mitigation(a, "fire", "").resistance, 5);
  assert.equal(mitigation(a, "acid", "").resistance, 5);
  assert.equal(stats(a, "AC").total, stats(s, "AC").total! - 2);
  assert.equal(
    stats(apply(s, aquaticCombat(s, true)), "AC").total,
    stats(s, "AC").total,
  );
  assert.equal(
    directionCheck(s, false).total,
    directionCheck(s, true).total! - 2,
  );
});
test("Defend raises an equipped shield up to the start of the first turn even on repeated legs", () => {
  const s = rangerSample();
  s.items.push({
    label: "Steel shield",
    category: "Shields",
    quantity: 1,
    equipped: true,
  });
  const a = apply(s, trip(3, "Defend"), ...travelEffects(s, "Defend"));
  assert.ok(active(a, "Raised shield"));
  const b = apply(a, trip(1, "Defend"), ...travelEffects(a, "Defend"));
  assert.ok(active(b, "Raised shield"));
  assert.ok(
    !active(apply(b, { kind: "mode", mode: "Encounter" }), "Raised shield"),
  );
});
test("A silent cast costs two rounds at turn end. Running out of air requires one save per turn until breathing resumes", () => {
  const s = rangerSample();
  const spell = s.spells.findIndex((x) => x.label === "Gravity Weapon");
  const a = apply(
    s,
    { kind: "mode", mode: "Encounter" },
    { kind: "breath", event: "Hold", rounds: 2 },
    { kind: "cast", index: spell },
    { kind: "nextTurn" },
  );
  assert.equal(a.air?.rounds, 0);
  assert.throws(() => apply(a, { kind: "nextTurn" }), /Fortitude/);
  const b = apply(
    a,
    { kind: "breath", event: "Save", grade: "Failure" },
    { kind: "damage", amount: 4 },
  );
  assert.throws(
    () => apply(b, { kind: "breath", event: "Save", grade: "Failure" }),
    /once/,
  );
  const c = apply(
    b,
    { kind: "nextTurn" },
    { kind: "breath", event: "Restore" },
  );
  assert.ok(!active(c, "Unconscious"));
  assert.equal(c.hp, s.hp - 4);
});
test("Breath and travel reject invalid changes, and restoring air preserves prior unconsciousness", () => {
  const s = rangerSample();
  assert.throws(
    () => apply(s, { kind: "breath", event: "Restore" }),
    /holding/,
  );
  assert.throws(() => apply(s, trip(1, "Unknown")), /Choose/);
  const a = apply(s, { kind: "breath", event: "Hold", rounds: 3 });
  assert.throws(() => apply(a, { kind: "breath", event: "Hold" }), /air/);
  assert.throws(() => apply(a, trip(2)), /breath/);
  assert.throws(
    () => apply(a, { kind: "breath", event: "Save", grade: "Success" }),
    /suffocating/,
  );
  const b = apply(
    a,
    { kind: "condition", label: "Prone", value: 1, seconds: 0 },
    { kind: "condition", label: "Unconscious", value: 1, seconds: 30 },
    { kind: "breath", event: "Lose", rounds: 4 },
  );
  assert.throws(
    () => apply(b, { kind: "breath", event: "Round" }),
    /suffocating/,
  );
  assert.ok(
    active(apply(b, { kind: "breath", event: "Restore" }), "Unconscious"),
  );
});
test("Remaining movement distances, stationary exposure, rain and magic item stacking", () => {
  const s = rangerSample();
  for (const [name, expected] of [
    ["Step", 5],
    ["Crawl", 5],
    ["Stride", 30],
    ["Fly", 40],
    ["Burrow", 40],
  ] as const)
    assert.equal(movement(name, 30, "Success", 40), expected);
  assert.equal(
    movementCheck(s, "Swim", 0).total,
    skillCheck(s, "Athletics")!.total,
  );
  assert.equal(movementEffects(s, "Swim", "Success", 0, false).length, 0);
  assert.equal(movementEffects(s, "Climb", "Failure", 0, true).length, 0);
  assert.equal(journeyInfo(s, trip(600, "Stationary exposure", -1)).minutes, 0);
  assert.equal(travelPace(35, "Sense Direction", 1).feet, 0);
  assert.equal(travelPace(30, "Track", 0, Infinity, true).day, 24);
});

import { exposureAmounts } from "../packages/domain/travel.ts";
test("Each weather hit uses defenses still active at that interval, including time carried forward", () => {
  const s = apply(rangerSample(), {
    kind: "condition",
    label: "Resist Energy · cold",
    value: 2,
    seconds: 500,
  });
  assert.deepEqual(exposureAmounts(s, exposure(-3), 5, [8, 8]), [3, 8]);
  assert.deepEqual(exposureAmounts(s, exposure(-3), 0, [8, 8]), [8, 8]);
});

import { specialSpeed } from "../packages/domain/travel.ts";
test("Special speeds use known feat grants, ancestry variants, and alternate speeds independently", () => {
  const s = rangerSample();
  const feat = (label: string) =>
    s.progress!.feats.push({ ...s.progress!.feats[0], label });
  assert.equal(specialSpeed(s, "Swim"), undefined);
  feat("Swift Swimmer");
  assert.equal(specialSpeed(s, "Swim"), 15);
  s.progress!.origin!.heritage = "Wetlander Lizardfolk";
  assert.equal(specialSpeed(s, "Swim"), 25);
  feat("Warren Digger");
  assert.equal(specialSpeed(s, "Burrow"), 15);
  feat("Tree Climber");
  assert.equal(specialSpeed(s, "Climb"), 10);
  feat("Gecko’s Grip");
  s.progress!.origin!.heritage = "Cliffscale Lizardfolk";
  assert.equal(specialSpeed(s, "Climb"), 15);
  s.progress!.origin!.heritage = "Riverland Tripkee";
  feat("Prodigious Climber");
  assert.equal(specialSpeed(s, "Climb"), 10);
  s.progress!.origin!.heritage = "Stickytoe Tripkee";
  assert.equal(specialSpeed(s, "Climb"), 20);
  feat("Quick Climb");
  s.progress!.skills.Athletics = 4;
  assert.equal(specialSpeed(s, "Climb"), stats(s, "Speed").total);
  assert.equal(specialSpeed(s, "Fly"), undefined);
});
test("Severe weather counts exposure even during a stationary interval", () => {
  const s = act(rangerSample(), [trip(121, "Stationary exposure", -2)]);
  assert.ok(
    s.changes.some((c) => String(c.after).includes("2 × minor cold damage")),
  );
  assert.equal(s.state.journey?.partial, 1);
});

test("Ordinary travel has no arrival effect and Follow the Expert respects proficiency without level", () => {
  const s = rangerSample();
  assert.deepEqual(travelEffects(s, "Travel"), []);
  s.progress!.origin!.withoutLevel = true;
  const base = movementCheck(s, "Climb", 0);
  assert.equal(followExpert(s, "Athletics", 3).total, base.total! + 3);
  assert.equal(specialSpeed(sample, "Climb"), undefined);
  assert.equal(
    followExpert(
      { ...sample, progress: undefined, candidate: undefined },
      "Athletics",
      2,
    ).total,
    null,
  );
});

test("An older save falls back to its recorded heritage and leaves missing speeds unresolved", () => {
  const s = rangerSample();
  const p = s.progress!;
  p.origin = undefined;
  p.heritage = "Stickytoe Tripkee";
  p.feats.push(
    { label: "Prodigious Climber", kind: "Ancestry", level: 1 },
    { label: "Quick Swim", kind: "Skill", level: 7 },
  );
  assert.equal(specialSpeed(s, "Climb"), 20);
  s.build.Speed = null;
  p.skills.Athletics = 4;
  assert.equal(specialSpeed(s, "Swim"), undefined);
});
