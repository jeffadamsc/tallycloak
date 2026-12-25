import { test } from "node:test";
import assert from "node:assert/strict";
import { bank } from "./bank-fixture.ts";
import {
  locationRoster,
  stageLocation,
} from "../packages/domain/location-combat.ts";
import { previewTransition } from "../packages/domain/map-transition.ts";
import { planSlot, sessionSchema } from "../packages/domain/gm-session.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import { rollInitiative, advancePhase } from "../packages/domain/initiative.ts";
function raid(b = bank()) {
  const { state, party, shifts, setup } = b;
  const day = previewTransition(b.location, state, party, setup(0), {
    action: "start",
    plan: shifts[0],
  }).next!;
  const together = previewTransition(day, state, party, setup(2), {
    action: "start",
    plan: shifts[2],
    govern: [{ participant: "guard", plan: shifts[0] }],
  });
  assert.ok(together.next, JSON.stringify(together.issues));
  return { ...b, location: together.next };
}
test("The guards interrupt the heist", () => {
  const b = bank();
  b.state.scene.objective = "Recover the bonds";
  b.state.npcs.push(
    createNpc("guard", 2, "dog", "Dog"),
    createNpc("guard", 2, "backup", "Backup"),
  );
  b.state.slots.push(
    planSlot({ id: "guard", side: "neutral" }),
    planSlot({ id: "dog", minion: { controller: "guard", bond: "Companion" } }),
    planSlot({ id: "backup", awaitingSignal: true }),
  );
  Object.assign(b.state.slots[0], { reserve: false, batch: "alarm" });
  b.state.savedEncounters!.find((p) => p.id === b.shifts[0])!.slots[0].batch =
    "alarm";
  b.state.slots[1].round = 4;
  const { location, state, party, shifts, setup } = raid(b);
  const before = structuredClone(state);
  const roster = locationRoster(state, location, party, 5);
  assert.equal(roster.entries.filter((e) => e.id === "guard").length, 1);
  assert.equal(roster.byId.get("dog")?.id, "guard");
  assert.equal(roster.byId.has("backup"), false);
  assert.ok(roster.byId.has("guest"));
  assert.throws(() => stageLocation(state, location, party, 5, ["backup"]));
  assert.throws(() => stageLocation(state, location, [], 5, [party[0].id]));
  const next = stageLocation(state, location, party, 5, ["guard", "one"]);
  assert.deepEqual(next.slots, before.slots);
  assert.deepEqual(next.savedEncounters, before.savedEncounters);
  assert.equal(next.battle?.objective, before.scene.objective);
  assert.equal(next.battleSource?.plan, shifts[2]);
  const battle = sessionSchema.parse(next).battle!;
  assert.deepEqual(
    battle.fighters.map((f) => f.id),
    ["guard", "one", "dog"],
  );
  assert.notEqual(battle.fighters[0].batch, battle.fighters[1].batch);
  assert.equal(battle.fighters[0].side, "opposition");
  const rolled = rollInitiative(
    rollInitiative(battle, "guard", () => 16),
    "one",
    () => 10,
  );
  const turn = advancePhase(rolled);
  const currentOrder = turn.order.slice();
  const current = { ...next, battle: turn };
  const reinforced = stageLocation(current, location, party, 5, ["two"]);
  assert.deepEqual(reinforced.battle?.order, currentOrder);
  assert.deepEqual(reinforced.battle?.fighters.slice(0, 3), turn.fighters);
  assert.equal(reinforced.battle?.fighters.at(-1)?.arrival, 4);
  assert.throws(() =>
    stageLocation(current, { ...location, id: crypto.randomUUID() }, party, 5, [
      "three",
    ]),
  );
  assert.equal(
    previewTransition(location, current, party, setup(2), {
      plan: shifts[2],
      action: "suspend",
    }).next,
    undefined,
  );
  assert.deepEqual(state, before);
});

import { northGate } from "../packages/domain/engagement.ts";
import { engagementPlan } from "../packages/domain/encounter-plan.ts";
test("An alarm releases only the patrol in the shift that heard it", () => {
  const { state, party, shifts, location } = bank();
  const { value, npcs } = northGate(state.engagement, [], party[0].id);
  state.engagement = value;
  state.npcs = npcs;
  const plan = shifts[2];
  const setup = { instance: location.id, placements: [], changes: [] };
  const projected = engagementPlan(state, party, 5).projected;
  const start = previewTransition(location, projected, party, setup, {
    plan,
    action: "start",
  }).next!;
  assert.ok(!locationRoster(projected, start, party, 5).byId.has(npcs[2].id));
  const command = {
    plan,
    action: "signal" as const,
    signal: value.signals[0].id,
  };
  const sent = previewTransition(start, projected, party, setup, command).next!;
  assert.ok(locationRoster(projected, sent, party, 5).byId.has(npcs[2].id));
  assert.equal(value.signals[0].sent, undefined);
  assert.throws(
    () => previewTransition(sent, projected, party, setup, command),
    /sender/,
  );
});

import {
  cancelEncounter,
  finishEncounter,
  reviewEncounter,
} from "../packages/domain/aftermath.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { mapView } from "../packages/domain/map-play.ts";
test("Two vault alarms", () => {
  const b = bank();
  for (const [i, plan] of [
    b.state.savedEncounters!.find((p) => p.id === b.shifts[0])!,
    b.state,
  ].entries()) {
    plan.hazards.push({
      id: "alarm",
      name: "Bell " + i,
      level: 5,
      kind: "complex",
      routine: "Ring",
    });
    plan.slots.push(planSlot({ id: "alarm" }));
  }
  const { location, state, party } = raid(b);
  const alarmIds = locationRoster(state, location, party, 5)
    .entries.filter((e) => e.kind === "complex")
    .map((e) => e.id);
  assert.equal(new Set(alarmIds).size, 2);
  const first = stageLocation(state, location, party, 5, alarmIds);
  const reload = sessionSchema.parse(JSON.parse(JSON.stringify(first)));
  const done = finishEncounter(reload, {
    beforeInitiative: true,
    outcome: "Victory",
    overcome: [alarmIds[1]],
    xp: 40,
  });
  const day = done.savedEncounters!.find((p) => p.id === b.shifts[0])!
      .hazards[0],
    night = done.hazards[0];
  assert.equal(day.credited, undefined);
  assert.equal(night.credited, true);
  assert.equal(done.battleSource, undefined);
  assert.equal(cancelEncounter(reload).battleSource, undefined);
  assert.deepEqual(done.aftermath.roster, []);
  const again = stageLocation(done, location, party, 5, alarmIds);
  const review = reviewEncounter(again, alarmIds, [], true);
  assert.equal(review.challenges.get(alarmIds[1]), 0);
  assert.equal(review.challenges.get(alarmIds[0]), 40);
  const reverse = finishEncounter(again, {
    beforeInitiative: true,
    outcome: "Victory",
    overcome: alarmIds,
    xp: 40,
  });
  assert.equal(
    reverse.savedEncounters!.find((p) => p.id === b.shifts[0])!.hazards[0]
      .credited,
    true,
  );
});
test("A visible guard has a hidden turn", () => {
  const b = bank();
  const { party, state, shifts } = b;
  const location = previewTransition(b.location, state, party, b.setup(1), {
    action: "start",
    plan: shifts[1],
  }).next!;
  const setup = b.setup(2);
  const active = previewTransition(location, state, party, setup, {
    action: "start",
    plan: shifts[2],
  }).next!;
  const viewBefore = mapView(active.run, party[0].id, {});
  assert.ok(viewBefore?.tokens.some((t) => t.name === "Porter"));
  const next = stageLocation(state, active, party, 5, ["guard"]);
  next.battle = rollInitiative(next.battle!, "guard", () => 14);
  const hidden = playerDisplay(next);
  assert.deepEqual(hidden.battle?.order, []);
  const [guard] = next.battle.fighters;
  guard.visibility = "anonymous";
  const anonymous = playerDisplay(next);
  assert.equal(anonymous.battle?.order[0].name, "Porter");
  guard.visibility = "named";
  assert.equal(playerDisplay(next).battle?.order[0].name, "guard");
  const viewAfter = mapView(active.run, party[0].id, {});
  assert.deepEqual(viewAfter, viewBefore);
});
