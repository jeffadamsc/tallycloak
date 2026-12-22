import assert from "node:assert/strict";
import { test } from "node:test";
import { ancestries, classes } from "../packages/content/creation.ts";
import {
  ancestryGuide,
  classGuide,
  heritageGuide,
} from "../packages/content/creation-guide.ts";
import { heritageNote, versatile } from "../packages/content/heritages.ts";

test("Every built-in ancestry, heritage and class has a player introduction", () => {
  const heritages = new Set(versatile.keys());
  for (const [name, ancestry] of Object.entries(ancestries)) {
    assert.ok(ancestryGuide.get(name)?.[1], name);
    for (const h of ancestry.heritages) heritages.add(h);
  }
  for (const h of heritages)
    assert.notEqual(
      heritageGuide.get(h) ?? heritageNote(h),
      "Review this heritage with the GM.",
      h,
    );
  for (const name of Object.keys(classes))
    assert.ok(classGuide.get(name), name);
});
