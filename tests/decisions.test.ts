import { test } from "node:test";
import assert from "node:assert/strict";
import {
  verifySelections,
  missingRequirement,
} from "../packages/domain/decisions.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { backgroundInfo } from "../packages/content/creation.ts";
import { optionsFor } from "../packages/content/options.ts";
import { heritageNote } from "../packages/content/heritages.ts";

test("Secondary features cannot go missing or survive a change of class", () => {
  const choices = [
    { label: "Second · Order", value: "Animal", options: ["Animal", "Leaf"] },
  ];
  assert.throws(() => verifySelections(choices), /second class/);
  assert.throws(
    () => verifySelections([], { "Second · Order": "Animal" }),
    /class features/,
  );
  verifySelections(choices, { "Second · Order": "Animal" });
});
test("Feat prerequisites and background skills are checked against the actual choices", () => {
  const attrs = { ...rangerSample().progress!.attributes, Dex: 1 };
  assert.equal(
    missingRequirement("Feather Step", "Ranger", "Precision", [], attrs),
    "Dexterity +2",
  );
  assert.match(
    missingRequirement(
      "Canny Acumen (Reflex)",
      "Ranger",
      "Precision",
      ["Canny Acumen (Will)"],
      attrs,
    )!,
    /single/,
  );
  assert.throws(
    () => backgroundInfo({ background: "Scout", backgroundSkill: "Arcana" }),
    /granted/,
  );
});
test("Older feat and patron names resolve to the corresponding guide and unknown heritage remains explicit", () => {
  assert.ok(featFact("Legendary Negotiator"));
  assert.equal(
    featFact("Legendary Negotiator"),
    featFact("Legendary Negotiation"),
  );
  assert.deepEqual(
    optionsFor("Witch", "The Spinner of Threads"),
    optionsFor("Witch", "Spinner of Threads"),
  );
  assert.match(heritageNote("Unknown heritage"), /GM/);
});

test("Martial Disciple's background feat follows the selected training", () => {
  const background = "Martial Disciple";
  assert.equal(backgroundInfo({ background }).feat, "Cat Fall");
  assert.equal(
    backgroundInfo({ background, backgroundSkill: "Athletics" }).feat,
    "Quick Jump",
  );
});
