import type { PlayerMapState } from "../apps/api/maps.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { setupGmSessions, gmSession } from "../apps/api/gm-session.ts";
import { campaignMap, setupMaps, type MapLibrary } from "../apps/api/maps.ts";
import { bank } from "./bank-fixture.ts";
import { selectEncounter } from "../packages/domain/encounter-book.ts";
import type { MapInstance } from "../packages/domain/maps.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
test("Retry after players open the vault", (t) => {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const accounts = new Accounts(root);
  const gm = root.forOwner(accounts.google("bank", "gm@example.invalid").id);
  const other = root.forOwner(
    accounts.google("customer", "visitor@example.invalid").id,
  );
  setupCampaigns(root);
  setupGmSessions(root);
  setupMaps(root);
  const {
    managed: [{ id }],
  } = changeCampaign(gm, { action: "create", name: "Bank", level: 5 });
  const { state, setup, shifts, location } = bank();
  const call = (action: string, extra: object = {}) =>
    campaignMap(gm, { id, action, ...extra });
  const library = () => call("library") as MapLibrary;
  const session = (op: object) => gmSession(gm, { id, ...op }, () => {});
  const design = (
    call("save", { revision: 0, plan: location.run.plan }) as MapLibrary
  ).maps[0];
  const instance = (
    call("createInstance", {
      revision: 1,
      map: design.id,
      name: "Night bank",
    }) as MapInstance
  ).id;
  call("showInstance", { instance, revision: 1, visit: 0 });
  const plan = shifts[1];
  session({
    action: "save",
    revision: 0,
    state: selectEncounter(state, plan),
    reason: "Night",
  });
  const night = setup(1);
  night.instance = instance;
  night.placements = night.placements.filter((p) => p.kind !== "seat");
  session({ action: "saveSetup", revision: 1, setup: night, plan });
  const draft = {
    id,
    instance,
    visit: library().visit,
    gmRevision: 2,
    instanceRevision: library().revision,
    command: { plan, action: "start" },
    requestId: crypto.randomUUID(),
  };
  const preview = () => call("previewTransition", draft) as { review: string };
  const confirm = (review: string) => ({
    action: "confirmTransition",
    ...draft,
    review,
  });
  const stale = confirm(preview().review);
  assert.throws(() => campaignMap(other, stale), /GM/);
  assert.equal(library().run!.plan.tokens.length, 0);
  changeCampaign(gm, { id, action: "play" });
  const actor = gm.create(rangerSample(), "").id;
  changeCampaign(gm, { id, action: "choose", actor });
  assert.throws(() => campaignMap(gm, stale), /changed/);
  const op = confirm(preview().review);
  const receipt = campaignMap(gm, op);
  const active = library();
  assert.equal(
    active.run!.plan.layers[0].looks[0].tiles["8,4"].object!.locked,
    true,
  );
  const token = active.run!.plan.tokens.find((t) => t.npc)!;
  assert.throws(() =>
    call("order", {
      revision: active.revision,
      order: { action: "withdraw", token: token.id },
    }),
  );
  assert.throws(() => session({ action: "undo", revision: 2 }));
  call("order", {
    revision: active.revision,
    order: { action: "unlock", layer: token.layer, x: 8, y: 4 },
  });
  const after = library();
  assert.deepEqual(campaignMap(gm, op), receipt);
  assert.equal(library().revision, after.revision);
  assert.equal(
    library().run!.plan.layers[0].looks[0].tiles["8,4"].object!.locked,
    false,
  );
  assert.throws(
    () => campaignMap(gm, { ...op, command: { plan, action: "suspend" } }),
    /changed/,
  );
  assert.throws(
    () => campaignMap(gm, { ...op, requestId: crypto.randomUUID() }),
    /changed/,
  );
  assert.throws(() => call("finish", { revision: after.revision }));
  const stage = {
    action: "stageLocation",
    id,
    revision: 2,
    instance,
    instanceRevision: after.revision,
    selected: ["guard"],
  };
  assert.throws(() => gmSession(other, stage, () => {}), /GM/);
  assert.throws(() => session({ ...stage, instanceRevision: 1 }), /changed/);
  assert.throws(() => session({ ...stage, selected: ["one"] }), /available/);
  const started = session(stage);
  assert.equal(started.state.battleSource?.instance, instance);
  assert.throws(() => session({ ...stage, revision: 2 }), /changed/);
  assert.throws(
    () =>
      session({
        action: "save",
        revision: 3,
        state: { ...started.state, battleSource: undefined },
        reason: "forget",
      }),
    /source/,
  );
  assert.throws(
    () =>
      session({
        action: "save",
        revision: 3,
        state: {
          ...started.state,
          battleSource: {
            ...started.state.battleSource,
            instance: crypto.randomUUID(),
          },
        },
        reason: "change",
      }),
    /source/,
  );
  call("order", {
    revision: after.revision,
    order: {
      action: "place",
      token: token.id,
      to: { layer: token.layer, x: 2.5, y: 6.5 },
    },
  });
  const afterMove = library();
  const east = call("createInstance", {
    map: design.id,
    name: "Elsewhere",
    revision: 1,
  }) as MapInstance;
  call("showInstance", {
    instance: east.id,
    revision: east.revision,
    visit: afterMove.visit,
  });
  assert.equal(
    session({ action: "undo", revision: 3 }).state.battle,
    undefined,
  );
  const afterUndo = call("inspectInstance", { instance }) as MapInstance;
  assert.deepEqual(afterUndo.run, afterMove.run);
  assert.equal(library().current, east.id);
});

test("Rebinding a seat through an encounter invalidates an old view even in the same room", (t) => {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const gm = root.forOwner(
    new Accounts(root).google("visit", "visit@example.invalid").id,
  );
  setupCampaigns(root);
  setupGmSessions(root);
  setupMaps(root);
  const {
    managed: [{ id }],
  } = changeCampaign(gm, { action: "create", name: "Check", level: 5 });
  changeCampaign(gm, { id, action: "play" });
  const actor = gm.create(rangerSample(), "").id;
  changeCampaign(gm, { id, actor, action: "choose" });
  const call = (action: string, extra: object = {}) =>
    campaignMap(gm, { id, action, ...extra });
  const b = bank(),
    plan = b.shifts[2];
  const {
    maps: [design],
    party: [{ id: seat }],
  } = call("save", { revision: 0, plan: b.location.run.plan }) as MapLibrary;
  const first = call("start", { map: design.id, revision: 1 }) as MapLibrary;
  const at = b.at(4);
  const live = call("order", {
    revision: first.revision,
    order: { action: "placePlayer", to: at, seat },
  }) as MapLibrary;
  const view = () => call("view", { actor }) as PlayerMapState;
  const before = view();
  const instance = live.current!;
  const cleared = call("order", {
    revision: live.revision,
    order: { action: "assign", seat: "", token: live.run!.plan.tokens[0].id },
  }) as MapLibrary;
  assert.equal(view().view, null);
  gmSession(
    gm,
    { id, action: "save", revision: 0, state: b.state, reason: "Heist" },
    () => {},
  );
  gmSession(
    gm,
    {
      id,
      action: "saveSetup",
      plan,
      revision: 1,
      setup: {
        instance,
        placements: [{ id: "entry", kind: "seat", participant: seat, at }],
        changes: [],
      },
    },
    () => {},
  );
  const request = {
    gmRevision: 2,
    instance,
    instanceRevision: cleared.revision,
    visit: cleared.visit,
    requestId: crypto.randomUUID(),
    command: { action: "start", plan },
  };
  const { review } = call("previewTransition", request) as { review: string };
  call("confirmTransition", { ...request, review });
  assert.deepEqual(view().view, before.view);
  assert.notEqual(view().stamp, before.stamp);
  assert.throws(
    () =>
      call("play", {
        actor,
        stamp: before.stamp,
        move: { action: "check", request: crypto.randomUUID() },
      }),
    /changed/,
  );
});
