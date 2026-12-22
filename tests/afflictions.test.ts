import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  frame,
  type AfflictionSource,
  type State,
} from "../packages/domain/model.ts";
import { degrees, type Degree } from "../packages/domain/dice.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
const poison: AfflictionSource = {
  label: "Test",
  type: "Poison",
  save: "Fortitude",
  dc: 19,
  maxStage: 4,
  virulent: false,
};
const save = (
  s: State,
  grade: Degree,
  source = poison,
  exposure = !s.afflictions?.length,
) => act(s, [{ kind: "affliction", source, grade, exposure }]).state;
const stage = (s: State) => s.afflictions?.[0].stage ?? 0;
test("Exposure, four degrees, maximum stage, repeated exposures, ending and invalid source changes", () => {
  assert.deepEqual(
    degrees.map((g) => stage(save(sample, g))),
    [2, 1, 0, 0],
  );
  const s = save(sample, "Critical failure");
  assert.deepEqual(
    degrees.map((g) => stage(save(s, g))),
    [4, 3, 1, 0],
  );
  assert.deepEqual(
    degrees.map((g) => stage(save(s, g, poison, true))),
    [4, 3, 2, 2],
  );
  assert.equal(stage(save(save(s, "Critical failure"), "Failure")), 4);
  const illness = { ...poison, type: "Disease" as const, dc: null };
  const sick = save(sample, "Failure", illness);
  assert.throws(() => save(sick, "Failure", illness, true), /Repeat/);
  assert.throws(() => save(sick, "Failure"), /existing/);
  assert.throws(() => save(sample, "Success", poison, false), /initial/);
  assert.throws(
    () => act(sample, [{ kind: "endAffliction", label: "Test" }]),
    /not active/,
  );
  const another = save(sick, "Failure", { ...poison, label: "Other" }, true);
  assert.equal(another.afflictions?.length, 2);
  assert.equal(
    act(another, [{ kind: "endAffliction", label: "Test" }]).state
      .afflictions?.[0].label,
    "Other",
  );
  assert.throws(
    () => frame.parse({ ...s, afflictions: [{ ...poison, stage: 5 }] }),
    /Stage/,
  );
  assert.throws(
    () =>
      frame.parse({
        ...s,
        afflictions: [...s.afflictions!, ...s.afflictions!],
      }),
    /Duplicate/,
  );
});
test("Virulent requires consecutive successes. A new poison exposure doesn't count as a recovery save", () => {
  const v = { ...poison, virulent: true };
  const s = save(sample, "Critical failure", v);
  const first = save(s, "Success", v);
  assert.equal(stage(first), 2);
  assert.ok(first.afflictions![0].success);
  assert.equal(stage(save(first, "Success", v)), 1);
  assert.equal(stage(save(s, "Critical success", v)), 1);
  assert.equal(stage(save(save(first, "Failure", v), "Success", v)), 3);
  assert.equal(stage(save(first, "Success", v, true)), 2);
  assert.equal(stage(save(save(first, "Success", v, true), "Success", v)), 1);
});
test("Fast Recovery improves ongoing disease and poison Fortitude saves only", () => {
  const s = rangerSample();
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Fast Recovery" });
  for (const t of ["Poison", "Disease", "Curse"] as const)
    for (const ability of ["Fortitude", "Will", "Reflex"] as const)
      for (const virulent of [false, true]) {
        const source = { ...poison, type: t, save: ability, virulent };
        const old = save(
          save(s, "Critical failure", source),
          "Critical failure",
          source,
        );
        const fast = ability === "Fortitude" && t !== "Curse";
        assert.equal(
          stage(save(old, "Success", source)),
          3 + Number(virulent) - Number(fast),
        );
        assert.equal(
          stage(save(old, "Critical success", source)),
          2 + Number(virulent) - Number(fast),
        );
      }
});
test("Strong-Blooded Dwarf improves ongoing poison recovery only", () => {
  const s = rangerSample();
  s.progress!.heritage = "Strong-Blooded Dwarf";
  const t = save(s, "Critical failure");
  assert.equal(stage(save(t, "Success")), 0);
  const disease = { ...poison, type: "Disease" as const };
  assert.equal(
    stage(save(save(s, "Critical failure", disease), "Success", disease)),
    1,
  );
});

test("E07 · custom one-round saves interrupt the turn once and keep their interval across stages", () => {
  const source = { ...poison, interval: 6 };
  const fighting = act(rangerSample(), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  const sick = save(fighting, "Failure", source);
  assert.equal(sick.afflictions![0].due, sick.time + 6);
  assert.throws(() => act(sick, [{ kind: "nextTurn" }]), /Test/);
  const worse = save(sick, "Failure", source);
  assert.equal(stage(worse), 2);
  assert.equal(worse.afflictions![0].due, sick.time + 12);
  assert.throws(() => save(worse, "Failure", source), /due/);
  const later = act(worse, [{ kind: "nextTurn" }]).state;
  assert.equal(later.time, sick.time + 6);
  assert.equal(stage(save(later, "Critical success", source)), 0);
  const delayed = save(sample, "Failure", { ...poison, interval: 60 });
  assert.throws(() => act(delayed, [{ kind: "advance", seconds: 61 }]), /Test/);
  assert.equal(
    act(delayed, [{ kind: "advance", seconds: 60 }]).state.time,
    delayed.time + 60,
  );
});
