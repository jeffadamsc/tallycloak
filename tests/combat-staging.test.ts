import assert from "node:assert/strict";
import { test } from "node:test";
import {
  beginStagedCombat,
  combatPlan,
  combatRoster,
} from "../packages/domain/combat-staging.ts";
import { prepare } from "../packages/domain/encounter-plan.ts";
import { renameEncounter } from "../packages/domain/encounter-book.ts";
import { finishEncounter } from "../packages/domain/aftermath.ts";
import {
  emptySession,
  maxEncounterBytes,
  planSlot,
  sessionSchema,
  type PartyMember,
} from "../packages/domain/gm-session.ts";
import { orderSchema } from "../packages/domain/engagement.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import {
  advancePhase,
  rollInitiative,
  setInitiative,
} from "../packages/domain/initiative.ts";
import { playerDisplay } from "../packages/domain/participation.ts";

const players: PartyMember[] = [
  {
    id: "seat",
    name: "Vale",
    level: 3,
    backstory: "Secret of the river",
    stats: { hp: 22, maxHp: 30, tempHp: 0, ac: 17 },
  },
  { id: "other", name: "Orin", level: 5 },
  { id: "old", name: "Old seat", level: 5, alreadyFighting: true },
];

function bridge() {
  const state = emptySession();
  state.guests = [{ id: "guest", name: "Guest", level: 5 }];
  state.scene.objective = "Cross the bridge";
  state.scene.secret = "Rescue the captive";
  state.npcs = [
    "Scout",
    "Guard",
    "Hound",
    "Bird",
    "Captain",
    "Archer",
    "Smith",
    "Dead",
    "Missing",
  ].map((name) => createNpc("guard", 3, name, name));
  state.npcs[0].story = "Keeps a secret ledger";
  state.hazards = [
    { id: "pit", name: "Pit", level: 3, kind: "simple", routine: "Fall" },
    {
      id: "trap",
      name: "Trap",
      level: 3,
      kind: "complex",
      routine: "Fire",
      stealth: 7,
      routineActions: 2,
    },
  ];
  state.slots = [
    planSlot({ id: "seat", batch: "Watch" }),
    planSlot({ id: "Scout", batch: "Watch", position: "Wall" }),
    planSlot({ id: "Guard", batch: "Watch" }),
    planSlot({
      id: "Hound",
      minion: { controller: "Guard", bond: "Companion" },
    }),
    planSlot({ id: "Bird", minion: { controller: "seat", bond: "Familiar" } }),
    planSlot({ id: "Captain", reserve: true, exclusive: "Bridge" }),
    planSlot({ id: "Archer", awaitingSignal: true }),
    planSlot({ id: "Smith", absent: true }),
    planSlot({ id: "Dead" }),
    planSlot({ id: "Missing" }),
    planSlot({ id: "pit", batch: "Watch" }),
    planSlot({ id: "trap", round: 3 }),
  ];
  state.engagement.groups = [
    {
      id: "g",
      name: "Gate",
      members: ["Guard", "Captain", "Missing", "Hound"],
      order: orderSchema.parse({}),
    },
    {
      id: "s",
      name: "Watch",
      members: ["Scout", "Guard", "Smith", "Archer"],
      order: orderSchema.parse({}),
    },
    {
      id: "d",
      name: "Patrol",
      members: ["Scout", "Dead"],
      order: orderSchema.parse({}),
    },
  ];
  for (const status of ["Dead", "Missing"] as const)
    state.aftermath.roster.push({
      id: status,
      status,
      morale: "",
      hp: 0,
      tempHp: 0,
      shield: 0,
      hardness: 0,
      regeneration: 0,
      spent: [],
      effects: [],
      significant: false,
    });
  return sessionSchema.parse(state);
}

test("Combat choices include only available participants, grouping shared rolls and linked minions", () => {
  const state = bridge();
  const { entries, byId, groups } = combatRoster(
    state,
    prepare(state, players, 1),
  );
  assert.deepEqual(
    entries.map((e) => e.id),
    ["seat", "other", "guest", "Scout", "Guard", "Captain", "pit", "trap"],
  );
  assert.equal(byId.get("Bird"), byId.get("seat"));
  assert.equal(byId.get("Hound"), byId.get("Guard"));
  assert.equal(byId.get("Missing"), undefined);
  assert.deepEqual(
    groups.map((g) => [g.name, g.members.map((m) => m.id)]),
    [
      ["Gate", ["Guard", "Captain"]],
      ["Watch", ["Scout", "Guard"]],
    ],
  );
  state.engagement.groups = [];
  const [batch] = combatRoster(state, prepare(state, players, 1)).groups;
  assert.deepEqual(
    batch.members.map((m) => m.id),
    ["Scout", "Guard"],
  );
});

test("A staged fight recalculates the selected party's budget and keeps the full plan and private notes intact", () => {
  const state = renameEncounter(bridge(), "At the bridge");
  const before = structuredClone(state);
  const plan = prepare(state, players, 1);
  const { byId } = combatRoster(state, plan);
  const staged = combatPlan(state, players, 1, [
    byId.get("Bird")!,
    byId.get("Scout")!,
    byId.get("seat")!,
  ]);
  const next = beginStagedCombat(state, staged);
  assert.deepEqual(state, before);
  assert.deepEqual(next.slots, before.slots);
  assert.deepEqual(next.guests, before.guests);
  assert.deepEqual(next.npcs, before.npcs);
  assert.deepEqual(next.engagement, before.engagement);
  assert.deepEqual(next.hazards, before.hazards);
  assert.equal(next.original!.level, 3);
  assert.equal(next.original!.expected, 40);
  assert.deepEqual(
    next.original!.participants.map((p) => p.id),
    ["seat", "Scout", "Bird"],
  );
  const saved = sessionSchema.parse(JSON.parse(JSON.stringify(next)));
  const battle = saved.battle!;
  assert.equal(battle.phase, "initiative");
  assert.equal(battle.objective, state.scene.objective);
  assert.equal(battle.fighters[0].hp, 22);
  assert.equal(battle.fighters[0].ac, 17);
  assert.equal(battle.fighters[1].position, "Wall");
  assert.equal(battle.fighters[2].controller, "seat");
  assert.doesNotMatch(
    JSON.stringify(battle),
    /Secret of the river|secret ledger|Orin|Guest/,
  );
  const rolled = rollInitiative(battle, "Scout", () => 12);
  const turn = advancePhase(
    setInitiative(rolled, "seat", {
      skill: "Perception",
      total: 42,
      reaction: false,
    }),
  );
  assert.equal(turn.current, "seat");
  assert.deepEqual(turn.order, ["seat", "Scout"]);
  assert.doesNotMatch(
    JSON.stringify(playerDisplay({ ...saved, battle: turn })),
    /Scout|captive|secret ledger|Secret of the river/,
  );
  const finished = finishEncounter(
    { ...saved, battle: turn },
    {
      outcome: "Victory",
      overcome: ["Scout"],
      xp: 40,
    },
  );
  assert.deepEqual(finished.slots, before.slots);
  assert.deepEqual(
    finished.aftermath.history[0].arrivals.map((a) => a.id),
    ["seat", "Scout", "Bird"],
  );
  assert.ok(!finished.aftermath.roster.some((r) => r.id === "Guard"));
});

test("Staged groups preserve shared initiative, hazard triggers, scheduled arrivals and reserves", () => {
  const state = bridge();
  const { byId, groups } = combatRoster(state, prepare(state, players, 1));
  const staged = combatPlan(state, players, 1, [
    ...groups.flatMap((g) => g.members),
    byId.get("pit")!,
    byId.get("trap")!,
  ]);
  const next = beginStagedCombat(state, staged);
  assert.equal(next.original!.level, 1);
  assert.equal(next.original!.participants.length, 6);
  assert.equal(
    next.original!.participants.find((p) => p.id === "Captain")!.reserve,
    true,
  );
  let dice = 0;
  const rolled = rollInitiative(next.battle!, undefined, () => {
    dice++;
    return 12;
  });
  assert.equal(dice, 1);
  const turn = advancePhase(rolled);
  assert.deepEqual(turn.order, ["Scout", "Guard"]);
  assert.equal(
    turn.fighters.find((f) => f.id === "Hound")!.controller,
    "Guard",
  );
  assert.equal(
    turn.fighters.find((f) => f.id === "Captain")!.exclusive,
    "Bridge",
  );
  assert.equal(turn.fighters.find((f) => f.id === "trap")!.scheduled, true);
  assert.equal(turn.fighters.find((f) => f.id === "pit")!.kind, "simple");
});

test("Staging cannot start an empty or oversized battle or overwrite existing initiative", () => {
  const state = bridge();
  const { entries } = combatRoster(state, prepare(state, players, 1));
  assert.throws(
    () => beginStagedCombat(state, combatPlan(state, players, 1, [])),
    /at least one/,
  );
  const plan = combatPlan(state, players, 1, entries);
  const next = beginStagedCombat(state, plan);
  assert.throws(() => beginStagedCombat(next, plan), /Resume combat/);
  assert.throws(
    () =>
      beginStagedCombat(state, {
        ...plan,
        deployable: Array(501).fill(plan.deployable[0]),
      }),
    /500/,
  );
  assert.throws(
    () =>
      beginStagedCombat(
        { ...state, sharedItems: "x".repeat(maxEncounterBytes) },
        plan,
      ),
    /3 MiB/,
  );
});
