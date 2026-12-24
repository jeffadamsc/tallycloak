import { test } from "node:test";
import assert from "node:assert/strict";
import {
  battleSchema,
  combatant,
  newBattle,
  type Battle,
} from "../packages/domain/battle.ts";
import { createNpc, type NpcRole } from "../packages/domain/npcs.ts";
import {
  cardAction,
  declareAction,
  resolveAction,
  interrupt,
  blockAttack,
  overrideResult,
  checkModifiers,
  canBlock,
  present,
  type CombatAction,
  type ActionInput,
} from "../packages/domain/combat.ts";
import { advancePhase } from "../packages/domain/initiative.ts";
import {
  applyDamageParts,
  previewDamage,
} from "../packages/domain/battle-damage.ts";

function fight(role: NpcRole = "guard") {
  const npc = createNpc(role, 3, "g", "Mara");
  const b = newBattle([
    combatant({
      ...npc,
      kind: "npc",
      maxHp: npc.hp,
      abilities: npc.actions,
      actions: 3,
    }),
    ...["a", "b", "c", "d"].map((id) =>
      combatant({
        kind: "pc",
        id,
        name: id,
        level: 5,
        hp: 30,
        maxHp: 30,
        ac: 20,
        reflex: 6,
        reaction: true,
      }),
    ),
  ]);
  b.order = b.fighters.map((f) => f.id);
  b.current = "g";
  b.phase = "act";
  return b;
}
function withMinion(
  bond: "Companion" | "Mounted companion" | "Familiar" | "Summon",
) {
  const b = fight();
  b.current = "a";
  const owner = b.fighters[1];
  owner.actions = 2;
  owner.attacks = 1;
  b.fighters.push(
    combatant({
      kind: "npc",
      id: "pet",
      name: "Scout",
      controller: "a",
      bond,
      level: 2,
      side: "party",
      hp: 6,
      maxHp: 30,
      significant: true,
      acted: 1,
      actions: 2,
    }),
  );
  return b;
}
const load = (b: Battle) => battleSchema.parse(JSON.parse(JSON.stringify(b)));
const strike: CombatAction = {
  kind: "Strike",
  name: "Sword",
  attack: 12,
  cost: 1,
  effect: "",
  damage: "1d8+4",
  damageType: "slashing",
  reach: 5,
};
const slash: ActionInput = {
  action: strike,
  targets: [{ id: "a", face: 8 }],
  rolled: 10,
};

test("Commanded minions act on the controller's turn, using their own actions and attacks", () => {
  const b = withMinion("Companion");
  const pet = b.fighters.at(-1)!;
  const input = { ...slash, targets: [{ id: "g", face: 8 }] };
  assert.ok(present(b, pet));
  const p = load(declareAction(b, input, "pet"));
  assert.equal(p.pending!.actor, "pet");
  assert.equal(p.pending!.results[0].check!.bonus, 12);
  assert.equal(p.fighters[1].actions, 2);
  assert.equal(p.fighters.at(-1)!.actions, 1);
  assert.equal(p.current, "a");
  const second = declareAction(resolveAction(p), input, "pet");
  assert.equal(second.pending!.results[0].check!.bonus, 7);
  assert.equal(second.fighters.at(-1)!.attacks, 2);
  assert.equal(second.fighters[1].attacks, 1);
  assert.throws(() =>
    declareAction(
      resolveAction(second),
      { ...input, action: { ...strike, cost: 0 } },
      "pet",
    ),
  );
  assert.throws(() => declareAction(b, input, "b"));
  assert.throws(() => declareAction({ ...b, round: 2 }, input, "pet"));
  b.current = "g";
  assert.throws(() => declareAction(b, input, "pet"));
  const hit = resolveAction(
    declareAction(b, { ...slash, targets: [{ id: "pet", face: 10 }] }),
  );
  assert.equal(
    hit.fighters.at(-1)!.effects.find((e) => e.label === "Dying")?.value,
    2,
  );
  assert.deepEqual(hit.order, b.order);
  b.order = ["g"];
  assert.equal(present(b, pet), false);
  b.fighters[1].delayed = true;
  assert.ok(present(b, pet));
});

test("Mounted companions and riders share attacks both ways, including the selected weapon's agile penalty", () => {
  const b = withMinion("Mounted companion");
  const input = { ...slash, targets: [{ id: "g", face: 16 }] };
  const mount = load(declareAction(b, input, "pet"));
  assert.equal(mount.pending!.results[0].check!.bonus, 7);
  assert.equal(mount.fighters.at(-1)!.attacks, 2);
  assert.equal(mount.fighters[1].attacks, 2);
  const rider = load(
    declareAction(
      resolveAction(mount),
      { ...input, action: { ...strike, agile: true } },
      "a",
    ),
  );
  assert.equal(rider.pending!.results[0].check!.bonus, 4);
  assert.equal(rider.fighters[1].attacks, 3);
  assert.equal(rider.fighters.at(-1)!.attacks, 3);
});

test("Riders take a Reflex penalty, move with their mount and can dismount after responses", () => {
  const b = withMinion("Mounted companion");
  const save: ActionInput = {
    action: {
      name: "Blast",
      kind: "Save",
      save: "Reflex",
      dc: 16,
      effect: "",
      cost: 1,
    },
    targets: [{ id: "a", face: 10 }],
  };
  const move: ActionInput = {
    action: { kind: "Move", name: "Stride", cost: 1, effect: "" },
    targets: [],
    distance: 15,
    destination: "Gate",
  };
  assert.equal(declareAction(b, save).pending!.results[0].check!.bonus, 4);
  assert.throws(() => declareAction(b, move), /dismount/i);
  const moved = resolveAction(load(declareAction(b, move, "pet")));
  assert.equal(moved.fighters[1].position, "Gate");
  assert.equal(moved.fighters.at(-1)!.position, "Gate");
  const dismount: ActionInput = {
    action: { ...move.action, name: "Dismount" },
    targets: [],
    destination: "Beside gate",
  };
  const pending = load(declareAction(moved, dismount));
  assert.equal(
    resolveAction(pending, "Interrupted").fighters.at(-1)!.bond,
    "Mounted companion",
  );
  const apart = resolveAction(pending);
  assert.equal(apart.fighters[1].position, "Beside gate");
  assert.equal(apart.fighters.at(-1)!.position, "Gate");
  assert.equal(apart.fighters.at(-1)!.bond, "Companion");
  assert.throws(() => declareAction(apart, dismount), /mounted/i);
  assert.equal(declareAction(apart, save).pending!.results[0].check!.bonus, 6);
});

test("A familiar can Escape but cannot make a Strike or other attack", () => {
  const b = withMinion("Familiar");
  assert.throws(() => declareAction(b, slash, "pet"), /familiar/i);
  const action: CombatAction = {
    kind: "Skill",
    name: "Escape",
    effect: "",
    attack: 6,
    dc: 18,
    cost: 1,
    attackTrait: true,
  };
  assert.throws(
    () =>
      declareAction(
        b,
        { ...slash, action: { ...action, name: "Trip" } },
        "pet",
      ),
    /familiar/i,
  );
  const escape = declareAction(
    b,
    { action, targets: [{ id: "g", face: 12 }] },
    "pet",
  );
  assert.equal(escape.pending!.results[0].degree, "Success");
  assert.equal(escape.fighters.at(-1)!.attacks, 1);
});

test("A summon appears after casting and is banished at zero HP even on a nonlethal hit", () => {
  const b = withMinion("Summon");
  const pet = b.fighters.at(-1)!;
  pet.acted = 0;
  const input = {
    ...slash,
    targets: [{ id: "pet", face: 10 }],
    action: { ...strike, nonlethal: true },
  };
  assert.equal(present(b, pet), false);
  assert.throws(() => declareAction(b, input));
  pet.acted = 1;
  assert.ok(present(b, pet));
  const end = resolveAction(load(declareAction(b, input)));
  const gone = end.fighters.at(-1)!;
  assert.equal(gone.out, true);
  assert.equal(gone.actions, 0);
  assert.deepEqual(gone.effects, []);
  assert.deepEqual(end.order, b.order);
});

test("Nonlethal immunity prevents damage, knockout and Shield Block on a physical Strike", () => {
  const b = fight();
  const f = b.fighters[1];
  f.hp = 8;
  f.shield = 12;
  f.hardness = 3;
  f.immunities = "nonlethal";
  const p = load(
    declareAction(b, {
      ...slash,
      action: { ...strike, damageType: "bludgeoning", nonlethal: true },
    }),
  );
  const r = p.pending!.results[0];
  assert.equal(r.damage, 10);
  assert.equal(previewDamage(f, r.damage, r.type, r).final, 0);
  assert.equal(canBlock(p, f.id), false);
  assert.throws(() => blockAttack(p, f.id));
  const end = resolveAction(p);
  assert.deepEqual(end.fighters[1], f);
  assert.deepEqual(end.order, b.order);
  assert.equal(canBlock(declareAction(b, slash), f.id), true);
  const compound = applyDamageParts(
    b,
    f.id,
    [
      { amount: 8, type: "bludgeoning" },
      { amount: 2, type: "fire" },
    ],
    { nonlethal: true },
  );
  assert.deepEqual(compound.fighters[1], f);
});

test("A nonlethal weakness and resistance use the same trait in the preview, Shield Block and settlement", () => {
  const b = fight();
  const f = b.fighters[1];
  f.shield = 10;
  f.hardness = 3;
  f.resistances = "nonlethal 5";
  f.weaknesses = "nonlethal 2";
  const p = declareAction(b, {
    ...slash,
    action: { ...strike, nonlethal: true },
  });
  const r = p.pending!.results[0];
  assert.equal(previewDamage(f, r.damage, r.type, r).final, 7);
  assert.equal(previewDamage(f, r.damage, r.type).final, 10);
  const end = resolveAction(blockAttack(p, "a"));
  assert.equal(end.fighters[1].hp, 26);
  assert.equal(end.fighters[1].shield, 6);
});

const condition = (label: string, value = 1) => ({
  label,
  value,
  timing: "manual" as const,
  public: false,
});

test("Confused, grabbed, restrained and paralyzed each make a target off-guard once", () => {
  const [f, t] = fight().fighters;
  for (const label of ["Confused", "Grabbed", "Restrained", "Paralyzed"]) {
    t.effects = [condition(label)];
    assert.equal(checkModifiers(f, t, strike, { id: "a" }).dc, 18);
    assert.equal(checkModifiers(f, t, strike, { id: "a", flank: true }).dc, 18);
  }
});

test("Ability penalties apply to the relevant AC, save or check, using the worst status penalty", () => {
  const [f, t] = fight().fighters;
  t.effects = [
    condition("Clumsy", 2),
    condition("Fatigued"),
    condition("Stupefied", 3),
  ];
  f.effects = [
    condition("Stupefied", 2),
    condition("Enfeebled", 3),
    condition("Clumsy"),
    condition("Frightened"),
  ];
  const target = { id: t.id };
  assert.deepEqual(checkModifiers(f, t, strike, target), {
    bonus: 9,
    dc: 18,
    penalty: 0,
    rangePenalty: 0,
  });
  assert.equal(
    checkModifiers(f, t, { ...strike, range: 30 }, target).bonus,
    11,
  );
  assert.equal(
    checkModifiers(f, t, { ...strike, dexterityAttack: true }, target).bonus,
    11,
  );
  assert.equal(
    checkModifiers(f, t, { ...strike, kind: "Spell attack" }, target).bonus,
    10,
  );
  assert.equal(
    checkModifiers(
      f,
      t,
      { ...strike, kind: "Skill", name: "Athletics" },
      target,
    ).bonus,
    9,
  );
  const save: CombatAction = {
    kind: "Save",
    name: "Cone",
    cost: 2,
    dc: 20,
    save: "Reflex",
    spellDC: true,
    effect: "",
  };
  assert.deepEqual(checkModifiers(f, t, save, target), {
    bonus: 4,
    dc: 18,
    penalty: 0,
    rangePenalty: 0,
  });
  assert.equal(
    checkModifiers(f, t, { ...save, spellDC: false }, target).dc,
    19,
  );
  assert.equal(
    checkModifiers(f, t, { ...save, save: "Will" }, target).bonus,
    -3,
  );
  assert.equal(
    checkModifiers(f, t, { ...save, save: "Fortitude" }, target).bonus,
    -1,
  );
  t.effects.push(condition("Drained", 4));
  assert.equal(
    checkModifiers(f, t, { ...save, save: "Fortitude" }, target).bonus,
    -4,
  );
});

test("Using a weapon against its lethal or nonlethal trait costs one circumstance penalty, even while prone", () => {
  const [f, t] = fight().fighters;
  const target = { id: t.id };
  for (const nonlethal of [true, false]) {
    const a = { ...strike, nonlethal, weaponNonlethal: !nonlethal };
    assert.equal(checkModifiers(f, t, a, target).bonus, 10);
    assert.equal(
      checkModifiers(f, t, { ...a, weaponNonlethal: nonlethal }, target).bonus,
      12,
    );
    f.effects = [condition("Prone")];
    assert.equal(checkModifiers(f, t, a, target).bonus, 10);
    f.effects = [];
  }
});

test("An enfeebled melee attacker adjusts Strength damage before doubling but leaves entered totals and ranged damage alone", () => {
  const b = fight();
  b.fighters[0].effects = [condition("Enfeebled", 2)];
  const input = {
    action: { ...strike, damage: "8" },
    targets: [{ id: "a", face: 20 }],
  };
  assert.equal(declareAction(b, input).pending!.results[0].damage, 12);
  assert.equal(
    declareAction(b, { ...input, rolled: 7 }).pending!.results[0].damage,
    14,
  );
  assert.equal(
    declareAction(b, { ...input, action: { ...input.action, range: 30 } })
      .pending!.results[0].damage,
    16,
  );
  assert.equal(
    declareAction(b, {
      ...input,
      action: { ...input.action, strengthDamage: false },
    }).pending!.results[0].damage,
    16,
  );
});

test("Prone actors crawl or stand, with movement and posture applied only after responses", () => {
  const b = fight();
  const actor = b.fighters[0];
  const move = (name: string, distance = 5): ActionInput => ({
    action: { name, kind: "Move", effect: "", cost: 1 },
    targets: [],
    destination: "Under arch",
    distance,
  });
  assert.throws(() => declareAction(b, move("Stand")), /prone/i);
  assert.throws(() => declareAction(b, move("Crawl")), /prone/i);
  actor.speed = 5;
  assert.throws(() => declareAction(b, move("Step")), /Speed/);
  actor.effects = [condition("Prone")];
  assert.throws(() => declareAction(b, move("Crawl")), /Speed/);
  actor.speed = 25;
  assert.throws(() => declareAction(b, move("Stride")), /prone/i);
  assert.throws(() => declareAction(b, move("Crawl", 10)), /distance/);
  const crawled = resolveAction(load(declareAction(b, move("Crawl"))));
  assert.equal(crawled.fighters[0].position, "Under arch");
  assert.equal(crawled.fighters[0].effects[0].label, "Prone");
  const pending = load(
    declareAction(crawled, { action: move("Stand").action, targets: [] }),
  );
  assert.equal(
    resolveAction(pending, "Interrupted").fighters[0].effects[0].label,
    "Prone",
  );
  const stood = resolveAction(pending);
  assert.deepEqual(stood.fighters[0].effects, []);
  assert.equal(stood.fighters[0].position, "Under arch");
  assert.equal(stood.fighters[0].actions, 1);
  for (const label of ["Immobilized", "Grabbed", "Restrained", "Paralyzed"]) {
    actor.effects = [condition(label)];
    assert.throws(() => declareAction(b, move("Stride")), /move/i);
    if (label === "Paralyzed" || label === "Restrained")
      assert.throws(() => declareAction(b, slash), /Strike/);
  }
});

test("Simple hazards are targets outside initiative and break without spending a turn", () => {
  const b = fight();
  const trap = b.fighters[1];
  Object.assign(trap, {
    kind: "simple",
    hazardStats: ["hp", "ac"],
    hazardHardness: 3,
    breakThreshold: 23,
  });
  b.order = ["g", "b", "c", "d"];
  assert.ok(present(b, trap));
  assert.equal(present(b, { ...trap, reserve: true }), false);
  assert.equal(present(b, { ...trap, arrival: 2 }), false);
  const next = resolveAction(load(declareAction(b, slash)));
  assert.equal(next.fighters[1].hp, 23);
  assert.equal(next.fighters[1].hazardResult, "Broken");
  assert.equal(present(next, next.fighters[1]), false);
  assert.deepEqual(next.order, b.order);
});

test("Hazards can only be targeted through listed AC, saves and HP", () => {
  const b = fight();
  const trap = b.fighters[1];
  Object.assign(trap, { kind: "complex", hazardStats: ["reflex", "hp"] });
  assert.throws(() => declareAction(b, slash), /AC/);
  const action: CombatAction = {
    kind: "Save",
    name: "Burst",
    save: "Reflex",
    basic: true,
    damage: "8",
    dc: 18,
    effect: "",
    cost: 2,
  };
  const targets = [{ id: "a", face: 12 }];
  assert.equal(
    resolveAction(declareAction(b, { action, targets })).fighters[1].hp,
    26,
  );
  assert.throws(
    () =>
      declareAction(b, { action: { ...action, save: "Fortitude" }, targets }),
    /Fortitude/,
  );
  assert.throws(
    () => declareAction(b, { action: { ...action, save: "Will" }, targets }),
    /Will/,
  );
  Object.assign(trap, { hazardStats: ["ac"] });
  assert.throws(() => declareAction(b, slash), /HP/);
  assert.throws(
    () => declareAction(b, { action: { ...action, kind: "Damage" }, targets }),
    /HP/,
  );
  assert.throws(
    () => declareAction(b, { action: { ...action, kind: "Healing" }, targets }),
    /heal/i,
  );
});

test("Confusion and reaction restrictions applied mid-round prevent Shield Block and reaction attacks", () => {
  for (const label of ["Confused", "No reactions"]) {
    const b = fight();
    Object.assign(b.fighters[1], {
      shield: 10,
      hardness: 2,
      effects: [condition(label)],
    });
    const p = declareAction(b, slash);
    assert.equal(canBlock(p, "a"), false);
    assert.throws(
      () =>
        interrupt(p, {
          mode: "Reaction",
          actor: "a",
          input: { ...slash, action: { ...strike, cost: "reaction" } },
        }),
      /reaction/i,
    );
  }
});

test("A skill critical success can knock a target to dying 2 without doubling its listed damage", () => {
  const b = fight();
  b.fighters[1].hp = 5;
  const p = declareAction(b, {
    action: {
      kind: "Skill",
      name: "Trip",
      cost: 1,
      effect: "",
      attack: 12,
      dc: 20,
      attackTrait: true,
      damage: "5",
    },
    targets: [{ id: "a", face: 18 }],
  });
  assert.equal(p.pending!.results[0].damage, 5);
  assert.equal(
    resolveAction(p).fighters[1].effects.find((e) => e.label === "Dying")
      ?.value,
    2,
  );
});

test("Flaming weapon Strikes resolve all damage and traits together once, including shared resistance and Shield Block", () => {
  const b = fight();
  const f = b.fighters[1];
  f.shield = 20;
  f.hardness = 3;
  f.resistances = "all 5, fire 3, physical 10 (except silver)";
  f.weaknesses = "silver 2, fire 1";
  const input: ActionInput = {
    ...slash,
    traits: "silver, magical",
    extraDamage: [
      { formula: "3", type: "fire" },
      { formula: "2", type: "fire" },
    ],
  };
  const p = load(declareAction(b, input));
  assert.equal(p.pending!.results[0].damage, 15);
  assert.equal(canBlock(p, "a"), true);
  const blocked = resolveAction(load(blockAttack(p, "a"))).fighters[1];
  // 10 + 2 - 5 slashing, 5 + 1 - 3 fire, then Hardness 3 once.
  assert.equal(blocked.hp, 23);
  assert.equal(blocked.shield, 13);
  f.immunities = "physical";
  const fire = load(declareAction(b, input));
  assert.equal(canBlock(fire, "a"), false);
  assert.equal(resolveAction(fire).fighters[1].hp, 27);
  f.immunities = "magical effects";
  assert.deepEqual(resolveAction(declareAction(b, input)).fighters[1], f);
});

test("Precision doubles and critical riders apply once, through reload and GM changes to the degree or total", () => {
  const b = fight();
  const input: ActionInput = {
    ...slash,
    rolled: 4,
    targets: [{ id: "a", face: 18 }],
    extraDamage: [
      { formula: "3", kind: "precision" },
      { formula: "5", kind: "critical" },
    ],
  };
  const p = load(declareAction(b, input));
  assert.equal(p.pending!.results[0].damage, 19);
  assert.equal(resolveAction(p).fighters[1].hp, 11);
  const hit = load(overrideResult(p, "a", { dc: 21 }, "Parry"));
  assert.equal(resolveAction(hit).fighters[1].hp, 23);
  const miss = load(
    overrideResult(hit, "a", { degree: "Failure" }, "Concealed"),
  );
  assert.equal(resolveAction(miss).fighters[1].hp, 30);
  const manual = load(
    overrideResult(hit, "a", { damage: 2 }, "Replace damage"),
  );
  assert.equal(resolveAction(manual).fighters[1].hp, 28);
  const crit = load(
    overrideResult(manual, "a", { degree: "Critical success" }, "Recheck"),
  );
  assert.equal(resolveAction(crit).fighters[1].hp, 11);
  b.fighters[1].immunities = "critical hits, precision";
  assert.equal(resolveAction(load(declareAction(b, input))).fighters[1].hp, 21);
  b.fighters[1].immunities = "";
  b.fighters[1].resistances = "precision 8";
  assert.equal(resolveAction(declareAction(b, input)).fighters[1].hp, 17);
});

test("A mixed basic save rolls every component once and resolves a single knockout per target", () => {
  const b = fight();
  b.fighters[1].hp = 3;
  const input: ActionInput = {
    action: {
      kind: "Save",
      name: "Steam blast",
      cost: 2,
      effect: "",
      damage: "7",
      damageType: "fire",
      save: "Reflex",
      area: true,
      basic: true,
      dc: 16,
    },
    targets: [
      { id: "a", face: 1 },
      { id: "b", face: 9 },
      { id: "c", face: 10 },
      { id: "d", face: 20 },
    ],
    extraDamage: [{ type: "bludgeoning", formula: "1d6" }],
  };
  const p = load(declareAction(b, input));
  const amount = p.pending!.extraDamage?.[0].amount;
  assert.ok(amount && amount >= 1 && amount <= 6);
  const end = resolveAction(load(p));
  assert.equal(
    end.fighters[1].effects.find((e) => e.label === "Dying")?.value,
    2,
  );
  assert.deepEqual(
    end.fighters.slice(2).map((f) => f.hp),
    [23 - amount, 27 - Math.max(1, Math.floor(amount / 2)), 30],
  );
  assert.deepEqual(resolveAction(load(p)), end);
  assert.throws(
    () =>
      declareAction(b, {
        ...input,
        extraDamage: [{ formula: "2", kind: "critical" }],
      }),
    /attack/i,
  );
  assert.throws(
    () => declareAction(b, { ...input, extraDamage: [{ formula: "invalid" }] }),
    /dice/i,
  );
  assert.throws(
    () =>
      declareAction(b, {
        ...input,
        extraDamage: Array(9).fill({ formula: "2" }),
      }),
    /8/,
  );
  assert.throws(() =>
    load({
      ...p,
      pending: {
        ...p.pending!,
        extraDamage: [
          { kind: "normal", formula: "2", type: "fire", amount: -1 },
        ],
      },
    }),
  );
});

test("A death effect bypasses dying when it takes the final HP, with immunity checked first", () => {
  const b = fight();
  b.fighters[1].hp = 10;
  const action = { ...slash, traits: "mental, death" };
  const end = resolveAction(load(declareAction(b, action)));
  assert.equal(end.fighters[1].out, true);
  assert.deepEqual(
    end.fighters[1].effects.map((e) => e.label),
    ["Dead"],
  );
  b.fighters[1].immunities = "death effects";
  assert.deepEqual(
    resolveAction(declareAction(b, action)).fighters[1],
    b.fighters[1],
  );
});

test("Frightened reduces a caster's own DC. Unconscious and frightened use the worst status penalty on Reflex", () => {
  const b = fight("caster");
  const [actor, a, t] = b.fighters;
  actor.effects = [condition("Frightened", 2), condition("Frightened", 1)];
  a.effects = [condition("Unconscious"), condition("Frightened", 1)];
  t.effects = [condition("Unconscious"), condition("Frightened", 5)];
  const action = { ...cardAction(actor, 1), dc: 20 };
  const p = load(
    declareAction(b, {
      action,
      rolled: 10,
      targets: [
        { id: "a", face: 14, cover: 2 },
        { id: "b", face: 16 },
      ],
    }),
  );
  assert.deepEqual(
    p.pending!.results.map((r) => r.check),
    [
      { face: 14, bonus: 4, dc: 18 },
      { face: 16, bonus: 1, dc: 18 },
    ],
  );
  assert.deepEqual(
    p.pending!.results.map((r) => r.damage),
    [5, 10],
  );
  assert.equal(
    checkModifiers(actor, a, { ...action, save: "Will" }, { id: "a" }).bonus,
    -1,
  );
  assert.equal(
    checkModifiers(actor, a, { ...action, save: "Fortitude" }, { id: "a" })
      .bonus,
    -1,
  );
  assert.equal(
    checkModifiers(actor, a, { ...action, fixedDC: true }, { id: "a" }).dc,
    20,
  );
  assert.equal(
    checkModifiers(actor, a, strike, { id: "a", flank: true }).dc,
    14,
  );
});

test("Prone stacks with status penalties and MAP on Strike and spell attack rolls, but does not affect an Athletics check", () => {
  const b = fight();
  const [actor, a] = b.fighters;
  actor.effects = [
    condition("Prone"),
    condition("Prone"),
    condition("Frightened", 2),
    condition("Sickened", 1),
  ];
  actor.attacks = 1;
  const target = { id: "a" };
  assert.equal(checkModifiers(actor, a, strike, target).bonus, 3);
  assert.equal(
    checkModifiers(actor, a, { ...strike, kind: "Spell attack" }, target).bonus,
    3,
  );
  const skill: CombatAction = {
    kind: "Skill",
    cost: 1,
    name: "Trip",
    effect: "",
    attackTrait: true,
    attack: 12,
    dc: 19,
  };
  assert.deepEqual(checkModifiers(actor, a, skill, target), {
    bonus: 5,
    penalty: 5,
    rangePenalty: 0,
    dc: 19,
  });
  actor.effects.push(condition("Sickened", 3));
  a.effects.push(condition("Sickened", 2));
  assert.deepEqual(checkModifiers(actor, a, strike, target), {
    bonus: 2,
    penalty: 5,
    rangePenalty: 0,
    dc: 18,
  });
});

test("A player can supply missing shield stats for a pending physical hit", () => {
  const hit = load(declareAction(fight(), { ...slash, rolled: 6 }));
  const shield = { hp: 20, hardness: 5 };
  assert.equal(canBlock(hit, "a"), false);
  assert.equal(canBlock(hit, "a", true), true);
  assert.throws(() => blockAttack(hit, "a", { ...shield, hp: 0 }));
  assert.throws(() => blockAttack(hit, "a", { ...shield, hardness: -1 }));
  assert.throws(() => blockAttack(hit, "g", shield));
  assert.throws(() => blockAttack(hit, "b", shield));
  const miss = declareAction(fight(), {
    ...slash,
    targets: [{ id: "a", face: 2 }],
  });
  assert.throws(() => blockAttack(miss, "a", shield));
  const fire = declareAction(fight(), {
    ...slash,
    action: { ...strike, damageType: "fire" },
  });
  assert.throws(() => blockAttack(fire, "a", shield));
  const blocked = load(blockAttack(hit, "a", shield));
  assert.equal(hit.fighters[1].shield, 0);
  assert.equal(blocked.fighters[1].reaction, false);
  assert.equal(blocked.fighters[1].shield, 20);
  assert.equal(blocked.fighters[1].hp, 30);
  assert.throws(() => blockAttack(blocked, "a", shield));
  const end = resolveAction(blocked);
  assert.equal(end.fighters[1].hp, 29);
  assert.equal(end.fighters[1].shield, 19);
});

test("A declaration spends the cost and persists a single roll through pause, reaction and resume", () => {
  const b = fight();
  b.fighters[1].shield = 20;
  b.fighters[1].hardness = 4;
  b.fighters[1].tempHp = 1;
  b.fighters[1].resistances = "physical 2";
  b.fighters[1].weaknesses = "slashing 1";
  const p = declareAction(b, slash);
  assert.equal(p.fighters[0].actions, 2);
  assert.equal(p.fighters[0].attacks, 1);
  assert.equal(p.fighters[1].hp, 30);
  assert.deepEqual(load(p), p);
  assert.equal(p.pending!.results[0].degree, "Success");
  assert.throws(() => advancePhase(p));
  assert.throws(() => declareAction(p, slash));
  const paused = load({ ...p, paused: true });
  assert.throws(() => resolveAction(paused));
  assert.throws(() => blockAttack(paused, "a"));
  assert.ok(canBlock(p, "a"));
  const blocked = blockAttack({ ...paused, paused: false }, "a");
  assert.equal(blocked.fighters[1].reaction, false);
  assert.throws(() => blockAttack(blocked, "a"));
  assert.throws(() => blockAttack(p, "b"));
  const end = resolveAction(load(blocked));
  assert.equal(end.pending, undefined);
  assert.equal(end.fighters[1].hp, 26);
  assert.equal(end.fighters[1].tempHp, 0);
  assert.equal(end.fighters[1].shield, 15);
  assert.equal(b.fighters[0].actions, 3);
  assert.equal(b.fighters[1].shield, 20);
  assert.throws(() => resolveAction(end));
});

test("One damage roll feeds four independent basic saves, including Reflex cover, immunity and critical failure", () => {
  const b = fight("caster");
  const action = { ...cardAction(b.fighters[0], 1), damage: "2d8", dc: 16 };
  b.fighters[1].immunities = "critical hits";
  b.fighters[2].immunities = "fire";
  const targets = [
    { id: "a", face: 1 },
    { id: "b", face: 9, cover: 1 },
    { id: "c", face: 8, cover: 2 },
    { id: "d", face: 20 },
  ];
  const p = declareAction(b, { action, targets, rolled: 9 });
  assert.deepEqual(
    p.pending!.results.map((r) => r.damage),
    [18, 9, 4, 0],
  );
  assert.deepEqual(
    p.pending!.results.map((r) => r.degree),
    ["Critical failure", "Failure", "Success", "Critical success"],
  );
  assert.equal(p.pending!.results[0].critical, true);
  assert.equal(canBlock(p, "a"), false);
  assert.deepEqual(p.fighters[0].spent, [0, 1]);
  assert.equal(p.fighters[0].attacks, 0);
  assert.equal(p.fighters[0].actions, 1);
  const next = resolveAction(load(p));
  assert.deepEqual(
    next.fighters.slice(1).map((f) => f.hp),
    [12, 30, 26, 30],
  );
  next.fighters[0].actions = 3;
  assert.throws(() => declareAction(next, { action, targets }), /uses/);
  const random = declareAction(b, { action, targets });
  const amount = random.pending!.rolled!;
  assert.ok(amount >= 2 && amount <= 16);
  assert.deepEqual(
    load(random).pending!.results.map((r) => r.damage),
    [2 * amount, amount, Math.floor(amount / 2), 0],
  );
  assert.throws(
    () => declareAction(b, { action, targets, distance: 61 }),
    /range/,
  );
  assert.throws(
    () => declareAction(b, { action, targets: [targets[0], targets[0]] }),
    /once/,
  );
});

test("Range increments, cover, attack trait, agile MAP, flanking and critical immunity", () => {
  const b = fight("archer");
  const [archer, f] = b.fighters;
  archer.ammo = 1;
  archer.attacks = 1;
  const arrow = cardAction(archer, 0);
  const target = { id: "a", distance: 61, cover: 2, face: 18 };
  const m = checkModifiers(archer, f, arrow, target);
  assert.equal(m.penalty, 5);
  assert.equal(m.rangePenalty, 2);
  assert.equal(m.dc, 22);
  assert.equal(m.bonus, arrow.attack! - 7);
  assert.throws(
    () =>
      declareAction(b, {
        action: arrow,
        targets: [{ ...target, distance: 361 }],
      }),
    /range/,
  );
  assert.throws(
    () =>
      declareAction(b, {
        action: arrow,
        targets: [{ ...target, flank: true }],
      }),
    /flank/,
  );
  assert.throws(
    () => declareAction(b, { action: strike, targets: [target] }),
    /reach/,
  );
  const p = declareAction(b, { action: arrow, targets: [target], rolled: 10 });
  assert.equal(p.fighters[0].ammo, 0);
  assert.equal(p.fighters[0].attacks, 2);
  const disrupted = resolveAction(p, "Arrow intercepted");
  assert.throws(
    () => declareAction(disrupted, { action: arrow, targets: [target] }),
    /ammunition/,
  );
  assert.equal(disrupted.fighters[1].hp, 30);
  assert.match(disrupted.log.at(-1)!, /Arrow intercepted/);
  assert.throws(() => resolveAction(p, " "));
  f.immunities = "critical hits";
  f.effects.push({
    label: "Off-Guard",
    timing: "manual",
    public: true,
    value: 1,
  });
  const agile = { ...strike, agile: true };
  assert.equal(
    checkModifiers(archer, f, agile, { id: "a", flank: true }).dc,
    18,
  );
  const critical = declareAction(b, {
    ...slash,
    action: agile,
    targets: [{ id: "a", flank: true, face: 20 }],
  });
  assert.equal(critical.pending!.results[0].damage, 10);
  assert.equal(critical.pending!.results[0].critical, true);
  assert.equal(
    checkModifiers(disrupted.fighters[0], f, agile, { id: "a" }).penalty,
    8,
  );
});

test("Interrupts use the saved Ready penalty, preserve initiative and return to the same pending spell", () => {
  const b = fight("caster");
  b.fighters[1].ready = { action: "Sword", trigger: "Mara casts", attacks: 1 };
  const original = declareAction(b, {
    action: cardAction(b.fighters[0], 1),
    targets: [{ id: "a", face: 1 }],
    rolled: 8,
  });
  const response = {
    actor: "a",
    mode: "Ready" as const,
    input: { ...slash, targets: [{ id: "g", face: 12 }] },
  };
  const p = interrupt(original, response);
  assert.equal(p.pending!.results[0].degree, "Success");
  assert.match(p.pending!.results[0].summary, /MAP -5/);
  assert.equal(p.fighters[1].reaction, false);
  assert.equal(p.fighters[1].ready, undefined);
  const back = resolveAction(load(p));
  assert.equal(back.current, "g");
  assert.deepEqual(back.order, b.order);
  assert.equal(back.fighters[0].hp, b.fighters[0].hp - 10);
  assert.equal(back.pending!.rolled, 8);
  assert.throws(() => interrupt(back, response));
  assert.equal(resolveAction(back, "Countered").fighters[1].hp, 30);
  assert.equal(resolveAction(back).fighters[1].hp, 14);
  assert.throws(() => interrupt(original, { ...response, actor: "c" }));
  assert.throws(() =>
    interrupt(original, {
      ...response,
      input: { ...slash, action: { ...strike, cost: 2 } },
    }),
  );
});

test("A Strike reaction uses no off-turn MAP. Free actions and manual reactions stay separate", () => {
  const b = fight();
  const f = b.fighters[1];
  f.abilities = createNpc("guard", 3, "g2").actions;
  f.attacks = 2;
  const p = declareAction(b, slash);
  const reaction = cardAction(f, 2);
  assert.equal(reaction.kind, "Strike");
  const reply = interrupt(p, {
    actor: "a",
    mode: "Reaction",
    input: { action: reaction, targets: [{ id: "g", face: 10 }], rolled: 6 },
  });
  assert.equal(reply.pending!.results[0].degree, "Success");
  assert.equal(reply.fighters[1].attacks, 2);
  const back = resolveAction(reply);
  assert.equal(back.fighters[1].reaction, false);
  const free: ActionInput = {
    action: { kind: "Special", name: "Cry out", cost: 0, effect: "Signal" },
    targets: [],
  };
  const freeResponse = interrupt(back, {
    actor: "b",
    mode: "Free action",
    input: free,
  });
  assert.ok(freeResponse.fighters[2].reaction);
  assert.throws(() =>
    interrupt(resolveAction(freeResponse), {
      actor: "b",
      mode: "Free action",
      input: free,
    }),
  );
  assert.throws(() =>
    interrupt(p, { actor: "b", mode: "Free action", input: slash }),
  );
  assert.throws(() =>
    declareAction(b, { action: reaction, targets: slash.targets }),
  );
  assert.throws(() =>
    interrupt(b, { actor: "b", mode: "Reaction", input: free }),
  );
});

test("A manual ruling changes the outcome before applying KO, healing and nonlethal damage", () => {
  const b = fight();
  b.fighters[1].hp = 10;
  const p = declareAction(b, slash);
  assert.throws(() => overrideResult(p, "a", { damage: 5 }, ""));
  assert.throws(() => overrideResult(p, "b", { damage: 5 }, "Wrong target"));
  const miss = overrideResult(p, "a", { degree: "Failure" }, "Deflected");
  assert.equal(resolveAction(miss).fighters[1].hp, 10);
  const ko = resolveAction(
    overrideResult(p, "a", { degree: "Critical success" }, "Surprise"),
  );
  assert.deepEqual(ko.order, ["a", "g", "b", "c", "d"]);
  assert.equal(ko.fighters[1].effects.at(-1)!.value, 2);
  const heal: CombatAction = {
    kind: "Healing",
    cost: 2,
    name: "Heal",
    damage: "1d8+8",
    effect: "",
  };
  const next = resolveAction(
    declareAction(ko, { action: heal, targets: [{ id: "a" }], rolled: 11 }),
  );
  assert.equal(next.fighters[1].hp, 11);
  assert.equal(next.fighters[1].effects.at(-1)!.label, "Wounded");
  const gentle = resolveAction(
    declareAction(b, { ...slash, action: { ...strike, nonlethal: true } }),
  );
  assert.deepEqual(
    gentle.fighters[1].effects.map((e) => e.label),
    ["Unconscious", "Prone"],
  );
  assert.equal(
    resolveAction(overrideResult(p, "a", { damage: 2 }, "Reduced")).fighters[1]
      .hp,
    8,
  );
});

test("Movement applies only on resume, checks Speed and rejects bad actors, targets and stale action costs", () => {
  const b = fight();
  const move: ActionInput = {
    action: { name: "Stride", kind: "Move", cost: 1, effect: "" },
    distance: 25,
    destination: "Bell",
    targets: [],
  };
  const p = declareAction(b, move);
  assert.equal(resolveAction(load(p)).fighters[0].position, "Bell");
  assert.equal(resolveAction(p, "Tripped").fighters[0].position, "");
  assert.throws(() => declareAction(b, { ...move, distance: 26 }), /Speed/);
  assert.throws(() => declareAction(b, { ...move, destination: " " }));
  assert.throws(() => declareAction(b, { ...slash, targets: [] }));
  assert.throws(() =>
    declareAction(b, { ...slash, targets: [{ id: "not here" }] }),
  );
  assert.throws(() =>
    declareAction(b, { ...slash, targets: [{ id: "a", face: 21 }] }),
  );
  assert.throws(() =>
    declareAction(b, { ...slash, targets: [{ id: "a" }, { id: "b" }] }),
  );
  assert.throws(() => declareAction(b, { ...slash, rolled: -1 }));
  assert.throws(() => declareAction({ ...b, phase: "start" }, slash));
  assert.throws(() => declareAction({ ...b, paused: true }, slash));
  assert.throws(() => declareAction({ ...b, current: null }, slash));
  assert.throws(() =>
    declareAction(b, { ...slash, action: { ...strike, ability: 5 } }),
  );
  b.fighters[1].reserve = true;
  assert.throws(() => declareAction(b, slash));
  b.fighters[0].actions = 0;
  assert.throws(() => declareAction(b, move));
  b.fighters[0].actions = 3;
  b.fighters[0].effects.push({
    label: "Stunned",
    value: 1,
    timing: "manual",
    public: false,
  });
  assert.throws(() => declareAction(b, move));
});

test("Special abilities use card costs and attacks, skills and custom spells use their own DCs", () => {
  const b = fight("brute");
  const action = cardAction(b.fighters[0], 1);
  const p = declareAction(b, { ...slash, action });
  assert.equal(p.pending!.attack, true);
  assert.equal(p.fighters[0].actions, 1);
  assert.equal(cardAction(fight("guard").fighters[0], 1).kind, "Special");
  const skill: CombatAction = {
    name: "Shove",
    kind: "Skill",
    cost: 1,
    effect: "",
    attack: 10,
    attackTrait: true,
    dc: 17,
  };
  const q = declareAction(resolveAction(p), {
    ...slash,
    action: skill,
    targets: [{ id: "a", face: 11 }],
    rolled: 0,
  });
  assert.equal(q.fighters[0].attacks, 2);
  assert.equal(q.pending!.results[0].degree, "Failure");
  const spell: CombatAction = {
    ...strike,
    kind: "Spell attack",
    cost: 2,
    range: 30,
    reach: undefined,
  };
  assert.throws(() =>
    declareAction(b, {
      ...slash,
      action: spell,
      targets: [{ id: "a", distance: 31 }],
    }),
  );
  const save: CombatAction = {
    name: "Slumber",
    kind: "Save",
    cost: 1,
    effect: "",
    save: "Will",
    dc: 10,
  };
  const saved = declareAction(b, {
    action: save,
    targets: [{ id: "b", face: 19 }],
  });
  assert.equal(saved.pending!.results[0].degree, "Success");
  assert.equal(saved.pending!.results[0].damage, 0);
  const fort = { ...save, save: "Fortitude" as const, damage: "10" };
  const partial = declareAction(b, {
    action: fort,
    targets: [{ id: "b", face: 1 }],
  });
  assert.equal(partial.pending!.results[0].damage, 10);
  const raw: CombatAction = {
    name: "Trap",
    kind: "Damage",
    cost: 0,
    effect: "",
    damage: "7",
  };
  assert.equal(
    resolveAction(declareAction(b, { action: raw, targets: [{ id: "b" }] }))
      .fighters[2].hp,
    23,
  );
});

test("Declaration, check and damage are different triggers. A free action can precede Shield Block", () => {
  const b = fight();
  b.fighters[1].shield = 12;
  b.fighters[1].hardness = 2;
  const p = declareAction(b, slash);
  const response = {
    actor: "a",
    mode: "Free action" as const,
    input: {
      action: {
        name: "Signal",
        kind: "Special" as const,
        cost: 0 as const,
        trigger: "An enemy attacks.",
        effect: "",
      },
      targets: [],
    },
  };
  const ready = resolveAction(load(interrupt(p, response)));
  assert.throws(() => interrupt(ready, response));
  const checked = resolveAction(interrupt(ready, { ...response, at: "Check" }));
  assert.throws(() => interrupt(checked, response));
  assert.throws(() => interrupt(checked, { ...response, at: "Check" }));
  const blocked = blockAttack(checked, "a");
  assert.equal(blocked.pending!.at, "Damage");
  assert.throws(() =>
    interrupt(blocked, { ...response, actor: "b", at: "Check" }),
  );
  assert.equal(resolveAction(load(blocked)).fighters[1].hp, 22);
  const move = declareAction(b, {
    action: { name: "Stride", kind: "Move", cost: 1, effect: "" },
    targets: [],
    distance: 10,
    destination: "Steps",
  });
  assert.throws(() => interrupt(move, { ...response, at: "Damage" }));
  assert.throws(() => interrupt(move, { ...response, at: "Check" }));
});

test("Rulings after a reaction adjust the persisted check without another roll or another cost", () => {
  const b = fight();
  const p = load(declareAction(b, slash));
  const changed = load(overrideResult(p, "a", { dc: 21 }, "Ash veil"));
  assert.equal(changed.pending!.results[0].degree, "Failure");
  assert.equal(changed.pending!.results[0].damage, 0);
  assert.equal(changed.pending!.results[0].check!.face, 8);
  assert.equal(changed.pending!.results[0].check!.bonus, 12);
  const back = overrideResult(changed, "a", { bonus: 13 }, "Aiding ally");
  assert.equal(back.pending!.results[0].degree, "Success");
  assert.equal(back.pending!.results[0].damage, 10);
  assert.equal(back.fighters[0].attacks, 1);
  assert.equal(back.fighters[0].actions, 2);
  assert.throws(() => overrideResult(back, "a", {}, "No changes"));
  assert.throws(() => overrideResult(back, "a", { dc: 1.5 }, "Invalid DC"));
  const raw = declareAction(b, {
    action: { kind: "Damage", name: "Rain", effect: "", damage: "3", cost: 0 },
    targets: [{ id: "a" }],
  });
  assert.throws(() => overrideResult(raw, "a", { bonus: 2 }, "No check"));
});

test("A failed non-basic save that critically fails can inflict dying 2 without doubling the damage", () => {
  const b = fight();
  b.fighters[1].hp = 6;
  const p = declareAction(b, {
    action: {
      name: "Snare",
      kind: "Save",
      save: "Fortitude",
      dc: 16,
      cost: 2,
      effect: "",
      damage: "6",
    },
    targets: [{ id: "a", face: 1 }],
  });
  assert.equal(p.pending!.results[0].damage, 6);
  assert.equal(resolveAction(p).fighters[1].effects.at(-1)!.value, 2);
});

test("Saved interrupt chains reject invalid identities and resume inside out, including nested disruptions", () => {
  const b = fight();
  const p = declareAction(b, slash);
  const response = {
    actor: "b",
    mode: "Reaction" as const,
    input: {
      action: { ...strike, cost: "reaction" as const },
      targets: [{ id: "g", face: 8 }],
      rolled: 5,
    },
  };
  const inner = interrupt(p, response);
  const nested = interrupt(inner, { ...response, actor: "c" });
  const paused = load({ ...nested, paused: true });
  assert.deepEqual(
    paused.suspended!.map((a) => a.actor),
    ["g", "b"],
  );
  assert.throws(() => interrupt(paused, response));
  const resumed = resolveAction({ ...paused, paused: false }, "Countered");
  assert.equal(resumed.pending!.actor, "b");
  assert.equal(resumed.fighters[0].hp, b.fighters[0].hp);
  assert.equal(resumed.fighters[3].reaction, false);
  const end = resolveAction(resolveAction(load(resumed)));
  assert.equal(end.fighters[1].hp, 20);
  assert.equal(end.fighters[0].hp, b.fighters[0].hp - 5);
  assert.equal(end.suspended, undefined);
  const duplicate = p.pending!.results[0];
  for (const bad of [
    { actor: "absent" },
    { eligible: ["absent"] },
    { results: [{ ...duplicate, target: "absent" }] },
    { results: [duplicate, duplicate] },
    { results: [{ ...duplicate, check: { ...duplicate.check, face: 21 } }] },
    { rolled: -1 },
  ])
    assert.throws(() =>
      battleSchema.parse({ ...p, pending: { ...p.pending!, ...bad } }),
    );
  assert.throws(() => load({ ...inner, pending: undefined }));
  const max = load({ ...p, suspended: Array(10).fill(p.pending) });
  assert.throws(() => interrupt(max, response));
  assert.throws(() => load({ ...p, suspended: Array(11).fill(p.pending) }));
});

test("A readied or limited response requires an unused reaction and cost. Only physical attack damage permits Shield Block", () => {
  const b = fight();
  const [g, f] = b.fighters;
  f.shield = 10;
  f.ready = { action: "Sword", attacks: 0, trigger: "a foe closes" };
  f.abilities = [
    {
      name: "Vanishing",
      trigger: "A foe attacks",
      cost: "reaction",
      uses: 1,
      effect: "",
    },
  ];
  const p = declareAction(b, slash);
  const input = { action: cardAction(f, 0), targets: [] };
  const spent = interrupt(p, { mode: "Reaction", actor: "a", input });
  assert.equal(spent.fighters[1].ready, undefined);
  assert.deepEqual(spent.fighters[1].spent, [1]);
  assert.throws(() =>
    interrupt(spent, { mode: "Reaction", actor: "a", input }),
  );
  assert.throws(() =>
    interrupt(p, { mode: "Reaction", actor: "a", input: slash }),
  );
  assert.throws(() => cardAction(g, 500));
  const noReaction = resolveAction(spent);
  assert.equal(canBlock(noReaction, "a"), false);
  f.immunities = "physical";
  assert.equal(canBlock(declareAction(b, slash), "a"), false);
  assert.equal(
    canBlock(
      declareAction(b, { ...slash, action: { ...strike, damageType: "cold" } }),
      "a",
    ),
    false,
  );
  assert.equal(canBlock({ ...p, paused: true }, "a"), false);
  assert.throws(() =>
    declareAction(b, { ...slash, targets: [{ id: "a", cover: 3 }] }),
  );
  assert.throws(() =>
    declareAction(b, { ...slash, action: { ...strike, kind: "Save" } }),
  );
  assert.throws(() =>
    declareAction(b, {
      action: { ...strike, kind: "Healing", damage: undefined },
      targets: [{ id: "g" }],
    }),
  );
});

test("Special movement uses the adjudicated allowance and records depth or height after resolution", () => {
  for (const name of ["Fly", "Swim", "Climb", "Burrow"]) {
    const b = fight();
    const move: ActionInput = {
      action: { kind: "Move", name, effect: "", cost: 1 },
      distance: 40,
      destination: "Tower · 40 ft up",
      targets: [],
    };
    assert.throws(() => declareAction(b, move), /whole number/);
    assert.throws(
      () => declareAction(b, { ...move, movementLimit: 35 }),
      /distance/,
    );
    const moving = declareAction(b, { ...move, movementLimit: 40 });
    assert.notEqual(moving.fighters[0].position, move.destination);
    const done = resolveAction(load(moving));
    assert.equal(done.fighters[0].position, move.destination);
    assert.equal(done.fighters[0].actions, 2);
    const hover = { ...move, distance: 0, movementLimit: 40 };
    if (name === "Fly")
      assert.equal(
        resolveAction(declareAction(done, hover)).fighters[0].actions,
        1,
      );
    else assert.throws(() => declareAction(done, hover), /whole number/);
  }
});

test("A GM can replace a prevented hit with exact damage for just this action", () => {
  const b = fight();
  Object.assign(b.fighters[1], { resistances: "slashing 20", tempHp: 2 });
  const hidden = declareAction(b, {
    ...slash,
    targets: [{ id: "a", concealed: true, flat: 1, face: 20 }],
  });
  assert.match(hidden.pending!.results[0].prevented!, /missed/);
  const ruled = load(
    overrideResult(hidden, "a", { final: 6 }, "The bell exposes the guard"),
  );
  assert.equal(ruled.fighters[1].hp, 30);
  assert.equal(ruled.pending!.rolled, 10);
  assert.equal(resolveAction(hidden).fighters[1].hp, 30);
  const after = resolveAction(ruled);
  assert.equal(after.fighters[1].hp, 26);
  assert.equal(after.fighters[1].tempHp, 0);
  assert.equal(after.fighters[0].actions, 2);
  assert.match(after.log.join(" "), /bell exposes/);
  assert.equal(resolveAction(declareAction(after, slash)).fighters[1].hp, 26);
  assert.throws(() => overrideResult(hidden, "a", { final: -1 }, "Invalid"));
  assert.throws(() =>
    overrideResult(hidden, "a", { final: 4, damage: 2 }, "Ambiguous"),
  );
});

test("An exact ruling suppresses additional effects without changing other saves or the shared roll", () => {
  const b = fight();
  const area = declareAction(b, {
    action: {
      kind: "Save",
      name: "Heat",
      cost: 2,
      dc: 20,
      save: "Reflex",
      basic: true,
      area: true,
      damage: "2d6",
      damageType: "fire",
      effect: "",
      rider: { label: "Frightened", value: 1 },
    },
    targets: [
      { id: "a", face: 10 },
      { id: "b", face: 10 },
    ],
    rolled: 11,
  });
  const ruled = load(overrideResult(area, "a", { final: 0 }, "Refuge"));
  const after = resolveAction(ruled);
  assert.equal(after.fighters[1].hp, 30);
  assert.deepEqual(after.fighters[1].effects, []);
  assert.equal(after.fighters[2].hp, 19);
  assert.equal(after.fighters[2].effects[0].label, "Frightened");
  assert.equal(ruled.pending!.results[0].check!.face, 10);
  assert.equal(
    resolveAction(
      overrideResult(ruled, "a", { degree: "Failure" }, "No refuge"),
    ).fighters[1].hp,
    19,
  );
});

test("An exact ruling can leave a target standing even with substantial temporary HP", () => {
  const b = fight();
  b.fighters[1].tempHp = 50;
  const pending = declareAction(b, {
    action: {
      kind: "Damage",
      name: "Hammer",
      damage: "120",
      cost: 1,
      effect: "",
    },
    targets: [{ id: "a" }],
  });
  assert.ok(resolveAction(pending).fighters[1].out);
  const after = resolveAction(
    load(overrideResult(pending, "a", { final: 79 }, "Leave at 1 HP")),
  );
  assert.equal(after.fighters[1].hp, 1);
  assert.equal(after.fighters[1].tempHp, 0);
});

test("A GM can restore one pending result after ruling for another target", () => {
  const b = declareAction(fight(), {
    action: {
      kind: "Damage",
      name: "Hammer",
      area: true,
      damage: "10",
      effect: "",
      cost: 1,
    },
    targets: [{ id: "a" }, { id: "b" }],
  });
  const first = overrideResult(b, "a", { final: 0 }, "Intercept");
  const both = overrideResult(first, "b", { final: 2 }, "Graze");
  const restored = overrideResult(load(both), "a", { final: null }, "Restore");
  assert.deepEqual(restored.pending!.results[0], b.pending!.results[0]);
  assert.equal(restored.pending!.results[1].final, 2);
});
