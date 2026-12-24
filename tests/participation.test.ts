import { characterBackup } from "./roster-fixture.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, restoreCharacter } from "./http-fixture.ts";
import { combatant, newBattle } from "../packages/domain/battle.ts";
import { prepare, buildBattle } from "../packages/domain/encounter-plan.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { emptySession } from "../packages/domain/gm-session.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42799";
const { server } = await import("../apps/api/server.ts");
async function account(username: string) {
  const player = client(server, "127.0.0.1:42799");
  assert.equal(
    (
      await player.send("register", {
        username,
        password: "isolated player test",
      })
    ).status,
    200,
  );
  return player;
}

test("Public order hides anonymous identities, future waves, GM rolls, DCs, private effects and observers", () => {
  const session = emptySession();
  assert.deepEqual(playerDisplay(session), { events: [] });
  session.announcements = ["The gate is closing."];
  const battle = newBattle([
    combatant({ id: "spy", name: "Spy", kind: "npc", level: 8 }),
    combatant({
      id: "captain",
      name: "Captain",
      kind: "npc",
      level: 5,
      visibility: "anonymous",
      alias: "Guard",
      effects: [
        { label: "Invisible" },
        { label: "Prone", public: true, source: "spy", dc: 31 },
      ],
      notes: "ambush",
      initiative: 19,
    }),
    combatant({ id: "ally", name: "Ivy", kind: "pc", level: 5 }),
    combatant({
      id: "patrol",
      name: "Watch",
      kind: "npc",
      level: 3,
      visibility: "named",
      reserve: true,
    }),
    combatant({ id: "late", name: "Late", kind: "pc", level: 5, arrival: 2 }),
  ]);
  battle.order = ["spy", "captain", "ally", "patrol", "late"];
  battle.current = "spy";
  battle.secret = "Keep the gate";
  battle.objective = "Open gate";
  battle.countdown = 2;
  battle.log = ["Secret roll 31"];
  battle.detection = [{ observer: "ally", target: "spy", state: "hidden" }];
  session.battle = battle;
  assert.deepEqual(playerDisplay(session), {
    events: ["The gate is closing."],
    battle: {
      id: battle.id,
      round: null,
      objective: "Open gate",
      countdown: 2,
      paused: false,
      order: [
        {
          name: "Guard",
          current: false,
          effects: [{ label: "Prone", value: 1 }],
        },
        { name: "Ivy", current: false, effects: [] },
      ],
    },
  });
  battle.current = "ally";
  assert.equal(playerDisplay(session).battle?.order[1].current, false);
  battle.phase = "start";
  assert.equal(playerDisplay(session).battle?.round, 1);
  assert.equal(playerDisplay(session).battle?.order[1].current, true);
});

test("Only a player's own named public row can acknowledge recorded initiative without disclosing a GM roll", () => {
  const session = emptySession();
  const battle = newBattle([
    combatant({ id: "me", name: "Aster", kind: "pc", level: 1 }),
    combatant({
      id: "other",
      name: "Aster",
      kind: "pc",
      level: 1,
      initiative: 17,
    }),
  ]);
  session.battle = battle;
  battle.order = ["other", "me"];
  const visible = () => playerDisplay(session, "me").battle!.order;
  assert.deepEqual(visible(), [
    { name: "Aster", current: false, effects: [] },
    { name: "Aster", current: false, effects: [], initiativeRecorded: false },
  ]);
  const [mine] = battle.fighters;
  mine.initiative = 0;
  mine.skill = "Secret check";
  assert.deepEqual(visible()[1], {
    name: "Aster",
    current: false,
    effects: [],
    initiativeRecorded: true,
  });
  assert.deepEqual(playerDisplay(session, "retired"), playerDisplay(session));
  assert.doesNotMatch(
    JSON.stringify(playerDisplay(session).battle!.order),
    /initiative|Secret|17/,
  );
  const unchanged = () =>
    assert.deepEqual(playerDisplay(session, "me"), playerDisplay(session));
  mine.visibility = "anonymous";
  unchanged();
  mine.visibility = "hidden";
  unchanged();
  mine.visibility = "named";
  mine.reserve = true;
  unchanged();
  mine.reserve = false;
  mine.arrival = 2;
  unchanged();
  mine.arrival = 1;
  mine.out = true;
  unchanged();
});

test("Only an approved player can share their own defenses, and changing selection retires the old seat", async () => {
  const gm = await account("GMActor"),
    player = await account("Actor"),
    other = await account("Visitor");
  const {
    body: {
      managed: [{ id, invite }],
    },
  } = await gm.send("campaign", { action: "create", name: "Gate", level: 5 });
  const pc = rangerSample();
  pc.profile = { alignment: "Chaotic Good" };
  const actor = await restoreCharacter(player, characterBackup(pc));
  const actor2 = await restoreCharacter(player);
  const read = { action: "read", id },
    view = { ...read, actor };
  const share = {
    action: "share",
    id,
    actor,
    enabled: true,
    selection: "0".repeat(64),
  };
  await player.send("campaign", { action: "join", invite });
  assert.equal((await player.send("participation", view)).status, 403);
  const member = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member });
  assert.equal((await player.send("participation", share)).status, 409);
  await player.send("campaign", { action: "choose", id, actor });
  assert.equal((await other.send("participation", share)).status, 403);
  const active = async () => (await gm.send("gm-session", read)).body;
  const initial = await active();
  const [{ id: seat, ...rest }] = initial.party;
  assert.notEqual(seat, actor);
  assert.notEqual(seat, member);
  assert.deepEqual(rest, { name: "Mira Ashfall", level: 5 });
  const selection = (await player.send("participation", view)).body;
  assert.equal(selection.shared, false);
  assert.match(selection.selection, /^[0-9a-f]{64}$/);
  assert.doesNotMatch(
    JSON.stringify(selection),
    new RegExp(seat + "|" + actor),
  );
  share.selection = selection.selection;
  assert.equal((await player.send("participation", share)).body.shared, true);
  const { party } = await active();
  assert.doesNotMatch(JSON.stringify(party), /alignment|Chaotic Good/);
  assert.doesNotMatch(
    JSON.stringify((await gm.send("campaigns")).body),
    /alignment|Chaotic Good/,
  );
  const allowed = [
    "ac",
    "fortitude",
    "hp",
    "maxHp",
    "perception",
    "reflex",
    "speed",
    "tempHp",
    "will",
  ];
  assert.deepEqual(Object.keys(party[0].stats).sort(), allowed);
  const plan = prepare(initial.state, party, 5);
  const battle = buildBattle(initial.state, plan);
  const hp = battle.fighters[0].hp;
  assert.ok(hp > 1);
  assert.ok(battle.fighters[0].ac > 10);
  assert.equal(battle.fighters[0].ac, plan.party[0].ac);
  battle.fighters[0].hp = 1;
  battle.order = [seat];
  battle.log = ["unseen"];
  const saved = await gm.send("gm-session", {
    ...read,
    action: "save",
    reason: "Battle",
    state: { ...initial.state, battle },
    revision: 0,
  });
  assert.equal(saved.status, 200, saved.body.error);
  const projector = { action: "project", id };
  assert.equal((await player.send("participation", projector)).status, 403);
  const projection = await gm.send("participation", projector);
  assert.equal(projection.status, 200);
  assert.deepEqual(projection.body, playerDisplay(saved.body.state));
  const visible = (await player.send("participation", view)).body;
  assert.equal(visible.display.battle.order[0].name, "Mira Ashfall");
  assert.equal(visible.display.battle.order[0].initiativeRecorded, false);
  assert.doesNotMatch(JSON.stringify(visible), /unseen|hp|stats/i);
  assert.equal((await player.send("view?id=" + actor)).body.state.hp, hp);
  await player.send("participation", { ...share, enabled: false });
  assert.deepEqual((await active()).party, initial.party);
  await player.send("participation", share);
  await player.send("campaign", { action: "choose", id, actor: actor2 });
  assert.equal((await player.send("participation", share)).status, 409);
  const replacement = (await active()).party[0];
  assert.notEqual(replacement.id, seat);
  assert.equal(replacement.stats, undefined);
  await player.send("campaign", { action: "choose", id, actor });
  assert.equal((await player.send("participation", share)).status, 409);
  assert.equal((await active()).party[0].stats, undefined);
  const fresh = (await player.send("participation", view)).body.selection;
  assert.notEqual(fresh, share.selection);
  assert.equal(
    (await player.send("participation", { ...share, selection: fresh })).body
      .shared,
    true,
  );
  await gm.send("campaign", { action: "remove", id, member });
  assert.equal(
    (await player.send("participation", { ...view, actor: actor2 })).status,
    403,
  );
  assert.deepEqual((await active()).party, []);
  await player.send("campaign", { action: "join", invite });
  const rejoined = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member: rejoined });
  await player.send("campaign", { action: "choose", id, actor });
  assert.equal(
    (await player.send("participation", { ...share, selection: fresh })).status,
    409,
  );
  assert.equal(
    (await player.send("participation", { ...share, selection: undefined }))
      .status,
    400,
  );
  assert.equal((await active()).party[0].stats, undefined);
});

test("Missing statistics on an imported PC stay absent until entered by the GM", async () => {
  const gm = await account("ImportedHero");
  const {
    body: {
      managed: [{ id }],
    },
  } = await gm.send("campaign", {
    action: "create",
    name: "Solo",
    level: sample.build.level,
  });
  const actor = await restoreCharacter(
    gm,
    characterBackup({
      ...sample,
      build: {
        ...sample.build,
        AC: null,
        Speed: null,
        Fortitude: null,
        Reflex: null,
        Will: null,
        Perception: null,
      },
    }),
  );
  await gm.send("campaign", { action: "play", id });
  await gm.send("campaign", { action: "choose", id, actor });
  const { selection } = (
    await gm.send("participation", { action: "read", id, actor })
  ).body;
  assert.equal(
    (
      await gm.send("participation", {
        action: "share",
        id,
        actor,
        selection,
        enabled: true,
      })
    ).status,
    200,
  );
  const result = await gm.send("gm-session", { id, action: "read" });
  assert.deepEqual(Object.keys(result.body.party[0].stats).sort(), [
    "hp",
    "maxHp",
    "tempHp",
  ]);
});
