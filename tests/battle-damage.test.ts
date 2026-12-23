import assert from "node:assert/strict";
import { test } from "node:test";
import { newBattle, combatant } from "../packages/domain/battle.ts";
import {
  applyDamage,
  applyDamageParts,
  previewDamage,
  healBattle,
  recoverBattle,
} from "../packages/domain/battle-damage.ts";
function fight() {
  const b = newBattle([
    combatant({
      id: "guard",
      kind: "npc",
      level: 3,
      name: "Mara",
      hp: 45,
      maxHp: 45,
    }),
    combatant({
      id: "hero",
      kind: "pc",
      level: 5,
      name: "Ivy",
      hp: 10,
      maxHp: 50,
    }),
  ]);
  b.order = ["guard", "hero"];
  b.current = "guard";
  b.phase = "act";
  return b;
}
test("Damage previews use shared immunity, weakness, resistance and shield rules before temporary HP", () => {
  const b = fight();
  const f = b.fighters[1];
  f.resistances = "fire 3";
  f.weaknesses = "fire 2";
  f.immunities = "acid";
  f.tempHp = 4;
  f.shield = 20;
  f.hardness = 5;
  assert.equal(previewDamage(f, 12, "acid").final, 0);
  assert.equal(previewDamage(f, 12, "fire", { block: 5 }).final, 6);
  const next = applyDamage(b, "hero", 12, "fire", { block: 5 }).fighters[1];
  assert.equal(next.shield, 14);
  assert.equal(next.tempHp, 0);
  assert.equal(next.hp, 8);
  assert.equal(f.hp, 10);
  assert.equal(f.shield, 20);
  assert.equal(applyDamage(b, "hero", 12, "acid").fighters[1].tempHp, 4);
  assert.throws(() => applyDamage(b, "bad", 5, "fire"));
});
test("Ordinary, significant and nonlethal knockouts, later damage and healing are distinct", () => {
  const b = fight();
  assert.equal(applyDamage(b, "guard", 45, "cold").fighters[0].out, true);
  const ko = applyDamage(b, "hero", 10, "cold", { nonlethal: true });
  assert.deepEqual(ko.order, ["hero", "guard"]);
  assert.deepEqual(
    ko.fighters[1].effects.map((e) => e.label),
    ["Unconscious", "Prone"],
  );
  assert.equal(healBattle(ko, "hero", 100).fighters[1].hp, 50);
  const down = applyDamage(b, "hero", 10, "fire", { critical: true });
  const worse = applyDamage(down, "hero", 3, "fire");
  assert.equal(
    worse.fighters[1].effects.find((e) => e.label === "Dying")!.value,
    3,
  );
  const awake = healBattle(worse, "hero", 1);
  assert.deepEqual(
    awake.fighters[1].effects.map((e) => e.label),
    ["Prone", "Wounded"],
  );
  assert.equal(
    applyDamage(awake, "hero", 1, "cold").fighters[1].effects.find(
      (e) => e.label === "Dying",
    )!.value,
    2,
  );
  assert.equal(applyDamage(worse, "hero", 10, "fire").fighters[1].out, true);
  assert.equal(applyDamage(b, "hero", 100, "fire").fighters[1].out, true);
});
test("Recovery checks apply degree once at turn start, increasing wounded when stable", () => {
  const b = applyDamage(fight(), "hero", 10, "fire");
  b.current = "hero";
  b.phase = "start";
  const result = recoverBattle(b, 11);
  assert.ok(result.recovered);
  assert.throws(() => recoverBattle(result, 10));
  assert.deepEqual(
    result.fighters[1].effects.map((e) => e.label),
    ["Unconscious", "Prone", "Wounded"],
  );
  assert.equal(recoverBattle(b, 1).fighters[1].effects.at(-1)!.value, 3);
  assert.equal(recoverBattle(b, 6).fighters[1].effects.at(-1)!.value, 2);
  assert.equal(
    recoverBattle(b, 20).fighters[1].effects.at(-1)!.label,
    "Wounded",
  );
  assert.throws(() => recoverBattle(fight(), 1));
});

test("Different simultaneous persistent damage types raise dying only once", () => {
  const b = applyDamage(fight(), "hero", 10, "cold");
  b.fighters[1].resistances = "fire 2";
  const next = applyDamageParts(b, "hero", [
    { type: "acid", amount: 3 },
    { type: "fire", amount: 5 },
  ]);
  assert.equal(
    next.fighters[1].effects.find((e) => e.label === "Dying")!.value,
    2,
  );
  assert.match(next.log.at(-1)!, /6 acid.*fire/);
});

test("Dropping an ordinary foe or significant hero to zero ends its readied reaction", () => {
  for (const id of ["hero", "guard"]) {
    const b = fight();
    const target = b.fighters.find((f) => f.id === id)!;
    target.actions = 2;
    target.reaction = true;
    target.ready = { action: "Step", trigger: "enemy moves", attacks: 0 };
    const down = applyDamage(b, id, target.hp, "piercing").fighters.find(
      (f) => f.id === id,
    )!;
    assert.equal(down.ready, undefined);
    assert.equal(down.reaction, false);
    assert.equal(down.actions, 0);
  }
});

test("Regeneration caps dying below the doomed death threshold, including on failed recovery", () => {
  const battle = fight();
  const hero = battle.fighters[1];
  hero.regeneration = 5;
  hero.effects.push({
    label: "Doomed",
    value: 1,
    timing: "manual",
    public: false,
  });
  const down = applyDamage(battle, "hero", 10, "cold", { critical: true });
  const worse = applyDamage(down, "hero", 3, "cold");
  assert.equal(
    worse.fighters[1].effects.find((e) => e.label === "Dying")?.value,
    2,
  );
  const failed = recoverBattle({ ...down, current: "hero", phase: "start" }, 1);
  assert.equal(
    failed.fighters[1].effects.find((e) => e.label === "Dying")?.value,
    2,
  );
  assert.equal(failed.fighters[1].out, false);
});

test("Massive damage kills immediately even with regeneration or enough temporary HP to stay standing", () => {
  for (const changes of [{ regeneration: 5 }, { tempHp: 95 }]) {
    const battle = fight();
    Object.assign(battle.fighters[1], changes);
    const dead = applyDamage(battle, "hero", 100, "cold").fighters[1];
    assert.equal(dead.out, true);
    assert.equal(dead.hp, 0);
    assert.deepEqual(
      dead.effects.map((e) => e.label),
      ["Dead"],
    );
  }
});

test("A sleeping creature wakes on healing or damage unless damage is negated or knocks it out", () => {
  const battle = fight();
  const f = battle.fighters[1];
  f.effects.push({
    label: "Unconscious",
    value: 1,
    timing: "manual",
    public: false,
  });
  f.immunities = "cold";
  assert.deepEqual(applyDamage(battle, "hero", 1, "cold").fighters[1], f);
  assert.deepEqual(
    applyDamage(battle, "hero", 1, "fire").fighters[1].effects,
    [],
  );
  assert.deepEqual(healBattle(battle, "hero", 3).fighters[1].effects, []);
  assert.deepEqual(
    applyDamage(battle, "hero", 11, "fire").fighters[1].effects.map(
      (e) => e.label,
    ),
    ["Unconscious", "Prone", "Dying"],
  );
  f.tempHp = 5;
  assert.deepEqual(
    applyDamage(battle, "hero", 1, "fire").fighters[1].effects,
    [],
  );
});

test("A dying creature taking damage increases dying even when temporary HP absorb it", () => {
  const down = applyDamage(fight(), "hero", 10, "fire");
  down.fighters[1].tempHp = 5;
  const hit = applyDamage(down, "hero", 2, "acid");
  assert.equal(
    hit.fighters[1].effects.find((e) => e.label === "Dying")?.value,
    2,
  );
  assert.equal(hit.fighters[1].tempHp, 3);
});

test("Recovery and healing honor condition labels in older saves and cannot revive the dead", () => {
  const battle = fight();
  battle.fighters[1].effects.push({
    label: "wounded",
    value: 1,
    timing: "manual",
    public: false,
  });
  const down = applyDamage(battle, "hero", 10, "fire");
  assert.equal(down.fighters[1].effects.at(-1)?.value, 2);
  const start = { ...down, current: "hero", phase: "start" as const };
  assert.throws(() => recoverBattle({ ...start, paused: true }, 12));
  assert.throws(() => recoverBattle(start, 12, -1));
  const dead = recoverBattle(start, 1);
  assert.throws(() => healBattle(dead, "hero", 5));
  assert.throws(() => recoverBattle({ ...dead, recovered: false }, 20));
});

test("Simple and complex hazards apply Hardness once after defenses and break at their listed threshold", () => {
  for (const kind of ["simple", "complex"] as const) {
    const battle = fight();
    const f = battle.fighters[1];
    Object.assign(f, {
      kind,
      hazardHardness: 5,
      breakThreshold: 4,
      resistances: "fire 2",
      reaction: true,
      actions: 3,
    });
    assert.equal(previewDamage(f, 4, "slashing").final, 0);
    assert.equal(previewDamage(f, 12, "fire").final, 5);
    assert.equal(
      applyDamage(battle, "hero", 12, "fire").fighters[1].out,
      false,
    );
    const broken = applyDamageParts(battle, "hero", [
      { type: "piercing", amount: 7 },
      { type: "fire", amount: 6 },
    ]);
    const hazard = broken.fighters[1];
    assert.equal(hazard.hp, 4);
    assert.equal(hazard.out, true);
    assert.equal(hazard.hazardResult, "Broken");
    assert.equal(hazard.acted, 1);
    assert.equal(hazard.actions, 0);
    assert.equal(hazard.reaction, false);
    assert.deepEqual(hazard.effects, []);
    assert.throws(() => healBattle(battle, "hero", 2));
    delete f.breakThreshold;
    const damaged = applyDamage(battle, "hero", 14, "slashing").fighters[1];
    assert.equal(damaged.hp, 1);
    assert.equal(damaged.out, false);
    const destroyed = applyDamage(battle, "hero", 15, "slashing").fighters[1];
    assert.equal(destroyed.hp, 0);
    assert.equal(destroyed.out, true);
    assert.equal(destroyed.hazardResult, "Destroyed");
    assert.deepEqual(destroyed.effects, []);
    assert.deepEqual(battle.order, ["guard", "hero"]);
  }
});

test("A hazard lacking HP takes no direct damage", () => {
  const battle = fight();
  Object.assign(battle.fighters[1], {
    kind: "complex",
    hazardStats: ["reflex"],
  });
  assert.throws(() => applyDamage(battle, "hero", 3, "fire"), /HP/);
});
