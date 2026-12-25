import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  secondClass,
} from "../packages/domain/planner.ts";
import { stock } from "../packages/content/gear.ts";
import { classes } from "../packages/content/creation.ts";
import { rollRange } from "../packages/domain/dice.ts";
import { rangerPrecision } from "../packages/domain/weapon-traits.ts";
import { strikes, specialization, rankAt } from "../packages/domain/strikes.ts";

const create = (role: string) =>
  assemble(recommend({ role, name: "Rowan" }), []);

test("Weapon specialization checks the Guardian's later unlocks and the Runesmith's striking rune", () => {
  assert.equal(specialization("Guardian", 10, 2, 1), 0);
  assert.equal(specialization("Guardian", 11, 2, 1), 2);
  assert.equal(specialization("Guardian", 16, 3, 2), 3);
  assert.equal(specialization("Guardian", 17, 3, 2), 6);
  for (const [tier, damage] of [0, 2, 3, 4].entries()) {
    assert.equal(specialization("Runesmith", 6, 2, tier), 0);
    assert.equal(specialization("Runesmith", 7, 2, tier), damage);
    assert.equal(specialization("Runesmith", 15, 3, tier), 2 * damage);
  }
});

test("Simple weapon proficiency advances with class and doctrine", () => {
  const simple = { group: "Crossbow", simple: true };
  for (const [role, path, expert, master] of [
    ["Monk", "", 5, 13],
    ["Alchemist", "", 7, 15],
    ["Cleric", "Warpriest", 7, 21],
    ["Cleric", "Cloistered Cleric", 11, 21],
    ["Wizard", "", 11, 21],
  ] as const) {
    const s = create(role);
    if (path) s.progress!.path = path;
    for (let level = 1; level <= 20; level++) {
      s.build.level = level;
      assert.equal(
        rankAt(s, simple, false),
        level < expert ? 1 : level < master ? 2 : 3,
        role + " " + path + " " + level,
      );
    }
  }
  assert.match(strikes(create("Monk"))[0].damage, /^1d6/);
});

test("An Exemplar's spirit damage is distinct from the staff die, and unknown weapon profiles cannot invent a Strike", () => {
  const s = create("Exemplar");
  s.build.level = 7;
  s.items = [
    { label: "Unknown", category: "Weapons", quantity: 1, equipped: true },
    {
      label: "Staff of healing",
      category: "Staves",
      quantity: 1,
      equipped: true,
    },
  ];
  const attacks = strikes(s);
  assert.deepEqual(
    attacks.map((x) => x.name),
    ["Staff of healing", "Fist"],
  );
  assert.match(attacks[0].damage, /bludgeoning \+ 2 spirit$/);
  assert.equal(attacks[0].damageBase, s.progress!.attributes.Str);
  assert.equal(attacks[0].itemIndex, 1);
  assert.deepEqual(strikes({ ...s, progress: undefined }), []);
});

test("A second class applies its unarmed proficiency to horns and its weapon proficiency to equipped weapons", () => {
  const s = assemble(
    recommend({
      name: "Kestrel",
      ancestry: "Human",
      heritage: "Hungerseed",
      role: "Wizard",
      dual: secondClass("Fighter"),
    }),
    [],
  );
  s.items.push({
    label: "Longsword",
    category: "Weapons",
    quantity: 1,
    equipped: true,
  });
  const attacks = strikes(s);
  assert.deepEqual(
    attacks.map((a) => [a.name, a.weapon, a.rank]),
    [
      ["Longsword", true, 2],
      ["Fist", false, 2],
      ["Horns", false, 2],
    ],
  );
});

function wield(
  label: string,
  role = "Fighter",
  level = 1,
  runes: string[] = [],
) {
  const s = create(role);
  s.build.level = level;
  s.items = [
    { label, category: "Weapons", quantity: 1, equipped: true, runes },
  ];
  Object.assign(s.progress!.attributes, { Str: 2, Dex: 4 });
  return s;
}

test("Range penalties stack with MAP. Hunt Prey waives the second increment only and six is the limit", () => {
  const s = wield("Longbow", "Ranger");
  s.progress!.path = "Precision";
  const base = strikes(s)[0].attacks;
  for (const [distance, normal, hunted] of [
    [30, -2, -2],
    [31, 0, 0],
    [100, 0, 0],
    [101, -2, 0],
    [200, -2, 0],
    [201, -4, -4],
    [600, -10, -10],
  ]) {
    for (const prey of [true, false]) {
      const a = strikes(s, prey, { distance })[0];
      assert.deepEqual(
        a.attacks,
        base.map((n) => n + (prey ? hunted : normal)),
        String(distance),
      );
    }
  }
  assert.ok(strikes(s, false, { distance: 601 })[0].outOfRange);
  assert.equal(strikes(s, false, { distance: 600 })[0].outOfRange, false);
});

test("Thrown melee weapons switch to ranged Dexterity with Strength damage, and keep their own sneak eligibility", () => {
  const s = wield("Dagger", "Rogue");
  s.progress!.path = "Thief";
  const melee = strikes(s)[0];
  const thrown = strikes(s, false, { thrown: true, offGuard: true })[0];
  assert.equal(melee.damageBase, 4);
  assert.equal(thrown.damageBase, 2);
  assert.equal(thrown.range, 10);
  assert.equal(thrown.attr, "Dex");
  assert.equal(thrown.formula, "1d4 + 2 + 1d6");
  s.items[0].label = "Spear";
  assert.equal(strikes(s)[0].attr, "Str");
  assert.equal(
    strikes(s, false, { thrown: true, offGuard: true })[0].formula,
    "1d6 + 2",
  );
  s.items[0].label = "Javelin";
  assert.equal(
    strikes(s, false, { offGuard: true })[0].formula,
    "1d6 + 2 + 1d6",
  );
});

test("Fatal upgrades all weapon dice before doubling, then adds one die. Deadly scales separately", () => {
  const s = wield("Greatpick", "Fighter", 1, [
    "Weapon potency +1",
    "Striking (greater)",
    "Flaming",
  ]);
  const a = strikes(s)[0];
  assert.equal(a.formula, "3d10 + 2 + 1d6");
  assert.equal(a.criticalFormula, "3d12 + 2 + 1d6");
  assert.equal(a.fatal, "1d12");
  assert.equal(a.deadly, undefined);
  s.items[0].label = "Rapier";
  assert.equal(strikes(s)[0].deadly, "2d8");
  s.items[0].label = "Katana";
  assert.equal(
    strikes(s, false, { twoHands: true, alternate: "piercing" })[0].damage,
    "3d10 + 2 piercing + 1d6 fire",
  );
});

test("Kickback, fatal aim, and Gunslinger precision use the weapon and level", () => {
  const s = wield("Arquebus", "Gunslinger", 13);
  s.progress!.attributes.Str = 1;
  const a = strikes(s)[0];
  assert.equal(
    a.attacks[0],
    strikes(s, false, { supported: true })[0].attacks[0] - 2,
  );
  assert.equal(a.criticalFormula, "1d12 + 5 + 1d6");
  s.items[0].label = "Jezail";
  assert.equal(strikes(s)[0].fatal, undefined);
  assert.equal(strikes(s, false, { twoHands: true })[0].fatal, "1d12");
  s.items[0].label = "Air repeater";
  assert.equal(strikes(s)[0].formula, "1d4 + 4");
  s.items[0].label = "Arbalest";
  assert.equal(
    strikes(s, false, { offGuard: true })[0].formula,
    "1d10 + 4 + 3 + 1",
  );
  assert.equal(
    strikes(s, false, { offGuard: true, suppressPrecision: true })[0].formula,
    "1d10 + 4",
  );
});

test("Aquatic Strikes halve range, suppress fire, and check selected damage for the circumstance penalty", () => {
  const s = wield("Longsword", "Fighter", 1, ["Flaming"]);
  const base = strikes(s)[0];
  s.effects.push({ label: "Aquatic combat", value: 1, until: null });
  const attack = strikes(s)[0];
  assert.equal(attack.attacks[0], base.attacks[0] - 2);
  assert.doesNotMatch(attack.damage, /fire/);
  assert.equal(
    strikes(s, false, { alternate: "piercing" })[0].attacks[0],
    base.attacks[0],
  );
  assert.equal(strikes(s, false, { surface: true })[0].damage, base.damage);
  s.progress!.feats.push({
    ...s.progress!.feats[0],
    label: "Underwater Marauder",
  });
  assert.equal(strikes(s)[0].attacks[0], base.attacks[0]);
  s.items[0].label = "Light hammer";
  const thrown = strikes(s, false, { thrown: true })[0];
  assert.equal(thrown.range, 10);
  assert.equal(thrown.attackMods.total, -2);
  s.build.edition = "Legacy";
  assert.equal(strikes(s, false, { thrown: true })[0].range, 20);
});
test("Point Blank Stance suppresses volley and only adds circumstance damage within non-volley range", () => {
  const s = wield("Longbow");
  s.effects.push({ label: "Point Blank Stance", value: 1, until: null });
  const a = strikes(s, false, { distance: 30 })[0];
  assert.equal(a.attackMods.total, 0);
  assert.equal(a.damageMods.total, 0);
  s.items[0].label = "Shortbow";
  assert.equal(strikes(s, false, { distance: 60 })[0].damageMods.total, 2);
  assert.equal(strikes(s, false, { distance: 61 })[0].damageMods.total, 0);
});
test("Vicious Swing upgrades only the weapon dice at 10 and 18, leaving deadly and forceful counts alone", () => {
  for (const [level, extra] of [
    [1, 1],
    [9, 1],
    [10, 2],
    [17, 2],
    [18, 3],
  ]) {
    const s = wield("Glaive", "Fighter", level, ["Striking (greater)"]);
    const a = strikes(s, false, { vicious: true, priorAttacks: 2 })[0];
    assert.ok(a.formula.startsWith(3 + extra + "d8"));
    assert.equal(a.deadly, "2d8");
    assert.equal(a.damageMods.total, 6);
    assert.equal(a.dice, 3);
  }
});
test("All six handwrap grades give their exact unarmed bonuses only while invested", () => {
  const s = create("Monk");
  const base = strikes(s)[0].attacks[0];
  const wraps = stock.filter((x) =>
    /^handwraps of mighty blows/i.test(x.label),
  );
  assert.equal(wraps.length, 6);
  for (const [i, item] of wraps.entries()) {
    s.items = [
      {
        label: "Gloves",
        stockId: item.label,
        category: "Magic",
        quantity: 1,
        equipped: true,
      },
    ];
    assert.equal(strikes(s)[0].attacks[0], base);
    s.items[0].invested = true;
    const [attack] = strikes(s);
    assert.equal(attack.attacks[0], base + [1, 1, 2, 2, 3, 3][i], item.label);
    assert.equal(attack.dice, [1, 2, 2, 3, 3, 4][i], item.label);
    assert.equal(item.bulk, 0);
  }
});

test("Unarmed Strikes use ancestry, heritage, feats and invested handwraps", () => {
  const s = wield("Shortbow", "Wizard");
  s.build.ancestry = "Ratfolk";
  s.progress!.heritage = "Hungerseed";
  s.items = [
    {
      label: "Handwraps",
      category: "Magic",
      stockId: "Handwraps of mighty blows (+1 striking)",
      quantity: 1,
      equipped: true,
      invested: true,
    },
  ];
  const [fist, horns, jaws] = strikes(s);
  assert.equal(fist.formula, "2d4 + 2");
  assert.equal(horns.attr, "Str");
  assert.equal(jaws.attr, "Dex");
  assert.equal(jaws.weapon, false);
  s.build.ancestry = "Leshy";
  s.progress!.heritage = "Cactus Leshy";
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Seedpod" });
  const [, spines, pod] = strikes(s);
  assert.equal(spines.formula, "2d6 + 2");
  assert.equal(pod.formula, "2d4");
  assert.equal(pod.range, 30);
});

test("Furious Focus only changes Vicious Swing's attack count when wielding a melee weapon in two hands", () => {
  const s = wield("Bastard sword");
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Furious Focus" });
  assert.equal(strikes(s, false, { vicious: true })[0].mapCost, 2);
  assert.equal(
    strikes(s, false, { vicious: true, twoHands: true })[0].mapCost,
    1,
  );
  s.items[0].label = "Greatsword";
  assert.equal(strikes(s, false, { vicious: true })[0].mapCost, 1);
  assert.equal(strikes(s, false, { vicious: true })[1].mapCost, 2);
});
test("Deadly Grace doubles existing deadly dice or grants d8, in addition to fatal and Brutal Critical", () => {
  const s = wield("Rapier", "Swashbuckler", 18, ["Striking (greater)"]);
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Deadly Grace" });
  assert.equal(strikes(s)[0].deadly, "4d8");
  s.items[0].label = "Light pick";
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Brutal Critical" });
  const a = strikes(s)[0];
  assert.equal(a.criticalDice, "1d8 + 2d8 + 1d8");
  assert.equal(a.bleed, "2d8");
  assert.equal(strikes(s)[1].deadly, undefined);
});
test("Arcane Fists and Takedown Expert waive different circumstance penalties", () => {
  const s = wield("Rapier", "Magus", 5);
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Arcane Fists" });
  const attacks = strikes(s, false, { switchLethality: true });
  assert.equal(attacks[0].attackMods.total, -2);
  assert.equal(attacks[1].attackMods.total, 0);
  assert.equal(attacks[1].formula.split(" ")[0], "1d6");
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Takedown Expert" });
  assert.equal(
    strikes(s, false, { switchLethality: true })[0].attackMods.total,
    0,
  );
});

test("Rage adds to melee, respects agile, supports Raging Thrower and does not duplicate a custom adjustment", () => {
  const s = wield("Hatchet", "Barbarian");
  s.progress!.path = "Fury";
  s.effects.push({ label: "Rage", value: 7, until: null });
  assert.equal(strikes(s)[0].formula, "1d6 + 5");
  assert.equal(strikes(s, false, { thrown: true })[0].formula, "1d6 + 2");
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Raging Thrower" });
  assert.equal(strikes(s, false, { thrown: true })[0].formula, "1d6 + 5");
  s.items[0].label = "Spear";
  assert.equal(strikes(s)[0].formula, "1d6 + 9");
  s.items[0].label = "Shortbow";
  assert.equal(strikes(s)[0].formula, "1d6");
  s.items[0].label = "Spear";
  s.effects[0].adjustment = {
    type: "status",
    targets: ["Strike damage"],
    amount: 3,
  };
  assert.equal(strikes(s)[0].formula, "1d6 + 5");
});

test("Remaster Precise Strike scales on agile or finesse melee weapons, Strategic Strike requires Intelligence", () => {
  for (const level of [1, 5, 9, 13, 17]) {
    const s = wield("Rapier", "Swashbuckler", level);
    assert.equal(
      strikes(s)[0].components.at(-1)?.amount,
      String(2 + Math.floor((level - 1) / 4)),
    );
    s.items[0].label = "Spear";
    assert.doesNotMatch(strikes(s)[0].damage, /precision/);
    s.build.role = "Investigator";
    assert.equal(strikes(s, false, { stratagem: true })[0].attr, "Str");
    s.items[0].label = "Shortbow";
    const a = strikes(s, false, { stratagem: true })[0];
    assert.equal(a.attr, "Int");
    assert.equal(
      a.components.at(-1)?.amount,
      1 + Math.floor((level - 1) / 4) + "d6",
    );
    assert.doesNotMatch(strikes(s)[0].damage, /precision/);
    s.items[0].label = "Staff";
    s.progress!.feats.push({
      ...s.progress!.feats[0],
      label: "Takedown Expert",
    });
    assert.equal(strikes(s, false, { stratagem: true })[0].attr, "Int");
    assert.equal(
      strikes(s, false, { stratagem: true, twoHands: true })[0].attr,
      "Str",
    );
  }
});

test("Monk stances expose the trained unarmed attacks and respect strike restrictions", () => {
  const s = wield("Bo staff", "Monk");
  const set = (label: string) => {
    s.effects = [{ label, value: 1, until: null }];
    return strikes(s);
  };
  assert.deepEqual(
    set("Crane Stance").map((a) => a.name),
    ["Crane wing"],
  );
  assert.equal(set("Cobra Stance")[0].deadly, "1d10");
  assert.equal(set("Dragon Stance").at(-1)!.formula, "1d10 + 2");
  assert.equal(set("Wolf Stance").at(-1)!.offGuard[0].amount, "1");
  assert.equal(set("Tiger Stance").at(-1)!.bleed, "1d4");
  assert.equal(set("Tangled Forest Stance").at(-1)!.formula, "1d8 + 2");
});
test("Each built-in weapon produces rollable damage for every class, including low and high levels", () => {
  const gear = stock.filter((x) => x.category === "Weapons");
  const s = create("Fighter");
  s.items = gear.map(({ label }) => ({
    label,
    stockId: label,
    category: "Weapons",
    quantity: 1,
    equipped: true,
  }));
  for (const role of Object.keys(classes)) {
    s.build.role = role;
    for (const level of [1, 5, 7, 11, 13, 15, 17, 20]) {
      s.build.level = level;
      const attacks = strikes(s, true, { distance: 60, offGuard: true });
      assert.deepEqual(
        attacks.filter((x) => x.weapon).map((x) => x.name),
        gear.map((w) => w.label),
      );
      for (const attack of attacks) {
        assert.ok(attack.attacks.every(Number.isInteger));
        assert.ok(!attack.ranged || attack.range, attack.name);
        for (const formula of [
          attack.formula,
          attack.criticalFormula,
          attack.criticalDice,
        ]) {
          if (formula)
            assert.ok(
              Number.isInteger(rollRange(formula).max),
              role + " " + attack.name,
            );
        }
      }
    }
  }
});
test("Masterful Hunter waives third-increment penalties and has distinct precision follow-ups", () => {
  const s = wield("Shortbow", "Ranger", 17);
  assert.equal(strikes(s, true, { distance: 180 })[0].attackMods.total, 0);
  assert.equal(strikes(s, true, { distance: 181 })[0].attackMods.total, -6);
  assert.equal(rangerPrecision(10, 1), 1);
  assert.equal(rangerPrecision(11, 1), 2);
  assert.deepEqual(
    [1, 2, 3].map((hit) => rangerPrecision(16, hit)),
    [2, 0, 0],
  );
  assert.deepEqual(
    [1, 2, 3].map((hit) => rangerPrecision(17, hit)),
    [2, 1, 0],
  );
  assert.deepEqual(
    [1, 2, 3].map((hit) => rangerPrecision(19, hit)),
    [3, 2, 1],
  );
});

test("Animal Rage bars weapons and the chosen unarmed profile gains the correct die and scaling", () => {
  const s = wield("Greatsword", "Barbarian", 7);
  s.progress!.path = "Animal";
  s.effects.push({ label: "Rage", value: 2, until: null });
  assert.deepEqual(
    strikes(s).map((x) => x.name),
    ["Fist"],
  );
  const [jaws] = strikes(s, false, { animal: "Jaws" });
  assert.equal(jaws.rageBonus, 5);
  assert.equal(jaws.formula, "1d12 + 9");
  assert.equal(jaws.attr, "Str");
  const [claws] = strikes(s, false, { animal: "Claws" });
  assert.equal(claws.formula, "1d8 + 6");
  assert.equal(claws.agile, true);
  s.build.level = 15;
  assert.equal(strikes(s, false, { animal: "Tongue" })[0].rageBonus, 6);
});
test("Spirit and Dragon Rage separate instinct damage from physical dice only when enabled", () => {
  const s = wield("Greatsword", "Barbarian");
  s.progress!.path = "Spirit";
  s.effects.push({ label: "Rage", value: 2, until: null });
  assert.equal(strikes(s)[0].damage, "1d12 + 4 slashing");
  s.effects[0].value = 3;
  assert.equal(strikes(s)[0].damage, "1d12 + 2 slashing + 3 spirit");
  s.progress!.path = "Dragon";
  s.effects[0].value = 4;
  assert.equal(
    strikes(s, false, { breath: "fire" })[0].damage,
    "1d12 + 2 slashing + 4 fire",
  );
  s.effects.push({ label: "Aquatic combat", value: 1, until: null });
  assert.equal(
    strikes(s, false, { breath: "fire" })[0].damage,
    "1d12 + 2 slashing",
  );
});

test("Ancestry and heritage grants produce the correct unarmed profiles without inventory items", () => {
  for (const [ancestry, heritage, expected] of [
    ["Human", "Beastkin", "Hybrid jaws"],
    ["Goblin", "Razortooth Goblin", "Jaws"],
    ["Kobold", "Strongjaw Kobold", "Jaws"],
    ["Catfolk", "Clawed Catfolk", "Claws"],
    ["Kholo", "", "Kholo jaws"],
    ["Lizardfolk", "", "Lizardfolk claws"],
    ["Tengu", "", "Beak"],
    ["Orc", "", "Tusks"],
  ]) {
    const s = create("Fighter");
    s.items = [];
    s.build.ancestry = ancestry;
    s.progress!.heritage = heritage;
    if (expected === "Tusks")
      s.progress!.feats.push({ label: "Tusks", level: 1, kind: "Ancestry" });
    const entry = strikes(s).find((x) => x.key === expected);
    assert.ok(entry, expected);
    assert.equal(entry.weapon, false);
    assert.equal(entry.ranged, false);
  }
});
test("Grip, sweep and backswing are conditional and an apex weapon spell applies just one potency bonus", () => {
  const lance = wield("Lance");
  assert.match(strikes(lance, false, { mountedGrip: true })[0].formula, /^1d6/);
  for (const label of ["Greatclub", "Battle axe"]) {
    const s = wield(label);
    const a = strikes(s)[0];
    const b = strikes(s, false, { backswing: true, sweep: true })[0];
    assert.equal(b.attacks[0], a.attacks[0] + 1);
    assert.equal(b.formula, a.formula);
    s.effects.push({
      label: "Runic Weapon · " + label,
      value: 9,
      until: s.time + 60,
    });
    assert.equal(strikes(s)[0].potency, 3);
    assert.equal(strikes(s)[0].dice, 4);
  }
});
test("Mighty Rage doubles only the eligible Rage damage on a dual-class barbarian", () => {
  const s = wield("Greatsword", "Fighter", 11);
  s.progress!.origin!.dual = secondClass("Barbarian", "Fury");
  s.effects.push({ label: "Rage", value: 7, until: null });
  const base = strikes(s)[0];
  assert.equal(
    strikes(s, false, { mightyRage: true })[0].damageBase - base.damageBase,
    7,
  );
});

test("Runic Body scales at ranks 6 and 9 while a low Strength modifier still reduces damage", () => {
  const s = create("Wizard");
  s.progress!.attributes.Str = -1;
  for (const [rank, potency] of [
    [1, 1],
    [5, 1],
    [6, 2],
    [8, 2],
    [9, 3],
  ] as const) {
    s.effects = [{ label: "Runic Body", value: rank, until: s.time + 60 }];
    const fist = strikes(s).find((x) => x.name === "Fist")!;
    assert.equal(fist.potency, potency);
    assert.equal(fist.dice, potency + 1);
    assert.equal(fist.formula, potency + 1 + "d4 − 1");
  }
});
test("Core weapon profiles respect ammunition, fixed damage, alternate types and advanced training", () => {
  const blow = strikes(wield("Blowgun"))[0];
  assert.equal(blow.ammo, "Blowgun Darts");
  assert.equal(blow.reload, 1);
  assert.equal(blow.formula, "1");
  const bola = strikes(wield("Bola"))[0];
  assert.equal(bola.ammo, undefined);
  assert.equal(bola.reload, undefined);
  assert.equal(bola.range, 20);
  assert.equal(strikes(wield("Gnome Flickmace", "Ranger"))[0].rank, 0);
  assert.equal(strikes(wield("Gnome Flickmace"))[0].rank, 1);
  assert.match(
    strikes(wield("Dwarven Waraxe"), false, { twoHands: true })[0].formula,
    /1d12/,
  );
  assert.equal(strikes(wield("Daikyu"))[0].ammo, "Arrows");
  assert.equal(
    strikes(wield("Tricky Pick"), false, { alternate: "slashing" })[0]
      .components[0].type,
    "slashing",
  );
});
