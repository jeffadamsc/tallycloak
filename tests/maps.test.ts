import { archiveExample } from "./legacy-map-fixture.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { gmSession, setupGmSessions } from "../apps/api/gm-session.ts";
import {
  campaignMap,
  setupMaps,
  type MapDraft,
  type MapLibrary,
  type PlayerMapState,
} from "../apps/api/maps.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, restoreCharacter } from "./http-fixture.ts";
import { validateMap } from "../apps/api/map-schema.ts";
import { blankMap, objectPreset } from "../apps/web/map-editor-tools.ts";
import type { MapPlan, MapRun } from "../packages/domain/maps.ts";
import {
  createNpc,
  npcSchema,
  npcArt,
  rebuildNpc,
} from "../packages/domain/npcs.ts";
import { stats } from "../packages/domain/engine.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42891";
const { server } = await import("../apps/api/server.ts");
async function account(username: string) {
  const c = client(server, "127.0.0.1:42891");
  assert.equal(
    (await c.send("register", { username, password: "test only compass" }))
      .status,
    200,
  );
  return c;
}

test("Map drafts enforce coordinate, destination, discovery, identity and size limits", () => {
  assert.deepEqual(validateMap(blankMap()).name, "New map");
  const check = (change: (p: MapPlan) => void) => {
    const p = archiveExample([]);
    change(p);
    assert.throws(() => validateMap(p));
  };
  check((p) => (p.layers[0].id = "constructor"));
  check((p) => p.layers.push(p.layers[1]));
  check((p) => (p.layers[0].active = "absent"));
  check((p) => (p.layers[1].looks[0].tiles["3,4"].object!.dc = undefined));
  check(
    (p) =>
      (p.layers[0].looks[0].tiles["13,4"].object!.destination!.layer =
        "missing"),
  );
  check(
    (p) => (p.layers[0].looks[0].tiles["13,4"].object!.destination = undefined),
  );
  check(
    (p) =>
      (p.layers[0].looks[0].tiles["1,1"] = {
        object: { ...objectPreset("door"), locked: true, open: true },
      }),
  );
  check((p) => (p.layers[1].looks[0].tiles["16,0"] = { floor: "sand" }));
  check((p) => (p.layers[1].looks[0].tiles["1.5,1"] = { floor: "stone" }));
  check((p) => (p.tokens[0].reserve = true));
  check((p) => (p.tokens[0].npc = "card"));
  check((p) => (p.tokens[1].npc = p.tokens[2].npc = "card"));
  check((p) => Object.assign(p.tokens[1], { art: "unknown" }));
  check((p) => (p.tokens[1].x = -1));
  check((p) => (p.tokens[1].x = p.width));
  check((p) => (p.name = "X".repeat(1024 * 1024)));
});

test("Autosave retries keep one design and cannot replace a newer edit or change live play", async () => {
  const gm = await account("MapBuilder");
  const other = await account("MapVisitor");
  const create = async (name: string) =>
    (
      await gm.send("campaign", { action: "create", name, level: 5 })
    ).body.managed.find((c: { name: string }) => c.name === name).id;
  const id = await create("Autosave");
  const map = crypto.randomUUID();
  const plan = blankMap();
  const request = { id, map, action: "autosave", revision: 0, plan };
  const save = (changes: object = {}) =>
    gm.send("maps", { ...request, ...changes });
  assert.equal((await other.send("maps", request)).status, 403);
  assert.equal((await save({ plan: { ...plan, width: 0 } })).status, 400);
  for (const broken of [
    { seat: "b".repeat(32), kind: "player" },
    { npc: "retired", kind: "npc" },
  ]) {
    const token = {
      ...broken,
      id: "missing",
      x: 1,
      y: 1,
      name: "Absent",
      layer: plan.layers[0].id,
      reserve: false,
    };
    assert.equal(
      (await save({ plan: { ...plan, tokens: [token] } })).status,
      422,
    );
  }
  assert.deepEqual((await save()).body, { map, revision: 1 });
  assert.deepEqual((await save()).body, { map, revision: 1 });
  assert.equal((await save({ id: await create("Separate") })).status, 409);
  const start = await gm.send("maps", {
    id,
    action: "start",
    map,
    revision: 1,
  });
  assert.equal(start.status, 200);
  const change = { revision: 1, plan: { ...plan, name: "Keep" } };
  assert.deepEqual((await save(change)).body, { map, revision: 2 });
  assert.deepEqual((await save(change)).body, { map, revision: 2 });
  assert.equal((await save({ revision: 1 })).status, 409);
  assert.equal((await save()).status, 409);
  const { body } = await gm.send("maps", { id, action: "library" });
  assert.deepEqual(body.maps, [{ id: map, name: "Keep", revision: 2 }]);
  assert.equal(body.run.plan.name, "New map");
  assert.equal(body.revision, start.body.revision);
});

test("Only the GM edits or runs a map. Seats see independent, durable observations and never receive the GM file", async () => {
  const gm = await account("MapGuide"),
    a = await account("MapScout"),
    b = await account("MapMage");
  const { id, invite } = (
    await gm.send("campaign", { action: "create", name: "Chart", level: 5 })
  ).body.managed[0];
  const actor = await restoreCharacter(a),
    second = await restoreCharacter(b);
  const read = { id, action: "view", actor },
    other = { ...read, actor: second };
  for (const [player, pc] of [
    [a, actor],
    [b, second],
  ] as const) {
    const pending = await player.send("campaign", { action: "join", invite });
    assert.equal(pending.status, 200);
    const member = (await gm.send("campaigns")).body.managed[0].members.find(
      (m: { active: boolean }) => !m.active,
    ).id;
    await gm.send("campaign", { id, action: "add", member });
    assert.equal(
      (await player.send("campaign", { id, action: "choose", actor: pc }))
        .status,
      200,
    );
  }
  const before = (await gm.send("gm-session", { id, action: "read" })).body;
  const sheet = (await a.send("view?id=" + actor)).body;
  const library = async () =>
    (await gm.send("maps", { id, action: "library" })).body;
  const asGM = async (op: object) => {
    const result = await gm.send("maps", { id, ...op });
    assert.equal(result.status, 200, JSON.stringify(result.body.error));
    return result.body;
  };
  const conflict = async (op: object) =>
    assert.equal((await gm.send("maps", { id, ...op })).status, 409);
  const view = async () => (await a.send("maps", read)).body;
  assert.deepEqual(await view(), { view: null, stamp: "", status: "waiting" });
  const party = (await library()).party;
  const plan = archiveExample(party);
  const [vault, hall] = plan.layers;
  const [scout, mage, , sentinel] = plan.tokens;
  mage.layer = vault.id;
  const save = { action: "save", plan: { ...plan, tokens: [] }, revision: 0 };
  for (const op of [
    save,
    { action: "library" },
    { action: "pause", revision: 0 },
    {
      action: "order",
      revision: 0,
      order: { action: "spawn", token: sentinel.id },
    },
  ])
    assert.equal((await a.send("maps", { id, ...op })).status, 403);
  assert.equal((await b.send("maps", read)).status, 409);
  assert.equal((await gm.send("maps", read)).status, 403);
  await conflict({ ...save, revision: 1 });
  const bogus = structuredClone(plan);
  bogus.tokens[0].seat = "a".repeat(32);
  await conflict({ ...save, plan: bogus });
  const {
    maps: [entry],
  } = await asGM(save);
  const map = entry.id;
  const edit = { action: "edit", map };
  assert.deepEqual((await asGM(edit)).plan, save.plan);
  const { id: another } = (
    await gm.send("campaign", { action: "create", name: "Elsewhere", level: 5 })
  ).body.managed[0];
  await conflict({ ...edit, id: another });
  const update = { ...save, map, revision: 1 };
  await asGM(update);
  await conflict(update);
  const start = { action: "start", map, revision: 2 };
  await conflict({ ...start, revision: 1 });
  const started = await asGM(start);
  await conflict(start);
  await conflict({ action: "pause", revision: 0 });
  const order = async (order: object) =>
    asGM({ action: "order", order, revision: (await library()).revision });
  await conflict({
    action: "order",
    revision: started.revision,
    order: { action: "assign", seat: "0".repeat(32), token: scout.id },
  });
  for (const t of [scout, mage])
    await order({ action: "placePlayer", seat: t.seat, to: t });
  scout.id = (await library()).run.plan.tokens[0].id;
  const initial = await view();
  const privateInfo =
    /Silver inscription|casts no shadow|Vault sentinel|Archivist|Pearl coffer|Flooded vault|Illusion broken|False wall|destination|matches|reserve|"dc"|seat|opaqueId/;
  assert.doesNotMatch(JSON.stringify(initial), privateInfo);
  assert.doesNotMatch(
    JSON.stringify(initial),
    new RegExp([actor, scout.id, scout.seat, hall.id].join("|")),
  );
  assert.equal(initial.view.tokens.length, 1);
  assert.equal(initial.view.tiles["5,4"], undefined);
  assert.equal(initial.view.tiles["3,4"].object, undefined);
  const viewB = async () => (await b.send("maps", other)).body;
  assert.equal((await viewB()).view.layer, vault.name);
  assert.doesNotMatch(JSON.stringify(await viewB()), /Vault sentinel/);
  assert.deepEqual(await view(), initial);
  const move = { action: "move", x: 3.5, y: 4.5, passage: "free" };
  const play = async (move: object, stamp?: string, status = 200) => {
    const r = await a.send("maps", {
      ...read,
      action: "play",
      stamp: stamp ?? (await view()).stamp,
      move,
    });
    assert.equal(r.status, status, JSON.stringify(r.body.error));
    return r.body;
  };
  await play({ ...move, x: 8.75 }, undefined, 400);
  await play({ action: "interact", x: 3, y: 4 }, undefined, 400);
  await play({ action: "check", skill: "Arcana" }, undefined, 400);
  const request = {
    action: "requestCheck",
    seat: scout.seat,
    area: scout,
    radius: 10,
    skill: "Arcana",
    secret: true,
  };
  await order(request);
  const first = (await view()).view.check;
  assert.equal((await viewB()).view.check, undefined);
  await order({ action: "cancelCheck", request: first.id });
  assert.equal((await view()).view.check.status, "cancelled");
  await play({ action: "check", request: first.id }, undefined, 400);
  await order(request);
  const pending = await view();
  const secret = { action: "check", request: pending.view.check.id };
  await play({ ...secret, die: 20 }, undefined, 400);
  const arcana = await play(secret);
  assert.equal(arcana.view.check.status, "rolled");
  assert.doesNotMatch(
    JSON.stringify(arcana),
    /"die"|"total"|"roll"|"matches"|success|failure/i,
  );
  assert.ok((await library()).run.checks[0].die >= 1);
  assert.equal((await library()).run.checks[0].matches.length, 0);
  await play(secret, pending.stamp, 409);
  await play(secret, undefined, 400);
  assert.equal((await library()).run.checks.length, 1);
  await order({
    action: "ruleCheck",
    request: secret.request,
    ruling: "You hear only waves.",
  });
  assert.equal((await view()).view.check.ruling, "You hear only waves.");
  assert.doesNotMatch(JSON.stringify(await viewB()), /waves/);
  await play(move, initial.stamp, 409);
  await order({ ...request, skill: "Perception", secret: false });
  const checked = await play({
    action: "check",
    request: (await view()).view.check.id,
    die: 17,
  });
  assert.equal(checked.roll.die, 17);
  assert.deepEqual((await view()).view.check.roll, checked.roll);
  assert.doesNotMatch(JSON.stringify(checked), privateInfo);
  assert.equal(
    checked.roll.total,
    checked.roll.die + stats(rangerSample(), "Perception").total!,
  );
  const run: MapRun = (await library()).run;
  const [check] = run.checks;
  assert.equal(check.name, "Mira Ashfall");
  assert.equal(check.matches[0].success, true);
  await order({
    action: "reveal",
    check: check.id,
    object: check.matches[0].object,
  });
  assert.match(JSON.stringify(await view()), /Silver inscription/);
  const moved = await play(move);
  assert.equal(moved.view.tokens[0].x, 3.5);
  const door = { action: "interact", x: 4, y: 4 };
  const open = await play(door);
  assert.equal(open.view.tiles["4,4"].object.open, true);
  assert.equal(open.view.tiles["7,4"].object.name, "Warden of the tide");
  assert.doesNotMatch(JSON.stringify(open), /low tide|destination/);
  await play(door);
  const remembered = await view();
  assert.equal(remembered.view.tiles["7,4"].shadow, true);
  const look = hall.looks[1];
  await order({ action: "look", layer: hall.id, look: look.id });
  const old = (await view()).view.tiles["7,4"];
  assert.deepEqual(old, remembered.view.tiles["7,4"]);
  assert.doesNotMatch(JSON.stringify(await view()), /Archivist/);
  await asGM({ action: "pause", revision: (await library()).revision });
  assert.equal((await view()).view, null);
  assert.equal((await view()).status, "paused");
  await play(move, remembered.stamp, 409);
  await conflict({
    action: "order",
    revision: (await library()).revision,
    order: { action: "withdraw", token: sentinel.id },
  });
  await asGM({ action: "resume", revision: (await library()).revision });
  assert.deepEqual((await view()).view.tiles["7,4"], old);
  const next = await restoreCharacter(a);
  await a.send("campaign", { id, action: "choose", actor: next });
  assert.equal((await a.send("maps", read)).status, 409);
  assert.equal(
    (await a.send("maps", { ...read, actor: next })).body.view,
    null,
  );
  assert.deepEqual((await asGM(edit)).plan.tokens, []);
  const newSeat = (await library()).party[0].id;
  await order({ action: "assign", token: scout.id, seat: newSeat });
  assert.equal(
    (await a.send("maps", { ...read, actor: next })).body.view.check,
    undefined,
  );
  assert.equal(
    (await a.send("maps", { ...read, actor: next })).body.view.tiles["7,4"],
    undefined,
  );
  await asGM({ action: "finish", revision: (await library()).revision });
  assert.equal((await viewB()).view, null);
  assert.equal((await library()).run, null);
  assert.equal(
    (await asGM(edit)).plan.layers[1].looks[0].tiles["3,4"].object.hidden,
    true,
  );
  await conflict({ action: "delete", map, revision: 1 });
  assert.deepEqual(
    (await asGM({ action: "delete", map, revision: 2 })).maps,
    [],
  );
  assert.equal(
    (await gm.send("gm-session", { id, action: "read" })).body.revision,
    before.revision,
  );
  assert.deepEqual((await a.send("view?id=" + actor)).body.state, sheet.state);
});

test("A saved map, live search and last observations survive a server restart. Resuming requires a fresh player view", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tally-map-"));
  const file = join(dir, "maps.sqlite");
  function open() {
    const root = new Store(file);
    const user = new Accounts(root).google("map-test", "solo@example.invalid");
    setupCampaigns(root);
    setupGmSessions(root);
    setupMaps(root);
    return root.forOwner(user.id);
  }
  let store = open();
  t.after(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const {
    managed: [{ id }],
  } = changeCampaign(store, { action: "create", name: "Harbour", level: 5 });
  changeCampaign(store, { id, action: "play" });
  const actor = store.create(rangerSample(), "").id;
  changeCampaign(store, { id, actor, action: "choose" });
  const gm = (action: string, fields: object = {}) =>
    campaignMap(store, { action, id, ...fields }) as MapLibrary;
  const view = () =>
    campaignMap(store, { action: "view", id, actor }) as PlayerMapState;
  const play = (stamp: string, move: object) =>
    campaignMap(store, {
      action: "play",
      id,
      actor,
      stamp,
      move,
    }) as PlayerMapState;
  const plan = archiveExample(gm("library").party);
  const saved = gm("save", { revision: 0, plan: { ...plan, tokens: [] } })
    .maps[0];
  const live = gm("start", { map: saved.id, revision: saved.revision });
  gm("order", {
    revision: live.revision,
    order: {
      action: "placePlayer",
      seat: plan.tokens[0].seat,
      to: plan.tokens[0],
    },
  });
  gm("order", {
    revision: gm("library").revision,
    order: {
      action: "requestCheck",
      seat: plan.tokens[0].seat,
      skill: "Perception",
      area: plan.tokens[0],
      radius: 10,
      secret: false,
    },
  });
  const search = { action: "check", request: view().view!.check!.id };
  const checked = play(view().stamp, search);
  const moved = play(checked.stamp, {
    action: "move",
    passage: "free",
    x: 3.5,
    y: 4.5,
  });
  const door = { action: "interact", x: 4, y: 4 };
  const opened = play(moved.stamp, door);
  const behind = play(opened.stamp, door);
  assert.equal(behind.view?.tiles["7,4"].shadow, true);
  const prior = gm("library");
  gm("pause", { revision: prior.revision });
  store.close();
  store = open();
  assert.equal(view().view, null);
  const restored = gm("library");
  assert.deepEqual(restored.maps, prior.maps);
  assert.deepEqual(restored.run, prior.run);
  assert.equal(restored.run?.checks[0].total, checked.roll?.total);
  gm("resume", { revision: restored.revision });
  assert.deepEqual(view().view, behind.view);
  assert.throws(() => play(behind.stamp, search), /changed/);
  const { revision, run } = gm("library");
  const token = run!.plan.tokens[0];
  const old = view();
  gm("order", {
    revision,
    order: { action: "assign", token: token.id, seat: "" },
  });
  assert.equal(view().view, null);
  gm("order", {
    revision: revision + 1,
    order: { action: "assign", token: token.id, seat: token.seat },
  });
  assert.equal(view().view?.check, undefined);
  assert.equal(view().view?.layer, old.view?.layer);
  assert.throws(() => play(old.stamp, search), /changed/);
  assert.equal(gm("library").run?.checks.length, 1);
});

test("Map NPCs use distinct campaign cards and keep a public alias and art after the card is removed", (t) => {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const user = new Accounts(root).google("map-art-test", "art@example.invalid");
  setupCampaigns(root);
  setupGmSessions(root);
  setupMaps(root);
  const store = root.forOwner(user.id);
  const create = (name: string) =>
    changeCampaign(store, { action: "create", name, level: 5 }).managed.find(
      (c) => c.name === name,
    )!.id;
  const id = create("Keep"),
    other = create("Forest");
  changeCampaign(store, { id, action: "play" });
  const actor = store.create(rangerSample(), "").id;
  changeCampaign(store, { id, actor, action: "choose" });
  const session = (op: object) => gmSession(store, { id, ...op }, () => {});
  const initial = session({ action: "read" });
  const archer = createNpc("archer", 3, "first archer", "Private name");
  assert.equal(npcArt(archer), "archer");
  assert.throws(() => npcSchema.parse({ ...archer, art: "not a miniature" }));
  const npc = npcSchema.parse({
    ...archer,
    art: "rogue",
    story: "Private story",
  });
  assert.equal(npcArt(rebuildNpc(npc, "guard", 4)), "rogue");
  const save = {
    action: "save",
    reason: "Edit library",
    revision: initial.revision,
    state: {
      ...initial.state,
      npcs: [npc, { ...archer, id: "second archer" }],
    },
  };
  const saved = session(save);
  const plan = blankMap(),
    layer = plan.layers[0].id;
  const { party } = campaignMap(store, { action: "library", id }) as MapLibrary;
  plan.tokens = [
    {
      id: "seat",
      kind: "player",
      seat: party[0].id,
      name: "Hero",
      x: 1.5,
      y: 1.5,
      layer,
      reserve: false,
    },
    {
      id: "stranger",
      kind: "npc",
      npc: npc.id,
      name: "Stranger",
      art: "healer",
      x: 2.5,
      y: 1.5,
      layer,
      reserve: false,
    },
    {
      id: "beast",
      kind: "creature",
      npc: "second archer",
      name: "Beast",
      art: "drake",
      x: 3.5,
      y: 1.5,
      layer,
      reserve: true,
    },
  ];
  const draft = { action: "save", plan, revision: 0 };
  const foreign = structuredClone(plan);
  delete foreign.tokens[0].seat;
  assert.throws(
    () => campaignMap(store, { id: other, ...draft, plan: foreign }),
    /encounter/i,
  );
  store.db
    .prepare("INSERT INTO campaign_maps VALUES(?,?,1,?,?)")
    .run(crypto.randomUUID(), id, plan.name, JSON.stringify(plan));
  store.db
    .prepare("INSERT INTO map_sessions VALUES(?,1,0,?)")
    .run(id, JSON.stringify({ plan, checks: [] }));
  setupMaps(store);
  const started = campaignMap(store, { id, action: "library" }) as MapLibrary;
  const entry = started.maps[0];
  const edit = () =>
    (campaignMap(store, { id, map: entry.id, action: "edit" }) as MapDraft)
      .plan!;
  assert.deepEqual(edit().tokens, []);
  const view = () =>
    (campaignMap(store, { id, actor, action: "view" }) as PlayerMapState).view!;
  assert.deepEqual(view().tokens[1], {
    name: "Stranger",
    kind: "npc",
    art: "healer",
    x: 2.5,
    y: 1.5,
  });
  assert.doesNotMatch(
    JSON.stringify(view()),
    /archer|Private|rogue|drake|Beast/,
  );
  campaignMap(store, {
    id,
    action: "order",
    order: { action: "spawn", token: "beast" },
    revision: started.revision,
  });
  assert.equal(view().tokens[2].art, "drake");
  session({ ...save, state: initial.state, revision: saved.revision });
  assert.throws(
    () =>
      campaignMap(store, {
        id,
        ...draft,
        map: entry.id,
        revision: entry.revision,
      }),
    /encounter/i,
  );
  const detached = edit();
  const old = campaignMap(store, {
    id,
    action: "inspectLegacy",
    source: started.legacy[0],
  }) as MapDraft;
  assert.deepEqual(old.plan!.tokens, plan.tokens);
  assert.equal(view().tokens[2].art, "drake");
  campaignMap(store, {
    id,
    ...draft,
    plan: detached,
    map: entry.id,
    revision: entry.revision,
  });
});

test("Garden to cellar keeps three distinct heroes, chosen art, seat vision and private location memory", async () => {
  const gm = await account("GardenHost");
  const { id, invite } = (
    await gm.send("campaign", { action: "create", name: "Garden", level: 5 })
  ).body.managed[0];
  const party = [];
  for (const name of ["Fern", "Reed", "Pine"]) {
    const pc = await account(name);
    const actor = await restoreCharacter(pc);
    await pc.send("campaign", { action: "join", invite });
    const member = (await gm.send("campaigns")).body.managed[0].members.find(
      (m: { active: boolean }) => !m.active,
    );
    await gm.send("campaign", { action: "add", id, member: member.id });
    await pc.send("campaign", { action: "choose", id, actor });
    const view = async () =>
      (await pc.send("maps", { id, actor, action: "view" }))
        .body as PlayerMapState;
    party.push({ pc, actor, view });
  }
  const send = async (action: string, fields: object = {}) => {
    const result = await gm.send("maps", { id, action, ...fields });
    assert.equal(result.status, 200, JSON.stringify(result.body.error));
    return result.body;
  };
  const order = async (order: object) =>
    (await send("order", {
      revision: (await send("library")).revision,
      order,
    })) as MapLibrary;
  const plan = blankMap();
  const layer = plan.layers[0];
  layer.looks[0].tiles["3,2"] = { object: objectPreset("wall") };
  const map = (await send("save", { plan, revision: 0 })).maps[0].id;
  const create = async (name: string) =>
    (await send("createInstance", { map, revision: 1, name })).id;
  const garden = await create("Garden");
  layer.light = "dark";
  await send("save", { plan, revision: 1, map });
  const cellar = (
    await send("createInstance", { map, revision: 2, name: "Cellar" })
  ).id;
  const entry = { x: 1.5, y: 2.5, layer: layer.id };
  const show = async (instance: string) => {
    const library = (await send("library")) as MapLibrary;
    return (await send("showInstance", {
      instance,
      entry,
      revision: library.locations.find((l) => l.id === instance)!.revision,
      visit: library.visit,
    })) as MapLibrary;
  };
  const initial = await show(garden);
  const [first, second, third] = party;
  const view = (await first.view()).view!;
  assert.equal(new Set(view.tokens.map((t) => t.art)).size, 3);
  for (const [i, hero] of party.entries()) {
    const self = (await hero.view()).view!.tokens.filter((t) => t.self);
    assert.equal(self.length, 1);
    assert.equal(self[0].art, view.tokens[i].art);
  }
  const before = await first.view();
  const choose = {
    action: "play",
    id,
    actor: first.actor,
    stamp: before.stamp,
    move: { action: "miniature", art: "bard" },
  };
  assert.equal((await first.pc.send("maps", choose)).status, 200);
  assert.equal((await second.view()).view!.tokens[0].art, "bard");
  const place = {
    action: "placeNpc",
    name: "Guest",
    art: "scholar",
    to: { ...entry, x: 2.5 },
  };
  assert.equal(
    (
      await gm.send("maps", {
        id,
        action: "order",
        order: place,
        revision: initial.revision,
      })
    ).status,
    409,
  );
  const guest = (await order(place)).run!.plan.tokens.at(-1)!;
  assert.ok((await second.view()).view!.tokens.some((t) => t.name === "Guest"));
  await order({ action: "withdraw", token: guest.id });
  assert.ok(
    !(await second.view()).view!.tokens.some((t) => t.name === "Guest"),
  );
  const dark = await show(cellar);
  assert.equal((await first.view()).view!.name, "Cellar");
  assert.deepEqual((await first.view()).view!.tiles, {});
  const [ordinary, low, darkvision] = dark.run!.plan.tokens;
  await order({
    action: "senses",
    token: low.id,
    vision: "low-light",
    light: 0,
  });
  await order({
    action: "senses",
    token: darkvision.id,
    vision: "darkvision",
    light: 0,
  });
  assert.deepEqual((await second.view()).view!.tiles, {});
  assert.ok((await third.view()).view!.tiles["3,2"]);
  assert.equal((await third.view()).view!.tiles["4,2"], undefined);
  await order({
    action: "senses",
    token: ordinary.id,
    vision: "ordinary",
    light: 5,
  });
  assert.equal((await first.view()).view!.tiles["3,2"].dim, true);
  assert.equal((await second.view()).view!.tiles["3,2"].dim, undefined);
  await order({
    action: "place",
    token: ordinary.id,
    to: { ...entry, x: 6.5 },
  });
  assert.equal((await second.view()).view!.tiles["2,2"].shadow, true);
  assert.equal((await second.view()).view!.tokens.length, 1);
  await show(garden);
  const returned = await first.view();
  assert.equal(returned.view!.name, "Garden");
  assert.equal(returned.view!.tokens.length, 3);
  assert.equal(returned.view!.tokens.find((t) => t.self)!.art, "bard");
  assert.equal(returned.view!.tokens.find((t) => t.self)!.x, entry.x);
  assert.equal((await first.pc.send("maps", choose)).status, 409);
});
