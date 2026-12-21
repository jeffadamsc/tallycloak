import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats } from "../packages/domain/engine.ts";
import { type Op } from "../packages/domain/model.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { Store, validateBackup } from "../packages/storage/store.ts";

const start: Op = { kind: "mode", mode: "Encounter" };
const action: Op = { kind: "activity", label: "Strike", cost: 1, attacks: 1 };
const reaction: Op = { kind: "activity", label: "Aid", cost: -1 };
const next: Op = { kind: "nextTurn" };
const condition = (label: string, value = 1, seconds = 0): Op => ({
  kind: "condition",
  label,
  value,
  seconds,
});
test("Turn budgets reject overspending, persist with the whole event and undo together", () => {
  const store = new Store(":memory:");
  const { id, state: initial } = store.create(
    act(rangerSample(), [start]).state,
    "",
  );
  const ops: Op[] = [
    action,
    reaction,
    { kind: "cast", index: 0 },
    { kind: "activity", label: "Gravity Weapon", cost: 1 },
  ];
  const preview = store.preview(id, 1, ops, "ui");
  assert.deepEqual(store.view(id).state, initial);
  const v = store.execute(preview.id);
  assert.deepEqual(v.state.turn, {
    number: 1,
    actions: 1,
    reaction: false,
    attacks: 1,
    begun: true,
  });
  assert.throws(() => act(v.state, [reaction]), /Reaction spent/);
  assert.throws(() => act(v.state, [action, action]), /Not enough actions/);
  assert.deepEqual(
    validateBackup(store.backup(id)).events.at(-1)?.state,
    v.state,
  );
  assert.deepEqual(store.reverse(id, 2, "undo", "undo").state, initial);
  const later = act(v.state, [next]).state;
  assert.deepEqual(later.turn, {
    number: 2,
    actions: 3,
    reaction: true,
    attacks: 0,
  });
  assert.equal(later.time - initial.time, 6);
  assert.equal(
    act(later, [{ kind: "mode", mode: "Exploration" }]).state.turn,
    undefined,
  );
  assert.throws(() => act(rangerSample(), [next]), /encounter/);
  store.close();
});
test("Slowed and stunned overlap, quickened adds one action, fear decays and effects expire", () => {
  const s = act(rangerSample(), [
    condition("Slowed", 2),
    condition("Stunned", 1),
    condition("Quickened"),
    condition("Frightened", 2),
    start,
  ]).state;
  assert.equal(s.turn?.actions, 2);
  assert.ok(!s.effects.some((x) => x.label === "Stunned"));
  const t = act(s, [condition("Clumsy", 3, 6), next]).state;
  assert.equal(stats(t, "Reflex").total, t.build.Reflex! - 1);
  assert.equal(act(t, [next]).state.effects.length, 2);
  const exhausted = act(rangerSample(), [condition("Stunned", 4), start]).state;
  assert.equal(exhausted.turn?.actions, 0);
  assert.equal(act(exhausted, [next]).state.turn?.actions, 2);
});
test("A one-round Slow received during play affects a refresh before expiring", () => {
  const s = act(rangerSample(), [start, condition("Slowed", 1, 6), next]).state;
  assert.equal(s.turn?.actions, 2);
  assert.equal(s.effects.length, 0);
  assert.equal(act(s, [next]).state.turn?.actions, 3);
});

test("A single action, an activity, triggered and ordinary free actions and one reaction can share a turn", () => {
  const s = act(rangerSample(), [
    start,
    action,
    { kind: "activity", label: "Release", cost: 0 },
    {
      kind: "activity",
      label: "Triggered effect",
      cost: 0,
      timing: "Triggered free",
      trigger: "An ally moves",
    },
    { kind: "activity", label: "High Jump", cost: 2 },
    reaction,
  ]).state;
  assert.equal(s.turn?.actions, 0);
  assert.equal(s.turn?.attacks, 1);
  assert.equal(s.turn?.reaction, false);
  assert.throws(
    () =>
      act(s, [
        { kind: "activity", label: "Craft", cost: 0, timing: "Downtime" },
      ]),
    /encounter/,
  );
  assert.throws(
    () =>
      act(s, [
        { kind: "activity", label: "Scout", cost: 0, timing: "Exploration" },
      ]),
    /encounter/,
  );
});
test("Delay pauses reactions and returns to the original budget, Ready preserves MAP and ends the turn", () => {
  const delay: Op = {
    kind: "activity",
    label: "Delay",
    cost: 0,
    timing: "Triggered free",
  };
  const resume: Op = { ...delay, label: "Return from Delay" };
  const ready: Op = {
    kind: "activity",
    label: "Ready",
    cost: 2,
    readyAction: "Strike",
    trigger: "A guard approaches",
  };
  const s = act(rangerSample(), [start, delay]).state;
  assert.throws(() => act(s, [reaction]), /Delay/);
  assert.throws(() => act(s, [action]), /Delay/);
  const t = act(s, [resume, action]).state;
  assert.throws(() => act(t, [delay]), /turn start/);
  const u = act(t, [ready]).state;
  assert.equal(u.turn?.ready?.attacks, 1);
  assert.equal(u.turn?.actions, 0);
  assert.equal(act(u, [next]).state.turn?.ready, undefined);
  assert.equal(act(u, [reaction]).state.turn?.ready, undefined);
  assert.equal(act(rangerSample(), [start, ready]).state.turn?.actions, 0);
});
test("Haste cannot fund an activity or extra reaction, a second flourish is blocked, stunned allows saves", () => {
  const s = act(rangerSample(), [condition("Haste", 1, 60), start]).state;
  const shot: Op = {
    kind: "activity",
    cost: 1,
    label: "Hunted Shot",
    attacks: 2,
  };
  const t = act(s, [shot]).state;
  assert.throws(() => act(t, [shot]), /Flourish/);
  assert.throws(
    () => act(t, [{ kind: "activity", cost: 3, label: "Toxic Cloud" }]),
    /Strike or Stride/,
  );
  const u = act(t, [
    action,
    { kind: "activity", cost: 2, label: "High Jump" },
    condition("Stunned"),
  ]).state;
  assert.equal(u.turn?.actions, 0);
  assert.throws(() => act(u, [reaction]), /cannot act/);
  assert.doesNotThrow(() =>
    act(u, [
      { kind: "activity", label: "Incoming", cost: 0, timing: "Automatic" },
    ]),
  );
  assert.equal(act(u, [next]).state.turn?.actions, 3);
});

test("Refocus is a ten-minute activity outside combat", () => {
  const hero = act(rangerSample(), [{ kind: "cast", index: 0 }]).state;
  const recover: Op = { kind: "refocus", label: "Focus Points" };
  assert.throws(() => act(hero, [start, recover]), /End the encounter/);
  assert.equal(act(hero, [recover]).state.time, hero.time + 600);
});
