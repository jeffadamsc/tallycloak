import assert from "node:assert/strict";
import { test } from "node:test";
import { spellGuide } from "../packages/content/spell-guides.ts";
import { checkLimits, spellLimits } from "../packages/content/spell-limits.ts";
import { casterGuide } from "../packages/domain/spell-effects.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

test("Electric Arc accepts one or two targets and Force Barrage allows a split", () => {
  const limits = spellLimits("electric arc", 2, 2);
  assert.deepEqual(checkLimits(limits, 30, 2), []);
  assert.deepEqual(checkLimits(limits, 30, 3), ["Too many targets"]);
  assert.match(spellGuide("Force Barrage", 1, 3)!.hint, /each target/);
});

test("Sorcerous Potency uses the cast rank and the best status bonus, only for slot casts", () => {
  const s = readBuild(sorcererExport).state;
  const spell = s.spells.find((x) => x.label === "Force Barrage")!;
  const cast = (rank: number) =>
    casterGuide(s, spell.label, rank, 2, undefined, spell)!;
  assert.equal(cast(1).damage, "2d4+2+1");
  assert.equal(cast(2).damage, "2d4+2+2");
  assert.equal(casterGuide(s, spell.label, 2)!.damage, "2d4+2");
  assert.equal(
    casterGuide(s, "Heal", 2, 2, undefined, { ...spell, label: "Heal" })!
      .healing,
    "2d8+16+2",
  );
  assert.equal(
    casterGuide(s, "Electric Arc", 2, 2, undefined, s.spells[0])!.damage,
    "3d4",
  );
  assert.equal(
    casterGuide(
      s,
      "Thunderstrike",
      1,
      2,
      undefined,
      s.spells.find((x) => x.label === "Thunderstrike"),
    )!.damage,
    "1d12+1d4",
  );
  s.effects.push({
    label: "Greater boon",
    value: 1,
    until: null,
    adjustment: { targets: ["damage"], type: "status", amount: 3 },
  });
  assert.equal(cast(2).damage, "2d4+2+3");
});

test("Utility variants distinguish an image, sound, trinket and suppressed item", () => {
  const hint = (spell: string, mode: string) =>
    spellGuide(spell, 2, 2, mode)!.hint;
  assert.match(hint("Figment", "Sound"), /wordless sound/);
  assert.doesNotMatch(hint("Figment", "Sound"), /5-foot cube/);
  assert.match(hint("Prestidigitation", "Make"), /trinket/);
  assert.doesNotMatch(hint("Prestidigitation", "Make"), /warm/);
  assert.match(hint("Dispel Magic", "Unattended item"), /10 minutes/);
  assert.doesNotMatch(hint("Dispel Magic", "Spell effect"), /10 minutes/);
});
