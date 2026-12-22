import { test } from "node:test";
import assert from "node:assert/strict";
import {
  spellGuide,
  spellVariants,
  spellPersistent,
} from "../packages/content/spell-guides.ts";
import { bySpellName, spellList } from "../packages/content/spells.ts";
import { degrees } from "../packages/domain/dice.ts";
import {
  act,
  initiative,
  penalties,
  stats,
} from "../packages/domain/engine.ts";
import { selfEffect, spellFactor } from "../packages/domain/play.ts";
import { spellChoices } from "../packages/domain/spells.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

function castOnSelf(name: string, rank: number) {
  const buff = selfEffect(sample, name, rank);
  assert.ok(buff, name);
  return act(sample, [{ kind: "condition", ...buff }]).state;
}

test("Self buffs adjust the right checks only while active", () => {
  const fast = castOnSelf(" Fleet Step ", 1);
  assert.equal(stats(fast, "Speed").total, 60);
  assert.equal(
    stats(act(fast, [{ kind: "advance", seconds: 60 }]).state, "Speed").total,
    30,
  );
  const enlarged = castOnSelf("Enlarge", 4);
  assert.equal(stats(enlarged, "AC").total, 22);
  assert.equal(stats(enlarged, "Reflex").total, 12);
  assert.equal(stats(enlarged, "Fortitude").total, 11);
  assert.equal(enlarged.effects[0].until, sample.time + 300);
  const blessed = castOnSelf("Bless", 1);
  assert.equal(penalties(blessed, "Dex", "attack").total, 1);
  assert.equal(penalties(blessed, "Int", "Spell attacks").total, 1);
  assert.equal(penalties(blessed, "Dex", "damage").total, 0);
  assert.equal(initiative(castOnSelf("Foresight", 9), "Perception")?.total, 14);
  const frenzy = castOnSelf("Moon Frenzy", 5);
  assert.equal(stats(frenzy, "Speed").total, 40);
  assert.equal(selfEffect(sample, "Foresight", 8), undefined);
  assert.equal(selfEffect(sample, "Foresight", 11), undefined);
  assert.equal(selfEffect(sample, "Regenerate", Number.NaN), undefined);
  assert.equal(selfEffect(sample, "Unknown", 9), undefined);
});

test("Heightening changes durations independently of casting time", () => {
  for (const [name, rank, seconds] of [
    ["Invisibility", 3, 600],
    ["Invisibility", 4, 60],
    ["Disappearance", 8, 600],
    ["Water Walk", 3, 600],
    ["Water Walk", 4, 3600],
    ["Jump", 3, 60],
    ["Fly", 6, 300],
    ["Fly", 7, 3600],
    ["See the Unseen", 4, 600],
    ["See the Unseen", 5, 28800],
    ["Oaken Resilience", 2, 600],
    ["Resist Energy", 2, 600],
    ["Mountain Resilience", 4, 1200],
    ["Silence", 2, 60],
    ["Unfettered Movement", 4, 600],
    ["Speak with Animals", 2, 3600],
    ["Truesight", 6, 600],
    ["Indestructibility", 10, 6],
    ["Flicker", 4, 60],
    ["Mirror Image", 2, 60],
    ["Illusory Disguise", 1, 3600],
    ["Runic Body", 1, 60],
    ["Pest Form", 1, 600],
    ["Humanoid Form", 2, 600],
    ["Animal Form", 2, 60],
    ["Insect Form", 3, 60],
    ["Aerial Form", 4, 60],
    ["Plant Form", 5, 60],
    ["Elemental Form", 5, 60],
    ["Monstrosity Form", 8, 60],
    ["Metamorphosis", 9, 60],
    ["Avatar", 10, 60],
    ["Primal Herd", 10, 60],
    ["Nature Incarnate", 10, 60],
  ] as const) {
    const state = castOnSelf(name, rank);
    assert.equal(state.effects[0].until, sample.time + seconds, name);
    assert.equal(
      act(state, [{ kind: "advance", seconds }]).state.effects.length,
      0,
      name,
    );
  }
  assert.equal(selfEffect(sample, "Invisibility", 4)?.label, "Invisible");
  assert.equal(selfEffect(sample, "Jump", 2), undefined);
  assert.equal(selfEffect(sample, "Runic Weapon", 3), undefined);
});

test("Every local spell has an individual source and spell-specific guidance", () => {
  for (const { label, rank } of spellList) {
    const guide = spellGuide(label, rank || 1)!;
    assert.match(
      guide.source ?? "",
      /^https:\/\/2e\.aonprd\.com\/Spells\.aspx\?ID=\d+$/,
      label,
    );
    assert.doesNotMatch(
      guide.hint,
      /Resolve the spell’s effect at the table|Use the result with the spell text/,
      label,
    );
  }
});

test("Cleanse Affliction is selectable before it can counteract", () => {
  assert.equal(bySpellName.get("cleanse affliction")?.rank, 2);
  assert.doesNotMatch(spellGuide("Cleanse Affliction", 2)!.hint, /counteract/i);
  assert.match(spellGuide("Cleanse Affliction", 3)!.hint, /poison/i);
  assert.match(spellGuide("Cleanse Affliction", 4)!.hint, /curse/i);
  for (const [name, extra, advanced] of [
    ["Clear Mind", "confused", "doomed"],
    ["Sound Body", "drained", "petrified"],
  ]) {
    for (const rank of [2, 3, 4, 5, 6, 7, 8, 10]) {
      const hint = spellGuide(name, rank)!.hint.toLowerCase();
      assert.equal(hint.includes(extra), rank >= 4);
      assert.equal(hint.includes(advanced), rank >= 6);
      assert.equal(hint.includes("stunned"), rank >= 8);
    }
  }
});

test("Traditions limit guided choices at each spell's first rank", () => {
  const roles = ["Wizard", "Cleric", "Bard", "Druid"];
  const selections = roles.map((role) => {
    const caster = { ...sample, build: { ...sample.build, role } };
    return Array.from(
      { length: 11 },
      (_, rank) => spellChoices(caster, rank).options,
    );
  });
  for (const [allowed, names] of [
    [
      ["Wizard", "Cleric", "Bard"],
      [
        "Daze",
        "Message",
        "Void Warp",
        "Enfeeble",
        "See the Unseen",
        "Bind Undead",
        "Dream Message",
        "Sending",
        "Scouting Eye",
        "Invoke Spirits",
        "Vampiric Exsanguination",
        "Foresight",
      ],
    ],
    [
      ["Cleric", "Druid"],
      ["Stabilize", "Holy Light", "Execute", "Revival"],
    ],
    [
      ["Cleric", "Bard", "Druid"],
      ["Know the Way", "Cleanse Affliction"],
    ],
    [
      ["Wizard", "Bard"],
      [
        "Force Barrage",
        "Translocate",
        "Wall of Force",
        "Duplicate Foe",
        "Unrelenting Observation",
      ],
    ],
    [
      ["Cleric", "Bard"],
      ["Spirit Link", "Overwhelming Presence"],
    ],
    [
      ["Wizard", "Druid"],
      ["Oaken Resilience", "Insect Form", "Aerial Form", "Implosion"],
    ],
    [
      ["Wizard", "Cleric", "Druid"],
      ["Water Walk", "Safe Passage", "Unfettered Movement", "Massacre"],
    ],
    [
      ["Wizard", "Bard", "Druid"],
      ["Humanoid Form", "Cursed Metamorphosis"],
    ],
    [roles, ["Revealing Light", "Fly", "Remake", "Indestructibility"]],
  ]) {
    for (const name of names) {
      const { rank } = bySpellName.get(name.toLowerCase())!;
      assert.deepEqual(
        roles.filter((_, i) =>
          selections[i][rank].some((x) => x.label === name),
        ),
        allowed,
        name,
      );
    }
  }
});

test("Start-of-turn healing, conditional healing and transferred HP have distinct recipients", () => {
  for (const [r, dice] of [
    [6, "1d8"],
    [7, "1d8"],
    [8, "1d10"],
    [9, "1d12"],
    [10, "1d12"],
  ] as const) {
    const living = spellGuide("Field of Life", r)!;
    const undead = spellGuide("Field of Life", r, 2, "Undead target")!;
    assert.equal(living.healing, dice);
    assert.equal(living.damage, undefined);
    assert.equal(undead.damage, dice);
    assert.equal(undead.type, "vitality");
    assert.equal(undead.healing, undefined);
  }
  assert.equal(spellGuide("Spirit Link", 5)?.healing, "10");
  assert.equal(spellGuide("Regenerate", 8)?.healing, undefined);
  for (const [rank, value] of [
    [7, 15],
    [8, 15],
    [9, 20],
    [10, 20],
  ]) {
    assert.deepEqual(selfEffect(sample, "Regenerate", rank), {
      label: "Regeneration",
      value,
      seconds: 60,
    });
    const hurt = { ...sample, hp: 12 };
    const regenerated = act(hurt, [
      { kind: "condition", ...selfEffect(hurt, "Regenerate", rank)! },
    ]).state;
    assert.equal(regenerated.hp, 12);
    assert.equal(regenerated.effects[0].until, hurt.time + 60);
  }
  assert.equal(spellGuide("Revival", 10)?.healing, "10d8+40");
  assert.equal(spellGuide("Revival", 10, 2, "Dead target")?.healing, undefined);
  assert.equal(spellGuide("Revival", 10, 2, "Dead target")?.reminder, true);
  assert.equal(spellGuide("Stabilize", 1)?.healing, undefined);
});

test("Secondary triggers leave the initial cast intact", () => {
  const ward = spellGuide("Sanctuary", 1)!;
  assert.equal(ward.defense, "None");
  assert.equal(
    spellGuide("Sanctuary", 1, 2, "Attacking the ward")?.defense,
    "Will",
  );
  assert.equal(spellGuide("Wall of Thorns", 5)?.damage, "5d4");
  assert.equal(spellGuide("Wall of Thorns", 5)?.type, "piercing");
  assert.equal(spellGuide("Fiery Body", 8)?.damage, undefined);
  assert.equal(spellGuide("Fiery Body", 8, 2, "Contact")?.damage, "3d6");
  assert.equal(spellGuide("Fiery Body", 9, 2, "Contact")?.damage, "4d6");
  assert.equal(spellGuide("Illusory Creature", 5)?.defense, "None");
  const strike = spellGuide("Illusory Creature", 5, 2, "Image Strike")!;
  assert.equal(strike.damage, "6d4");
  assert.equal(strike.defense, "AC");
  assert.equal(spellFactor(strike, "Critical success"), 2);
  assert.equal(spellGuide("Moon Frenzy", 6, 2, "End frenzy")?.defense, "Will");
});

test("Variants change damage, traits and conditions without mutating other casts", () => {
  const stale = spellGuide("Telekinetic Projectile", 3, 2, "Melee attack")!;
  assert.equal(stale.type, "bludgeoning");
  const staleStars = spellGuide("Falling Stars", 9, 2, "Undead target")!;
  assert.equal(staleStars.type, "fire");
  assert.doesNotMatch(staleStars.traits, /undead/);
  const undead = spellGuide("Execute", 8, 2, "Void healing")!;
  assert.equal(undead.type, "vitality");
  assert.match(undead.traits, /vitality/);
  assert.doesNotMatch(undead.traits, /death|void/);
  assert.match(spellGuide("Execute", 8)!.traits, /death.*void/);
  assert.equal(
    spellGuide("Holy Light", 4, 2, "Unholy target")?.damage,
    "7d6+7d6",
  );
  const divine = spellGuide("Crisis of Faith", 5, 2, "Divine spellcaster")!;
  assert.equal(divine.damage, "10d8");
  assert.deepEqual(divine.effects?.("Failure"), [
    { label: "Stupefied", value: 1, seconds: 6 },
  ]);
  assert.deepEqual(spellGuide("Crisis of Faith", 5)?.effects?.("Failure"), []);
  assert.equal(
    spellGuide("Telekinetic Projectile", 3, 2, "Piercing")?.type,
    "piercing",
  );
  assert.equal(spellGuide("Gouging Claw", 1, 2, "Piercing")?.type, "piercing");
  assert.match(spellGuide("Figment", 1, 2, "Sound")!.traits, /auditory/);
  assert.match(spellGuide("Figment", 1, 2, "Vision")!.traits, /visual/);
  assert.doesNotMatch(
    spellGuide("Illusory Object", 1)!.traits,
    /auditory|olfactory/,
  );
  assert.match(spellGuide("Illusory Object", 2)!.traits, /auditory.*olfactory/);
});

test("Falling Stars scales both parts and only adds impact at the center", () => {
  for (const type of ["Fire", "Electricity", "Cold", "Sonic"]) {
    const edge = spellGuide("Falling Stars", 9, 2, type + " burst")!;
    const center = spellGuide("Falling Stars", 10, 2, type + " center")!;
    assert.equal(edge.type, type.toLowerCase());
    assert.equal(edge.damage, "14d6");
    assert.equal(center.damage, "7d10+16d6");
    assert.ok(center.traits.split(", ").includes(type.toLowerCase()));
    assert.deepEqual(
      degrees.map((d) => spellFactor(center, d)),
      [2, 1, 0.5, 0],
    );
  }
  assert.equal(spellGuide("Massacre", 9)?.atTable, true);
  assert.equal(spellGuide("Cataclysm", 10)?.atTable, true);
});

test("Tangle Vine uses attack outcomes for the Speed penalty and immobilization", () => {
  for (const [rank, seconds] of [
    [1, 6],
    [2, 12],
    [3, 12],
    [4, 60],
    [10, 60],
  ]) {
    const guide = spellGuide("Tangle Vine", rank)!;
    for (const d of degrees) {
      const effects = guide.effects?.(d);
      assert.ok(effects);
      const state = effects.length
        ? act(
            sample,
            effects.map((e) => ({ kind: "condition", ...e })),
          ).state
        : sample;
      const hit = d === "Success" || d === "Critical success";
      assert.equal(stats(state, "Speed").total, hit ? 20 : 30);
      assert.equal(
        state.effects.some((e) => e.label === "Immobilized"),
        d === "Critical success",
      );
      for (const e of effects) assert.equal(e.seconds, seconds);
    }
  }
});

test("Utility spells use distinct rank thresholds for range, targets, walls, runes and resistances", () => {
  for (const [name, rank, expected] of [
    ["Message", 2, /120 feet/],
    ["Message", 3, /500 feet/],
    ["Light", 3, /20 feet/],
    ["Light", 4, /60 feet/],
    ["Telekinetic Hand", 4, /30 feet.*1 Bulk/],
    ["Telekinetic Hand", 7, /60 feet.*2 Bulk/],
    ["Protector Tree", 3, /30 HP/],
    ["Wall of Stone", 6, /50 HP/],
    ["Wall of Stone", 7, /65 HP/],
    ["Wall of Force", 9, /80 HP/],
    ["Wall of Force", 10, /100 HP/],
    ["Oaken Resilience", 5, /resistance 4.*weakness 6/i],
    ["Oaken Resilience", 6, /resistance 6.*weakness 9/i],
    ["Flicker", 5, /resistance 5/i],
    ["Flicker", 8, /resistance 11/i],
    ["Runic Weapon", 5, /\+1.*2 dice/],
    ["Runic Body", 6, /\+2.*3 dice/],
    ["Runic Weapon", 9, /\+3.*4 dice/],
    ["Mountain Resilience", 7, /resistance 10/i],
    ["Mountain Resilience", 10, /resistance 20/i],
    ["Resist Energy", 6, /resistance 10/i],
    ["Resist Energy", 7, /resistance 15/i],
    ["Energy Aegis", 8, /resistance 5/i],
    ["Energy Aegis", 9, /resistance 10/i],
    ["Mystic Armor", 4, /\+1.*AC.*\+1.*save/i],
    ["Mystic Armor", 10, /\+3.*AC.*\+3.*save/i],
  ] as const)
    assert.match(spellGuide(name, rank)!.hint, expected, name);
});
test("Summons share the irregular creature-level progression and require table choices", () => {
  for (const name of [
    "Summon Construct",
    "Summon Animal",
    "Summon Plant or Fungus",
  ])
    for (const [i, level] of [-1, 1, 2, 3, 5, 7, 9, 11, 13, 15].entries()) {
      const guide = spellGuide(name, i + 1)!;
      assert.equal(guide.atTable, true);
      assert.match(guide.hint, new RegExp("level " + level + "\\b", "i"));
    }
});
test("Battle forms present statistics for the applicable rank without applying them to normal Strikes", () => {
  for (const [name, rank, ac, hp, attack] of [
    ["Animal Form", 2, 16, 5, 9],
    ["Animal Form", 3, 17, 10, 14],
    ["Animal Form", 4, 18, 15, 16],
    ["Animal Form", 10, 18, 20, 18],
    ["Insect Form", 3, 18, 10, 13],
    ["Insect Form", 4, 18, 15, 16],
    ["Insect Form", 5, 18, 20, 18],
    ["Aerial Form", 4, 18, 5, 16],
    ["Aerial Form", 5, 18, 10, 18],
    ["Aerial Form", 6, 21, 15, 21],
    ["Elemental Form", 5, 19, 10, 18],
    ["Elemental Form", 6, 22, 15, 23],
    ["Elemental Form", 8, 22, 20, 25],
    ["Plant Form", 5, 19, 12, 17],
    ["Plant Form", 6, 22, 24, 21],
    ["Monstrosity Form", 8, 20, 20, 28],
    ["Monstrosity Form", 9, 22, 25, 31],
    ["Avatar", 10, 25, 30, 33],
    ["Nature Incarnate", 10, 25, 30, 34],
  ] as const) {
    const guide = spellGuide(name, rank)!;
    assert.equal(guide.atTable, true);
    assert.ok(guide.hint.includes("AC " + ac + " + level"), name);
    assert.ok(guide.hint.includes(hp + " temporary HP"), name);
    assert.ok(guide.hint.includes("attack +" + attack), name);
    assert.equal(guide.damage, undefined);
    assert.equal(selfEffect(sample, name, rank)?.adjustment, undefined);
  }
});

test("Disintegrate never doubles both the attack and the follow-up save", () => {
  const attack = spellGuide("Disintegrate", 6)!;
  assert.equal(attack.defense, "AC");
  assert.equal(attack.atTable, true);
  assert.equal(attack.damage, undefined);
  for (const [variant, scale] of [
    ["Save after hit", [2, 1, 0.5, 0]],
    ["Save after critical hit", [2, 2, 1, 0.5]],
  ] as const) {
    assert.ok(spellVariants.get("disintegrate")?.includes(variant));
    const guide = spellGuide("Disintegrate", 8, 2, variant)!;
    assert.equal(guide.damage, "16d10");
    assert.equal(guide.defense, "Fortitude");
    assert.deepEqual(
      degrees.map((d) => spellFactor(guide, d)),
      scale,
    );
  }
});

test("Persistent damage starts only at the triggering attack or save degree and uses the correct variant", () => {
  for (const [name, rank, variant, label, formulas] of [
    ["Acid Grip", 3, undefined, "acid", ["1d6", "1d6", null, null]],
    ["Acid Grip", 4, undefined, "acid", ["2d6", "2d6", null, null]],
    ["Caustic Blast", 5, undefined, "acid", ["3", null, null, null]],
    ["Gouging Claw", 4, "Piercing", "bleed", [null, null, "5", "10"]],
    ["Grim Tendrils", 3, undefined, "bleed", ["6", "3", null, null]],
    ["Needle Darts", 6, undefined, "bleed", [null, null, null, "6"]],
    ["Ignition", 5, "Melee attack", "fire", [null, null, null, "5d6"]],
    [" Ignition ", 2, undefined, "fire", [null, null, null, "2d4"]],
    ["Divine Immolation", 7, "Spirit", "spirit", ["4d6", "4d6", null, null]],
    ["Divine Immolation", 5, undefined, "fire", ["2d6", "2d6", null, null]],
    ["Phantom Pain", 3, undefined, "mental", ["3d4", "3d4", null, null]],
  ] as const) {
    for (const [i, degree] of degrees.entries()) {
      const effect = spellPersistent(name, rank, degree, variant);
      const formula = formulas[i];
      if (!formula) assert.equal(effect, undefined, name + " " + degree);
      else {
        const expected =
          name === "Divine Immolation" && degree === "Critical failure"
            ? { label, formula, multiplier: 2 }
            : { label, formula };
        assert.deepEqual(effect, expected, name + " " + degree);
        const applied = act(sample, [{ kind: "persistent", ...effect! }]).state;
        assert.equal(applied.hp, sample.hp);
        assert.equal(applied.persistent?.[0].formula, formula);
      }
    }
  }
  assert.equal(spellPersistent("Acid Grip", 1, "Failure"), undefined);
  assert.equal(spellPersistent("Fireball", 5, "Critical failure"), undefined);
  assert.equal(spellPersistent("Unknown", 5, "Failure"), undefined);
  assert.equal(spellPersistent("Phantom Pain", 1, undefined), undefined);
  assert.equal(spellPersistent("Gouging Claw", 11, "Success"), undefined);
});

test("Divine Immolation doubles rolled persistent damage once, then stops on recovery", () => {
  const burn = spellPersistent(
    "Divine Immolation",
    5,
    "Critical failure",
    "Spirit",
  )!;
  const burning = act(sample, [{ kind: "persistent", ...burn }]).state;
  const tick = { label: "spirit", dc: 15, face: 14, faces: [2, 3] };
  const hurt = act(burning, [{ kind: "persistentTick", rolls: [tick] }]).state;
  assert.equal(hurt.hp, 38);
  assert.equal(hurt.persistent?.[0].multiplier, 2);
  const recovered = act(hurt, [
    { kind: "persistentTick", rolls: [{ ...tick, face: 15 }] },
  ]).state;
  assert.equal(recovered.hp, 28);
  assert.equal(recovered.persistent, undefined);
});
test("Automatic damage is independent of the poison or lava save", () => {
  for (const [name, rank, variant, type, damage] of [
    ["Spider Sting", 1, "Initial sting", "piercing", "1d4"],
    ["Volcanic Eruption", 9, "Intense heat", "fire", "5d6"],
  ] as const) {
    const extra = spellGuide(name, rank, 2, variant)!;
    assert.equal(extra.defense, "None");
    assert.equal(extra.type, type);
    assert.equal(extra.damage, damage);
    assert.equal(spellFactor(extra), 1);
    assert.equal(spellFactor(spellGuide(name, rank)!, "Critical success"), 0);
  }
  const lava = spellGuide("Volcanic Eruption", 7)!;
  assert.deepEqual(lava.effects?.("Success"), []);
  const encased = act(
    sample,
    lava.effects!("Failure").map((e) => ({ kind: "condition", ...e })),
  ).state;
  assert.equal(stats(encased, "Speed").total, 20);
  assert.equal(stats(encased, "Reflex").total, 12);
  assert.equal(spellGuide("Divine Immolation", 8, 2, "Spirit")?.type, "spirit");
});

test("Flying targets, greased items and later sustains change the rolled effects", () => {
  assert.equal(spellFactor(spellGuide("Gust of Wind", 1)!, "Failure"), 0);
  assert.equal(
    spellFactor(spellGuide("Gust of Wind", 1, 2, "Flying target")!, "Failure"),
    1,
  );
  assert.equal(
    spellFactor(spellGuide("Gust of Wind", 1, 2, "Flying target")!, "Success"),
    0,
  );
  assert.equal(spellGuide("Grease", 1)?.effects?.("Failure")[0].label, "Prone");
  assert.deepEqual(
    spellGuide("Grease", 1, 2, "Item")?.effects?.("Failure") ?? [],
    [],
  );
  assert.equal(spellGuide("Grease", 1, 2, "Item")?.reminder, true);
  const later = spellGuide("Invoke Spirits", 7, 2, "Sustained area")!;
  assert.equal(later.damage, "3d4+3d4");
  assert.deepEqual(later.effects?.("Critical failure"), [
    { label: "Frightened", value: 2, seconds: 0 },
  ]);
  assert.ok(
    spellGuide("Invoke Spirits", 7)
      ?.effects?.("Critical failure")
      .some((x) => x.label === "Fleeing"),
  );
});

test("Conditional status penalties expire and use only the appropriate degree", () => {
  for (const [label, degree] of [
    ["Bane", "Failure"],
    ["Bane", "Critical failure"],
    ["Calm", "Success"],
  ] as const) {
    const guide = spellGuide(label, 2)!;
    const penalty = guide.effects?.(degree)?.[0];
    assert.ok(penalty);
    const state = act(sample, [{ kind: "condition", ...penalty }]).state;
    assert.equal(penalties(state, "Str", "attack").total, -1);
    assert.equal(penalties(state, "Wis", "Spell attacks").total, -1);
    assert.equal(penalties(state, "Str", "damage").total, 0);
    assert.equal(
      act(state, [{ kind: "advance", seconds: 60 }]).state.effects.length,
      0,
    );
    assert.deepEqual(guide.effects?.("Critical success"), []);
  }
  assert.deepEqual(spellGuide("Bane", 1)?.effects?.("Success"), []);
  assert.deepEqual(spellGuide("Calm", 2)?.effects?.("Failure"), []);
  assert.deepEqual(
    spellGuide("Laughing Fit", 2)?.effects?.("Critical failure"),
    [{ label: "Prone", value: 1, seconds: 0 }],
  );
});

test("Rules without a named guide keep their cast timing and defer unmodeled outcomes", async () => {
  const { spellRules } = await import("../packages/content/spell-rules.ts");
  const name = "test-only beacon";
  try {
    for (const defense of ["None", "Will"] as const) {
      spellRules.set(name, {
        actions: 3,
        basic: false,
        traits: "light",
        defense,
        id: 0,
      });
      const guide = spellGuide(name, 2);
      assert.ok(guide?.atTable);
      assert.equal(guide.defense, defense);
      assert.equal(guide.actions, 3);
      assert.equal(guide.source, undefined);
      assert.match(
        guide.hint,
        defense === "None" ? /No standard save/ : /spell text/,
      );
    }
  } finally {
    spellRules.delete(name);
  }
});
test("A witch keeps the patron's first lesson if a catalog omits it, once per list", async () => {
  const { recommend, assemble } = await import("../packages/domain/planner.ts");
  const s = assemble(
    recommend({ name: "Tess", role: "Witch", path: "The Inscribed One" }),
    [],
  );
  const i = spellList.findIndex((x) => x.label === "Runic Weapon");
  assert.ok(i >= 0);
  const [lesson] = spellList.splice(i, 1);
  const choices = () =>
    spellChoices(s, 1).options.filter((x) => x.label === lesson.label);
  try {
    assert.deepEqual(choices(), [
      { label: "Runic Weapon", rank: 1, traditions: ["Arcane"] },
    ]);
    assert.ok(
      !spellChoices(s, 0).options.some((x) => x.label === lesson.label),
    );
  } finally {
    spellList.splice(i, 0, lesson);
  }
  assert.equal(choices().length, 1);
});
