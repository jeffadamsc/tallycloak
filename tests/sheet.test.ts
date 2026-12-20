import { test } from "node:test";
import assert from "node:assert/strict";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act, stats, skillCheck } from "../packages/domain/engine.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";

test("using a weapon cannot delete it from inventory", () => {
  assert.throws(
    () => act(rangerSample(), [{ kind: "use", index: 0 }]),
    /consum/i,
  );
});
test("the example shortbow uses Dexterity, expert weapons, striking and potency", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  const s = rangerSample();
  const shot = strikes(s)[0];
  assert.deepEqual(shot.attacks, [14, 9, 4]);
  assert.equal(shot.damage, "2d6 piercing");
  const scared = act(s, [
    { kind: "condition", label: "Frightened", value: 2, seconds: 0 },
  ]).state;
  assert.deepEqual(strikes(scared)[0].attacks, [12, 7, 2]);
});
test("attribute penalties affect only the relevant checks and do not stack with weaker status penalties", () => {
  const s = rangerSample();
  const impaired = act(s, [
    { kind: "condition", label: "Frightened", value: 1, seconds: 0 },
    { kind: "condition", label: "Clumsy", value: 2, seconds: 0 },
  ]).state;
  assert.equal(stats(impaired, "AC").total, s.build.AC! - 2);
  assert.equal(stats(impaired, "Reflex").total, s.build.Reflex! - 2);
  assert.equal(
    skillCheck(impaired, "Acrobatics")!.total,
    skillCheck(s, "Acrobatics")!.total - 2,
  );
  assert.equal(
    skillCheck(impaired, "Medicine")!.total,
    skillCheck(s, "Medicine")!.total - 1,
  );
});
test("fighter agile weapon attacks show the correct second and third attack penalties", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  const s = act(assemble(recommend({ name: "Fighter" }), []), [
    { kind: "shop", lines: [{ id: "Dagger", mode: "list", quantity: 1 }] },
    { kind: "equip", index: 0 },
  ]).state;
  assert.deepEqual(strikes(s)[0].attacks, [9, 5, 1]);
  assert.equal(strikes(s)[0].damage, "1d4 + 4 piercing");
});
test("prepared copies are limited by rank capacity and refresh individually after rest and daily preparations", () => {
  const s = assemble(recommend({ name: "Petrel", role: "Druid" }), []);
  const prepare = {
    kind: "spell",
    spell: {
      label: "Heal",
      rank: 1,
      source: "Druid",
      cost: "Druid · Rank 1",
      prepared: true,
    },
  } as const;
  const cast = { kind: "cast", index: s.spells.length } as const;
  const loaded = act(s, [prepare, prepare]).state;
  assert.throws(() => act(loaded, [prepare]), /capacity/i);
  const used = act(loaded, [cast]).state;
  assert.equal(used.spells[cast.index].spent, true);
  assert.equal(loaded.spells[cast.index].spent, undefined);
  assert.throws(() => act(used, [cast]), /expended/i);
  const done = act(used, [{ ...cast, index: cast.index + 1 }]).state;
  const fresh = act(done, [
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  ]).state;
  assert.equal(fresh.spells.filter((x) => x.spent).length, 0);
  assert.equal(
    act(fresh, [cast]).state.pools.find((p) => p.label === prepare.spell.cost)
      ?.current,
    1,
  );
  assert.equal(
    act(fresh, [{ kind: "removeSpell", index: cast.index }]).state.spells
      .length,
    s.spells.length + 1,
  );
});
test("saving throw and Perception breakdowns match the final checks including active penalties", async () => {
  const { defenses } = await import("../packages/domain/engine.ts");
  const s = act(rangerSample(), [
    { kind: "condition", label: "Clumsy", value: 2, seconds: 0 },
  ]).state;
  const rows = defenses(s);
  assert.deepEqual(
    rows.map((x) => x.total),
    [12, 11, 11, 12],
  );
  const reflex = rows.find((x) => x.name === "Reflex")!;
  assert.equal(reflex.rank, 2);
  assert.equal(reflex.ability, 4);
  assert.equal(reflex.proficiency, 9);
  assert.equal(reflex.penalty, -2);
});
