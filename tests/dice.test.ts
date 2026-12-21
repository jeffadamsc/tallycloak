import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { rollDice, degree, die } from "../packages/domain/dice.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

test("Reject impossible, fractional and oversized dice before rolling", () => {
  for (const sides of [1, 2.5, 101])
    assert.throws(() => die(sides), /d2 through d100/);
});
test("Physical totals are valid events even when healing and the roll have the same value", () => {
  const previous = { ...sample, hp: 5 };
  const { state, changes } = act(previous, [
    { kind: "use", index: 1 },
    { kind: "dice", label: "Healing", formula: "12", faces: [] },
    { kind: "heal", amount: 12 },
  ]);
  assert.equal(state.hp, 17);
  assert.equal(state.items[1].quantity, 2);
  assert.equal(changes[1].after, "12");
});
test("Bounded dice terms replay exactly and reject missing, extra and invalid faces", () => {
  const result = rollDice("2d8 + d4 − 1", [4, 1, 3]);
  assert.equal(result.total, 7);
  const replay = act(sample, [
    {
      kind: "dice",
      label: "Damage",
      formula: result.formula,
      faces: result.faces,
      multiplier: 2,
    },
  ]);
  assert.match(replay.changes[0].before, /4, 1, 3/);
  assert.match(replay.changes[0].after, /14$/);
  assert.equal(degree(20, -1, 29), "Failure");
  for (const invalid of [
    "1d6d8",
    "1d8 +",
    "4d1",
    "100d6 + d6",
    "2d101",
    "2d4/2",
    "d6*3",
    "2 d 6 7",
    "1d6 + -3",
    "x123",
    "",
  ]) {
    assert.throws(() => rollDice(invalid), invalid);
  }
  for (const faces of [[], [1, 5], [7], [0], [1.5]])
    assert.throws(() => rollDice("d6", faces));
});
