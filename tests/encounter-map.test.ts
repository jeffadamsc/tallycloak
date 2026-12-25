import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { setupGmSessions, gmSession } from "../apps/api/gm-session.ts";
import { campaignMap, setupMaps, type MapLibrary } from "../apps/api/maps.ts";
import {
  copyEncounter,
  createEncounter,
  selectEncounter,
} from "../packages/domain/encounter-book.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import { planSlot } from "../packages/domain/gm-session.ts";
import { blankMap } from "../apps/web/map-editor-tools.ts";
import type { MapInstance } from "../packages/domain/maps.ts";
test("Copy a night shift", (t) => {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const account = new Accounts(root).google("bank", "bank@example.invalid");
  setupCampaigns(root);
  setupGmSessions(root);
  setupMaps(root);
  const store = root.forOwner(account.id);
  const {
    managed: [{ id }],
  } = changeCampaign(store, { action: "create", name: "Bank", level: 4 });
  const session = (op: object) => gmSession(store, { id, ...op }, () => {});
  const map = (action: string, fields: object = {}) =>
    campaignMap(store, { action, id, ...fields });
  const design = (map("save", { plan: blankMap(), revision: 0 }) as MapLibrary)
    .maps[0];
  const instance = map("createInstance", {
    map: design.id,
    name: "Lobby",
    revision: 1,
  }) as MapInstance;
  const state = createEncounter(session({ action: "read" }).state, "Night");
  const plan = state.activeEncounter!;
  state.npcs = [createNpc("guard", 3, "guard", "Guard")];
  state.slots = [planSlot({ id: "guard" })];
  session({ action: "save", revision: 0, state, reason: "start" });
  const at = { x: 2, y: 2, layer: instance.run.plan.layers[0].id };
  const npc = { id: "a", kind: "npc", participant: "guard", at };
  const setup = {
    instance: instance.id,
    placements: [npc, { id: "b", kind: "entry", at }],
    changes: [],
  };
  const save = {
    action: "saveSetup",
    revision: 1,
    plan,
    setup,
    reserveEdits: [{ participant: "guard", reserve: true }],
  };
  for (const bad of [
    { instance: crypto.randomUUID() },
    { placements: [npc, { ...npc, id: "c" }] },
    { placements: [{ ...npc, kind: "seat" }] },
  ])
    assert.throws(() => session({ ...save, setup: { ...setup, ...bad } }));
  const saved = session(save);
  assert.equal(saved.state.slots[0].reserve, true);
  assert.throws(() => session(save), /changed/);
  const copy = copyEncounter(saved.state, "Repeat");
  session({ action: "save", revision: 2, state: copy, reason: "copy" });
  const read = (plan: string) => map("readSetup", { plan });
  assert.deepEqual(read(copy.activeEncounter!), setup);
  const revised = session({
    ...save,
    plan: copy.activeEncounter,
    revision: 3,
    setup: { ...setup, placements: [] },
  });
  assert.deepEqual(read(plan), setup);
  assert.notEqual(
    selectEncounter(revised.state, plan).mapSetupId,
    revised.state.mapSetupId,
  );
  assert.equal(createEncounter(revised.state, "Later").mapSetupId, undefined);
  session({ action: "undo", revision: 4 });
  assert.deepEqual(read(copy.activeEncounter!), setup);
});
