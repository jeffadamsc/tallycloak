import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend, nextLevel, propose } from "../packages/domain/planner.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { quote } from "../packages/domain/market.ts";
import { transferPlan } from "../packages/domain/rune-transfer.ts";
import type { Op } from "../packages/domain/model.ts";
function gear() {
  let s = createHero(recommend({ name: "Runes", role: "Runesmith" }));
  while (s.build.level < 10) s = nextLevel(s, propose(s));
  s.progress!.skills.Crafting = 3;
  s.copper = 100000;
  s.wallet = { pp: 0, gp: 1000, sp: 0, cp: 0 };
  s.items = [
    ["Longsword", "Weapon potency +1", "Flaming"],
    ["Dagger"],
    ["Rapier", "Weapon potency +2", "Frost"],
  ].map(([id, ...runes]) => ({
    ...quote({ id, quantity: 1, mode: "free", runes }).item,
    equipped: true,
  }));
  return s;
}
const move: Extract<Op, { kind: "transferRune" }> = {
  kind: "transferRune",
  from: 0,
  to: 1,
  rune: "Weapon potency +1",
  grade: "Success",
};
test("A one-day rune transfer pays the Crafting cost and dormant properties reactivate with potency", () => {
  const s = gear(),
    moved = act(s, [move]).state;
  assert.equal(moved.copper, s.copper - 350);
  assert.equal(moved.time, s.time + 86400);
  assert.equal(moved.items[0].price, s.items[0].price! - 3500);
  assert.equal(moved.items[1].price, s.items[1].price! + 3500);
  assert.deepEqual(moved.items[0].runes, ["Flaming"]);
  assert.doesNotMatch(strikes(moved)[0].damage, /fire/);
  const reverted = act(moved, [{ ...move, from: 1, to: 0, extra: 1 }]).state;
  assert.match(strikes(reverted)[0].damage, /fire/);
  assert.equal(moved.copper - reverted.copper, 175);
  assert.equal(reverted.time - moved.time, 172800);
});
test("Swap uses higher price and level, respects rune type, level gates, downtime and failure", () => {
  const s = gear(),
    swap = { ...move, to: 2, swap: "Weapon potency +2" };
  const cost = transferPlan(s, swap);
  assert.equal(cost.dc, 27);
  assert.equal(cost.price, 9350);
  const moved = act(s, [swap]).state;
  assert.ok(moved.items[2].runes?.includes(move.rune));
  assert.equal(s.copper - moved.copper, 9350);
  assert.throws(() => act(s, [{ ...swap, swap: "Frost" }]), /fundamental/);
  assert.throws(() => act(s, [{ ...move, to: 0 }]), /different/);
  assert.throws(
    () => act(s, [{ kind: "mode", mode: "Encounter" }, move]),
    /encounter/,
  );
  const failed = act(s, [{ ...move, grade: "Critical failure" }]).state;
  assert.deepEqual(failed.items, s.items);
  assert.equal(failed.copper, s.copper);
  s.build.role = "Wizard";
  const ruined = act(s, [{ ...move, grade: "Critical failure" }]).state;
  assert.equal(s.copper - ruined.copper, 17);
  s.progress!.feats = [];
  assert.throws(() => act(s, [move]), /Magical Crafting/);
});
