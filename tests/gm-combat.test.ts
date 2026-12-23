import assert from "node:assert/strict";
import test from "node:test";
import {
  battleSchema,
  type Battle,
  type Combatant,
} from "../packages/domain/battle.ts";
import { applyDamage } from "../packages/domain/battle-damage.ts";
import { combatSpell } from "../packages/domain/battle-magic.ts";
import {
  declareAction,
  resolveAction,
  cardAction,
  interrupt,
  overrideResult,
  type CombatAction,
} from "../packages/domain/combat.ts";
import { saveNpcRecord } from "../packages/domain/aftermath.ts";
import {
  buildBattle,
  prepare,
  removeNpc,
  currentThreat,
} from "../packages/domain/encounter-plan.ts";
import {
  emptySession,
  planSlot,
  encounterBytes,
  maxEncounterBytes,
} from "../packages/domain/gm-session.ts";
import {
  advancePhase,
  beginInitiative,
  addEffect,
  effectPrompts,
  commandMinion,
  resolveEffect,
  removeEffect,
} from "../packages/domain/initiative.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import { starterNpc } from "../packages/domain/npc-starters.ts";
import {
  createNpc,
  adjustNpc,
  creatureAction,
  cardIssue,
  type Npc,
} from "../packages/domain/npcs.ts";
const pc = (role: string, path?: string) =>
  createClassNpc({ role, path, automaticBonus: true }, 5, "a");
const guard = (id: string) => createNpc("guard", 5, id);
function plan(...npcs: Npc[]) {
  const s = emptySession();
  s.npcs = npcs;
  s.slots = npcs.map(({ id }) => planSlot({ id }));
  return s;
}
function scene(a: Npc, t = guard("t"), other = guard("o")) {
  const s = plan(a, t, other);
  const b = buildBattle(s, prepare(s, [], 5));
  b.fighters.forEach((f, i) =>
    Object.assign(f, {
      hp: 50,
      maxHp: 100,
      ac: 20,
      fortitude: 10,
      will: 10,
      spellDC: 20,
      initiative: 20 - i,
      reaction: true,
    }),
  );
  b.fighters[1].side = "party";
  return advancePhase(beginInitiative(b));
}
const reload = (b: Battle) => battleSchema.parse(JSON.parse(JSON.stringify(b)));
const resolve = (b: Battle) => resolveAction(reload(b));
const get = (f: Combatant, name: string) =>
  cardAction(
    f,
    f.abilities.findIndex((a) => a.name === name || a.spell === name),
  );
const input = (action: CombatAction, rolled?: number, face = 10) => ({
  action,
  targets: [{ id: "t", face }],
  rolled,
});
const act = (b: Battle, name: string, rolled?: number, face = 10) =>
  declareAction(b, input(get(b.fighters[0], name), rolled, face));
test("Force Barrage assigns shards before rolling and applies resistance once per recipient", () => {
  const b = scene(pc("Wizard"));
  const a = get(b.fighters[0], "Force Barrage");
  const targets = [{ id: "t" }, { id: "o" }];
  const hit = declareAction(b, { action: a, targets, rolled: 6 });
  assert.deepEqual(
    resolve(hit).fighters.map((f) => f.hp),
    [50, 47, 47],
  );
  b.fighters[1].resistances = "force 2";
  const three = { ...a, cost: 3 as const, damage: "3d4+3" };
  const split = declareAction(b, {
    action: three,
    targets: [
      { id: "t", shards: 2, amount: 7 },
      { id: "o", shards: 1, amount: 4 },
    ],
  });
  assert.deepEqual(
    resolve(split).fighters.map((f) => f.hp),
    [50, 45, 46],
  );
  assert.equal(split.fighters[0].actions, 0);
  assert.throws(
    () =>
      declareAction(b, {
        action: a,
        targets: [
          { id: "t", shards: 2 },
          { id: "o", shards: 1 },
        ],
      }),
    /shard/i,
  );
});
test("Glimpse Weakness waits for the first allied hit and respects precision immunity and changed results", () => {
  for (const immune of [true, false]) {
    let b = scene(pc("Psychic", "The Infinite Eye"));
    if (immune) b.fighters[1].immunities = "precision";
    b = resolve(act(b, "Glimpse Weakness"));
    assert.equal(b.fighters[1].hp, 50);
    b = resolve(act(b, "Fist", 3, 1));
    assert.equal(b.fighters[1].effects[0]?.value, 4);
    for (let i = 0; i < 8 && b.current !== "o"; i++) b = advancePhase(b);
    b = advancePhase(b);
    const attack = input(get(b.fighters[2], "Polearm Strike"), 5, 1);
    const strike = declareAction(b, attack);
    assert.equal(strike.pending!.results[0].damage, 0);
    const hit = overrideResult(
      strike,
      "t",
      { degree: "Success" },
      "correction",
    );
    b = resolve(hit);
    assert.equal(b.fighters[1].hp, immune ? 45 : 41);
    assert.equal(b.fighters[1].effects.length, 0);
  }
});
test("Shield Block response validates the trigger, spends once and blocks physical damage after reload", () => {
  const b = scene(guard("a"), { ...pc("Fighter"), id: "t" });
  const response = {
    actor: "t",
    mode: "Reaction" as const,
    at: "Damage" as const,
    input: { action: get(b.fighters[1], "Shield Block"), targets: [] },
  };
  assert.throws(
    () => interrupt(act(b, "Polearm Strike", 10), response),
    /Shield Block/,
  );
  Object.assign(b.fighters[1], { shield: 20, hardness: 5 });
  const r = interrupt(act(b, "Polearm Strike", 10), response);
  const blocked = resolve(r);
  const f = resolve(blocked).fighters[1];
  assert.deepEqual([f.hp, f.shield, f.reaction], [45, 15, false]);
  assert.equal(resolve(resolveAction(r, "disrupted")).fighters[1].hp, 40);
});
test("Lethal Fist bypasses nonlethal immunity at the same -2 attack penalty", () => {
  const b = scene(pc("Fighter"));
  b.fighters[1].immunities = "nonlethal";
  const a = get(b.fighters[0], "Fist");
  const p = declareAction(b, input({ ...a, nonlethal: false }, 5));
  assert.equal(p.pending!.results[0].check?.bonus, a.attack! - 2);
  assert.equal(resolve(p).fighters[1].hp, 45);
});
for (const kind of ["weak", "elite"] as const)
  for (const font of ["Harm", "Heal"] as const)
    test(
      kind +
        " " +
        font +
        " adjusts only damage and charges the selected actions and slot",
      () => {
        const b = scene(
          adjustNpc(createClassNpc({ role: "Cleric", font }, 5, "a"), kind),
        );
        b.fighters[2].traits = "undead";
        const a = b.fighters[0].abilities.findIndex(
          (x) => x.pool === "Divine font",
        );
        const spell = {
          ...cardAction(b.fighters[0], a),
          cost: 3 as const,
          area: true,
        };
        const result = resolve(
          declareAction(b, {
            action: spell,
            rolled: 12,
            targets: [
              { id: "t", face: 6 },
              { id: "o", face: 6 },
            ],
          }),
        );
        const [caster, t, o] = result.fighters;
        assert.equal(caster.actions, 0);
        assert.equal(caster.spent[a], 1);
        assert.equal((font === "Heal" ? t : o).hp, 62);
        assert.equal((font === "Heal" ? o : t).hp, kind === "weak" ? 42 : 34);
      },
    );
test("Swarm Mind protects against targeted Fear while area mental effects work", () => {
  const b = scene(pc("Wizard"), starterNpc("Biting swarm", 5, "t"));
  const a = combatSpell(b.fighters[0], "Fear", 1);
  assert.equal(
    resolve(declareAction(b, input(a, undefined, 6))).fighters[1].effects
      .length,
    0,
  );
  const area = { ...a, area: true };
  assert.equal(
    resolve(declareAction(b, input(area, undefined, 6))).fighters[1].effects[0]
      .value,
    2,
  );
});
for (const [name, label] of [
  ["Biting swarm", "Prone"],
  ["Cave ooze", "Unconscious"],
])
  test(name + " avoids " + label + " at zero HP", () => {
    const b = scene(guard("a"), starterNpc(name, 5, "t"));
    b.fighters[1].significant = true;
    const f = applyDamage(b, "t", 60, "slashing", {
      nonlethal: name === "Cave ooze",
    }).fighters[1];
    assert.equal(f.hp, 0);
    assert.ok(!f.effects.some((e) => e.label === label));
  });
test("Cold immunity prevents Frostbite's weakness too", () => {
  const b = scene(pc("Wizard"));
  b.fighters[1].immunities = "cold";
  assert.equal(
    resolve(
      declareAction(b, input(combatSpell(b.fighters[0], "Frostbite", 3), 7, 1)),
    ).fighters[1].effects.length,
    0,
  );
});
for (const label of ["Restrained", "Paralyzed"])
  test(label + " prevents manipulate spell attacks before spending", () => {
    const b = addEffect(scene(pc("Wizard")), "a", {
      label,
      value: 1,
      timing: "manual",
      public: false,
    });
    assert.throws(
      () =>
        declareAction(b, input(combatSpell(b.fighters[0], "Ignition", 3), 6)),
      /cannot/i,
    );
  });
test("Ember bloom needs a Stupefied flat check", () => {
  const b = addEffect(scene(createNpc("caster", 5, "a")), "a", {
    label: "Stupefied",
    value: 2,
    timing: "manual",
    public: false,
  });
  const p = declareAction(b, {
    ...input(get(b.fighters[0], "Ember bloom"), 6),
    flat: 1,
  });
  assert.ok(p.pending!.failedCheck);
  assert.equal(resolve(p).fighters[1].hp, 50);
});
test("One round of Slow expires on the dead caster's initiative", () => {
  const b = scene(pc("Wizard"));
  let next = applyDamage(
    resolve(declareAction(b, input(combatSpell(b.fighters[0], "Slow", 3)))),
    "a",
    50,
    "slashing",
  );
  for (let i = 0; i < 20; i++) {
    next = reload(advancePhase(next));
    if (next.current === "t" && next.round === 1 && next.phase === "act")
      assert.equal(next.fighters[1].actions, 2);
    if (effectPrompts(next).some((p) => p.effect.label === "Slowed")) return;
    if (next.current === "t" && next.round === 2 && next.phase === "act") {
      assert.equal(next.fighters[1].actions, 3);
      return;
    }
  }
  assert.fail("No second turn");
});
test("All generated reactions surface triggers, and high level spell choices remain on the card", () => {
  for (const role of ["Oracle", "Fighter", "Wizard", "Psychic"]) {
    const n = createClassNpc({ role }, 20, "a");
    for (const a of n.actions)
      if (a.cost === "reaction") assert.ok(a.trigger, a.name);
    if (role === "Oracle") assert.ok(n.actions.length > 40);
  }
});
test("Crossbows spend bolts and require reloading between shots", () => {
  const b = scene(pc("Gunslinger", "Sniper"));
  const fired = resolve(act(b, "Crossbow", 5));
  assert.throws(() => act(fired, "Crossbow", 5), /reload/i);
  const loaded = resolve(act(fired, "Reload · Crossbow"));
  const f = resolve(act(loaded, "Crossbow", 5)).fighters[0];
  assert.deepEqual([f.actions, f.ammo, f.attacks], [0, 8, 2]);
});
test("An opposing NPC commands its own minion without granting it initiative", () => {
  const s = plan(guard("a"), guard("t"));
  s.slots[1].minion = { bond: "Companion", controller: "a" };
  const b = buildBattle(s, prepare(s, [], 5));
  b.fighters[0].initiative = 20;
  const next = reload(
    commandMinion(advancePhase(beginInitiative(b)), "t", "command"),
  );
  assert.deepEqual(next.order, ["a"]);
  assert.deepEqual(
    next.fighters.map((f) => [f.side, f.actions]),
    [
      ["opposition", 2],
      ["opposition", 2],
    ],
  );
});
test("A Haste action is available to a Strike or Stride only", () => {
  const b = scene(pc("Wizard"));
  b.fighters[0].effects.push({
    label: "Haste",
    timing: "manual",
    value: 1,
    public: false,
  });
  const next = advancePhase({ ...b, phase: "start" });
  assert.equal(next.fighters[0].actions, 4);
  const first = resolve(act(next, "Force Barrage", 6));
  assert.throws(
    () =>
      declareAction(
        first,
        input(combatSpell(first.fighters[0], "Ignition", 3), 6),
      ),
    /haste/i,
  );
  const second = resolve(act(first, "Fist", 3));
  assert.equal(second.fighters[0].actions, 1);
});
test("Role abilities retain the intended Strike after editing descriptive text", () => {
  const n = guard("a");
  n.actions[2].effect = "Defend the gate.";
  const b = scene(n);
  assert.equal(get(b.fighters[0], n.actions[2].name).kind, "Strike");
});
test("Flurry spends one action for two attacks, applies MAP and combines hits against resistance", () => {
  const b = scene(pc("Monk"));
  b.fighters[1].resistances = "physical 2";
  const p = declareAction(b, {
    ...input(get(b.fighters[0], "Flurry of Blows"), 5, 12),
    second: { face: 15, rolled: 6 },
  });
  const done = resolve(p);
  assert.deepEqual(
    [done.fighters[0].actions, done.fighters[0].attacks, done.fighters[1].hp],
    [2, 2, 41],
  );
  assert.throws(() => act(done, "Flurry of Blows"), /flourish/i);
});
test("Breath records a recharge roll and restores the use after the specified rounds", () => {
  const b = scene(starterNpc("Flying dragon", 5, "a"));
  const a = get(b.fighters[0], "Storm breath");
  const done = resolve(declareAction(b, { ...input(a, 6), recharge: 2 }));
  const second = { ...done, round: 2 };
  second.fighters[0].actions = 3;
  assert.throws(() => act(second, "Storm breath", 6));
  const third = reload({ ...second, round: 3 });
  assert.doesNotThrow(() => act(third, "Storm breath", 6));
});
test("Elemental Blast rolls an impulse attack with MAP", () => {
  const b = scene(pc("Kineticist", "Air"));
  const hit = act(b, "Channel Elements · Elemental Blast", 5);
  assert.equal(hit.fighters[0].attacks, 1);
  assert.equal(resolve(hit).fighters[1].hp, 45);
});
test("Rage grants temporary HP and modifies eligible attacks", () => {
  const b = scene(pc("Barbarian", "Fury"));
  const raging = resolve(act(b, "Rage"));
  assert.ok(raging.fighters[0].tempHp >= 5);
  assert.equal(resolve(act(raging, "Greataxe", 5)).fighters[1].hp, 42);
});
test("Courageous Anthem applies to selected allies for one round", () => {
  const b = scene(pc("Bard"));
  const a = get(b.fighters[0], "Courageous Anthem");
  const after = resolve(
    declareAction(b, { action: a, targets: [{ id: "a" }, { id: "o" }] }),
  );
  const hit = act(after, "Dagger", 5);
  assert.equal(hit.pending?.results[0].check?.bonus, 12);
  assert.equal(resolve(hit).fighters[1].hp, 44);
  assert.equal(after.fighters[2].effects[0].rounds, 1);
});
test("Chain Lightning follows chosen order only until a critical success", () => {
  const b = scene(pc("Wizard"));
  const action: CombatAction = {
    name: "Chain Lightning",
    spell: "Chain Lightning",
    rank: 6,
    kind: "Save",
    damage: "8d12",
    cost: 2,
    save: "Reflex",
    basic: true,
    dc: 20,
    damageType: "electricity",
    effect: "",
  };
  b.fighters[2].reflex = 10;
  const p = declareAction(b, {
    action,
    rolled: 12,
    targets: [
      { id: "o", face: 20 },
      { id: "t", face: 2 },
    ],
  });
  assert.equal(resolve(p).fighters[1].hp, 50);
});
test("Disintegrate rolls and persists the follow-up save and lowers its degree on a critical hit", () => {
  const b = scene(pc("Wizard"));
  const action: CombatAction = {
    name: "Disintegrate",
    spell: "Disintegrate",
    rank: 6,
    kind: "Spell attack",
    damage: "12d10",
    cost: 2,
    attack: 10,
    dc: 20,
    effect: "",
  };
  const result = resolve(
    declareAction(b, {
      action,
      rolled: 20,
      targets: [{ id: "t", face: 20, saveFace: 12 }],
    }),
  );
  assert.equal(result.fighters[1].hp, 30);
});
test("A reusable save rider applies its private condition only to failed targets", () => {
  const b = scene(guard("a"));
  const a: CombatAction = {
    name: "Dread",
    kind: "Save",
    cost: 2,
    dc: 20,
    save: "Will",
    area: true,
    effect: "",
    rider: { label: "Frightened", value: 2, rounds: 1 },
  };
  const done = resolve(
    declareAction(b, {
      action: a,
      targets: [
        { id: "t", face: 2 },
        { id: "o", face: 20 },
      ],
    }),
  );
  assert.equal(done.fighters[1].effects[0]?.value, 2);
  assert.equal(done.fighters[2].effects.length, 0);
});
test("Unsupported triggered activities and broken Strike links are flagged before saving edits", () => {
  const n = guard("a");
  n.actions[1].cost = 3;
  n.actions[1].trigger = "Something";
  assert.match(cardIssue(n) ?? "", /trigger/i);
  n.actions.splice(0, 2);
  assert.match(cardIssue(n) ?? "", /Strike/);
});
test("The GM can run Grab and Knockdown as Athletics follow-ups with the correct defenses and no MAP change", () => {
  for (const name of ["Grab", "Knockdown"] as const) {
    const n = guard("a");
    n.actions.push(creatureAction(n, name, "extra"));
    const b = scene(n);
    b.fighters[0].attacks = 1;
    b.fighters[1].reflex = 8;
    const p = act(b, name, undefined, 10);
    assert.equal(p.pending!.results[0].check!.dc, name === "Grab" ? 20 : 18);
    const done = resolve(p);
    assert.equal(done.fighters[0].attacks, 1);
    assert.equal(
      done.fighters[1].effects[0]?.label,
      name === "Grab" ? "Grabbed" : "Prone",
    );
  }
});
test("Affliction reviews retain the GM's new stage and interval", () => {
  const b = addEffect(scene(guard("a")), "a", {
    label: "Venom",
    value: 1,
    timing: "save",
    rounds: 1,
    public: false,
  });
  const done = reload(
    resolveEffect(advancePhase(b), "a", 0, "keep", 2, "failure", 3),
  );
  assert.equal(done.fighters[0].effects[0].value, 3);
  assert.equal(done.fighters[0].effects[0].rounds, 2);
});
test("An unused NPC can be removed without deleting a controller or a live card", () => {
  const s = plan(guard("a"), guard("t"));
  s.slots[1].minion = { bond: "Familiar", controller: "a" };
  assert.throws(() => removeNpc(s, "a"), /controller/i);
  const one = removeNpc(s, "t");
  assert.equal(one.slots.length, 1);
  one.battle = buildBattle(one, prepare(one, [], 5));
  assert.throws(() => removeNpc(one, "a"), /encounter/i);
});
test("The deployment estimate detects a plan which fits until its cards enter initiative", () => {
  const wizard = pc("Wizard");
  const s = plan(
    ...Array.from({ length: 200 }, (_, i) => ({ ...wizard, id: String(i) })),
  );
  assert.ok(encounterBytes(s) < maxEncounterBytes);
  s.battle = buildBattle(s, prepare(s, [], 5));
  assert.ok(encounterBytes(s) > maxEncounterBytes);
});
test("A critical Grab restrains through the end of the creature's following turn", () => {
  const n = guard("a");
  n.actions.push(creatureAction(n, "Grab", "grab"));
  let b = resolve(act(scene(n), "Grab", undefined, 20));
  assert.equal(b.fighters[1].effects[0]?.label, "Restrained");
  for (let i = 0; i < 14; i++) {
    b = advancePhase(b);
    if (effectPrompts(b).length) break;
  }
  assert.deepEqual([b.current, b.round, b.phase], ["a", 2, "end"]);
  assert.equal(effectPrompts(b)[0].effect.label, "Restrained");
});
test("Frightful Presence grants a one-minute immunity without asking for individual reviews", () => {
  const n = guard("a");
  n.actions.push(creatureAction(n, "Frightful Presence", "aura"));
  const b = resolve(act(scene(n), "Frightful Presence", undefined, 14));
  assert.equal(
    b.fighters[1].effects.find((e) => e.label === "Frightened")?.value,
    1,
  );
  assert.ok(act(b, "Frightful Presence").pending?.results[0].prevented);
  assert.equal(
    b.fighters[1].effects.find((e) => e.label.startsWith("Immune"))?.rounds,
    10,
  );
  const next = advancePhase({
    ...b,
    current: "t",
    phase: "end",
    fighters: b.fighters.map((f, i) => ({
      ...f,
      acted: i === 0 ? 1 : 0,
      effects: f.effects.filter((e) => e.label !== "Frightened"),
    })),
  });
  assert.ok(!effectPrompts(next).length);
});
test("A troop loses segments and its healing ceiling when it drops below each threshold", () => {
  const n = guard("t");
  n.traits = "troop";
  n.hp = 90;
  const s = plan(guard("a"), n);
  let b = buildBattle(s, prepare(s, [], 5));
  b = reload(applyDamage(b, "t", 30, "slashing"));
  assert.equal(b.fighters[1].maxHp, 90);
  b = reload(applyDamage(b, "t", 1, "slashing"));
  assert.equal(b.fighters[1].maxHp, 60);
  b = reload(applyDamage(b, "t", 30, "slashing"));
  assert.equal(b.fighters[1].maxHp, 30);
  assert.ok(reload(applyDamage(b, "t", 30, "slashing")).fighters[1].out);
});
test("A successful False opening exposes its target for just the next eligible melee Strike", () => {
  const b = scene(createNpc("specialist", 5, "a"));
  const done = resolve(act(b, "False opening", undefined, 18));
  const hit = act(done, "Cane Strike", 4);
  assert.equal(hit.pending!.results[0].check?.dc, 18);
  assert.equal(
    act(resolve(hit), "Cane Strike", 4).pending!.results[0].check?.dc,
    20,
  );
});
test("The trigger's attack is checked again after Ash veil, without another d20", () => {
  const b = scene(createNpc("archer", 5, "a"), createNpc("caster", 5, "t"));
  const arrow = get(b.fighters[0], "Bow Strike");
  const hit = declareAction(b, input(arrow, 8, 20 - arrow.attack!));
  const response = interrupt(hit, {
    actor: "t",
    mode: "Reaction",
    input: { action: get(b.fighters[1], "Ash veil"), targets: [] },
  });
  const result = resolve(response);
  assert.equal(result.pending?.results[0].check?.dc, 21);
  assert.equal(resolve(result).fighters[1].hp, 50);
});
test("A returning NPC with an absent caster gets an expiry review on its own turn", () => {
  const s = saveNpcRecord(plan(guard("a")), "a", {
    effects: [
      {
        label: "Slowed",
        timing: "start",
        source: "departed",
        value: 1,
        rounds: 1,
        public: false,
      },
    ],
  });
  const b = buildBattle(s, prepare(s, [], 5));
  b.fighters[0].initiative = 15;
  assert.equal(effectPrompts(beginInitiative(b))[0].effect.label, "Slowed");
});
test("An NPC minion remains part of the active threat when its controller enters", () => {
  const s = plan(guard("a"), guard("t"));
  s.guests = [{ id: "g", name: "Guest", level: 5 }];
  s.slots[1].minion = { controller: "a", bond: "Companion" };
  const b = buildBattle(s, prepare(s, [], 5));
  b.fighters[0].initiative = 15;
  b.fighters[1].initiative = 10;
  assert.equal(currentThreat(beginInitiative(b), 5, false).expected, 80);
});
test("The end of Rage only clears temporary HP provided by that Rage", () => {
  for (const base of [0, 20]) {
    const b = scene(pc("Barbarian", "Fury"));
    b.fighters[0].tempHp = base;
    const active = resolve(act(b, "Rage"));
    const settled = removeEffect(active, "a", 0);
    assert.equal(settled.fighters[0].tempHp, base);
  }
});
test("A triggered immunity expires automatically at the matching initiative after ten rounds", () => {
  const n = guard("a");
  n.actions.push(creatureAction(n, "Frightful Presence", "aura"));
  let b = resolve(act(scene(n), "Frightful Presence", undefined, 20));
  for (
    let i = 0;
    i < 110 && !(b.current === "a" && b.round === 11 && b.phase === "act");
    i++
  ) {
    assert.equal(effectPrompts(b).length, 0);
    b = advancePhase(b);
  }
  assert.equal(b.round, 11);
  assert.equal(b.fighters[1].effects.length, 0);
});
test("Maneuvers cannot become a borrowed Strike on another activity", () => {
  const n = guard("a");
  n.actions.push(creatureAction(n, "Grab", "grab"));
  n.actions[2].strikeId = "grab";
  assert.match(cardIssue(n) ?? "", /Strike/);
});
test("Spellstrike pays for one listed spell and a two-action attack then requires a recharge", () => {
  const b = scene(pc("Magus"));
  const a = b.fighters[0];
  a.abilities.push({ ...combatSpell(a, "Hydraulic Push", 1), uses: 1 });
  const spell = get(a, "Hydraulic Push");
  const strike = {
    ...get(a, "Spellstrike"),
    weapon: 0,
    linkedSpell: spell.ability,
  };
  const p = declareAction(b, input(strike, 6));
  assert.equal(p.fighters[0].attacks, 2);
  assert.equal(p.fighters[0].actions, 1);
  assert.equal(p.fighters[0].spent[spell.ability!], 1);
  assert.equal(p.pending?.extraDamage?.[0].type, "bludgeoning");
  assert.ok(resolve(p).fighters[1].hp < 44);
  const failed = resolveAction(reload(p), "disruption");
  assert.equal(failed.fighters[1].hp, 50);
  failed.fighters[0].actions = 3;
  const cantrip = {
    ...strike,
    linkedSpell: get(a, "Telekinetic Projectile").ability,
  };
  assert.throws(
    () => declareAction(failed, input(cantrip)),
    /Recharge Spellstrike/,
  );
  const done = resolve(act(failed, "Recharge Spellstrike"));
  assert.doesNotThrow(() => declareAction(done, input(cantrip)));
});
test("Channel Smite spends the font, counts one attack and adds void only against a living foe", () => {
  const n = createClassNpc(
    { role: "Cleric", path: "Warpriest", font: "Harm", automaticBonus: true },
    9,
    "a",
  );
  const b = scene(n);
  const f = b.fighters[0];
  const slot = f.abilities.findIndex((a) => a.pool === "Divine font");
  const strike = { ...get(f, "Channel Smite"), weapon: 0, linkedSpell: slot };
  const p = declareAction(b, input(strike, 4));
  assert.equal(p.fighters[0].spent[slot], 1);
  assert.equal(p.fighters[0].attacks, 1);
  assert.equal(p.pending?.extraDamage?.[0].type, "void");
  b.fighters[1].traits = "undead";
  const immune = declareAction(b, input(strike, 4));
  assert.equal(immune.fighters[0].spent[slot], 1);
  assert.equal(resolve(immune).fighters[1].hp, 46);
});
test("Hunt Prey replaces the old mark and reduces the Flurry ranger's penalty against that prey", () => {
  const b = scene(pc("Ranger", "Flurry"));
  const tagged = resolve(act(b, "Hunt Prey"));
  const first = resolve(act(tagged, "Longsword", 4));
  const hit = act(first, "Longsword", 4);
  assert.equal(hit.pending?.results[0].check?.bonus, 11);
  const changed = resolve(
    declareAction(first, {
      action: get(b.fighters[0], "Hunt Prey"),
      targets: [{ id: "o" }],
    }),
  );
  assert.equal(changed.fighters[1].effects.length, 0);
  assert.equal(changed.fighters[2].effects[0]?.label, "Hunted prey");
});
test("An explicit Special stays a prompt even when its editable reminder mentions a Strike", () => {
  const n = guard("a");
  n.actions.push({
    id: "prompt",
    name: "Strategy",
    cost: 1,
    effect: "An ally can make a melee Strike next turn.",
  });
  assert.equal(get(scene(n).fighters[0], "Strategy").kind, "Special");
});

test("A split spell records both damage types and applies immunity to only its matching part", () => {
  const b = scene(pc("Oracle", "Tempest"));
  b.fighters[1].immunities = "electricity";
  const hit = act(b, "Thunderstrike", 9, 1);
  const part = hit.pending?.extraDamage?.[0];
  assert.ok(part);
  assert.equal(part.type, "sonic");
  assert.match(part.formula, /^\d+d4$/);
  assert.equal(resolve(hit).fighters[1].hp, 50 - 2 * part.amount);
  const sonic = structuredClone(b);
  sonic.fighters[1].immunities = "sonic";
  assert.equal(resolve(act(sonic, "Thunderstrike", 9, 1)).fighters[1].hp, 32);
});
test("A linked fire spell cannot bypass the caster's underwater restriction", () => {
  const b = scene(pc("Magus"));
  const f = b.fighters[0];
  f.environment = "underwater";
  f.abilities.push({ ...combatSpell(f, "Ignition", 3) });
  const strike = {
    ...get(f, "Spellstrike"),
    weapon: 0,
    linkedSpell: get(f, "Ignition").ability,
  };
  assert.throws(() => declareAction(b, input(strike, 5)), /underwater/);
});
