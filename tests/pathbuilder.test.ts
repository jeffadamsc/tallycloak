import { test } from "node:test";
import assert from "node:assert/strict";
import { readBuild } from "../packages/importers/pathbuilder.ts";

test("Imported boosts resolve partial attributes and keep gear, XP and Tough familiar details", () => {
  const build = {
    name: "Tess",
    level: 10,
    xp: 99999,
    abilities: {
      breakdown: {
        ancestryBoosts: ["str"],
        ancestryFree: ["dex", "Unknown"],
        ancestryFlaws: [],
        backgroundBoosts: ["str"],
        classBoosts: ["str"],
        mapLevelledBoosts: { 1: ["str"], 5: ["str"], 10: ["str"] },
      },
    },
    languages: [{ name: "Common" }, { name: "" }, { unsupported: true }],
    weapons: [{ name: "Dagger", damageType: "piercing" }],
    familiars: [{ name: "Breeze", abilities: ["Tough"] }],
  };
  const { state } = readBuild(JSON.stringify({ build }));
  assert.equal(state.xp, 99999);
  assert.equal(state.candidate!.attributes.Str, 5);
  assert.ok(!state.candidate!.partial.includes("Str"));
  assert.equal(state.familiar?.max, 70);
  assert.equal(state.items[0].notes, "piercing");
  assert.equal(state.profile?.languages, "Common");
  for (const xp of [-1, 100000, 1.5])
    assert.notEqual(readBuild(JSON.stringify({ ...build, xp })).state.xp, xp);
});
test("Incomplete exports and reserved object fields are rejected before creating a sheet", () => {
  assert.throws(
    () => readBuild(JSON.stringify({ success: false })),
    /unsuccessful/,
  );
  assert.throws(
    () =>
      readBuild(
        JSON.stringify({
          name: "Tess",
          equipment: [{ constructor: "unsupported" }],
        }),
      ),
    /Invalid field name/,
  );
});
