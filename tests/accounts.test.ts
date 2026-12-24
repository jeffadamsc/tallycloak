import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { client, restoreCharacter } from "./http-fixture.ts";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "4184";
process.env.GOOGLE_CLIENT_ID = "partial";
delete process.env.GOOGLE_CLIENT_SECRET;
const { server } = await import("../apps/api/server.ts");
const browser = () => client(server, "127.0.0.1:4184");
const credentials = { username: "River", password: "a long unique passphrase" };

test("Partial configuration keeps Google disabled", async () => {
  const a = browser();
  assert.equal((await a.send("session")).body.google, false);
  assert.equal((await a.send("google")).status, 404);
  assert.equal((await a.send("google/callback")).status, 404);
});

test("Anonymous requests never reach character and pack routes", async () => {
  const guest = browser();
  for (const route of ["roster", "packs", "view", "backup", "catalog"])
    assert.equal((await guest.send(route)).status, 401);
  for (const route of [
    "create",
    "import",
    "preview",
    "assistant",
    "rules",
    "claim",
    "restore",
    "install-pack",
  ])
    assert.equal((await guest.send(route, {})).status, 401);
  const session = await guest.send("session");
  assert.deepEqual(session.body, {
    user: null,
    expires: null,
    google: false,
    claimable: false,
  });
  assert.equal(
    (
      await guest.send("register", credentials, {
        origin: "http://elsewhere.test",
      })
    ).status,
    403,
  );
  assert.equal(
    (await guest.send("register", { ...credentials, password: "short" }))
      .status,
    400,
  );
});
test("Password sessions are private, revocable and case insensitive for usernames", async (t) => {
  const a = browser(),
    b = browser();
  const created = await a.send("register", credentials);
  assert.equal(created.status, 200);
  assert.equal(created.body.user.name, "River");
  assert.equal(created.body.user.managePacks, true);
  assert.match(created.headers["set-cookie"], /HttpOnly/);
  assert.match(created.headers["set-cookie"], /SameSite=Strict/);
  assert.doesNotMatch(
    JSON.stringify(created.body),
    /passphrase|salt|hash|token/i,
  );
  assert.deepEqual((await a.send("session")).body, created.body);
  const stale = browser();
  stale.cookie = a.cookie;
  assert.equal((await stale.send("import", {})).status, 401);
  assert.equal(
    (await a.send("import", {}, { "x-tallycloak-player": "someone-else" }))
      .status,
    401,
  );
  assert.ok(created.body.expires > Date.now());
  const alias = { ...credentials, username: "river" };
  assert.equal((await b.send("register", alias)).status, 400);
  const other = await b.send("register", { ...credentials, username: "Ocean" });
  assert.equal(other.body.user.managePacks, false);
  assert.equal((await b.send("toggle-pack", {})).status, 403);
  assert.deepEqual((await a.send("roster")).body.roster, []);
  assert.deepEqual((await b.send("roster")).body.roster, []);
  const id = await restoreCharacter(a);
  const sibling = await restoreCharacter(b);
  assert.notEqual(id, sibling);
  assert.equal(
    (
      await b.send("roster", undefined, {
        "x-tallycloak-player": created.body.user.id,
      })
    ).status,
    401,
  );
  for (const route of ["view", "backup"])
    assert.equal((await b.send(route + "?id=" + id)).status, 400);
  const action = {
    actor: id,
    revision: 1,
    ops: [{ kind: "damage", amount: 2 }],
  };
  assert.equal((await b.send("preview", action)).status, 400);
  const review = (await a.send("preview", action)).body;
  const approval = { key: review.id, confirm: true };
  await b.send("cancel", approval);
  assert.equal((await b.send("confirm", approval)).status, 400);
  assert.equal((await a.send("confirm", approval)).body.revision, 2);
  assert.equal((await b.send("confirm", approval)).status, 400);
  assert.equal(
    (
      await b.send("reverse", {
        actor: id,
        revision: 2,
        direction: "undo",
        key: randomUUID(),
      })
    ).status,
    400,
  );
  const raw = JSON.stringify((await a.send("backup?id=" + id)).body);
  const key = (await a.send("validate", { raw })).body.key;
  assert.equal((await b.send("restore", { key, confirm: true })).status, 400);
  const otherBackup = JSON.stringify(
    (await b.send("backup?id=" + sibling)).body,
  );
  for (let i = 0; i < 4; i++)
    assert.equal((await b.send("validate", { raw: otherBackup })).status, 200);
  assert.equal((await a.send("restore", { key, confirm: true })).status, 200);
  const stolen = a.cookie;
  assert.equal((await a.send("logout", {})).status, 200);
  assert.equal(a.cookie, "");
  a.cookie = stolen;
  assert.equal((await a.send("roster")).status, 401);
  assert.equal(
    (await a.send("login", { ...alias, password: "wrong password value" }))
      .status,
    401,
  );
  assert.equal(
    (await a.send("login", alias)).body.user.id,
    created.body.user.id,
  );
  assert.notEqual(a.cookie, stolen);
  assert.equal((await a.send("roster")).body.roster.length, 2);
  t.mock.method(Date, "now", () => Date.parse("2100-01-01"));
  assert.equal((await a.send("roster")).status, 401);
});
test("Repeated invalid logins are throttled", async () => {
  const a = browser();
  let status = 0;
  for (let n = 0; n < 7; n++)
    status = (await a.send("login", { ...credentials, username: "missing" }))
      .status;
  assert.equal(status, 429);
});
test("Only the terminal code grants the existing roster and shared pack management", async (t) => {
  const { Accounts } = await import("../apps/api/accounts.ts");
  const db = new Store(":memory:");
  t.after(() => db.close());
  const old = db.create(sample, "");
  const accounts = new Accounts(db);
  const a = await accounts.password("register", credentials);
  const b = await accounts.password("register", {
    ...credentials,
    username: "Nora",
  });
  assert.equal(a.managePacks, false);
  const code = accounts.claimCode!;
  assert.ok(code);
  assert.throws(() => accounts.claim(a, "wrong"));
  assert.deepEqual(db.forOwner(a.id).roster(), []);
  const reopened = new Accounts(db);
  assert.throws(() => reopened.claim(a, code));
  const currentCode = reopened.claimCode!;
  reopened.claim(b, currentCode);
  assert.equal(reopened.claimCode, undefined);
  assert.throws(() => reopened.claim(a, currentCode));
  assert.deepEqual(db.forOwner(b.id).view(old.id), old);
  assert.equal(
    (await reopened.password("login", { ...credentials, username: "Nora" }))
      .managePacks,
    true,
  );
  assert.equal(new Accounts(db).claimCode, undefined);
});
