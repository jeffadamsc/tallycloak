import test from "node:test";
import assert from "node:assert/strict";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { act } from "../packages/domain/engine.ts";
import { staffOptions } from "../packages/domain/staves.ts";
import { expendable } from "../packages/domain/market.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

function arrival() {
  const { state: s } = readBuild(sorcererExport);
  s.hp = 30;
  s.pools.forEach((p) => (p.current = p.max));
  const index = s.items.findIndex((x) => x.label === "Staff of Air");
  return { s, index };
}

test("S20 · Pathbuilder recognizes the carried Staff of Air without losing its investment", () => {
  const { s, index } = arrival();
  assert.equal(s.items[index].category, "Staves");
  assert.equal(s.items[index].invested, true);
  assert.deepEqual(staffOptions(s, index), [
    { label: "Gale Blast", rank: 0 },
    { label: "Air Bubble", rank: 1 },
    { label: "Gust of Wind", rank: 1 },
  ]);
  assert.equal(expendable(s.items[index + 1]), true);
});

test("S20 · a legacy staff saved under Other can be prepared and cast, never consumed", () => {
  const { s, index } = arrival();
  s.items[index] = {
    category: "Other",
    label: "Staff of Air",
    quantity: 1,
    invested: true,
    equipped: true,
  };
  assert.throws(() => act(s, [{ kind: "use", index }]), /consume/);
  const prepared = act(s, [{ kind: "prepareStaff", index }]).state;
  assert.equal(prepared.items[index].staff?.charges, 2);
  const cast = act(prepared, [
    { kind: "staffCast", index, label: "Gust of Wind", rank: 1 },
  ]).state;
  assert.equal(cast.items[index].staff?.charges, 1);
  assert.equal(cast.items[index].invested, true);
  assert.equal(cast.items[index].quantity, 1);
  assert.deepEqual(cast.pools, s.pools);
  const corrected = act(s, [
    {
      kind: "manage",
      index,
      label: "Staff of Air",
      category: "Staves",
      location: "Carried",
      bulk: 10,
      invested: true,
      notes: "",
    },
  ]).state;
  assert.equal(corrected.items[index].category, "Staves");
});

test("S20 · an unknown staff keeps its manual counter, even after renaming it to a known one", () => {
  const { s, index } = arrival();
  const item = (s.items[index] = {
    label: "Staff of Fog",
    category: "Other",
    quantity: 1,
    equipped: true,
    invested: true,
  });
  assert.equal(expendable(item), false);
  assert.deepEqual(staffOptions(s, index), []);
  const tracked = act(s, [
    {
      kind: "manage",
      index,
      label: "Staff of Air",
      category: "Other",
      location: "Carried",
      bulk: 10,
      notes: "",
      invested: true,
      capacity: 3,
      remaining: 2,
    },
  ]).state;
  assert.deepEqual(staffOptions(tracked, index), []);
  assert.equal(
    act(tracked, [{ kind: "activate", index, amount: 1 }]).state.items[index]
      .charges?.current,
    1,
  );
});
