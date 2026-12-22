import { test } from "node:test";
import assert from "node:assert/strict";
import { PNG } from "pngjs";
import { client, restoreCharacter } from "./http-fixture.ts";
import { Store } from "../packages/storage/store.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "4187";
const { server } = await import("../apps/api/server.ts");
const browser = () => client(server, "127.0.0.1:4187");
const pixels = Buffer.alloc(384 * 384 * 4, 123).toString("base64");

test("Only the owner can read, replace or remove an individual portrait", async () => {
  const owner = browser(),
    other = browser(),
    guest = browser();
  for (const [player, username] of [
    [owner, "Alice"],
    [other, "Bob"],
  ] as const)
    await player.send("register", {
      username,
      password: "test character portraits",
    });
  const actor = await restoreCharacter(owner);
  const second = await restoreCharacter(owner);
  const upload = { actor, previous: null, pixels };
  const endpoint = "set-portrait";
  assert.equal((await guest.send(endpoint, upload)).status, 401);
  assert.equal((await other.send(endpoint, upload)).status, 400);
  assert.equal(
    (await owner.send(endpoint, upload, { "x-tallycloak-player": "stale" }))
      .status,
    401,
  );
  const first = await owner.send(endpoint, upload);
  assert.equal(first.status, 200);
  const { portrait } = first.body;
  assert.ok(portrait);
  const url = "portrait?id=" + portrait;
  const image = await owner.send(url);
  assert.equal(image.headers["content-type"], "image/png");
  assert.equal(image.headers["cache-control"], "no-store");
  const png = PNG.sync.read(image.body);
  assert.equal(png.width, 384);
  assert.equal(png.height, 384);
  assert.equal(png.data.toString("base64"), pixels);
  assert.equal((await guest.send(url)).status, 401);
  assert.equal((await other.send(url)).status, 400);
  assert.equal(
    (await other.send(endpoint, { actor, previous: portrait, pixels: null }))
      .status,
    400,
  );
  assert.equal((await owner.send("view?id=" + second)).body.portrait, null);
  assert.equal(
    (await owner.send("roster")).body.roster.find(
      (r: { id: string }) => r.id === actor,
    ).portrait,
    portrait,
  );
  assert.equal((await owner.send(endpoint, upload)).status, 409);
  const change = {
    ...upload,
    previous: portrait,
    pixels: Buffer.alloc(384 * 384 * 4, 255).toString("base64"),
  };
  const next = (await owner.send(endpoint, change)).body;
  assert.ok(next.portrait);
  assert.notEqual(next.portrait, portrait);
  assert.equal((await owner.send(url)).status, 400);
  const cleared = await owner.send(endpoint, {
    actor,
    previous: next.portrait,
    pixels: null,
  });
  assert.equal(cleared.body.portrait, null);
  assert.equal((await owner.send("portrait?id=" + next.portrait)).status, 400);
});

test("Invalid uploads and malformed backups never change a saved portrait", async () => {
  const player = browser();
  await player.send("register", {
    username: "Checker",
    password: "test portrait checks",
  });
  const actor = await restoreCharacter(player);
  const result = await player.send("set-portrait", {
    actor,
    previous: null,
    pixels,
  });
  assert.equal(result.status, 200);
  const previous = result.body.portrait;
  for (const value of [
    "data:image/svg+xml,<svg/>",
    pixels + "AAAA",
    "!" + pixels.slice(1),
    pixels.slice(4),
  ]) {
    const response = await player.send("set-portrait", {
      actor,
      previous,
      pixels: value,
    });
    assert.equal(response.status, 400);
    assert.match(response.body.error, /portrait/i);
  }
  const backup = (await player.send("backup?id=" + actor)).body;
  assert.equal(backup.portraitRGBA, pixels);
  assert.equal(
    (
      await player.send("validate", {
        raw: JSON.stringify({ ...backup, portraitRGBA: "invalid" }),
      })
    ).status,
    400,
  );
});

test("Portraits survive restart and backup without being copied into history or affecting undo", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "portrait-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "test.sqlite");
  const store = new Store(path).forOwner("player");
  const actor = store.create(sample, "").id;
  const before = store.backup(actor);
  const plan = store.preview(actor, 1, [{ kind: "damage", amount: 4 }], "ui");
  const { portrait } = store.setPortrait(actor, null, pixels);
  assert.ok(portrait);
  assert.deepEqual(store.backup(actor).events, before.events);
  store.execute(plan.id);
  store.close();
  const reopened = new Store(path).forOwner("player");
  t.after(() => reopened.close());
  assert.equal(reopened.reverse(actor, 2, "undo", "undo").portrait, portrait);
  const backup = reopened.backup(actor);
  const fork = reopened.restore(backup);
  assert.ok(fork.portrait);
  assert.notEqual(fork.portrait, portrait);
  assert.deepEqual(reopened.backup(fork.id), backup);
  assert.equal(reopened.restore(before).portrait, null);
});
