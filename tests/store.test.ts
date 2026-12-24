import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
test("A roll can be shared from preview and saved history without including private details or the DC", () => {
  const db = new Store(":memory:");
  try {
    const hero = db.create(
      { ...sample, build: { ...sample.build, name: "Mara" } },
      "",
    );
    const plan = db.preview(
      hero.id,
      1,
      [
        { kind: "activity", label: "Aid", cost: -1, detail: "Private note" },
        { kind: "check", label: "Diplomacy", face: 10, modifier: 4, dc: 15 },
      ],
      "ui",
    );
    const text = "Mara · Aid · Diplomacy · d20 (10) +4 = 14 · Failure";
    assert.equal(plan.rollSummary, text);
    assert.equal(db.execute(plan.id).events.at(-1)?.rollSummary, text);
    assert.equal(
      db.restore(db.backup(hero.id)).events.at(-1)?.rollSummary,
      text,
    );
    const check = db.preview(
      hero.id,
      2,
      [{ kind: "check", label: "Diplomacy", face: 10, modifier: -2, dc: null }],
      "ui",
    );
    assert.equal(check.rollSummary, "Mara · Diplomacy · d20 (10) -2 = 8");
    assert.equal(
      db.preview(hero.id, 2, [{ kind: "notes", notes: "Private" }], "ui")
        .rollSummary,
      undefined,
    );
  } finally {
    db.close();
  }
});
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

test("A duplicate import receipt cannot create two copies, and missing or truncated history is rejected", async () => {
  const { validateBackup } = await import("../packages/storage/store.ts");
  const store = new Store(":memory:");
  try {
    const s = store.create(sample, "", "once");
    const retry = store.create(sample, "", "once");
    assert.equal(s.id, retry.id);
    assert.equal(store.roster().length, 1);
    const backup = store.backup(s.id);
    assert.throws(
      () =>
        validateBackup({
          ...backup,
          events: [{ ...backup.events[0], kind: "edit" }],
        }),
      /initial event/,
    );
    assert.throws(() => store.replay(s.id, 0), /Missing event/);
    assert.throws(() => store.view("absent"), /Unknown character/);
    assert.throws(() => store.backup("absent"), /Unknown character/);
  } finally {
    store.close();
  }
});

test("Preview capacity evicts the oldest unsaved review and preserves committed state through replay", () => {
  const store = new Store(":memory:");
  try {
    const s = store.create(sample, "");
    const plans = Array.from({ length: 101 }, (_, i) =>
      store.preview(
        s.id,
        s.revision,
        [{ kind: "damage", amount: (i % 4) + 1 }],
        "ui",
      ),
    );
    assert.throws(() => store.execute(plans[0].id), /expired/);
    assert.equal(store.replay(s.id).hp, sample.hp);
    const saved = store.execute(plans[1].id);
    assert.equal(saved.state.hp, sample.hp - 2);
    assert.equal(store.replay(s.id).hp, saved.state.hp);
  } finally {
    store.close();
  }
});

test("Campaign, ritual, Stamina, formulas and interrupted work survive a JSON backup, replay and an independent restore", async () => {
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const { craft } = await import("../packages/domain/downtime.ts");
  const { batch } = await import("../packages/domain/model.ts");
  const db = new Store(":memory:");
  try {
    const hero = rangerSample();
    const original = db.create(hero, "");
    const paused = craft({
      id: "Steel shield",
      rank: 1,
      level: 5,
      grade: "Critical success",
      formula: true,
      finish: false,
      extra: 0,
    });
    const first = db.preview(
      original.id,
      1,
      batch.parse([
        { kind: "staminaRules", enabled: true, stabilize: true },
        { kind: "damage", amount: 5 },
        { kind: "learnRitual", id: 107 },
        {
          kind: "startProject",
          name: "Bridge",
          setup: { type: "Infiltration", goal: 3, edge: 1, alarm: 15 },
        },
        {
          kind: "project",
          name: "Bridge",
          step: { action: "Infiltrate", grade: "Failure", edge: true },
        },
        ...paused.ops,
      ]),
      "ui",
    );
    assert.deepEqual(db.view(original.id).state, original.state);
    const before = db.execute(first.id);
    const exported = JSON.parse(JSON.stringify(db.backup(original.id)));
    const copy = db.restore(exported);
    assert.deepEqual(copy.state, before.state);
    assert.deepEqual(copy.state.rituals, [107]);
    assert.equal(copy.state.stamina?.current, 30);
    assert.equal(copy.state.formulas?.[0].id, "Steel shield");
    assert.equal(copy.state.crafts?.[0].balance, 100);
    const project = copy.state.projects![0].data;
    assert.ok(
      project.type === "Infiltration" &&
        project.edge === 0 &&
        project.points === 1,
    );
    const saved = copy.state.crafts![0];
    const finish = craft({
      ...saved,
      saved: 0,
      level: 5,
      rank: 1,
      extra: 1,
      finish: true,
    });
    const final = db.execute(
      db.preview(copy.id, copy.revision, batch.parse(finish.ops), "ui").id,
    );
    assert.equal(final.state.crafts, undefined);
    assert.equal(final.state.items.at(-1)?.label, "Steel shield");
    assert.deepEqual(db.replay(copy.id), final.state);
    assert.deepEqual(db.view(original.id).state, copy.state);
    assert.deepEqual(
      db.reverse(copy.id, final.revision, "undo", "craft-back").state,
      copy.state,
    );
    const invalid = structuredClone(exported);
    invalid.events.at(-1).state.stamina.current = 1000;
    assert.throws(() => db.restore(invalid), /Stamina/);
  } finally {
    db.close();
  }
});

test("Owners cannot read, cancel, confirm or undo each other's saves even with matching retry keys", (t) => {
  const db = new Store(":memory:");
  t.after(() => db.close());
  assert.equal(typeof db.forOwner, "function");
  const one = db.forOwner("one"),
    two = db.forOwner("two");
  const first = one.create(sample, "private import", "starter");
  const second = two.create(sample, "", "starter");
  assert.notEqual(first.id, second.id);
  assert.deepEqual(
    two.roster().map((row) => row.id),
    [second.id],
  );
  assert.deepEqual(db.roster(), []);
  assert.throws(() => two.view(first.id), /Unknown character/);
  assert.throws(() => two.backup(first.id), /Unknown character/);
  assert.deepEqual(two.history(first.id), []);
  assert.throws(() => two.replay(first.id), /Missing event/);
  const damage = [{ kind: "damage" as const, amount: 3 }];
  assert.throws(
    () => two.preview(first.id, 1, damage, "ui"),
    /Unknown character/,
  );
  const review = one.preview(first.id, 1, damage, "ui");
  two.cancel(review.id);
  assert.throws(() => two.execute(review.id), /expired/);
  for (let i = 0; i < 100; i++) two.preview(second.id, 1, damage, "ui");
  const changed = db.forOwner("one").execute(review.id);
  assert.equal(changed.state.hp, sample.hp - 3);
  assert.throws(() => two.execute(review.id), /expired/);
  assert.throws(
    () => two.reverse(first.id, 2, "undo", "try"),
    /Unknown character/,
  );
  assert.equal(one.view(first.id).revision, 2);
  assert.equal(two.view(second.id).revision, 1);
});
