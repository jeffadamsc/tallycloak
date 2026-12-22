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

test("Version 1 saves, history and receipts survive migration, restart and an explicit claim", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legacy-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "old.sqlite");
  const fixture = new Store(path);
  const a = fixture.create(sample, "", "starter-ranger-2");
  const b = fixture.execute(
    fixture.preview(a.id, 1, [{ kind: "damage", amount: 3 }], "ui").id,
  );
  const backup = fixture.backup(a.id);
  fixture.db.exec(`DROP INDEX actors_by_owner;
    ALTER TABLE actors DROP COLUMN owner;
    ALTER TABLE receipts RENAME TO current_receipts;
    CREATE TABLE receipts(id TEXT PRIMARY KEY, actor TEXT REFERENCES actors(id), seq INTEGER);
    INSERT INTO receipts SELECT id,actor,seq FROM current_receipts;
    DROP TABLE current_receipts;
    PRAGMA user_version=1;`);
  fixture.close();
  const migrated = new Store(path);
  assert.deepEqual(migrated.forOwner("player").roster(), []);
  migrated.close();
  const reopened = new Store(path);
  const player = reopened.forOwner("player");
  player.create(sample, "", "starter-ranger-2");
  assert.equal(
    player.write(() => player.claimLegacy()),
    1,
  );
  assert.equal(player.roster().length, 2);
  assert.deepEqual(player.backup(a.id), backup);
  assert.equal(reopened.roster().length, 0);
  reopened.close();
  const final = new Store(path);
  t.after(() => final.close());
  assert.deepEqual(final.forOwner("player").view(a.id), b);
  assert.deepEqual(
    final.forOwner("player").receipt("legacy-starter-ranger-2"),
    b,
  );
  assert.deepEqual(final.forOwner("another").roster(), []);
});
