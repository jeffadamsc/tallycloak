import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { durability, durabilityText } from "../packages/domain/durability.ts";
import { shieldHardness, selfEffect } from "../packages/domain/play.ts";
import { type State, frame } from "../packages/domain/model.ts";
import { returns } from "../packages/domain/market.ts";
import type { Item } from "../packages/domain/economy.ts";

const shield: Item = {
  label: "Steel shield",
  category: "Shields",
  quantity: 1,
  equipped: true,
};
const equipped: State = { ...sample, items: [shield], temp: 8 };
const change = (s: State, delta: number) =>
  act(s, [{ kind: "itemHP", index: 0, delta }]).state;
const raised = () =>
  act(equipped, [
    { kind: "condition", ...selfEffect(equipped, "Raise a Shield")! },
  ]).state;
test("Shield damage shares the unabsorbed hit before temporary HP and drops AC at BT", () => {
  const s = raised();
  const t = act(s, [
    { kind: "damage", amount: 10 },
    { kind: "itemHP", index: 0, delta: -10 },
  ]).state;
  assert.equal(t.hp, s.hp - 2);
  assert.equal(t.temp, 0);
  assert.equal(
    t.effects.some((x) => x.label === "Raised shield"),
    false,
  );
  assert.equal(stats(t, "AC").total, stats(equipped, "AC").total);
  assert.equal(selfEffect(t, "Raise a Shield"), undefined);
  assert.equal(shieldHardness(t), undefined);
  assert.equal(durabilityText(t.items[0]), "10/20 HP · Broken");
  assert.throws(() => returns(t.items[0], 1, "full"), /custom/);
  assert.equal(shieldHardness(change(t, 1)), 5);
  assert.deepEqual(change(t, 50).items, [shield]);
  const lost = change(t, -18);
  assert.equal(durabilityText(lost.items[0]), "0/20 HP · Destroyed");
  assert.throws(() => change(lost, 10), /destroyed/i);
  assert.equal(
    act(s, [{ kind: "equip", index: 0 }]).state.effects.some(
      (x) => x.label === "Raised shield",
    ),
    false,
  );
  assert.equal(durabilityText(s.items[0]), "20/20 HP");
});
test("Reinforcing runes, split items, source overrides and invalid durability", () => {
  for (const [tier, max, hardness] of [
    ["minor", 64, 8],
    ["lesser", 72, 8],
    ["moderate", 84, 8],
    ["greater", 100, 10],
    ["major", 104, 10],
    ["supreme", 128, 12],
  ] as const) {
    assert.deepEqual(
      durability({ ...shield, runes: ["Reinforcing (" + tier + ")"] }),
      { hp: max, max, hardness, bt: max / 2 },
    );
  }
  for (const item of [
    { ...shield, material: "Unlisted" },
    { ...shield, label: "Custom" },
    { ...shield, quantity: 2 },
    { ...shield, runes: ["Unknown"] },
  ]) {
    assert.equal(durabilityText(item), undefined);
    assert.throws(
      () => change({ ...equipped, items: [item] }, -1),
      /durability/i,
    );
  }
  assert.throws(() => change(equipped, 0));
  assert.throws(() => change({ ...sample, items: [] }, 1));
  const s = act({ ...equipped, items: [{ ...shield, material: "Other" }] }, [
    { kind: "durability", index: 0, stats: { hardness: 7, bt: 15, max: 30 } },
  ]).state;
  assert.equal(shieldHardness(s), 7);
  assert.throws(() =>
    act(s, [
      { kind: "durability", index: 0, stats: { hardness: 7, bt: 5, max: 5 } },
    ]),
  );
  assert.throws(() =>
    frame.parse({ ...s, items: [{ ...shield, hpLost: 22 }] }),
  );
  assert.throws(() =>
    act(change(s, -5), [
      { kind: "durability", index: 0, stats: { hardness: 7, bt: 3, max: 12 } },
    ]),
  );
});
test("Downtime intervals do not count as a continuous vigil", () => {
  assert.ok(
    !act(sample, [
      { kind: "advance", seconds: 86400, downtime: true },
    ]).state.effects.some((x) => x.label === "Fatigued"),
  );
});
