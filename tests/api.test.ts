import { propSheets, propViewSheets } from "../packages/domain/map-props.ts";
import { miniatureSheets } from "../packages/domain/map-miniatures.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import type { View, Preview } from "../packages/storage/store.ts";
process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "4183";
const { server } = await import("../apps/api/server.ts");
const host = "127.0.0.1:4183";
const { client, restoreCharacter } = await import("./http-fixture.ts");
const player = client(server, host);
const registered = await player.send("register", {
  username: "TestUser",
  password: "testing a local roster",
});
const cookie = player.cookie;
function request<T>(
  path: string,
  data?: object | string,
  origin = "http://" + host,
) {
  return new Promise<{ status: number; body: T }>((resolve) => {
    const req = Object.assign(
      Readable.from(
        data
          ? [
              Buffer.from(
                typeof data === "string" ? data : JSON.stringify(data),
              ),
            ]
          : [],
      ),
      {
        url: "/v1/" + path,
        method: data ? "POST" : "GET",
        headers: {
          cookie,
          "x-tallycloak-player": registered.body.user.id,
          origin,
          host,
          "content-type": "application/json",
        },
      },
    );
    const response = {
      statusCode: 200,
      setHeader() {},
      writeHead(status: number) {
        this.statusCode = status;
        return this;
      },
      end(message: string) {
        resolve({
          status: this.statusCode,
          body: message ? JSON.parse(message) : null,
        });
      },
    };
    server.emit("request", req, response);
  });
}
test("loopback request handler protects imports, confirmations and cancellation", async () => {
  assert.equal(
    (await request("roster", undefined, "https://other.example")).status,
    403,
  );
  const raw = JSON.stringify({
    build: {
      name: "Maya",
      level: 5,
      class: "Ranger",
      ancestry: "Human",
      maxHP: 20,
      extra: 42,
    },
  });
  const { body: report } = await request<{ state: View["state"] }>("import", {
    raw,
  });
  const create = {
    key: randomUUID(),
    raw,
    state: { ...report.state, hp: 15, temp: 3 },
  };
  assert.equal((await request("create", create)).status, 400);
  const { body: v } = await request<View>("create", {
    ...create,
    confirm: true,
  });
  assert.equal(v.state.hp, 15);
  const preview = () =>
    request<Preview>("preview", {
      actor: v.id,
      revision: 1,
      ops: [{ kind: "damage", amount: 5 }],
    });
  const { body: p } = await preview();
  assert.equal((await request("confirm", { key: p.id })).status, 400);
  await request("cancel", { key: p.id });
  assert.equal(
    (await request("confirm", { key: p.id, confirm: true })).status,
    400,
  );
  const { body: next } = await preview();
  const { body: accepted } = await request<View>("confirm", {
    key: next.id,
    confirm: true,
  });
  assert.equal(accepted.state.hp, 13);
  assert.equal((await preview()).status, 409);
  const backup = (await request("backup?id=" + v.id)).body;
  const { body: copy } = await request<{ key: string }>("validate", {
    raw: JSON.stringify(backup),
  });
  assert.equal((await request("restore", copy)).status, 400);
  const { body: restored } = await request<View>("restore", {
    key: copy.key,
    confirm: true,
  });
  assert.notEqual(restored.id, v.id);
  assert.deepEqual(restored.state, accepted.state);
});

test("The API validates rest requests, supports explicit GM overrides and reverses the complete change", async () => {
  const raw = JSON.stringify({
    build: {
      name: "Ada",
      level: 3,
      class: "Fighter",
      ancestry: "Human",
      maxHP: 24,
    },
  });
  const {
    body: { state },
  } = await request<{ state: View["state"] }>("import", { raw });
  const { body: v } = await request<View>("create", {
    raw,
    state: { ...state, hp: 5 },
    key: randomUUID(),
    confirm: true,
  });
  const context = { actor: v.id, revision: v.revision };
  const preview = (op: object) =>
    request<Preview>("preview", { ...context, ops: [op] });
  const op = { kind: "longRest", advance: false, prepare: true, healing: 6 };
  assert.equal((await preview({ ...op, advance: 1 })).status, 400);
  assert.equal((await preview({ ...op, healing: -4 })).status, 400);
  assert.equal(
    (await request("assistant", { ...context, consent: false })).status,
    400,
  );
  const { body: p } = await preview(op);
  assert.ok(p.changes.some((c) => c.field === "HP"));
  const { body: t } = await request<View>("confirm", {
    key: p.id,
    confirm: true,
  });
  assert.equal(t.state.hp, 11);
  assert.equal(t.state.time, state.time);
  assert.equal((await preview(op)).status, 409);
  const { body: undo } = await request<View>("reverse", {
    actor: t.id,
    revision: t.revision,
    direction: "undo",
    key: randomUUID(),
  });
  assert.deepEqual(undo.state, v.state);
});

test("The server rejects unknown routes and incorrect read or write methods", async () => {
  assert.equal((await request("roster", {})).status, 403);
  assert.equal((await request("preview")).status, 403);
  assert.equal((await request("unknown-route", {})).status, 400);
});
test("The HTTP preview, approval, history and undo keep a persistent roll and session note atomic", async () => {
  const id = await restoreCharacter(player);
  const { body: view } = await request<View>("view?id=" + id);
  const state = view.state;
  const { body: plan } = await request<Preview>("preview", {
    actor: view.id,
    revision: view.revision,
    ops: [
      { kind: "notes", notes: "Fire in round 3" },
      { kind: "persistent", label: "fire", formula: "1d6" },
      {
        kind: "persistentTick",
        rolls: [{ label: "fire", faces: [3], face: 15, dc: 15 }],
      },
    ],
  });
  assert.ok(plan.id);
  assert.deepEqual(
    (await request<View>("view?id=" + view.id)).body.state,
    state,
  );
  const { body: after } = await request<View>("confirm", {
    key: plan.id,
    confirm: true,
  });
  assert.equal(after.state.notes, "Fire in round 3");
  assert.equal(after.state.persistent, undefined);
  assert.equal(after.state.hp, state.hp - Math.max(0, 3 - state.temp));
  const undo = await request<View>("reverse", {
    direction: "undo",
    actor: after.id,
    revision: after.revision,
    key: randomUUID(),
  });
  assert.deepEqual(undo.body.state, state);
});

test("Static routes serve only the app assets, cache images and deny unlisted paths", async (t) => {
  const { mkdtempSync, mkdirSync, writeFileSync, rmSync } =
    await import("node:fs");
  const { tmpdir } = await import("node:os");
  const { join } = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(), "tallycloak-static-"));
  const old = process.cwd();
  t.after(() => {
    process.chdir(old);
    rmSync(dir, { recursive: true, force: true });
  });
  process.chdir(dir);
  mkdirSync("dist");
  async function get(url: string, method = "GET") {
    return new Promise<{
      status: number;
      headers: Record<string, string>;
      body: string;
    }>((resolve) => {
      const req = Object.assign(Readable.from([]), {
        url,
        method,
        headers: { host },
      });
      const headers: Record<string, string> = {};
      const response = {
        statusCode: 200,
        setHeader(k: string, v: string) {
          headers[k] = v;
        },
        writeHead(status: number) {
          this.statusCode = status;
          return this;
        },
        end(message?: Buffer) {
          resolve({
            status: this.statusCode,
            headers,
            body: message?.toString() ?? "",
          });
        },
      };
      server.emit("request", req, response);
    });
  }
  assert.equal((await get("/miniatures.webp")).status, 404);
  for (const [file, mime] of [
    ...[
      ...miniatureSheets,
      ...propSheets,
      ...propViewSheets,
      "map-terrain",
    ].map((name) => [name + ".webp", "image/webp"]),
    ["index.html", "text/html"],
    ["main.css", "text/css"],
    ["main.js", "text/javascript"],
    ["favicon.svg", "image/svg+xml"],
    ["elara.png", "image/png"],
    ["valley.png", "image/png"],
  ]) {
    writeFileSync("dist/" + file, file);
    const response = await get(
      file === "index.html" ? "/" : "/" + file + "?v=1",
    );
    assert.equal(response.status, 200);
    assert.equal(response.body, file);
    const head = await get(file === "index.html" ? "/" : "/" + file, "HEAD");
    assert.equal(head.status, 200);
    assert.equal(head.body, "");
    if (file === "index.html") assert.equal((await get("")).body, file);
    assert.equal(response.headers["Content-Type"], mime + "; charset=utf-8");
    assert.equal(
      response.headers["Cache-Control"],
      mime === "image/png" || mime === "image/webp"
        ? "private,max-age=86400"
        : "no-store",
    );
    assert.equal(response.headers["X-Content-Type-Options"], "nosniff");
  }
  writeFileSync("dist/main.js.map", "internal");
  for (const path of ["/main.js.map", "/index.html", "/other"])
    assert.equal((await get(path)).status, 404);
});
test("Opening an old roster preserves earlier saves without adding another sample", async () => {
  const { characterBackup } = await import("./roster-fixture.ts");
  const { sample } = await import("../packages/test-fixtures/sample.ts");
  const old = client(server, host);
  await old.send("register", {
    username: "legacy",
    password: "test legacy roster",
  });
  const id = await restoreCharacter(
    old,
    characterBackup({ ...sample, sample: true }),
  );
  for (let i = 0; i < 2; i++) {
    const { roster } = (await old.send("roster")).body;
    assert.deepEqual(
      roster.map((r: { id: string }) => r.id),
      [id],
    );
    assert.equal(
      (await old.send("view?id=" + id)).body.state.build.name,
      sample.build.name,
    );
  }
});

test("Startup binds only loopback and the opt-in opener receives the local URL after listen", async (t) => {
  const { startServer } = await import("../apps/api/server.ts");
  const launched: string[][] = [];
  const launch = (
    command: string,
    args: string[],
    options: { stdio: "ignore" },
  ) => {
    assert.equal(options.stdio, "ignore");
    launched.push([command, ...args]);
  };
  const callbacks: Array<() => void> = [];
  t.mock.method(
    server,
    "listen",
    (port: number, address: string, callback: () => void) => {
      assert.equal(address, "127.0.0.1");
      assert.equal(port, 4183);
      callbacks.push(callback);
      return server;
    },
  );
  const messages: string[] = [];
  t.mock.method(console, "log", (line: string) => messages.push(line));
  startServer(false, launch);
  assert.equal(messages.length, 0);
  callbacks[0]();
  assert.equal(launched.length, 0);
  startServer(true, launch);
  assert.equal(launched.length, 0);
  callbacks[1]();
  assert.deepEqual(launched, [["/usr/bin/open", "http://127.0.0.1:4183/"]]);
  assert.equal(messages.length, 2);
  assert.match(messages[1], /http:\/\/127\.0\.0\.1:4183\//);
  const initial = process.env.TALLYCLOAK_OPEN;
  try {
    process.env.TALLYCLOAK_OPEN = "1";
    startServer(undefined, launch);
    callbacks[2]();
    assert.equal(launched.length, process.platform === "darwin" ? 2 : 1);
  } finally {
    if (initial === undefined) delete process.env.TALLYCLOAK_OPEN;
    else process.env.TALLYCLOAK_OPEN = initial;
  }
});

test("Malformed or oversized changes leave the character roster intact", async () => {
  const before = await request("roster");
  assert.equal((await request("packs")).status, 200);
  for (const [data, message] of [
    ["{", "Invalid JSON. Check the exported file."],
    ["x".repeat(4 * 1024 * 1024 + 1), "File too large"],
  ]) {
    const result = await request<{ error: string }>("preview", data);
    assert.equal(result.status, 400);
    assert.equal(result.body.error, message);
  }
  assert.deepEqual(await request("roster"), before);
});

test("A request stream failing without an Error returns a generic message and leaves the roster intact", async () => {
  const before = await request("roster");
  const stream = Object.assign(
    Readable.from(
      (async function* () {
        yield Buffer.from("{");
        throw "incomplete packet";
      })(),
    ),
    {
      url: "/v1/create",
      method: "POST",
      headers: {
        cookie,
        "x-tallycloak-player": registered.body.user.id,
        host,
        origin: "http://" + host,
        "content-type": "application/json",
      },
    },
  );
  const response = await new Promise<{ status: number; error: string }>(
    (resolve) => {
      const result = {
        statusCode: 200,
        setHeader() {},
        end(text: string) {
          resolve({ status: this.statusCode, error: JSON.parse(text).error });
        },
      };
      server.emit("request", stream, result);
    },
  );
  assert.deepEqual(response, { status: 400, error: "Request failed" });
  assert.deepEqual(await request("roster"), before);
});

for (const legacy of [false, true])
  test(
    legacy
      ? "Direct startup reuses the original Wayfinder roster without creating a second database"
      : "Direct startup initializes a new default roster in the launch directory",
    { timeout: 30000 },
    async (t) => {
      const { spawn } = await import("node:child_process");
      const { existsSync, mkdirSync, mkdtempSync, rmSync, statSync } =
        await import("node:fs");
      const { tmpdir } = await import("node:os");
      const { join } = await import("node:path");
      const { fileURLToPath } = await import("node:url");
      const dir = mkdtempSync(join(tmpdir(), "tallycloak-boot-"));
      const previous = join(dir, ".data", "wayfinder.sqlite");
      const current = join(dir, ".data", "tallycloak.sqlite");
      if (legacy) {
        const { DatabaseSync } = await import("node:sqlite");
        mkdirSync(join(dir, ".data"));
        new DatabaseSync(previous).close();
      }
      const worker = spawn(
        process.execPath,
        [fileURLToPath(new URL("../apps/api/server.ts", import.meta.url))],
        {
          cwd: dir,
          env: {
            ...process.env,
            PORT: "0",
            TALLYCLOAK_OPEN: "0",
            TALLYCLOAK_DB: "",
            TALLYCLOAK_MODEL: "",
          },
          stdio: ["ignore", "pipe", "pipe"],
        },
      );
      const closed = once(worker, "close");
      t.after(async () => {
        if (worker.exitCode === null && !worker.signalCode) worker.kill();
        await closed;
        rmSync(dir, { force: true, recursive: true });
      });
      let errors = "";
      worker.stderr.on("data", (s) => (errors += s));
      const banner = await Promise.race([
        once(worker.stdout, "data").then(([line]) => String(line)),
        closed.then(() => errors),
      ]);
      assert.match(banner, /Tallycloak running at http:\/\/127\.0\.0\.1:/);
      assert.ok(statSync(legacy ? previous : current).size > 0);
      assert.equal(existsSync(legacy ? current : previous), false);
    },
  );

test("A Disarm preview preserves the item through confirmation, backup and Undo", async () => {
  const actor = await restoreCharacter(player);
  const { body: before } = await request<View>("view?id=" + actor);
  const preview = (action: string) =>
    request<Preview>("preview", {
      actor,
      revision: before.revision,
      ops: [{ kind: "grip", index: 0, action }],
    });
  assert.equal((await preview("Pick up")).status, 400);
  const { body: plan } = await preview("Loosen");
  assert.ok(
    plan.changes.some(
      (c) => c.field === "Shortbow" && c.after === "Weakened grip",
    ),
  );
  assert.deepEqual(
    (await request<View>("view?id=" + actor)).body.state,
    before.state,
  );
  const { body: after } = await request<View>("confirm", {
    key: plan.id,
    confirm: true,
  });
  assert.equal(after.state.items[0].grip, "loose");
  const backup = (await request("backup?id=" + actor)).body;
  const {
    body: { key },
  } = await request<{ key: string }>("validate", {
    raw: JSON.stringify(backup),
  });
  const restored = await request<View>("restore", { key, confirm: true });
  assert.deepEqual(restored.body.state, after.state);
  const undo = await request<View>("reverse", {
    actor,
    revision: after.revision,
    direction: "undo",
    key: randomUUID(),
  });
  assert.deepEqual(undo.body.state, before.state);
});
test("rules questions are independent of sheet selection and reject extra state", async () => {
  const reply = await request<{ answer: string; refs: unknown[] }>("rules", {
    question: "initiative tie",
  });
  assert.equal(reply.status, 200);
  assert.match(reply.body.answer, /GM/);
  assert.ok(reply.body.refs.length);
  assert.equal(
    (await request("rules", { question: "Aid", actor: randomUUID() })).status,
    400,
  );
  assert.equal((await request("rules")).status, 403);
});
