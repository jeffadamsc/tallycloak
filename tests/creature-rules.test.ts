import { test } from "node:test";
import assert from "node:assert/strict";
import {
  battleSchema,
  combatant,
  newBattle,
} from "../packages/domain/battle.ts";
import {
  applyDamage,
  applyDamageParts,
  healBattle,
} from "../packages/domain/battle-damage.ts";
import { immuneTo } from "../packages/domain/creature-rules.ts";
import { addEffect } from "../packages/domain/initiative.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import { buildBattle, prepare } from "../packages/domain/encounter-plan.ts";
import { starterNpc } from "../packages/domain/npc-starters.ts";

function body(traits: string) {
  return newBattle([
    combatant({
      kind: "npc",
      name: "Target",
      id: "t",
      level: 4,
      significant: true,
      hp: 10,
      maxHp: 20,
      traits,
    }),
  ]);
}
test("Undead and constructs have separate healing, damage, condition and destruction rules", () => {
  const undead = body("Undead, Unholy");
  assert.equal(applyDamage(undead, "t", 10, "void").fighters[0].hp, 10);
  assert.equal(
    applyDamage(undead, "t", 10, "vitality", { nonlethal: true }).fighters[0]
      .out,
    true,
  );
  assert.throws(() => healBattle(undead, "t", 4, "vitality"), /vitality/i);
  assert.equal(healBattle(undead, "t", 4, "void").fighters[0].hp, 14);
  const golem = body("Construct, mindless");
  assert.throws(() => healBattle(golem, "t", 5), /healing/i);
  assert.equal(applyDamage(golem, "t", 10, "poison").fighters[0].hp, 10);
  assert.equal(applyDamage(golem, "t", 10, "slashing").fighters[0].out, true);
  assert.ok(immuneTo(golem.fighters[0], "Mental"));
  assert.throws(
    () =>
      addEffect(golem, "t", {
        label: "Drained",
        timing: "manual",
        value: 2,
        public: false,
      }),
    /immune/,
  );
  assert.equal(
    applyDamage(body("Humanoid"), "t", 5, "vitality").fighters[0].hp,
    10,
  );
  assert.throws(() => healBattle(body("Humanoid"), "t", 5, "void"), /void/i);
});
test("Loaded NPC defenses and linked companion identity reach combat together", () => {
  const s = emptySession();
  s.npcs = [
    starterNpc("Flying dragon", 6, "a"),
    starterNpc("Hunting animal", 2, "b"),
  ];
  s.guests = [{ id: "pc", name: "Aster", level: 4 }];
  s.slots = [
    planSlot({ id: "a" }),
    planSlot({ id: "b", minion: { bond: "Companion", controller: "pc" } }),
  ];
  const [, a, b] = battleSchema.parse(
    JSON.parse(JSON.stringify(buildBattle(s, prepare(s, [], 4)))),
  ).fighters;
  assert.equal(a.flySpeed, 40);
  assert.equal(a.traits, "Dragon");
  assert.equal(b.significant, true);
  assert.equal(b.controller, "pc");
});
test("Only damage that actually gets through matching defenses suppresses regeneration", () => {
  const b = body("Troll");
  Object.assign(b.fighters[0], {
    regeneration: 10,
    deactivatedBy: "Acid, Fire",
    resistances: "fire 5",
  });
  assert.equal(
    applyDamage(b, "t", 4, "fire").fighters[0].regenerationSuppressed,
    undefined,
  );
  assert.equal(
    applyDamage(b, "t", 9, "cold").fighters[0].regenerationSuppressed,
    undefined,
  );
  const hit = applyDamageParts(
    b,
    "t",
    [
      { type: "cold", amount: 1 },
      { type: "fire", amount: 6 },
    ],
    {},
  );
  assert.equal(hit.fighters[0].regenerationSuppressed, "untilStart");
  assert.equal(hit.fighters[0].hp, 8);
});
