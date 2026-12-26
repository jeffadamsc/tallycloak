import { readFileSync } from "node:fs";
import {
  connect,
  prompt,
  handoffReason,
  turn,
  seatConfiguration,
} from "../tools/playtest/room-agent.ts";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Store } from "../packages/storage/store.ts";
import { Accounts } from "../apps/api/accounts.ts";
import {
  campaignRoom,
  roomReadiness,
  setupRooms,
} from "../apps/api/campaign-room.ts";
import { changeCampaign, setupCampaigns } from "../apps/api/campaigns.ts";
import { setupGmSessions } from "../apps/api/gm-session.ts";
import { campaignMap, setupMaps, type MapLibrary } from "../apps/api/maps.ts";
import { blankMap } from "../apps/web/map-editor-tools.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

function game(t: TestContext) {
  const root = new Store(":memory:");
  t.after(() => root.close());
  const accounts = new Accounts(root);
  setupCampaigns(root);
  setupGmSessions(root);
  setupRooms(root);
  setupMaps(root);
  const owner = (name: string) =>
    root.forOwner(accounts.google(name, name + "@example.invalid").id);
  const gm = owner("gm");
  const { id, invite } = changeCampaign(gm, {
    action: "create",
    name: "Wake",
    level: 5,
  }).managed[0];
  function controller(user: Store, actor?: string) {
    const read = (now?: number) =>
      campaignRoom(user, { id, actor, action: "read" }, now);
    const as = read().as;
    const send = (change: object = {}, now?: number) =>
      campaignRoom(
        user,
        {
          id,
          actor,
          as,
          action: "post",
          key: randomUUID(),
          revision: read().revision,
          ...change,
        },
        now,
      );
    return { as, read, send, user, actor };
  }
  function join(name: string) {
    const user = owner(name);
    const state = rangerSample();
    state.build.name = name;
    state.story = { shared: "hook for the GM", private: "private diary" };
    const actor = user.create(state, "").id;
    changeCampaign(user, { action: "join", invite });
    assert.throws(() => controller(user, actor), /Join the campaign/);
    assert.throws(() => roomReadiness(user, { id }), /approval/);
    const member = gm.db
      .prepare("SELECT id FROM campaign_members WHERE player=?")
      .get(user.owner)!.id;
    changeCampaign(gm, { action: "add", member, id });
    assert.equal(roomReadiness(user, { id }).level, 5);
    changeCampaign(user, { action: "choose", id, actor });
    return controller(user, actor);
  }
  return { gm: controller(gm), id, hero: join("Hero"), ally: join("Friend") };
}
test("Only the assigned GM directs scenes. A companion misses an unwitnessed clue until the player shares it.", (t) => {
  const { gm, hero, ally, id } = game(t);
  assert.throws(
    () => campaignRoom(hero.user, { id, action: "read" }),
    /Only the campaign GM/,
  );
  assert.throws(
    () => hero.send({ direct: { notes: "change" } }),
    /Only the GM/,
  );
  assert.throws(
    () => hero.send({ as: ally.as, message: "spoof" }),
    /scene or party/,
  );
  assert.throws(
    () => gm.send({ direct: { away: ["0".repeat(32)] } }),
    /scene or party/,
  );
  assert.throws(() => hero.send(), /Write a message/);
  assert.throws(
    () => ally.send({ to: ally.as, message: "echo" }),
    /scene or party/,
  );
  gm.send({
    message: "A living guest needs help at her staged wake.",
    direct: {
      phase: "play",
      away: [ally.as],
      notes: "private witness promised to return",
    },
  });
  assert.throws(() => ally.send({ message: "absent" }), /scene or party/);
  assert.throws(
    () => hero.send({ message: "come back", to: ally.as }),
    /scene or party/,
  );
  gm.send({ message: "A blue handprint." });
  gm.send({ direct: { away: [] } });
  assert.doesNotMatch(
    JSON.stringify(ally.read()),
    /handprint|private witness|diary|hook for/,
  );
  assert.doesNotMatch(
    JSON.stringify(hero.read()),
    /private witness|diary|hook for/,
  );
  assert.match(JSON.stringify(gm.read()), /promised to return/);
  const asked = hero.send({ message: "Friend likes colors." });
  assert.equal(ally.read().pending, undefined);
  const key = randomUUID();
  const body = { message: "I saw a blue handprint!", to: ally.as, key };
  hero.send(body);
  hero.send(body);
  const reply = ally.read().pending!.seq;
  assert.equal(ally.read().messages.length, 2);
  ally.send({ reply, message: "Blue like the dye?" });
  assert.throws(() => ally.send({ reply, message: "again" }), /scene or party/);
  assert.equal(gm.read().pending?.seq, asked.messages.at(-1)?.seq);
  for (let i = 0; i < 103; i++) gm.send({ message: "still here" });
  assert.equal(gm.read().messages.length, 100);
  assert.match(gm.read().notes!, /promised/);
  assert.equal(gm.read().pending, undefined);
  changeCampaign(hero.user, { id, action: "choose", actor: null });
  assert.throws(() => hero.read(), /selection changed/);
  changeCampaign(hero.user, { id, action: "choose", actor: hero.actor });
  assert.deepEqual(hero.read().messages, []);
  assert.throws(() => hero.send({ message: "from old tab" }), /scene or party/);
});
test("Open knowledge retains the first die. Secret and social checks stay between the GM and their roller.", (t) => {
  const { hero, gm, ally } = game(t);
  const request = {
    seat: hero.as,
    skill: "Arcana",
    intent: "Identify the rune",
    stakes: "The trail goes cold",
    secret: false,
  };
  const c = gm.send({ direct: { request } }).checks[0];
  const answer = {
    action: "roll",
    check: c.id,
    original: { die: 17, modifier: 9 },
  };
  assert.throws(() => ally.send(answer), /scene or party/);
  assert.throws(
    () => gm.send({ direct: { rule: { id: c.id, ruling: "before roll" } } }),
    /scene or party/,
  );
  hero.send(answer);
  hero.send({ ...answer, original: { die: 20, modifier: 100 } });
  assert.deepEqual(gm.read().checks[0].roll, {
    die: 17,
    modifier: 9,
    total: 26,
  });
  assert.equal(gm.read().messages.length, 1);
  assert.deepEqual(ally.read().checks, []);
  assert.equal(ally.read().messages.length, 0);
  assert.throws(
    () => gm.send({ message: "bye", direct: { phase: "complete" } }),
    /outstanding/,
  );
  const ruling = "The rune marks a healer.";
  gm.send({
    direct: { rule: { id: c.id, ruling } },
  });
  assert.equal(gm.read().pending, undefined);
  assert.equal(hero.read().checks[0].ruling, ruling);
  const secret = gm.send({ direct: { request: { ...request, secret: true } } })
    .checks[0];
  assert.throws(
    () => hero.send({ ...answer, check: secret.id }),
    /secret roll/,
  );
  const result = hero.send({ action: "roll", check: secret.id }).checks[0];
  assert.equal(result.sent, true);
  assert.doesNotMatch(JSON.stringify(result), /roll|die|modifier|total|degree/);
  const first = gm.read().checks[0].roll;
  assert.ok(first && first.die >= 1 && first.die <= 20);
  hero.send({ action: "roll", check: secret.id });
  assert.deepEqual(gm.read().checks[0].roll, first);
  gm.send({
    message: "The guest smiles.",
    direct: { rule: { id: secret.id, ruling: "Nothing stands out." } },
  });
  assert.throws(
    () => gm.send({ direct: { rule: { id: secret.id, ruling: null } } }),
    /scene or party/,
  );
  assert.equal(gm.send({ message: "A friend welcomes you." }).checks.length, 2);
  const social = gm.send({
    direct: {
      request: {
        ...request,
        skill: "Diplomacy",
        intent: "Convince a reluctant witness",
        stakes: "She may leave",
      },
    },
  }).checks[0];
  hero.send({ action: "roll", check: social.id });
  assert.equal(
    gm.read().checks[0].roll?.total,
    hero.read().checks[0].roll?.total,
  );
  gm.send({
    message: "She takes a seat.",
    direct: { rule: { id: social.id, ruling: "She agrees to stay." } },
  });
  const cancel = gm.send({
    direct: { request: { ...request, skill: "Perception" } },
  }).checks[0];
  gm.send({
    direct: { rule: { id: cancel.id, ruling: null }, phase: "epilogue" },
  });
  assert.throws(
    () => hero.send({ action: "roll", check: cancel.id }),
    /scene or party/,
  );
  assert.equal(hero.read().phase, "epilogue");
  hero.send({ message: "Farewell." });
  const end = {
    key: randomUUID(),
    message: "The guest goes home.",
    direct: { phase: "complete" },
  };
  gm.send(end);
  gm.send(end);
  assert.equal(hero.read().phase, "complete");
  assert.equal(
    hero.read().messages.filter((x) => x.message === end.message).length,
    1,
  );
  assert.throws(() => gm.send({ message: "Another quest?" }), /scene or party/);
});
test("A sleeping runner goes offline without dropping a turn. The GM commits map and narration together.", (t) => {
  const { gm, hero, id } = game(t);
  const pulse = (status: string, now: number) =>
    gm.send({ action: "status", status }, now);
  hero.send({ action: "status", status: "ready" }, 20);
  pulse("generating", 10);
  assert.deepEqual(roomReadiness(hero.user, { id }, 50), {
    level: 5,
    gm: "generating",
    companions: 1,
    connected: 1,
  });
  assert.equal(roomReadiness(hero.user, { id }, 31000).connected, 0);
  hero.send({ message: "Proceed." });
  assert.equal(hero.read(30011).seats[0].status, "disconnected");
  const pending = pulse("retrying", 30100).pending!;
  assert.equal(hero.read(30200).seats[0].status, "retrying");
  const map = (action: string, extra = {}) =>
    campaignMap(gm.user, { id, action, ...extra }) as MapLibrary;
  const design = map("save", { plan: blankMap(), revision: 0 }).maps[0];
  const live = map("start", { map: design.id, revision: design.revision });
  const direct = { map: { action: "pause", revision: live.revision } };
  const action = {
    reply: pending.seq,
    key: randomUUID(),
    message: "We continue in narration.",
    direct,
  };
  assert.throws(
    () =>
      gm.send({
        ...action,
        direct: { ...direct, phase: "complete" },
        message: undefined,
      }),
    /closing/,
  );
  assert.equal(map("library").paused, false);
  assert.throws(
    () =>
      gm.send({
        ...action,
        direct: { map: { action: "pause", revision: 99 } },
      }),
    /Map changed/,
  );
  assert.equal(hero.read().messages.length, 1);
  gm.send(action);
  gm.send(action);
  assert.equal(hero.read().messages.length, 2);
  assert.equal(map("library").paused, true);
  assert.equal(gm.read().pending, undefined);
});

test("Hosted preflight rejects a local origin, wrong invitation, level and role before generating", async (t) => {
  const { gm, hero, id } = game(t);
  const origin = "https://table.example.invalid";
  const settings = {
    origin,
    level: 5,
    campaign: id,
    role: "gm" as const,
    username: "test-gm",
    password: "fake",
    invite: "one",
    brief: "test",
  };
  let logins = 0;
  const api = async <T>(path: string, body?: object): Promise<T> => {
    if (path === "login") logins++;
    return (
      path === "campaign-invite"
        ? { id, level: 5 }
        : path === "campaigns"
          ? {
              managed: [{ id }],
              joined: [{ id, active: true, actor: hero.actor }],
            }
          : path === "campaign-room"
            ? campaignRoom(
                body && "actor" in body && body.actor ? hero.user : gm.user,
                body,
              )
            : path === "maps"
              ? campaignMap(gm.user, body)
              : {}
    ) as T;
  };
  await assert.rejects(
    connect(settings, "http://127.0.0.1:4173", api),
    /origin/,
  );
  assert.equal(logins, 0);
  await assert.rejects(
    connect({ ...settings, level: 3 }, origin, api),
    /invitation/,
  );
  await assert.rejects(
    connect({ ...settings, campaign: randomUUID() }, origin, api),
    /invitation/,
  );
  const runner = await connect(settings, origin, api);
  assert.equal(runner.room.as, "gm");
  assert.equal((await runner.map!()).plan, null);
  const companion = {
    ...settings,
    role: "companion" as const,
    character: "wrong",
  };
  await assert.rejects(connect(companion, origin, api), /saved character/);
  const friend = await connect(
    { ...companion, character: "Hero" },
    origin,
    api,
  );
  assert.equal(friend.map, undefined);
  assert.equal(
    (await friend.chat({ action: "status", status: "ready" })).as,
    hero.as,
  );
});

test("Each agent uses its own observations. A timed out GM retries once and an acknowledgement loss never produces a second line.", async (t) => {
  const { gm, hero, ally } = game(t);
  const phases: string[] = [];
  const role = (seat: typeof gm) => async (data: object) => {
    if ("status" in data) phases.push(String(data.status));
    return seat.send(data);
  };
  ally.send({ action: "status", status: "ready" });
  let n = 0;
  const compose = async (input: string) => {
    assert.match(input, /never speak, choose/i);
    assert.match(input, /promises/);
    assert.doesNotMatch(input, /private diary|hook for the GM/);
    if (!n++) throw Error("timeout");
    return JSON.stringify({
      message:
        "At the chapel, Inez asks you to find who called her wake while she still breathes.",
      to: ally.as,
      direct: { phase: "play", notes: "The porter promised to return." },
    });
  };
  await turn(gm.read(), "A staged funeral", undefined, role(gm), compose, 0);
  assert.equal(n, 0);
  hero.send({ message: "I am ready." });
  await turn(gm.read(), "A staged funeral", undefined, role(gm), compose, 0);
  assert.deepEqual(phases, ["generating", "timed out", "retrying"]);
  const companion = async (input: string) => {
    assert.match(input, /chapel/);
    assert.match(input, /your assigned character/);
    assert.doesNotMatch(input, /porter|staged funeral|private diary|hook for/);
    return JSON.stringify({
      message: "I brought a wreath. I wish I’d brought a chair.",
    });
  };
  let sent = 0;
  await turn(
    ally.read(),
    "A florist",
    undefined,
    async (data) => {
      const result = await role(ally)(data);
      if ("message" in data && ++sent === 1)
        throw Error("lost acknowledgement");
      return result;
    },
    companion,
    0,
  );
  assert.equal(sent, 1);
  assert.equal(gm.read().pending, undefined);
  assert.equal(hero.read().messages.length, 3);
  hero.send({ message: "An unconfirmed action." });
  assert.equal(
    await turn(
      gm.read(),
      "test",
      undefined,
      role(gm),
      async () => '{"action":"change sheet"}',
      0,
    ),
    "manual",
  );
  assert.equal(phases.at(-1), "manual handoff");
  assert.ok(gm.read().pending);
  gm.send({ message: "The porter returns.", direct: { phase: "epilogue" } });
  hero.send({ message: "Farewell." });
  await turn(
    gm.read(),
    "A staged funeral",
    undefined,
    role(gm),
    async () =>
      JSON.stringify({
        message: "The bell falls silent.",
        direct: { phase: "complete", notes: "Resolved." },
      }),
    0,
  );
  assert.equal(hero.read().phase, "complete");
});

test("The GM can notice a quiet companion without summoning an absent or offline seat", async (t) => {
  const { gm, hero, ally } = game(t);
  const context = (seat: typeof gm) =>
    JSON.parse(prompt(seat.read(), "Test role").split("\n").at(-1)!);
  ally.send({ action: "status", status: "ready" });
  hero.send({ message: "Tell me about the mill." });
  gm.send({ message: "It closed in May.", to: ally.as });
  ally.send({ message: "I kept my key.", reply: ally.read().pending!.seq });
  for (let i = 0; i < 5; i++) {
    hero.send({ message: "And then?" });
    gm.send({ message: "Another wheel stopped." });
  }
  assert.deepEqual(context(gm).reactions, [
    { seat: ally.as, name: "Friend", gmRepliesSinceSpeaking: 5 },
  ]);
  assert.equal(context(ally).reactions, undefined);
  gm.send({ direct: { away: [ally.as] } });
  assert.deepEqual(context(gm).reactions, []);
  gm.send({ direct: { away: [] } });
  ally.send({ action: "status", status: "disconnected" });
  assert.deepEqual(context(gm).reactions, []);
  ally.send({ action: "status", status: "ready" });
  hero.send({ message: "I see Friend's key." });
  await turn(
    gm.read(),
    "Mill",
    undefined,
    async (op) => gm.send(op),
    async () => {
      ally.send({ action: "status", status: "disconnected" });
      return JSON.stringify({
        message: "The lock is new.",
        to: ally.as,
        direct: { phase: "play", notes: "The miller owes an explanation." },
      });
    },
    0,
  );
  assert.equal(hero.read().messages.at(-1)?.message, "The lock is new.");
  assert.equal(ally.read().pending, undefined);
});

test("An earlier question and a second roll cannot take the first ruling", async (t) => {
  const { hero, gm } = game(t);
  const ask = (skill: string) =>
    gm.send({
      direct: {
        request: {
          seat: hero.as,
          skill,
          intent: "Help",
          stakes: "Delay",
          secret: true,
        },
      },
    }).checks[0].id;
  const first = ask("Arcana"),
    second = ask("Arcana");
  hero.send({ message: "Is anyone else here?" });
  for (const check of [first, second]) hero.send({ action: "roll", check });
  const pending = () =>
    JSON.parse(prompt(gm.read(), "Mill").split("\n").at(-1)!).awaitingRuling;
  assert.deepEqual(pending(), []);
  gm.send({ message: "Only the miller." });
  assert.deepEqual(pending(), [first]);
  assert.equal(gm.read().pending?.checkId, first);
  assert.ok(hero.read().messages.every((m) => !("checkId" in m)));
  let count = 0;
  await turn(
    gm.read(),
    "Mill",
    undefined,
    async (op) => gm.send(op),
    async () =>
      JSON.stringify({
        message: "Wind rattles the door.",
        direct: {
          phase: "play",
          notes: "Two checks",
          rule: { id: count++ ? first : second, ruling: "A ward." },
        },
      }),
    0,
  );
  assert.equal(count, 2);
  assert.deepEqual(pending(), [second]);
});

test("A GM reply cannot consume a receipt without ruling on the original roll", async (t) => {
  const { gm, hero, ally } = game(t);
  const check = gm.send({
    direct: {
      request: {
        seat: hero.as,
        skill: "Diplomacy",
        secret: false,
        intent: "Borrow the key",
        stakes: "The miller may leave",
      },
    },
  }).checks[0];
  hero.send({
    action: "roll",
    check: check.id,
    original: { die: 17, modifier: 9 },
  });
  const legacy = gm.read();
  delete legacy.pending!.checkId;
  assert.deepEqual(
    JSON.parse(prompt(legacy, "Mill").split("\n").at(-1)!).awaitingRuling,
    [check.id],
  );
  let attempts = 0;
  await turn(
    gm.read(),
    "Mill",
    undefined,
    async (op) => gm.send(op),
    async (input) => {
      const data = JSON.parse(input.split("\n").at(-1)!);
      assert.deepEqual(data.awaitingRuling, [check.id]);
      assert.equal(data.checks[0].roll.total, 26);
      const direct = { phase: "play", notes: "The miller is here." };
      if (!attempts++)
        return JSON.stringify({ message: "Roll again.", direct });
      return JSON.stringify({
        message: "He hands over the key.",
        direct: { ...direct, rule: { id: check.id, ruling: "He trusts you." } },
      });
    },
    0,
  );
  assert.equal(attempts, 2);
  assert.equal(hero.read().checks[0].ruling, "He trusts you.");
  assert.deepEqual(
    ally.read().messages.map((m) => m.message),
    ["He hands over the key."],
  );
  assert.equal(gm.read().pending, undefined);
});

test("Reusable role briefs can be loaded separately and reject a GM/companion mix-up", () => {
  const seat = {
    origin: "https://table.example.invalid",
    campaign: randomUUID(),
    level: 3,
    username: "Seat",
    password: "fake",
    invite: "sample",
  };
  const template = (name: string) =>
    readFileSync(
      new URL("../tools/playtest/roles/" + name + ".md", import.meta.url),
      "utf8",
    );
  const scenario = template("gm");
  const gm = { ...seat, role: "gm" };
  assert.equal(seatConfiguration(gm, scenario).brief, scenario.trim());
  assert.equal(seatConfiguration({ ...gm, brief: "Inline" }).brief, "Inline");
  assert.throws(
    () => seatConfiguration({ ...gm, brief: "Inline" }, scenario),
    /one role brief/,
  );
  const pc = { ...seat, role: "companion" };
  assert.throws(() => seatConfiguration(pc, scenario), /different role/);
  for (const name of ["companion-a", "companion-b"]) {
    const brief = template(name);
    assert.throws(() => seatConfiguration(gm, brief), /different role/);
    assert.equal(seatConfiguration(pc, brief).brief, brief.trim());
  }
});

test("Typing is temporary, never transmits the draft, and stops on send, separation and closure", (t) => {
  const { gm, hero, ally } = game(t);
  const typing = (active = true, at = 100) =>
    hero.send({ action: "typing", active }, at);
  const seen = (at = 101) =>
    ally.read(at).seats.find((s) => s.id === hero.as)?.typing;
  const before = gm.read().revision;
  typing();
  assert.equal(seen(), true);
  assert.doesNotMatch(prompt(gm.read(101), "Mill"), /"typing"/);
  assert.equal(ally.read().messages.length, 0);
  assert.equal(gm.read().revision, before);
  assert.equal(gm.read().pending, undefined);
  assert.equal(seen(9000), undefined);
  assert.throws(
    () => hero.send({ action: "typing", active: true, as: ally.as }),
    /scene or party/,
  );
  typing();
  typing(false);
  assert.equal(seen(), undefined);
  typing();
  hero.send({ message: "Now." });
  assert.equal(seen(), undefined);
  typing();
  gm.send({ direct: { away: [ally.as] } });
  assert.equal(seen(), undefined);
  assert.throws(
    () => ally.send({ action: "typing", active: true }),
    /scene or party/,
  );
  gm.send({ direct: { away: [] } });
  assert.equal(seen(), undefined);
  typing();
  gm.send({ message: "Done.", direct: { phase: "complete" } });
  assert.equal(seen(), undefined);
  assert.throws(() => typing(), /scene or party/);
});

test("An entire-table address invites one GM response and respects the original audience", (t) => {
  const { gm, hero, ally } = game(t);
  const post = {
    message: "Everyone, any objections?",
    to: "table",
    key: randomUUID(),
  };
  hero.send(post);
  hero.send(post);
  const cue = gm.read().pending!;
  assert.equal(cue.recipient, "table");
  assert.deepEqual(
    ally.read().messages.map((m) => m.message),
    [post.message],
  );
  assert.equal(ally.read().pending, undefined);
  gm.send({ reply: cue.seq, message: "Wind shakes the door.", to: ally.as });
  assert.equal(ally.read().pending?.message, "Wind shakes the door.");
  ally.send({ message: "I have a rope.", reply: ally.read().pending!.seq });
  assert.equal(gm.read().pending, undefined);
  gm.send({ direct: { away: [ally.as] } });
  hero.send({ message: "For those still here.", to: "table" });
  gm.send({ message: "Just us.", to: "table" });
  assert.equal(gm.read().pending, undefined);
  gm.send({ direct: { away: [] } });
  assert.doesNotMatch(
    JSON.stringify(ally.read()),
    /For those still here|Just us/,
  );
});

test("A stalled GM reply can be retried only for the actual pending author, without repeating the post", async (t) => {
  const { gm, hero, ally } = game(t);
  hero.send({ message: "Open the scene.", to: "gm" });
  const seq = gm.read().pending!.seq;
  gm.send({ action: "status", status: "manual handoff" });
  const retry = { action: "retry", seat: "gm", seq };
  assert.equal(hero.read().retry?.seq, seq);
  assert.equal(ally.read().retry, undefined);
  assert.throws(() => ally.send(retry), /scene or party/);
  assert.throws(() => hero.send({ ...retry, seq: seq + 1 }), /scene or party/);
  hero.send(retry);
  assert.equal(
    gm.send({ action: "status", status: "manual handoff" }).seats[0].status,
    "retrying",
  );
  assert.equal(gm.read().pending?.seq, seq);
  await turn(
    gm.read(),
    "GM",
    undefined,
    async (op) => gm.send(op),
    async () =>
      JSON.stringify({
        message: "The clouds part.",
        direct: { phase: "play", notes: "Clear" },
      }),
    0,
  );
  assert.equal(hero.read().messages.length, 2);
  assert.equal(gm.read().pending, undefined);
  assert.throws(() => hero.send(retry), /scene or party/);
});

test("A farewell leaves the epilogue open for a requested check and the original result still reaches the GM", async (t) => {
  const { gm, hero } = game(t);
  const check = gm.send({
    direct: {
      phase: "epilogue",
      request: {
        seat: hero.as,
        skill: "Diplomacy",
        intent: "Appeal",
        stakes: "Dismissal",
        secret: false,
      },
    },
  }).checks[0];
  hero.send({ message: "A perfect end to the day." });
  const status = await turn(
    gm.read(),
    "GM",
    undefined,
    async (op) => gm.send(op),
    async () =>
      JSON.stringify({
        message: "The sun sets.",
        direct: { phase: "complete", notes: "Done" },
      }),
    0,
  );
  assert.notEqual(status, "manual");
  assert.equal(gm.read().phase, "epilogue");
  assert.equal(gm.read().pending, undefined);
  assert.ok(!hero.read().checks[0].cancelled);
  hero.send({
    action: "roll",
    check: check.id,
    original: { die: 17, modifier: 9 },
  });
  assert.equal(gm.read().pending?.checkId, check.id);
  assert.equal(gm.read().checks[0].roll?.total, 26);
  await turn(
    gm.read(),
    "GM",
    undefined,
    async (op) => gm.send(op),
    async () =>
      JSON.stringify({
        message: "The lantern goes out.",
        direct: {
          phase: "complete",
          notes: "Done",
          rule: { id: check.id, ruling: "They agree." },
        },
      }),
    0,
  );
  assert.equal(hero.read().checks[0].ruling, "They agree.");
  assert.equal(hero.read().phase, "complete");
  assert.equal(
    hero.read().messages.filter((m) => m.message === "The lantern goes out.")
      .length,
    1,
  );
});

test("An invalid automatic post can be corrected once without duplicating its cue", async (t) => {
  const { gm, hero } = game(t);
  hero.send({ message: "Will you open the gate?" });
  const attempts: string[] = [];
  let generated = 0;
  const result = await turn(
    gm.read(),
    "Gate",
    undefined,
    async (op) => {
      if ("key" in op) {
        attempts.push(String(op.key));
        if (attempts.length === 1)
          throw Object.assign(Error("private validation details"), {
            status: 400,
          });
      }
      return gm.send(op);
    },
    async (input) => {
      assert.doesNotMatch(input, /private validation details/);
      return JSON.stringify({
        message: ++generated === 1 ? "Rejected line" : "The gate opens.",
        direct: { phase: "play", notes: "The gatekeeper saw you." },
      });
    },
    0,
  );
  assert.equal(result, undefined);
  assert.equal(generated, 2);
  assert.equal(attempts[0], attempts[1]);
  assert.deepEqual(
    hero.read().messages.map((m) => m.message),
    ["Will you open the gate?", "The gate opens."],
  );
  assert.equal(gm.read().pending, undefined);
});

test("A concurrent change to the scene lets the next turn read fresh state", async (t) => {
  const { gm, hero } = game(t);
  hero.send({ message: "I look around." });
  const result = await turn(
    gm.read(),
    "Gate",
    undefined,
    async (op) => {
      if ("message" in op) {
        gm.send({ direct: { phase: "play", notes: "Updated scene" } });
        throw Object.assign(Error("stale"), { status: 409 });
      }
      return gm.send(op);
    },
    async () =>
      JSON.stringify({
        message: "Stale view",
        direct: { phase: "play", notes: "Old scene" },
      }),
    0,
  );
  assert.equal(result, undefined);
  assert.equal(gm.read().pending?.message, "I look around.");
  assert.equal(gm.read().notes, "Updated scene");
  assert.equal(hero.read().messages.length, 1);
});

test("An automatic ending cannot request a new roll at the same time", async (t) => {
  const { gm, hero } = game(t);
  hero.send({ message: "Please wrap up the adventure." });
  let attempts = 0;
  const result = await turn(
    gm.read(),
    "Gate",
    undefined,
    async (op) => gm.send(op),
    async () =>
      JSON.stringify({
        message: "The gate closes.",
        direct: {
          phase: "complete",
          notes: "Done",
          request: attempts++
            ? undefined
            : {
                seat: hero.as,
                skill: "Diplomacy",
                secret: false,
                intent: "Leave",
                stakes: "A delay",
              },
        },
      }),
    0,
  );
  assert.equal(result, undefined);
  assert.equal(attempts, 2);
  assert.equal(hero.read().phase, "complete");
  assert.equal(hero.read().checks.length, 0);
  assert.equal(hero.read().messages.length, 2);
});

test("A handoff identifies the failure without copying private content into a log", () => {
  const privateError = Error("private details of a scene or character");
  assert.equal(
    handoffReason(privateError),
    "Reply could not be prepared or delivered.",
  );
  assert.equal(
    handoffReason(new SyntaxError("private reply text")),
    "Unreadable reply.",
  );
  assert.equal(handoffReason(Error("timeout")), "Reply timed out.");
  assert.equal(
    handoffReason(Object.assign(privateError, { status: 409 })),
    "Server rejected the turn (HTTP 409).",
  );
});
