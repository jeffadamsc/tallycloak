import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  assemble,
  nextLevel,
  recommend,
  propose,
} from "../packages/domain/planner.ts";
import { frame } from "../packages/domain/model.ts";
const hero = () => assemble(recommend({ name: "Scout", role: "Ranger" }), []);
test("planning validates each projected step, preserves live state and consumes one level at a time", () => {
  const s = hero();
  s.hp--;
  s.xp = 1250;
  const first = propose(s),
    second = propose(nextLevel(s, first));
  const plan = {
    kind: "forecast",
    levels: [first, second],
    reviewed: true,
  } as const;
  const planned = frame.parse(
    act(s, [{ ...plan, levels: [...plan.levels] }]).state,
  );
  const { future, ...live } = planned;
  assert.deepEqual(live, frame.parse(s));
  assert.equal(future?.length, 2);
  const leveled = act(planned, [{ kind: "levelUp", data: first }]).state;
  assert.equal(leveled.xp, 250);
  assert.equal(leveled.build.level, 2);
  assert.deepEqual(leveled.future, [future![1]]);
  assert.equal(act(leveled, [{ ...plan, levels: [] }]).state.future, undefined);
  assert.throws(
    () =>
      act(s, [{ ...plan, levels: [first, { ...second, boosts: ["Str"] }] }]),
    /boosts/,
  );
});
test("future plans cannot exceed level 20", () => {
  let s = hero();
  while (s.build.level < 19) s = nextLevel(s, propose(s));
  assert.throws(
    () =>
      act(s, [
        { kind: "forecast", levels: [propose(s), propose(s)], reviewed: true },
      ]),
    /20/,
  );
});
test("advancing with a prepared spell is atomic, reversible and scoped to the planned character", async () => {
  const { Store } = await import("../packages/storage/store.ts");
  const db = new Store(":memory:");
  const wizard = assemble(recommend({ name: "A", role: "Wizard" }), []);
  const d = {
    ...propose(wizard),
    magic: [{ rank: 1, labels: ["Force Barrage"] }],
  };
  const one = db.create(wizard, "");
  const two = db.create(wizard, "");
  const plan = db.execute(
    db.preview(
      one.id,
      1,
      [{ kind: "forecast", levels: [d], reviewed: true }],
      "ui",
    ).id,
  );
  const leveled = db.execute(
    db.preview(one.id, 2, [{ kind: "levelUp", data: d }], "ui").id,
  );
  assert.ok(
    leveled.state.spells.some((x) => x.label === "Force Barrage" && x.prepared),
  );
  assert.equal(db.view(two.id).state.build.level, 1);
  assert.deepEqual(db.reverse(one.id, 3, "undo", "first").state, plan.state);
  assert.deepEqual(db.reverse(one.id, 4, "redo", "next").state, leveled.state);
  assert.throws(
    () =>
      nextLevel(wizard, { ...d, magic: [{ rank: 1, labels: ["Fireball"] }] }),
    /rank/,
  );
  db.close();
});
