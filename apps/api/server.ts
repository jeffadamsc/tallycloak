import { act } from "../../packages/domain/engine.ts";
import { outfit } from "../../packages/domain/starting.ts";
import { assemble } from "../../packages/domain/planner.ts";
import { creation, levels } from "../../packages/domain/progression.ts";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { packStore } from "../../packages/storage/packs.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Store, validateBackup } from "../../packages/storage/store.ts";
import {
  checkImport,
  readBuild,
  blank,
} from "../../packages/importers/pathbuilder.ts";
import { batch } from "../../packages/domain/model.ts";
import { rangerSample } from "../../packages/test-fixtures/ranger.ts";
import { PlayerCatalog } from "../../packages/storage/reference.ts";
import { ask, assistantModel, ollama } from "../../packages/ai/assistant.ts";
const port = Number(process.env.PORT ?? 4173);
const host = "127.0.0.1:" + port;
mkdirSync(".data", { recursive: true, mode: 0o700 });
// Open an existing roster in place, including SQLite's journal and sidecars.
const database = process.env.TALLYCLOAK_DB ?? process.env.WAYFINDER_DB;
const store = new Store(
  database ||
    (existsSync(".data/wayfinder.sqlite") &&
    !existsSync(".data/tallycloak.sqlite")
      ? ".data/wayfinder.sqlite"
      : ".data/tallycloak.sqlite"),
);
const catalog = new PlayerCatalog(store.db);
const packRequest = packStore(store, catalog);
export function ensureStarter(store: Store) {
  const saves = store.roster();
  if (
    !saves.length ||
    (!saves.some((x) => x.sample && x.editable) &&
      saves.some((x) => x.sample && !store.view(x.id).state.progress))
  ) {
    // A stable receipt keeps the starter idempotent across restarts and leaves prior saves intact.
    store.create(rangerSample(), "", "starter-ranger-2");
  }
}
ensureStarter(store);
const id = z.string().uuid(),
  revision = z.number().int().positive();
const active = z.object({ actor: id, revision });
const imports = new Map<
  string,
  { data: ReturnType<typeof validateBackup>; expires: number }
>();
export async function api(
  path: string,
  params: URLSearchParams,
  value: unknown,
) {
  const b = z.record(z.unknown()).parse(value);
  switch (path) {
    case "packs":
    case "review-pack":
    case "install-pack":
    case "toggle-pack":
      return packRequest(path, b);
    case "roster":
      return {
        roster: store.roster(),
        model: assistantModel(),
      };
    case "view":
      return store.view(id.parse(params.get("id")));
    case "catalog":
      if (params.has("page"))
        return catalog.browse(
          (params.get("q") || "").slice(0, 120),
          params.get("kind") || "",
          Number(params.get("page")),
          params.get("level") ? Number(params.get("level")) : undefined,
          params.get("source") ?? "",
        );
      return catalog.search(
        (params.get("q") || "").slice(0, 120),
        params.get("kind") || "",
      );
    case "backup":
      return store.backup(id.parse(params.get("id")));
    case "import":
      return b.raw
        ? readBuild(z.string().parse(b.raw))
        : { state: blank(), unknown: [], warnings: [], adapter: "manual" };
    case "build": {
      const built = assemble(
        creation.parse(b.data),
        levels.parse(b.levels ?? []),
      );
      const equipped =
        b.starting === undefined ? built : outfit(built, b.starting);
      const state =
        b.magic === undefined
          ? equipped
          : act(equipped, [
              {
                kind: "spellPlan",
                ranks: b.magic as { rank: number; labels: string[] }[],
              },
            ]).state;
      if (b.confirm !== true) return state;
      return store.create(state, "", id.parse(b.key));
    }
    case "create": {
      const raw = z.string().parse(b.raw);
      if (b.confirm !== true) throw new Error("Confirm starting values first");
      return store.create(
        checkImport(b.state as Parameters<typeof checkImport>[0], raw),
        raw,
        id.parse(b.key),
      );
    }
    case "validate": {
      const data = validateBackup(JSON.parse(z.string().parse(b.raw))),
        key = randomUUID();
      for (const [k, p] of imports)
        if (p.expires < Date.now()) imports.delete(k);
      if (imports.size >= 4) imports.delete(imports.keys().next().value!);
      imports.set(key, { data, expires: Date.now() + 300000 });
      return {
        key,
        state: data.events.at(-1)!.state,
        count: data.events.length,
      };
    }
    case "restore": {
      const key = id.parse(b.key),
        p = imports.get(key);
      if (!p || p.expires < Date.now() || b.confirm !== true)
        throw new Error("Review your backup again");
      return store.restore(p.data, key);
    }
    case "preview": {
      const a = active.parse(b);
      return store.preview(a.actor, a.revision, batch.parse(b.ops), "ui");
    }
    case "confirm": {
      if (b.confirm !== true) throw new Error("Confirmation required");
      return store.execute(id.parse(b.key));
    }
    case "cancel":
      store.plans.delete(id.parse(b.key));
      return {};
    case "reverse": {
      const a = active.parse(b);
      return store.reverse(
        a.actor,
        a.revision,
        z.enum(["undo", "redo"]).parse(b.direction),
        id.parse(b.key),
      );
    }
    case "assistant": {
      const a = active.parse(b);
      if (!assistantModel() || b.consent !== true)
        throw new Error("Enable the local assistant first");
      return ask(
        store,
        catalog,
        ollama,
        a.actor,
        a.revision,
        z.string().trim().min(1).max(1500).parse(b.message),
      );
    }
    default:
      throw new Error("Unknown route");
  }
}
const files = new Map([
  ["/", "text/html"],
  ["/main.css", "text/css"],
  ["/main.js", "text/javascript"],
  ["/elara.png", "image/png"],
  ["/valley.png", "image/png"],
]);
export const server = createServer(async (req, res) => {
  const origin = "http://" + host;
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
  res.setHeader("Cache-Control", "no-store");
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== origin)
  ) {
    res.writeHead(403).end();
    return;
  }
  const url = new URL(req.url || "/", origin),
    path = url.pathname;
  if (files.has(path) && req.method === "GET") {
    res.setHeader("Content-Type", files.get(path)! + "; charset=utf-8");
    if (path.endsWith(".png"))
      res.setHeader("Cache-Control", "private,max-age=86400");
    res.end(readFileSync("dist" + (path === "/" ? "/index.html" : path)));
    return;
  }
  if (!path.startsWith("/v1/")) {
    res.writeHead(404).end();
    return;
  }
  const endpoint = path.slice(4);
  const get = ["roster", "view", "backup", "catalog", "packs"].includes(
    endpoint,
  );
  if (
    get
      ? req.method !== "GET"
      : req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        req.headers.origin !== origin
  ) {
    res.writeHead(403).end();
    return;
  }
  res.setHeader("Content-Type", "application/json");
  try {
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (size > (endpoint === "validate" ? 64 : 4) * 1024 * 1024)
        throw new Error("File too large");
      parts.push(part);
    }
    const answer = await api(
      endpoint,
      url.searchParams,
      get ? {} : JSON.parse(Buffer.concat(parts).toString()),
    );
    if (endpoint === "backup")
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="tallycloak-' +
          url.searchParams.get("id") +
          '.json"',
      );
    res.end(JSON.stringify(answer));
  } catch (e) {
    const error =
      e instanceof z.ZodError
        ? e.issues
            .map((issue) => [issue.path.join("."), issue.message].join(" "))
            .slice(0, 3)
            .join(" · ")
        : e instanceof SyntaxError
          ? "Invalid JSON. Check the exported file."
          : e instanceof Error
            ? e.message
            : "Request failed";
    res.statusCode = error.includes("changed") ? 409 : 400;
    res.end(JSON.stringify({ error }));
  }
});
export function startServer(
  openOnStart = (process.env.TALLYCLOAK_OPEN ?? process.env.WAYFINDER_OPEN) ===
    "1" && process.platform === "darwin",
  launch: (
    command: string,
    args: string[],
    options: { stdio: "ignore" },
  ) => void = spawn,
) {
  return server.listen(port, "127.0.0.1", () => {
    const url = "http://" + host + "/";
    console.log("Tallycloak running at " + url + " · Press Control-C to stop");
    if (openOnStart) launch("/usr/bin/open", [url], { stdio: "ignore" });
  });
}
if (import.meta.main) startServer();
