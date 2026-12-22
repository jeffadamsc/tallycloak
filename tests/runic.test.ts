import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { recommend, nextLevel, propose } from "../packages/domain/planner.ts";
import { createHero } from "../packages/domain/builder.ts";
import type { Op } from "../packages/domain/model.ts";
import { runicLimits } from "../packages/domain/runic.ts";
import { runeCatalogue, invocation } from "../packages/content/runic.ts";
const make = (level = 1) => {
  let s = createHero(recommend({ name: "Test", role: "Runesmith" }));
  while (s.build.level < level) s = nextLevel(s, propose(s));
  return s;
};
const encounter: Op = { kind: "mode", mode: "Encounter" };
const next: Op = { kind: "nextTurn" };
const learn: Op = { kind: "runicBook", ids: [1, 2, 3, 4] };
const a = { id: 1, bearer: "A" },
  b = { id: 3, bearer: "B" };
const etch: Op = { kind: "etchRunes", entries: [a, b], toolkit: true };
const trace: Op = { kind: "traceRune", entry: a };
const invoke: Op = { kind: "invokeRunes", indices: [0] };
test("Choose legal repertoire entries and apply etching capacity without altering equipment", () => {
  const s = make();
  assert.equal(runeCatalogue.length, 44);
  for (const id of [5, 9, 13, 17])
    assert.deepEqual(runicLimits(make(id)), {
      known: 4 + 2 * Math.floor(id / 4),
      etched: 2 + Math.floor(id / 4),
    });
  for (const ids of [[1, 1], [17], [1, 2, 3, 4, 5]])
    assert.throws(() => act(s, [{ ...learn, ids }]), /repertoire/i);
  assert.throws(() => act(s, [trace]), /known/i);
  const ready = act(s, [learn, etch]).state;
  assert.equal(ready.time - s.time, 600);
  assert.equal(ready.runic?.active.length, 2);
  assert.deepEqual(ready.items, s.items);
  const after = act(ready, [
    { ...etch, entries: [{ id: 2, bearer: "C" }] },
  ]).state;
  assert.deepEqual(
    after.runic?.active.map((x) => x.bearer),
    ["B", "C"],
  );
  assert.throws(() => act(after, [encounter, etch]), /exploration/i);
  assert.throws(() => act(after, [{ ...learn, ids: [1] }]), /active/);
  assert.deepEqual(
    act(after, [encounter, { ...invoke, indices: [0, 1] }]).state.runic?.active,
    [],
  );
});
test("Trace costs one or two actions without tools and expires after next turn, invoke removes only selected runes", () => {
  const s = act(make(), [
    learn,
    encounter,
    trace,
    { ...trace, entry: b, ranged: true },
  ]).state;
  assert.equal(s.turn?.actions, 0);
  assert.throws(() => act(s, [invoke]), /action/);
  const active = act(s, [next, invoke]).state;
  assert.equal(active.runic?.active.length, 1);
  assert.equal(active.turn?.actions, 2);
  assert.equal(act(active, [next]).state.runic?.active.length, 0);
  assert.equal(
    act(active, [{ kind: "mode", mode: "Exploration" }]).state.runic?.active
      .length,
    0,
  );
});
test("Diacritics require a compatible base, count together for invocation, and respect ten-minute cooldowns", () => {
  const s = act(make(5), [
    { ...learn, ids: [1, 2, 18, 22, 24, 17] },
    encounter,
    trace,
  ]).state;
  const mark = (id: number): Op => ({
    ...trace,
    entry: { id, bearer: "A", base: 0 },
  });
  assert.throws(
    () => act(s, [{ ...trace, entry: { id: 18, bearer: "A" } }]),
    /base/,
  );
  assert.throws(() => act(s, [mark(24), mark(22)]), /diacritic/);
  assert.match(invocation(1, 5, 24), /3d8.*4/);
  const applied = act(s, [mark(22), invoke]).state;
  assert.equal(applied.runic?.active.length, 1);
  assert.throws(() => act(applied, [next, mark(22)]), /10 minutes/);
  const ready = act(applied, [
    { kind: "mode", mode: "Exploration" },
    { kind: "advance", seconds: 600 },
    encounter,
    trace,
    mark(22),
  ]).state;
  assert.equal(ready.runic?.active[0].mark?.id, 22);
});
