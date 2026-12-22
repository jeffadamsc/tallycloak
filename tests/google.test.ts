import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { client } from "./http-fixture.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "4185";
process.env.GOOGLE_CLIENT_ID = "browser-client";
delete process.env.GOOGLE_CLIENT_SECRET;
const host = "127.0.0.1:4185";
test("Partial configuration keeps Google disabled", async () => {
  const { server } = await import("../apps/api/server.ts");
  const a = client(server, host);
  assert.equal((await a.send("session")).body.google, false);
  assert.equal((await a.send("google")).status, 404);
  assert.equal((await a.send("google/callback")).status, 404);
});

test("Google sign-in verifies the callback and token and keeps the same roster across email changes", async (t) => {
  process.env.GOOGLE_CLIENT_SECRET = "server-secret";
  const { server } = await import(
    new URL("../apps/api/server.ts?google", import.meta.url).href
  );
  const a = client(server, host),
    b = client(server, host);
  const session = async () => (await a.send("session")).body;
  assert.equal((await session()).google, true);
  const { privateKey, publicKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const encode = (x: unknown) =>
    Buffer.from(JSON.stringify(x)).toString("base64url");
  let settings: Record<string, unknown> = {},
    email = "user@example.test",
    params: URLSearchParams;
  let requests = 0,
    invalidSignature = false;
  t.mock.method(
    globalThis,
    "fetch",
    async (url: URL | string, options: RequestInit) => {
      if (String(url) === "https://www.googleapis.com/oauth2/v3/certs")
        return Response.json({
          keys: [
            {
              ...publicKey.export({ format: "jwk" }),
              kid: "test",
              alg: "RS256",
              use: "sig",
            },
          ],
        });
      requests++;
      const form = new URLSearchParams(String(options.body));
      assert.equal(String(url), "https://oauth2.googleapis.com/token");
      assert.equal(form.get("client_secret"), "server-secret");
      assert.equal(form.get("code"), "temporary");
      assert.equal(
        form.get("redirect_uri"),
        "http://" + host + "/v1/google/callback",
      );
      assert.equal(
        createHash("sha256")
          .update(form.get("code_verifier")!)
          .digest("base64url"),
        params.get("code_challenge"),
      );
      const now = Math.floor(Date.now() / 1000);
      const data =
        encode({ kid: "test", alg: "RS256" }) +
        "." +
        encode({
          iss: "https://accounts.google.com",
          aud: "browser-client",
          sub: "google-subject",
          nonce: params.get("nonce"),
          iat: now,
          exp: now + 600,
          email,
          email_verified: true,
          ...settings,
        });
      const signature = sign(
        "sha256",
        Buffer.from(data + (invalidSignature ? "x" : "")),
        privateKey,
      );
      return Response.json({
        access_token: "unused",
        token_type: "Bearer",
        id_token: data + "." + signature.toString("base64url"),
      });
    },
  );
  async function start() {
    const result = await a.send("google");
    const location = new URL(result.headers.location);
    assert.equal(location.origin, "https://accounts.google.com");
    assert.doesNotMatch(location.href, /server-secret/);
    params = location.searchParams;
    assert.ok(params.get("state") && params.get("nonce"));
    assert.equal(params.get("code_challenge_method"), "S256");
    assert.match(result.headers["set-cookie"], /SameSite=Lax/);
    return "google/callback?code=temporary&state=" + params.get("state");
  }
  const initial = await start();
  assert.equal((await b.send(initial)).headers.location, "/?auth=failed");
  assert.equal(
    (await a.send(initial + "bad")).headers.location,
    "/?auth=failed",
  );
  assert.equal(requests, 0);
  for (settings of [
    { aud: "elsewhere" },
    { iss: "https://elsewhere.example" },
    { exp: 1 },
    { nonce: "other" },
    { email_verified: false },
  ]) {
    assert.equal(
      (await a.send(await start())).headers.location,
      "/?auth=failed",
    );
    assert.equal((await session()).user, null);
  }
  settings = {};
  invalidSignature = true;
  assert.equal((await a.send(await start())).headers.location, "/?auth=failed");
  invalidSignature = false;
  const callback = await start(),
    oldCookie = a.cookie;
  assert.equal((await a.send(callback)).headers.location, "/");
  const first = await session();
  assert.equal(first.user.name, email);
  const id = (await a.send("roster")).body.roster[0].id;
  await a.send("logout", {});
  a.cookie = oldCookie;
  assert.equal((await a.send(callback)).headers.location, "/?auth=failed");
  assert.equal((await session()).user, null);
  email = "new@example.test";
  assert.equal((await a.send(await start())).headers.location, "/");
  assert.equal((await session()).user.id, first.user.id);
  assert.equal((await session()).user.name, email);
  assert.equal((await a.send("roster")).body.roster[0].id, id);
  await a.send("logout", {});
  settings = { sub: "second-subject" };
  assert.equal((await a.send(await start())).headers.location, "/");
  assert.notEqual((await session()).user.id, first.user.id);
});
