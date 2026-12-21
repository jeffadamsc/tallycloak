import test from "node:test";
import assert from "node:assert/strict";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { compareBuild } from "../packages/domain/compare.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
test("sheet comparison shows explicit attributes and estimates without filling missing values or changing the save", () => {
  const s = rangerSample();
  const copy = structuredClone(s);
  const report = readBuild(
    JSON.stringify({
      build: {
        name: s.build.name,
        level: 5,
        abilities: { str: 18, dex: 19 },
        proficiencies: { reflex: 4, athletics: 0 },
        money: { gp: 0 },
        armor: [["Chain mail", 1]],
      },
    }),
  );
  const rows = compareBuild(s, report);
  assert.equal(rows.find((x) => x.field === "Strength")?.incoming, "+4");
  assert.equal(
    rows.find((x) => x.field === "Dexterity")?.incoming,
    "+4 · partial",
  );
  assert.equal(rows.find((x) => x.field === "Reflex")?.estimated, true);
  assert.equal(
    rows.find((x) => x.field === "Athletics")?.incoming,
    "Untrained",
  );
  assert.equal(
    rows.find((x) => x.field === "Wisdom"),
    undefined,
  );
  assert.equal(
    rows.find((x) => x.field === "Maximum HP"),
    undefined,
  );
  assert.ok(rows.find((x) => x.field === "Wallet")?.changed);
  assert.equal(rows.find((x) => x.field === "Level")?.changed, false);
  assert.deepEqual(s, copy);
});
test("compare stacks by quantity and prepared copies by rank", () => {
  const src = readBuild(
    JSON.stringify({
      name: "Dara",
      level: 5,
      equipment: [
        ["Torch", 2],
        ["Torch", 1],
      ],
      spellCasters: [
        {
          name: "Druid",
          type: "prepared",
          perDay: [0, 3],
          prepared: [{ spellLevel: 1, list: ["Heal", "Heal"] }],
        },
      ],
    }),
  );
  const s = structuredClone(src.state);
  s.items = [{ ...s.items[0], quantity: 3 }];
  const same = compareBuild(s, src);
  assert.ok(same.every((x) => !x.changed));
  assert.equal(same.find((x) => x.field === "Rank 1 slots")?.incoming, "3");
  assert.equal(same.find((x) => x.field === "Gear · Torch")?.incoming, "3");
});

test("Import retains legal Lore and feat ranks, flags invalid advancement data and compares focus", async () => {
  const { checkImport } = await import("../packages/importers/pathbuilder.ts");
  const s = rangerSample();
  const input = {
    name: "Ivy",
    maxHP: 52,
    ancestry: "Human",
    class: "Ranger",
    level: 5,
    focusPoints: 3,
    lores: [
      ["River Lore", 4],
      ["Hunting", 2],
      ["Fishing", 10],
    ],
    feats: [
      ["Toughness", null, "General", 3],
      ["Late", null, "General", 6],
      [null],
      ["  "],
      ["Custom"],
    ],
  };
  const report = readBuild(JSON.stringify(input));
  const rows = compareBuild(s, report);
  assert.equal(rows.find((x) => x.field === "River Lore")?.incoming, "Expert");
  assert.equal(
    rows.find((x) => x.field === "Hunting Lore")?.incoming,
    "Trained",
  );
  assert.ok(
    !rows.find((x) => x.field === "Fishing Lore" || x.field === "Feat · Late"),
  );
  assert.equal(rows.find((x) => x.field === "Feat · Toughness")?.incoming, "3");
  assert.equal(rows.find((x) => x.field === "Focus capacity")?.incoming, "3");
  assert.equal(
    report.state.candidate?.feats.find((x) => x.label === "Custom")?.kind,
    "Imported",
  );
  assert.throws(() => checkImport(s, ""), /advancement/);
  assert.equal(checkImport(report.state, JSON.stringify(input)).sample, false);
  const invalid = readBuild(
    JSON.stringify({ ...input, heritage: "x".repeat(300) }),
  );
  assert.ok(invalid.warnings.some((w) => w.includes("advancement choices")));
});
