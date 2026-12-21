import { restSeconds, restHealing } from "../packages/domain/recovery.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { type Op, type State, operation } from "../packages/domain/model.ts";
import { active } from "../packages/domain/turn.ts";
import { Store } from "../packages/storage/store.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

const short = { kind: "shortRest", advance: false, healing: 0 } as const;
const night = { kind: "longRest", advance: false, prepare: false } as const;
const prep = { kind: "prepare", seconds: 3600 } as const;
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
const spent = () =>
  run(
    { ...sample, hp: 10, temp: 2 },
    { kind: "cast", index: 0 },
    { kind: "condition", label: "Clumsy", value: 1, seconds: 600 },
  );
test("Short rest without time can restore one eligible focus point and a GM healing total", () => {
  const s = spent();
  const t = run(s, { ...short, focus: "Focus Points", healing: 8 });
  assert.equal(t.hp, 18);
  assert.equal(t.temp, 2);
  assert.equal(t.time, s.time);
  assert.equal(t.lastRest, null);
  assert.equal(t.pools[1].current, 2);
  assert.deepEqual(t.effects, s.effects);
  assert.equal(run(t, { ...short, advance: true, healing: 200 }).hp, 48);
  assert.equal(run(t, { ...short, advance: true }).time, t.time + 600);
  assert.equal(run(t, { ...short, advance: true }).effects.length, 0);
  assert.throws(() => run(t, { ...short, focus: "Focus Points" }), /full/i);
  assert.throws(() => run(t, { ...short, focus: "Hero Points" }), /focus/i);
  assert.throws(() => run(t, { ...short, focus: "unknown" }), /focus/i);
  assert.throws(
    () =>
      run(
        { ...s, build: { ...s.build, edition: "Legacy" } },
        { ...short, focus: "Focus Points" },
      ),
    /focus/i,
  );
  assert.throws(() => run(t, prep), /Rest first/);
  assert.match(act(sample, [short]).summary, /Short rest/i);
});
test("Long rest applies Constitution, Fast Recovery and full-night conditions, respecting HP caps", () => {
  const s = rangerSample();
  s.hp = 1;
  s.effects = ["Doomed", "Drained", "Fatigued", "Slowed", "Wounded"].map(
    (label) => ({ label, value: 2, until: null }),
  );
  const t = run(s, night);
  const hp = s.build.level * Math.max(1, s.progress!.attributes.Con);
  assert.equal(t.hp, 1 + hp);
  assert.equal(active(t, "Doomed")?.value, 1);
  assert.equal(active(t, "Drained")?.value, 1);
  assert.equal(active(t, "Fatigued"), undefined);
  assert.equal(active(t, "Slowed")?.value, 2);
  assert.equal(active(t, "Wounded")?.value, 2);
  assert.equal(t.time, s.time);
  const feat = s.progress!.feats[0];
  s.progress!.feats.push({ ...feat, label: "Fast Recovery" });
  const fast = run(s, { ...night, advance: true, poorRest: true });
  assert.equal(fast.hp, 1 + hp * 2);
  assert.equal(active(fast, "Drained"), undefined);
  assert.ok(active(fast, "Fatigued"));
  assert.equal(fast.time, s.time + 28800);
  assert.equal(run(s, { ...night, healing: 999 }).hp, s.build.maxHP);
  assert.ok(
    active(
      run({ ...s, effects: [] }, { ...night, poorRest: true }),
      "Fatigued",
    ),
  );
  assert.throws(() => run(spent(), night), /healing/i);
  assert.equal(run(spent(), { ...night, healing: 0 }).hp, 10);
});
test("A rest with full HP at the start clears Wounded, without treating new healing as ten minutes of rest", () => {
  const s = run(sample, {
    kind: "condition",
    label: "Wounded",
    value: 2,
    seconds: 0,
  });
  assert.equal(active(run(s, short), "Wounded"), undefined);
  assert.equal(
    active(run({ ...s, hp: 45 }, { ...short, healing: 3 }), "Wounded")?.value,
    2,
  );
});
test("GM declarations can repeat with the clock held, but preparation still requires one rest per use", () => {
  const s = spent();
  s.pools.push({ label: "Rank 1", current: 0, max: 1, recovery: "Daily" });
  s.spells.push({
    label: "Fear",
    rank: 1,
    cost: "Rank 1",
    source: "Wizard",
    prepared: true,
    spent: true,
  });
  s.items.push({
    label: "Charm",
    quantity: 1,
    equipped: false,
    charges: { max: 4, current: 0, daily: true },
  });
  const rested = run(s, { ...night, healing: 1 });
  assert.ok(rested.preparationPending);
  assert.equal(rested.spells.at(-1)?.spent, true);
  assert.equal(rested.pools[1].current, 1);
  const prepared = run(rested, prep);
  assert.equal(prepared.preparationPending, undefined);
  assert.equal(prepared.spells.at(-1)?.spent, undefined);
  assert.equal(prepared.items.at(-1)?.charges?.current, 4);
  assert.deepEqual(
    prepared.pools.map((p) => p.current),
    [2, 2, 1],
  );
  assert.throws(() => run(prepared, prep), /Rest first/);
  const both = { ...night, healing: 0, prepare: true };
  const again = run(prepared, both, { kind: "cast", index: 0 }, both);
  assert.equal(again.time, prepared.time);
  assert.equal(again.lastPrep, again.time);
  assert.equal(again.lastRest, again.time);
  assert.equal(again.pools[1].current, 2);
  assert.throws(() => run(again, prep), /Rest first/);
  assert.throws(
    () => run(again, { kind: "rest", seconds: 28800, healing: 0 }),
    /24 game hours/,
  );
  assert.equal(run(again, { ...both, advance: true }).time, again.time + 32400);
});
test("Invalid or conflicting rest requests never apply partial changes", () => {
  for (const op of [short, night]) {
    assert.throws(
      () => run({ ...sample, mode: "Encounter" }, op),
      /encounter/i,
    );
    assert.equal(operation.safeParse({ ...op, healing: -1 }).success, false);
    assert.equal(operation.safeParse({ ...op, advance: "yes" }).success, false);
  }
  assert.equal(operation.safeParse({ ...short, prepare: true }).success, false);
  assert.throws(() => run({ ...sample, hp: 0 }, short), /0 HP/);
  assert.throws(
    () =>
      run(
        run(sample, {
          kind: "condition",
          label: "Dying",
          value: 1,
          seconds: 0,
        }),
        night,
      ),
    /dying/i,
  );
});
test("Rest preview, cancel, confirm, retry, undo, redo and backup are isolated per character", () => {
  const store = new Store(":memory:");
  try {
    const a = store.create(spent(), "");
    const b = store.create(sample, "");
    const op = { ...night, healing: 6, prepare: true };
    const preview = () => store.preview(a.id, a.revision, [op], "ui");
    const discard = preview();
    store.plans.delete(discard.id);
    assert.throws(() => store.execute(discard.id));
    const p = preview();
    assert.equal(store.view(a.id).state.hp, 10);
    const result = store.execute(p.id);
    assert.equal(result.state.hp, 16);
    assert.equal(store.execute(p.id).revision, result.revision);
    const undo = store.reverse(a.id, result.revision, "undo", "rest-undo");
    assert.deepEqual(undo.state, a.state);
    const redo = store.reverse(a.id, undo.revision, "redo", "rest-redo");
    assert.deepEqual(redo.state, result.state);
    assert.deepEqual(store.restore(store.backup(a.id)).state, redo.state);
    assert.deepEqual(store.view(b.id).state, b.state);
  } finally {
    store.close();
  }
});

test("Daily override expires staff charges, daily wand flags and vial progress, preserving other gear", () => {
  const s = spent();
  s.staffUntil = s.time + 80000;
  s.vialSeconds = 120;
  s.items.push(
    {
      label: "Old staff",
      quantity: 1,
      equipped: true,
      staff: { charges: 3, until: s.staffUntil },
    },
    {
      label: "Used wand",
      quantity: 1,
      equipped: false,
      spent: true,
      overcharged: true,
    },
    {
      label: "Manual",
      quantity: 1,
      equipped: false,
      charges: { current: 1, max: 2, daily: false },
    },
  );
  const t = run(s, { ...night, prepare: true, healing: 0 });
  assert.equal(t.items.at(-3)?.staff, undefined);
  assert.equal(t.staffUntil, undefined);
  assert.equal(t.items.at(-2)?.overcharged, undefined);
  assert.equal(t.items.at(-2)?.spent, undefined);
  assert.equal(t.items.at(-1)?.charges?.current, 1);
  assert.equal(t.vialSeconds, 0);
});
test("Rest duration, missing attributes, fatigue and edition boundaries", () => {
  const s = rangerSample();
  assert.equal(restSeconds(short), 600);
  assert.equal(restSeconds(night), 28800);
  assert.equal(restSeconds({ ...night, prepare: true }), 32400);
  assert.equal(restHealing({ ...s, missingAttributes: ["Con"] }), undefined);
  s.progress!.attributes.Con = -1;
  assert.equal(restHealing(s), s.build.level);
  const tired = run(s, {
    kind: "condition",
    label: "Fatigued",
    value: 1,
    seconds: 100,
  });
  assert.equal(
    active(run(tired, { ...night, poorRest: true }), "Fatigued")?.until,
    null,
  );
  const legacy = run(
    { ...tired, build: { ...tired.build, edition: "Legacy" } },
    night,
  );
  assert.deepEqual(legacy.effects, tired.effects);
  assert.throws(
    () =>
      run({ ...tired, hp: 0 }, { kind: "rest", seconds: 28800, healing: 5 }),
    /0 HP/,
  );
});

test("Drained affects current HP and healing capacity once, bypasses temporary HP and leaves Build unchanged", () => {
  const drain = (value: number, seconds = 0): Op => ({
    kind: "condition",
    label: "Drained",
    value,
    seconds,
  });
  const s = run({ ...sample, temp: 8 }, drain(2));
  assert.equal(s.hp, 38);
  assert.equal(s.temp, 8);
  assert.equal(s.build.maxHP, 48);
  const t = run(s, drain(3), drain(2));
  assert.equal(t.hp, 33);
  assert.equal(run(t, { kind: "heal", amount: 99 }).hp, 38);
  assert.equal(run(t, drain(0)).hp, 33);
  assert.equal(run(t, { ...night, healing: 50 }).hp, 43);
  assert.equal(run(t, { ...night, healing: 0 }).hp, 33);
  const expired = run(s, drain(2, 6), { kind: "advance", seconds: 6 });
  assert.equal(expired.hp, 38);
  assert.equal(run(expired, { kind: "heal", amount: 99 }).hp, 48);
  const zero = act(sample, [drain(10)]);
  assert.equal(zero.state.hp, 0);
  assert.match(zero.warnings.join(" "), /without dealing damage/);
  assert.throws(() => run(zero.state, { kind: "heal", amount: 1 }), /Drained/);
  assert.equal(
    run({ ...sample, build: { ...sample.build, edition: "Legacy" } }, drain(1))
      .hp,
    48,
  );
});

test("Fatigue starts after 16 tracked waking hours. A declared night resets the interval even on a paused clock", () => {
  const rested = run(rangerSample(), night);
  const wait = (seconds: number): Op => ({ kind: "advance", seconds });
  const awake = run(rested, wait(16 * 3600));
  assert.equal(active(awake, "Fatigued"), undefined);
  const tired = run(awake, wait(1));
  assert.ok(active(tired, "Fatigued"));
  assert.ok(active(run(tired, short), "Fatigued"));
  const again = run(tired, night);
  assert.equal(again.lastWake, tired.time);
  assert.equal(active(again, "Fatigued"), undefined);
  assert.equal(active(run(again, wait(16 * 3600)), "Fatigued"), undefined);
  assert.equal(active(run(sample, wait(24 * 3600)), "Fatigued"), undefined);
});

test("A full day of long-term rest includes sleep, double healing and one preparation opportunity", () => {
  const fullDay = { kind: "longTermRest" } as const;
  const ranger = rangerSample();
  const s = run({ ...ranger, hp: 1 }, night);
  const t = run(s, fullDay);
  assert.equal(t.hp, s.hp + 2 * restHealing(s)!);
  assert.equal(t.time, s.time + 86400);
  assert.equal(t.lastWake, t.time);
  assert.equal(active(t, "Fatigued"), undefined);
  const prepared = run(t, prep);
  assert.throws(() => run(prepared, prep), /Rest first/);
  assert.throws(() => run(sample, fullDay), /Constitution/);
  assert.throws(
    () => run({ ...ranger, mode: "Encounter" }, fullDay),
    /encounter/,
  );
});
