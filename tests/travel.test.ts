import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { journeyInfo, pathCost } from "../packages/domain/environment.ts";
import {
  exposureAmounts,
  specialSpeed,
  travelEffects,
} from "../packages/domain/travel.ts";
import { active } from "../packages/domain/turn.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { frame, type Op, type State } from "../packages/domain/model.ts";

const apply = (s: State, ...ops: Op[]) => act(s, ops).state;
const travel = (minutes: number, activity = "Travel") => ({
  kind: "journey" as const,
  temperature: -3,
  minutes,
  activity,
});
const timed = (label: string, seconds: number, value = 1) => ({
  kind: "condition" as const,
  label,
  seconds,
  value,
});

test("Protection postpones exposure damage until after it expires and each hit uses defenses active then", () => {
  const s = apply(
    rangerSample(),
    travel(6),
    timed("Witchwarg Elixir (Greater)", 330),
    timed("Resist Energy · cold", 910, 2),
  );
  const first = journeyInfo(s, travel(15));
  assert.equal(first.hits, 0);
  assert.equal(first.carried, 0);
  assert.equal(first.partial, 9.5);
  const next = apply(s, travel(15));
  assert.ok(frame.safeParse(next).success);
  const resumed = journeyInfo(next, travel(11));
  assert.equal(resumed.hits, 2);
  const whole = journeyInfo(s, travel(26));
  assert.equal(whole.hits, 2);
  assert.deepEqual(
    exposureAmounts(s, whole.risk, whole.carried, [8, 8]),
    [8, 8],
  );
  assert.deepEqual(
    exposureAmounts(next, resumed.risk, resumed.carried, [8, 8]),
    [8, 8],
  );
  assert.equal(whole.partial, resumed.partial);
  assert.equal(
    journeyInfo(apply(next, { kind: "advance", seconds: 6 }), travel(1)).hits,
    0,
  );
  const permanent = apply(
    rangerSample(),
    timed("Witchwarg Elixir (Greater)", 0),
  );
  assert.equal(journeyInfo(permanent, travel(60)).hits, 0);
});
test("Long trips renew Scouting on arrival when an earlier temporary effect expires en route", () => {
  const s = apply(rangerSample(), timed("Scouting", 120));
  assert.deepEqual(travelEffects(s, "Scout", 1), []);
  const next = apply(s, travel(4, "Scout"), ...travelEffects(s, "Scout", 4));
  assert.ok(active(next, "Scouting"));
});
test("Restoring air preserves the remaining duration of an unrelated unconscious effect", () => {
  const s = apply(
    rangerSample(),
    { kind: "breath", event: "Hold", rounds: 1 },
    timed("Unconscious", 30),
    { kind: "breath", event: "Speak" },
  );
  const earlier = apply(
    s,
    { kind: "advance", seconds: 12 },
    { kind: "breath", event: "Restore" },
  );
  assert.equal(active(earlier, "Unconscious")?.until, s.time + 30);
  const later = apply(s, { kind: "advance", seconds: 36 });
  assert.ok(active(later, "Unconscious"));
  assert.ok(
    !active(apply(later, { kind: "breath", event: "Restore" }), "Unconscious"),
  );
});
test("A single path counts both terrain grades separately from every second diagonal", () => {
  assert.equal(pathCost(5, 2, 1, 1, 1), 45);
  assert.equal(pathCost(5, 2, 1, 1, 1, true), 35);
  assert.equal(pathCost(5, 3, 1, 2, 3), 75);
});
test("Swim Speed includes heritage and Sea Touch Elixir without replacing a faster Speed", () => {
  const s = rangerSample();
  for (const h of [
    "Wetlander Lizardfolk",
    "Wavediver Tengu",
    "Tunnelflood Kobold",
    "Riverside Tripkee",
    "Undine",
  ]) {
    s.progress!.heritage = s.progress!.origin!.heritage = h;
    const natural = h === "Undine" ? 10 : 15;
    assert.equal(specialSpeed(s, "Swim"), natural);
    const dose = apply(s, timed("Sea Touch Elixir (Lesser)", 60));
    assert.equal(specialSpeed(dose, "Swim"), 20);
    assert.equal(
      specialSpeed(apply(dose, { kind: "advance", seconds: 60 }), "Swim"),
      natural,
    );
  }
  const a = apply(s, timed("Sea Touch Elixir (Lesser)", 60));
  a.progress!.heritage = a.progress!.origin!.heritage = "Sailfish Merfolk";
  a.progress!.origin!.ancestry = "Merfolk";
  assert.equal(specialSpeed(a, "Swim"), 30);
});
test("Persistent flight and climb feats grant their own Speeds. Rest cannot bypass the breath clock", () => {
  const s = rangerSample();
  s.progress!.feats.push(
    { label: "Climbing Claws", kind: "Ancestry", level: 1 },
    { label: "Soaring Form", kind: "Ancestry", level: 1 },
  );
  assert.equal(specialSpeed(s, "Climb"), 10);
  assert.equal(specialSpeed(s, "Fly"), 20);
  const breath = apply(s, { kind: "breath", event: "Hold", rounds: 4 });
  assert.throws(
    () => apply(breath, { kind: "shortRest", advance: true, healing: 0 }),
    /breath/,
  );
  assert.throws(
    () => apply(breath, { kind: "longRest", advance: true, prepare: true }),
    /breath/,
  );
});
