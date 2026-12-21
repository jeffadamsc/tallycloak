import assert from "node:assert/strict";
import { test } from "node:test";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { pairedOptions } from "../packages/domain/paired.ts";
import { batch } from "../packages/domain/model.ts";
function holding(...list: string[]) {
  const s = rangerSample();
  s.items = list.map((label) => ({
    label,
    equipped: true,
    quantity: 1,
    category: "Weapons",
  }));
  s.mode = "Encounter";
  s.turn = { number: 1, attacks: 1, actions: 2, reaction: true };
  return s;
}
test("Paired melee activities require two distinct weapons and apply the right attack penalties", () => {
  const s = holding("Longsword", "Dagger", "Greatsword", "Shortbow");
  const pair = pairedOptions(s, "Double Slice");
  assert.equal(pair.length, 2);
  const start = pair.find((x) => x.first.attack.key === "Longsword")!;
  assert.deepEqual(start.numbers, [1, 1]);
  assert.deepEqual(start.penalties, [0, 0]);
  assert.deepEqual(
    pair.find((x) => x.second.attack.key === "Longsword")!.penalties,
    [0, -2],
  );
  assert.deepEqual(pairedOptions(s, "Twin Takedown")[0].numbers, [1, 2]);
  const feint = pairedOptions(s, "Twin Feint")[0];
  assert.deepEqual(feint.numbers, [1, 2]);
  assert.ok(feint.offGuard);
  assert.equal(pairedOptions(holding("Longsword"), "Twin Feint").length, 0);
  delete s.turn;
  assert.deepEqual(pairedOptions(s, "Double Slice")[0].numbers, [0, 0]);
});
test("Paired Shots and Double Shot reserve distinct loads and consume two ammunition units, including split stacks", () => {
  const s = holding("Dueling pistol", "Flintlock pistol", "Shortbow", "Musket");
  assert.equal(pairedOptions(s, "Paired Shots").length, 0);
  s.items.push({
    label: "Arrows",
    category: "Ammunition",
    quantity: 1,
    equipped: false,
  });
  assert.equal(pairedOptions(s, "Double Shot").length, 0);
  s.items.push({ ...s.items[4] });
  const bow = pairedOptions(s, "Double Shot")[0];
  assert.deepEqual(bow.penalties, [-2, -2]);
  assert.equal(bow.first.index, bow.second.index);
  assert.deepEqual(bow.ammo, ["4", "5"]);
  s.items.push({
    label: "Firearm rounds",
    category: "Ammunition",
    quantity: 2,
    equipped: false,
  });
  const shots = pairedOptions(s, "Paired Shots");
  assert.equal(shots.length, 2);
  const plan = shots[0];
  assert.deepEqual(plan.ammo, ["6", "6"]);
  const after = act(
    s,
    batch.parse([
      { kind: "activity", label: "Paired Shots", cost: 2, attacks: 2 },
      ...[plan.first, plan.second].map(({ index }) => ({
        kind: "check",
        label: "Strike",
        modifier: 10,
        dc: 30,
        face: 1,
        ammo: { strike: index, index: 6 },
      })),
    ]),
  ).state;
  assert.equal(after.turn!.actions, 0);
  assert.equal(after.turn!.attacks, 3);
  assert.equal(after.items.length, 6);
  after.items.push({ ...s.items[6], quantity: 3 });
  assert.equal(pairedOptions(after, "Paired Shots").length, 0);
});

test("An air repeater needs two loaded rounds to use Double Shot and only one to join Paired Shots", () => {
  const s = holding("Air repeater", "Dueling pistol");
  s.items.push({
    label: "Firearm rounds",
    quantity: 6,
    equipped: false,
    category: "Ammunition",
  });
  s.items[0].shotsLeft = 2;
  assert.equal(pairedOptions(s, "Double Shot").length, 1);
  s.items[0].shotsLeft = 1;
  assert.deepEqual(pairedOptions(s, "Double Shot"), []);
  assert.equal(pairedOptions(s, "Paired Shots").length, 2);
  s.items[0].shotsLeft = 0;
  assert.deepEqual(pairedOptions(s, "Paired Shots"), []);
});
