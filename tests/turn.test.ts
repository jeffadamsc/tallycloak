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
const rounds: Op = { kind: "mode", mode: "Encounter", manualActions: true };
const condition = (label: string, value = 1, seconds = 0): Op => ({
  kind: "condition",
  label,
  value,
  seconds,
});
test("Tracking rounds leaves the action budget to the player and retains condition restrictions", () => {
  const initial = rangerSample();
  const { state: first, changes } = act(initial, [rounds]);
  assert.equal(first.turn?.number, 1);
  assert.equal(first.time, initial.time);
  assert.ok(changes.some((x) => x.field === "Round" && x.after === "1"));
  const { state: spent, changes: costs } = act(first, [
    action,
    action,
    action,
    action,
    reaction,
    reaction,
  ]);
  assert.equal(spent.turn?.attacks, 4);
  assert.ok(!costs.some((x) => ["Actions", "Reaction"].includes(x.field)));
  assert.throws(
    () => act(spent, [condition("Paralyzed"), action]),
    /Paralyzed/,
  );
  assert.throws(
    () => act(spent, [condition("Confused"), reaction]),
    /reactions/,
  );
  const later = act(spent, [next, reaction, reaction]).state;
  assert.equal(later.turn?.attacks, 0);
  assert.equal(later.turn?.manualActions, true);
  const end = act(later, [{ kind: "mode", mode: "Exploration" }]).state;
  assert.equal(end.turn, undefined);
  assert.equal(end.time, initial.time + 6);
  assert.throws(() => act(end, [start, reaction, reaction]), /Reaction spent/);
  assert.throws(() => act(first, [rounds]), /encounter/i);
  assert.throws(
    () => act(initial, [{ ...rounds, mode: "Downtime" }]),
    /encounter/i,
  );
});

test("A reviewed round ticks separate effects once and undo restores the clock and conditions", () => {
  const store = new Store(":memory:");
  try {
    const initial = rangerSample();
    initial.effects = [
      { label: "Clumsy", origin: "A", value: 2, until: initial.time + 6 },
      { label: "Clumsy", origin: "B", value: 1, until: initial.time + 12 },
      { label: "Frightened", value: 2, until: null },
      { label: "Prone", value: 1, until: null },
    ];
    const { id, state } = store.create(act(initial, [rounds]).state, "");
    const preview = store.preview(id, 1, [next], "ui");
    assert.ok(
      preview.changes.some(
        (c) => c.field === "Clumsy · A" && c.after.startsWith("Expired"),
      ),
    );
    assert.deepEqual(store.view(id).state, state);
    const saved = store.execute(preview.id).state;
    assert.equal(saved.turn?.number, 2);
    assert.equal(saved.time, initial.time + 6);
    assert.deepEqual(
      saved.effects.map((e) => [e.label, e.origin, e.value]),
      [
        ["Clumsy", "B", 1],
        ["Frightened", undefined, 1],
        ["Prone", undefined, 1],
      ],
    );
    assert.equal(
      validateBackup(store.backup(id)).events.at(-1)?.state.turn?.manualActions,
      true,
    );
    assert.deepEqual(store.reverse(id, 2, "undo", "undo").state, state);
    assert.deepEqual(store.reverse(id, 3, "redo", "redo").state, saved);
  } finally {
    store.close();
  }
});

test("Manual actions defer Stunned to the next refresh and show the allowance after Slowed", () => {
  const hit = act(rangerSample(), [
    rounds,
    action,
    condition("Stunned", 4),
    condition("Slowed", 2, 12),
  ]).state;
  assert.equal(hit.effects.find((e) => e.label === "Stunned")?.value, 4);
  const lost = act(hit, [next]);
  assert.equal(lost.state.turn?.actions, 0);
  assert.equal(lost.state.effects.find((e) => e.label === "Stunned")?.value, 1);
  const slowed = act(lost.state, [next]);
  assert.equal(slowed.state.turn?.actions, 1);
  assert.equal(slowed.state.effects.length, 0);
  assert.equal(act(slowed.state, [next]).state.turn?.actions, 3);
});

test("Time Shield advances combat rounds separately from the character's turns", () => {
  const initial = act(rangerSample(), [
    rounds,
    condition("Frightened", 2),
    condition("Time Shield Potion", 1, 12),
  ]).state;
  const paused = act(initial, [next]);
  assert.equal(paused.state.turn?.number, 1);
  assert.ok(paused.changes.some((x) => x.field === "Round" && x.after === "2"));
  const thawed = act(paused.state, [next]);
  assert.equal(thawed.state.turn?.number, 2);
  assert.equal(
    thawed.state.effects.find((e) => e.label === "Frightened")?.value,
    2,
  );
  assert.ok(thawed.changes.some((x) => x.field === "Round" && x.after === "3"));
  const normal = act(thawed.state, [next]);
  assert.match(normal.summary, /Round 4/);
  assert.equal(normal.state.time, initial.time + 18);
  assert.equal(
    normal.state.effects.find((e) => e.label === "Frightened")?.value,
    1,
  );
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
test("Hunted Shot keeps both attacks and ammo changes, combining only the two hits’ damage", () => {
  const s = rangerSample();
  const shot: Op = {
    kind: "activity",
    label: "Hunted Shot",
    attacks: 2,
    cost: 1,
  };
  const attack = (face: number, modifier: number): Op => ({
    kind: "check",
    label: "Shortbow Strike",
    face,
    modifier,
    dc: 14,
    rollType: "attack",
    ammo: { strike: 0, index: 2 },
  });
  const first: Op = {
    kind: "dice",
    label: "Shortbow damage",
    formula: "1d6",
    faces: [4],
    shot: 1,
  };
  const second: Op = { ...first, faces: [2], shot: 2 };
  const result = act(s, [shot, attack(16, 7), first, attack(15, 4), second]);
  assert.deepEqual(result.warnings, [
    "Check any additional item effects before confirming.",
  ]);
  assert.equal(
    result.changes.filter((x) => x.field === "Shortbow Strike").length,
    2,
  );
  assert.equal(
    result.changes.filter((x) => x.field === "Shortbow damage").length,
    2,
  );
  assert.deepEqual(
    result.changes.filter((x) => x.field === "Arrows").map((x) => x.after),
    ["39", "38"],
  );
  assert.equal(result.state.items[2].quantity, 38);
  assert.match(result.summary, /Combined damage 6/);
  assert.match(result.rollSummary!, /Combined damage 4 \+ 2 = 6/);
  const critical: Op[] = [
    shot,
    attack(20, 7),
    { ...first, multiplier: 2 },
    { ...first, label: "Shortbow · Deadly", formula: "1d10", faces: [7] },
  ];
  assert.match(
    act(s, [...critical, attack(15, 4), second]).rollSummary!,
    /Combined damage 15 \+ 2 = 17/,
  );
  for (const face of [1, 15])
    assert.doesNotMatch(
      act(s, [...critical, attack(face, 4)]).summary,
      /Combined damage/,
    );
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

test("Quick Shield Block and Tactical Reflexes only cover their own triggers and refresh per turn", async () => {
  const { unavailable, extraReactions } =
    await import("../packages/domain/turn.ts");
  const s = rangerSample();
  s.progress!.feats.push(
    ...["Quick Shield Block (Bastion)", "Tactical Reflexes"].map((label) => ({
      label,
      kind: "Class feat",
      level: 10,
    })),
  );
  const current = act(s, [start]).state;
  const block = { ...reaction, label: "Shield Block" };
  const strike = { ...reaction, label: "Reactive Strike" };
  assert.deepEqual(extraReactions(current), [
    "Shield Block",
    "Reactive Strike",
  ]);
  const t = act(current, [block]).state;
  assert.equal(t.turn!.reaction, true);
  assert.deepEqual(extraReactions(t), ["Reactive Strike"]);
  const u = act(t, [reaction]).state;
  assert.equal(unavailable(u, -1, "Reactive Strike"), "");
  assert.equal(unavailable(u, -1, "Shield Block"), "Reaction spent");
  assert.throws(() => act(u, [block]), /Reaction spent/);
  const v = act(u, [strike]).state;
  assert.throws(() => act(v, [strike]), /Reaction spent/);
  assert.deepEqual(
    extraReactions(act(v, [next]).state),
    extraReactions(current),
  );
  assert.deepEqual(
    extraReactions(act(v, [{ kind: "mode", mode: "Exploration" }]).state),
    [],
  );
});
test("A restricted extra reaction keeps Ready intact, and Reactive Shield uses a real held shield", async () => {
  const { selfEffect, actionList } = await import("../packages/domain/play.ts");
  const s = rangerSample();
  s.progress!.feats.push(
    ...["Reactive Shield", "Quick Shield Block"].map((label) => ({
      label,
      kind: "Class feat",
      level: 1,
    })),
  );
  assert.equal(
    actionList(s).find((a) => a.name === "Reactive Shield")?.cost,
    -1,
  );
  const ready: Op = {
    kind: "activity",
    cost: 2,
    label: "Ready",
    readyAction: "Step",
    trigger: "foe moves",
  };
  const t = act(s, [
    start,
    ready,
    { ...reaction, label: "Shield Block" },
  ]).state;
  assert.equal(t.turn?.ready?.action, "Step");
  assert.equal(selfEffect(t, "Reactive Shield"), undefined);
  t.items.push({
    label: "Buckler",
    quantity: 1,
    equipped: true,
    category: "Shields",
  });
  assert.equal(selfEffect(t, "Reactive Shield")?.adjustment?.amount, 1);
});

test("Durations and invalid timing costs are separate from the combat budget", async () => {
  const { actionCost, extraReactions } =
    await import("../packages/domain/turn.ts");
  assert.equal(actionCost(0, "Exploration"), "Exploration");
  assert.equal(actionCost(0, "Exploration", 10), "Exploration · 10 min");
  assert.equal(actionCost(0, "Downtime", 120), "Downtime · 2 h");
  const s = act(rangerSample(), [start]).state;
  assert.deepEqual(extraReactions({ ...s, progress: undefined }), []);
  assert.throws(
    () => act(s, [{ ...action, timing: "Triggered free" }]),
    /timing/,
  );
  assert.throws(
    () => act(s, [{ kind: "activity", label: "Ready", cost: 2 }]),
    /trigger/,
  );
  const ready = act(s, [
    {
      kind: "activity",
      label: "Ready",
      cost: 2,
      readyAction: "Stride",
      trigger: "Bell",
    },
  ]).state;
  assert.throws(() => act(ready, [action]), /ended/);
  assert.throws(
    () =>
      act(s, [
        {
          kind: "activity",
          label: "Return from Delay",
          cost: 0,
          timing: "Triggered free",
        },
      ]),
    /No delayed turn/,
  );
});
test("Confusion, Spellstrike expenditure and a critical Escape failure restrict only the relevant choices", () => {
  const s = act(rangerSample(), [start]).state;
  const escape = { ...action, label: "Escape" };
  const t = act(s, [{ ...escape, failedEscape: true }]).state;
  assert.throws(() => act(t, [escape]), /Escape again next turn/);
  assert.equal(act(t, [next, escape]).state.turn?.actions, 2);
  assert.throws(
    () => act(s, [condition("Confused"), reaction]),
    /no reactions/,
  );
  assert.throws(
    () => act(s, [{ ...action, label: "Recharge Spellstrike" }]),
    /Already charged/,
  );
  assert.throws(
    () =>
      act(s, [
        condition("Spellstrike expended"),
        { ...action, label: "Spellstrike", cost: 2 },
      ]),
    /Recharge Spellstrike/,
  );
  const legacy = rangerSample();
  legacy.build.edition = "Legacy";
  assert.equal(
    act(legacy, [condition("Slowed", 2), start]).state.turn?.actions,
    3,
  );
});

test("numbered Stunned pays from remaining actions on your turn, then carries only the balance", () => {
  const stride: Op = { kind: "activity", label: "Stride", cost: 1 };
  const hit = condition("Stunned") as Extract<Op, { kind: "condition" }>;
  const base = act(rangerSample(), [start, stride]).state;
  const paid = act(base, [hit]).state;
  assert.equal(paid.turn?.actions, 1);
  assert.ok(!paid.effects.some((e) => e.label === "Stunned"));
  assert.equal(act(paid, [stride, next]).state.turn?.actions, 3);
  const carry = act(base, [condition("Stunned", 4)]).state;
  assert.equal(carry.turn?.actions, 0);
  assert.equal(carry.effects.find((e) => e.label === "Stunned")?.value, 2);
  assert.equal(act(carry, [next]).state.turn?.actions, 1);
  const other = act(base, [{ ...hit, offTurn: true }]).state;
  assert.equal(other.turn?.actions, 2);
  assert.equal(act(other, [next]).state.turn?.actions, 2);
  const timed = act(base, [condition("Stunned", 1, 60)]).state;
  assert.throws(() => act(timed, [stride]), /cannot act/);
  const quick = act(rangerSample(), [
    condition("Haste", 1, 60),
    start,
    hit,
  ]).state;
  assert.equal(quick.turn?.actions, 3);
  assert.equal(quick.turn?.haste, undefined);
});
