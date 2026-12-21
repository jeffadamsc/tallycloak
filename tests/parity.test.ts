import { test } from "node:test";
import assert from "node:assert/strict";
import { classes, ancestries, paths } from "../packages/content/creation.ts";
import { allowedKeys } from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import {
  recommend,
  assemble,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { frame } from "../packages/domain/model.ts";
function hero(role: string, path?: string) {
  return assemble(recommend({ name: "Test", role, path }), []);
}
test("a Mastermind can use a second distinct Lore when Intelligence increases after learning all base skills", () => {
  let s = assemble(
    recommend({ name: "Test", role: "Rogue", path: "Mastermind", key: "Int" }),
    [],
  );
  while (s.build.level < 20) s = nextLevel(s, propose(s));
  assert.ok(
    Object.keys(s.progress!.skills).filter((k) => k.endsWith(" Lore")).length >=
      3,
  );
});
test("all supported ancestry, path, class and key combinations can take the proposed choices through 20", () => {
  const failures: string[] = [];
  for (const role of Object.keys(classes))
    for (const path of paths[role] ?? [""])
      for (const key of allowedKeys(role, path))
        for (const ancestry of Object.keys(ancestries)) {
          let level = 1;
          try {
            let s = assemble(
              recommend({ name: "Test", ancestry, role, path, key }),
              [],
            );
            assert.equal(s.progress!.attributes[key], 4);
            for (level = 2; level <= 20; level++) s = nextLevel(s, propose(s));
            frame.parse(s);
          } catch (e) {
            failures.push(
              [ancestry, role, path, key, level, String(e).slice(0, 90)].join(
                " ",
              ),
            );
          }
        }
  assert.deepEqual(failures.slice(0, 15), []);
});
test("cleric fonts add separate uses that grow with level, heighten and preserve expenditure", () => {
  let s = hero("Cleric");
  const index = s.spells.findIndex((x) => x.cost === "Divine font");
  assert.ok(index >= 0);
  s = act(s, [{ kind: "cast", index }]).state;
  for (const [level, max] of [
    [1, 4],
    [5, 5],
    [15, 6],
    [20, 6],
  ]) {
    while (s.build.level < level) s = nextLevel(s, propose(s));
    assert.equal(s.spells[index].rank, Math.ceil(level / 2));
    const pool = s.pools.find((x) => x.label === "Divine font")!;
    assert.equal(pool.max, max);
    assert.equal(pool.current, max - 1);
  }
});
test("the next daily preparation refills spent focus and alchemist vials track Intelligence", () => {
  const bard = hero("Bard", "Maestro");
  assert.ok(bard.spells.some((x) => x.label === "Courageous Anthem"));
  const index = bard.spells.findIndex((x) => x.label === "Counter Performance");
  assert.ok(index >= 0);
  const used = act(bard, [{ kind: "cast", index }]).state;
  const focus = used.pools.find((x) => x.label === "Focus Points")!;
  assert.equal(focus.max, 2);
  assert.equal(focus.current, 1);
  const recovered = act(used, [
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  ]).state;
  assert.equal(
    recovered.pools.find((x) => x.label === "Focus Points")!.current,
    2,
  );
  const alch = hero("Alchemist");
  assert.equal(alch.pools.find((x) => x.label === "Versatile vials")?.max, 6);
});
test("patron and bloodline use their actual trained skills and traditions", () => {
  const witch = hero("Witch", "Silence in Snow");
  assert.deepEqual(witch.progress!.origin!.classSkills, ["Nature"]);
  assert.equal(witch.familiar?.max, 5);
  assert.ok(witch.spells.some((x) => x.label === "Clinging Ice"));
  const sorc = hero("Sorcerer", "Angelic");
  assert.deepEqual(sorc.progress!.origin!.classSkills, [
    "Religion",
    "Diplomacy",
  ]);
  assert.ok(sorc.spells.some((x) => x.label === "Angelic Halo"));
});
test("vial recovery counts active exploration time, including partial ten-minute intervals", () => {
  const used = act(hero("Alchemist"), [
    { kind: "resource", label: "Versatile vials", delta: -5 },
  ]).state;
  const refreshed = act(used, [
    { kind: "advance", seconds: 400 },
    { kind: "mode", mode: "Encounter" },
    { kind: "advance", seconds: 600 },
    { kind: "mode", mode: "Exploration" },
    { kind: "advance", seconds: 201 },
  ]).state;
  assert.equal(
    refreshed.pools.find((x) => x.label === "Versatile vials")!.current,
    3,
  );
});
test("a spontaneous signature spell casts at the selected available rank and consumes that rank only", () => {
  let s = hero("Sorcerer", "Angelic");
  while (s.build.level < 5) s = nextLevel(s, propose(s));
  const index = s.spells.findIndex((x) => x.label === "Heal");
  assert.throws(() => act(s, [{ kind: "cast", index, rank: 2 }]), /signature/i);
  const marked = act(s, [{ kind: "signature", index }]).state;
  const next = act(marked, [{ kind: "cast", index, rank: 3 }]).state;
  assert.equal(
    next.pools.find((x) => x.label === "Sorcerer · Rank 3")!.current,
    2,
  );
  assert.equal(
    next.pools.find((x) => x.label === "Sorcerer · Rank 1")!.current,
    4,
  );
  assert.throws(() => act(marked, [{ kind: "cast", index, rank: 4 }]), /rank/i);
});
test("spell selections follow tradition, rank, preparation, and remaining capacity", async () => {
  const { planSpells } = await import("../packages/domain/spells.ts");
  const s = hero("Druid", "Leaf");
  const choices = planSpells(s, 1);
  assert.equal(choices.length, 2);
  const prepared = act(s, [
    { kind: "learn", rank: 1, labels: ["Heal", "Heal"] },
  ]).state;
  const index = prepared.spells.findIndex((x) => x.label === "Heal");
  assert.ok(prepared.spells[index].prepared);
  assert.throws(
    () => act(s, [{ kind: "learn", rank: 1, labels: ["Haste"] }]),
    /rank/i,
  );
  assert.throws(
    () => act(s, [{ kind: "learn", rank: 1, labels: ["Force Barrage"] }]),
    /tradition/i,
  );
  assert.throws(
    () => act(prepared, [{ kind: "learn", rank: 1, labels: ["Heal"] }]),
    /capacity/i,
  );
  assert.throws(() => act(prepared, [{ kind: "cast", index, rank: 2 }]));
});
test("a character can start with a repertoire and revise signature selections without regaining slots", async () => {
  const { suggestMagic } = await import("../packages/domain/spells.ts");
  for (const role of [
    "Wizard",
    "Bard",
    "Cleric",
    "Druid",
    "Sorcerer",
    "Witch",
    "Oracle",
  ]) {
    let s = hero(role);
    while (s.build.level < 20) s = nextLevel(s, propose(s));
    const ranks = suggestMagic(s);
    assert.ok(ranks.length >= 11, role);
    const built = act(s, [{ kind: "spellPlan", ranks }]).state;
    assert.ok(built.spells.filter((x) => x.rank === 0).length >= 5);
    assert.ok(built.spells.some((x) => x.rank === 10));
    assert.deepEqual(s.pools, built.pools);
    assert.throws(() => act(built, [{ kind: "spellPlan", ranks }]));
  }
});
test("class slots accept eligible dedications, enforcing attributes, class, entry feats and dedication lock", () => {
  const s = hero("Fighter");
  const step = propose(s);
  const choose = (label: string) =>
    nextLevel(s, { ...step, choices: { ...step.choices, Class: label } });
  assert.throws(() => choose("Wizard Dedication"), /Int|attribute/i);
  assert.throws(() => choose("Fighter Dedication"), /own class|same class/i);
  assert.throws(() => choose("Basic Wizard Spellcasting"), /level 4/i);
  let normal = choose("Lunge");
  normal = nextLevel(normal, propose(normal));
  const at4 = propose(normal);
  assert.throws(
    () =>
      nextLevel(normal, {
        ...at4,
        choices: { ...at4.choices, Class: "Basic Wizard Spellcasting" },
      }),
    /Dedication/i,
  );
  let r = choose("Rogue Dedication");
  assert.ok(r.progress!.skills.Thievery);
  r = nextLevel(r, propose(r));
  const fourth = propose(r);
  assert.throws(
    () =>
      nextLevel(r, {
        ...fourth,
        choices: { ...fourth.choices, Class: "Ranger Dedication" },
      }),
    /two|dedication/i,
  );
});
test("the optional Free Archetype slot coexists with the class feat and grows spell slots", () => {
  let s = assemble(
    { ...recommend({ name: "F", role: "Witch" }), freeArchetype: true },
    [],
  );
  const at = (archetype: string) => {
    const step = propose(s);
    assert.ok(step.choices.Class);
    s = nextLevel(s, {
      ...step,
      choices: { ...step.choices, Archetype: archetype },
    });
  };
  at("Wizard Dedication");
  s = nextLevel(s, propose(s));
  at("Basic Wizard Spellcasting");
  assert.equal(s.pools.find((x) => x.label === "Wizard · Rank 1")?.max, 1);
  s = act(s, [{ kind: "resource", label: "Wizard · Rank 1", delta: -1 }]).state;
  s = nextLevel(s, propose(s));
  at("Arcane School Spell");
  assert.equal(s.pools.find((x) => x.label === "Wizard · Rank 1")?.current, 0);
  assert.equal(s.pools.find((x) => x.label === "Wizard · Rank 2")?.max, 1);
});
test("thief finesse damage, flurry against hunted prey and armor check penalties are situational", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { skillCheck } = await import("../packages/domain/engine.ts");
  const rogue = act(hero("Rogue", "Thief"), [
    { kind: "shop", lines: [{ id: "Rapier", quantity: 1, mode: "list" }] },
    { kind: "equip", index: 0 },
  ]).state;
  assert.equal(strikes(rogue)[0].damage, "1d6 + 4 piercing");
  const ranger = hero("Ranger", "Flurry");
  assert.deepEqual(strikes(ranger, true)[0].attacks, [7, 5, 3]);
  assert.deepEqual(strikes(ranger)[0].attacks, [7, 3, -1]);
  const armored = act(rogue, [
    { kind: "shop", lines: [{ id: "Breastplate", quantity: 1, mode: "free" }] },
    { kind: "equip", index: 1 },
  ]).state;
  assert.equal(
    skillCheck(armored, "Stealth")!.total,
    skillCheck(rogue, "Stealth")!.total - 2,
  );
  assert.equal(
    skillCheck(armored, "Medicine")!.total,
    skillCheck(rogue, "Medicine")!.total,
  );
});
test("replacing a dedication spell feat removes the matching pools and protects assigned spells", () => {
  let s = assemble(
    recommend({ name: "W", role: "Witch", freeArchetype: true }),
    [],
  );
  for (const feat of ["Wizard Dedication", "", "Basic Wizard Spellcasting"]) {
    const step = propose(s);
    if (feat) step.choices.Archetype = feat;
    s = nextLevel(s, step);
  }
  const levels = structuredClone(s.progress!.journal.map((j) => j.selection!));
  levels[2].choices.Archetype = "Arcane School Spell";
  const edit = {
    reviewed: true as const,
    kind: "rebuild" as const,
    origin: s.progress!.origin!,
    levels,
  };
  const label = "Wizard · Rank 1";
  const changed = structuredClone(s);
  changed.pools.find((x) => x.label === label)!.max = 4;
  assert.throws(() => act(changed, [edit]), /custom pool/);
  const removed = act(s, [edit]).state;
  assert.equal(
    removed.pools.some((x) => x.label === label),
    false,
  );
  const restored = act(removed, [
    { ...edit, levels: s.progress!.journal.map((j) => j.selection!) },
  ]).state;
  assert.equal(restored.pools.find((x) => x.label === label)?.max, 1);
  const overfilled = structuredClone(removed);
  overfilled.spells.push(
    ...["Fear", "Grease"].map((labelSpell) => ({
      label: labelSpell,
      rank: 1,
      cost: label,
      source: "Wizard",
      prepared: true,
    })),
  );
  assert.throws(
    () =>
      act(overfilled, [
        { ...edit, levels: s.progress!.journal.map((j) => j.selection!) },
      ]),
    /assigned/,
  );
  s.spells.push({
    label: "Fear",
    rank: 1,
    cost: label,
    source: "Wizard",
    prepared: true,
  });
  assert.throws(() => act(s, [edit]), /assigned/);
});
test("expanded roster has distinct training, attack, defense and spell tracks", async () => {
  const { casting, slotsAt } = await import("../packages/domain/builder.ts");
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { suggestions, outfit } =
    await import("../packages/domain/starting.ts");
  const { spellChoices } = await import("../packages/domain/spells.ts");
  assert.equal(Object.keys(classes).length, 29);
  function at(role: string, level: number) {
    let s = hero(role);
    while (s.build.level < level) s = nextLevel(s, propose(s));
    return s;
  }
  for (const role of Object.keys(classes)) {
    const s = hero(role);
    const gear = suggestions(s.progress!.origin!);
    const dressed = outfit(s, {
      funds: "base",
      purchases: gear.map((x) => x.label),
    });
    assert.ok(dressed.copper >= 0, role);
    if (role === "Gunslinger") assert.equal(strikes(dressed)[0].attacks[0], 9);
  }
  const magus = at("Magus", 9);
  assert.equal(
    casting("Magus", magus.progress!, 9).spell,
    13 + magus.progress!.attributes.Int,
  );
  assert.equal(slotsAt("Magus", 20).length, 9);
  assert.equal(slotsAt("Summoner", 5).join(","), "2,2,1");
  assert.equal(at("Inventor", 15).progress!.skills.Crafting, 4);
  assert.equal(at("Commander", 3).progress!.skills["Warfare Lore"], 2);
  assert.equal(at("Thaumaturge", 7).progress!.skills["Esoteric Lore"], 3);
  const psychic = at("Psychic", 5);
  assert.equal(psychic.pools.find((x) => x.label === "Focus Points")?.max, 3);
  assert.equal(spellChoices(psychic, 0).capacity, 3);
  const necro = at("Necromancer", 15);
  assert.equal(necro.progress!.skills["Undead Lore"], 4);
  assert.equal(necro.pools.find((x) => x.label === "Focus Points")?.max, 2);
  const animist = at("Animist", 19);
  assert.equal(
    animist.pools.find((x) => x.label === "Apparition · Rank 10")?.max,
    1,
  );
  assert.equal(
    animist.pools.find((x) => x.label === "Apparition · Rank 8")?.max,
    2,
  );
  assert.equal(
    animist.pools.find((x) => x.label === "Animist · Rank 10"),
    undefined,
  );
});

test("a class Lore overlap grants a replacement skill", () => {
  const a = hero("Commander");
  const b = assemble(
    recommend({ role: "Commander", background: "Warrior", name: "B" }),
    [],
  );
  assert.equal(b.progress!.skills["Warfare Lore"], 1);
  assert.equal(
    Object.keys(b.progress!.skills).length - b.progress!.attributes.Int,
    Object.keys(a.progress!.skills).length - a.progress!.attributes.Int,
  );
});
test("class decisions follow their level, with distinct choices and dependent options", () => {
  const initial = recommend({ role: "Thaumaturge", name: "Agate" });
  let s = assemble(initial, []);
  while (s.build.level < 5) s = nextLevel(s, propose(s));
  assert.ok(s.progress!.journal[3].selection!.features?.["Second implement"]);
  assert.notEqual(
    s.progress!.journal[3].selection!.features?.["Second implement"],
    initial.path,
  );
  const animist = recommend({ role: "Animist", name: "Val" });
  const base = assemble(animist, []);
  assert.ok(
    base.spells.some(
      (x) => x.label === "Garden of Healing" && x.cost === "Focus Points",
    ),
  );
  assert.throws(
    () =>
      assemble(
        {
          ...animist,
          features: {
            ...animist.features,
            "Second apparition": animist.features!["Primary apparition"],
          },
        },
        [],
      ),
    /apparition/,
  );
  const kin = recommend({ role: "Kineticist", path: "Fire", name: "Coal" });
  assert.equal(kin.features?.["First impulse"], "Flying Flame");
  assert.throws(
    () =>
      assemble(
        {
          ...kin,
          features: { ...kin.features, "First impulse": "Four Winds" },
        },
        [],
      ),
    /impulse/,
  );
  const psi = recommend({ role: "Psychic", key: "Cha", name: "Ripple" });
  assert.equal(psi.features?.["Subconscious mind"], "Emotional Acceptance");
});
test("firearm purchases, crossbow precision and trained ranks use the equipped weapon", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  let s = hero("Gunslinger");
  s = act(s, [
    {
      kind: "shop",
      lines: [
        { id: "Dueling pistol", mode: "list", quantity: 1 },
        { id: "Firearm rounds", mode: "list", quantity: 1 },
      ],
    },
    { kind: "equip", index: 0 },
  ]).state;
  assert.equal(s.copper, 290);
  assert.equal(s.items[1].quantity, 10);
  assert.equal(strikes(s)[0].attacks[0], 9);
  assert.match(strikes(s)[0].damage, /1d4 precision/);
  assert.doesNotMatch(strikes(s)[1].damage, /precision/);
});
test("psychic psi cantrips and mind spells do not use ordinary repertoire space", async () => {
  const { spellChoices } = await import("../packages/domain/spells.ts");
  let s = hero("Psychic", "The Oscillating Wave");
  assert.equal(spellChoices(s, 0).remaining, 3);
  assert.equal(spellChoices(s, 1).remaining, 1);
  assert.ok(s.spells.some((x) => x.label === "Thermal Stasis"));
  while (s.build.level < 6) s = nextLevel(s, propose(s));
  assert.ok(s.spells.some((x) => x.label === "Entropic Wheel"));
  assert.ok(
    s.spells.some(
      (x) =>
        x.label === "Fireball" && x.rank === 3 && x.cost === "Psychic · Rank 3",
    ),
  );
});
test("the editor and server agree about path and chained feat restrictions", () => {
  let s = hero("Inventor", "Construct");
  const step = propose(s);
  assert.throws(
    () =>
      nextLevel(s, {
        ...step,
        choices: { ...step.choices, Class: "Collapse Armor" },
      }),
    /Armor innovation/i,
  );
  s = hero("Magus", "Inexorable Iron");
  while (s.build.level < 3) s = nextLevel(s, propose(s));
  const at4 = propose(s);
  assert.throws(
    () =>
      nextLevel(s, {
        ...at4,
        choices: { ...at4.choices, Class: "Distracting Spellstrike" },
      }),
    /Laughing Shadow/,
  );
  const armor = hero("Inventor", "Armor");
  assert.doesNotThrow(() =>
    nextLevel(armor, {
      ...step,
      choices: { ...step.choices, Class: "Collapse Armor" },
    }),
  );
});

test("a Warrior muse Bard cannot select Cantrip Expansion in two slots at level 16", () => {
  let s = assemble(
    recommend({
      name: "Chorus",
      role: "Bard",
      ancestry: "Halfling",
      path: "Warrior",
      freeArchetype: true,
    }),
    [],
  );
  while (s.build.level < 20) s = nextLevel(s, propose(s));
  assert.ok(
    s.progress!.feats.filter((x) => x.label.endsWith("Cantrip Expansion"))
      .length <= 1,
  );
});
test("individual spell entry cannot bypass a tracked rank or preparation limit", () => {
  const cleric = hero("Cleric");
  const spell = {
    label: "Heal",
    source: "Cleric",
    cost: "Cleric · Rank 1",
    rank: 1,
  };
  assert.throws(
    () => act(cleric, [{ kind: "spell", spell: { ...spell, rank: 2 } }]),
    /rank/i,
  );
  assert.throws(() => act(cleric, [{ kind: "spell", spell }]), /prepar/i);
  const bard = hero("Bard");
  const song = {
    kind: "spell" as const,
    spell: { label: "Soothe", source: "Bard", cost: "Bard · Rank 1", rank: 1 },
  };
  assert.throws(() => act(bard, [song, song]), /distinct|duplicate|known/i);
});
test("only a psychic psi cantrip can spend a focus point for an amp", () => {
  const psi = hero("Psychic");
  const index = psi.spells.findIndex((x) => x.label === "Telekinetic Rend");
  const amplified = act(psi, [{ kind: "cast", index, amp: true }]).state;
  assert.equal(
    amplified.pools.find((x) => x.label === "Focus Points")!.current,
    1,
  );
  assert.throws(
    () =>
      act(psi, [
        {
          kind: "cast",
          index: psi.spells.findIndex((x) => x.rank === 1),
          amp: true,
        },
      ]),
    /psi cantrip/,
  );
});
test("Canny Acumen, Armor and Weapon Proficiency and Untrained Improvisation use their own rank schedules", async () => {
  const { training, suggestedFeats } =
    await import("../packages/domain/builder.ts");
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { skillCheck } = await import("../packages/domain/engine.ts");
  const at3 = (feat: string) => {
    let s = hero("Wizard");
    s = nextLevel(s, propose(s));
    const d = propose(s);
    return nextLevel(s, { ...d, choices: { ...d.choices, General: feat } });
  };
  const w = at3("Canny Acumen (Fortitude)");
  assert.equal(training("Wizard", w.progress!, 3, 1), 2);
  assert.equal(training("Wizard", w.progress!, 17, 1), 3);
  const gear = (feat: string) =>
    act(at3(feat), [
      {
        kind: "shop",
        lines: [
          { id: "Leather armor", mode: "list", quantity: 1 },
          { id: "Rapier", mode: "list", quantity: 1 },
        ],
      },
      { kind: "equip", index: 0 },
      { kind: "equip", index: 1 },
    ]).state;
  assert.equal(gear("Armor Proficiency").build.AC, gear("Fleet").build.AC! + 5);
  assert.equal(strikes(gear("Weapon Proficiency"))[0].rank, 1);
  const untrained = at3("Untrained Improvisation");
  assert.equal(
    skillCheck(untrained, "Opera Lore")!.base,
    untrained.progress!.attributes.Int + 1,
  );
  assert.ok(
    !suggestedFeats("Bonus general", "Wizard", "Human", 1).includes(
      "Untrained Improvisation",
    ),
  );
});
test("Incredible Initiative only affects initiative and can use a different skill", async () => {
  const { initiative, skillCheck, stats } =
    await import("../packages/domain/engine.ts");
  let s = hero("Fighter");
  s = nextLevel(s, propose(s));
  const step = propose(s);
  s = nextLevel(s, {
    ...step,
    choices: { ...step.choices, General: "Incredible Initiative" },
  });
  assert.equal(
    initiative(s, "Perception")?.total,
    stats(s, "Perception").total! + 2,
  );
  assert.equal(
    initiative(s, "Stealth")?.total,
    skillCheck(s, "Stealth")!.total + 2,
  );
  assert.equal(initiative(s, "Bad skill"), null);
});

test("Advancement rejects invented archetypes and invalid signature or spell selections", async () => {
  const { learn, toggleSignature, magicChoices } =
    await import("../packages/domain/spells.ts");
  const s = assemble(
    recommend({ name: "Asha", role: "Fighter", freeArchetype: true }),
    [],
  );
  const step = propose(s);
  step.choices.Archetype = "Imaginary Dedication";
  assert.throws(() => nextLevel(s, step), /archetype/i);
  assert.throws(() => learn(s, 1, ["Heal"], () => {}), /spellcaster/);
  assert.throws(
    () =>
      toggleSignature(
        s,
        { label: "Heal", source: "Manual", rank: 1, cost: null },
        () => {},
      ),
    /spontaneous/,
  );
  const wizard = hero("Wizard");
  assert.ok(magicChoices(wizard, { rank: 1, labels: [] }).options.length);
});
test("Changing investigator methodology removes the former daily vials", async () => {
  const old = hero("Investigator", "Alchemical Sciences");
  const newBuild = recommend({
    name: "Test",
    role: "Investigator",
    path: "Empiricism",
    reviewed: true,
  });
  const result = act(old, [
    { kind: "rebuild", reviewed: true, levels: [], origin: newBuild },
  ]);
  assert.ok(old.pools.some((x) => x.label === "Versatile vials"));
  assert.ok(!result.state.pools.some((x) => x.label === "Versatile vials"));
});
