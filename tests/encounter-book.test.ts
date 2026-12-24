import assert from "node:assert/strict";
import { test } from "node:test";
import {
  cancelEncounter,
  finishEncounter,
} from "../packages/domain/aftermath.ts";
import {
  copyEncounter,
  createEncounter,
  listEncounters,
  removeEncounter,
  removeGuest,
  renameEncounter,
  selectEncounter,
} from "../packages/domain/encounter-book.ts";
import {
  beginEncounter,
  editSlot,
  prepare,
  removeNpc,
  updateLibrary,
} from "../packages/domain/encounter-plan.ts";
import { orderSchema } from "../packages/domain/engagement.ts";
import {
  emptySession,
  encounterLimit,
  planSlot,
  sessionSchema,
  type GmState,
} from "../packages/domain/gm-session.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { client, restoreCharacter } from "./http-fixture.ts";

function campaign() {
  const state = emptySession();
  state.npcs = ["Sentry", "Hound"].map((id) => createNpc("guard", 3, id, id));
  state.guests.push({ id: "guest", name: "Dara", level: 5 });
  state.announcements.push("Welcome");
  return state;
}

function gate() {
  const state = createEncounter(campaign(), "  Gate  ");
  state.scene.secret = "Watch the bell";
  state.scene.objective = "Guard the bridge";
  state.hazards.push({
    id: "trap",
    name: "Pit",
    level: 3,
    kind: "simple",
    routine: "Fall",
  });
  state.slots = [
    planSlot({ id: "Sentry", position: "Bridge", batch: "Watch" }),
    planSlot({ id: "guest", absent: true }),
    planSlot({ id: "trap" }),
  ];
  state.engagement.target = "Sentry";
  state.engagement.signals.push({
    id: "bell",
    name: "Bell",
    cut: false,
    sender: "Sentry",
  });
  state.partyLevel = 3;
  state.target = "Severe";
  state.pwl = true;
  return state;
}

test("A new campaign starts with no encounters and adopts a populated legacy draft", () => {
  const empty = campaign();
  assert.deepEqual(listEncounters(empty), []);
  assert.throws(() => copyEncounter(empty, "Copy"), /choose/i);
  assert.throws(() => createEncounter(empty, "   "), /name/i);
  assert.throws(() => renameEncounter(empty, "a".repeat(501)), /name/i);
  assert.equal(listEncounters(renameEncounter(empty, "First")).length, 1);
  const first = createEncounter(empty, "Gate");
  assert.deepEqual(
    listEncounters(first).map((e) => e.name),
    ["Gate"],
  );
  const legacy = editSlot(empty, "Sentry", { round: 3 });
  const [draft] = listEncounters(legacy);
  assert.equal(draft.name, "Untitled encounter");
  const second = createEncounter(legacy, "Dock");
  assert.deepEqual(listEncounters(second), [
    {
      id: second.activeEncounter,
      name: "Dock",
      active: true,
      slots: [],
      hazards: [],
    },
    { ...draft, active: false },
  ]);
  const back = selectEncounter(second, draft.id);
  assert.deepEqual(back.slots, legacy.slots);
  assert.equal(selectEncounter(back, draft.id), back);
  assert.equal(renameEncounter(back, " Watch ").activeEncounter, draft.id);
  assert.throws(() => selectEncounter(back, "missing"), /existing/);
  assert.throws(() => removeEncounter(back, "missing"), /existing/);
});

test("Switches preserve scene, deployment, alerts and budget while sharing campaign cards", () => {
  const first = gate();
  const later = createEncounter(first, "Dock");
  assert.equal(later.partyLevel, null);
  assert.equal(later.target, "Moderate");
  assert.equal(later.pwl, false);
  assert.deepEqual(later.engagement, emptySession().engagement);
  assert.deepEqual(later.hazards, []);
  assert.deepEqual(
    prepare(later, [], 1).deployable.map((p) => p.id),
    ["guest"],
  );
  const second = editSlot(later, "Hound", { round: 2, reserve: true });
  const renamed = updateLibrary(
    second,
    [{ ...first.npcs[0], name: "Tess" }, first.npcs[1]],
    [],
    false,
  );
  const saved = sessionSchema.parse(JSON.parse(JSON.stringify(renamed)));
  const back = selectEncounter(saved, first.activeEncounter!);
  assert.deepEqual(back.slots, first.slots);
  assert.deepEqual(back.hazards, first.hazards);
  assert.deepEqual(back.scene, first.scene);
  assert.deepEqual(back.engagement, first.engagement);
  assert.deepEqual(
    [back.pwl, back.target, back.partyLevel],
    [true, "Severe", 3],
  );
  const battle = beginEncounter(back, prepare(back, [], 5));
  assert.deepEqual(
    battle.battle!.fighters.map((f) => f.name),
    ["Tess", "Pit"],
  );
  const again = selectEncounter(back, later.activeEncounter!);
  assert.deepEqual(again.slots, second.slots);
  assert.deepEqual(
    prepare(again, [], 5).foes.map((f) => f.name),
    ["Hound"],
  );
  assert.deepEqual(playerDisplay(again), { events: ["Welcome"] });
});

test("A copy has independent fields and deleting the last plan leaves the campaign intact", () => {
  const first = gate();
  const copy = copyEncounter(first, "River");
  assert.notEqual(first.activeEncounter, copy.activeEncounter);
  copy.slots[0].batch = "Patrol";
  copy.engagement.signals[0].cut = true;
  copy.hazards[0].name = "Rocks";
  copy.scene.secret = "Other plan";
  const original = removeEncounter(copy, copy.activeEncounter!);
  assert.deepEqual(original.scene, first.scene);
  assert.deepEqual(original.slots, first.slots);
  assert.deepEqual(original.engagement, first.engagement);
  assert.deepEqual(original.hazards, first.hazards);
  const kept = removeEncounter(copy, first.activeEncounter!);
  assert.deepEqual(
    listEncounters(kept).map((e) => e.name),
    ["River"],
  );
  const none = removeEncounter(kept, kept.activeEncounter!);
  assert.deepEqual(listEncounters(none), []);
  assert.deepEqual(none.npcs, first.npcs);
  assert.deepEqual(none.guests, first.guests);
  assert.deepEqual(none.announcements, first.announcements);
  assert.deepEqual(none.engagement, emptySession().engagement);
});

test("Inactive plans cannot contain campaign or combat snapshots, duplicate entries or ambiguous IDs", () => {
  const state = createEncounter(gate(), "Dock");
  const [other] = state.savedEncounters!;
  const parse = (changes: object) =>
    sessionSchema.parse({
      ...state,
      savedEncounters: [{ ...other, ...changes }],
    });
  const safe = parse({
    lineup: ["actor"],
    battle: { id: "battle" },
    party: ["hero"],
    npcs: state.npcs,
    announcements: ["Spoiler"],
  });
  assert.deepEqual(safe.savedEncounters, state.savedEncounters);
  assert.throws(
    () => parse({ id: state.activeEncounter }),
    /Duplicate encounter/,
  );
  assert.throws(
    () => parse({ slots: [...other.slots, other.slots[0]] }),
    /Duplicate encounter/,
  );
  assert.throws(
    () => parse({ hazards: [{ ...other.hazards[0], id: "guest" }] }),
    /Duplicate encounter/,
  );
  assert.throws(() => parse({ scene: { name: "  " } }), /name/);
  assert.throws(
    () => sessionSchema.parse({ ...state, activeEncounter: undefined }),
    /active encounter/,
  );
  const full = {
    ...state,
    savedEncounters: Array.from({ length: encounterLimit - 1 }, (_, i) => ({
      ...other,
      id: String(i),
    })),
  };
  assert.throws(() => createEncounter(full, "Extra"), /up to/);
  assert.equal(
    listEncounters(selectEncounter(full, "1")).length,
    encounterLimit,
  );
});

test("Removing a card checks other plans for dependencies and clears all assignments", () => {
  const first = gate();
  first.slots.push(
    planSlot({
      id: "Hound",
      minion: { controller: "guest", bond: "Companion" },
    }),
  );
  const second = createEncounter(first, "Dock");
  assert.throws(() => removeGuest(second, "guest"), /controller in Gate/);
  assert.throws(() => removeGuest(second, "missing"), /existing guest/);
  assert.throws(() => removeNpc(second, "Sentry"), /signals in Gate/);
  const third = editSlot(second, "Hound", {});
  const noHound = removeNpc(third, "Hound");
  const noGuest = removeGuest(noHound, "guest");
  for (const plan of listEncounters(noGuest))
    assert.ok(plan.slots.every((s) => s.id !== "guest" && s.id !== "Hound"));
  assert.equal(noGuest.guests.length, 0);
  assert.equal(noGuest.npcs.length, 1);
  assert.equal(first.slots.length, 4);
});

test("Initiative locks plan changes and review keeps named lineups while recording actual arrivals", () => {
  const planned = copyEncounter(gate(), "Night watch");
  planned.engagement.signals[0].sent = { round: 1, heard: ["Sentry"] };
  const live = beginEncounter(planned, prepare(planned, [], 3));
  const id = live.savedEncounters![0].id;
  for (const change of [
    createEncounter,
    copyEncounter,
    selectEncounter,
    renameEncounter,
    removeEncounter,
  ])
    assert.throws(() => change(live, id), /finish or cancel/i);
  assert.equal(selectEncounter(cancelEncounter(live), id).scene.name, "Gate");
  const done = finishEncounter(live, {
    beforeInitiative: true,
    outcome: "Negotiation",
    overcome: ["Sentry"],
    xp: 20,
  });
  assert.equal(done.aftermath.history[0].name, "Night watch");
  assert.deepEqual(
    done.aftermath.history[0].arrivals.map((a) => a.name),
    ["Sentry"],
  );
  assert.equal(done.battle, undefined);
  assert.equal(done.original, undefined);
  assert.deepEqual(done.scene, planned.scene);
  assert.deepEqual(done.slots, planned.slots);
  assert.equal(done.engagement.signals[0].sent, undefined);
  assert.equal(done.engagement.target, "Sentry");
  assert.deepEqual(selectEncounter(done, id).aftermath, done.aftermath);
});

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42638";
const { server } = await import("../apps/api/server.ts");

async function account(username: string) {
  const browser = client(server, "127.0.0.1:42638");
  const response = await browser.send("register", {
    username,
    password: "a test gm password",
  });
  assert.equal(response.status, 200);
  return browser;
}

test("Private plans persist across reads and undo without exposing retired seats or inactive scenes", async () => {
  const gm = await account("PlansGM");
  const player = await account("PlansPlayer");
  const { id, invite } = (
    await gm.send("campaign", { action: "create", name: "Watch", level: 5 })
  ).body.managed[0];
  const actor = await restoreCharacter(player);
  await player.send("campaign", { action: "join", invite });
  const member = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member });
  const choose = (actor: string | null) =>
    player.send("campaign", { action: "choose", id, actor });
  assert.equal((await choose(actor)).status, 200);
  const read = async () =>
    (await gm.send("gm-session", { id, action: "read" })).body;
  const save = (revision: number, state: GmState) =>
    gm.send("gm-session", {
      id,
      action: "save",
      reason: "Update plans",
      revision,
      state,
    });
  const initial = await read();
  const seat = initial.party[0].id;
  let first = editSlot(gate(), seat, { hp: 8, ac: 20 });
  first = editSlot(first, "Hound", {
    minion: { controller: seat, bond: "Companion" },
  });
  first.engagement.initiator = seat;
  first.engagement.groups.push({
    id: "g",
    name: "Watch",
    members: ["Sentry"],
    order: orderSchema.parse({ kind: "ally", ref: seat }),
  });
  first.engagement.signals.push({
    id: "horn",
    name: "Horn",
    sender: seat,
    cut: false,
    sent: { round: 1, heard: [seat, "Hound"] },
  });
  const next = createEncounter(first, "Dock");
  const hidden = next.savedEncounters![0];
  Object.assign(hidden, {
    lineup: [[seat, actor]],
    battle: { id: "fake" },
    announcements: ["Spoiler"],
    guests: [{ id: actor }],
  });
  Object.assign(hidden.slots[0], {
    backstory: "private",
    stats: { hp: 80 },
    actor,
  });
  const saveResult = await save(0, next);
  assert.equal(saveResult.status, 200, saveResult.body.error);
  assert.deepEqual(await read(), saveResult.body);
  assert.doesNotMatch(
    JSON.stringify(saveResult.body),
    new RegExp(actor + "|fake|Spoiler|private"),
  );
  assert.equal((await save(0, next)).status, 409);
  for (const action of ["read", "save", "undo"]) {
    const denied = await player.send("gm-session", {
      action,
      id,
      revision: 1,
      state: next,
      reason: "Edit plans",
    });
    assert.equal(denied.status, 403);
    assert.doesNotMatch(JSON.stringify(denied.body), /Watch the bell/);
  }
  const alias = {
    ...next,
    guests: [{ id: seat, name: "Other guest", level: 3 }],
  };
  assert.equal((await save(1, alias)).status, 400);
  const live = beginEncounter(next, prepare(next, initial.party, 5));
  const started = await save(1, live);
  assert.equal(started.status, 200, started.body.error);
  const oldPlan = selectEncounter(next, first.activeEncounter!);
  assert.equal(
    (await save(2, { ...oldPlan, battle: live.battle })).status,
    409,
  );
  assert.equal((await save(2, { ...live, savedEncounters: [] })).status, 409);
  const visible = await player.send("participation", {
    action: "read",
    id,
    actor,
  });
  assert.equal(visible.status, 200);
  assert.doesNotMatch(
    JSON.stringify(visible.body),
    /Watch the bell|Guard the bridge|Sentry|Hound|Gate|Dock|Spoiler/,
  );
  assert.equal((await choose(null)).status, 200);
  const undo = await gm.send("gm-session", { id, action: "undo", revision: 2 });
  assert.equal(undo.status, 200, undo.body.error);
  assert.doesNotMatch(JSON.stringify(undo.body.state), new RegExp(seat));
  const after = selectEncounter(undo.body.state, first.activeEncounter!);
  assert.equal(after.engagement.groups[0].order.kind, "none");
  assert.equal(after.engagement.signals[1].cut, true);
  assert.deepEqual(after.engagement.signals[1].sent?.heard, ["Hound"]);
  assert.equal(after.slots.find((s) => s.id === "Hound")!.absent, true);
  assert.equal((await choose(actor)).status, 200);
  const fresh = await read();
  assert.notEqual(fresh.party[0].id, seat);
  const restored = await save(3, oldPlan);
  assert.equal(restored.status, 200, restored.body.error);
  assert.doesNotMatch(JSON.stringify(restored.body.state), new RegExp(seat));
  assert.equal(
    prepare(restored.body.state, fresh.party, 5).deployable[0].id,
    fresh.party[0].id,
  );
  const back = await gm.send("gm-session", { id, action: "undo", revision: 4 });
  assert.equal(back.body.state.scene.name, "Dock");
  assert.deepEqual((await read()).state, back.body.state);
});
