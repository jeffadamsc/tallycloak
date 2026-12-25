import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { setupGmSessions } from "../apps/api/gm-session.ts";
import {
  campaignMap,
  setupMaps,
  type MapLibrary,
  type PlayerMapState,
} from "../apps/api/maps.ts";
import { archiveExample } from "../apps/web/map-editor-tools.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

function open(file: string) {
  const root = new Store(file);
  const user = new Accounts(root).google(
    "map-upgrade",
    "visit@example.invalid",
  );
  setupCampaigns(root);
  setupGmSessions(root);
  return root.forOwner(user.id);
}
function campaign(store: Store) {
  const {
    managed: [{ id }],
  } = changeCampaign(store, { action: "create", name: "Bank", level: 5 });
  changeCampaign(store, { id, action: "play" });
  const actor = store.create(rangerSample(), "").id;
  changeCampaign(store, { id, actor, action: "choose" });
  const seat = String(
    store.db.prepare("SELECT id FROM encounter_seats").get()!.id,
  );
  return { id, actor, seat };
}
test("Upgrade a paused archive twice", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "upgrade-"));
  const file = join(dir, "bank.sqlite");
  let store = open(file);
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const { id, actor, seat } = campaign(store);
  const plan = archiveExample([{ id: seat, name: "Visitor" }]);
  plan.tokens[1].npc = "guard";
  const oldRun = {
    plan,
    checks: [
      {
        id: crypto.randomUUID(),
        token: plan.tokens[0].id,
        skill: "Perception",
        die: 14,
        total: 20,
        matches: [],
      },
    ],
  };
  store.db.exec(
    "CREATE TABLE map_sessions(campaign TEXT PRIMARY KEY, revision INTEGER, paused INTEGER, run TEXT); CREATE TABLE map_observations(seat TEXT PRIMARY KEY,campaign TEXT,nonce TEXT,memory TEXT)",
  );
  store.db
    .prepare("INSERT INTO map_sessions VALUES(?,7,1,?)")
    .run(id, JSON.stringify(oldRun));
  store.db
    .prepare("INSERT INTO map_observations VALUES(?,?,?,?)")
    .run(
      seat,
      id,
      "old",
      JSON.stringify({ [plan.tokens[0].layer]: { "7,4": { floor: "wood" } } }),
    );
  for (let i = 0; i < 2; i++) {
    store.close();
    store = open(file);
    setupMaps(store);
  }
  const restored = campaignMap(store, { action: "library", id }) as MapLibrary;
  assert.equal(
    store.db.prepare("SELECT count(*) AS n FROM map_instances").get()!.n,
    1,
  );
  assert.equal(restored.paused, true);
  assert.deepEqual(restored.run, JSON.parse(JSON.stringify(oldRun)));
  campaignMap(store, { action: "resume", id, revision: 7 });
  const result = campaignMap(store, {
    id,
    actor,
    action: "view",
  }) as PlayerMapState;
  assert.deepEqual(result.view?.tiles["7,4"], { floor: "wood", shadow: true });
});

test("Two branches, one party", (t) => {
  const store = open(":memory:");
  t.after(() => store.close());
  setupMaps(store);
  const { id, actor, seat } = campaign(store);
  const call = (action: string, fields: object = {}) =>
    campaignMap(store, { id, action, ...fields });
  const library = () => call("library") as MapLibrary;
  const view = () => call("view", { actor }) as PlayerMapState;
  const plan = archiveExample([]);
  plan.tokens = [];
  const map = (call("save", { revision: 0, plan }) as MapLibrary).maps[0].id;
  const create = (name: string) =>
    (call("createInstance", { name, map, revision: 1 }) as { id: string }).id;
  const a = create("North"),
    b = create("South");
  const show = (instance: string) =>
    call("showInstance", {
      instance,
      revision: library().locations.find((l) => l.id === instance)!.revision,
      visit: library().visit,
    });
  const place = () =>
    call("order", {
      revision: library().revision,
      order: {
        action: "placePlayer",
        seat,
        to: { layer: plan.layers[1].id, x: 3.5, y: 4.5 },
      },
    });
  const play = (stamp: string) =>
    call("play", { actor, stamp, move: { action: "interact", x: 4, y: 4 } });
  show(a);
  place();
  play(view().stamp);
  play(view().stamp);
  const prior = view();
  assert.equal(prior.view?.tiles["7,4"].shadow, true);
  call("inspectInstance", { instance: b });
  assert.equal(view().stamp, prior.stamp);
  call("delete", { map, revision: 1 });
  show(b);
  place();
  assert.equal(view().view?.tiles["7,4"], undefined);
  show(a);
  assert.deepEqual(view().view, prior.view);
  assert.throws(() => play(prior.stamp), /changed/);
  const other = changeCampaign(store, {
    action: "create",
    name: "Other",
    level: 5,
  }).managed.find((c) => c.name === "Other")!.id;
  assert.throws(
    () => call("inspectInstance", { id: other, instance: a }),
    /unavailable/,
  );
  const next = store.create(rangerSample(), "").id;
  changeCampaign(store, { id, action: "choose", actor: next });
  assert.equal((call("view", { actor: next }) as PlayerMapState).view, null);
});
