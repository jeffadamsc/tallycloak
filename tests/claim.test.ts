import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { client } from "./http-fixture.ts";

test("The terminal claim returns the old roster to its owner without exposing it to the first player", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "tallycloak-claim-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  process.env.TALLYCLOAK_DB = join(dir, "wayfinder.sqlite");
  process.env.PORT = "4186";
  const old = new Store(process.env.TALLYCLOAK_DB);
  const original = old.create(sample, "");
  const backup = old.backup(original.id);
  old.close();
  const { server, startServer } = await import("../apps/api/server.ts");
  const messages: string[] = [];
  t.mock.method(
    server,
    "listen",
    (_port: number, _host: string, ready: () => void) => {
      ready();
      return server;
    },
  );
  t.mock.method(console, "log", (line: string) => messages.push(line));
  startServer(false);
  const code = messages
    .find((line) => line.includes("claim code"))
    ?.split(" ")
    .at(-1);
  assert.ok(code);
  const first = client(server, "127.0.0.1:4186"),
    owner = client(server, "127.0.0.1:4186");
  const password = "an isolated test password";
  const session = (
    await first.send("register", { username: "First", password })
  ).body;
  assert.equal(session.claimable, true);
  assert.equal(session.user.managePacks, false);
  assert.ok(!JSON.stringify(session).includes(code));
  assert.equal((await first.send("view?id=" + original.id)).status, 400);
  const login = (await owner.send("register", { username: "Owner", password }))
    .body;
  const claimed = (await owner.send("claim", { code })).body;
  assert.equal(claimed.claimable, false);
  assert.equal(claimed.user.managePacks, true);
  assert.equal(claimed.expires, login.expires);
  assert.deepEqual((await owner.send("session")).body, claimed);
  assert.deepEqual((await owner.send("backup?id=" + original.id)).body, backup);
  assert.equal((await first.send("claim", { code })).status, 400);
  assert.equal((await first.send("backup?id=" + original.id)).status, 400);
});
