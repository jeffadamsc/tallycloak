import { test } from "node:test";
import assert from "node:assert/strict";
import {
  afflictionGuides,
  sourceFor,
} from "../packages/content/affliction-guides.ts";
import { act } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/turn.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
import {
  companions,
  petDefaults,
  sheet,
} from "../packages/domain/companions.ts";
import { damageParts, type Part } from "../packages/domain/damage.ts";
import { degree } from "../packages/domain/dice.ts";
import { resolveSave } from "../packages/domain/play.ts";
import { type State, type Op } from "../packages/domain/model.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

const apply = (s: State, ...ops: Op[]) => act(s, ops).state;

test("Command, horse support and a mount's movement leave two actions for the rider", () => {
  const s = assemble(
    recommend({ name: "Sky", role: "Druid", path: "Animal" }),
    [],
  );
  const horse = apply(s, {
    kind: "companion",
    index: 0,
    data: petDefaults("Horse"),
  });
  const pet = sheet(horse, companions(horse)[0]);
  assert.match(pet.speed!, /40 ft/);
  assert.match(pet.support!, /10 feet/);
  const before = apply(horse, { kind: "mode", mode: "Encounter" });
  const ridden = apply(
    before,
    { kind: "minion", actor: "companion", action: "Command" },
    { kind: "minion", actor: "companion", action: "Support" },
    { kind: "minion", actor: "companion", action: "Move" },
  );
  assert.equal(ridden.turn!.actions, 2);
  assert.equal(ridden.turn!.companion!.left, 0);
  assert.equal(ridden.turn!.companion!.support, true);
  assert.equal(ridden.build.Speed, before.build.Speed);
  assert.equal(apply(ridden, { kind: "nextTurn" }).turn!.companion, undefined);
});

test("A timed cooldown survives a clock-free preparation while daily uses and travel fatigue reset", () => {
  const s = rangerSample();
  s.pools.push({
    label: "Custom daily",
    current: 0,
    max: 2,
    recovery: "Daily",
  });
  s.effects.push(
    { label: "Used · Hourly", value: 1, until: s.time + 3600 },
    { label: "Used · Daily", value: 1, until: null },
  );
  const trip = {
    kind: "journey" as const,
    temperature: 0,
    activity: "Travel",
    minutes: 480,
  };
  const tired = apply(s, trip);
  assert.ok(active(tired, "Fatigued"));
  tired.effects.push({
    label: "Used · Hourly",
    value: 1,
    until: tired.time + 3600,
  });
  const restored = apply(tired, {
    kind: "longRest",
    advance: false,
    prepare: true,
  });
  assert.equal(restored.time, tired.time);
  assert.equal(restored.pools.at(-1)?.current, 2);
  assert.ok(active(restored, "Used · Hourly"));
  assert.ok(!active(restored, "Used · Daily"));
  assert.ok(!active(restored, "Fatigued"));
  assert.equal(apply(restored, { ...trip, minutes: 1 }).journey?.minutes, 1);
});

test("Cold iron and silver exercise separate material effects across one mixed critical hit", () => {
  const s = rangerSample();
  s.profile = {
    immunities: "critical hits, precision",
    weaknesses: "cold iron 5, slashing 4, fire 3",
    resistances: "physical 6 (except silver), slashing 3, all damage 7",
  };
  const parts: Part[] = [
    { type: "slashing", amount: 7 },
    { type: "slashing", amount: 3, kind: "precision" },
    { type: "slashing", amount: 5, kind: "critical" },
    { type: "piercing", amount: 8 },
    { type: "fire", amount: 4 },
    { type: "fire", amount: 6 },
  ];
  const choice = { physical: "piercing", all: "fire" };
  const iron = damageParts(s, parts, 2, "cold iron", choice);
  assert.deepEqual(
    iron.lines.map((x) => x.amount),
    [18, 2, 6],
  );
  assert.equal(iron.final, 26);
  const silver = damageParts(s, parts, 2, "silver", choice);
  assert.deepEqual(
    silver.lines.map((x) => x.amount),
    [13, 8, 6],
  );
  assert.equal(silver.final, 27);
});

test("A natural face is applied before competing degree changes and an upgrade never triggers another upgrade", () => {
  const rolled = degree(1, 23, 24);
  assert.equal(rolled, "Failure");
  assert.deepEqual(
    resolveSave("Reflex", true, rolled, "Greater Natural Reflexes", true),
    { outcome: "Success", factor: 0.5 },
  );
  assert.deepEqual(
    resolveSave(
      "Reflex",
      true,
      "Critical failure",
      "Greater Natural Reflexes",
      true,
    ),
    { outcome: "Failure", factor: 1 },
  );
});

test("Arsenic prevents removing Sickened from Phantom Pain until cured. Recovery keeps unrelated persistent damage", () => {
  const s = rangerSample();
  const affected = apply(
    s,
    {
      kind: "affliction",
      source: sourceFor(afflictionGuides.get(3322)!),
      grade: "Failure",
      exposure: true,
    },
    { kind: "advance", seconds: 600 },
    { kind: "symptoms", label: "Arsenic", hits: [2] },
    { kind: "persistent", label: "acid", formula: "1d4", origin: "Acid Grip" },
    {
      kind: "persistent",
      label: "mental",
      formula: "1d4",
      origin: "Phantom Pain",
    },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Phantom Pain",
      seconds: 60,
      value: 2,
    },
  );
  const retch = {
    kind: "condition" as const,
    label: "Sickened",
    origin: "Phantom Pain",
    seconds: 0,
    value: 0,
  };
  assert.throws(() => apply(affected, retch), /Arsenic/);
  const cured = apply(affected, { kind: "endAffliction", label: "Arsenic" });
  assert.equal(active(cured, "Sickened")?.origin, "Phantom Pain");
  const well = apply(cured, retch);
  assert.deepEqual(
    well.persistent?.map((x) => x.label),
    ["acid"],
  );
  assert.ok(!active(well, "Sickened"));
});
