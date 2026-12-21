import test from "node:test";
import assert from "node:assert/strict";
import {
  recommend,
  assemble,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import type { Op } from "../packages/domain/model.ts";
const origin = recommend({ name: "Rell" });
const start = assemble(origin, []);
const step = propose(start);
const s = nextLevel(start, step);
const retrain: Extract<Op, { kind: "rebuild" }> = {
  kind: "rebuild",
  origin,
  levels: [{ ...step, choices: { ...step.choices, Class: "Double Slice" } }],
  reviewed: true,
  retrain: { days: 7, cost: 50 },
};
test("downtime retraining replaces one feat and records elapsed time and the instructor fee", () => {
  const { state } = act(s, [retrain]);
  assert.equal(state.time, s.time + 7 * 86400);
  assert.equal(state.copper, s.copper - 50);
  assert.ok(state.progress!.feats.some((x) => x.label === "Double Slice"));
  assert.ok(!state.progress!.feats.some((x) => x.label === step.choices.Class));
  assert.equal(state.hp, s.hp);
  assert.throws(
    () => act(s, [{ ...retrain, origin: { ...origin, name: "Someone else" } }]),
    /retrain/i,
  );
  assert.throws(
    () => act(s, [{ ...retrain, retrain: { days: 7, cost: 90000 } }]),
    /insufficient/i,
  );
  assert.throws(() => act(s, [{ ...retrain, levels: [step] }]), /one/i);
});
test("retrain an initial skill and reject replacing prerequisite skills", () => {
  const swap = (from: string) =>
    act(s, [
      {
        ...retrain,
        levels: [step],
        origin: {
          ...origin,
          trained: origin.trained.map((k) => (k === from ? "Religion" : k)),
        },
      },
    ]);
  assert.ok(swap("Stealth").state.progress!.skills.Religion);
  assert.throws(() => swap("Medicine"), /Medicine|trained|skill/i);
});

test("Retraining cannot create extra slots or fill gaps in an incomplete journal", async () => {
  const { retraining } = await import("../packages/domain/retrain.ts");
  assert.throws(() => retraining(s, origin, []), /original guided/);
  assert.throws(
    () => retraining(s, origin, [{ ...step, choices: {} }]),
    /same slot/,
  );
  assert.throws(
    () =>
      retraining(s, { ...origin, trained: origin.trained.slice(1) }, [step]),
    /same number of skills/,
  );
});
