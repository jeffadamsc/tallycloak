import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend } from "../packages/domain/planner.ts";
import { createHero } from "../packages/domain/builder.ts";
import { act, penalties } from "../packages/domain/engine.ts";
import { strikes } from "../packages/domain/strikes.ts";
import type { Op } from "../packages/domain/model.ts";
const begin = () =>
  act(
    createHero(
      recommend({ name: "Test", role: "Swashbuckler", path: "Fencer" }),
    ),
    [{ kind: "mode", mode: "Encounter" }],
  ).state;
const next: Op = { kind: "nextTurn" };
const feint: Op = {
  kind: "activity",
  label: "Feint",
  cost: 1,
  bravado: "Success",
};
const miss: Op = { ...feint, bravado: "Failure" };
const finish: Op = {
  kind: "activity",
  label: "Confident Finisher",
  cost: 1,
  attacks: 1,
};
test("Bravado distinguishes temporary and lasting panache and resets at encounter end", () => {
  const s = begin();
  assert.equal(
    act(s, [{ ...miss, bravado: "Critical failure" }]).state.panache,
    undefined,
  );
  const brief = act(s, [miss, next]).state;
  assert.equal(brief.panache, 2);
  assert.equal(act(brief, [next]).state.panache, undefined);
  const lasting = act(s, [feint, miss, next, next]).state;
  assert.equal(lasting.panache, "lasting");
  assert.equal(penalties(lasting, "Str", "Speed").total, 5);
  assert.equal(
    act(lasting, [{ kind: "mode", mode: "Exploration" }]).state.panache,
    undefined,
  );
  assert.throws(() => act(s, [{ ...feint, label: "Stride" }]), /bravado/);
});
test("Finishers require and expend panache, scale precise damage and lock out subsequent attacks on that turn", () => {
  const s = begin();
  assert.throws(() => act(s, [finish]), /panache/);
  const ready = act(s, [feint]).state;
  for (const level of [1, 5, 9, 13, 17]) {
    ready.build.level = level;
    const value = 2 + Math.floor(level / 4);
    assert.equal(
      strikes(ready)
        .find((x) => x.precise)!
        .components.find((x) => x.type === "precision")!.amount,
      String(value),
    );
    assert.equal(
      strikes(ready, false, { finisher: "Confident Finisher" })
        .find((x) => x.precise)!
        .components.find((x) => x.type === "precision")!.amount,
      value + "d6",
    );
  }
  const spent = act(ready, [finish]).state;
  assert.equal(spent.panache, undefined);
  assert.equal(spent.turn?.actions, 1);
  for (const label of ["Strike", "Trip", "Spell attack"])
    assert.throws(
      () => act(spent, [{ kind: "activity", label, cost: 1, attacks: 1 }]),
      /finisher/,
    );
  assert.equal(
    act(spent, [
      { kind: "activity", label: "Stride", cost: 1 },
      next,
      feint,
      finish,
    ]).state.turn?.actions,
    1,
  );
});
