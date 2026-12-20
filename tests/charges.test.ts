import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { Store } from "../packages/storage/store.ts";
import type { Op } from "../packages/domain/model.ts";
function config(daily: boolean, index = 0): Op {
  return {
    kind: "manage",
    index,
    category: "Magic",
    label: "Storm staff",
    location: "Carried",
    invested: false,
    notes: "",
    capacity: 5,
    remaining: 4,
    daily,
  };
}
test("item charges stay separate from quantities, are bounded, and support undo", () => {
  const db = new Store(":memory:");
  const initial = act(sample, [config(true)]).state;
  const v = db.create(initial, "");
  const changed = db.execute(
    db.preview(v.id, 1, [{ kind: "activate", index: 0, amount: 3 }], "ui").id,
  );
  assert.equal(changed.state.items[0].charges?.current, 1);
  assert.equal(changed.state.items[0].quantity, 1);
  assert.throws(
    () => act(changed.state, [{ kind: "activate", index: 0, amount: 2 }]),
    /charges/,
  );
  assert.equal(
    db.reverse(v.id, 2, "undo", "undo").state.items[0].charges?.current,
    4,
  );
  assert.equal(
    db.reverse(v.id, 3, "redo", "redo").state.items[0].charges?.current,
    1,
  );
  db.close();
});
test("daily charges reset during preparations, manual charges stay spent, stacks and overfills fail", () => {
  const rest: Op[] = [
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  ];
  for (const daily of [true, false]) {
    const s = act(sample, [
      config(daily),
      { kind: "activate", index: 0, amount: 3 },
      ...rest,
    ]).state;
    assert.equal(s.items[0].charges?.current, daily ? 5 : 1);
  }
  assert.throws(() => act(sample, [config(true, 1)]), /single/);
  assert.throws(
    () =>
      act(sample, [
        { ...(config(true) as Extract<Op, { kind: "manage" }>), remaining: 8 },
      ]),
    /maximum/,
  );
});
