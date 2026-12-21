import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recommend,
  assemble,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import { sheetProfile } from "../packages/domain/profile.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { versatile } from "../packages/content/heritages.ts";
const start = (heritage: string, ancestry = "Human") =>
  recommend({ name: "Lake", heritage, ancestry });
test("mixed heritage opens both families of ancestry feats and enforces level limits", () => {
  const d = start("Aiuvarin");
  d.choices.Ancestry = "Nimble Elf";
  let s = assemble(d, []);
  assert.equal(s.build.Speed, 30);
  assert.equal(sheetProfile(s).senses, "Low-light vision");
  for (let n = 2; n <= 5; n++) {
    const step = propose(s);
    if (n === 5) step.choices.Ancestry = "Cooperative Nature";
    s = nextLevel(s, step);
  }
  assert.ok(s.progress!.feats.some((x) => x.label === "Cooperative Nature"));
  assert.throws(
    () => assemble({ ...d, heritage: "Dromaar" }, []),
    /unavailable/,
  );
  const orc = start("Dromaar");
  orc.choices.Ancestry = "Orc Ferocity";
  assert.ok(assemble(orc, []));
});
test("versatile heritage effects preserve the ancestry HP, speed and better senses", () => {
  for (const h of versatile.keys()) {
    const s = assemble(start(h, "Dwarf"), []);
    assert.equal(sheetProfile(s).senses, "Darkvision");
    assert.equal(s.build.Speed, 20);
  }
  assert.equal(
    sheetProfile(assemble(start("Nephilim", "Elf"), [])).senses,
    "Darkvision",
  );
  const s = assemble(start("Hungerseed"), []);
  assert.match(strikes(s).find((x) => x.name === "Horns")!.damage, /1d6/);
  assert.equal(
    sheetProfile(assemble(start("Ifrit"), [])).resistances,
    "Fire 1",
  );
});

test("Ancestry HP replacements and Crafting requirements are checked on creation", () => {
  for (const [ancestry, heritage, hp] of [
    ["Orc", "Hold-Scarred Orc", 12],
    ["Goblin", "Unbreakable Goblin", 10],
  ] as const) {
    const d = start(heritage, ancestry);
    const s = assemble(d, []);
    assert.equal(
      s.build.maxHP,
      hp + s.progress!.hpPerLevel + s.progress!.attributes.Con,
    );
  }
  const d = start("Strongjaw Kobold", "Kobold");
  d.choices.Ancestry = "Snare Setter";
  assert.throws(() => assemble(d, []), /Crafting/);
});
