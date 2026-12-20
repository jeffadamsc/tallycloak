import { test } from "node:test";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { randomUUID } from "node:crypto";
import type { View, Preview } from "../packages/storage/store.ts";
process.env.WAYFINDER_DB = ":memory:";
process.env.PORT = "4183";
const { server } = await import("../apps/api/server.ts");
const host = "127.0.0.1:4183";
function request<T>(path: string, data?: object, origin = "http://" + host) {
  return new Promise<{ status: number; body: T }>((resolve) => {
    const req = Object.assign(
      Readable.from(data ? [Buffer.from(JSON.stringify(data))] : []),
      {
        url: "/v1/" + path,
        method: data ? "POST" : "GET",
        headers: { origin, host, "content-type": "application/json" },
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
