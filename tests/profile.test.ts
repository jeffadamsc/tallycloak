import { test } from "node:test";
import assert from "node:assert/strict";
import {
  profileDefaults,
  nextLanguage,
  sheetProfile,
  suggestedLanguages,
} from "../packages/domain/profile.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

test("Languages and deities survive custom ancestry and manual profile overrides", () => {
  const s = rangerSample();
  s.build.ancestry = "Custom ancestry";
  s.progress!.origin!.deity = "Desna";
  assert.deepEqual(
    suggestedLanguages(s.build.ancestry),
    suggestedLanguages("Human"),
  );
  assert.equal(profileDefaults(s).deity, "Desna");
  assert.match(profileDefaults(s).languages!, /^Common/);
  s.profile = { deity: "Sarenrae" };
  assert.equal(sheetProfile(s).deity, "Sarenrae");
  const manual = structuredClone(sample);
  delete manual.profile;
  delete manual.progress;
  assert.equal(
    nextLanguage(manual),
    suggestedLanguages(manual.build.ancestry)[0],
  );
});
