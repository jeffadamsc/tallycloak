import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import { suggestMagic } from "../packages/domain/spells.ts";
import { paths } from "../packages/content/creation.ts";
function fresh(path: string) {
  return assemble(recommend({ name: "Quill", role: "Wizard", path }), []);
}
test("each school has its own curriculum preparations and additional spellbook entries", () => {
  for (const school of paths.Wizard) {
    const s = fresh(school),
      unified = school.endsWith("Theory");
    const result = act(s, [
      { kind: "spellPlan", ranks: suggestMagic(s) },
    ]).state;
    assert.equal(result.spellbook?.length, unified ? 16 : 18, school);
    assert.equal(
      result.spells.filter((x) => x.rank === 0).length,
      unified ? 5 : 6,
      school,
    );
    assert.equal(
      result.spells.filter(
        (x) => x.cost === "Curriculum · Rank 1" && x.prepared,
      ).length,
      unified ? 0 : 1,
      school,
    );
    assert.equal(suggestMagic(result).length, 0);
  }
});
test("curriculum access and preparation limits survive a spend, review and daily reset", () => {
  const s = fresh("School of Battle Magic");
  const bad = {
    kind: "spell",
    spell: {
      source: "Curriculum",
      cost: "Curriculum · Rank 1",
      prepared: true,
      label: "Fear",
      rank: 1,
    },
  } as const;
  assert.throws(() => act(s, [bad]), /curriculum/i);
  const planned = act(s, [{ kind: "spellPlan", ranks: suggestMagic(s) }]).state;
  const index = planned.spells.findIndex((x) => x.cost === bad.spell.cost);
  const cast = act(planned, [{ kind: "cast", index }]).state;
  assert.equal(cast.pools.find((x) => x.label === bad.spell.cost)?.current, 0);
  assert.equal(
    cast.pools.find((x) => x.label === "Wizard · Rank 1")?.current,
    2,
  );
  const next = act(cast, [
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  ]).state;
  assert.equal(next.pools.find((x) => x.label === bad.spell.cost)?.current, 1);
  const two = nextLevel(next, propose(next));
  const studied = act(two, [
    { kind: "spellPlan", ranks: suggestMagic(two) },
  ]).state;
  assert.equal(studied.spellbook?.length, 20);
});

test("level-by-level spellbook growth matches the available grants for every core school, study and patron", () => {
  for (const role of ["Wizard", "Magus", "Witch"])
    for (const path of paths[role]) {
      let s = assemble(recommend({ name: "Quill", role, path }), []);
      s = act(s, [{ kind: "spellPlan", ranks: suggestMagic(s) }]).state;
      const school = role === "Wizard" && !path.endsWith("Theory");
      assert.equal(
        s.spellbook?.length,
        role === "Magus" ? 13 : school ? 18 : 16,
        path + " initial",
      );
      while (s.build.level < 20) {
        const before: number = s.spellbook!.length;
        const step = propose(s),
          magic = suggestMagic(nextLevel(s, step), s);
        s = nextLevel(s, { ...step, magic });
        assert.equal(
          s.spellbook!.length - before,
          2 + Number(school && s.build.level % 2 === 1 && s.build.level < 19),
          path + " at " + s.build.level,
        );
      }
    }
});
