import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  recommend,
  assemble,
  nextLevel,
  propose,
} from "../../packages/domain/planner.ts";
import { characterBackup } from "../../tests/roster-fixture.ts";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { connect, turn, seatConfiguration } from "./room-agent.ts";
// Run from the project root. The entire table lives in this process.
// Only the three --check commands use subprocesses. No model runs.
const port = Number(process.env.TALLYCLOAK_REHEARSAL_PORT ?? "4206");
assert.ok(
  Number.isInteger(port) && port >= 1024 && port <= 65535,
  "Choose a loopback port between 1024 and 65535.",
);
process.env.TALLYCLOAK_MODEL = "";
process.env.PORT = String(port);
process.env.TALLYCLOAK_DB = ":memory:";
process.env.TALLYCLOAK_PUBLIC_ORIGIN = "";
process.env.GOOGLE_CLIENT_ID = "";
process.env.GOOGLE_CLIENT_SECRET = "";
const { server } = await import("../../apps/api/server.ts");
const origin = "http://127.0.0.1:" + port;
await new Promise((ok, fail) =>
  server.once("error", fail).listen(port, "127.0.0.1", ok),
);
async function worker(login, role) {
  const file = "tools/playtest/roles/" + role + ".md";
  const child = spawn(
    process.execPath,
    ["tools/playtest/room-agent.ts", origin, "--check", "--brief-file", file],
    { stdio: ["pipe", "inherit", "inherit"], timeout: 30000 },
  );
  child.stdin.end(JSON.stringify(login));
  const [code] = await once(child, "close");
  assert.equal(code, 0, role + " could not verify chat");
  const settings = seatConfiguration(login, readFileSync(file, "utf8"));
  const agent = await connect(settings, origin);
  await agent.chat({ action: "status", status: "ready" });
  return { ...agent, brief: settings.brief };
}

async function account(username) {
  const password = randomUUID();
  const send = async (path, body, headers = {}) => {
    const response = await fetch(origin + "/v1/" + path, {
      method: body ? "POST" : "GET",
      redirect: "error",
      headers: {
        Origin: origin,
        "Content-Type": "application/json",
        ...headers,
      },
      body: JSON.stringify(body),
    });
    assert.equal(response.status, 200, path);
    return response;
  };
  const logged = await send("register", { username, password });
  const headers = {
    Cookie: logged.headers.getSetCookie()[0].split(";")[0],
    "X-Tallycloak-Player": (await logged.json()).user.id,
  };
  return {
    username,
    password,
    api: async (path, body) => (await send(path, body, headers)).json(),
  };
}
try {
  const gm = await account("Guide");
  const {
    managed: [{ id, invite }],
  } = await gm.api("campaign", {
    action: "create",
    level: 3,
    name: "Isolated investigation",
  });
  const settings = (acc, character) => ({
    origin,
    campaign: id,
    invite,
    level: 3,
    username: acc.username,
    password: acc.password,
    role: character ? "companion" : "gm",
    character,
  });
  const runner = await worker(settings(gm), "gm");
  const members = [];
  for (const [name, role] of [
    ["Lead", "Psychic"],
    ["Fern", "Cleric"],
    ["Rose", "Fighter"],
  ]) {
    const player = await account(name);
    const { api } = player;
    await api("campaign", { action: "join", invite });
    const admin = await runner.chat({ action: "read" });
    assert.equal(admin.seats.length, members.length + 1);
    const {
      managed: [{ members: requests }],
    } = await gm.api("campaigns");
    const pending = requests.filter((member) => !member.active);
    assert.equal(pending.length, 1);
    await gm.api("campaign", { action: "add", id, member: pending[0].id });
    const ready = await api("campaign-readiness", { id });
    assert.equal(ready.level, 3);
    assert.equal(ready.gm, "ready");
    let sheet = assemble(recommend({ role, name }), []);
    while (sheet.build.level < 3) sheet = nextLevel(sheet, propose(sheet));
    sheet.story = {
      private: "Unshared diary",
      shared: "GM hook about a lantern",
    };
    const { key } = await api("validate", { raw: characterBackup(sheet) });
    const { id: actor } = await api("restore", { key, confirm: true });
    await api("campaign", { action: "choose", id, actor });
    const own = await api("campaign-room", { action: "read", actor, id });
    const chat = (data) =>
      api("campaign-room", { actor, id, as: own.as, ...data });
    members.push({ player, chat, own });
  }
  const [human, a, b] = members;
  const companion = await worker(settings(a.player, "Fern"), "companion-a");
  const other = await worker(settings(b.player, "Rose"), "companion-b");
  assert.equal(
    (await human.player.api("campaign-readiness", { id })).connected,
    2,
  );
  const say = async (message, to) =>
    human.chat({
      action: "post",
      message,
      key: randomUUID(),
      to,
      revision: (await human.chat({ action: "read" })).revision,
    });
  const answer = async (worker, result) => {
    const room = await worker.chat({ action: "read" });
    assert.ok(room.pending);
    const outcome = await turn(
      room,
      worker.brief,
      await worker.map?.(),
      worker.chat,
      async (input) => {
        assert.ok(input.includes(JSON.stringify(worker.brief)));
        if (worker === other)
          assert.doesNotMatch(input, /wick|lantern|doorman/);
        assert.doesNotMatch(input, /Unshared diary|GM hook about a lantern/);
        return JSON.stringify(result);
      },
      0,
    );
    assert.notEqual(outcome, "manual", "A scripted reply was rejected.");
    assert.equal(
      (await worker.chat({ action: "read" })).messages.at(-1).message,
      result.message,
    );
  };
  await say("I am ready.");
  await answer(runner, {
    message:
      "In the garden, a living guest shows you the forged death notice that brought everyone to her wake. “Help me prove I’m alive before they sell my house.”",
    direct: {
      notes: "The bellringer promised to return.",
      phase: "play",
      away: [b.own.as],
    },
  });
  await say("I volunteer a lead about a lantern.", a.own.as);
  await answer(companion, { message: "I saw the wick." });
  assert.doesNotMatch(
    JSON.stringify(await other.chat({ action: "read" })),
    /wick|lantern|bellringer/,
  );
  await say("I want to persuade the doorman.");
  await answer(runner, {
    message: "He might refuse and send for the guard.",
    direct: {
      phase: "play",
      notes: "The bellringer is coming.",
      request: {
        seat: human.own.as,
        skill: "Diplomacy",
        intent: "Open the door",
        stakes: "He may call the guard",
        secret: false,
      },
    },
  });
  const check = (await human.chat({ action: "read" })).checks[0].id;
  await human.chat({
    action: "roll",
    check,
    original: { die: 17, modifier: 9 },
  });
  await answer(runner, {
    message:
      "The door opens. The bellringer returns with the ledger, strikes out the death notice and calls off the sale. The guest invites you to stay for supper.",
    direct: {
      phase: "epilogue",
      notes: "All promises kept.",
      away: [],
      rule: { id: check, ruling: "He lets you through." },
    },
  });
  assert.doesNotMatch(
    JSON.stringify(await other.chat({ action: "read" })),
    /wick|lantern|doorman|Unshared diary/,
  );
  await say("Rose, how is she?", b.own.as);
  await answer(other, {
    message: "She’s set a place for herself at the head of the table.",
  });
  await say("Goodbye.");
  await answer(runner, {
    message: "The guest folds the notice and goes home.",
    direct: { phase: "complete", notes: "Done." },
  });
  const final = await human.chat({ action: "read" });
  assert.equal(final.phase, "complete");
  assert.equal(final.checks[0].roll.total, 26);
  assert.equal(
    final.messages.filter((m) => m.message.includes("goes home")).length,
    1,
  );
  console.log(
    "PASS · local HTTP, GM + stand-in lead + 2 companions · level 3 · scoped context, address, social check, commitment, finale.",
  );
} finally {
  server.closeAllConnections();
  server.close();
}
