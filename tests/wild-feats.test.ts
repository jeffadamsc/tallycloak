import { test } from "node:test";
import assert from "node:assert/strict";
import { ancestries } from "../packages/content/creation.ts";
import { wildFeats } from "../packages/content/wild-feats.ts";
import { localHeritages } from "../packages/content/heritages.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { spellGuide, formStats } from "../packages/content/spell-guides.ts";
import { featReminder } from "../packages/domain/feat-rules.ts";
import { suggestedFeats } from "../packages/domain/builder.ts";
import {
  recommend,
  firstChoices,
  assemble,
  eligible,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import { sheetProfile } from "../packages/domain/profile.ts";
import { specialSpeed } from "../packages/domain/travel.ts";
import { carryLimits } from "../packages/domain/bulk.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { fall } from "../packages/domain/environment.ts";
import {
  saveBenefit,
  saveModifiers,
} from "../packages/domain/save-benefits.ts";
import { outfit, suggestions } from "../packages/domain/starting.ts";
import type { Creation } from "../packages/domain/progression.ts";

function origin(
  ancestry: string,
  heritage?: string,
  features?: Creation["features"],
) {
  return recommend({
    name: "Fern",
    role: "Fighter",
    ancestry,
    heritage,
    features,
  });
}
function hero(
  ancestry: string,
  heritage?: string,
  features?: Creation["features"],
) {
  return assemble(origin(ancestry, heritage, features), []);
}
function withFeat(d: Creation, name: string) {
  return firstChoices({ ...d, choices: { ...d.choices, Ancestry: name } });
}

test("The six Howl ancestries, 29 heritages and 126 feats have individual source IDs and buildable defaults", () => {
  const races = Object.entries(ancestries).filter(
    ([, a]) => a.id && a.id >= 71 && a.id <= 76,
  );
  assert.equal(races.length, 6);
  const ids = new Set<number>();
  for (const [name, a] of races)
    for (const heritage of a.heritages) {
      const record = localHeritages.get(heritage);
      assert.ok(record?.note, heritage);
      ids.add(record.id);
      assert.equal(hero(name, heritage).progress?.heritage, heritage);
    }
  assert.deepEqual(
    [...ids].sort(),
    Array.from({ length: 29 }, (_, i) => i + 284),
  );
  assert.deepEqual(
    wildFeats.map((x) => x.id),
    Array.from({ length: 126 }, (_, i) => i + 5273),
  );
  for (const row of wildFeats) {
    assert.equal(featFact(row.name)?.id, row.id, row.name);
    assert.equal(featReminder(row.name), row.hint, row.name);
    assert.ok(
      suggestedFeats("Ancestry", "Fighter", row.family[0], row.level).includes(
        row.name,
      ),
      row.name,
    );
    assert.ok(
      !suggestedFeats(
        "Ancestry",
        "Fighter",
        row.family[0],
        row.level - 1,
      ).includes(row.name),
      row.name,
    );
  }
});
test("Animal size, habitat, versatile heritage, attacks and feat requirements change the usable sheet", () => {
  const originA = origin("Awakened Animal", "Swimming Animal", {
    "Animal size": "Tiny",
    "Animal attack": "Talon",
    Habitat: "Aquatic",
  });
  const a = assemble(originA, []);
  assert.equal(sheetProfile(a).size, "Tiny");
  assert.equal(specialSpeed(a, "Swim"), 30);
  assert.equal(a.build.Speed, 0);
  assert.equal(strikes(a)[0].key, "Animal talon");
  assert.match(strikes(a)[0].damage, /1d4.*piercing/);
  assert.equal(assemble(withFeat(originA, "Land Legs"), []).build.Speed, 20);
  assert.throws(
    () => assemble(withFeat(originA, "Sea Legs"), []),
    /swim Speed/,
  );
  assert.throws(
    () => assemble(withFeat(originA, "Take Flight"), []),
    /Flying Animal/,
  );
  const l = hero("Awakened Animal", "Running Animal", {
    "Animal size": "Large",
  });
  assert.equal(l.build.maxHP!, a.build.maxHP! + 4);
  assert.equal(l.build.Speed, 30);
  assert.equal(
    specialSpeed(hero("Awakened Animal", "Climbing Animal"), "Climb"),
    20,
  );
  assert.equal(fall(hero("Awakened Animal", "Flying Animal"), 90).damage, 0);
  const v = hero("Awakened Animal", "Changeling", {
    "Animal heritage": "Flying Animal",
  });
  assert.equal(fall(v, 90).damage, 45);
  assert.equal(v.build.Speed, 20);
  assert.throws(
    () => assemble({ ...originA, features: undefined }, []),
    /ancestry choices/,
  );
});
test("Centaur and Minotaur size alter capacity and starting armor, with heritage exceptions", () => {
  const c = hero("Centaur", "Fleetwind Centaur");
  assert.equal(c.build.Speed, 35);
  assert.equal(sheetProfile(c).size, "Large");
  assert.equal(carryLimits(c).threshold, (7 + c.progress!.attributes.Str) * 2);
  const small = hero("Centaur", "Ponygait Centaur");
  assert.equal(sheetProfile(small).size, "Medium");
  assert.equal(
    saveModifiers(small, "Reflex", "", "", false).find(
      (x) => x.source === "Ponygait Centaur",
    )?.value,
    1,
  );
  const armor = (s: typeof c) =>
    suggestions(s.progress!.origin!).find((x) => x.category === "Armor")!;
  assert.equal(armor(c).label, "Hide armor");
  assert.equal(armor(c).price, 400);
  assert.equal(armor(small).label, "Breastplate");
  const armored = outfit(c, { funds: "standard", purchases: [armor(c).label] });
  assert.equal(armored.items.find((x) => x.equipped)?.size, "Large");
  assert.equal(armored.copper, 1500 - armor(c).price);
  const bull = hero("Minotaur", "Littlehorn Minotaur");
  assert.equal(sheetProfile(bull).size, "Medium");
  const horns = strikes(bull).find((x) => x.key === "Littlehorn horns")!;
  assert.ok(horns.agile);
  assert.match(horns.damage, /1d6.*piercing/);
  assert.throws(
    () => assemble(withFeat(c.progress!.origin!, "Steelhoof"), []),
    /Ironhoof/,
  );
  const hoof = assemble(
    withFeat(origin("Centaur", "Ironhoof Centaur"), "Steelhoof"),
    [],
  );
  assert.match(strikes(hoof).find((x) => x.key === "Steelhoof")!.damage, /1d8/);
});
test("Swimming, armor, training and magical choices come from the selected heritage", () => {
  assert.equal(specialSpeed(hero("Athamaru"), "Swim"), 25);
  const reef = hero("Merfolk", "Reef Merfolk");
  assert.equal(saveBenefit(reef, "Will", "water"), "Aquatic Grace");
  assert.equal(sheetProfile(reef).resistances, "Poison 1");
  assert.equal(specialSpeed(hero("Merfolk", "Sailfish Merfolk"), "Swim"), 30);
  assert.equal(
    hero("Minotaur", "Stalker Minotaur").progress!.skills.Stealth,
    1,
  );
  assert.ok(
    hero("Minotaur", "Ghost Bull Minotaur").spells.some(
      (x) => x.label === "Know the Way",
    ),
  );
  const shell = hero("Surki", "Hardshell Surki");
  assert.ok(
    !suggestions(shell.progress!.origin!).some((x) => x.category === "Armor"),
  );
  assert.ok(shell.build.AC! > hero("Surki", "Breaker Surki").build.AC!);
  assert.equal(fall(hero("Surki", "Elytron Surki"), 1500).damage, 0);
  const speaker = hero("Centaur", "Budding Speaker Centaur", {
    "Speaker tradition": "Primal",
    "Speaker cantrip": "Electric Arc",
  });
  assert.match(
    speaker.spells.find((x) => x.label === "Electric Arc")!.source,
    /Primal innate/,
  );
  const surki = hero("Surki", "Breaker Surki", {
    "Magiphage tradition": "Divine",
    "Sequestered cantrip": "Divine Lance",
  });
  assert.match(
    surki.spells.find((x) => x.label === "Divine Lance")!.source,
    /Divine innate/,
  );
  const lore = assemble(withFeat(surki.progress!.origin!, "Surki Lore"), []);
  assert.equal(lore.progress!.skills.Religion, 1);
  assert.equal(lore.progress!.skills["Surki Lore"], 1);
  const two = nextLevel(lore, propose(lore));
  assert.equal(nextLevel(two, propose(two)).progress!.skills["Surki Lore"], 2);
});
test("Unverified and playtest labels stay readable without being suggested as published feats", () => {
  for (const [role, ancestry, feat] of [
    ["Fighter", "Goblin", "Eat Anything"],
    ["Fighter", "Kobold", "Hurried Retreat"],
    ["Fighter", "Tengu", "Tengu Mariner"],
    ["Kineticist", "Human", "Flowing Kinetics"],
  ]) {
    assert.ok(
      !eligible(
        role === "Fighter" ? "Ancestry" : "Class",
        role,
        ancestry,
        14,
        {},
        [],
      ).includes(feat),
    );
    assert.ok(featFact(feat) && featReminder(feat));
  }
  assert.equal(formStats("angel form", 7)?.hp, 40);
  assert.equal(formStats("devil form", 7)?.ac, 22);
  assert.match(spellGuide("Claim Curse", 3)!.hint!, /5 minutes/);
});
