import { test } from "node:test";
import assert from "node:assert/strict";
import { extraFeats } from "../packages/content/creation.ts";
import { stock } from "../packages/content/gear.ts";

// These tables are indexed on import. Load them in this test file's own
// process with partial supplemental data, before loading the rules engine.
test("Starter archetype feats remain usable without a supplemental feat list", async () => {
  const feats = extraFeats.Fighter;
  const unknown = "Acid flask (experimental)";
  const flask = stock.find((x) => x.label === "Acid flask (lesser)")!;
  try {
    delete extraFeats.Fighter;
    stock.push({ ...flask, label: unknown });
    const { entries } = await import("../packages/domain/archetypes.ts");
    const { bombGuide } = await import("../packages/domain/bombs.ts");
    assert.ok(entries.some((e) => e.feat === "Sudden Charge"));
    assert.equal(bombGuide(unknown), undefined);
    assert.equal(bombGuide(flask.label)?.bonus, 0);
  } finally {
    extraFeats.Fighter = feats;
    stock.pop();
  }
});
