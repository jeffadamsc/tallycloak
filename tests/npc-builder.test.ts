import assert from "node:assert/strict";
import { test } from "node:test";
import { ancestries, classes } from "../packages/content/creation.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import {
  adjustNpc,
  maxNpcActions,
  npcSchema,
  type Npc,
} from "../packages/domain/npcs.ts";

const spell = (npc: Npc, label: string) =>
  npc.actions.find((a) => a.spell === label)!;

test("Each PC class yields independent editable cards at both ends of the advancement track", () => {
  for (const role of Object.keys(classes)) {
    const first = createClassNpc({ role }, 1, "first");
    const last = createClassNpc({ role, automaticBonus: true }, 20, "last");
    assert.equal(last.level, 20);
    assert.equal(last.art, role.toLowerCase());
    assert.equal(first.art, last.art);
    assert.ok(last.hp > first.hp && last.ac > first.ac, role);
    assert.ok(last.actions.length <= maxNpcActions);
    assert.equal(
      new Set(last.actions.map((a) => a.id)).size,
      last.actions.length,
    );
    assert.ok(last.actions[0].attack && last.actions[0].damage, role);
    assert.match(last.notes, /Feats · /);
    assert.match(last.notes, /Gear · /);
    assert.deepEqual(npcSchema.parse(JSON.parse(JSON.stringify(last))), last);
    for (const key of [
      "build",
      "items",
      "progress",
      "pools",
      "spells",
      "xp",
      "portrait",
      "owner",
    ])
      assert.ok(!(key in last));
    if (classes[role].slots)
      assert.ok(last.spellDC && last.actions.some((a) => a.spell), role);
  }
});

test("The class card uses the equipped advanced build including armor, feats, sensors and class training", () => {
  const fighter = createClassNpc(
    { role: "Fighter", ancestry: "Dwarf", automaticBonus: true },
    7,
    "gate",
  );
  assert.deepEqual(
    [
      fighter.ac,
      fighter.hp,
      fighter.speed,
      fighter.perception,
      fighter.fortitude,
      fighter.reflex,
      fighter.will,
    ],
    [25, 108, 25, 17, 14, 14, 14],
  );
  assert.equal(fighter.toughness, true);
  assert.equal(fighter.senses, "Darkvision");
  assert.ok(
    fighter.skills.some((x) => x.name === "Athletics" && x.modifier > 10),
  );
  assert.match(fighter.notes, /Breastplate, Steel shield/);
  assert.equal(fighter.actions[0].name, "Longsword");
  assert.equal(fighter.actions[0].attack, 18);
  assert.equal(fighter.actions[0].damage, "2d8 + 7");
  assert.ok(
    fighter.actions.some(
      (a) => a.name === "Reactive Strike" && a.cost === "reaction",
    ),
  );
  const standard = createClassNpc(
    { role: "Fighter", ancestry: "Dwarf" },
    7,
    "gate",
  );
  assert.match(standard.notes, /Choose permanent items/);
  assert.equal(standard.actions[0].attack, 17);
  const pwl = createClassNpc(
    { role: "Fighter", ancestry: "Dwarf", withoutLevel: true },
    7,
    "gate",
  );
  assert.equal(pwl.hp, standard.hp);
  assert.equal(pwl.ac, standard.ac - 7);
  assert.equal(pwl.actions[0].attack, 10);
});

test("Guns, bows, thrown weapons and finesse damage keep different attack and ammunition rules", () => {
  const gun = createClassNpc(
    { role: "Gunslinger", path: "Pistolero", ancestry: "Merfolk" },
    7,
    "gun",
  );
  assert.equal(gun.swimSpeed, 25);
  assert.equal(gun.ammo, 10);
  assert.equal(gun.actions[0].ammunition, true);
  assert.match(gun.actions[0].effect, /Reload 1.*precision/);
  const thrown = gun.actions.find((a) => a.name === "Dagger (thrown)")!;
  assert.deepEqual(
    [
      thrown.range,
      thrown.ammunition,
      thrown.dexterityAttack,
      thrown.strengthDamage,
    ],
    [10, false, true, true],
  );
  const bow = createClassNpc({ role: "Ranger", key: "Dex" }, 1, "bow");
  assert.equal(bow.actions[0].range, 60);
  assert.equal(bow.ammo, 10);
  const rogue = createClassNpc({ role: "Rogue" }, 5, "thief");
  assert.equal(rogue.actions[0].strengthDamage, false);
  assert.match(rogue.actions[0].effect, /off-guard.*2d6 precision/);
});

test("Prepared spells, focus spells, attacks and heightened cantrips use each spell’s casting statistics", () => {
  const wizard = createClassNpc({ role: "Wizard", ancestry: "Elf" }, 5, "mage");
  assert.equal(wizard.resistances, "Cold 2");
  assert.equal(wizard.spellAttack, 11);
  assert.equal(wizard.spellDC, 21);
  const fire = spell(wizard, "Fireball");
  assert.deepEqual(
    [
      fire.rank,
      fire.cost,
      fire.dc,
      fire.save,
      fire.basic,
      fire.area,
      fire.range,
      fire.damage,
      fire.damageType,
      fire.uses,
      fire.pool,
    ],
    [3, 2, 21, "Reflex", true, true, 500, "6d6", "fire", 1, undefined],
  );
  const arc = spell(wizard, "Electric Arc");
  assert.deepEqual(
    [arc.rank, arc.damage, arc.uses, arc.area],
    [3, "4d4", undefined, false],
  );
  assert.equal(spell(wizard, "Telekinetic Projectile").attack, 11);
  assert.equal(spell(wizard, "Force Bolt").pool, "Focus Points");
  assert.match(wizard.notes, /Resolve separately.*Read Aura/);
  const elite = adjustNpc(wizard, "elite");
  assert.equal(elite.spellAttack, 13);
  assert.equal(elite.spellDC, 23);
  assert.equal(spell(elite, "Fireball").damage, "6d6+4");
});

test("Repertoires, prepared healing and divine fonts have separate uses", () => {
  const bard = createClassNpc({ role: "Bard", ancestry: "Leshy" }, 9, "bard");
  assert.equal(bard.traits, "Leshy, plant");
  const soothe = spell(bard, "Soothe");
  assert.equal(soothe.pool, "Bard · Rank 1");
  assert.equal(spell(bard, "Fear").pool, soothe.pool);
  assert.equal(soothe.uses, 3);
  assert.equal(soothe.healing, true);
  assert.equal(spell(adjustNpc(bard, "weak"), "Soothe").damage, soothe.damage);
  const cleric = createClassNpc(
    { role: "Cleric", path: "Warpriest" },
    5,
    "priest",
  );
  assert.equal(cleric.role, "magical striker");
  const heal = spell(cleric, "Heal");
  assert.deepEqual(
    [heal.rank, heal.pool, heal.uses, heal.dc, heal.cost, heal.damage],
    [3, "Divine font", 5, 21, 2, "3d8+24"],
  );
  assert.ok(
    cleric.actions.some((a) => a.spell === "Heal" && a.uses === 1 && !a.pool),
  );
  const harm = spell(
    createClassNpc({ role: "Cleric", font: "Harm" }, 5, "priest"),
    "Harm",
  );
  assert.deepEqual([harm.damage, harm.save, harm.dc], ["3d8", "Fortitude", 21]);
  soothe.uses = 1;
  assert.equal(npcSchema.safeParse(bard).success, false);
});

test("Bomb preparations and kinetic impulses bring their own costs and prompts", () => {
  const alchemist = createClassNpc({ role: "Alchemist" }, 15, "bombs");
  const fire = alchemist.actions.find(
    (a) => a.name === "Alchemist’s fire (greater)",
  )!;
  assert.deepEqual(
    [fire.cost, fire.damageType, fire.uses, fire.ammunition],
    [1, "fire", 9, false],
  );
  const kineticist = createClassNpc(
    { role: "Kineticist", path: "Fire" },
    7,
    "blast",
  );
  assert.ok(
    kineticist.actions.some(
      (a) => a.cost === 1 && /Impulse attack.*2d6 fire/.test(a.effect),
    ),
  );
  const high = createClassNpc({ role: "Oracle" }, 20, "oracle");
  assert.ok(high.actions.length > 40);
  assert.ok(high.actions.some((a) => a.rank === 10));
});

test("Reject invalid combinations before attempting progression", () => {
  for (const level of [0, 21, 3.5])
    assert.throws(
      () => createClassNpc({ role: "Fighter" }, level, "id"),
      /level/,
    );
  assert.throws(
    () => createClassNpc({ role: "constructor" }, 1, "id"),
    /class/,
  );
  assert.throws(
    () => createClassNpc({ role: "Rogue", path: "Thief", key: "Str" }, 1, "id"),
    /attribute/,
  );
  assert.throws(
    () => createClassNpc({ role: "Cleric", path: "Fury" }, 1, "id"),
    /path/,
  );
});

test("PC-based NPCs keep ancestry and class artwork when named by the GM", () => {
  for (const ancestry of Object.keys(ancestries)) {
    const card = createClassNpc({ ancestry, role: "Fighter" }, 1, "soldier");
    card.name = "Reed";
    assert.equal(
      card.art,
      ancestry === "Human" ? "fighter" : ancestry.toLowerCase(),
    );
  }
  assert.equal(
    createClassNpc({ role: "Cleric", path: "Warpriest" }, 1, "priest").art,
    "warpriest",
  );
});
