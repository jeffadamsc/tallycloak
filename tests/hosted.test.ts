import { test } from "node:test";
import assert from "node:assert/strict";
import { client } from "./http-fixture.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.GOOGLE_CLIENT_ID = "hosted-test";
process.env.GOOGLE_CLIENT_SECRET = "test-only";
const host = "tracker.example.com";
const origin = "https://" + host;
process.env.TALLYCLOAK_PUBLIC_ORIGIN = origin;
const { server } = await import("../apps/api/server.ts");
const tls = { origin, "x-forwarded-proto": "https" };

test("Only the configured HTTPS hostname reaches the hosted API", async () => {
  const a = client(server, host);
  const response = await a.send("session?next=%2Fsheet&tab=build", undefined, {
    "x-forwarded-proto": "http",
  });
  assert.equal(response.status, 308);
  assert.equal(
    response.headers.location,
    origin + "/v1/session?next=%2Fsheet&tab=build",
  );
  assert.equal(response.headers["set-cookie"], undefined);
  assert.equal((await a.send("session")).status, 403);
  assert.equal(
    (
      await a.send("session", undefined, {
        ...tls,
        "x-forwarded-proto": "https,http",
      })
    ).status,
    403,
  );
  assert.equal(
    (await a.send("session", undefined, { ...tls, host: "elsewhere.test" }))
      .status,
    403,
  );
  assert.equal(
    (await a.send("register", {}, { ...tls, origin: "https://elsewhere.test" }))
      .status,
    403,
  );
  const session = await a.send("session", undefined, tls);
  assert.equal(session.status, 200);
  assert.match(
    session.headers["strict-transport-security"],
    /max-age=31536000/,
  );
  assert.equal((await a.send("roster", undefined, tls)).status, 401);
});

test("Hosted registration never grants a stranger pack management and uses secure cookies", async () => {
  const a = client(server, host);
  const response = await a.send(
    "register",
    { username: "visitor", password: "test account password" },
    tls,
  );
  assert.equal(response.status, 200);
  assert.equal(response.body.user.managePacks, false);
  assert.match(response.headers["set-cookie"], /; Secure/);
  assert.deepEqual((await a.send("roster", undefined, tls)).body.roster, []);
  assert.equal((await a.send("toggle-pack", {}, tls)).status, 403);
  const logout = await a.send("logout", {}, tls);
  assert.match(logout.headers["set-cookie"], /; Secure/);
  assert.equal((await a.send("roster", undefined, tls)).status, 401);
  await a.send(
    "login",
    { username: "visitor", password: "test account password" },
    tls,
  );
  assert.deepEqual((await a.send("roster", undefined, tls)).body.roster, []);
});
test("Google's callback and temporary cookie use hosted HTTPS", async () => {
  const a = client(server, host);
  const response = await a.send("google", undefined, tls);
  assert.equal(response.status, 303);
  assert.match(response.headers["set-cookie"], /; Secure/);
  assert.equal(
    new URL(response.headers.location).searchParams.get("redirect_uri"),
    origin + "/v1/google/callback",
  );
  const denied = await a.send(
    "google/callback?error=access_denied",
    undefined,
    tls,
  );
  assert.match(denied.headers["set-cookie"], /; Secure/);
});
