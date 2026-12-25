import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createHero,
  advanceNeeds,
  levelAttributes,
} from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import type { Creation, Advancement } from "../packages/domain/progression.ts";
export const fighter: Creation = {
  name: "Ira",
  ancestry: "Human",
  heritage: "Skilled Human",
  heritageSkill: "Stealth",
  role: "Fighter",
  background: "Warrior",
  key: "Str",
  path: "",
  alternate: true,
  ancestryBoosts: ["Str", "Con"],
  backgroundBoosts: ["Str", "Dex"],
  freeBoosts: ["Str", "Con", "Dex", "Wis"],
  classSkills: ["Athletics"],
  trained: [
    "Athletics",
    "Intimidation",
    "Medicine",
    "Acrobatics",
    "Survival",
    "Stealth",
  ],
  choices: { Ancestry: "Cooperative Nature", Class: "Sudden Charge" },
  reviewed: true,
};
const next: Advancement = {
  method: "xp",
  skills: [],
  boosts: [],
  choices: { Class: "Lunge", Skill: "Battle Medicine" },
  notes: "",
  reviewed: true,
  heal: false,
};
test("guided creation validates every boost stage, proficiencies and gold", () => {
  const s = createHero(fighter);
  assert.deepEqual(s.progress?.attributes, {
    Str: 4,
    Con: 2,
    Dex: 2,
    Wis: 1,
    Cha: 0,
    Int: 0,
  });
  assert.equal(s.build.AC, 15);
  assert.equal(s.build.maxHP, 20);
  assert.equal(s.build.Fortitude, 7);
  assert.equal(s.copper, 1500);
  assert.throws(() =>
    createHero({ ...fighter, freeBoosts: ["Str", "Str", "Dex", "Con"] }),
  );
  assert.throws(() => createHero({ ...fighter, trained: [] }));
});
test("XP rolls over, advancement preserves damage and requires eligible choices", () => {
  const s = createHero(fighter);
  assert.throws(() => act(s, [{ kind: "levelUp", data: next }]));
  const start = act(s, [
    { kind: "xp", amount: 1100 },
    { kind: "damage", amount: 5 },
  ]).state;
  const v = act(start, [{ kind: "levelUp", data: next }]).state;
  assert.equal(v.xp, 100);
  assert.equal(v.build.level, 2);
  assert.equal(v.build.maxHP, 32);
  assert.equal(v.hp, 15);
  assert.throws(() =>
    act(start, [
      {
        kind: "levelUp",
        data: {
          ...next,
          choices: { Class: "Swipe", Skill: "Battle Medicine" },
        },
      },
    ]),
  );
  assert.throws(() =>
    act(start, [{ kind: "levelUp", data: { ...next, choices: {} } }]),
  );
});
test("class schedules, skill rank gates and partial boosts", () => {
  assert.equal(advanceNeeds("Rogue", 2).increases, 1);
  assert.equal(advanceNeeds("Fighter", 2).increases, 0);
  const p = createHero(fighter).progress!;
  const first = levelAttributes(p, ["Str", "Wis", "Con", "Dex"]);
  assert.equal(first.attributes.Str, 4);
  assert.deepEqual(first.partial, ["Str"]);
  assert.equal(levelAttributes({ ...p, ...first }, ["Str"]).attributes.Str, 5);
});

import { slotsAt } from "../packages/domain/builder.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
test("level 1 through 20 retains half boosts, advances Skilled Human and recalculates past HP", () => {
  let s = createHero(fighter);
  const skills = [
    "Athletics",
    "Medicine",
    "Athletics",
    "Medicine",
    "Survival",
    "Survival",
    "Athletics",
    "Medicine",
    "Survival",
  ];
  for (let level = 2; level <= 20; level++) {
    const needs = advanceNeeds("Fighter", level);
    const data: Advancement = {
      ...next,
      method: "milestone",
      heal: true,
      skills: needs.increases ? [skills.shift()!] : [],
      boosts: needs.boosts ? ["Str", "Dex", "Con", "Wis"] : [],
      choices: Object.fromEntries(
        needs.slots.map((k) => [k, k + " option " + level]),
      ),
    };
    if (level === 5)
      assert.throws(
        () =>
          act(s, [
            { kind: "levelUp", data: { ...data, skills: ["Athletics"] } },
          ]),
        /Master/,
      );
    s = act(s, [{ kind: "levelUp", data }]).state;
    assert.equal(s.hp, 8 + level * (10 + s.progress!.attributes.Con));
    if (level === 5) assert.equal(s.progress?.skills.Stealth, 2);
  }
  assert.equal(s.progress?.attributes.Str, 6);
  assert.equal(s.progress?.skills.Athletics, 4);
  assert.equal(s.hp, 308);
  assert.throws(() => act(s, [{ kind: "levelUp", data: next }]), /maximum/);
});
test("caster base pools scale without recovering spent slots", () => {
  const caster = createHero({
    ...fighter,
    role: "Wizard",
    path: "Universalist",
    key: "Int",
    classSkills: ["Arcana"],
    trained: [
      "Arcana",
      "Intimidation",
      "Athletics",
      "Stealth",
      "Acrobatics",
      "Medicine",
    ],
    choices: { Ancestry: "Cooperative Nature" },
  });
  const label = "Wizard · Rank 1";
  const state = act(caster, [
    { kind: "resource", label, delta: -1 },
    {
      kind: "levelUp",
      data: {
        ...next,
        method: "milestone",
        choices: { Class: "Cantrip Expansion", Skill: "Battle Medicine" },
      },
    },
  ]).state;
  assert.deepEqual(
    state.pools.find((p) => p.label === label),
    { label, current: 2, max: 3, recovery: "Daily" },
  );
  assert.deepEqual(slotsAt("Sorcerer", 3), [4, 3]);
  assert.deepEqual(slotsAt("Wizard", 20), [3, 3, 3, 3, 3, 3, 3, 3, 3, 1]);
});
test("imported totals keep existing bonuses and equipment when leveling", () => {
  const { state } = readBuild(
    JSON.stringify({
      build: {
        name: "Tara",
        level: 1,
        class: "Fighter",
        ancestry: "Human",
        maxHP: 23,
        acTotal: { acTotal: 19 },
        money: { gp: 3, sp: 12, cp: 2 },
        proficiencies: { medicine: 2 },
        abilities: { str: 18, dex: 14, con: 14, int: 10, wis: 12, cha: 10 },
        equipment: [["Torch", 2]],
        weapons: [{ name: "Longsword", pot: 1 }],
      },
    }),
  );
  const previous = act(state, [
    { kind: "foundation", data: state.candidate!, reviewed: true },
  ]).state;
  assert.equal(previous.build.AC, 19);
  assert.equal(previous.progress?.attributes.Con, 2);
  const after = act(previous, [
    { kind: "levelUp", data: { ...next, method: "milestone" } },
  ]).state;
  assert.equal(after.build.maxHP, 35);
  assert.equal(after.build.AC, 20);
  assert.deepEqual(after.wallet, { pp: 0, gp: 3, sp: 12, cp: 2 });
  assert.deepEqual(after.items, previous.items);
});
test("guided equipment changes respect Dex caps, proficiency, runes and storage", () => {
  const start = createHero(fighter);
  const purchased = act(start, [
    { kind: "shop", lines: [{ id: "Breastplate", quantity: 1, mode: "list" }] },
  ]).state;
  const worn = act(purchased, [{ kind: "equip", index: 0 }]).state;
  assert.equal(worn.build.AC, 18);
  const enchanted = act(worn, [
    { kind: "etch", index: 0, rune: "Armor potency +1", mode: "free" },
  ]).state;
  assert.equal(enchanted.build.AC, 19);
  const stored = act(enchanted, [
    {
      kind: "manage",
      index: 0,
      label: "Breastplate",
      category: "Armor",
      notes: "",
      location: "Storage",
      invested: false,
    },
  ]).state;
  assert.equal(stored.build.AC, start.build.AC);
  assert.throws(() => act(stored, [{ kind: "equip", index: 0 }]), /storage/);
});

import { classes, paths, skillKey } from "../packages/content/creation.ts";
import {
  allowedKeys,
  skillChoices,
  trainingCount,
  creationSlots,
} from "../packages/domain/builder.ts";
import { skillCheck } from "../packages/domain/engine.ts";
// Exercise scheduling and state transitions. Placeholder choices intentionally use manual review.
test("each supported class can progress through all 19 transitions with reviewed choices", () => {
  for (const [role, info] of Object.entries(classes)) {
    const path = paths[role]?.[0] ?? (info.sub ? "Reviewed path" : "");
    const d: Creation = {
      ...fighter,
      role,
      path,
      key: allowedKeys(role, path)[0],
      classSkills: skillChoices(role, path).map((k, i) =>
        k === "*" ? ["Arcana", "Performance"][i] : k.split("/")[0],
      ),
      choices: {},
    };
    d.trained = [
      ...new Set([
        "Intimidation",
        ...d.classSkills,
        "Stealth",
        ...Object.keys(skillKey),
      ]),
    ].slice(0, trainingCount(d));
    d.choices = Object.fromEntries(
      creationSlots(d).map((slot) => [slot, slot + " choice 1"]),
    );
    if (role === "Cleric" && path === "Cloistered Cleric") {
      d.deity = "Sarenrae";
      d.features = { Domain: "Healing" };
    }
    let s = createHero(d);
    for (let level = 2; level <= 20; level++) {
      const needs = advanceNeeds(role, level);
      const skills = needs.increases ? ["Topic " + level + " Lore"] : [];
      if (needs.slots.includes("Stylish tricks")) skills.push("Acrobatics");
      const data: Advancement = {
        ...next,
        method: "milestone",
        skills,
        heal: true,
        boosts: needs.boosts ? ["Str", "Con", "Dex", "Wis"] : [],
        choices: Object.fromEntries(
          needs.slots.map((slot) => [slot, slot + " choice " + level]),
        ),
        perfection: needs.perfection
          ? level === 11
            ? "Will"
            : "Reflex"
          : undefined,
      };
      s = act(s, [{ kind: "levelUp", data }]).state;
      assert.equal(s.build.level, level, role);
      assert.equal(s.hp, s.build.maxHP, role);
      assert.equal(
        s.hp,
        8 + level * (info.hp + s.progress!.attributes.Con),
        role,
      );
      assert.equal(s.progress!.journal.length, level - 1, role);
    }
    assert.equal(
      s.pools.filter(
        (x) => x.recovery === "Daily" && x.label.startsWith(role + " · Rank "),
      ).length,
      ["Magus", "Summoner", "Animist"].includes(role) ? 9 : info.slots ? 10 : 0,
      role,
    );
    if (role === "Druid")
      assert.equal(s.pools.find((x) => x.recovery === "Refocus")?.max, 1);
    assert.equal(s.progress!.perfections.length, role === "Monk" ? 3 : 0, role);
  }
});
test("skill checks combine proficiency and attributes with the active state", () => {
  const s = createHero(fighter);
  assert.equal(skillCheck(s, "Athletics")?.total, 7);
  const frightened = act(s, [
    { kind: "condition", label: "Frightened", value: 2, seconds: 0 },
  ]).state;
  assert.equal(skillCheck(frightened, "Athletics")?.total, 5);
  assert.equal(skillCheck(frightened, "Warfare Lore")?.total, 1);
  assert.equal(skillCheck(frightened, "Unlisted"), null);
});

test("Confirmed custom class levels warn about manual increases and use confirmed HP", () => {
  const s = createHero(fighter);
  s.build.role = "Trail Warden";
  const p = s.progress!;
  p.source = "confirmed";
  delete p.origin;
  const after = act(s, [
    {
      kind: "levelUp",
      data: {
        ...next,
        method: "milestone",
        choices: { ...next.choices, Class: "Custom · Alpine Tracker" },
      },
    },
  ]);
  assert.match(after.warnings.join(" "), /Custom class/);
  assert.equal(
    after.state.build.maxHP,
    s.build.maxHP + p.hpPerLevel + p.attributes.Con,
  );
});

test("Natural Skill and Natural Ambition grant separate choices and custom classes never inherit fighter options", async () => {
  const {
    creationSlots,
    trainingCount,
    allowedKeys,
    skillChoices,
    suggestedFeats,
  } = await import("../packages/domain/builder.ts");
  assert.deepEqual(allowedKeys("Unlisted", ""), []);
  assert.deepEqual(skillChoices("Unlisted", ""), []);
  assert.deepEqual(suggestedFeats("Archetype", "Fighter", "Human", 2), []);
  const withAncestry = (Ancestry: string) => ({
    ...fighter,
    choices: { ...fighter.choices, Ancestry },
  });
  assert.equal(
    trainingCount(withAncestry("Natural Skill")),
    trainingCount(fighter) + 2,
  );
  assert.ok(
    creationSlots(withAncestry("Natural Ambition")).includes("Bonus class"),
  );
  assert.ok(!creationSlots(fighter).includes("Bonus class"));
});

test("Warpriest casting advances at levels 11 and 19, and Dawnsilver reduces an armor penalty once", async () => {
  const { casting, levelStats } = await import("../packages/domain/builder.ts");
  const { recommend } = await import("../packages/domain/planner.ts");
  const pc = createHero(
    recommend({ name: "Kell", role: "Cleric", path: "Warpriest" }),
  );
  const p = pc.progress!;
  for (const [level, bonus] of [
    [10, 2],
    [11, 4],
    [18, 4],
    [19, 6],
  ]) {
    assert.equal(
      casting("Cleric", p, level).spell,
      p.attributes[p.key] + level + bonus,
    );
  }
  p.attributes.Str = 0;
  pc.items = [
    {
      label: "Full plate",
      stockId: "Full plate",
      category: "Armor",
      equipped: true,
      quantity: 1,
    },
  ];
  const normal = levelStats(pc, p, 1);
  pc.items[0].material = "Dawnsilver · standard";
  const lighter = levelStats(pc, p, 1);
  assert.equal(lighter.Speed, normal.Speed + 5);
  assert.equal(lighter.AC, normal.AC);
  pc.build.ancestry = "Unlisted";
  pc.items = [];
  assert.equal(levelStats(pc, p, 1).Speed, 0);
  assert.equal(levelStats(pc, p, 1).maxHP, p.hpPerLevel + p.attributes.Con);
});

test("A reviewed high-level import accepts the apex adjustment and offers its Lore check before adoption", async () => {
  const { checks } = await import("../packages/domain/play.ts");
  const { propose } = await import("../packages/domain/planner.ts");
  const { sample } = await import("../packages/test-fixtures/sample.ts");
  const candidate = {
    attributes: { Str: 6, Dex: 3, Con: 2, Int: 0, Wis: 2, Cha: 1 },
    key: "Str" as const,
    partial: [],
    background: "Scout",
    heritage: "Woodland Elf",
    path: "Precision",
    classSkill: "Survival",
    hpPerLevel: 10,
    skills: { "Forest Lore": 3 },
    feats: [],
  };
  const s = { ...sample, build: { ...sample.build, level: 17 }, candidate };
  assert.ok(checks(s).includes("Forest Lore"));
  const t = act(s, [
    { kind: "foundation", data: candidate, reviewed: true },
  ]).state;
  assert.equal(t.progress?.attributes.Str, 6);
  assert.equal(propose(t).features, undefined);
  assert.throws(
    () =>
      act({ ...s, build: { ...s.build, level: 16 } }, [
        { kind: "foundation", data: candidate, reviewed: true },
      ]),
    /modifiers/,
  );
});

test("Unavailable supplemental classes do not add training to a draft", async () => {
  const { trainingCount, startingMods } =
    await import("../packages/domain/builder.ts");
  const missing = {
    ...fighter,
    role: "Missing supplement",
    heritage: "Versatile Human",
    choices: {},
  };
  assert.equal(
    trainingCount(missing),
    1 + Math.max(0, startingMods(missing).Int),
  );
});
