import { test } from "node:test";
import assert from "node:assert/strict";
import { casting, createHero } from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import { grants } from "../packages/domain/grants.ts";
import {
  recommend,
  secondClass,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import type { State, Spell } from "../packages/domain/model.ts";

function hero(
  role: string,
  extra: Partial<Parameters<typeof recommend>[0]> = {},
) {
  return createHero(recommend({ name: "Juniper", role, ...extra }));
}
const spell = (source: string, cost: string | null = null): Spell => ({
  source,
  label: "Test",
  cost,
  rank: cost ? 1 : 0,
});
function add(s: State, ...names: string[]) {
  for (const label of names)
    s.progress!.feats.push({ label, level: 1, kind: "Class" });
}

test("Champion devotion, ranger warden and monk qi use their own attributes and class schedules", () => {
  const champion = hero("Champion", { devotion: "Lay on Hands" });
  const ranger = rangerSample();
  const monk = hero("Monk");
  add(monk, "Qi Spells");
  assert.equal(castingInfo(champion, champion.spells[0])!.dc, 13);
  assert.equal(castingInfo(ranger, ranger.spells[0])!.dc, 20);
  for (const s of [champion, ranger, monk]) {
    const role = s.build.role;
    const key = role === "Champion" ? "Cha" : "Wis";
    for (const [level, rank] of [
      [7, 1],
      [9, 2],
      [15, 2],
      [17, 3],
      [20, 3],
    ]) {
      const value = casting(role, s.progress!, level);
      assert.equal(value.attr, key);
      assert.equal(value.rank, rank);
      assert.equal(
        value.dc,
        10 + level + rank * 2 + s.progress!.attributes[key],
      );
    }
  }
  const penalized = act(champion, [
    { kind: "condition", label: "Stupefied", value: 1, seconds: 0 },
  ]).state;
  const info = castingInfo(penalized, champion.spells[0])!;
  assert.deepEqual([info.dc, info.attack, info.counteract], [12, 2, 2]);
  assert.match(info.attackText, /Cha .*Stupefied/);
});

test("Innate spells train at 1, advance at 12, use a higher shared proficiency, and honor exceptions", () => {
  const tengu = { ancestry: "Tengu", heritage: "Mountainkeeper Tengu" };
  const f = hero("Fighter", tengu);
  const lash = f.spells.find((x) => x.label === "Vitality Lash")!;
  assert.equal(castingInfo(f, lash)!.dc, 13);
  for (const [level, rank] of [
    [11, 1],
    [12, 2],
    [19, 2],
  ]) {
    f.build.level = level;
    assert.equal(castingInfo(f, lash)!.attack, level + 2 * rank);
  }
  f.progress!.origin!.withoutLevel = true;
  assert.equal(castingInfo(f, lash)!.attack, 4);
  assert.equal(castingInfo(f, { ...lash, attribute: "Int" })!.attr, "Int");
  const wizard = hero("Wizard", tengu);
  wizard.build.level = 19;
  assert.equal(
    castingInfo(wizard, lash)!.dc,
    37 + wizard.progress!.attributes.Cha,
  );
  const ps = hero("Psychic", { ...tengu, key: "Int" });
  add(ps, "Ancestral Mind");
  assert.equal(castingInfo(ps, lash)!.attr, "Int");
  assert.equal(castingInfo(ps, spell("Blessed · Divine innate"))!.attr, "Cha");
  const r = hero("Ranger", tengu);
  r.progress!.feats = [];
  assert.equal(casting("Ranger", r.progress!, 17, lash).rank, 2);
});

test("Dual and archetype spells take the correct class attribute and best spell proficiency", () => {
  const s = hero("Wizard", { dual: secondClass("Champion") });
  s.build.level = 15;
  const c = castingInfo(s, spell("Champion · Focus", "Focus Points"))!;
  assert.equal(c.attr, "Cha");
  assert.equal(c.attack, 15 + 6 + s.progress!.attributes.Cha);
  const fighter = hero("Fighter");
  add(
    fighter,
    "Expert Wizard Spellcasting",
    "Blessed One Dedication",
    "Heal Animal",
  );
  grants(fighter);
  fighter.build.level = 12;
  for (const x of fighter.spells.filter((x) => x.cost === "Focus Points")) {
    assert.equal(castingInfo(fighter, x)!.attr, "Cha");
    assert.equal(
      castingInfo(fighter, x)!.attack,
      16 + fighter.progress!.attributes.Cha,
    );
  }
  add(fighter, "Master Wizard Spellcasting");
  assert.equal(
    castingInfo(fighter, spell("Archetype", "Wizard · Rank 1"))!.attack,
    18 + fighter.progress!.attributes.Int,
  );
  assert.equal(castingInfo(fighter, spell("Monk · Occult Focus"))!.attr, "Wis");
  assert.equal(
    castingInfo(fighter, spell("Animist", "Apparition · Rank 1"))!.attr,
    "Wis",
  );
  assert.equal(castingInfo(fighter, spell("Curriculum"))!.attr, "Int");
  assert.equal(castingInfo(fighter, spell("Psychic Dedication"))!.attr, "Cha");
  assert.equal(castingInfo(s, spell("Psychic Dedication"))!.attr, "Int");
  const d = hero("Fighter", { dual: secondClass("Psychic") });
  assert.equal(
    castingInfo(d, spell("Psychic · Psi"))!.attr,
    d.progress!.origin!.dual!.key,
  );
});

test("Apparition table leaves the two highest ranks single and preserves previous expenditure", () => {
  let s = hero("Animist");
  for (let level = 1; level <= 20; level++) {
    if (level > 1) s = nextLevel(s, propose(s));
    const pools = s.pools.filter((x) =>
      x.label.startsWith("Apparition · Rank "),
    );
    assert.equal(pools.length, Math.ceil(level / 2));
    for (const [i, pool] of pools.entries()) {
      assert.equal(pool.max, level >= 10 && i < pools.length - 2 ? 2 : 1);
    }
    if (level === 9) pools[0].current = 0;
    if (level === 10) {
      assert.equal(pools[0].current, 1);
      const legacy = structuredClone(s);
      const old = legacy.pools.find((p) => p.label === "Apparition · Rank 4")!;
      old.max = 2;
      old.current = 1;
      grants(legacy, structuredClone(legacy));
      assert.deepEqual([old.max, old.current], [1, 0]);
    }
  }
});
