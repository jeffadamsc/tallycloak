import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ancestries,
  ancestryGates,
  generalFeats,
  skillFeats,
} from "../packages/content/creation.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { heritageBenefits } from "../packages/content/heritage-benefits.ts";

test("Every passive ancestry, skill and general feat in the local catalog has a specific reminder", () => {
  const all = new Set([
    ...Object.values(ancestries).flatMap((a) => a.feats),
    ...Object.values(ancestryGates).flatMap((rows) =>
      rows.map(([name]) => name),
    ),
    ...Object.keys(skillFeats),
    ...generalFeats,
  ]);
  const missing = [...all].filter(
    (name) => featFact(name)?.cost === null && !heritageBenefits[name],
  );
  assert.deepEqual(missing, []);
  for (const [name, note] of Object.entries(heritageBenefits)) {
    assert.ok(all.has(name), name);
    assert.ok(
      note.trim() === note && note.length > 20 && note.length <= 230,
      name,
    );
  }
});
test("Family notes keep the selected skill or defense and distinct levels and limits", () => {
  assert.match(heritageBenefits["Assurance (Thievery)"], /Thievery/);
  assert.match(heritageBenefits["Canny Acumen (Will)"], /Will/);
  assert.match(heritageBenefits["Breath Control"], /25/);
  assert.match(heritageBenefits["Combat Climber"], /off-guard/);
  assert.match(heritageBenefits["Experienced Tracker"], /−5/);
  assert.match(heritageBenefits["Nimble Elf"], /5/);
});
