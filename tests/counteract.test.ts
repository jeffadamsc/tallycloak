import { test } from "node:test";
import assert from "node:assert/strict";
import {
  counteractGuide,
  counteractResult,
} from "../packages/domain/counteract.ts";
import { degrees } from "../packages/domain/dice.ts";
import { act } from "../packages/domain/engine.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("Counteract limits reflect the four degrees, relative rank and short suppression exceptions", () => {
  assert.deepEqual(
    degrees.map((g) => counteractResult(3, g)),
    [
      "Counteract failed",
      "Counteracts through rank 2",
      "Counteracts through rank 4",
      "Counteracts through rank 6",
    ],
  );
  for (const [i, g] of degrees.entries()) {
    for (let r = 0; r <= 10; r++) {
      const max = [-1, 2, 4, 6][i];
      assert.equal(
        counteractResult(3, g, r).startsWith("Counteracted"),
        r <= max,
      );
      assert.equal(
        counteractResult(3, g, r, true).startsWith("Suppressed"),
        i !== 0 && r > max && r <= max + 2,
      );
    }
  }
  assert.ok(counteractGuide("Dispel Magic", 2));
  assert.equal(counteractGuide("Cleanse Affliction", 2), undefined);
  assert.doesNotMatch(counteractGuide("Cleanse Affliction", 3)!, /curse/);
  assert.match(counteractGuide("Cleanse Affliction", 4)!, /curse/);
  for (const label of ["Sound Body", "Clear Mind"])
    assert.match(counteractGuide(label, 2)!, /condition/);
  assert.equal(counteractGuide("Slow", 3), undefined);
});
test("Casting checks share proficiency but counteracting ignores attack-only adjustments", () => {
  assert.equal(castingInfo(sample), undefined);
  const s = rangerSample();
  const base = castingInfo(s)!;
  const t = act(s, [
    {
      kind: "condition",
      label: "Blessing",
      value: 1,
      seconds: 0,
      adjustment: { targets: ["Spell attacks"], type: "status", amount: 2 },
    },
    { kind: "condition", label: "Frightened", value: 1, seconds: 0 },
  ]).state;
  const magic = castingInfo(t, t.spells[0])!;
  assert.equal(magic.counteract, base.counteract - 1);
  assert.equal(magic.attack, base.attack + 1);
  assert.equal(magic.dc, base.dc - 1);
  assert.match(magic.attackText, /Blessing/);
});
