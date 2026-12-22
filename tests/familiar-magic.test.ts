import { test } from "node:test";
import assert from "node:assert/strict";
import { createHero } from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import {
  recommend,
  secondClass,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { spellChoices, suggestMagic } from "../packages/domain/spells.ts";
import type { State } from "../packages/domain/model.ts";

function witch(level = 1, dual?: string) {
  let s = createHero(
    recommend({
      name: "Arden",
      role: "Witch",
      dual: dual ? secondClass(dual) : undefined,
    }),
  );
  while (s.build.level < level) s = nextLevel(s, propose(s));
  return s;
}
const choose = (
  s: State,
  abilities: string,
  extra: Partial<NonNullable<State["familiar"]>> = {},
) =>
  act(s, [
    { kind: "familiar", familiar: { ...s.familiar!, abilities, ...extra } },
  ]).state;
const fill = (s: State) =>
  act(s, [{ kind: "spellPlan", ranks: suggestMagic(s) }]).state;

test("Cantrip Connection releases only the extra daily spell, and Witch spellbook entries remain", () => {
  const s = witch();
  const next = choose(s, "Cantrip Connection");
  assert.equal(spellChoices(next, 0).capacity, 6);
  const ready = fill(next);
  assert.equal(spellChoices(ready, 0).assigned.length, 6);
  const cantrip = spellChoices(ready, 0).assigned[0];
  const manual = {
    kind: "spell" as const,
    spell: { label: cantrip.label, source: "Witch", rank: 0, cost: null },
  };
  assert.throws(() => act(ready, [manual]), /No remaining capacity/);
  assert.throws(() => act(next, [manual, manual]), /distinct cantrips/);
  const off = choose(ready, "");
  assert.equal(spellChoices(off, 0).assigned.length, 5);
  assert.deepEqual(off.spellbook, ready.spellbook);
  assert.equal(spellChoices(s, 0).capacity, 5);
  assert.throws(
    () => choose(s, "Cantrip Connection", { cantripSource: "Fighter" }),
    /requires a class/,
  );
  assert.throws(() => choose(s, "Spell Battery"), /rank 4/);
});

test("Spell Battery adds a single slot, preserves spent copies, and never refunds a fully expended slot", () => {
  const s = witch(7);
  const next = fill(choose(s, "Spell Battery"));
  const label = "Witch · Rank 1";
  const pool = (s: State) => s.pools.find((x) => x.label === label)!;
  assert.deepEqual([pool(s).max, pool(next).max], [3, 4]);
  const assigned = spellChoices(next, 1).assigned;
  assert.equal(assigned.length, 4);
  const cast = assigned.map((x) => ({
    kind: "cast" as const,
    index: next.spells.indexOf(x),
  }));
  const spent = act(next, [cast[0]]).state;
  const reduced = choose(spent, "");
  assert.equal(pool(reduced).current, 2);
  assert.equal(spellChoices(reduced, 1).assigned.length, 3);
  assert.equal(spellChoices(reduced, 1).assigned[0].spent, true);
  const empty = act(next, cast).state;
  assert.equal(pool(choose(choose(empty, ""), "Spell Battery")).current, 0);
  assert.equal(
    pool(choose(spent, "Spell Battery", { notes: "Still active" })).current,
    3,
  );
  assert.throws(
    () => choose(s, "Spell Battery", { batterySlot: "Witch · Rank 2" }),
    /at least 3 ranks/,
  );
  pool(next).max = 1;
  assert.throws(() => choose(next, ""), /previous Spell Battery/);
});

test("A dual-class familiar can grant either class one cantrip and a slot without growing a spontaneous repertoire", () => {
  const s = witch(9, "Bard");
  const initial = choose(s, "Cantrip Connection, Spell Battery", {
    cantripSource: "Bard",
    batterySlot: "Bard · Rank 2",
  });
  assert.equal(spellChoices(initial, 0).capacity, spellChoices(s, 0).capacity);
  assert.equal(
    suggestMagic(initial).find((x) => x.second && x.rank === 0)!.labels.length,
    suggestMagic(s).find((x) => x.second && x.rank === 0)!.labels.length + 1,
  );
  assert.equal(
    suggestMagic(initial).find((x) => x.second && x.rank === 2)!.labels.length,
    suggestMagic(s).find((x) => x.second && x.rank === 2)!.labels.length,
  );
  const changed = choose(fill(initial), "Cantrip Connection, Spell Battery", {
    cantripSource: "Witch",
    batterySlot: "Witch · Rank 2",
  });
  assert.equal(changed.pools.find((x) => x.label === "Witch · Rank 2")!.max, 4);
  assert.equal(changed.pools.find((x) => x.label === "Bard · Rank 2")!.max, 3);
});

test("Tough adjusts normal familiar HP while preserving wounds, and Focused Rejuvenation heals on either Refocus path", () => {
  const s = witch();
  s.familiar!.hp = 2;
  const t = choose(s, "Tough, Focused Rejuvenation");
  assert.deepEqual([t.familiar!.hp, t.familiar!.max], [4, 7]);
  const pool = t.pools.find((p) => p.recovery === "Refocus")!;
  pool.current = 0;
  for (const r of [
    { kind: "refocus" as const, label: pool.label },
    {
      kind: "shortRest" as const,
      focus: pool.label,
      advance: false,
      healing: 0,
    },
  ]) {
    const next = act(t, [r]).state;
    assert.equal(next.familiar!.hp, 5);
  }
  t.pools = [];
  assert.throws(() => choose(t, "Familiar Focus"), /focus pool/);
});
