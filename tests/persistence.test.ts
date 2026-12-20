import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("restart, exact state, conflicts, receipts and rollback", () => {
  const dir = mkdtempSync(join(tmpdir(), "wf-")),
    path = join(dir, "session.sqlite");
  try {
    const db = new Store(path),
      second = new Store(path);
    const v = db.create(sample, '{"name":"Elara Veyne","level":5}');
    const op = [{ kind: "damage" as const, amount: 4 }];
    const first = db.preview(v.id, 1, op, "ui"),
      concurrent = second.preview(v.id, 1, op, "ui");
    const after = db.execute(first.id);
    assert.throws(() => second.execute(concurrent.id), /changed/);
    const broken = db.preview(v.id, 2, op, "ui");
    db.db.exec(
      "CREATE TRIGGER fail_receipt BEFORE INSERT ON receipts BEGIN SELECT RAISE(ABORT, 'simulated write failure'); END;",
    );
    assert.throws(() => db.execute(broken.id));
    assert.deepEqual(db.view(v.id), after);
    db.db.exec("DROP TRIGGER fail_receipt");
    second.close();
    db.close();
    const reopened = new Store(path);
    assert.deepEqual(reopened.execute(first.id), after);
    assert.deepEqual(reopened.replay(v.id), after.state);
    const undo = reopened.reverse(v.id, 2, "undo", "once");
    assert.deepEqual(undo, reopened.reverse(v.id, 2, "undo", "once"));
    const backup = reopened.backup(v.id);
    const fork = reopened.restore(backup);
    assert.deepEqual(reopened.backup(fork.id), backup);
    assert.equal(reopened.reverse(fork.id, 3, "redo", "again").state.hp, 44);
    const corrupt = structuredClone(backup);
    corrupt.events[2].state.hp = 1;
    assert.throws(() => reopened.restore(corrupt));
    assert.equal(reopened.roster().length, 2);
    reopened.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
