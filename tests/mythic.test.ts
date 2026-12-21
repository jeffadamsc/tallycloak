import test from "node:test";
import assert from "node:assert/strict";
import {
  recommend,
  assemble,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act, rewriteModifier } from "../packages/domain/engine.ts";
import { destinies } from "../packages/content/mythic.ts";
const start = () => assemble(recommend({ name: "Sky", mythic: true }), []);
test("mythic characters gain a Calling, bonus feats and exactly one level 12 destiny", () => {
  let s = start();
  const seen = new Set<string>();
  assert.equal(
    s.progress?.origin?.features?.["Mythic Calling"],
    "Guardian’s Calling",
  );
  assert.ok(!s.pools.some((x) => x.label === "Hero Points"));
  while (s.build.level < 20) {
    const d = propose(s);
    const level = s.build.level + 1;
    const feat = d.features?.[level === 12 ? "Mythic destiny" : "Mythic feat"];
    assert.equal(!!feat, level % 2 === 0);
    if (feat) {
      assert.ok(!seen.has(feat));
      seen.add(feat);
      assert.equal(destinies.includes(feat), level === 12);
      assert.throws(
        () => nextLevel(s, { ...d, features: undefined }),
        /Mythic/,
      );
    }
    s = nextLevel(s, d);
  }
  assert.equal(seen.size, 10);
});
test("Rewrite Fate replaces proficiency on a skill or save, spends once and rejects invalid targets", () => {
  const s = start();
  const mod = rewriteModifier(s, "Fortitude")!;
  assert.equal(mod, s.progress!.attributes.Con + 11);
  assert.equal(rewriteModifier(s, "Perception"), null);
  assert.equal(rewriteModifier(s, "Arcana"), s.progress!.attributes.Int + 11);
  const op = {
    kind: "check",
    mythic: true,
    label: "Fortitude",
    face: 10,
    dc: 24,
    modifier: mod,
  } as const;
  assert.throws(() => act(s, [{ ...op, modifier: 1 }]));
  assert.throws(() => act(s, [{ ...op, label: "AC" }]));
  const spent = act(s, [op, op, op]).state;
  assert.equal(
    spent.pools.find((x) => x.label === "Mythic Points")?.current,
    0,
  );
  assert.throws(() => act(spent, [op]));
});

import { actionList } from "../packages/domain/play.ts";
test("Mythic feats chosen during advancement appear in play and consume exactly one point", () => {
  const base = start(),
    d = propose(base);
  d.features!["Mythic feat"] = "We’ve Met Before";
  const s = nextLevel(base, d);
  const row = actionList(s).find((a) => a.name === "We’ve Met Before");
  assert.equal(row?.cost, 1);
  const use = { kind: "activity", label: row!.name, cost: 1 } as const;
  const after = act(s, [use]).state;
  assert.equal(
    after.pools.find((p) => p.label === "Mythic Points")?.current,
    2,
  );
  assert.throws(() => act(after, [use, use, use]), /Mythic Point/);
  assert.equal(
    after.pools.find((p) => p.label === "Mythic Points")?.current,
    2,
  );
});
