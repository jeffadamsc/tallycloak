import { variantList, applyPotency } from "../packages/domain/variants.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { ancestries, backgroundInfo } from "../packages/content/creation.ts";
import { skillCheck } from "../packages/domain/engine.ts";
import { casting, levelStats } from "../packages/domain/builder.ts";
import { strikes } from "../packages/domain/strikes.ts";
function start(ancestry = "Human") {
  return assemble(
    recommend({
      name: "Variant",
      ancestry,
      role: "Fighter",
      gradual: true,
      paragon: true,
      withoutLevel: true,
      automaticBonus: true,
    }),
    [],
  );
}
test("gradual boosts stay distinct in each set, with partial boost credit", () => {
  let s = start();
  const a = propose(s);
  assert.deepEqual(a.boosts, ["Str"]);
  s = nextLevel(s, a);
  assert.deepEqual(s.progress!.partial, ["Str"]);
  assert.throws(
    () => nextLevel(s, { ...propose(s), boosts: ["Str"] }),
    /already/,
  );
  for (let i = 3; i <= 20; i++) {
    const d = propose(s);
    assert.equal(d.boosts.length, Number(i % 5 !== 1));
    s = nextLevel(s, d);
  }
  assert.equal(s.progress!.attributes.Str, 7);
});
test("ancestry paragon defaults fill both initial slots and every odd level", () => {
  const failures: string[] = [];
  for (const ancestry of Object.keys(ancestries)) {
    let s = start(ancestry);
    try {
      while (s.build.level < 20) s = nextLevel(s, propose(s));
      assert.equal(
        s.progress!.feats.filter((f) => /ancestry/i.test(f.kind)).length,
        11,
      );
    } catch (err) {
      failures.push(
        ancestry + " " + (s.build.level + 1) + " " + String(err).slice(0, 75),
      );
    }
  }
  assert.deepEqual(failures, []);
});
test("proficiency without level and automatic bonuses apply to the same checks as the sheet", () => {
  let s = start();
  const p = s.progress!;
  const old = { ...p, origin: { ...p.origin!, withoutLevel: false } };
  assert.equal(
    casting("Fighter", p, 1).classDC,
    casting("Fighter", old, 1).classDC - 1,
  );
  assert.equal(skillCheck(s, "Performance")?.total, p.attributes.Cha - 2);
  while (s.build.level < 20) s = nextLevel(s, propose(s));
  const q = s.progress!,
    standard = { ...q, origin: { ...q.origin!, automaticBonus: false } };
  const base = levelStats(s, standard, 20);
  for (const key of [
    "Fortitude",
    "Reflex",
    "Perception",
    "Will",
    "AC",
  ] as const)
    assert.equal(s.build[key], base[key] + 3, key);
  assert.deepEqual(Object.values(q.potency!).sort(), [1, 1, 2, 2, 3, 3]);
  assert.match(strikes(s).at(-1)!.damage, /^4d/);
});

test("Variant summaries expose all selected build rules and validate apex timing and restricted Lore", () => {
  const s = start();
  const origin = s.progress!.origin!;
  assert.deepEqual(variantList(), []);
  assert.deepEqual(variantList(origin), [
    "Gradual Attribute Boosts",
    "Ancestry Paragon",
    "Proficiency without Level",
    "Automatic Bonus Progression",
  ]);
  assert.match(
    variantList({
      ...origin,
      dual: {
        role: "Wizard",
        key: "Int",
        path: "School of Battle Magic",
        skills: ["Arcana"],
        boost: true,
      },
    }).join(", "),
    /Dual Class · Wizard School of Battle Magic/,
  );
  assert.throws(
    () =>
      applyPotency(s.progress!, 2, { ...propose(s), apex: "Str" }, () => {}),
    /level 17/,
  );
  assert.throws(
    () => backgroundInfo({ background: "Guard", lore: "Underground" }),
    /eligible background Lore/,
  );
});

test("Missing journal selections cannot spend a gradual boost, and potency choices are mandatory", async () => {
  const { boosted } = await import("../packages/domain/variants.ts");
  const { otherProgress } = await import("../packages/domain/dual.ts");
  const { secondClass } = await import("../packages/domain/planner.ts");
  const before = start();
  const s = nextLevel(before, propose(before));
  const p = s.progress!;
  const next = propose(s);
  assert.throws(
    () => applyPotency(p, 3, { ...next, potency: [] }, () => {}),
    /number of skill potency/,
  );
  const row = p.journal.find((j) => j.level === 2)!;
  delete row.selection;
  assert.deepEqual(boosted(p, 3), []);
  p.origin!.dual = secondClass("Monk");
  assert.equal(
    otherProgress(p).journal.find((j) => j.level === 2)?.selection,
    undefined,
  );
});
