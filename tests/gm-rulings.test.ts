import { test } from "node:test";
import assert from "node:assert/strict";
import { combatant, newBattle } from "../packages/domain/battle.ts";
import {
  beginInitiative,
  sortInitiative,
} from "../packages/domain/initiative.ts";
import { declareAction } from "../packages/domain/combat.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { emptySession, sessionSchema } from "../packages/domain/gm-session.ts";
import { startChallenge } from "../packages/domain/gm-challenges.ts";
import * as gm from "../packages/domain/gm-rulings.ts";

function session() {
  const state = emptySession();
  const b = newBattle([
    combatant({
      id: "s",
      name: "Ash",
      level: 1,
      kind: "pc",
      actions: 3,
      hp: 15,
      maxHp: 15,
      immunities: "fear",
    }),
    combatant({
      id: "m",
      name: "Mouse",
      level: 1,
      kind: "npc",
      maxHp: 20,
      hp: 12,
      visibility: "hidden",
    }),
  ]);
  b.current = "s";
  b.order = ["s", "m"];
  b.phase = "act";
  state.battle = b;
  state.scene.name = "Port";
  return state;
}
test("A story ruling survives a save outside initiative without publishing the private reason", () => {
  const state = emptySession();
  const next = sessionSchema.parse(
    gm.makeRuling(state, { note: "A secret favor" }),
  );
  assert.deepEqual(playerDisplay(next), playerDisplay(state));
  assert.match(next.rulings![0], /secret favor/);
  assert.throws(() => gm.makeRuling(state, { note: " " }));
});
test("A one-off move and bonus action can bypass restrictions without editing the source, identities or public log", () => {
  const state = session();
  const next = sessionSchema.parse(
    gm.makeRuling(state, {
      note: "Private escape",
      target: "s",
      actions: 4,
      reaction: true,
      position: "Roof",
      condition: "Fear",
      rounds: 5,
    }),
  );
  const f = next.battle!.fighters[0];
  assert.equal(f.actions, 4);
  assert.equal(f.position, "Roof");
  assert.ok(f.reaction);
  assert.equal(f.effects[0].label, "Fear");
  assert.equal(next.battle!.countdown, 5);
  assert.equal(state.battle!.fighters[0].actions, 3);
  assert.match(next.rulings![0], /3 → 4/);
  assert.doesNotMatch(
    JSON.stringify(playerDisplay(next)),
    /Private escape|Fear|Mouse/,
  );
  for (const edit of [
    { target: "s", hp: 16 },
    { target: "unknown", actions: 1 },
    { target: "s", actions: 11 },
    { target: "s", hp: -1 },
    { rounds: -1 },
    { target: "s", hp: 2.5 },
  ])
    assert.throws(() => gm.makeRuling(state, edit));
});
test("Recovery is explicit and keeps spent resources and unrelated conditions", () => {
  const state = session();
  const f = state.battle!.fighters[0];
  Object.assign(f, {
    hp: 0,
    out: true,
    heroPoints: 0,
    effects: [
      "Dead",
      "Dying",
      "Unconscious",
      "Wounded",
      "Prone",
      "Frightened",
    ].map((label) => ({ label, value: 1, timing: "manual", public: false })),
  });
  const next = gm.makeRuling(state, { target: "s", revive: true, hp: 5 });
  const restored = next.battle!.fighters[0];
  assert.equal(restored.hp, 5);
  assert.equal(restored.out, false);
  assert.equal(restored.heroPoints, 0);
  assert.deepEqual(
    restored.effects.map((e) => e.label),
    ["Wounded", "Prone", "Frightened"],
  );
  assert.equal(restored.hpSource, "ruling");
  assert.throws(() =>
    gm.makeRuling(state, { target: "s", revive: true, hp: 0 }),
  );
});
test("Replacing a pending action requires explicit consent, keeps its cost, and skips the automatic hit", () => {
  const state = session();
  state.battle = declareAction(state.battle!, {
    action: { kind: "Damage", name: "Bolt", damage: "10", effect: "", cost: 1 },
    targets: [{ id: "m" }],
  });
  assert.throws(() => gm.makeRuling(state, { target: "m", hp: 8 }));
  const ruled = gm.makeRuling(state, {
    replace: true,
    target: "m",
    hp: 8,
    note: "Ward caught the bolt",
  });
  assert.equal(ruled.battle!.pending, undefined);
  assert.equal(ruled.battle!.fighters[0].actions, 2);
  assert.equal(ruled.battle!.fighters[1].hp, 8);
  assert.throws(() =>
    gm.makeRuling(ruled, { replace: true, note: "Already resolved" }),
  );
  state.battle.paused = true;
  assert.throws(() => gm.makeRuling(state, { target: "s", actions: 4 }));
});
test("A GM can advance at a cost without awarding false points and quiet an alarm", () => {
  const state = startChallenge(emptySession(), "Bridge", {
    type: "Infiltration",
    goal: 3,
    alarm: 2,
    edge: 0,
  });
  const alert = gm.makeRuling(state, {
    challenge: "Bridge",
    changes: { awareness: 2, points: 1 },
  });
  const next = sessionSchema.parse(
    gm.makeRuling(alert, {
      challenge: "Bridge",
      changes: { awareness: 1 },
      advance: true,
      note: "Leave the cart",
    }),
  );
  assert.deepEqual(next.challenges[0].data, {
    type: "Infiltration",
    goal: 3,
    alarm: 2,
    edge: 0,
    round: 1,
    obstacle: 2,
    points: 0,
    awareness: 1,
  });
  assert.match(next.challengeLog[0], /Leave the cart/);
  assert.throws(() =>
    gm.makeRuling(state, { challenge: "Missing", advance: true }),
  );
  assert.throws(() =>
    gm.makeRuling(state, { challenge: "Bridge", changes: { goal: 0 } }),
  );
  assert.throws(() =>
    gm.makeRuling(state, { challenge: "Bridge", changes: { unrelated: 1 } }),
  );
});

test("An initiative exception retains rolls, the active turn and delayed slots", () => {
  const state = session(),
    b = state.battle!;
  b.fighters[0].initiative = 21;
  b.fighters[0].acted = 1;
  b.fighters[1].initiative = 9;
  b.fighters.push(
    combatant({
      id: "d",
      name: "Dawn",
      kind: "pc",
      level: 1,
      delayed: true,
      delaySlot: 1,
    }),
  );
  const ruled = gm.makeRuling(state, { target: "m", before: "s" });
  const changed = sessionSchema.parse(ruled).battle!;
  assert.deepEqual(changed.order, ["m", "s"]);
  assert.equal(changed.fighters[1].initiative, 9);
  assert.equal(changed.current, "s");
  assert.equal(changed.fighters[0].acted, 1);
  assert.equal(changed.fighters[2].delaySlot, 1);
  assert.deepEqual(b.order, ["s", "m"]);
  assert.throws(() => gm.makeRuling(state, { target: "s", before: "d" }));
});

function opening() {
  const state = session();
  const [hester, finch] = state.battle!.fighters;
  hester.initiative = 10;
  finch.initiative = 26;
  const guard = combatant({
    id: "g",
    name: "Sable",
    kind: "npc",
    level: 1,
    initiative: 20,
  });
  state.battle = sortInitiative(newBattle([hester, guard, finch]));
  assert.deepEqual(state.battle.order, ["m", "g", "s"]);
  return state;
}

test("Lantern Court keeps a non-tied ruling through reload and Begin initiative", () => {
  const first = gm.makeRuling(opening(), { target: "s", before: "m" });
  const moved = gm.makeRuling(first, { target: "g", before: "m" });
  const started = beginInitiative(sessionSchema.parse(moved).battle!);
  assert.deepEqual(started.order, ["s", "g", "m"]);
  assert.equal(started.current, "s");
});

test("Lantern Court swaps places in one save while preserving every total and the intervening guard", () => {
  const state = opening();
  const swapped = gm.makeRuling(state, { target: "s", swap: "m" });
  const started = beginInitiative(sessionSchema.parse(swapped).battle!);
  assert.deepEqual(started.order, ["s", "g", "m"]);
  assert.equal(started.current, "s");
  assert.deepEqual(
    started.fighters.map((f) => f.initiative),
    [10, 20, 26],
  );
  assert.equal(swapped.rulings?.length, 1);
  assert.throws(() => gm.makeRuling(state, { target: "s", swap: "s" }));
  assert.throws(() =>
    gm.makeRuling(state, { target: "s", swap: "g", before: "m" }),
  );
});

test("Ignoring immunity still applies immediate consequences of a condition", () => {
  const state = session();
  const f = state.battle!.fighters[0];
  f.immunities = "stunned";
  f.reaction = true;
  const stunned = gm.makeRuling(state, { target: "s", condition: "stunned" });
  assert.equal(stunned.battle!.fighters[0].actions, 2);
  const dead = gm.makeRuling(state, { target: "s", condition: "Dead" });
  assert.equal(dead.battle!.fighters[0].out, true);
  assert.equal(dead.battle!.fighters[0].reaction, false);
  assert.equal(dead.battle!.fighters[0].actions, 0);
  assert.throws(
    () => gm.makeRuling(state, { target: "s", condition: "x".repeat(101) }),
    /100 characters/,
  );
});

test("Only supported progress fields change on the other challenge types", () => {
  const cases: [
    Parameters<typeof startChallenge>[2],
    Record<string, number>,
  ][] = [
    [
      { type: "Victory", goal: 2, defend: true },
      { goal: 5, points: 3 },
    ],
    [{ type: "Research", goal: 5 }, { points: 2 }],
    [{ type: "Influence", goal: 3 }, { points: -1 }],
    [{ type: "Reputation", score: 3 }, { score: -4 }],
    [{ type: "Leadership", followers: 7 }, { followers: 9 }],
    [
      {
        type: "Vehicle",
        speed: 40,
        ac: 14,
        hp: 50,
        hardness: 5,
        dc: 17,
        collision: 20,
      },
      { hp: 31, motion: 130 },
    ],
    [
      { type: "Hexploration", speed: 20 },
      { day: 3, left: 2.5 },
    ],
    [{ type: "Duel", magic: false }, {}],
  ];
  for (const [setup, changes] of cases) {
    const state = startChallenge(emptySession(), "Alley", setup);
    const next = gm.makeRuling(state, {
      challenge: "Alley",
      changes,
      note: "Trade a favor",
    });
    assert.deepEqual(next.challenges[0].data, {
      ...state.challenges[0].data,
      ...changes,
    });
    assert.deepEqual(playerDisplay(next), playerDisplay(state));
    assert.throws(() =>
      gm.makeRuling(state, { challenge: "Alley", advance: true }),
    );
  }
});
