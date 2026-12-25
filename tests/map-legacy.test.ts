import { archiveExample } from "./legacy-map-fixture.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { gmSession, setupGmSessions } from "../apps/api/gm-session.ts";
import { campaignMap, setupMaps, type MapLibrary } from "../apps/api/maps.ts";
import { splitLegacy, legacySource } from "../apps/api/map-legacy.ts";
import { validateDesign } from "../apps/api/map-schema.ts";

import { bank } from "./bank-fixture.ts";

test("Recover the old cast", (t) => {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const user = new Accounts(root).google("legacy", "legacy@example.invalid");
  setupCampaigns(root);
  setupGmSessions(root);
  setupMaps(root);
  const store = root.forOwner(user.id);
  const create = () =>
    changeCampaign(store, {
      action: "create",
      name: "Archive",
      level: 5,
    }).managed.find((c) => c.id !== skip)!.id;
  let skip = "";
  const id = create();
  skip = id;
  const other = create();
  const original = archiveExample([]);
  delete original.groundLayer;
  delete original.tokens[0].seat;
  original.tokens[1].npc = "missing";
  const { design, placements } = splitLegacy(original);
  assert.deepEqual(design.tokens, []);
  assert.deepEqual(placements, original.tokens);
  assert.equal(design.groundLayer, placements[0].layer);
  assert.throws(() => validateDesign(original), /encounter/i);
  const map = crypto.randomUUID();
  store.db
    .prepare("INSERT INTO campaign_maps VALUES(?,?,3,?,?)")
    .run(map, id, original.name, JSON.stringify(original));
  setupMaps(root);
  setupMaps(root);
  const maps = (action: string, fields: object = {}) =>
    campaignMap(store, { id, action, ...fields }) as MapLibrary;
  const data = maps("library");
  assert.equal(data.legacy.length, 1);
  assert.equal(data.maps[0].revision, 4);
  const source = data.legacy[0];
  const recovered = legacySource(store, id, source).plan;
  assert.deepEqual(recovered, original);
  assert.throws(() => maps("inspectLegacy", { id: other, source }));
  for (let i = 0; i < 2; i++)
    maps("recoverDraft", { map, revision: 3, plan: original });
  assert.equal(new Set(maps("library").legacy.map((r) => r.id)).size, 3);
  const b = bank();
  const session = (op: object) => gmSession(store, op, () => {});
  session({
    id,
    action: "save",
    state: b.state,
    reason: "Prepare",
    revision: 0,
  });
  const save = (links: (string | null)[], revision = 1) =>
    session({
      id,
      action: "saveSetup",
      plan: b.shifts[2],
      revision,
      setup: null,
      importFrom: { source, links },
    });
  assert.throws(() => save([null, "one", "one"]), /only once/);
  assert.throws(() => save([null, "one"]), /each/);
  assert.equal(maps("library").locations.length, 0);
  save([null, "one", "two"]);
  const result = save([null, "one", "two"], 2);
  assert.equal(result.state.slots[0].reserve, false);
  assert.equal(result.state.slots[1].reserve, true);
  const setup = campaignMap(store, {
    id,
    action: "readSetup",
    plan: b.shifts[2],
  });
  assert.ok(setup && "placements" in setup);
  assert.deepEqual(
    setup.placements.map((p) => p.alias),
    placements.slice(1).map((p) => p.name),
  );
  assert.equal(maps("library").locations.length, 1);
});
