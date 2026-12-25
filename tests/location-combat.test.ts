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
  b.state.savedEncounters![0].slots[0].batch = "alarm";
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

import {northGate} from "../packages/domain/engagement.ts";
import {engagementPlan} from "../packages/domain/encounter-plan.ts";
test("An alarm releases only the patrol in the shift that heard it",()=>{
const {state,party,shifts,location}=bank();
const {value,npcs}=northGate(state.engagement,[],party[0].id);
state.engagement=value;
state.npcs=npcs;
const plan=shifts[2];
const setup={instance:location.id,placements:[],changes:[]};
const projected=engagementPlan(state,party,5).projected;
const start=previewTransition(location,projected,party,setup,{plan,action:"start"}).next!;
assert.ok(!locationRoster(projected,start,party,5).byId.has(npcs[2].id));
const command={plan,action:"signal" as const,signal:value.signals[0].id};
const sent=previewTransition(start,projected,party,setup,command).next!;
assert.ok(locationRoster(projected,sent,party,5).byId.has(npcs[2].id));
assert.equal(value.signals[0].sent,undefined);
assert.throws(()=>previewTransition(sent,projected,party,setup,command),/sender/);
});
