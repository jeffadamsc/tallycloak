import { test } from "node:test";
import assert from "node:assert/strict";
import { elixirProtection } from "../packages/domain/elixirs.ts";
import { incomingCheck } from "../packages/domain/play.ts";
import { act } from "../packages/domain/engine.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { stock, consumableGuide } from "../packages/content/gear.ts";
import { healingDice } from "../packages/content/guidance.ts";
import { thrownGuide } from "../packages/domain/bombs.ts";
import type { State } from "../packages/domain/model.ts";
function dose(s: State, label: string) {
  const source = elixirProtection(label)!;
  return act(s, [{ kind: "condition", ...source.effect }]).state;
}
test("Elixir save bonuses depend on actual traits, duration and the specific saving throw", () => {
  for (const [name, trait, seconds] of [
    ["Antidote (lesser)", "poison", 21600],
    ["Antiplague (lesser)", "disease", 86400],
  ] as const) {
    const s = dose(sample, name);
    assert.equal(incomingCheck(s, "Fortitude", trait, "").total, 13);
    assert.equal(
      incomingCheck(
        s,
        "Fortitude",
        trait === "poison" ? "disease" : "poison",
        "",
      ).total,
      11,
    );
    assert.equal(incomingCheck(s, "Will", trait, "").total, 9);
    const end = act(s, [{ kind: "advance", seconds }]).state;
    assert.equal(incomingCheck(end, "Fortitude", trait, "").total, 11);
  }
  for (const [i, grade] of [
    "minor",
    "lesser",
    "moderate",
    "greater",
    "major",
    "true",
  ].entries()) {
    const label = "Elixir of life (" + grade + ")";
    const s = dose(sample, label);
    const bonus = [1, 1, 2, 2, 3, 4][i];
    assert.equal(
      incomingCheck(s, "Reflex", "magic, poison", "").total,
      13 + bonus,
    );
    assert.equal(incomingCheck(s, "Will", "disease", "").total, 9 + bonus);
    assert.equal(incomingCheck(s, "Will", "fear", "").total, 9);
    assert.equal(
      incomingCheck(
        act(s, [{ kind: "advance", seconds: 600 }]).state,
        "Will",
        "disease",
        "",
      ).total,
      9,
    );
  }
});
test("A protective elixir only adds the excess over a worn resilient rune, and other item bonuses never stack", () => {
  const s = rangerSample();
  const armor = s.items.find((x) => x.category === "Armor")!;
  armor.runes = ["Armor potency +1", "Resilient"];
  armor.invested = true;
  s.build.Fortitude! += 1;
  const bonus = dose(dose(s, "Antidote (lesser)"), "Elixir of life (major)");
  assert.equal(
    incomingCheck(bonus, "Fortitude", "poison", "").total,
    s.build.Fortitude! + 2,
  );
  assert.equal(
    incomingCheck(bonus, "Fortitude", "fear", "").total,
    s.build.Fortitude,
  );
  assert.equal(
    incomingCheck(
      act(bonus, [{ kind: "advance", seconds: 600 }]).state,
      "Fortitude",
      "poison",
      "",
    ).total,
    s.build.Fortitude! + 1,
  );
});
test("All stock consumables have a roll, protection, thrown attack or sourced activation guide", () => {
  for (const x of stock.filter((x) => x.category === "Consumables")) {
    assert.ok(
      healingDice(x.label) ||
        elixirProtection(x.label) ||
        thrownGuide(x.label) ||
        consumableGuide(x.label)?.use,
      x.label,
    );
  }
  assert.equal(elixirProtection("Antidote"), undefined);
});
