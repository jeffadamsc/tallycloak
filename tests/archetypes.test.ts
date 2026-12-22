import { test } from "node:test";
import assert from "node:assert/strict";
import { classes } from "../packages/content/creation.ts";
import {
  archetypes,
  archetypeEntry,
  dedicationOptions,
  unavailableDedications,
} from "../packages/domain/archetypes.ts";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { companions, sheet } from "../packages/domain/companions.ts";
import type { State } from "../packages/domain/model.ts";
function hero(role = "Fighter") {
  return assemble(recommend({ role, name: "Sage", freeArchetype: true }), []);
}
function take(s: State, label: string) {
  const d = propose(s);
  d.choices.Archetype = label;
  return nextLevel(s, d);
}
test("every guided role has a dedication and avoids self-dedication", () => {
  for (const role of Object.keys(classes)) {
    const s = hero(role);
    assert.ok(
      archetypes.some((x) => x.role === role),
      role,
    );
    assert.ok(
      !dedicationOptions(role, s.progress!, 2).includes(role + " Dedication"),
    );
  }
  const s = hero();
  assert.ok(
    dedicationOptions("Fighter", s.progress!, 2).includes(
      "Exemplar Dedication",
    ),
  );
  assert.throws(() => take(s, "Necromancer Dedication"), /Int/);
});
test("Medic guidance distinguishes prior training, missing feats and an existing dedication", () => {
  const p = hero().progress!;
  const why = () =>
    unavailableDedications("Fighter", p, 2).find(
      (x) => x.name === "Medic Dedication",
    )?.reason;
  p.skills.Medicine = 0;
  assert.match(
    why()!,
    /Need training in Medicine.*Need Battle Medicine before level 2/,
  );
  p.skills.Medicine = 1;
  assert.match(why()!, /Trained in Medicine.*Need Battle Medicine/);
  p.feats.push({ level: 1, kind: "Skill", label: "Battle Medicine" });
  assert.equal(why(), undefined);
  assert.ok(dedicationOptions("Fighter", p, 2).includes("Medic Dedication"));
  p.feats.push({ level: 2, kind: "Archetype", label: "Acrobat Dedication" });
  assert.match(why()!, /Take two more feats from Acrobat/);
});
test("medic requires Battle Medicine and promotes Medicine, then allows Doctor’s Visitation", () => {
  let s = hero();
  s.progress!.skills.Medicine = 1;
  const d = propose(s);
  d.choices.Archetype = "Medic Dedication";
  d.choices.Skill = "Cat Fall";
  s.progress!.skills.Acrobatics = 1;
  assert.throws(() => nextLevel(s, d), /Battle Medicine/);
  s.progress!.feats.push({ level: 1, kind: "Skill", label: "Battle Medicine" });
  s = nextLevel(s, d);
  assert.equal(s.progress!.skills.Medicine, 2);
  s = nextLevel(s, propose(s));
  assert.ok(archetypeEntry("Doctor’s Visitation"));
  s = take(s, "Doctor’s Visitation");
  assert.equal(s.build.level, 4);
});
test("Blessed One focus, Acrobat scaling and Beastmaster growth update the sheet", () => {
  const blessed = take(hero(), "Blessed One Dedication");
  assert.ok(blessed.spells.some((x) => x.label === "Lay on Hands"));
  const s = hero();
  s.progress!.skills.Acrobatics = 1;
  let acro = take(s, "Acrobat Dedication");
  while (acro.build.level < 15) acro = nextLevel(acro, propose(acro));
  assert.equal(acro.progress!.skills.Acrobatics, 4);
  s.progress!.skills.Nature = 1;
  let ranger = take(s, "Beastmaster Dedication");
  ranger = nextLevel(ranger, propose(ranger));
  ranger = take(ranger, "Mature Beastmaster Companion");
  assert.equal(sheet(ranger, companions(ranger)[0]).stage, "Mature · Wolf");
});

test("Dedication spellcasting uses the chosen tradition skill and Blessed Spell requires slots", async () => {
  const { validateArchetype } =
    await import("../packages/domain/archetypes.ts");
  const s = hero();
  const p = s.progress!;
  const choice = propose(s);
  choice.choices.Archetype = "Witch Dedication";
  choice.dedicationSkills = ["Nature"];
  p.journal.push({ level: 2, selection: choice } as (typeof p.journal)[number]);
  for (const label of ["Witch Dedication", "Basic Witch Spellcasting"])
    p.feats.push({ level: 4, kind: "Archetype", label });
  p.skills.Nature = 2;
  p.skills.Arcana = 3;
  const check = () =>
    validateArchetype("Expert Witch Spellcasting", "Fighter", p, 12);
  assert.throws(check, /master in Nature/);
  p.skills.Nature = 3;
  assert.ok(check());
  p.feats = p.feats.filter((x) => x.kind !== "Archetype");
  for (const label of ["Blessed One Dedication", "Mercy"])
    p.feats.push({ level: 6, kind: "Archetype", label });
  assert.throws(
    () => validateArchetype("Blessed Spell", "Fighter", p, 8),
    /spell slots/,
  );
  assert.ok(validateArchetype("Blessed Spell", "Wizard", p, 8));
});
test("Beastmaster grants Heal Animal once and armor dedications alter proficiency by prior training", async () => {
  const { levelStats } = await import("../packages/domain/builder.ts");
  const { grants } = await import("../packages/domain/grants.ts");
  const s = hero();
  s.progress!.skills.Nature = 1;
  const second = take(s, "Beastmaster Dedication");
  const fourth = take(nextLevel(second, propose(second)), "Heal Animal");
  grants(fourth);
  assert.equal(
    fourth.spells.filter((x) => x.label === "Heal Animal").length,
    1,
  );
  for (const [role, armor, feat] of [
    ["Wizard", "Breastplate", "Champion Dedication"],
    ["Ranger", "Full plate", "Guardian Dedication"],
  ]) {
    const a = hero(role);
    a.items.push({
      category: "Armor",
      stockId: armor,
      label: armor,
      quantity: 1,
      equipped: true,
    });
    const p = a.progress!;
    const ac = levelStats(a, p, 2).AC;
    p.feats.push({ kind: "Archetype", label: feat, level: 2 });
    assert.equal(levelStats(a, p, 2).AC, ac + 4);
  }
});

test("Dedication grants constrain choices, promote Marshal training and restrict Commander replacements to Lore", async () => {
  const { grantOptions, grantDedication } =
    await import("../packages/domain/archetypes.ts");
  const p = hero().progress!;
  p.skills.Warfare = 0;
  p.skills["Warfare Lore"] = 1;
  p.skills.Diplomacy = 1;
  const [field] = grantOptions(
    archetypeEntry("Commander Dedication")!.path,
    p.skills,
    [],
  );
  assert.ok(field.choices.length > 1);
  assert.ok(
    field.choices.every((x) => x.endsWith(" Lore") && x !== "Warfare Lore"),
  );
  assert.throws(
    () => grantDedication(p, "Marshal Dedication", [], () => {}),
    /Complete/,
  );
  assert.throws(
    () => grantDedication(p, "Marshal Dedication", ["Acrobatics"], () => {}),
    /eligible/,
  );
  grantDedication(p, "Marshal Dedication", ["Diplomacy"], () => {});
  assert.equal(p.skills.Diplomacy, 2);
});
test("Advanced archetype features enforce prior feats, skill ranks and class HP limits", async () => {
  const { validateArchetype, applyArchetypeRanks, resilience } =
    await import("../packages/domain/archetypes.ts");
  const p = hero().progress!;
  p.skills = { Crafting: 1 };
  const requireFeat = (name: string) => {
    const e = archetypeEntry(name)!;
    p.feats = [{ label: e.requires!, level: 2, kind: "Archetype" }];
    return () => validateArchetype(name, "Cleric", p, 20);
  };
  for (const [feat, reason] of [
    ["Incredible Mount", /Impressive Mount/],
    ["Born in the Saddle", /Nature/],
    ["Shoving Sweep", /expert Athletics/],
    ["Resuscitate", /legendary Medicine/],
    ["Voluminous Vials", /Crafting/],
    ["Alchemical Power", /Crafting/],
    ["Skill Mastery", /expert skill/],
    ["Fighter Resiliency", /Class HP/],
    ["Expert Animist Spellcasting", /master in Religion/],
    ["Master Sorcerer Spellcasting", /legendary in Arcana/],
  ] as const)
    assert.throws(requireFeat(feat), reason, feat);
  const expert = requireFeat("Expert Sorcerer Spellcasting");
  p.journal = [
    { level: 2, details: "Old entry" },
    {
      level: 4,
      details: "Dedication",
      selection: {
        ...propose(hero()),
        choices: { Class: "Sorcerer Dedication" },
        dedicationSkills: ["Occultism", "Nature"],
      },
    },
  ];
  assert.throws(expert, /master in Occultism/);
  p.skills.Occultism = 3;
  assert.ok(expert());
  for (const name of [
    "Evasiveness (Rogue)",
    "Juggernaut’s Fortitude",
    "Master Spotter",
  ]) {
    requireFeat(name);
    assert.throws(
      () => validateArchetype(name, "Custom", p, 20),
      /expert proficiency/,
    );
  }
  p.feats = [
    "Brilliant Crafter",
    "Acrobat Dedication",
    "Fighter Dedication",
    "Fighter Resiliency",
  ].map((label) => ({ label, kind: "Archetype", level: 4 }));
  for (const [level, rank] of [
    [4, 2],
    [7, 3],
    [15, 4],
  ]) {
    applyArchetypeRanks(p, level);
    assert.equal(p.skills.Crafting, rank);
    assert.equal(p.skills.Acrobatics, rank);
  }
  assert.equal(resilience(p, 2), 3);
  p.origin!.freeArchetype = false;
  assert.equal(resilience(p, 2), 6);
});
test("Apparition Magic grants breadth in earlier Animist spell ranks only", async () => {
  const { archetypeCasting } = await import("../packages/domain/archetypes.ts");
  const s = hero();
  s.build.level = 8;
  s.progress!.feats.push(
    ...["Basic Animist Spellcasting", "Apparition Magic"].map((label) => ({
      label,
      kind: "Archetype",
      level: 8,
    })),
  );
  archetypeCasting(s, () => {});
  assert.deepEqual(
    s.pools
      .filter((x) => x.label.startsWith("Animist · Rank "))
      .map((x) => x.max),
    [2, 1, 1],
  );
});
