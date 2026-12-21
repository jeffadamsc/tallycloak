import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { mitigation, damageParts } from "../packages/domain/damage.ts";
import { spellGuide } from "../packages/content/spell-guides.ts";
import {
  applySpell,
  casterGuide,
  spellChoices,
  outcomeDamage,
  cataclysmParts,
} from "../packages/domain/spell-effects.ts";
import {
  mysticArmor,
  currentForm,
  damageProfile,
} from "../packages/domain/spell-defense.ts";
import { spellFactor } from "../packages/domain/play.ts";
import type { State } from "../packages/domain/model.ts";

function receive(
  name: string,
  rank: number,
  variant?: string,
  s: State = sample,
  choice?: string,
) {
  const ops = applySpell(s, name, rank, variant, choice);
  assert.ok(ops.length, name);
  return act(s, ops).state;
}
test("Resist Energy, Oaken Resilience, Flicker and Energy Aegis apply only the matching defenses", () => {
  const fire = receive("Resist Energy", 4, "Fire");
  assert.equal(mitigation(fire, "fire", "").resistance, 10);
  assert.equal(mitigation(fire, "acid", "").resistance, 0);
  const oak = receive("Oaken Resilience", 6, undefined, fire);
  assert.equal(mitigation(oak, "fire", "").weakness, 9);
  assert.equal(mitigation(oak, "piercing", "").resistance, 6);
  assert.deepEqual(
    mitigation(oak, "slashing", ""),
    mitigation(sample, "slashing", ""),
  );
  const flicker = receive("Flicker", 6, undefined, oak);
  assert.equal(mitigation(flicker, "force", "").resistance, 0);
  assert.equal(mitigation(flicker, "sonic", "").resistance, 8);
  assert.equal(
    damageParts(
      flicker,
      [
        { type: "force", amount: 20 },
        { type: "sonic", amount: 20 },
      ],
      1,
    ).final,
    32,
  );
  const expired = act(flicker, [{ kind: "advance", seconds: 600 }]).state;
  assert.equal(mitigation(expired, "fire", "").resistance, 0);
  assert.equal(expired.profile, undefined);
  const aegis = receive("Energy Aegis", 9);
  assert.equal(mitigation(aegis, "force", "").resistance, 10);
  const prepared = act(aegis, [
    { kind: "longRest", advance: false, healing: 1, prepare: true },
  ]).state;
  assert.equal(mitigation(prepared, "force", "").resistance, 0);
});
test("Mountain Resilience counts only physical hits, Fiery Body distinguishes precision and contact", () => {
  const mountain = receive("Mountain Resilience", 8);
  assert.equal(mitigation(mountain, "piercing", "").resistance, 15);
  assert.equal(mitigation(mountain, "piercing", "adamantine").resistance, 0);
  const hit = act(mountain, [
    { kind: "damage", amount: 1, types: ["piercing", "slashing"] },
    { kind: "damage", amount: 1, types: ["bleed"] },
  ]).state;
  assert.equal(hit.effects[0].until, mountain.time + 1140);
  const flame = receive("Fiery Body", 7, "Transform");
  assert.equal(mitigation(flame, "fire", "").immune, "fire");
  assert.equal(mitigation(flame, "cold", "").weakness, 5);
  assert.equal(
    damageParts(
      flame,
      [
        { type: "piercing", amount: 4 },
        { type: "piercing", amount: 12, kind: "precision" },
      ],
      1,
    ).final,
    6,
  );
  assert.deepEqual(applySpell(sample, "Fiery Body", 7, "Contact"), []);
  assert.equal(casterGuide(flame, "Fireball", 5)?.damage, "11d6");
});
test("Forms substitute AC while active and only revoke their own temporary HP", () => {
  const form = receive("Animal Form", 3);
  assert.equal(form.temp, 10);
  assert.equal(stats(form, "AC").total, 22);
  const hurt = act(form, [{ kind: "damage", amount: 3 }]).state;
  assert.equal(hurt.hp, sample.hp);
  assert.equal(hurt.temp, 7);
  const ended = act(hurt, [{ kind: "advance", seconds: 60 }]).state;
  assert.equal(ended.temp, 0);
  assert.equal(stats(ended, "AC").total, 23);
  const replaced = act(hurt, [
    { kind: "temp", amount: 8 },
    { kind: "condition", label: "Animal Form", value: 0, seconds: 0 },
  ]).state;
  assert.equal(replaced.temp, 8);
  const pest = receive("Pest Form", 1);
  assert.equal(stats(pest, "Speed").total, 20);
  assert.equal(stats(pest, "AC").total, 20);
  assert.equal(mitigation(pest, "slashing", "").weakness, 5);
  const frenzy = receive("Moon Frenzy", 10, "Transform");
  assert.equal(frenzy.temp, 20);
  assert.equal(mitigation(frenzy, "piercing", "silver").weakness, 20);
  assert.deepEqual(applySpell(sample, "Moon Frenzy", 10, "End frenzy"), []);
});
test("Mystic Armor scales AC and save item bonuses independently", () => {
  for (const [rank, ac, saves] of [
    [1, 1, 0],
    [4, 1, 1],
    [6, 2, 1],
    [8, 2, 2],
    [10, 3, 3],
  ]) {
    assert.deepEqual(mysticArmor(receive("Mystic Armor", rank)), { ac, saves });
  }
  const armor = receive("Mystic Armor", 6);
  assert.equal(stats(armor, "AC").total, 25);
  assert.equal(stats(armor, "Fortitude").total, 12);
  assert.equal(stats(armor, "Perception").total, 12);
});
test("Stabilize removes Dying without HP, recovery magic leaves the clock and daily abilities intact", () => {
  assert.deepEqual(applySpell(sample, "Stabilize", 1), []);
  const stabilized = receive("Stabilize", 1, undefined, {
    ...sample,
    hp: 0,
    effects: [{ label: "Dying", value: 2, until: null }],
  });
  assert.equal(stabilized.hp, 0);
  assert.equal(stabilized.effects[0].label, "Wounded");
  const renewed = receive("Moment of Renewal", 8, undefined, {
    ...sample,
    effects: [
      { label: "Fatigued", value: 1, until: null },
      { label: "Doomed", value: 2, until: null },
    ],
  });
  assert.equal(renewed.time, sample.time);
  assert.equal(renewed.lastPrep, null);
  assert.equal(renewed.effects.find((e) => e.label === "Doomed")?.value, 1);
  assert.ok(!renewed.effects.find((e) => e.label === "Fatigued"));
  assert.deepEqual(applySpell(renewed, "Moment of Renewal", 8), []);
});
test("Divine Inspiration restores one spent prepared copy and a point of focus without time passing", () => {
  const caster = structuredClone(sample);
  caster.pools[1].current = 0;
  for (const rank of [3, 7]) {
    const cost = "Wizard · Rank " + rank;
    caster.pools.push({ label: cost, current: 0, max: 1, recovery: "Daily" });
    caster.spells.push({
      label: "Fireball",
      source: "Wizard",
      rank,
      cost,
      prepared: true,
      spent: true,
    });
  }
  const options = spellChoices(caster, "Divine Inspiration", 8);
  assert.equal(options.length, 1);
  const restored = receive(
    "Divine Inspiration",
    8,
    undefined,
    caster,
    options[0].value,
  );
  assert.equal(restored.spells[2].spent, undefined);
  assert.equal(restored.spells[3].spent, true);
  assert.equal(restored.pools[1].current, 1);
  assert.equal(restored.pools[2].current, 1);
  assert.equal(restored.time, caster.time);
  assert.throws(() => act(restored, [{ kind: "restorePrepared", index: 2 }]));
  assert.throws(() => act(restored, [{ kind: "restorePrepared", index: 3 }]));
});
test("Cleanse Affliction reduces once per case, even when the stage advances again", () => {
  const source = {
    label: "Toxin",
    dc: 18,
    type: "Poison" as const,
    save: "Fortitude" as const,
    virulent: true,
    maxStage: 5,
  };
  const poisoned = { ...sample, afflictions: [{ ...source, stage: 3 }] };
  const cursed = {
    ...sample,
    afflictions: [{ ...source, stage: 1, type: "Curse" as const }],
  };
  assert.deepEqual(spellChoices(sample, "Cleanse Affliction", 4), []);
  assert.deepEqual(spellChoices(cursed, "Cleanse Affliction", 3), []);
  assert.equal(
    spellChoices(cursed, "Cleanse Affliction", 4)[0].value,
    "cure:Toxin",
  );
  const cleaned = receive(
    "Cleanse Affliction",
    2,
    undefined,
    poisoned,
    "reduce:Toxin",
  );
  assert.equal(cleaned.afflictions![0].stage, 2);
  const again = act(cleaned, [
    { kind: "affliction", source, exposure: false, grade: "Failure" },
  ]).state;
  assert.deepEqual(
    applySpell(again, "Cleanse Affliction", 2, undefined, "reduce:Toxin"),
    [],
  );
  assert.throws(() => act(again, [{ kind: "cleanse", label: "Toxin" }]));
  const healed = receive(
    "Cleanse Affliction",
    3,
    undefined,
    again,
    "cure:Toxin",
  );
  assert.equal(healed.afflictions, undefined);
  const confused = {
    ...sample,
    effects: [{ label: "Confused", until: null, value: 1 }],
  };
  assert.equal(spellChoices(confused, "Clear Mind", 2).length, 0);
  assert.equal(spellChoices(confused, "Clear Mind", 4).length, 1);
  assert.equal(spellChoices(confused, "Sound Body", 4).length, 0);
});
test("Healing and Harming Hands change only the caster's matching spell dice", () => {
  for (const name of ["Heal", "Harm"]) {
    const caster = {
      ...sample,
      progress: {
        feats: [{ label: name === "Heal" ? "Healing Hands" : "Harming Hands" }],
      },
    } as State;
    const heal = name === "Heal" ? "Living target" : "Undead target";
    const damage = name === "Heal" ? "Undead target" : "Living target";
    assert.equal(casterGuide(caster, name, 3, 2, heal)?.healing, "3d10+24");
    assert.equal(casterGuide(caster, name, 3, 3, damage)?.damage, "3d10");
    assert.equal(spellGuide(name, 3, 2, heal)?.healing, "3d8+24");
    assert.equal(
      casterGuide(caster, name === "Heal" ? "Harm" : "Heal", 2, 1, damage)
        ?.healing,
      "2d8",
    );
  }
});
test("Telekinetic Maneuver uses the appropriate DC and deals one die only on critical Trip", () => {
  const trip = spellGuide("Telekinetic Maneuver", 2, 2, "Trip")!;
  assert.equal(trip.attackDC, "Reflex");
  assert.equal(trip.effects!("Success")[0].label, "Prone");
  assert.equal(spellFactor(trip, "Critical success"), 1);
  assert.equal(outcomeDamage(trip, "Critical success"), "1d6");
  assert.equal(outcomeDamage(trip, "Success"), undefined);
  assert.equal(
    spellGuide("Telekinetic Maneuver", 2, 2, "Reposition")?.attackDC,
    "Fortitude",
  );
});
test("Massacre and Cataclysm resolve non-standard damage by degree and position", () => {
  const wave = spellGuide("Massacre", 10)!;
  assert.equal(outcomeDamage(wave, "Success"), "10d6");
  assert.equal(outcomeDamage(wave, "Failure"), "115");
  assert.equal(outcomeDamage(wave, "Critical failure"), undefined);
  assert.equal(spellGuide("Massacre", 10, 2, "Backlash")?.damage, "30");
  const swim = cataclysmParts("Swimming", [10, 10, 10, 10, 11]);
  assert.equal(swim[4].amount, 22);
  const target = { ...sample, profile: { resistances: "cold 12, fire 8" } };
  assert.equal(
    damageParts(target, swim, 0.5, "", {}, 0, { resistanceReduction: 10 })
      .final,
    29,
  );
});

import { assemble, recommend } from "../packages/domain/planner.ts";
import { strikes } from "../packages/domain/strikes.ts";

test("Runic Weapon changes only its selected weapon and ignores weaker temporary runes", () => {
  const s = assemble(recommend({ role: "Fighter", name: "Kael" }), []);
  s.items = ["Longsword", "Dagger"].map((label) => ({
    label,
    quantity: 1,
    equipped: true,
    category: "Weapons",
  }));
  const options = spellChoices(s, "Runic Weapon", 1);
  assert.equal(options.length, 2);
  const enhanced = receive("Runic Weapon", 6, undefined, s, options[1].value);
  assert.equal(strikes(enhanced)[0].dice, 1);
  assert.equal(strikes(enhanced)[1].dice, 3);
  assert.equal(strikes(enhanced)[1].potency, 2);
  assert.equal(strikes(enhanced)[2].potency, 0);
  assert.deepEqual(enhanced.items, s.items);
  assert.deepEqual(
    applySpell(enhanced, "Runic Weapon", 1, undefined, options[1].value),
    [],
  );
  const enlarged = receive("Enlarge", 6, "Large", enhanced);
  assert.equal(strikes(enlarged)[0].damageMods.total, 2);
  const body = receive("Runic Body", 9, undefined, enlarged);
  const fiery = receive("Fiery Body", 9, "Transform", body);
  assert.equal(strikes(fiery)[2].dice, 4);
  assert.equal(strikes(fiery)[2].potency, 3);
  assert.match(strikes(fiery)[2].damage, /2d4 fire/);
  assert.doesNotMatch(strikes(fiery)[0].damage, /fire/);
  assert.equal(
    strikes(act(fiery, [{ kind: "advance", seconds: 60 }]).state)[2].dice,
    1,
  );
});

test("Sure Strike takes the better attack die once, excludes competing fortune and grants ten minutes of immunity", () => {
  const active = receive("Sure Strike", 1);
  const check = {
    kind: "check" as const,
    label: "Spell attack",
    modifier: 7,
    dc: 19,
    face: 14,
    sureStrike: [14, 4] as [number, number],
  };
  assert.throws(() => act(sample, [check]));
  assert.throws(() => act(active, [{ ...check, heroReroll: 5 }]));
  assert.throws(() => act(active, [{ ...check, face: 4 }]));
  const used = act(active, [check]).state;
  assert.equal(used.effects.length, 1);
  assert.equal(used.effects[0].label, "Sure Strike immunity");
  assert.equal(used.effects[0].until, used.time + 600);
  assert.deepEqual(applySpell(used, "Sure Strike", 1), []);
  const missed = act(active, [{ kind: "advance", seconds: 6 }]).state;
  assert.equal(missed.effects.length, 0);
});

import { mirrorAttack } from "../packages/domain/spell-effects.ts";
test("Mirror Image removes only one image and never doubles a redirected critical hit", () => {
  const s = receive("Mirror Image", 2);
  assert.equal(mirrorAttack(s, "Failure")?.grade, "Critical failure");
  assert.equal(mirrorAttack(s, "Critical success")?.grade, undefined);
  assert.equal(
    mirrorAttack(
      { ...s, effects: [{ label: "Mirror Image", value: 3, until: null }] },
      "Failure",
    )?.loss?.kind,
    "condition",
  );
  assert.ok(mirrorAttack(s, "Failure")?.loss);
  assert.equal(mirrorAttack(s, "Critical failure")?.loss, undefined);
  assert.equal(
    mirrorAttack(s, "Critical success", 1)?.grade,
    "Critical success",
  );
  assert.equal(mirrorAttack(s, "Critical success", 2)?.grade, "Success");
  assert.equal(mirrorAttack(s, "Success", 3)?.grade, "Critical failure");
  const two = act(s, [mirrorAttack(s, "Success", 3)!.loss!]).state;
  assert.equal(two.effects[0].value, 2);
  assert.equal(mirrorAttack(two, "Success", 2)?.grade, "Success");
  const one = act(two, [mirrorAttack(two, "Success", 4)!.loss!]).state;
  assert.equal(mirrorAttack(one, "Success", 3)?.grade, "Success");
  const none = act(one, [mirrorAttack(one, "Failure")!.loss!]).state;
  assert.equal(none.effects.length, 0);
});

test("A stronger existing Clumsy survives Enlarge and shared resistance is never assigned twice", () => {
  const clumsy = {
    ...sample,
    effects: [{ label: "Clumsy", value: 2, until: null }],
  };
  const huge = receive("Enlarge", 4, undefined, clumsy);
  assert.equal(huge.effects.find((e) => e.label === "Clumsy")?.value, 2);
  assert.equal(huge.effects.find((e) => e.label === "Enlarge")?.value, 4);
  const repeated = { ...sample, profile: { resistances: "all 5, all 7" } };
  assert.equal(
    damageParts(
      repeated,
      [
        { type: "cold", amount: 10 },
        { type: "fire", amount: 10 },
      ],
      1,
    ).final,
    13,
  );
});

import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { skillCheck } from "../packages/domain/engine.ts";
import { spellSelfEffect } from "../packages/content/spell-guides.ts";
test("Battle form overrides are limited to the affected skills and end with the form", () => {
  const s = rangerSample();
  for (const [name, rank] of [
    ["Pest Form", 1],
    ["Animal Form", 3],
    ["Aerial Form", 4],
    ["Elemental Form", 5],
  ] as const) {
    const form = receive(name, rank, undefined, s);
    if (name === "Pest Form")
      assert.equal(skillCheck(form, "Athletics")!.total, -4);
    for (const skill of ["Stealth", "Acrobatics", "Athletics"])
      assert.ok(Number.isFinite(skillCheck(form, skill)!.total));
    assert.equal(
      skillCheck(form, "Arcana")!.total,
      skillCheck(s, "Arcana")!.total,
    );
  }
  assert.equal(spellSelfEffect("Translocate", 5)?.seconds, 3600);
  assert.equal(spellSelfEffect("Translocate", 4), undefined);
});
test("Divine Inspiration can restore one spent spontaneous slot through rank six, excluding prepared pools", () => {
  const s = rangerSample();
  const cost = "Bard · Rank 6";
  s.pools.push({ label: cost, current: 0, max: 2, recovery: "Daily" });
  const options = spellChoices(s, "Divine Inspiration", 8);
  assert.deepEqual(
    options.map((x) => x.value),
    ["slot:" + cost],
  );
  assert.equal(act(s, [options[0].op]).state.pools.at(-1)?.current, 1);
  s.spells.push({
    label: "Heal",
    rank: 6,
    source: "Bard",
    cost,
    prepared: true,
  });
  assert.equal(spellChoices(s, "Divine Inspiration", 8).length, 0);
  s.progress!.feats.push({ label: "Resurrectionist", level: 1, kind: "Class" });
  assert.match(
    casterGuide(s, "Heal", 2, 2, "Living target")!.hint,
    /fast healing/,
  );
});
test("An equal or stronger active runic effect prevents a redundant selection. Jousting uses weapon dice", () => {
  const s = rangerSample();
  s.items[0] = {
    label: "Lance",
    category: "Weapons",
    quantity: 1,
    equipped: true,
  };
  const lance = strikes(s, false, { joust: true }).find(
    (a) => a.key === "Lance",
  )!;
  assert.equal(
    lance.damageMods.applied.find((x) => x.source === "Jousting")?.value,
    1,
  );
  s.effects.push({
    label: "Runic Weapon · Lance",
    value: 1,
    until: s.time + 60,
  });
  assert.equal(spellChoices(s, "Runic Weapon", 1).length, 0);
  s.effects[0].until = s.time + 6;
  assert.equal(spellChoices(s, "Runic Weapon", 1).length, 1);
});

import { penalties } from "../packages/domain/engine.ts";
test("Sure Strike, a battle form and Unfettered Movement filter only the applicable modifier categories", () => {
  const s = rangerSample();
  s.effects = [
    { label: "Sure Strike", value: 1, until: s.time + 6 },
    { label: "Unfettered Movement", value: 1, until: s.time + 60 },
    {
      label: "Crosswind",
      value: 1,
      until: null,
      adjustment: {
        type: "circumstance",
        amount: -2,
        targets: ["Speed", "Spell attacks"],
      },
    },
    {
      label: "Song",
      value: 1,
      until: null,
      adjustment: {
        type: "status",
        amount: 1,
        targets: ["Speed", "Spell attacks", "AC"],
      },
    },
  ];
  assert.equal(penalties(s, "Int", "Spell attacks").total, 1);
  assert.equal(penalties(s, "Str", "Speed").total, 1);
  s.effects.push(
    { label: "Animal Form", value: 3, until: s.time + 60 },
    {
      label: "Armor bonus",
      value: 1,
      until: null,
      adjustment: { type: "item", amount: 3, targets: ["AC"] },
    },
  );
  assert.equal(penalties(s, "Dex", "AC").total, 1);
});

test("Ghostly Weapon only targets unambiguous equipped weapons and will not shorten an ongoing grant", () => {
  const s = rangerSample();
  const weapon: State["items"][number] = {
    label: "Longsword",
    quantity: 1,
    equipped: true,
    category: "Weapons",
  };
  s.items = [
    weapon,
    { ...weapon },
    { ...weapon, label: "Mail", category: "Armor" },
  ];
  assert.deepEqual(spellChoices(s, "Ghostly Weapon", 3), []);
  s.items.shift();
  const choice = spellChoices(s, "Ghostly Weapon", 3)[0];
  assert.equal(choice.value, "Longsword");
  const enchanted = act(s, [choice.op]).state;
  const effect = enchanted.effects.find(
    (e) => e.label === "Ghostly Weapon · Longsword",
  )!;
  assert.equal(effect.until, s.time + 300);
  effect.until = null;
  assert.deepEqual(spellChoices(enchanted, "Ghostly Weapon", 3), []);
});
test("Temporary defenses follow the cast rank and edition without changing a manual character's profile", () => {
  assert.equal(
    mitigation(receive("Energy Aegis", 7), "force", "").resistance,
    5,
  );
  assert.equal(receive("Moon Frenzy", 5, "Transform").temp, 5);
  assert.equal(receive("Moon Frenzy", 6, "Transform").temp, 10);
  const pest = receive("Pest Form", 1);
  pest.build.edition = "Legacy";
  assert.equal(currentForm(pest), undefined);
  assert.doesNotMatch(damageProfile(pest).weaknesses ?? "", /physical 5/);
  assert.equal(receive("Metamorphosis", 10).temp, 40);
  assert.equal(
    mitigation(receive("Resist Energy", 2), "acid", "").resistance,
    5,
  );
  assert.equal(casterGuide(sample, "Unknown spell", 1), undefined);
  assert.equal(outcomeDamage(spellGuide("Massacre", 9)), undefined);
  assert.equal(
    cataclysmParts("Swimming", []).every((p) => p.amount === 0),
    true,
  );
});

import { formStats } from "../packages/content/spell-guides.ts";
test("Primal Herd substitutes Speed and AC at rank ten only and Mystic Armor caps a guided Dexterity modifier", () => {
  assert.equal(formStats("primal herd", 9), undefined);
  const herd = receive("Primal Herd", 10);
  assert.equal(stats(herd, "Speed").total, 40);
  assert.equal(stats(herd, "AC").total, 22 + herd.build.level);
  assert.equal(herd.temp, 20);
  const s = rangerSample();
  s.items = [];
  s.progress!.attributes.Dex = 6;
  const armored = receive("Mystic Armor", 10, undefined, s);
  assert.equal(stats(armored, "AC").base, s.build.AC! - 1);
  assert.deepEqual(
    spellChoices(
      {
        ...s,
        items: [
          { equipped: true, quantity: 1, label: "Mail", category: "Armor" },
        ],
      },
      "Runic Weapon",
      1,
    ),
    [],
  );
});

test("Weapon enchantments exclude equipped items without a weapon or staff category", () => {
  const s = {
    ...sample,
    items: [{ label: "Keepsake", quantity: 1, equipped: true }],
  };
  assert.deepEqual(spellChoices(s, "Runic Weapon", 1), []);
  assert.deepEqual(spellChoices(s, "Ghostly Weapon", 3), []);
});

test("Source-specific effects end on recovery and counteracting distinguishes identical conditions", () => {
  const s = act(sample, [
    { kind: "mode", mode: "Encounter" },
    {
      kind: "condition",
      label: "Frightened",
      origin: "Vision of Death",
      value: 1,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Fleeing",
      origin: "Vision of Death",
      value: 1,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Fleeing",
      origin: "Fear",
      value: 1,
      seconds: 12,
    },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Divine Wrath",
      value: 2,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Slowed",
      origin: "Divine Wrath",
      value: 1,
      seconds: 0,
    },
    { kind: "condition", label: "Sickened", value: 1, seconds: 0 },
  ]).state;
  const t = act(s, [{ kind: "nextTurn" }]).state;
  assert.deepEqual(
    t.effects.filter((x) => x.label === "Fleeing").map((x) => x.origin),
    ["Fear"],
  );
  const options = spellChoices(t, "Sound Body", 2);
  assert.equal(new Set(options.map((x) => x.value)).size, 2);
  const divine = options.find((x) => x.label.includes("Divine Wrath"))!;
  const cured = receive("Sound Body", 2, undefined, t, divine.value);
  assert.ok(!cured.effects.some((x) => x.origin === "Divine Wrath"));
  assert.ok(cured.effects.some((x) => x.label === "Sickened"));
});
test("Mountain Resilience loses one minute even on a fully resisted physical hit, never on a non-attack", () => {
  const s = receive("Mountain Resilience", 4);
  const t = act(s, [
    { kind: "damage", amount: 3, types: ["slashing"], attackTypes: [] },
  ]).state;
  assert.equal(t.effects[0].until, s.time + 1200);
  const hit = act(t, [
    { kind: "damage", amount: 0, attackTypes: ["piercing", "slashing"] },
  ]).state;
  assert.equal(hit.hp, t.hp);
  assert.equal(hit.effects[0].until, s.time + 1140);
  assert.throws(() => act(s, [{ kind: "damage", amount: 0 }]));
});

test("Ill Omen applies only to attacks and skills, keeps the lower die and expires according to the save", () => {
  const guide = spellGuide("Ill Omen", 1)!;
  assert.deepEqual(guide.effects!("Success"), []);
  const fail = (critical: boolean) =>
    act(
      sample,
      guide.effects!(critical ? "Critical failure" : "Failure").map((x) => ({
        kind: "condition",
        ...x,
      })),
    ).state;
  const skill = {
    kind: "check" as const,
    label: "Arcana",
    face: 3,
    dc: 15,
    modifier: 10,
    rollType: "skill" as const,
  };
  const o = { ...skill, illOmen: [3, 17] as [number, number] };
  const once = fail(false);
  const saves = act(once, [
    { ...skill, label: "Will", rollType: undefined },
  ]).state;
  assert.equal(saves.effects[0].value, 1);
  for (const bad of [
    skill,
    { ...o, face: 17 },
    { ...o, heroReroll: 2 },
    { ...o, rollType: undefined },
    { ...o, flat: true as const },
    { ...o, assurance: "Arcana" },
  ])
    assert.throws(() => act(saves, [bad]), /Ill Omen/);
  assert.throws(() => act(sample, [o]), /Ill Omen/);
  assert.equal(act(once, [o]).state.effects.length, 0);
  assert.equal(
    act(once, [{ kind: "secretSkill", label: "Arcana" }]).state.effects.length,
    0,
  );
  assert.throws(
    () => act(once, [{ kind: "secretSkill", label: "Will" }]),
    /Ill Omen/,
  );
  const repeated = act(fail(true), [
    o,
    { ...o, label: "Sword Strike", rollType: "attack" },
  ]).state;
  assert.equal(repeated.effects[0].value, 2);
  assert.equal(
    act(repeated, [{ kind: "advance", seconds: 6 }]).state.effects.length,
    0,
  );
});
test("Ill Omen cancels Sure Strike for just the next attack, one d20 and no extra reroll", () => {
  const s = act(receive("Sure Strike", 1), [
    { kind: "condition", label: "Ill Omen", value: 1, seconds: 6 },
  ]).state;
  const attack = {
    kind: "check" as const,
    label: "Spell attack",
    face: 9,
    modifier: 12,
    dc: 22,
    rollType: "attack" as const,
  };
  const next = act(s, [attack]).state;
  assert.deepEqual(
    next.effects.map((x) => x.label),
    ["Sure Strike immunity"],
  );
  assert.throws(() => act(s, [{ ...attack, sureStrike: [2, 9] }]), /cancel/);
  assert.throws(() => act(s, [{ ...attack, illOmen: [9, 12] }]), /cancel/);
  assert.throws(() => act(s, [{ ...attack, heroReroll: 11 }]), /cancel/);
});

test("Divine Wrath immunity and independent ongoing damage do not require a matching condition", () => {
  const s = act(sample, [
    {
      kind: "condition",
      label: "Sickened",
      origin: "Divine Wrath",
      value: 1,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Divine Wrath",
      value: 0,
      seconds: 0,
    },
    {
      kind: "persistent",
      origin: "Phantom Pain",
      label: "mental",
      formula: "1d4",
    },
    { kind: "advance", seconds: 60 },
  ]).state;
  assert.equal(s.persistent, undefined);
  assert.deepEqual(s.effects, []);
});
test("A poison imposing multiple conditions is one target and Moment of Renewal respects ongoing sources", () => {
  const ongoing = {
    label: "Toxin",
    type: "Poison" as const,
    dc: 24,
    save: "Fortitude" as const,
    virulent: false,
    maxStage: 3,
    stage: 2,
  };
  const s = {
    ...sample,
    afflictions: [ongoing],
    effects: ["Sickened", "Enfeebled", "Drained"].map((label) => ({
      label,
      value: 1,
      origin: "Toxin",
      until: null,
    })),
  };
  assert.equal(spellChoices(s, "Sound Body", 4).length, 1);
  assert.equal(
    receive("Moment of Renewal", 8, undefined, s).effects.filter(
      (x) => x.origin === "Toxin",
    ).length,
    3,
  );
});

test("Reduced fear from another source cannot extend Vision of Death", () => {
  const s = act(sample, [
    {
      kind: "condition",
      label: "Frightened",
      origin: "Vision of Death",
      value: 1,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Frightened",
      origin: "Dread",
      value: 3,
      seconds: 0,
    },
    {
      kind: "condition",
      label: "Frightened",
      origin: "Vision of Death",
      value: 0,
      seconds: 0,
    },
  ]).state;
  assert.deepEqual(
    s.effects.map((x) => x.origin),
    ["Dread"],
  );
});
