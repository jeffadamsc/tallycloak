import { test } from "node:test";
import assert from "node:assert/strict";
import {
  battleSchema,
  combatant,
  newBattle,
  type Battle,
} from "../packages/domain/battle.ts";
import {
  cardAction,
  checkModifiers,
  declareAction,
  interrupt,
  resolveAction,
  overrideResult,
  type ActionInput,
} from "../packages/domain/combat.ts";
import { combatSpell, spellChoices } from "../packages/domain/battle-magic.ts";
import { advancePhase, addEffect } from "../packages/domain/initiative.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import { applyDamage } from "../packages/domain/battle-damage.ts";

const load = (b: Battle) => battleSchema.parse(JSON.parse(JSON.stringify(b)));
const attack: ActionInput = {
  action: {
    name: "Slash",
    cost: 1,
    kind: "Strike",
    attack: 10,
    damage: "1d8+3",
    damageType: "slashing",
    effect: "",
  },
  targets: [{ id: "a", face: 10 }],
  rolled: 8,
};
function duel() {
  const b = newBattle(
    ["c", "a", "u"].map((id, i) =>
      combatant({
        id,
        name: id,
        level: 5,
        hp: 50,
        maxHp: 90,
        ac: 20,
        kind: i ? "npc" : "pc",
        traits: i === 2 ? "undead" : "human",
        fortitude: 6,
        will: 6,
        reflex: 6,
        spellDC: 18,
        spellAttack: 8,
      }),
    ),
  );
  b.order = ["c", "a", "u"];
  b.current = "c";
  b.phase = "act";
  b.fighters[0].actions = 3;
  return b;
}

test("Aquatic defenses, off-guard, through-water and range penalties respect swim Speed and Underwater Marauder", () => {
  const b = duel(),
    [c, t] = b.fighters;
  t.environment = "underwater";
  const slash = checkModifiers(c, t, attack.action, { id: "a" });
  assert.equal(slash.dc, 18);
  assert.equal(slash.bonus, 8);
  assert.equal(applyDamage(b, "a", 12, "acid").fighters[1].hp, 43);
  t.resistances = "fire 8";
  assert.equal(applyDamage(b, "a", 12, "fire").fighters[1].hp, 46);
  t.swimSpeed = 15;
  c.underwaterMarauder = true;
  assert.equal(checkModifiers(c, t, attack.action, { id: "a" }).bonus, 10);
  assert.equal(checkModifiers(c, t, attack.action, { id: "a" }).dc, 20);
  const axe = { ...attack.action, range: 20 };
  assert.equal(checkModifiers(c, t, axe, { id: "a", distance: 20 }).bonus, 6);
  assert.throws(
    () => checkModifiers(c, t, axe, { id: "a", distance: 61 }),
    /range/,
  );
  c.environment = "underwater";
  assert.throws(
    () =>
      declareAction(b, {
        action: combatSpell(c, "Fireball", 3),
        targets: [{ id: "a" }],
      }),
    /underwater/i,
  );
  const pending = declareAction(b, {
    ...attack,
    extraDamage: [
      { type: "fire", formula: "6" },
      { type: "cold", formula: "4" },
    ],
  });
  assert.equal(resolveAction(pending).fighters[1].hp, 38);
});

test("Concealment, hidden targeting, grabbed and stupefied casting save flat checks, keep costs and skip failed effects", () => {
  const b = duel();
  b.detection.push({ observer: "c", target: "a", state: "hidden" });
  const miss = load(
    declareAction(b, { ...attack, targets: [{ id: "a", face: 20, flat: 10 }] }),
  );
  assert.match(miss.pending!.results[0].summary, /DC 11/);
  assert.equal(miss.fighters[0].attacks, 1);
  assert.equal(resolveAction(miss).fighters[1].hp, 50);
  assert.equal(
    resolveAction(
      declareAction(b, {
        ...attack,
        targets: [{ id: "a", face: 10, flat: 11 }],
      }),
    ).fighters[1].hp,
    42,
  );
  assert.equal(
    resolveAction(
      declareAction(b, {
        ...attack,
        targets: [{ id: "u", face: 10, concealed: true, flat: 4 }],
      }),
    ).fighters[2].hp,
    50,
  );
  b.fighters[0].effects.push(
    { label: "Stupefied", value: 2, public: false, timing: "manual" },
    { label: "Grabbed", value: 1, public: false, timing: "manual" },
  );
  const fail = load(
    declareAction(b, {
      action: combatSpell(b.fighters[0], "Fireball", 3),
      targets: [{ id: "a", face: 4 }],
      rolled: 18,
      flat: 6,
    }),
  );
  assert.equal(fail.fighters[0].actions, 1);
  assert.match(fail.pending!.failedCheck!, /DC 7/);
  assert.equal(resolveAction(fail).fighters[1].hp, 50);
  const pass = resolveAction(
    declareAction(b, {
      action: combatSpell(b.fighters[0], "Fireball", 3),
      targets: [{ id: "a", face: 4 }],
      rolled: 18,
      flat: 7,
    }),
  );
  assert.equal(pass.fighters[1].hp, 32);
});
test("Heightened Heal and Harm split living and undead targets with one roll, correct saves and no free healing", () => {
  const b = duel(),
    [c] = b.fighters;
  const area = declareAction(b, {
    action: combatSpell(c, "Heal", 3, 3),
    targets: [{ id: "a" }, { id: "u", face: 9 }],
    rolled: 12,
  });
  const done = resolveAction(load(area));
  assert.equal(done.fighters[0].actions, 0);
  assert.equal(done.fighters[1].hp, 62);
  assert.equal(done.fighters[2].hp, 38);
  const harm = resolveAction(
    declareAction(b, {
      action: combatSpell(c, "Harm", 2, 2),
      targets: [{ id: "u" }],
      rolled: 8,
    }),
  );
  assert.equal(harm.fighters[2].hp, 74);
  const hit = resolveAction(
    declareAction(b, {
      action: combatSpell(c, "Harm", 2, 2),
      targets: [{ id: "a", face: 16 }],
      rolled: 8,
    }),
  );
  assert.equal(hit.fighters[1].hp, 46);
  assert.throws(
    () =>
      declareAction(b, {
        action: combatSpell(c, "Harm", 2, 2),
        targets: [{ id: "a" }, { id: "u" }],
      }),
    /single target/i,
  );
});

test("Spell guidance carries conditions, save revisions, source durations and target immunities through reload", () => {
  const b = duel(),
    [c, t, u] = b.fighters;
  u.immunities = "mental";
  const fear = declareAction(b, {
    action: combatSpell(c, "Fear", 3),
    targets: [
      { id: "a", face: 9 },
      { id: "u", face: 4 },
    ],
  });
  assert.equal(t.effects.length, 0);
  const changed = overrideResult(
    load(fear),
    "a",
    { degree: "Critical failure" },
    "special weakness",
  );
  const done = resolveAction(load(changed));
  assert.deepEqual(
    done.fighters[1].effects.map((e) => [e.label, e.value]),
    [
      ["Frightened", 3],
      ["Fleeing", 1],
    ],
  );
  assert.equal(done.fighters[1].effects[1].source, "c");
  assert.equal(done.fighters[1].effects[1].rounds, 1);
  assert.equal(done.fighters[2].effects.length, 0);
  assert.equal(resolveAction(fear, "cancel").fighters[1].effects.length, 0);
  const slowed = resolveAction(
    declareAction(b, {
      action: combatSpell(c, "Slow", 3),
      targets: [{ id: "a", face: 10 }],
    }),
  );
  assert.equal(slowed.fighters[1].effects[0].rounds, 10);
  assert.equal(
    advancePhase(advancePhase(advancePhase(slowed))).fighters[1].actions,
    2,
  );
  const haste = resolveAction(
    declareAction(b, {
      action: combatSpell(c, "Haste", 3),
      targets: [{ id: "a" }],
    }),
  );
  assert.equal(
    advancePhase(advancePhase(advancePhase(haste))).fighters[1].actions,
    4,
  );
  assert.throws(() => combatSpell(c, "Slow", 1), /rank/i);
  for (const name of spellChoices) assert.ok(combatSpell(c, name, 5).effect);
});

test("Off-guard precision and Vicious Swing scale with level and use the correct attack count", () => {
  const b = duel();
  assert.throws(
    () => declareAction(b, { ...attack, sneakAttack: true }),
    /off-guard/i,
  );
  const off = addEffect(b, "a", {
    label: "Off-guard",
    value: 1,
    timing: "manual",
    public: false,
  });
  const sneak = declareAction(off, { ...attack, sneakAttack: true });
  assert.equal(sneak.pending!.extraDamage![0].formula, "2d6");
  assert.equal(sneak.pending!.extraDamage![0].kind, "precision");
  b.fighters[0].level = 10;
  const swing = load(declareAction(b, { ...attack, viciousSwing: true }));
  assert.equal(swing.pending!.extraDamage![0].formula, "2d8");
  assert.equal(swing.fighters[0].actions, 1);
  assert.equal(swing.fighters[0].attacks, 2);
  assert.equal(swing.pending!.cost, 2);
  const final = declareAction(resolveAction(swing), attack);
  assert.equal(final.pending!.results[0].check!.bonus, 0);
});
test("Prepared and repertoire spells keep their cost, correct attack mode and shared resource caps", () => {
  const b = duel(),
    [c] = b.fighters;
  c.abilities = ["Fireball", "Slow"].map((name) => ({
    ...combatSpell(c, name, 3),
    pool: "arcane-r3",
    uses: 1,
  }));
  const spent = declareAction(b, {
    action: cardAction(c, 0),
    targets: [{ id: "a", face: 12 }],
    rolled: 18,
  });
  const next = resolveAction(load(spent));
  next.fighters[0].actions = 3;
  assert.throws(
    () =>
      declareAction(next, {
        action: cardAction(c, 1),
        targets: [{ id: "a", face: 1 }],
      }),
    /uses/,
  );
  c.abilities = [combatSpell(c, "Ignition", 3)];
  assert.equal(cardAction(c, 0).kind, "Spell attack");
  assert.equal(cardAction(c, 0).ammunition, false);
});

test("Ambient breath follows attacks, spoken and silent spells, critical hits, and resisted critical save failures", () => {
  const b = duel(),
    [c, t] = b.fighters;
  c.air = { rounds: 5, saves: 0 };
  t.air = { rounds: 2, saves: 0 };
  const hit = resolveAction(
    declareAction(b, { ...attack, targets: [{ id: "a", face: 20 }] }),
  );
  assert.equal(hit.fighters[0].air!.exerted, true);
  assert.equal(hit.fighters[1].air!.rounds, 1);
  t.immunities = "fire";
  const spell = {
    action: combatSpell(c, "Fireball", 3),
    targets: [{ id: "a", face: 1 }],
    rolled: 10,
  };
  const casting = declareAction(b, spell);
  assert.equal(casting.fighters[0].air!.rounds, 0);
  assert.equal(resolveAction(casting).fighters[1].air!.rounds, 1);
  assert.equal(resolveAction(casting, "cancel").fighters[1].air!.rounds, 2);
  const silent = declareAction(b, { ...spell, silent: true });
  assert.equal(silent.fighters[0].air!.rounds, 5);
  assert.equal(silent.fighters[0].air!.exerted, true);
});

test("Willing healing requires range, not a spell DC, while damaging targets still save", () => {
  const b = duel(),
    [c] = b.fighters;
  delete c.spellDC;
  const action = combatSpell(c, "Heal", 1, 1);
  const cast = { action, targets: [{ id: "a", distance: 5 }], rolled: 4 };
  assert.equal(resolveAction(declareAction(b, cast)).fighters[1].hp, 54);
  assert.throws(
    () => declareAction(b, { ...cast, distance: 10, targets: [{ id: "a" }] }),
    /range/i,
  );
  assert.throws(
    () => declareAction(b, { ...cast, targets: [{ id: "u" }] }),
    /save and DC/,
  );
});
test("Incapacitation compares target level with twice the spell rank before applying effects", () => {
  const b = duel(),
    [c] = b.fighters;
  for (const [rank, expected] of [
    [2, "Success"],
    [3, "Failure"],
  ] as const) {
    const cast = load(
      declareAction(b, {
        action: combatSpell(c, "Dizzying Colors", rank),
        targets: [{ id: "a", face: 10 }],
      }),
    );
    assert.equal(cast.pending!.results[0].degree, expected);
    assert.ok(resolveAction(cast).fighters[1].effects.length);
  }
});
test("Reactive Strike ignores MAP even on the reactor's own turn and disrupts only the triggering manipulate action on a critical hit", () => {
  const b = duel(),
    [c] = b.fighters;
  c.reaction = true;
  c.abilities = [
    attack.action,
    {
      name: "Reactive Strike",
      cost: "reaction",
      effect: "Make a melee Strike.",
    },
  ];
  c.attacks = 1;
  const first = declareAction(b, attack);
  for (const [face, traits, disrupt] of [
    [20, "manipulate", true],
    [10, "manipulate", false],
    [20, "move", false],
  ] as const) {
    const trigger = interrupt(first, {
      actor: "a",
      mode: "Free action",
      input: {
        action: {
          name: "Respond",
          kind: "Special",
          effect: "",
          cost: 0,
          traits,
        },
        targets: [],
      },
    });
    const strike = load(
      interrupt(trigger, {
        actor: "c",
        mode: "Reaction",
        input: {
          action: cardAction(c, 1),
          targets: [{ id: "a", face }],
          rolled: 6,
        },
      }),
    );
    assert.equal(strike.pending!.results[0].check!.bonus, 10);
    assert.equal(strike.fighters[0].attacks, 2);
    const resolved = load(resolveAction(strike));
    assert.equal(resolved.pending!.action, disrupt ? "Slash" : "Respond");
    assert.equal(resolved.fighters[1].hp, face === 20 ? 38 : 44);
    assert.equal(resolved.fighters[0].reaction, false);
  }
});
test("Frostbite affects the next bludgeoning roll without stacking and Void Warp skips nonliving targets", () => {
  const b = duel(),
    [c] = b.fighters;
  const cast = (spell: string, id: string) =>
    resolveAction(
      declareAction(b, {
        action: combatSpell(c, spell, 3),
        targets: [{ id, face: 1 }],
        rolled: 7,
      }),
    );
  const chilled = load(cast("Frostbite", "a"));
  assert.equal(applyDamage(chilled, "a", 5, "bludgeoning").fighters[1].hp, 28);
  chilled.fighters[1].weaknesses = "bludgeoning 4";
  assert.equal(applyDamage(chilled, "a", 5, "bludgeoning").fighters[1].hp, 27);
  assert.deepEqual(cast("Void Warp", "u").fighters[2].effects, []);
});
test("Soothe improves saves against mental effects for a minute only", () => {
  const b = duel(),
    [c] = b.fighters;
  const done = load(
    resolveAction(
      declareAction(b, {
        action: combatSpell(c, "Soothe", 2),
        targets: [{ id: "a" }],
        rolled: 12,
      }),
    ),
  );
  const t = done.fighters[1];
  assert.equal(t.hp, 62);
  assert.equal(t.effects[0].rounds, 10);
  assert.equal(
    checkModifiers(c, t, combatSpell(c, "Fear", 1), { id: t.id }).bonus,
    8,
  );
  assert.equal(
    checkModifiers(c, t, combatSpell(c, "Slow", 3), { id: t.id }).bonus,
    6,
  );
});
test("Critical spell attacks queue one persistent effect per type, retain the stronger damage and respect immunities", () => {
  const b = duel(),
    [c] = b.fighters;
  for (const [name, type, formula] of [
    ["Ignition", "fire", "3d4"],
    ["Needle Darts", "bleed", "3"],
  ]) {
    const cast = (b: Battle, rank: number) =>
      load(
        resolveAction(
          declareAction(b, {
            action: combatSpell(c, name, rank),
            targets: [{ id: "a", face: 20 }],
            rolled: 2,
          }),
        ),
      );
    const next = cast(b, 3);
    const [e] = next.fighters[1].effects;
    assert.deepEqual(
      [e.timing, e.damageType, e.damage, e.dc],
      ["persistent", type, formula, 15],
    );
    next.fighters[0].actions = 3;
    next.fighters[0].attacks = 0;
    assert.deepEqual(cast(next, 1).fighters[1].effects, [e]);
    assert.equal(
      cast(next, 4).fighters[1].effects[0].damage,
      type === "fire" ? "4d4" : "4",
    );
    next.fighters[1].effects = [];
    next.fighters[1].immunities = type;
    assert.deepEqual(cast(next, 1).fighters[1].effects, []);
  }
});

test("Generated clerics count the divine font separately from prepared Heal and apply the healing bonus once", () => {
  const b = duel(),
    [c] = b.fighters;
  c.abilities = createClassNpc(
    { role: "Cleric", path: "Warpriest" },
    5,
    "priest",
  ).actions;
  const font = c.abilities.findIndex(
    (a) => a.spell === "Heal" && a.pool === "Divine font",
  );
  const prepared = c.abilities.findIndex((a) => a.spell === "Heal" && !a.pool);
  const action = cardAction(c, font);
  assert.deepEqual(
    [action.damage, action.dc, action.uses, action.pool],
    ["3d8", 21, 5, "Divine font"],
  );
  const done = load(
    resolveAction(
      declareAction(b, { action, targets: [{ id: "a" }], rolled: 8 }),
    ),
  );
  assert.equal(done.fighters[1].hp, 82);
  assert.equal(done.fighters[0].spent[font], 1);
  done.fighters[0].actions = 3;
  const healed = load(
    resolveAction(
      declareAction(done, {
        action: cardAction(c, prepared),
        targets: [{ id: "c" }],
        rolled: 3,
      }),
    ),
  );
  assert.equal(healed.fighters[0].hp, 61);
  assert.equal(healed.fighters[0].spent[prepared], 1);
  assert.equal(healed.fighters[0].spent[font], 1);
});

test("Melee Ignition uses persistent d6s and leaves competing die sizes for a logged GM choice", () => {
  const b = duel(),
    [c, t] = b.fighters;
  const cast = () =>
    load(
      resolveAction(
        declareAction(b, {
          action: { ...combatSpell(c, "Ignition", 2), damage: "3d6" },
          targets: [{ id: "a", face: 20 }],
          rolled: 5,
        }),
      ),
    );
  assert.equal(cast().fighters[1].effects[0].damage, "2d6");
  t.effects.push({
    label: "Burn",
    value: 1,
    public: false,
    timing: "persistent",
    damage: "3d4",
    damageType: "fire",
  });
  const result = cast();
  assert.deepEqual(result.fighters[1].effects, t.effects);
  assert.ok(result.log.some((l) => l.includes("compare 2d6 persistent fire")));
});
