import { type Battle } from "../packages/domain/battle.ts";
import { northGate } from "../packages/domain/engagement.ts";
import {
  beginEncounter,
  engagementPlan,
  mergeThreat,
  prepare,
} from "../packages/domain/encounter-plan.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import {
  setInitiative,
  advancePhase,
  beginInitiative,
} from "../packages/domain/initiative.ts";
import {
  declareAction,
  resolveAction,
  interrupt,
  cardAction,
} from "../packages/domain/combat.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, restoreCharacter } from "./http-fixture.ts";
process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42601";
const { server } = await import("../apps/api/server.ts");

async function account(username: string) {
  const browser = client(server, "127.0.0.1:42601");
  const response = await browser.send("register", {
    username,
    password: "a test gm password",
  });
  assert.equal(response.status, 200);
  return browser;
}
test("Only the GM can load or change the private encounter, even with an approved seat", async () => {
  const gm = await account("GMConsole"),
    player = await account("PlayerConsole");
  const {
    body: {
      managed: [{ id, invite }],
    },
  } = await gm.send("campaign", { action: "create", name: "Gate", level: 5 });
  await player.send("campaign", { action: "join", invite });
  const member = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member });
  const read = { action: "read", id };
  const initial = await gm.send("gm-session", read);
  assert.equal(initial.status, 200, initial.body.error);
  const { revision, state, undo } = initial.body;
  assert.equal(revision, 0);
  assert.equal(undo, null);
  assert.deepEqual(state.npcs, []);
  const save = {
    action: "save",
    id,
    revision,
    reason: "Place sentry",
    state: { ...state, scene: { ...state.scene, secret: "Captive" } },
  };
  const back = { action: "undo", id, revision: 1 };
  for (const cmd of [read, save, back]) {
    const result = await player.send("gm-session", cmd);
    assert.equal(result.status, 403);
    assert.doesNotMatch(JSON.stringify(result.body), /Captive/);
  }
  assert.equal(
    (await gm.send("gm-session", read, { "x-tallycloak-player": "wrong" }))
      .status,
    401,
  );
  const changed = await gm.send("gm-session", save);
  assert.equal(changed.status, 200, changed.body.error);
  assert.equal(changed.body.revision, 1);
  assert.equal(changed.body.undo, "Place sentry");
  assert.equal(changed.body.state.scene.secret, "Captive");
  assert.deepEqual((await gm.send("gm-session", read)).body, changed.body);
  assert.equal((await gm.send("gm-session", save)).status, 409);
  assert.equal(
    (
      await gm.send("gm-session", {
        ...save,
        revision: 1,
        state: { ...state, npcs: [{}] },
      })
    ).status,
    400,
  );
  const undone = await gm.send("gm-session", back);
  assert.equal(undone.status, 200);
  assert.deepEqual(undone.body.state, state);
  assert.equal(undone.body.revision, 2);
  assert.equal(undone.body.undo, null);
  assert.equal((await gm.send("gm-session", back)).status, 409);
  assert.equal(
    (await gm.send("gm-session", { ...back, revision: 2 })).status,
    400,
  );
});
test("New combatants require current seats and a reselected character cannot join twice", async () => {
  const gm = await account("GMSeats");
  const {
    body: {
      managed: [{ id }],
    },
  } = await gm.send("campaign", { action: "create", name: "Gate", level: 5 });
  const actor = await restoreCharacter(gm);
  const second = await restoreCharacter(gm);
  await gm.send("campaign", { action: "play", id });
  const read = async () =>
    (await gm.send("gm-session", { id, action: "read" })).body;
  const choose = async (actor: string | null) => {
    await gm.send("campaign", { action: "choose", id, actor });
    return read();
  };
  const save = (revision: number, state: ReturnType<typeof emptySession>) =>
    gm.send("gm-session", {
      id,
      action: "save",
      revision,
      state,
      reason: "Update participants",
    });
  const original = await choose(actor);
  const plan = emptySession();
  plan.guests.push({ id: crypto.randomUUID(), name: "Mira Ashfall", level: 5 });
  const stale = beginEncounter(plan, prepare(plan, original.party, 5));
  await choose(null);
  assert.equal((await save(0, stale)).status, 409);
  assert.equal((await read()).undo, null);
  const live = await choose(actor);
  const started = beginEncounter(plan, prepare(plan, live.party, 5));
  const battle = started.battle!;
  battle.phase = "act";
  battle.order = battle.fighters.map((f) => f.id);
  battle.current = battle.order[0];
  assert.equal((await save(0, started)).status, 200);
  const other = await choose(second);
  const reinforcement = beginEncounter(
    started,
    prepare(started, other.party, 5),
  );
  const reselected = await choose(actor);
  assert.equal((await save(1, reinforcement)).status, 409);
  // Even if submitted by a stale client, the original seat and the new
  // selection of the same character must never both enter the encounter.
  const duplicate = beginEncounter(
    started,
    prepare(
      started,
      [{ ...reselected.party[0], alreadyFighting: undefined }],
      5,
    ),
  );
  assert.equal((await save(1, duplicate)).status, 409);
  const current = prepare(started, reselected.party, 5);
  assert.equal(mergeThreat(started, current)!.pcs, 2);
  assert.equal(beginEncounter(started, current).battle!.fighters.length, 2);
  const historical = await save(1, {
    ...started,
    announcements: ["At the gate"],
  });
  assert.equal(historical.status, 200, historical.body.error);
  assert.deepEqual(historical.body.state.battle.order, battle.order);
  assert.doesNotMatch(
    JSON.stringify(historical.body),
    new RegExp(actor + "|" + second),
  );
  assert.equal(
    (await gm.send("gm-session", { id, action: "undo", revision: 2 })).status,
    200,
  );
  assert.equal((await save(3, duplicate)).status, 409);
  // Another character with the same name and level remains a distinct PC.
  const fresh = await choose(second);
  const merged = beginEncounter(started, prepare(started, fresh.party, 5));
  assert.equal((await save(3, merged)).status, 200);
  assert.equal((await read()).state.battle.fighters.length, 3);
  assert.equal(
    (
      await save(4, {
        ...stale,
        battle: { ...stale.battle!, fighters: [battle.fighters[0]] },
      })
    ).status,
    409,
  );
});

test("Multi-step undo retains the correct previous decisions and is campaign scoped", async () => {
  const gm = await account("GMHistory");
  for (const name of ["Gate", "Inn"])
    await gm.send("campaign", { action: "create", name, level: 1 });
  const [{ id }, { id: other }] = (await gm.send("campaigns")).body.managed;
  const read = { action: "read", id };
  let data = (await gm.send("gm-session", read)).body;
  for (let i = 1; i <= 22; i++) {
    const reply = await gm.send("gm-session", {
      action: "save",
      id,
      revision: data.revision,
      reason: "Step " + i,
      state: { ...data.state, partyLevel: i % 20 },
    });
    assert.equal(reply.status, 200, reply.body.error);
    data = reply.body;
  }
  assert.equal(
    (await gm.send("gm-session", { ...read, id: other })).body.revision,
    0,
  );
  for (let i = 22; i >= 3; i--) {
    assert.equal(data.undo, "Step " + i);
    data = (
      await gm.send("gm-session", {
        action: "undo",
        id,
        revision: data.revision,
      })
    ).body;
  }
  assert.equal(data.undo, null);
  assert.equal(data.state.partyLevel, 2);
});

test("An oversized GM record rolls back its undo entry and can be retried at the same revision", async () => {
  const gm = await account("GMSize");
  const {
    body: {
      managed: [{ id }],
    },
  } = await gm.send("campaign", { action: "create", name: "Inn", level: 5 });
  const reply = await gm.send("gm-session", { id, action: "read" });
  const state = reply.body.state;
  const slots = Array.from({ length: 500 }, (_, i) => ({
    id: String(i),
    reason: "語".repeat(500),
    position: "語".repeat(500),
    batch: "語".repeat(500),
    exclusive: "語".repeat(500),
  }));
  const save = { id, action: "save", reason: "Over capacity", revision: 0 };
  const bad = await gm.send("gm-session", {
    ...save,
    state: {
      ...state,
      slots,
      announcements: Array(100).fill("語".repeat(500)),
    },
  });
  assert.equal(bad.status, 400);
  assert.match(bad.body.error, /storage is full/);
  assert.deepEqual(
    (await gm.send("gm-session", { id, action: "read" })).body,
    reply.body,
  );
  assert.equal((await gm.send("gm-session", { ...save, state })).status, 200);
});

test("A north gate Strike and interrupt survive reload, with one application and a reversible knockout", async () => {
  const gm = await account("GateInterrupt");
  const {
    body: {
      managed: [{ id }],
    },
  } = await gm.send("campaign", { action: "create", name: "Gate", level: 5 });
  const pc = { id: "p", name: "Rogue", level: 5 };
  const state = emptySession();
  state.guests.push(pc);
  const { value, npcs } = northGate(state.engagement, [], pc.id);
  value.signals[0].cut = true;
  state.engagement = value;
  state.npcs = npcs;
  state.slots = [planSlot({ id: pc.id, hp: 14, ac: 20 })];
  const { projected, preview } = engagementPlan(state, [], 5);
  const session = beginEncounter(projected, preview);
  let b = session.battle!;
  const [mara, partner] = npcs;
  for (const [i, actor] of [mara.id, partner.id, pc.id].entries())
    b = setInitiative(b, actor, {
      skill: "Perception",
      total: 25 - i,
      reaction: true,
    });
  b = advancePhase(beginInitiative(b));
  b = declareAction(b, {
    action: cardAction(b.fighters.find((f) => f.id === mara.id)!, 0),
    targets: [{ id: "p", face: 18 }],
    rolled: 10,
  });
  assert.equal(b.pending!.results[0].damage, 20);
  const before = interrupt(b, {
    actor: "p",
    mode: "Reaction",
    input: {
      action: {
        kind: "Special",
        name: "Warn ally",
        effect: "Signal",
        cost: "reaction",
      },
      targets: [],
    },
  });
  const paused = { ...before, paused: true };
  const save = (battle: Battle, revision: number) =>
    gm.send("gm-session", {
      action: "save",
      revision,
      id,
      state: { ...session, battle },
      reason: "Combat",
    });
  const first = await save(paused, 0);
  assert.equal(first.status, 200, first.body.error);
  const loaded = (await gm.send("gm-session", { action: "read", id })).body;
  const resumed: Battle = loaded.state.battle;
  assert.throws(() => resolveAction(resumed));
  const unpaused = resolveAction({ ...resumed, paused: false });
  assert.equal(unpaused.pending!.results[0].damage, 20);
  const knockedOut = resolveAction(unpaused);
  const hero = knockedOut.fighters.find((f) => f.id === "p")!;
  assert.equal(hero.hp, 0);
  assert.equal(hero.effects.find((e) => e.label === "Dying")?.value, 2);
  assert.equal(knockedOut.order[0], pc.id);
  assert.equal(knockedOut.current, mara.id);
  const result = await save(knockedOut, 1);
  assert.equal(result.status, 200, result.body.error);
  assert.equal((await save(knockedOut, 1)).status, 409);
  const undo = await gm.send("gm-session", { action: "undo", id, revision: 2 });
  assert.deepEqual(undo.body.state, loaded.state);
});
