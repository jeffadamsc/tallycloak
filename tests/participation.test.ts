import { characterBackup } from "./roster-fixture.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { client, restoreCharacter } from "./http-fixture.ts";
import { combatant, newBattle } from "../packages/domain/battle.ts";
import { prepare, buildBattle } from "../packages/domain/encounter-plan.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import { createNpc } from "../packages/domain/npcs.ts";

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

test("Backstory is live for the selected GM only, with no copy on public or saved battle cards", async () => {
  const gm = await account("StoryGM"),
    owner = await account("StoryOwner"),
    peer = await account("StoryPeer");
  const { id, invite } = (
    await gm.send("campaign", { action: "create", name: "Foundry", level: 5 })
  ).body.managed[0];
  const roster = async () =>
    (await gm.send("campaigns")).body.managed[0].members;
  async function join(p: typeof owner) {
    const actor = await restoreCharacter(p);
    await p.send("campaign", { action: "join", invite });
    const member = (await roster()).find(
      (m: { active: boolean }) => !m.active,
    ).id;
    await gm.send("campaign", { action: "add", id, member });
    assert.equal(
      (await p.send("campaign", { action: "choose", id, actor })).status,
      200,
    );
    return actor;
  }
  const actor = await join(owner);
  const other = await join(peer);
  const read = async () =>
    (await gm.send("gm-session", { id, action: "read" })).body;
  const story = {
    shared: "Rill owes Jory a favor.",
    private: "Hide my badge.",
  };
  const edit = async (shared: string, revision: number) => {
    const preview = await owner.send("preview", {
      actor,
      revision,
      ops: [{ kind: "profile", data: {}, story: { ...story, shared } }],
    });
    assert.equal(preview.status, 200, preview.body.error);
    return () => owner.send("confirm", { key: preview.body.id, confirm: true });
  };
  const publish = await edit(story.shared, 1);
  assert.equal((await read()).party[0].backstory, undefined);
  assert.equal((await publish()).status, 200);
  const initial = await read();
  assert.equal(initial.party[0].backstory, story.shared);
  assert.equal(initial.party[1].backstory, undefined);
  assert.equal((await gm.send("view?id=" + actor)).status, 400);
  assert.equal(
    (await peer.send("gm-session", { id, action: "read" })).status,
    403,
  );
  const creature = {
    ...createNpc("guard", 3, "guard", "Vey"),
    story: "Vey fears the bell.",
  };
  const state = {
    ...initial.state,
    npcs: [creature],
    slots: [planSlot({ id: creature.id })],
  };
  const battle = buildBattle(state, prepare(state, initial.party, 5));
  battle.order = battle.fighters.map((f) => f.id);
  const saved = await gm.send("gm-session", {
    action: "save",
    id,
    revision: 0,
    reason: "Deploy",
    state: { ...state, battle },
  });
  assert.equal(saved.status, 200, saved.body.error);
  assert.equal((await read()).state.npcs[0].story, creature.story);
  assert.doesNotMatch(JSON.stringify(saved.body), /Hide my badge/);
  assert.doesNotMatch(JSON.stringify(saved.body.state), /owes Jory/);
  const publicViews = [
    (await peer.send("campaigns")).body,
    (await peer.send("participation", { action: "read", id, actor: other }))
      .body,
    (await owner.send("participation", { action: "read", id, actor })).body,
    (await gm.send("participation", { action: "project", id })).body,
  ];
  assert.doesNotMatch(
    JSON.stringify(publicViews),
    /owes Jory|Hide my badge|fears the bell/,
  );
  const clear = await edit("", 2);
  assert.equal((await clear()).status, 200);
  assert.doesNotMatch(
    JSON.stringify([await read(), await roster()]),
    /owes Jory|Hide my badge/,
  );
  assert.equal(
    (await owner.send("view?id=" + actor)).body.state.story.private,
    story.private,
  );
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
  const backstory = "Hook for the GM\nBring <Lena> & her dog.";
  pc.story = { shared: backstory, private: "Hidden promise" };
  pc.notes = "Personal log";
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
  assert.deepEqual(rest, { name: "Mira Ashfall", level: 5, backstory });
  const roster = async () =>
    (await gm.send("campaigns")).body.managed[0].members;
  assert.equal((await roster())[0].character.backstory, backstory);
  assert.doesNotMatch(
    JSON.stringify([initial, await roster()]),
    /Hidden promise|Personal log/,
  );
  assert.equal((await other.send("gm-session", read)).status, 403);
  assert.doesNotMatch(
    JSON.stringify((await other.send("campaigns")).body),
    /Hook for the GM|Hidden promise/,
  );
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
  assert.doesNotMatch(
    JSON.stringify(party),
    /alignment|Chaotic Good|Hidden promise|Personal log/,
  );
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
  assert.doesNotMatch(
    JSON.stringify([projection.body, saved.body.state]),
    /Hook for the GM|Hidden promise/,
  );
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
  assert.equal(replacement.backstory, undefined);
  assert.doesNotMatch(
    JSON.stringify(await roster()),
    /Hook for the GM|Hidden promise/,
  );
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
