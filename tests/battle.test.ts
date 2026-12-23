import { test } from "node:test";
import assert from "node:assert/strict";
import {
  battleSchema,
  combatant,
  adjustCombatant,
  newBattle,
  record,
  type Battle,
} from "../packages/domain/battle.ts";

const ally = () => combatant({ id: "p", name: "Hero", kind: "pc", level: 5 });
const guard = () =>
  combatant({
    id: "g",
    name: "Guard",
    kind: "npc",
    level: 3,
    hp: 45,
    maxHp: 45,
    ac: 19,
  });

test("An encounter snapshots its participants and never gives an unrolled combatant a free turn", () => {
  const sentry = guard(),
    hero = ally();
  const fight = newBattle([hero, sentry]);
  sentry.hp = 12;
  assert.equal(fight.fighters[1].hp, 45);
  assert.equal(fight.fighters[1].visibility, "hidden");
  assert.equal(fight.fighters[1].reaction, false);
  assert.equal(fight.fighters[0].visibility, "named");
  assert.equal(fight.fighters[0].significant, true);
  assert.equal(fight.fighters[0].actions, 0);
  assert.equal(fight.phase, "initiative");
  assert.deepEqual(fight.order, []);
  assert.deepEqual(
    battleSchema.parse(JSON.parse(JSON.stringify(fight))),
    fight,
  );
  assert.throws(() => newBattle([hero, hero]), /duplicate/i);
  assert.throws(() => newBattle([]));
});
test("Validate order references and keep the encounter log bounded", () => {
  const fight: Battle = newBattle([ally(), guard()]);
  for (const order of [
    ["p", "g", "p"],
    ["p", "unknown"],
  ])
    assert.throws(() => battleSchema.parse({ ...fight, order }));
  for (let i = 0; i < 510; i++) record(fight, "Order " + i);
  assert.equal(fight.log.length, 500);
  assert.match(fight.log.at(-1)!, /Order 509/);
  assert.equal(battleSchema.safeParse(fight).success, true);
});
test("GM adjustments require a reason and preserve the active turn, damage, and hidden information", () => {
  const fight = newBattle([guard(), ally()]);
  fight.order = ["g", "p"];
  fight.current = "g";
  fight.phase = "act";
  fight.fighters[0].hp = 30;
  assert.throws(() => adjustCombatant(fight, "g", { name: "Mara" }, " "));
  assert.throws(() => adjustCombatant(fight, "x", { name: "Mara" }, "Named"));
  assert.throws(() => adjustCombatant(fight, "g", { maxHp: 10 }, "Weaken"));
  const next = adjustCombatant(
    fight,
    "g",
    { name: "Mara", ac: 22 },
    "Promoted",
  );
  assert.equal(next.current, "g");
  assert.equal(next.fighters[0].hp, 30);
  assert.equal(next.fighters[0].name, "Mara");
  assert.equal(next.fighters[0].visibility, "hidden");
  assert.equal(fight.fighters[0].name, "Guard");
  assert.match(next.log.at(-1)!, /Promoted/);
});
