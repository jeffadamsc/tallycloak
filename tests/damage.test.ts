import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import {
  splitFormula,
  damageParts,
  criticalHitImmune,
  mitigation,
} from "../packages/domain/damage.ts";
const physical = {
  ...sample,
  profile: {
    resistances: "physical 5 (except silver), slashing 3, slashing 1",
    weaknesses: "cold iron 4, slashing 2, fire 5, fire 3",
  },
};
test("Each applicable weakness triggers once, one resistance per type, silver exception", () => {
  assert.deepEqual(mitigation(physical, "Slashing", "cold iron"), {
    resistance: 5,
    weakness: 6,
    immune: undefined,
  });
  assert.equal(mitigation(physical, "slashing", "silver").resistance, 3);
  assert.equal(mitigation(physical, "bleed", "").resistance, 5);
  const rows = [
    { type: "slashing", amount: 7 },
    { type: "fire", amount: 2 },
    { type: "FIRE ", amount: 1 },
  ];
  const result = damageParts(physical, rows, 1, "cold iron");
  assert.equal(result.final, 16);
  assert.equal(result.lines.length, 2);
  assert.equal(result.lines[1].weakness, 5);
  assert.equal(damageParts(physical, rows, 0, "cold iron").final, 0);
});
test("Assign all-damage resistance to one type and account for specific defenses", () => {
  const s = { ...sample, profile: { resistances: "all damage 7, fire 4" } };
  const rows = [
    { type: "fire", amount: 8 },
    { type: "acid", amount: 8 },
  ];
  const result = damageParts(s, rows, 1);
  assert.equal(result.final, 5);
  assert.equal(result.choices[0].assigned, "acid");
  assert.equal(damageParts(s, rows, 1, "", { all: "fire" }).final, 9);
  assert.equal(damageParts(s, rows, 0.5, "", { all: "acid" }, 2).final, 0);
  assert.equal(damageParts(s, rows, 1, "", { all: "cold" }, 2).final, 3);
});
test("Shared resistance favors the largest reduction even when it comes first", () => {
  const s = { ...sample, profile: { resistances: "all damage 7" } };
  const hit = damageParts(
    s,
    [
      { type: "cold", amount: 8 },
      { type: "fire", amount: 1 },
    ],
    1,
  );
  assert.equal(hit.choices[0].assigned, "cold");
  assert.equal(hit.final, 2);
  const empty = damageParts(s, [], 1);
  assert.equal(empty.scaled, 0);
  assert.equal(empty.final, 0);
  assert.deepEqual(empty.choices, []);
});
test("Precision and splash share damage type, precision immunity removes only precision, critical-only dice never double", () => {
  const rows = [
    { type: "piercing", amount: 8 },
    { type: "piercing", amount: 3, kind: "precision" as const },
    { type: "piercing", amount: 2, kind: "splash" as const },
    { type: "piercing", amount: 5, kind: "critical" as const },
  ];
  assert.equal(damageParts(sample, rows, 2).final, 29);
  const s = {
    ...sample,
    profile: {
      immunities: "precision, critical hits",
      resistances: "piercing 2",
    },
  };
  assert.equal(damageParts(s, rows, 2).final, 13);
  assert.equal(damageParts(s, rows, 1).final, 8);
  assert.equal(damageParts(s, rows, 0).final, 0);
  assert.equal(damageParts(sample, rows, 0).final, 2);
  assert.equal(damageParts(s, rows, 1, "", {}, 0, { immune: true }).final, 0);
  assert.equal(
    damageParts(sample, rows, 1, "", {}, 0, { resistance: 4, weakness: 2 })
      .final,
    11,
  );
  assert.equal(
    damageParts({ ...sample, profile: { immunities: "physical" } }, rows, 2)
      .final,
    0,
  );
});
test("A mixed spell splits both dice groups and avoids double-counting the type as an effect trait", () => {
  const s = {
    ...sample,
    profile: { immunities: "electricity", weaknesses: "sonic 2" },
  };
  assert.deepEqual(splitFormula("electricity + sonic", "3d12+3d4"), [
    { type: "electricity", formula: "3d12" },
    { type: "sonic", formula: "3d4" },
  ]);
  assert.equal(splitFormula("fire", "3d6+1"), undefined);
  assert.equal(splitFormula("electricity + sonic", "3d12+3d4+4"), undefined);
  assert.equal(
    damageParts(
      s,
      [
        { type: "electricity", amount: 6 },
        { type: "sonic", amount: 3 },
      ],
      1,
      "electricity, sonic",
    ).final,
    5,
  );
});

test("Critical-hit immunity leaves failed save multipliers and extra dice intact", () => {
  const s = { ...sample, profile: { immunities: "critical hits" } };
  assert.equal(criticalHitImmune(s), true);
  assert.equal(criticalHitImmune(sample), false);
  const parts = [
    { type: "fire", amount: 8 },
    { type: "fire", amount: 3, kind: "critical" as const },
  ];
  assert.equal(
    damageParts(s, parts, 2, "", {}, 0, { attack: false }).final,
    16,
  );
  assert.equal(damageParts(s, parts, 2, "", {}, 0, { attack: true }).final, 11);
  assert.equal(
    damageParts(sample, parts, 2, "", {}, 0, { resolved: true }).final,
    11,
  );
  assert.equal(damageParts(s, parts, 1).final, 8);
});
