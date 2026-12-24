import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySession, sessionSchema } from "../packages/domain/gm-session.ts";
import {
  startChallenge,
  advanceChallenge,
  specialty,
  challengeRoll,
} from "../packages/domain/gm-challenges.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import {
  sources,
  type Setup,
  type Step,
  describe,
} from "../packages/domain/campaign.ts";

test("Every GM Core subsystem can run in the GM session independently of player sheets", () => {
  const examples: [Setup, Step[], RegExp][] = [
    [
      { type: "Victory", goal: 4, defend: true },
      [{ action: "Victory", grade: "Critical failure" }],
      /2 \/ 4 remaining/,
    ],
    [
      { type: "Influence", goal: 3 },
      [{ action: "Discover" }, { action: "Influence", grade: "Success" }],
      /1 \/ 3/,
    ],
    [
      { type: "Chase", goal: 1 },
      [
        { action: "Chase", grade: "Critical success" },
        { action: "Next obstacle", goal: 3 },
      ],
      /Obstacle 2 · 0 \/ 3/,
    ],
    [
      { type: "Research", goal: 5 },
      [
        {
          action: "Research",
          source: "Atlas",
          grade: "Critical success",
          limit: 1,
        },
      ],
      /1 \/ 5/,
    ],
    [
      { type: "Infiltration", goal: 3, edge: 1, alarm: 10 },
      [
        { action: "Infiltrate", grade: "Failure", edge: true },
        { action: "End round" },
      ],
      /1 \/ 3 IP · Round 2 · Awareness 1 .*Edge 0/,
    ],
    [{ type: "Reputation", score: 4 }, [{ action: "Favor", size: 1 }], /Liked/],
    [
      { type: "Leadership", followers: 3 },
      [{ action: "Followers", amount: 2 }],
      /5 followers/,
    ],
    [
      { type: "Hexploration", speed: 15 },
      [{ action: "Travel", terrain: 3, road: true }],
      /Travel needs 1/,
    ],
    [
      { type: "Duel", magic: false },
      [
        { action: "Duel initiative", skill: "Deception", trained: true },
        { action: "Duel reaction", opponent: "Intimidation" },
      ],
      /Deceptive Sidestep/,
    ],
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
      [
        { action: "Board" },
        { action: "Take Control", grade: "Success" },
        { action: "Drive", grade: "Success", cost: 2 },
      ],
      /80 ft/,
    ],
  ];
  assert.deepEqual(
    examples.map(([s]) => s.type).sort(),
    Object.keys(sources).sort(),
  );
  let state = emptySession();
  for (const [setup, steps, re] of examples) {
    const name = setup.type;
    const before = state;
    state = startChallenge(state, name, setup);
    assert.notEqual(before.challenges.length, state.challenges.length);
    for (const step of steps)
      state = advanceChallenge(state, name, step, "Aster", "Private detail");
    state = sessionSchema.parse(JSON.parse(JSON.stringify(state)));
    assert.match(describe(state.challenges.at(-1)!.data), re);
    assert.ok(state.challengeLog[0].includes("Aster"));
  }
  assert.deepEqual(playerDisplay(state), { events: [] });
  assert.throws(() =>
    startChallenge(state, "duel", { type: "Duel", magic: true }),
  );
  assert.throws(
    () =>
      advanceChallenge(state, "Research", {
        action: "Research",
        source: "Atlas",
        grade: "Success",
        limit: 1,
      }),
    /exhausted/,
  );
  const done = advanceChallenge(
    state,
    "Research",
    { action: "Finish" },
    "",
    "Found the vault",
    30,
  );
  assert.equal(done.challenges.length, 9);
  assert.match(done.challengeLog[0], /30 XP/);
  assert.deepEqual(
    done.challengeAwards.map(({ name, xp }) => ({ name, xp })),
    [{ name: "Research", xp: 30 }],
  );
  assert.throws(() => advanceChallenge(done, "Research", { action: "Finish" }));
});
test("Specialist skill, defenses and XP use non-combat level only for a relevant challenge", () => {
  const expert = {
    ...createNpc("specialist", -1, "expert"),
    specialty: "Advocacy",
    noncombatLevel: 5,
  };
  const social = specialty(expert, 5, false);
  assert.equal(social.level, 5);
  assert.equal(social.skill, 13);
  assert.equal(social.willDC, 22);
  assert.equal(social.xp, 40);
  assert.equal(expert.level, -1);
  assert.equal(
    specialty({ ...expert, noncombatLevel: undefined }, 5, true).xp,
    12,
  );
  assert.equal(challengeRoll(1, 13, 4).grade, "Success");
  assert.equal(challengeRoll(20, 0, 30).grade, "Failure");
  assert.throws(() => challengeRoll(0, 5, 17));
  assert.throws(() => challengeRoll(21, 5, 17));
});
test("An infiltration alarm and secret discoveries remain GM-only, bounded, undoable and independent of combat", () => {
  const state = startChallenge(emptySession(), "Alarm", {
    type: "Infiltration",
    edge: 0,
    alarm: 2,
    goal: 4,
  });
  state.challengeLog = Array(150).fill("old");
  const failed = advanceChallenge(state, "Alarm", {
    action: "Infiltrate",
    grade: "Critical failure",
  });
  assert.equal(failed.challengeLog.length, 150);
  assert.match(failed.challengeLog[0], /Alarm raised/);
  assert.equal(state.challengeLog[0], "old");
  const next = startChallenge(failed, "Advisor", {
    type: "Influence",
    goal: 3,
  });
  const discover = advanceChallenge(
    next,
    "Advisor",
    { action: "Discover" },
    "Aster",
    "Secret skill",
  );
  assert.match(discover.challengeLog[0], /Secret skill/);
  assert.doesNotMatch(
    JSON.stringify(playerDisplay(discover)),
    /Alarm|Secret skill/,
  );
});
