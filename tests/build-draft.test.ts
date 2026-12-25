import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  assemble,
  recommend,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import { Store } from "../packages/storage/store.ts";
import { client } from "./http-fixture.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42781";
const { server } = await import("../apps/api/server.ts");
const account = async (username: string) => {
  const user = client(server, "127.0.0.1:42781");
  assert.equal(
    (
      await user.send("register", {
        username,
        password: "draft test passphrase",
      })
    ).status,
    200,
  );
  return user;
};
test("Draft writes preserve partial forms, reject stale tabs, stay private and never create a character on read", async () => {
  const owner = await account("BuilderOne"),
    other = await account("BuilderTwo");
  const read = async (user = owner) =>
    (await user.send("build-draft", { action: "read" })).body;
  const origin = recommend({
    role: "Cleric",
    name: "Pip",
    deity: "Sarenrae",
    features: { Domain: "Healing" },
  });
  const first = assemble(origin, []);
  const second = propose(first),
    third = propose(nextLevel(first, second));
  const draft = {
    key: randomUUID(),
    origin: { ...origin, name: "" },
    target: 3,
    focus: 2,
    steps: { 2: { ...second, choices: { Class: "" } } },
    starting: { purchases: [], funds: "standard" },
    story: { shared: "Ring the bell.", private: "  Secret instruction.  " },
    profile: { pronouns: "they/them" },
    magic: [],
  };
  const request = {
    action: "save",
    writer: randomUUID(),
    sequence: 2,
    previous: null,
    draft,
  };
  const result = await owner.send("build-draft", request);
  assert.equal(result.status, 200);
  const revision = result.body.revision;
  await owner.send("build-draft", {
    ...request,
    sequence: 1,
    draft: { ...draft, target: 1 },
  });
  assert.deepEqual(await read(), {
    draft: JSON.parse(JSON.stringify(draft)),
    revision,
  });
  assert.deepEqual(await read(other), { draft: null, revision: null });
  assert.equal(
    (await owner.send("build-draft", { ...request, writer: randomUUID() }))
      .status,
    409,
  );
  assert.equal(
    (
      await owner.send("build-draft", {
        ...request,
        draft: { ...draft, target: 500 },
      })
    ).status,
    400,
  );
  const build = {
    data: origin,
    levels: [second, third],
    story: draft.story,
    profile: draft.profile,
    key: draft.key,
    draftRevision: revision,
  };
  assert.equal((await owner.send("build", build)).body.build.level, 3);
  assert.deepEqual((await owner.send("roster")).body.roster, []);
  assert.equal(
    (await other.send("build", { ...build, confirm: true })).status,
    409,
  );
  assert.deepEqual((await other.send("roster")).body.roster, []);
  const confirmed = await owner.send("build", { ...build, confirm: true });
  assert.deepEqual(confirmed.body.state.story, draft.story);
  assert.deepEqual(confirmed.body.state.profile, draft.profile);
  assert.doesNotMatch(
    JSON.stringify(confirmed.body.state.progress),
    /Secret instruction|Ring the bell/,
  );
  assert.equal((await read()).draft, null);
  assert.equal(
    (await owner.send("build-draft", { ...request, sequence: 3 })).status,
    409,
  );
  const retry = await owner.send("build", { ...build, confirm: true });
  assert.equal(retry.body.id, confirmed.body.id);
  assert.equal((await owner.send("roster")).body.roster.length, 1);
  const newer = await owner.send("build-draft", {
    ...request,
    writer: randomUUID(),
    previous: (await read()).revision,
  });
  assert.equal(
    (await owner.send("build-draft", { action: "discard", previous: revision }))
      .status,
    409,
  );
  assert.equal(
    (
      await owner.send("build-draft", {
        action: "discard",
        previous: newer.body.revision,
      })
    ).status,
    200,
  );
  assert.equal((await read()).draft, null);
  const root = new Store(":memory:");
  assert.throws(() => root.buildDraft(), /Sign in/);
  root.close();
});
