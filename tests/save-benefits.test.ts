import test from "node:test";
import assert from "node:assert/strict";
import { classes } from "../packages/content/creation.ts";
import { saves, type Save } from "../packages/content/spell-guides.ts";
import { degrees, degree } from "../packages/domain/dice.ts";
import type { State } from "../packages/domain/model.ts";
import * as play from "../packages/domain/play.ts";
import {
  assemble,
  nextLevel,
  propose,
  recommend,
  secondClass,
} from "../packages/domain/planner.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

const { checkInfo, incomingCheck, resolveSave, saveBenefit } = play;

// Independent level cutoffs from the class pages linked in docs/save-benefits.md.
// Zero means there's no automatic benefit. Choices and traits get their own tests.
type Track = number | [start: number, improved: number];
const levels: Record<string, [fortitude: Track, reflex: Track, will: Track]> = {
  Alchemist: [11, 15, 0],
  Animist: [0, 0, 13],
  Barbarian: [[7, 13], 0, 15],
  Bard: [0, 0, [9, 17]],
  Champion: [9, 0, 11],
  Cleric: [0, 0, 9],
  Commander: [0, 15, 11],
  Druid: [0, 0, 11],
  Exemplar: [15, 0, [7, 13]],
  Fighter: [9, 15, 0],
  Guardian: [9, 0, 17],
  Gunslinger: [17, 11, 0],
  Inventor: [17, 0, 11],
  Investigator: [0, 15, [11, 17]],
  Kineticist: [[7, 15], 11, 0],
  Magus: [15, 0, 9],
  Monk: [0, 0, 0],
  Necromancer: [[11, 17], 0, 0],
  Oracle: [0, 0, [7, 17]],
  Psychic: [0, 0, [11, 17]],
  Ranger: [11, [7, 15], 0],
  Rogue: [9, [7, 13], 17],
  Runesmith: [11, 0, 0],
  Sorcerer: [0, 0, 17],
  Summoner: [11, 0, 15],
  Swashbuckler: [0, [7, 13], 17],
  Thaumaturge: [15, 0, [7, 13]],
  Witch: [0, 0, 17],
  Wizard: [0, 0, 17],
};

const standard = [
  { outcome: "Critical failure", factor: 2 },
  { outcome: "Failure", factor: 1 },
  { outcome: "Success", factor: 0.5 },
  { outcome: "Critical success", factor: 0 },
];
const upgraded = [standard[0], standard[1], standard[3], standard[3]];
const greater = [
  standard[1],
  { outcome: "Failure", factor: 0.5 },
  standard[3],
  standard[3],
];

function tier(role: string, index: number, level: number) {
  const track = levels[role][index];
  const [first, improved] = Array.isArray(track) ? track : [track, 0];
  if (improved && level >= improved) return 2;
  return first && level >= first ? 1 : 0;
}

function outcomes(s: State, save: Save, traits = "") {
  const name = saveBenefit(s, save, traits);
  return degrees.map((grade) => resolveSave(save, true, grade, name));
}

test("Every class and ordered dual-class pair uses its best automatic save benefit at levels 1–20", () => {
  const names = Object.keys(classes).sort();
  assert.deepEqual(names, Object.keys(levels).sort());
  const s = rangerSample();
  s.progress!.path = "";
  for (const role of names) {
    s.build.role = role;
    for (const other of [undefined, ...names]) {
      if (other === role) continue;
      s.progress!.origin!.dual = other ? secondClass(other) : undefined;
      for (let n = 1; n <= 20; n++) {
        s.build.level = n;
        for (const [i, save] of saves.entries()) {
          const best = Math.max(
            tier(role, i, n),
            other ? tier(other, i, n) : 0,
          );
          assert.deepEqual(
            outcomes(s, save),
            [standard, upgraded, greater][best],
            [role, other, n, save].join(" "),
          );
        }
      }
    }
  }
});

test("Monk paths upgrade only selected saves, including secondary Monk and either third path", () => {
  for (const first of saves)
    for (const second of saves) {
      if (first === second) continue;
      for (const third of [first, second]) {
        let s = assemble(
          recommend({ name: "Ash", role: "Wizard", dual: secondClass("Monk") }),
          [],
        );
        for (let n = 2; n <= 15; n++) {
          const next = propose(s);
          if (n === 7) next.perfection = first;
          if (n === 11) next.perfection = second;
          if (n === 15) next.perfection = third;
          s = nextLevel(s, next);
          for (const save of saves) {
            const expected =
              n >= 15 && save === third
                ? greater
                : (n >= 7 && save === first) || (n >= 11 && save === second)
                  ? upgraded
                  : standard;
            assert.deepEqual(outcomes(s, save), expected);
          }
        }
      }
    }
});

test("Warpriest uses the Cleric's own doctrine and Canny Acumen alone never upgrades a success", () => {
  const s = rangerSample();
  s.build.level = 17;
  s.build.role = "Cleric";
  s.progress!.path = "Cloistered Cleric";
  s.progress!.feats.push({
    label: "Canny Acumen (Fortitude)",
    kind: "General",
    level: 3,
  });
  assert.deepEqual(outcomes(s, "Fortitude"), standard);
  s.progress!.path = "Warpriest";
  assert.deepEqual(outcomes(s, "Fortitude"), upgraded);
  s.build.role = "Wizard";
  s.progress!.origin!.dual = secondClass("Cleric");
  s.progress!.origin!.dual!.path = "Cloistered Cleric";
  assert.deepEqual(outcomes(s, "Fortitude"), standard);
  s.progress!.origin!.dual!.path = "Warpriest";
  s.build.level = 14;
  assert.deepEqual(outcomes(s, "Fortitude"), standard);
  s.build.level = 15;
  assert.deepEqual(outcomes(s, "Fortitude"), upgraded);
});

test("Fear implies emotion and mental. Bravery is Will-only and coexists with stronger features", () => {
  const s = rangerSample();
  s.build.role = "Fighter";
  s.build.level = 2;
  assert.equal(saveBenefit(s, "Will", "fear"), undefined);
  s.build.level = 3;
  assert.equal(saveBenefit(s, "Will", "fear"), "Bravery");
  assert.equal(saveBenefit(s, "Will", "emotion"), undefined);
  assert.equal(saveBenefit(s, "Fortitude", "fear"), undefined);
  s.progress!.feats.push({ label: "Forlorn", kind: "Ancestry", level: 1 });
  assert.equal(saveBenefit(s, "Will", "fear"), "Bravery");
  assert.equal(saveBenefit(s, "Fortitude", "fear"), "Forlorn");
  s.progress!.origin!.dual = secondClass("Psychic");
  s.build.level = 17;
  assert.deepEqual(outcomes(s, "Will", "fear"), greater);
  assert.equal(play.hasBravery(s), true);
  const name = saveBenefit(s, "Will", "fear")!;
  assert.equal(name, "Fortress of Will");
  assert.ok(play.greaterSaveBenefit(name));
  assert.match(play.saveBenefitHint(name), /half|halve/);
});

test("Necromancer Mental Wards requires both a qualifying source and effect", () => {
  const s = rangerSample();
  s.progress!.origin!.dual = secondClass("Necromancer");
  for (const tags of [
    "mental",
    "undead",
    "void, possession",
    "haunt, fire",
    "non-mental, haunted",
  ]) {
    assert.equal(saveBenefit(s, "Will", tags), undefined);
  }
  for (const tags of ["undead, mental", "fear; HAUNT", "Haunt, possession"]) {
    assert.equal(saveBenefit(s, "Will", tags), "Mental Wards");
    assert.equal(saveBenefit(s, "Reflex", tags), undefined);
  }
  s.build.level = 2;
  assert.equal(saveBenefit(s, "Will", "undead, mental"), undefined);
});

function withFeatures(heritage: string, ...labels: string[]) {
  const s = rangerSample();
  s.progress!.heritage = heritage;
  s.progress!.feats = labels.map((label) => ({
    label,
    kind: "Ancestry",
    level: 1,
  }));
  return s;
}

test("Conditional upgrades and typed adjustments require matching context", () => {
  for (const [heritage, feat, save, tags, bonus, promotes] of [
    ["Death Warden Dwarf", "", "Fortitude", "Undead", 0, true],
    ["Dragonblood", "", "Reflex", "fear", 0, true],
    ["Jinxed Tengu", "", "Will", "misfortune", 0, true],
    ["Jinxed Tengu", "", "Fortitude", "Curse", 0, true],
    ["Gutsy Halfling", "", "Fortitude", "fear", 0, true],
    ["Grave Orc", "", "Reflex", "death", 1, false],
    ["Grave Orc", "", "Will", "void", 1, false],
    ["Thickskin Tripkee", "", "Will", "Disease", 1, false],
    ["Rock Dwarf", "", "Reflex", "forced movement", 2, false],
    ["Rock Dwarf", "", "Fortitude", "prone", 2, false],
    ["Irongut Goblin", "", "Fortitude", "poison, ingested", 2, true],
    ["Irongut Goblin", "", "Will", "sickened, ingested", 2, false],
    ["Irongut Goblin", "", "Fortitude", "poison", 0, false],
    ["", "Trap Finder", "Reflex", "trap", 1, false],
    ["", "Illusion Sense", "Will", "illusion", 1, false],
    ["", "Illusion Sense", "Reflex", "illusion", 0, false],
    ["", "Poison Resistance", "Fortitude", "Poison", 1, false],
    ["", "Stone Face", "Will", "fear", 1, false],
    ["", "Undaunted", "Reflex", "fear", 1, true],
    ["", "Breath Control", "Fortitude", "inhaled", 1, true],
    ["", "Forlorn", "Will", "FEAR", 1, true],
    ["", "Ancestral Suspicion", "Will", "controlled", 2, true],
    ["", "Haughty Obstinacy", "Will", "controlled, mental", 0, true],
    ["", "Haughty Obstinacy", "Will", "mental", 0, false],
    ["", "Unfettered Halfling", "Reflex", "immobilized", 0, true],
    ["", "Irrepressible", "Will", "emotion", 0, true],
    ["", "Lab Rat", "Fortitude", "disease", 1, true],
    ["", "Affliction Resistance", "Will", "poison", 1, true],
    ["Sewer Rat", "", "Fortitude", "poison", 1, true],
  ] as const) {
    const s = withFeatures(heritage, ...(feat ? [feat] : []));
    const label = [heritage, feat, save, tags].join(" ");
    const base = checkInfo(s, save).total!;
    assert.equal(incomingCheck(s, save, tags, "").total, base + bonus, label);
    assert.deepEqual(
      outcomes(s, save, tags),
      promotes ? upgraded : standard,
      label,
    );
    assert.equal(incomingCheck(s, save, "fire", "").total, base, label);
    assert.equal(saveBenefit(s, save, "fire"), undefined, label);
  }
});

test("Overlapping affliction or emotion defenses can protect against a critical failure without reducing damage", () => {
  const protectedOutcomes = [
    standard[1],
    standard[1],
    standard[3],
    standard[3],
  ];
  for (const s of [
    withFeatures("Sewer Rat"),
    withFeatures("", "Affliction Resistance"),
  ]) {
    s.build.role = "Rogue";
    s.build.level = 9;
    assert.deepEqual(outcomes(s, "Fortitude", "Poison"), protectedOutcomes);
    assert.deepEqual(outcomes(s, "Fortitude", "Disease"), protectedOutcomes);
    assert.deepEqual(outcomes(s, "Fortitude", "fire"), upgraded);
    assert.deepEqual(outcomes(s, "Will", "Disease"), upgraded);
    const label = saveBenefit(s, "Fortitude", "Poison")!;
    assert.match(play.saveBenefitHint(label), /critical failure/i);
    assert.equal(play.greaterSaveBenefit(label), false);
    s.build.role = "Barbarian";
    s.build.level = 13;
    assert.deepEqual(outcomes(s, "Fortitude", "Poison"), greater);
  }
  assert.deepEqual(
    outcomes(
      withFeatures("Gutsy Halfling", "Irrepressible"),
      "Will",
      "emotion",
    ),
    protectedOutcomes,
  );
  assert.deepEqual(
    outcomes(withFeatures("Sewer Rat", "Lab Rat"), "Fortitude", "poison"),
    protectedOutcomes,
  );
});

test("Sleep and fear exceptions apply across the four rolled degrees", () => {
  const sleep = withFeatures("", "Unwavering Mien");
  assert.deepEqual(outcomes(sleep, "Will", "sleep"), [
    standard[1],
    standard[2],
    standard[3],
    standard[3],
  ]);
  assert.deepEqual(outcomes(sleep, "Will", "unconscious"), standard);
  const fear = withFeatures("", "Dragon’s Presence");
  assert.deepEqual(outcomes(fear, "Will", "fear"), [
    standard[0],
    standard[0],
    standard[3],
    standard[3],
  ]);
  assert.deepEqual(outcomes(fear, "Will", "emotion"), standard);
  assert.match(play.saveBenefitHint("Dragon’s Presence"), /critical failure/i);
  assert.match(play.saveBenefitHint("Unwavering Mien"), /one degree/);
  assert.match(play.saveBenefitHint("Bravery"), /critical success/);
});

test("Typed bonuses stack by type with active effects and eligible reactions, and report suppressed sources", () => {
  const s = withFeatures(
    "Thickskin Tripkee",
    "Poison Resistance",
    "Bloodline Resistance",
    "Lucky Keepsake",
    "Breath Control",
    "Death’s Drums",
    "Reflexive Shield",
  );
  const base = checkInfo(s, "Fortitude").total!;
  assert.equal(
    incomingCheck(s, "Fortitude", "poison, inhaled, arcane", "").total,
    base + 2,
  );
  assert.equal(incomingCheck(s, "Fortitude", "fire", "", true).total, base + 2);
  assert.equal(incomingCheck(s, "Fortitude", "fire", "").total, base);
  s.effects.push(
    { label: "Soothed", value: 1, until: null },
    { label: "Wounded", value: 1, until: null },
  );
  const check = incomingCheck(s, "Fortitude", "emotion, poison, magical", "");
  assert.equal(check.total, base + 4);
  assert.match(check.explanation, /Death’s Drums \+2 circumstance/);
  assert.match(check.explanation, /Soothe \+2 status/);
  assert.match(check.explanation, /Poison Resistance.*doesn’t stack/);
  s.effects = [
    {
      label: "Raised shield",
      value: 1,
      until: null,
      adjustment: { targets: ["AC"], amount: 2, type: "circumstance" },
    },
  ];
  assert.equal(
    incomingCheck(s, "Reflex", "fire", "").total,
    checkInfo(s, "Reflex").total! + 2,
  );
  assert.equal(incomingCheck(s, "Fortitude", "fire", "").total, base);
  s.effects = [];
  s.progress!.feats = [];
  s.progress!.heritage = "Ancient-Blooded Dwarf";
  assert.equal(
    incomingCheck(s, "Fortitude", "poison", "Call on Ancient Blood").total,
    base,
  );
  assert.equal(
    incomingCheck(s, "Fortitude", "poison", "Call on Ancient Blood", true)
      .total,
    base + 1,
  );
});

test("Greater benefits respect rolled degrees after natural faces, spell-specific damage and GM results", () => {
  const benefit = "Assured Evasion";
  assert.deepEqual(
    resolveSave("Reflex", true, degree(1, 20, 30), benefit),
    standard[1],
  );
  assert.deepEqual(
    resolveSave("Reflex", true, degree(20, 2, 26), benefit),
    standard[3],
  );
  assert.deepEqual(resolveSave("Reflex", true, undefined, benefit), {
    outcome: undefined,
    factor: 1,
  });
  assert.deepEqual(
    resolveSave("Reflex", true, "Failure", benefit, true),
    standard[2],
  );
  assert.deepEqual(
    resolveSave("Reflex", true, "Critical failure", benefit, true),
    standard[1],
  );
  assert.deepEqual(
    resolveSave("Reflex", false, "Failure", benefit),
    greater[1],
  );
  assert.deepEqual(
    resolveSave("Reflex", false, "Failure", benefit, false, {
      actions: 2,
      defense: "Reflex",
      scaling: [1, 0, 0, 0],
      traits: "",
      hint: "",
    }),
    { outcome: "Failure", factor: 0 },
  );
});

test("Attack rolls, non-saves, future choices, and unsupported editions grant no automatic save benefits", () => {
  const s = withFeatures("Grave Orc", "Forlorn");
  s.progress!.feats[0].level = 9;
  assert.equal(saveBenefit(s, "Will", "emotion"), undefined);
  assert.deepEqual(
    incomingCheck(s, "Will", "emotion", ""),
    checkInfo(s, "Will"),
  );
  s.build.level = 20;
  s.build.role = "Fighter";
  for (const other of ["AC", "None"] as const) {
    assert.equal(saveBenefit(s, other, "void, fear"), undefined);
    assert.deepEqual(
      incomingCheck(s, other, "void, fear", ""),
      checkInfo(s, other),
    );
    assert.deepEqual(
      resolveSave(other, false, "Success", "Greater Rogue Reflexes"),
      resolveSave(other, false, "Success"),
    );
  }
  for (const edition of ["Legacy", "Variant"] as const) {
    s.build.edition = edition;
    assert.equal(play.hasBravery(s), false);
    for (const save of saves) {
      assert.equal(saveBenefit(s, save, "fear, void"), undefined);
      assert.deepEqual(
        incomingCheck(s, save, "fear, void", "", true),
        checkInfo(s, save),
      );
    }
  }
});

test("Bulwark and Guardian Mastery substitute for Dexterity only for the chosen damaging Reflex save", () => {
  const s = rangerSample();
  s.build.role = "Guardian";
  s.build.level = 18;
  s.items = [
    {
      category: "Armor",
      label: "Full plate",
      stockId: "Full plate",
      quantity: 1,
      equipped: true,
      runes: ["Armor potency +2", "Resilient"],
    },
  ];
  const dex = s.progress!.attributes.Dex;
  const base = checkInfo(s, "Reflex").total!;
  assert.deepEqual(play.reflexArmorOptions(s), [{ name: "Bulwark", value: 3 }]);
  assert.equal(incomingCheck(s, "Reflex", "", "").total, base);
  const bulwark = incomingCheck(s, "Reflex", "", "", true, "Bulwark");
  assert.equal(bulwark.total, base - dex + 3);
  assert.match(bulwark.explanation, /Bulwark \+3/);
  assert.equal(saveBenefit(s, "Reflex", "", "Bulwark"), undefined);
  assert.equal(saveBenefit(s, "Reflex", "", "Guardian Mastery"), undefined);
  assert.equal(
    incomingCheck(s, "Reflex", "", "", true, "Guardian Mastery").total,
    base,
  );
  s.build.level = 19;
  assert.deepEqual(play.reflexArmorOptions(s), [
    { name: "Bulwark", value: 3 },
    { name: "Guardian Mastery", value: 9 },
  ]);
  assert.equal(saveBenefit(s, "Reflex", ""), undefined);
  assert.equal(
    saveBenefit(s, "Reflex", "", "Guardian Mastery"),
    "Guardian Mastery",
  );
  assert.equal(
    saveBenefit(s, "Will", "", "Guardian Mastery"),
    "Unyielding Resolve",
  );
  assert.equal(
    incomingCheck(s, "Reflex", "", "", true, "Guardian Mastery").total,
    base - dex + 9,
  );
  s.build.role = "Wizard";
  s.progress!.origin!.dual = secondClass("Guardian");
  s.progress!.origin!.automaticBonus = true;
  assert.equal(
    incomingCheck(s, "Reflex", "", "", true, "Guardian Mastery").total,
    base - dex + 7,
  );
  s.progress!.origin!.automaticBonus = false;
  delete s.items[0].runes;
  s.items[0].stockId = "Breastplate";
  assert.deepEqual(play.reflexArmorOptions(s), [
    { name: "Guardian Mastery", value: 4 },
  ]);
  s.items[0].stockId = "Explorer’s clothing";
  assert.deepEqual(play.reflexArmorOptions(s), []);
  s.items[0].stockId = "Full plate";
  s.items[0].equipped = false;
  assert.deepEqual(play.reflexArmorOptions(s), []);
  s.items[0].equipped = true;
  s.progress!.source = "confirmed";
  assert.deepEqual(play.reflexArmorOptions(s), []);
  s.progress!.source = "guided";
  s.build.edition = "Legacy";
  assert.deepEqual(play.reflexArmorOptions(s), []);
});

test("Death’s Drums recognizes tracked persistent damage and stops with the last source", () => {
  const s = withFeatures("", "Death’s Drums");
  const base = checkInfo(s, "Fortitude").total!;
  const fortitude = () => incomingCheck(s, "Fortitude", "", "").total;
  assert.equal(fortitude(), base);
  s.persistent = [
    { label: "bleed", formula: "1d6" },
    { label: "fire", formula: "2" },
  ];
  assert.equal(fortitude(), base + 2);
  s.persistent.shift();
  assert.equal(fortitude(), base + 2);
  assert.equal(
    incomingCheck(s, "Reflex", "", "").total,
    checkInfo(s, "Reflex").total,
  );
  delete s.persistent;
  assert.equal(fortitude(), base);
  s.effects.push({ label: "Persistent Damage", value: 1, until: null });
  assert.equal(fortitude(), base + 2);
});

test("The fear drawback applies to a rolled failure even with a second class defense", () => {
  const s = withFeatures("Dragonscaled Kobold", "Dragon’s Presence");
  s.build.role = "Psychic";
  s.build.level = 17;
  const name = saveBenefit(s, "Will", "fear")!;
  assert.match(
    play.saveBenefitHint(name),
    /A rolled failure becomes a critical failure/,
  );
  assert.deepEqual(outcomes(s, "Will", "fear"), [
    standard[1],
    standard[0],
    standard[3],
    standard[3],
  ]);
  assert.deepEqual(
    resolveSave("Will", true, "Failure", "Dragon’s Presence", true),
    standard[1],
  );
  assert.deepEqual(outcomes(s, "Will", "illusion"), greater);
});

test("Superstition applies to only the eligible magic save, and a raised symbol upgrades only vitality and void", () => {
  const s = rangerSample();
  const base = incomingCheck(s, "Will", "mental", "").total!;
  for (const reaction of ["Orc Superstition", "Leshy Superstition"]) {
    assert.equal(incomingCheck(s, "Will", "arcane", reaction).total, base);
    s.progress!.feats.push({ label: reaction, level: 1, kind: "Ancestry" });
    assert.equal(incomingCheck(s, "Will", "mental", reaction).total, base);
    assert.equal(incomingCheck(s, "Will", "magical", reaction).total, base + 1);
    assert.equal(
      incomingCheck(s, "Will", "mental", reaction, true).total,
      base + 1,
    );
  }
  s.effects.push({
    label: "Raised symbol",
    value: 1,
    until: s.time + 6,
    adjustment: { type: "circumstance", amount: 2, targets: ["Saves"] },
  });
  assert.equal(
    incomingCheck(s, "Will", "magical", "Orc Superstition").total,
    base + 2,
  );
  assert.equal(saveBenefit(s, "Will", "vitality"), "Raise Symbol");
  assert.equal(saveBenefit(s, "Will", "void"), "Raise Symbol");
  assert.equal(saveBenefit(s, "Will", "mental"), undefined);
});
