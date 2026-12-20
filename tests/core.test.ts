import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats, stack } from "../packages/domain/engine.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
test("final damage uses temporary HP first and never mutates the input", () => {
  const state = { ...sample, hp: 15, temp: 3 };
  const result = act(state, [{ kind: "damage", amount: 5 }]);
  assert.equal(result.state.hp, 13);
  assert.equal(result.state.temp, 0);
  assert.equal(state.temp, 3);
  assert.throws(() => act(state, [{ kind: "damage", amount: -1 }]));
});
test("status penalties and bonuses stack by sign, off-guard affects AC", () => {
  const mods = [2, 1, -1, -2, 1].map((value, i) => ({
    value,
    source: String(i),
    type: i === 4 ? "circumstance" : "status",
  }));
  assert.equal(stack(mods).total, 1);
  assert.equal(stack(mods).applied.length, 3);
  const { state } = act(sample, [
    { kind: "condition", label: "Frightened", value: 2, seconds: 60 },
    { kind: "condition", label: "Off-guard", value: 1, seconds: 0 },
  ]);
  assert.equal(stats(state, "AC").total, state.build.AC! - 4);
  assert.equal(
    stats(act(state, [{ kind: "advance", seconds: 3600 }]).state, "AC").total,
    state.build.AC! - 2,
  );
});
test("review partial builds, retain unknown keys and reject dangerous shapes", () => {
  const json = JSON.stringify({
    build: {
      name: "Test",
      level: 3,
      class: "Witch",
      acTotal: { acTotal: 20 },
      unknown: 1,
    },
  });
  const p = readBuild(json);
  assert.equal(p.state.build.AC, 20);
  assert.ok(p.unknown.includes("unknown"));
  assert.equal(p.state.build.maxHP, 0);
  for (const input of [
    "{}",
    "[]",
    "bad",
    '{"name":"<script>"}',
    '{"name":"X","level":-1}',
  ])
    assert.throws(() => readBuild(input));
});
