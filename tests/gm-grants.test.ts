import { test } from "node:test";
import assert from "node:assert/strict";
import { act, initiative, skillCheck } from "../packages/domain/engine.ts";
import { restHealing } from "../packages/domain/recovery.ts";
import { playSpells } from "../packages/domain/gm-grants.ts";
import {
  frame,
  operation,
  type State,
  type Op,
} from "../packages/domain/model.ts";
import { spellGuide } from "../packages/content/spell-guides.ts";
import { spellLimits } from "../packages/content/spell-limits.ts";
import {
  actionList,
  castingInfo,
  checks,
  spellFactor,
} from "../packages/domain/play.ts";
import { sheetProfile } from "../packages/domain/profile.ts";
import { nextLevel, propose } from "../packages/domain/planner.ts";
import { Store } from "../packages/storage/store.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

const lance = {
  type: "Spell",
  label: "Eldritch Lance",
  rank: 0,
  perRest: 1,
  attribute: "Cha",
} as const;
const add = { kind: "gmGrant", data: lance } as const;
const night = { kind: "longRest", prepare: false, advance: false } as const;
const run = (s: State, ...ops: Op[]) => act(s, ops).state;

test("Eldritch Lance targets one creature at 30 feet and heightens by one mental damage die per rank", () => {
  const guide = spellGuide(lance.label, 1);
  assert.equal(guide?.actions, 2);
  assert.equal(guide?.defense, "AC");
  assert.equal(guide?.type, "mental");
  assert.equal(guide?.damage, "2d6");
  assert.equal(spellFactor(guide!, "Critical success"), 2);
  assert.equal(spellGuide(lance.label, 3)?.damage, "4d6");
  assert.deepEqual(spellLimits("eldritch lance", 1, 2), {
    feet: 30,
    targets: 1,
  });
});

test("At-will casts use the chosen attribute, and a known spell keeps its minimum rank", () => {
  const before = rangerSample();
  const cast = { kind: "cast", index: before.spells.length } as const;
  const s = run(
    before,
    { ...add, data: { ...lance, perRest: undefined, attribute: "Int" } },
    cast,
    cast,
  );
  const spell = playSpells(s)[cast.index];
  assert.equal(castingInfo(s, spell)?.attr, "Int");
  assert.equal(spell.gm?.spent, undefined);
  assert.throws(
    () => run(before, { ...add, data: { ...lance, rank: 1 } }),
    /cantrip/i,
  );
  assert.throws(
    () =>
      run(before, { ...add, data: { ...lance, label: "Fireball", rank: 2 } }),
    /rank/i,
  );
  const custom = run(
    before,
    { ...add, data: { ...lance, label: "Midnight star", rank: 2 } },
    cast,
  );
  assert.throws(() => run(custom, cast), /long rest/i);
});

test("Permanent feat grants update initiative, untrained checks and rest healing, while limited gifts stay manual", () => {
  const before = rangerSample();
  const feat = (label: string, perRest?: number): Op => ({
    kind: "gmGrant",
    data: { type: "Feat", label, perRest },
  });
  const s = run(
    before,
    feat("Incredible Initiative"),
    feat("Untrained Improvisation"),
    feat("Fast Recovery"),
  );
  assert.equal(
    initiative(s, "Perception")!.total,
    initiative(before, "Perception")!.total + 2,
  );
  assert.equal(skillCheck(s, "Arcana")!.trained, 4);
  assert.equal(restHealing(s), 2 * restHealing(before)!);
  const limited = run(before, feat("Fast Recovery", 1));
  assert.equal(restHealing(limited), restHealing(before));
});

test("A granted cantrip spends only its own use, and a full night refreshes it without preparations", () => {
  const before = rangerSample();
  const cast = { kind: "cast", index: before.spells.length } as const;
  const result = act(before, [add, cast]);
  const spent = result.state;
  assert.equal(spent.gmGrants?.[0].spent, 1);
  assert.deepEqual(spent.pools, before.pools);
  assert.deepEqual(spent.progress, before.progress);
  assert.ok(result.changes.some((c) => c.after.includes("Cast · rank 3")));
  assert.throws(() => run(spent, cast), /long rest/i);
  const short = run(spent, { kind: "shortRest", advance: true, healing: 0 });
  assert.throws(() => run(short, cast), /long rest/i);
  const rested = run(short, night);
  assert.equal(rested.time, short.time);
  assert.equal(rested.gmGrants?.[0].spent, undefined);
  const usedAgain = run(rested, cast, { kind: "prepare", seconds: 3600 });
  assert.throws(() => run(usedAgain, cast), /long rest/i);
  for (const rest of [
    { ...night, prepare: true, advance: true },
    { kind: "longTermRest" },
    { kind: "rest", seconds: 28800, healing: 0 },
  ] as const)
    assert.equal(run(spent, rest, cast).gmGrants?.[0].spent, 1);
});

test("Independent grant limits survive edits, and ordinary spells of the same name stay separate", () => {
  const before = structuredClone(sample);
  before.spells.push({
    label: lance.label,
    rank: 0,
    source: "Other",
    cost: null,
  });
  const use = { kind: "useGMGrant", index: 1 } as const;
  const gift = { type: "Ability", label: "Wind step", perRest: 2 } as const;
  const s = run(before, add, { kind: "gmGrant", data: gift }, use, {
    kind: "cast",
    index: 2,
  });
  assert.equal(s.gmGrants?.[0].spent, undefined);
  const updated = run(
    s,
    {
      kind: "gmGrant",
      index: 1,
      data: { ...gift, notes: "From the storm shrine" },
    },
    use,
  );
  assert.throws(() => run(updated, use), /long rest/i);
  assert.throws(() => run(updated, { kind: "useGMGrant", index: 0 }), /cast/i);
  const t = run(updated, { kind: "removeGMGrant", index: 0 });
  assert.deepEqual(t.spells, before.spells);
  assert.throws(() => run(t, { kind: "cast", index: 3 }), /known spell/i);
  assert.equal(run(t, { kind: "removeGMGrant", index: 0 }).gmGrants, undefined);
});

test("Training, traits and feat actions supplement normal choices through leveling and can be revoked", () => {
  const before = rangerSample();
  const s = run(
    before,
    { kind: "gmGrant", data: { type: "Skill", label: "Star Lore", rank: 2 } },
    { kind: "gmGrant", data: { type: "Skill", label: "Medicine", rank: 1 } },
    { kind: "gmGrant", data: { type: "Trait", label: "Astral" } },
    { kind: "gmGrant", data: { type: "Feat", label: "Quick Jump" } },
    add,
  );
  assert.deepEqual(s.progress, before.progress);
  assert.equal(skillCheck(s, "Medicine")?.rank, 2);
  assert.equal(skillCheck(s, "Star Lore")?.trained, 9);
  assert.ok(checks(s).includes("Star Lore"));
  assert.ok(sheetProfile(s).traits?.includes("Astral"));
  assert.equal(actionList(s).find((x) => x.name === "High Jump")?.cost, 1);
  const leveled = nextLevel(s, propose(s));
  assert.deepEqual(leveled.gmGrants, s.gmGrants);
  assert.equal(skillCheck(leveled, "Star Lore")?.trained, 10);
  const t = run(leveled, { kind: "removeGMGrant", index: 0 });
  assert.equal(skillCheck(t, "Star Lore")?.rank, 0);
});

test("Grant input rejects invalid limits, forged use counts, unsafe links and malformed backups", () => {
  assert.ok(operation.safeParse(add).success);
  for (const data of [
    { label: " " },
    { perRest: 0 },
    { perRest: 1.5 },
    { rank: 11 },
    { spent: 1 },
    { url: "javascript:alert(1)" },
  ])
    assert.ok(
      !operation.safeParse({ ...add, data: { ...lance, ...data } }).success,
    );
  assert.ok(
    !frame.safeParse({ ...sample, gmGrants: [{ ...lance, spent: 2 }] }).success,
  );
  assert.throws(
    () =>
      run(sample, add, { ...add, data: { ...lance, label: "eldritch lance" } }),
    /already/i,
  );
  assert.throws(() => run(sample, { ...add, index: 12 }), /grant/i);
  assert.throws(
    () => run(sample, { kind: "removeGMGrant", index: 0 }),
    /grant/i,
  );
});

test("Grant use is previewed, undoable, private and preserved by backup restore", () => {
  const db = new Store(":memory:");
  try {
    const player = db.forOwner("a");
    const v = player.create(sample, "");
    const plan = player.preview(
      v.id,
      1,
      [add, { kind: "cast", index: 2 }],
      "ui",
    );
    assert.equal(player.view(v.id).state.gmGrants, undefined);
    assert.throws(() => db.forOwner("b").execute(plan.id));
    player.execute(plan.id);
    assert.equal(
      player.reverse(v.id, 2, "undo", "undo").state.gmGrants,
      undefined,
    );
    player.reverse(v.id, 3, "redo", "redo");
    const restored = player.restore(player.backup(v.id));
    assert.throws(
      () => run(restored.state, { kind: "cast", index: 2 }),
      /long rest/i,
    );
  } finally {
    db.close();
  }
});
