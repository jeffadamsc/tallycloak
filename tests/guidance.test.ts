import { test } from "node:test";
import assert from "node:assert/strict";
import { actionOutcome } from "../packages/content/guidance.ts";
import { spellList } from "../packages/content/spells.ts";
import { conditions } from "../packages/content/play.ts";
import { spellGuide, spellVariants } from "../packages/content/spell-guides.ts";
import { degrees, rollDice } from "../packages/domain/dice.ts";
import { act, effectInfo } from "../packages/domain/engine.ts";
import { actionList, spellFactor } from "../packages/domain/play.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("Every local spell variant and legal rank offers replayable dice and valid outcomes at every degree", () => {
  const seen = new Set<string>();
  for (const { label, rank } of spellList) {
    const key = label.toLowerCase();
    for (let r = Math.max(1, rank); r <= 10; r++) {
      for (const variant of [undefined, ...(spellVariants.get(key) ?? [])]) {
        const guide = spellGuide(label, r, 2, variant);
        assert.ok(guide, label);
        for (const cost of guide.variable ?? [guide.actions]) {
          const g = spellGuide(label, r, cost, variant)!;
          assert.ok(g.hint.trim(), label);
          for (const formula of [g.damage, g.healing]) {
            if (!formula) continue;
            const roll = rollDice(formula);
            assert.deepEqual(rollDice(formula, roll.faces), roll);
          }
          for (const degree of degrees) {
            const factor = spellFactor(g, degree);
            assert.ok([0, 0.5, 1, 2].includes(factor), label);
            for (const effect of g.effects?.(degree) ?? []) {
              const id = JSON.stringify(effect);
              if (seen.has(id)) continue;
              seen.add(id);
              const t = act(sample, [{ kind: "condition", ...effect }]).state;
              assert.equal(t.effects[0].value, effect.value);
              if (effect.seconds) {
                const after = act(t, [
                  { kind: "advance", seconds: effect.seconds },
                ]).state;
                if (effect.label === "Delayed confusion") {
                  assert.deepEqual(
                    after.effects.map((x) => x.label),
                    ["Confused"],
                  );
                  assert.equal(
                    act(after, [
                      { kind: "advance", seconds: 60 - effect.seconds },
                    ]).state.effects.length,
                    0,
                  );
                } else if (
                  label === "Sleep" &&
                  r >= 4 &&
                  effect.label === "Unconscious"
                ) {
                  assert.deepEqual(
                    after.effects.map(({ label, until }) => [label, until]),
                    [["Unconscious", null]],
                  );
                } else assert.equal(after.effects.length, 0, label);
              }
            }
          }
        }
      }
    }
  }
  assert.ok(seen.size > 10);
});
test("Every condition has in-play guidance. Named check outcomes distinguish success, failure and critical results", () => {
  for (const [label] of conditions) {
    assert.ok(effectInfo(label, 2, "Remaster").length > 0);
  }
  for (const action of actionList(sample)) {
    for (const grade of degrees) {
      const result = actionOutcome(action.name, grade);
      if (result !== undefined) assert.ok(result.trim().length > 0);
    }
  }
  for (const [name, expected] of Object.entries({
    "Force Open": /without damage/,
    Disarm: /falls/,
    "Treat Poison": /\+4/,
    "Treat Disease": /\+4/,
    "Arrest a Fall": /Prevent/,
    "Grab an Edge": /30 feet/,
    Aid: /\+4/,
    Demoralize: /frightened 2/,
    Trip: /1d6/,
    Grapple: /restrained/,
    Shove: /10 feet/,
    Reposition: /10 feet/,
    Feint: /through your next turn/,
    Escape: /Stride/,
    Retch: /by 2/,
  })) {
    assert.match(actionOutcome(name, "Critical success", 4)!, expected);
  }
  assert.match(actionOutcome("Disarm", "Critical failure")!, /off-guard/);
  assert.match(actionOutcome("Trip", "Critical failure")!, /You fall/);
  assert.match(actionOutcome("Reposition", "Critical failure")!, /move you/);
  assert.match(actionOutcome("Aid", "Success")!, /\+1/);
  assert.equal(actionOutcome("Feint", "Failure"), undefined);
});
