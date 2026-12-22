import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import {
  sheet,
  petDefaults,
  companions,
} from "../packages/domain/companions.ts";
const make = (role: string, path: string) =>
  assemble(recommend({ name: "Tester", role, path }), []);
test("an Animal druid's companion keeps its own wounds and advances through specialization", () => {
  let s = make("Druid", "Animal");
  let pet = companions(s)[0];
  assert.equal(pet.template, "Wolf");
  assert.equal(sheet(s, pet).max, 14);
  s = act(s, [
    {
      kind: "companion",
      index: 0,
      data: { ...pet, name: "River", template: "Bear", wounds: 4 },
    },
  ]).state;
  const hp = s.hp;
  assert.equal(sheet(s, companions(s)[0]).hp, 12);
  for (let n = 2; n <= 14; n++) {
    const d = propose(s);
    const feat = (
      {
        4: "Mature Animal Companion",
        8: "Incredible Companion",
        14: "Specialized Companion",
      } as Record<number, string>
    )[n];
    if (feat) d.choices.Class = feat;
    s = nextLevel(s, d);
  }
  const bear = sheet(s, companions(s)[0]);
  assert.equal(bear.max, 8 + 14 * 10);
  assert.equal(bear.hp, bear.max - 4);
  assert.match(bear.attacks[0].damage, /3d8/);
  assert.ok(s.hp > hp);
  assert.equal(companions(s)[0].name, "River");
  assert.throws(
    () => act(s, [{ kind: "companion", index: 0, data: null }]),
    /build/,
  );
});
test("eidolon shares HP and a prototype construct has a separate pool", () => {
  let s = make("Summoner", "Beast");
  s = act(s, [{ kind: "damage", amount: 5 }]).state;
  assert.equal(sheet(s, companions(s)[0]).hp, s.hp);
  const t = make("Inventor", "Construct");
  assert.equal(sheet(t, companions(t)[0]).max, 18);
});
test("custom pets preserve local names and validate HP before saving", () => {
  const s = make("Fighter", "");
  const dog = petDefaults("Custom", "Pip");
  const withPet = act(s, [{ kind: "companion", index: 0, data: dog }]).state;
  assert.equal(companions(withPet)[0].name, "Pip");
  assert.equal(companions(s).length, 0);
  assert.throws(
    () =>
      act(s, [{ kind: "companion", index: 0, data: { ...dog, wounds: 50 } }]),
    /HP/,
  );
  assert.deepEqual(
    companions(
      act(withPet, [{ kind: "companion", index: 0, data: null }]).state,
    ),
    [],
  );
});
test("import familiar ability objects and several distinct pets without conflating owner HP", async () => {
  const { readBuild } = await import("../packages/importers/pathbuilder.ts");
  const { state } = readBuild(
    JSON.stringify({
      build: {
        name: "Import",
        level: 4,
        class: "Ranger",
        ancestry: "Elf",
        maxHP: 40,
        familiars: [
          { name: "Finch", abilities: [{ name: "Speech" }, "Flier"] },
        ],
        pets: [
          {
            name: "Rowan",
            type: "Animal Companion",
            animalType: "Wolf",
            hp: 11,
            maxHP: 38,
          },
          { name: "Petal", maxHP: 6 },
        ],
      },
    }),
  );
  assert.equal(state.familiar?.abilities, "Speech, Flier");
  assert.equal(state.familiar?.max, 20);
  assert.equal(companions(state).length, 2);
  assert.equal(sheet(state, companions(state)[0]).hp, 11);
  assert.equal(state.hp, 0);
});

test("Eidolon wound edits cannot drift away from the summoner's HP", () => {
  const owner = assemble(recommend({ name: "Rin", role: "Summoner" }), []);
  const pet = companions(owner)[0];
  assert.equal(pet.template, "Eidolon");
  const s = act(owner, [{ kind: "damage", amount: 3 }]).state;
  assert.equal(sheet(s, pet).hp, s.hp);
  assert.throws(
    () =>
      act(s, [{ kind: "companion", index: 0, data: { ...pet, wounds: 1 } }]),
    /shared HP/,
  );
  assert.throws(
    () =>
      act(make("Fighter", ""), [{ kind: "companion", index: 0, data: pet }]),
    /shared HP/,
  );
});

test("A saved eidolon suppresses the generated default for a Summoner", () => {
  const owner = make("Summoner", "Beast");
  owner.companions = [petDefaults("Eidolon", "Wisp")];
  assert.deepEqual(
    companions(owner).map((x) => x.name),
    ["Wisp"],
  );
});

test("Specialties distinguish trained animal checks from a construct's separate upgrades", async () => {
  const { specializations } = await import("../packages/domain/companions.ts");
  const s = make("Druid", "Animal");
  s.build.level = 14;
  for (const label of [
    "Mature Animal Companion",
    "Incredible Companion",
    "Specialized Companion",
  ])
    s.progress!.feats.push({ label, level: 14, kind: "Class" });
  const pet = petDefaults("Wolf");
  pet.growth = "Savage";
  for (const specialty of specializations) {
    const x = sheet(s, { ...pet, specialty });
    assert.ok(x.stage.endsWith(specialty));
    assert.match(x.attacks[0].damage, /^3d8/);
    if (specialty === "Bully") assert.equal(x.attributes!.Cha, 3);
    if (specialty === "Daredevil")
      assert.equal(x.checks.Acrobatics, x.attributes!.Dex + 20);
    if (specialty === "Wrecker")
      assert.equal(x.checks.Athletics, x.attributes!.Str + 20);
    if (specialty === "Racer") {
      assert.match(x.speed!, /10 ft/);
      assert.equal(x.checks.Fortitude, x.attributes!.Con + 22);
    }
    if (specialty === "Tracker")
      assert.equal(x.checks.Survival, x.attributes!.Wis + 20);
  }
  const construct = make("Inventor", "Construct");
  for (const [label, tier] of [
    ["Advanced Construct Companion", "Advanced"],
    ["Incredible Construct Companion", "Incredible"],
    ["Paragon Companion", "Paragon"],
  ]) {
    construct.progress!.feats.push({ label, level: 1, kind: "Class" });
    const x = sheet(construct, companions(construct)[0]);
    assert.equal(x.stage, tier + " · Construct");
  }
});

test("Build changes preserve a downed companion and require resolving conflicting companions", async () => {
  const { reconcilePets } = await import("../packages/domain/companions.ts");
  const s = make("Fighter", "");
  s.progress!.feats.push({
    label: "Cavalier Dedication",
    level: 2,
    kind: "Archetype",
  });
  const mount = companions(s)[0];
  assert.equal(mount.template, "Horse");
  s.companions = [{ ...mount, wounds: sheet(s, mount).max }];
  assert.throws(
    () => act(s, [{ kind: "companion", index: 2, data: mount }]),
    /Unknown companion/,
  );
  assert.throws(
    () => act(s, [{ kind: "companion", index: 1, data: null }]),
    /Unknown companion/,
  );
  assert.throws(
    () => act(s, [{ kind: "companion", index: 1, data: petDefaults("Wolf") }]),
    /one active/,
  );
  const next = structuredClone(s);
  next.build.level++;
  next.progress!.feats.pop();
  const warnings: string[] = [];
  reconcilePets(next, s, () => {}, warnings);
  assert.match(warnings.join(" "), /retained companions/);
  assert.equal(sheet(next, companions(next)[0]).hp, 0);
  const inventor = make("Inventor", "Construct");
  assert.throws(
    () => act(inventor, [{ kind: "companion", index: 0, data: mount }]),
    /build/,
  );
});

test("A second class can grant a construct or use Witch familiar rules with its own key attribute", async () => {
  const { secondClass } = await import("../packages/domain/planner.ts");
  const { familiarStats } = await import("../packages/domain/companions.ts");
  const s = make("Fighter", "");
  const p = s.progress!;
  p.origin!.dual = secondClass("Inventor", "Construct");
  assert.equal(companions(s)[0].template, "Construct");
  p.origin!.dual = secondClass("Witch");
  p.attributes.Int = 5;
  assert.deepEqual(familiarStats(s), { limit: 3, check: 6 });
  delete p.origin!.dual;
  p.origin!.withoutLevel = true;
  assert.equal(sheet(s, petDefaults("Wolf")).checks.Perception, 3);
  p.origin!.thesis = "Improved Familiar Attunement";
  s.build.role = "Wizard";
  p.key = "Int";
  p.feats.push({ label: "Enhanced Familiar", level: 2, kind: "Class" });
  s.build.level = 6;
  assert.deepEqual(familiarStats(s), { limit: 6, check: 5 });
  s.build.role = "Magus";
  assert.equal(familiarStats(s).check, 5);
  delete s.progress;
  assert.equal(familiarStats(s).check, 9);
});

test("All core companions offer support, independent HP, attacks and advanced maneuvers", async () => {
  const { animals } = await import("../packages/domain/companions.ts");
  const s = make("Druid", "Animal");
  assert.equal(animals.length, 16);
  for (const name of animals) {
    const data = sheet(s, petDefaults(name));
    assert.ok(data.attacks.length && data.support?.length && data.source, name);
    assert.equal(data.maneuver, undefined);
  }
  const drake = sheet(s, petDefaults("Riding Drake"));
  assert.equal(drake.attributes?.Cha, 2);
  assert.equal(drake.speed, "45 ft");
  assert.equal(drake.checks.Intimidation, 5);
  assert.match(
    sheet(s, petDefaults("Scorpion")).attacks[0].damage,
    /1d4 poison/,
  );
  for (const label of [
    "Mature Animal Companion",
    "Incredible Companion",
    "Specialized Companion",
  ])
    s.progress!.feats.push({ label, level: 14, kind: "Class" });
  for (const name of animals) assert.ok(sheet(s, petDefaults(name)).maneuver);
  assert.match(
    sheet(s, petDefaults("Scorpion")).attacks[0].damage,
    /2d4 poison/,
  );
  assert.match(sheet(s, petDefaults("Shark")).support!, /2d8/);
});
test("Specific familiar costs replace innate ability counts and respect Improved Familiar", async () => {
  const { familiarLoad, forms, abilityRules } =
    await import("../packages/domain/companions.ts");
  const owner = make("Druid", "Animal");
  assert.equal(forms.size, 7);
  assert.equal(abilityRules.size, 59);
  const f = {
    name: "Pip",
    form: "Aeon Wyrd",
    hp: 5,
    max: 5,
    abilities: "Speech",
    notes: "",
  };
  assert.equal(familiarLoad(owner, f).used, 4);
  owner.progress!.feats.push({
    label: "Improved Familiar",
    level: 6,
    kind: "Class",
  });
  assert.equal(familiarLoad(owner, f).used, 2);
  const saved = act(owner, [{ kind: "familiar", familiar: f }]).state;
  assert.equal(saved.familiar?.form, "Aeon Wyrd");
  assert.equal(familiarLoad(owner, { form: "Poppet", abilities: "" }).used, 0);
  assert.ok(
    familiarLoad(owner, {
      form: "Spellslime",
      abilities: "Speech",
    }).names.includes("Tough"),
  );
  assert.throws(() =>
    act(owner, [
      { kind: "familiar", familiar: { ...f, form: "unknown form" } },
    ]),
  );
});

import { eidolonStrike } from "../packages/domain/companions.ts";
test("Eidolon uses the shared attack count, agile penalty and timed boost", () => {
  const s = make("Summoner", "Beast");
  const ready = act(s, [
    { kind: "mode", mode: "Encounter" },
    { kind: "condition", label: "Boost Eidolon", value: 1, seconds: 6 },
    { kind: "activity", label: "Strike", cost: 1, attacks: 1 },
  ]).state;
  assert.deepEqual(eidolonStrike(ready, false, 1), { penalty: 5, boost: 2 });
  assert.deepEqual(eidolonStrike(ready, true, 3), { penalty: 4, boost: 6 });
  const later = act(ready, [
    { kind: "activity", label: "Eidolon Strike", cost: 1, attacks: 1 },
  ]).state;
  assert.deepEqual(eidolonStrike(later, false, 5), { penalty: 10, boost: 8 });
  assert.deepEqual(
    eidolonStrike(act(later, [{ kind: "nextTurn" }]).state, false, 1),
    { penalty: 0, boost: 0 },
  );
});
