import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, restoreCharacter } from "./http-fixture.ts";
import { characterBackup } from "./roster-fixture.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "4189";
const { server } = await import("../apps/api/server.ts");
const browser = () => client(server, "127.0.0.1:4189");

async function account(username: string) {
  const user = browser();
  const response = await user.send("register", {
    username,
    password: "campaign test account",
  });
  assert.equal(response.status, 200);
  return {
    ...user,
    list: async () => (await user.send("campaigns")).body,
    change: async (action: string, data: object) => {
      const response = await user.send("campaign", { action, ...data });
      assert.equal(response.status, 200, response.body?.error);
      return response.body;
    },
  };
}
const empty = { managed: [], joined: [] };

test("Any signed-in account can run multiple campaigns without changing pack privileges or creating characters", async () => {
  assert.equal((await browser().send("campaigns")).status, 401);
  const other = await account("First");
  const gm = await account("Guide");
  assert.deepEqual(await gm.list(), empty);
  for (const invalid of [
    { name: "  " },
    { level: -1 },
    { level: 2.5 },
    { level: 21 },
  ])
    assert.equal(
      (
        await gm.send("campaign", {
          action: "create",
          name: "One",
          level: 1,
          ...invalid,
        })
      ).status,
      400,
    );
  const {
    managed: [first],
  } = await gm.change("create", { name: "  Frontier  ", level: 0 });
  assert.equal(first.name, "Frontier");
  assert.equal(first.level, 0);
  assert.ok(first.invite);
  assert.deepEqual(first.members, []);
  const {
    managed: [second, saved],
  } = await gm.change("create", { name: "Finale", level: 20 });
  assert.deepEqual(saved, first);
  assert.notEqual(second.invite, first.invite);
  assert.deepEqual(await other.list(), empty);
  assert.equal((await gm.send("toggle-pack", {})).status, 403);
  assert.deepEqual((await gm.send("roster")).body.roster, []);
  assert.equal(
    (
      await gm.send(
        "campaign",
        { action: "renew", id: first.id },
        { "x-tallycloak-player": randomUUID() },
      )
    ).status,
    401,
  );
});

test("An invitation previews a campaign, requires GM approval and can be replaced", async () => {
  const gm = await account("Keeper"),
    player = await account("Raven");
  const {
    managed: [{ id, invite }],
  } = await gm.change("create", { name: "The Isles", level: 5 });
  const summary = { id, name: "The Isles", level: 5 };
  assert.deepEqual(
    (await player.send("campaign-invite", { invite })).body,
    summary,
  );
  assert.deepEqual(await player.list(), empty);
  assert.equal(
    (await gm.send("campaign", { action: "join", invite })).status,
    400,
  );
  const waiting = await player.change("join", { invite });
  assert.deepEqual(waiting.joined, [
    { ...summary, active: false, actor: null },
  ]);
  assert.deepEqual(await player.change("join", { invite }), waiting);
  const [request] = (await gm.list()).managed[0].members;
  assert.deepEqual(request, {
    id: request.id,
    name: "Raven",
    active: false,
    character: null,
  });
  const member = request.id;
  for (const data of [
    { action: "add", id, member },
    { action: "remove", id, member },
    { action: "update", id, name: "Taken", level: 1 },
    { action: "renew", id },
    { action: "choose", id, actor: null },
  ])
    assert.equal((await player.send("campaign", data)).status, 403);
  const {
    managed: [another],
  } = await player.change("create", { name: "Moonrise", level: 3 });
  assert.equal(
    (await player.send("campaign", { action: "add", id: another.id, member }))
      .status,
    404,
  );
  await gm.change("remove", { id, member });
  assert.deepEqual((await player.list()).joined, []);
  const {
    managed: [renewed],
  } = await gm.change("renew", { id });
  assert.notEqual(renewed.invite, invite);
  assert.equal((await player.send("campaign-invite", { invite })).status, 404);
  assert.equal(
    (await player.send("campaign", { action: "join", invite })).status,
    404,
  );
  await player.change("join", { invite: renewed.invite });
  assert.equal(
    (await gm.send("campaign", { action: "add", id, member })).status,
    404,
  );
  const fresh = (await gm.list()).managed[0].members[0];
  await gm.change("add", { id, member: fresh.id });
  const joined = await player.change("join", { invite: renewed.invite });
  assert.deepEqual(joined.joined, [{ ...summary, active: true, actor: null }]);
  assert.deepEqual(joined.managed, [another]);
});

test("Only an approved player can assign their own matching character and the GM sees just that summary", async () => {
  const gm = await account("Host"),
    player = await account("Pilot"),
    stranger = await account("Stranger");
  const {
    managed: [{ id, invite }],
  } = await gm.change("create", { name: "Voyage", level: 5 });
  const other = await restoreCharacter(gm);
  const actor = await restoreCharacter(player);
  const spare = await restoreCharacter(
    player,
    characterBackup({ ...sample, build: { ...sample.build, level: 1 } }),
  );
  const pick = { action: "choose", id, actor };
  await player.change("join", { invite });
  assert.equal((await player.send("campaign", pick)).status, 403);
  const member = (await gm.list()).managed[0].members[0].id;
  await gm.change("add", { id, member });
  assert.equal((await stranger.send("campaign", pick)).status, 403);
  assert.equal(
    (await player.send("campaign", { ...pick, actor: other })).status,
    400,
  );
  assert.equal(
    (await player.send("campaign", { ...pick, actor: spare, level: 5 })).status,
    400,
  );
  const chosen = await player.change("choose", { id, actor });
  assert.equal(chosen.joined[0].actor, actor);
  assert.deepEqual((await gm.list()).managed[0].members, [
    {
      id: member,
      name: "Pilot",
      active: true,
      character: { name: "Mira Ashfall", level: 5, role: "Ranger" },
    },
  ]);
  assert.equal((await gm.send("view?id=" + actor)).status, 400);
  assert.equal((await gm.send("campaign", pick)).status, 403);
  await gm.change("update", { id, name: "Return", level: 1 });
  assert.deepEqual((await player.list()).joined, [
    { id, name: "Return", level: 1, active: true, actor },
  ]);
  await player.change("choose", { id, actor: spare });
  assert.equal(
    (await gm.list()).managed[0].members[0].character.name,
    "Elara Veyne",
  );
  await player.change("choose", { id, actor: null });
  assert.equal((await gm.list()).managed[0].members[0].character, null);
  await player.change("choose", { id, actor: spare });
  await gm.change("remove", { id, member });
  assert.deepEqual(await player.list(), empty);
  assert.equal(
    (await player.send("campaign", { ...pick, actor: spare })).status,
    403,
  );
  assert.equal((await player.send("view?id=" + spare)).status, 200);
  assert.equal(
    (await player.change("join", { invite })).joined[0].active,
    false,
  );
});

test("A GM can play their own character solo without sharing a link or affecting solo saves", async () => {
  const gm = await account("Solo"),
    other = await account("Visitor");
  const actor = await restoreCharacter(gm);
  const before = (await gm.send("backup?id=" + actor)).body;
  const {
    managed: [{ id }],
  } = await gm.change("create", { name: "Alone", level: 5 });
  assert.equal(
    (await other.send("campaign", { action: "play", id })).status,
    403,
  );
  await gm.change("play", { id });
  const result = await gm.change("choose", { id, actor });
  assert.deepEqual(result.joined, [
    { id, name: "Alone", level: 5, active: true, actor },
  ]);
  assert.deepEqual(await gm.change("play", { id }), result);
  assert.equal(result.managed[0].members[0].character.name, "Mira Ashfall");
  await gm.change("remove", { id, member: result.managed[0].members[0].id });
  assert.deepEqual((await gm.list()).joined, []);
  assert.equal((await gm.list()).managed.length, 1);
  assert.deepEqual((await gm.send("backup?id=" + actor)).body, before);
});
