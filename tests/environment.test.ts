import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fall,
  impactDamage,
  environmentalDice,
} from "../packages/domain/environment.ts";
import { degrees } from "../packages/domain/dice.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

test("Falling respects the 5 foot boundary, cap, soft landing depth, diving and Cat Fall ranks", () => {
  assert.deepEqual(
    [5, 6, 9, 1510].map((n) => fall(sample, n).damage),
    [0, 3, 4, 750],
  );
  assert.equal(fall(sample, 40, 5).damage, 17);
  assert.equal(fall(sample, 40, 40).damage, 10);
  assert.equal(fall(sample, 40, 40, true).damage, 5);
  const s = rangerSample();
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Cat Fall" });
  assert.deepEqual(
    [0, 1, 2, 3, 4].map((n) => {
      s.progress!.skills.Acrobatics = n;
      return fall(s, 100).damage;
    }),
    [50, 45, 37, 25, 0],
  );
  assert.ok(fall(s, 100).legendary);
  assert.equal(
    fall({ ...s, build: { ...s.build, edition: "Legacy" } }, 100).damage,
    50,
  );
});
test("Falling objects use a special Reflex progression. GM Core damage bands leave the choice with the table", () => {
  assert.deepEqual(
    degrees.map((d) => impactDamage(23, d)),
    [23, 11, 5, 0],
  );
  assert.deepEqual(Object.values(environmentalDice), [
    [1, 2],
    [4, 6],
    [8, 12],
    [16, 24],
  ]);
});
