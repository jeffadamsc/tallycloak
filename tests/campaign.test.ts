import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import {
  alarmBonus,
  duelReaction,
  counterSlots,
  organization,
  reputation,
  hexBudget,
  vehicleStats,
  type Project,
  type Step,
  type Setup,
} from "../packages/domain/campaign.ts";
import type { State } from "../packages/domain/model.ts";
function start(setup: Setup, s = sample) {
  return act(s, [{ kind: "startProject", name: "Mist", setup }]).state;
}
function run(s: State, ...steps: Step[]) {
  return act(
    s,
    steps.map((step) => ({ kind: "project", name: "Mist", step })),
  ).state;
}
const track = (s: State) => s.projects![0].data;
function get<K extends Project["type"]>(s: State, type: K) {
  const row = track(s);
  assert.equal(row.type, type);
  return row as Extract<Project, { type: K }>;
}
const cs = "Critical success",
  cf = "Critical failure";
test("Influence, research and chase allocate points by degree, cap individual sources and discard chase overflow", () => {
  let s = start({ type: "Influence", goal: 3 });
  s = run(
    s,
    { action: "Influence", grade: cs },
    { action: "Influence", grade: cf },
    { action: "Discover" },
  );
  assert.equal(get(s, "Influence").points, 1);
  assert.throws(() => start({ type: "Chase", goal: 2 }, s), /name/i);
  s = start({ type: "Research", goal: 4 });
  const book: Step = {
    action: "Research" as const,
    source: "Journal",
    limit: 3,
    grade: cs,
  };
  s = run(s, book, book);
  assert.equal(get(s, "Research").points, 3);
  assert.throws(() => run(s, book), /exhausted/);
  assert.throws(() => run(s, { ...book, limit: 4 }), /limit/);
  s = run(s, { ...book, source: "Clues", grade: cf });
  assert.equal(get(s, "Research").points, 2);
  s = start({ type: "Chase", goal: 3 });
  s = run(s, { action: "Chase", grade: cs }, { action: "Chase", grade: cs });
  assert.equal(get(s, "Chase").points, 3);
  assert.throws(
    () => run(s, { action: "Chase", grade: "Success" }),
    /complete/,
  );
  s = run(s, { action: "Next obstacle", goal: 4 });
  assert.equal(get(s, "Chase").points, 0);
  assert.equal(get(s, "Chase").obstacle, 2);
});
test("Infiltration keeps party awareness across obstacles, spends Edge on a failed attempt and alerts once per threshold", () => {
  let s = start({ type: "Infiltration", goal: 2, alarm: 20, edge: 1 });
  s = run(
    s,
    { action: "Infiltrate", grade: cf },
    { action: "Infiltrate", grade: cf },
    { action: "End round" },
  );
  assert.equal(get(s, "Infiltration").awareness, 5);
  s = run(s, { action: "Infiltrate", grade: cf, edge: true });
  assert.equal(get(s, "Infiltration").points, 1);
  assert.equal(get(s, "Infiltration").edge, 0);
  assert.throws(
    () => run(s, { action: "Infiltrate", grade: "Failure", edge: true }),
    /Edge/,
  );
  s = run(
    s,
    { action: "Infiltrate", grade: cs },
    { action: "Next obstacle", goal: 1 },
  );
  assert.equal(get(s, "Infiltration").awareness, 5);
  s = run(s, { action: "Noise", amount: 15 });
  assert.throws(() => run(s, { action: "Infiltrate", grade: cs }), /alarm/i);
});
test("Faction standing enforces favor and disservice floors. Leadership uses follower counts", () => {
  let s = start({ type: "Reputation", score: 4 });
  s = run(s, { action: "Favor", size: 1 });
  assert.equal(reputation(get(s, "Reputation").score), "Liked");
  assert.throws(() => run(s, { action: "Favor", size: 1 }), /moderate/i);
  s = run(s, { action: "Disservice", size: 5 });
  assert.equal(get(s, "Reputation").score, 0);
  assert.equal(organization(13).level, 5);
  assert.equal(organization(14).level, 6);
  assert.equal(organization(2400).level, 20);
  s = start({ type: "Leadership", followers: 0 });
  s = run(s, { action: "Followers", amount: 105 });
  assert.equal(get(s, "Leadership").followers, 105);
});
test("Hexploration takes the slowest Speed, roads change only travel and a map requires prior survey", () => {
  assert.deepEqual(
    [5, 10, 15, 25, 30, 40, 45, 55, 60, 80].map(hexBudget),
    [0.5, 0.5, 1, 1, 2, 2, 3, 3, 4, 4],
  );
  let s = start({ type: "Hexploration", speed: 30 });
  const travel = { action: "Travel" as const, terrain: 3 as const, road: true };
  s = run(s, travel);
  assert.equal(get(s, "Hexploration").left, 0);
  assert.throws(() => run(s, travel), /remaining/i);
  s = run(s, { action: "New day", speed: 60 });
  assert.throws(
    () => run(s, { action: "Map the Area", grade: cs }),
    /Reconnoiter/,
  );
  s = run(
    s,
    { action: "Reconnoiter", terrain: 3 },
    { action: "Map the Area", grade: "Success" },
  );
  assert.equal(get(s, "Hexploration").mapped, true);
});
test("Vehicles check pilot control, spend encounter actions, drift and apply Hardness and broken penalties", () => {
  let s = start(
    {
      type: "Vehicle",
      speed: 40,
      ac: 18,
      hp: 30,
      hardness: 5,
      dc: 20,
      collision: 17,
    },
    rangerSample(),
  );
  s = run(s, { action: "Board" }, { action: "Take Control", grade: "Success" });
  s = run(s, { action: "Drive", cost: 2, grade: cs });
  assert.equal(get(s, "Vehicle").motion, 80);
  s = run(s, { action: "Vehicle damage", amount: 20 });
  const v = vehicleStats(get(s, "Vehicle"));
  assert.deepEqual([v.speed, v.ac, v.dc, v.collision], [20, 16, 25, 15]);
  s = run(s, { action: "Drive", cost: 1, grade: cf }, { action: "Coast" });
  assert.equal(get(s, "Vehicle").motion, 10);
  assert.throws(() => run(s, { action: "Stop" }), /pilot/);
});

test("Uncontrolled vehicles keep coasting on subsequent turns", () => {
  let s = start(
    {
      type: "Vehicle",
      speed: 40,
      ac: 18,
      hp: 30,
      hardness: 5,
      dc: 20,
      collision: 17,
    },
    rangerSample(),
  );
  s = run(
    s,
    { action: "Board" },
    { action: "Take Control", grade: cs },
    { action: "Drive", cost: 1, grade: cs },
  );
  s = act(s, [
    { kind: "mode", mode: "Encounter" },
    { kind: "nextTurn" },
    { kind: "nextTurn" },
    { kind: "nextTurn" },
  ]).state;
  assert.equal(get(s, "Vehicle").motion, 20);
  assert.equal(get(s, "Vehicle").pilot, false);
});
test("A spell duel switches focus and expends both a prepared slot and reaction on a failed counter", () => {
  const hero = rangerSample();
  const slot = "Wizard · Rank 1",
    copy = hero.spells.length;
  hero.spells.push({
    label: "Fear",
    rank: 1,
    prepared: true,
    source: "Wizard",
    cost: slot,
  });
  hero.pools.push({ label: slot, current: 1, max: 1, recovery: "Daily" });
  hero.progress!.skills.Arcana = 1;
  hero.progress!.skills.Nature = 1;
  let s = start({ type: "Duel", magic: true }, hero);
  assert.throws(
    () => run(s, { action: "Duel initiative", skill: "Arcana" }),
    /encounter/,
  );
  s = act(s, [{ kind: "mode", mode: "Encounter" }]).state;
  s = run(
    s,
    { action: "Duel initiative", skill: "Arcana" },
    { action: "Change Tradition Focus", skill: "Nature" },
  );
  assert.equal(s.turn?.actions, 2);
  assert.throws(() => run(s, { action: "Duel reaction" }), /slot/);
  const counter = {
    action: "Duel reaction" as const,
    spell: { slot, copy, target: 2, grade: "Failure" as const },
  };
  s = run(s, counter);
  assert.equal(s.pools.at(-1)?.current, 0);
  assert.equal(s.spells[copy].spent, true);
  assert.equal(s.turn?.reaction, false);
  assert.throws(() => run(s, counter), /slot/);
  s = act(s, [{ kind: "nextTurn" }]).state;
  assert.equal(get(s, "Duel").skill, "Nature");
});

test("Diminishing victory pools absorb failure and cap gains, custom point awards are reversible by the table", () => {
  for (const defend of [false, true]) {
    let s = start({ type: "Victory", goal: 4, defend });
    assert.equal(get(s, "Victory").points, defend ? 4 : 0);
    s = run(
      s,
      { action: "Victory", grade: cf },
      { action: "Victory", grade: "Failure" },
    );
    assert.equal(get(s, "Victory").points, defend ? 1 : -1);
    s = run(
      s,
      { action: "Victory", grade: cs },
      { action: "Adjust points", amount: 6 },
    );
    assert.equal(get(s, "Victory").points, defend ? 4 : 7);
    assert.throws(() => run(s, { action: "Discover" }), /action/);
    s = run(s, { action: "Finish" });
    assert.equal(s.projects, undefined);
    assert.throws(() => run(s, { action: "Finish" }), /Unknown/);
  }
  let s = start({ type: "Infiltration", goal: 4, alarm: 20, edge: 0 });
  s = run(
    s,
    { action: "Gain Edge", amount: 2 },
    { action: "Complication", grade: "Failure", edge: true },
    { action: "Complication", grade: cs },
    { action: "Complication", grade: cf },
  );
  assert.deepEqual(
    [
      get(s, "Infiltration").edge,
      get(s, "Infiltration").points,
      get(s, "Infiltration").awareness,
    ],
    [1, 0, 2],
  );
  s = run(s, { action: "Noise", amount: 13 });
  assert.equal(alarmBonus(get(s, "Infiltration").awareness), 2);
  assert.equal(alarmBonus(4), 0);
  assert.throws(() => run(s, { action: "Next obstacle", goal: 3 }), /current/);
  s = run(s, { action: "Adjust points", amount: 15 });
  assert.equal(get(s, "Infiltration").points, 4);
});
test("Moving vehicles enforce control, boarding, maximum distance, damage, repair and loss of control", () => {
  let s = start({
    type: "Vehicle",
    speed: 30,
    ac: 12,
    hp: 20,
    hardness: 4,
    dc: 15,
    collision: 16,
  });
  assert.throws(() => run(s, { action: "Take Control", grade: cs }), /Board/);
  assert.throws(() => run(s, { action: "Chase", grade: cs }), /action/);
  s = run(s, { action: "Board" }, { action: "Take Control", grade: "Failure" });
  assert.throws(() => run(s, { action: "Run Over", grade: cs }), /pilot/);
  s = run(s, { action: "Take Control", grade: cs });
  assert.throws(() => run(s, { action: "Stop" }), /stopped/);
  assert.throws(
    () => run(s, { action: "Run Over", distance: 61, grade: cs }),
    /Speed/,
  );
  s = run(s, { action: "Run Over", distance: 45, grade: cs });
  assert.equal(get(s, "Vehicle").motion, 45);
  assert.throws(() => run(s, { action: "Board" }), /AC/);
  assert.equal(
    get(run(s, { action: "Board", grade: "Failure" }), "Vehicle").aboard,
    true,
  );
  assert.equal(
    get(run(s, { action: "Board", grade: cs }), "Vehicle").aboard,
    false,
  );
  s = run(
    s,
    { action: "Stop" },
    { action: "Vehicle damage", amount: 18 },
    { action: "Repair vehicle", amount: 40 },
  );
  assert.equal(get(s, "Vehicle").hp, 20);
  s = run(s, { action: "Drive", cost: 1, grade: "Failure" });
  assert.equal(get(s, "Vehicle").pilot, true);
  s = run(s, { action: "Run Over", grade: "Failure" });
  assert.equal(get(s, "Vehicle").pilot, false);
  s = run(s, { action: "Vehicle damage", amount: 25 });
  assert.equal(get(s, "Vehicle").motion, 0);
  assert.throws(
    () => run(s, { action: "Repair vehicle", amount: 3 }),
    /destroyed/,
  );
});
test("Fractional travel cannot skip a pending activity and camp expires overnight", () => {
  let s = start({ type: "Hexploration", speed: 5 });
  assert.throws(() => run(s, { action: "Individual activity" }), /full/);
  const travel = { action: "Travel", road: false, terrain: 1 } as const;
  s = run(s, travel, { action: "New day", speed: 60 });
  assert.throws(() => run(s, { action: "Individual activity" }), /Travel/);
  s = run(
    s,
    travel,
    { action: "Individual activity" },
    { action: "Fortify Camp", grade: "Failure" },
    { action: "Fortify Camp", grade: cs },
  );
  assert.equal(get(s, "Hexploration").left, 0.5);
  assert.equal(get(s, "Hexploration").camp, true);
  s = run(s, { action: "New day", speed: 30 });
  assert.equal(get(s, "Hexploration").camp, false);
  assert.throws(() => run(s, { action: "Followers", amount: 1 }), /action/);
});
test("Reputation boundaries, strong allegiances and minimum contributions", () => {
  assert.deepEqual([-50, -29, -14, -4, 5, 15, 30].map(reputation), [
    "Hunted",
    "Hated",
    "Disliked",
    "Ignored",
    "Liked",
    "Admired",
    "Revered",
  ]);
  for (const score of [-30, -15, -5, 5, 15, 30]) {
    const s = start({ type: "Reputation", score });
    const action = score < 0 ? "Disservice" : "Favor";
    assert.throws(() => run(s, { action, size: 1 }), /standing/);
    assert.equal(
      get(run(s, { action, size: 5 }), "Reputation").score,
      score + Math.sign(score) * 5,
    );
    if (Math.abs(score) === 30)
      assert.throws(
        () => run(s, { action: score < 0 ? "Favor" : "Disservice", size: 1 }),
        /moderate/,
      );
  }
  const tiny = start({ type: "Leadership", followers: 1 });
  assert.throws(
    () => run(tiny, { action: "Followers", amount: -2 }),
    /followers/,
  );
  assert.equal(
    get(run(tiny, { action: "Followers", amount: 1 }), "Leadership").followers,
    2,
  );
});
test("Duel modifiers depend on both initiative choices and the next turn expires combat reactions", () => {
  for (const skill of ["Deception", "Intimidation", "Perception"] as const) {
    for (const opponent of ["Deception", "Intimidation", "Perception"] as const)
      assert.ok(duelReaction(skill, opponent));
  }
  assert.match(duelReaction("Intimidation", "Perception"), /frightened 2/);
  assert.match(duelReaction("Deception", "Intimidation"), /−2/);
  assert.match(duelReaction("Perception", "Deception"), /next turn/);
  const base = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  let s = start({ type: "Duel", magic: false }, base);
  assert.throws(
    () => run(s, { action: "Duel initiative", skill: "Arcana" }),
    /initiative/,
  );
  s = run(
    s,
    { action: "Duel initiative", skill: "Perception" },
    { action: "Duel reaction", opponent: "Deception" },
  );
  assert.equal(s.turn?.reaction, false);
  s = act(s, [{ kind: "nextTurn" }]).state;
  assert.throws(() => run(s, { action: "Duel reaction" }), /initiative/);
  const bard = structuredClone(sample);
  bard.pools.push({
    label: "Bard · Rank 2",
    current: 1,
    max: 1,
    recovery: "Daily",
  });
  assert.ok(
    counterSlots(bard).some((x) => x.rank === 2 && x.copy === undefined),
  );
  const manual = act(bard, [{ kind: "mode", mode: "Encounter" }]).state;
  let spell = start({ type: "Duel", magic: true }, manual);
  spell = run(spell, {
    action: "Duel initiative",
    skill: "Perception",
    trained: true,
  });
  assert.throws(() => run(spell, { action: "Duel reaction" }), /trained/);
  spell = run(
    spell,
    { action: "Change Tradition Focus", skill: "Occultism", trained: true },
    {
      action: "Duel reaction",
      spell: { slot: "Bard · Rank 2", grade: cs, target: 4 },
    },
  );
  assert.equal(spell.pools.at(-1)?.current, 0);
});

test("Backup validation rejects duplicate project names, invalid vehicles and exhausted research overflow", async () => {
  const { projects } = await import("../packages/domain/campaign-model.ts");
  const record = {
    name: "Title",
    data: {
      type: "Research",
      points: 0,
      goal: 3,
      sources: [{ source: "Text", limit: 1, used: 1 }],
    },
  };
  assert.ok(projects.safeParse([record]).success);
  assert.throws(
    () => projects.parse([record, { ...record, name: "title" }]),
    /Duplicate/,
  );
  record.data.sources[0].used = 2;
  assert.throws(() => projects.parse([record]), /limit/);
  const s = start({
    type: "Vehicle",
    speed: 20,
    hp: 15,
    hardness: 3,
    ac: 14,
    dc: 15,
    collision: 14,
  });
  get(s, "Vehicle").pilot = true;
  assert.throws(() => projects.parse(s.projects), /Invalid vehicle/);
});

test("Each campaign record rejects steps for other systems without changing the saved project", () => {
  const encounter = act(rangerSample(), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  const list: Setup[] = [
    { type: "Influence", goal: 2 },
    { type: "Research", goal: 3 },
    { type: "Chase", goal: 2 },
    { type: "Infiltration", goal: 3, alarm: 10, edge: 0 },
    { type: "Reputation", score: 0 },
    { type: "Leadership", followers: 2 },
    { type: "Duel", magic: false },
  ];
  for (const setup of list) {
    const s = start(setup, encounter);
    assert.throws(() => run(s, { action: "Stop" }), /action/);
    assert.equal(track(s).type, setup.type);
  }
  const s = start({ type: "Duel", magic: false }, encounter);
  delete s.progress!.skills.Deception;
  const untrained = run(s, { action: "Duel initiative", skill: "Deception" });
  assert.equal(get(untrained, "Duel").trained, false);
  assert.throws(() => run(untrained, { action: "Duel reaction" }), /trained/);
});
