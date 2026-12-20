import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("two saves, stale plans, retries, undo, redo, fork and replay", () => {
  const db = new Store(":memory:");
  const a = db.create({ ...sample, hp: 15, temp: 3 }, "");
  const b = db.create(sample, "");
  const p = db.preview(a.id, 1, [{ kind: "damage", amount: 5 }], "ui");
  const stale = db.preview(a.id, 1, [{ kind: "heal", amount: 1 }], "ui");
  assert.equal(db.view(a.id).state.hp, 15);
  assert.equal(db.execute(p.id).state.hp, 13);
  assert.equal(db.execute(p.id).revision, 2);
  assert.throws(() => db.execute(stale.id), /changed/);
  assert.equal(db.view(b.id).revision, 1);
  const u = db.reverse(a.id, 2, "undo", "a");
  assert.equal(u.state.temp, 3);
  assert.equal(u.state.hp, 15);
  const fork = db.restore(db.backup(a.id));
  assert.notEqual(fork.id, a.id);
  assert.deepEqual(
    db.reverse(fork.id, 3, "redo", "b").state,
    db.replay(fork.id, 2),
  );
  db.execute(db.preview(a.id, 3, [{ kind: "damage", amount: 2 }], "ui").id);
  assert.equal(db.view(a.id).redo, null);
  assert.throws(() => db.reverse(a.id, 4, "redo", "c"));
  assert.deepEqual(db.replay(a.id), db.view(a.id).state);
  db.close();
});
