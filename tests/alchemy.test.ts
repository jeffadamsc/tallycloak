import { test } from "node:test";
import assert from "node:assert/strict";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import { alchemyLimit, alchemyStock } from "../packages/domain/alchemy.ts";
import {
  throwBomb,
  thrownGuide,
  bombOutcome,
} from "../packages/domain/bombs.ts";
import type { Op } from "../packages/domain/model.ts";
const make = () =>
  createHero(recommend({ name: "Tester", role: "Alchemist", path: "Bomber" }));
const id = "Elixir of life (minor)";
const daily: Op = { kind: "alchemy", method: "Advanced", id, quantity: 8 };
const quick: Op = { kind: "alchemy", method: "Quick", toolkit: true, id };
const start: Op = { kind: "mode", mode: "Encounter" };
test("Advanced Alchemy uses known formulas and a separate allotment, cannot sell or renew lots", () => {
  const s = make();
  assert.equal(s.formulas?.length, 8);
  assert.equal(alchemyLimit(s), 8);
  assert.equal(alchemyStock(s).length, 8);
  for (const id of [
    "Longsword",
    "Healing potion (minor)",
    "Elixir of life (lesser)",
    "Arsenic",
  ])
    assert.throws(() => act(s, [{ ...daily, id }]), /formula/);
  const prepared = act(s, [daily]).state;
  assert.equal(prepared.items.at(-1)?.quantity, 8);
  assert.equal(prepared.copper, s.copper);
  assert.throws(
    () =>
      act(prepared, [
        { kind: "dispose", index: 0, mode: "custom", quantity: 1, custom: 5 },
      ]),
    /infused/i,
  );
  assert.throws(() => act(prepared, [daily]), /allotment/);
  assert.throws(() => act(s, [start, daily]), /preparation/);
  const rested = act(prepared, [
    { kind: "longRest", healing: 0, advance: false, prepare: true },
  ]).state;
  assert.equal(rested.items.length, 0);
  assert.equal(act(rested, [daily]).state.items.length, 1);
  assert.equal(
    act(prepared, [{ kind: "advance", seconds: 86400 }]).state.items.length,
    0,
  );
});
test("Quick Alchemy spends one vial and one action, quick vials do not replenish stock", () => {
  const s = act(make(), [
    start,
    quick,
    { kind: "alchemy", method: "Quick vial", toolkit: true },
  ]).state;
  assert.equal(s.pools.find((x) => x.label === "Versatile vials")?.current, 5);
  assert.equal(s.turn?.actions, 1);
  assert.equal(s.items.length, 2);
  const b = thrownGuide(s.items[1].label)!;
  assert.equal(b.direct, "1d6");
  assert.equal(bombOutcome(b, "Success").persistent, undefined);
  assert.equal(
    act(s, throwBomb(s, 1, "Success", false)).state.turn?.actions,
    0,
  );
  assert.equal(act(s, [{ kind: "nextTurn" }]).state.items.length, 0);
  assert.equal(
    act(s, [{ kind: "mode", mode: "Exploration" }]).state.items.length,
    0,
  );
  assert.throws(() => act(s, [{ ...quick, quantity: 2 }]), /one/);
});
test("Extra Alchemy expands the daily count and Extra Vial is one Interact per day", () => {
  const s = make();
  s.familiar = {
    name: "Bug",
    notes: "",
    hp: 5,
    max: 5,
    abilities: "Extra Vial, Extra Alchemy",
  };
  assert.equal(alchemyLimit(s), 9);
  const extra: Op = { kind: "alchemy", method: "Extra Vial" };
  const r = act(s, [start, quick, extra]).state;
  assert.equal(r.turn?.actions, 1);
  assert.equal(r.pools.find((x) => x.label === "Versatile vials")?.current, 6);
  assert.throws(() => act(r, [quick, extra]), /once/);
});
