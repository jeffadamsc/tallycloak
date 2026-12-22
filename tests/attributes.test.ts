import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { createHero } from "../packages/domain/builder.ts";
import type { Creation } from "../packages/domain/progression.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";

const orc: Creation = {
  name: "Corin",
  ancestry: "Orc",
  heritage: "Deep Orc",
  background: "Warrior",
  role: "Fighter",
  key: "Dex",
  path: "",
  alternate: false,
  ancestryBoosts: ["Dex", "Con"],
  backgroundBoosts: ["Str", "Dex"],
  freeBoosts: ["Str", "Dex", "Wis", "Con"],
  classSkills: ["Athletics"],
  trained: ["Athletics", "Intimidation", "Medicine", "Acrobatics", "Survival"],
  choices: { Ancestry: "Orc Ferocity", Class: "Sudden Charge" },
  reviewed: true,
};
test("Remaster orcs can use both free boosts without Strength", () => {
  const s = createHero(orc);
  assert.deepEqual(s.progress?.attributes, {
    Str: 2,
    Dex: 4,
    Con: 2,
    Int: 0,
    Wis: 1,
    Cha: 0,
  });
  assert.equal(s.build.maxHP, 22);
  assert.deepEqual(s.progress?.allocation?.ancestryBoosts, ["Dex", "Con"]);
});
const elf: Creation = {
  ...orc,
  ancestry: "Elf",
  heritage: "Arctic Elf",
  ancestryBoosts: ["Dex", "Int", "Con"],
  trained: [...orc.trained, "Society"],
  choices: { ...orc.choices, Ancestry: "Nimble Elf" },
};
test("voluntary flaws give no bonus boost and cannot stack with an ancestry flaw", () => {
  const hero = createHero({ ...elf, flaws: ["Str", "Cha"] });
  assert.deepEqual(hero.progress?.attributes, {
    Str: 1,
    Dex: 4,
    Con: 1,
    Int: 1,
    Wis: 1,
    Cha: -1,
  });
  assert.throws(() => createHero({ ...elf, flaws: ["Con"] }), /flaw/i);
  assert.equal(
    createHero({
      ...elf,
      alternate: true,
      ancestryBoosts: ["Dex", "Int"],
      flaws: ["Con"],
    }).progress?.attributes.Con,
    0,
  );
});
test("Player Core worked example reproduces the dwarf druid and its trained skills", () => {
  const s = createHero({
    ...orc,
    ancestry: "Dwarf",
    heritage: "Rock Dwarf",
    background: "Nomad",
    lore: "Cave",
    role: "Druid",
    path: "Untamed",
    key: "Wis",
    ancestryBoosts: ["Con", "Wis", "Dex"],
    backgroundBoosts: ["Wis", "Con"],
    classSkills: ["Nature", "Intimidation"],
    trained: ["Nature", "Survival", "Intimidation", "Medicine", "Religion"],
    choices: { Ancestry: "Rock Runner" },
  });
  assert.deepEqual(s.progress?.attributes, {
    Str: 1,
    Dex: 2,
    Con: 3,
    Int: 0,
    Wis: 4,
    Cha: -1,
  });
  assert.equal(s.build.maxHP, 21);
  assert.equal(s.progress?.skills["Cave Lore"], 1);
  assert.equal(s.build.AC, 15);
  assert.deepEqual(
    s.spells.map((x) => x.label),
    ["Untamed Shift", "Untamed Form"],
  );
  assert.equal(s.pools.at(-1)?.max, 2);
});
test("Pathbuilder components supply missing totals without counting bonuses twice", () => {
  const { state } = readBuild(
    JSON.stringify({
      build: {
        name: "Example",
        level: 4,
        class: "Champion",
        keyability: "str",
        ancestry: "Orc",
        attributes: {
          ancestryhp: 10,
          classhp: 10,
          bonushp: 2,
          bonushpPerLevel: 1,
          speed: 25,
          speedBonus: -5,
        },
        abilities: { str: 18, dex: 14, con: 14, int: 10, wis: 10, cha: 12 },
        proficiencies: { perception: 2, fortitude: 4, reflex: 2, will: 4 },
      },
    }),
  );
  assert.equal(state.build.maxHP, 64);
  assert.deepEqual(
    [
      state.build.Fortitude,
      state.build.Reflex,
      state.build.Will,
      state.build.Perception,
      state.build.Speed,
    ],
    [10, 8, 8, 6, 20],
  );
});
test("breakdown applies only attained levels and retains pending partial boosts", () => {
  const report = readBuild(
    JSON.stringify({
      build: {
        name: "Example",
        level: 5,
        abilities: {
          breakdown: {
            ancestryFree: ["Dex", "Con"],
            ancestryBoosts: [],
            ancestryFlaws: [],
            backgroundBoosts: ["Str", "Dex"],
            classBoosts: ["Dex"],
            mapLevelledBoosts: {
              1: ["Str", "Dex", "Wis", "Con"],
              5: ["Str", "Dex", "Con", "Int"],
              10: ["Dex", "Wis", "Con", "Cha"],
            },
          },
        },
      },
    }),
  );
  assert.deepEqual(report.state.candidate?.attributes, {
    Str: 3,
    Dex: 4,
    Con: 3,
    Int: 1,
    Wis: 1,
    Cha: 0,
  });
  assert.deepEqual(report.state.candidate?.partial, ["Dex"]);
  assert.deepEqual(
    report.state.importedBoosts?.map((x) => x.source),
    ["Ancestry free", "Background", "Class", "Free", "Level 5"],
  );
});
test("do not turn a missing modifier into a confirmed +0", () => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Jo",
      level: 3,
      abilities: { str: 4, dex: 2, con: 1, int: 0, wis: -1 },
    }),
  );
  assert.deepEqual(state.missingAttributes, ["Cha"]);
});
test("Remaster profiles refuse impossible modifiers for their level and class", () => {
  const data = readBuild(
    JSON.stringify({
      name: "E",
      level: 1,
      class: "Fighter",
      maxHP: 20,
      ancestry: "Human",
      abilities: { str: 4, dex: 1, con: 2, wis: 1, cha: 0, int: 1 },
    }),
  ).state;
  const f = data.candidate!;
  for (const patch of [
    { key: "Wis" as const },
    { attributes: { ...f.attributes, Str: 5 } },
    { partial: ["Str" as const] },
  ])
    assert.throws(() =>
      act(data, [
        { kind: "foundation", data: { ...f, ...patch }, reviewed: true },
      ]),
    );
});
test("a low legacy score does not turn the other scores into enormous modifiers", () => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Legacy",
      level: 1,
      abilities: { str: 6, dex: 18, con: 14, int: 12, wis: 14, cha: 10 },
    }),
  );
  assert.deepEqual(state.candidate?.attributes, {
    Str: -2,
    Dex: 4,
    Con: 2,
    Int: 1,
    Wis: 2,
    Cha: 0,
  });
});
test("A leveling baseline rejects impossible totals, extra ranks, unknown additions and mismatched choices", () => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Lake",
      class: "Fighter",
      ancestry: "Human",
      level: 1,
      maxHP: 20,
      abilities: { str: 4, dex: 1, con: 2, int: 0, wis: 1, cha: 1 },
    }),
  );
  const profile = state.candidate!;
  const confirm = (patch: Partial<typeof profile>) =>
    act(state, [
      { kind: "foundation", data: { ...profile, ...patch }, reviewed: true },
    ]);
  for (const patch of [
    { attributes: { ...profile.attributes, Con: 4 } },
    { attributes: { ...profile.attributes, Con: 3, Int: -1 } },
    { attributes: { ...profile.attributes, Str: 1, Cha: 4 } },
    {
      skills: {
        Arcana: 1,
        Medicine: 1,
        Acrobatics: 1,
        Athletics: 1,
        Nature: 1,
        Crafting: 1,
        Religion: 1,
        Society: 1,
        Survival: 1,
        Thievery: 1,
      },
    },
    { heritage: "Cavern Elf" },
    { background: "Made up" },
    { feats: [{ label: "Anything I want", kind: "Confirmed", level: 1 }] },
    {
      feats: [
        { label: "Fleet", kind: "Confirmed", level: 1 },
        { label: "Fleet", kind: "Confirmed", level: 1 },
      ],
    },
  ])
    assert.throws(() => confirm(patch));
  const next = confirm({
    heritage: "Versatile Human",
    background: "Warrior",
    skills: { Athletics: 1 },
  });
  assert.deepEqual(next.state.build, state.build);
  assert.equal(next.state.progress?.source, "confirmed");
});
test("Level review keeps imported choices outside the local catalog without duplicating them", () => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Lake",
      class: "Fighter",
      ancestry: "Human",
      level: 1,
      maxHP: 20,
      abilities: { str: 4, dex: 1, con: 2, int: 0, wis: 1, cha: 1 },
      feats: [["Uncatalogued tradition", null, "Imported", 1]],
      heritage: "Island Human",
      background: "Outside tradition",
    }),
  );
  const data = state.candidate!;
  assert.equal(data.feats[0].label, "Uncatalogued tradition");
  const confirm = (feats = data.feats) =>
    act(state, [
      { kind: "foundation", data: { ...data, feats }, reviewed: true },
    ]);
  assert.throws(
    () => confirm([...data.feats, ...data.feats]),
    /already recorded/,
  );
  const profile = confirm().state.progress!;
  assert.equal(profile.heritage, "Island Human");
  assert.equal(profile.background, "Outside tradition");
  assert.deepEqual(profile.feats, data.feats);
});
test("imported long attribute names and a unique class choice supply the correct key and path", () => {
  const raw = {
    name: "Kai",
    ancestry: "Elf",
    class: "Rogue",
    level: 3,
    maxHP: 30,
    keyability: "Intelligence",
    abilities: {
      Strength: 0,
      Dexterity: 3,
      Constitution: 1,
      Intelligence: 4,
      Wisdom: 1,
      Charisma: 0,
    },
    specials: ["Mastermind", "Sneak Attack"],
  };
  const { state } = readBuild(JSON.stringify(raw));
  assert.equal(state.candidate?.attributes.Int, 4);
  assert.equal(state.candidate?.key, "Int");
  assert.equal(state.candidate?.path, "Mastermind");
  assert.equal(state.missingAttributes, undefined);
  assert.equal(
    readBuild(JSON.stringify({ ...raw, specials: ["Thief", "Mastermind"] }))
      .state.candidate?.path,
    "",
  );
});
