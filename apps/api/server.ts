import { propSheets, propViewSheets } from "../../packages/domain/map-props.ts";
import { miniatureSheets } from "../../packages/domain/map-miniatures.ts";
import { lookupRules } from "../../packages/ai/rules.ts";
import { act } from "../../packages/domain/engine.ts";
import { outfit } from "../../packages/domain/starting.ts";
import { assemble } from "../../packages/domain/planner.ts";
import { creation, levels } from "../../packages/domain/progression.ts";
import { buildDraft } from "../../packages/domain/build-draft.ts";
import { characterStory } from "../../packages/domain/story.ts";
import { profile } from "../../packages/domain/profile.ts";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { packStore } from "../../packages/storage/packs.ts";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  Store,
  validateBackup,
  reserveReview,
} from "../../packages/storage/store.ts";
import {
  checkImport,
  readBuild,
  blank,
} from "../../packages/importers/pathbuilder.ts";
import { batch } from "../../packages/domain/model.ts";
import { PlayerCatalog } from "../../packages/storage/reference.ts";
import { ask, assistantModel, ollama } from "../../packages/ai/assistant.ts";
import {
  Accounts,
  AccountError,
  cookieValue,
  type Player,
  type Session,
} from "./accounts.ts";
import {
  campaigns,
  changeCampaign,
  invitation,
  setupCampaigns,
} from "./campaigns.ts";
import { table, onTableChange, setupTable } from "./table.ts";
import { campaignMap, setupMaps } from "./maps.ts";
import { campaignRoom, roomReadiness, setupRooms } from "./campaign-room.ts";
import { participation } from "./participation.ts";
import { readGmState, gmSession, setupGmSessions } from "./gm-session.ts";
import { googleSignIn } from "./google.ts";
const port = Number(process.env.PORT ?? 4173);
const publicOrigin = process.env.TALLYCLOAK_PUBLIC_ORIGIN?.trim();
const origin = publicOrigin || "http://127.0.0.1:" + port;
const address = new URL(origin);
if (
  publicOrigin &&
  (address.protocol !== "https:" || address.origin !== publicOrigin)
)
  throw new Error(
    "TALLYCLOAK_PUBLIC_ORIGIN must be an HTTPS origin without a path or trailing slash.",
  );
const host = address.host;
mkdirSync(".data", { recursive: true, mode: 0o700 });
// Open an existing roster in place, including SQLite's journal and sidecars.
const database = process.env.TALLYCLOAK_DB ?? process.env.WAYFINDER_DB;
const root = new Store(
  database ||
    (existsSync(".data/wayfinder.sqlite") &&
    !existsSync(".data/tallycloak.sqlite")
      ? ".data/wayfinder.sqlite"
      : ".data/tallycloak.sqlite"),
);
const accounts = new Accounts(root, !!publicOrigin);
setupCampaigns(root);
setupGmSessions(root);
setupTable(root);
setupRooms(root);
setupMaps(root);
const google = googleSignIn(origin, accounts);
const catalog = new PlayerCatalog(root.db);
const packRequest = packStore(root, catalog);
function session(user: Player | null, expires: number | null): Session {
  return {
    user,
    expires,
    google: !!google,
    claimable: !!user && !!accounts.claimCode,
  };
}
const id = z.string().uuid(),
  revision = z.number().int().positive();
const active = z.object({ actor: id, revision });
const imports = new Map<
  string,
  { owner: string; data: ReturnType<typeof validateBackup>; expires: number }
>();
export async function api(
  user: Player,
  path: string,
  params: URLSearchParams,
  value: unknown,
) {
  const store = root.forOwner(user.id);
  const b = z.record(z.unknown()).parse(value);
  switch (path) {
    case "packs":
      return packRequest(path, b);
    case "review-pack":
    case "install-pack":
    case "toggle-pack":
      if (!user.managePacks)
        throw new AccountError(
          403,
          "Only the pack manager can change shared content.",
        );
      return packRequest(path, b);
    case "maps":
      return campaignMap(store, b);
    case "table":
      return table(store, b);
    case "campaign-readiness":
      return roomReadiness(store, b);
    case "campaign-room":
      return campaignRoom(store, b);
    case "participation":
      return participation(store, b, readGmState);
    case "gm-session":
      return gmSession(store, b, onTableChange);
    case "campaigns":
      return campaigns(store);
    case "campaign-invite":
      return invitation(store, b.invite);
    case "campaign":
      return changeCampaign(store, b);
    case "roster":
      return {
        roster: store.roster(),
        model: assistantModel(),
      };
    case "view":
      return store.view(id.parse(params.get("id")));
    case "portrait":
      return store.portrait(id.parse(params.get("id")));
    case "set-portrait":
      return store.setPortrait(
        id.parse(b.actor),
        id.nullable().parse(b.previous),
        b.pixels,
      );
    case "rules":
      return lookupRules(b);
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
    case "build-draft": {
      if (b.action === "read") return store.buildDraft();
      const previous = z.string().max(64).nullable().parse(b.previous);
      if (b.action === "discard")
        return store.saveBuildDraft(previous, randomUUID(), 0, null);
      z.literal("save").parse(b.action);
      const writer = id.parse(b.writer),
        sequence = revision.safe().parse(b.sequence);
      // Validate the shape, but preserve whitespace while editing.
      buildDraft.parse(b.draft);
      return store.saveBuildDraft(
        previous,
        writer,
        sequence,
        b.draft as object,
      );
    }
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
      if (b.profile !== undefined) state.profile = profile.parse(b.profile);
      if (b.story !== undefined) {
        const story = characterStory.parse(b.story);
        if (story.shared || story.private) state.story = story;
      }
      if (b.confirm !== true) return state;
      return store.create(
        state,
        "",
        id.parse(b.key),
        z.string().min(1).max(64).optional().parse(b.draftRevision),
      );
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
      reserveReview(imports, user.id, 4);
      imports.set(key, { owner: user.id, data, expires: Date.now() + 300000 });
      return {
        key,
        state: data.events.at(-1)!.state,
        count: data.events.length,
      };
    }
    case "restore": {
      const key = id.parse(b.key),
        p = imports.get(key);
      if (
        !p ||
        p.owner !== user.id ||
        p.expires < Date.now() ||
        b.confirm !== true
      )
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
      store.cancel(id.parse(b.key));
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
  ["/favicon.svg", "image/svg+xml"],
  ...[...miniatureSheets, ...propSheets, ...propViewSheets].map(
    (name) => ["/" + name + ".webp", "image/webp"] as const,
  ),
  ["/map-terrain.webp", "image/webp"],
  ["/elara.png", "image/png"],
  ["/valley.png", "image/png"],
]);
export const server = createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
  res.setHeader("Cache-Control", "no-store");
  const target = req.url || "/";
  if (req.headers.host !== host || !target.startsWith("/")) {
    res.writeHead(403).end();
    return;
  }
  if (publicOrigin) {
    // Only the loopback tunnel reaches this listener. Never derive the destination from forwarding headers.
    const protocol = req.headers["x-forwarded-proto"];
    if (protocol === "http") {
      res.setHeader("Location", origin + target);
      res.writeHead(308).end();
      return;
    }
    if (protocol !== "https") {
      res.writeHead(403).end();
      return;
    }
    res.setHeader("Strict-Transport-Security", "max-age=31536000");
  }
  if (req.headers.origin && req.headers.origin !== origin) {
    res.writeHead(403).end();
    return;
  }
  const url = new URL(origin + target),
    path = url.pathname;
  if (files.has(path) && (req.method === "GET" || req.method === "HEAD")) {
    const file = "dist" + (path === "/" ? "/index.html" : path);
    if (!existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Content-Type", files.get(path)! + "; charset=utf-8");
    if (path.endsWith(".png") || path.endsWith(".webp"))
      res.setHeader("Cache-Control", "private,max-age=86400");
    res.end(req.method === "HEAD" ? undefined : readFileSync(file));
    return;
  }
  if (!path.startsWith("/v1/")) {
    res.writeHead(404).end();
    return;
  }
  const endpoint = path.slice(4);
  if (endpoint === "google" || endpoint === "google/callback") {
    if (!google || req.method !== "GET") {
      res.writeHead(404).end();
      return;
    }
    res.setHeader("Referrer-Policy", "no-referrer");
    try {
      if (endpoint === "google") {
        const start = await google.start();
        res.setHeader("Set-Cookie", start.cookie);
        res.setHeader("Location", start.location);
      } else {
        const next = await google.finish(
          cookieValue(req.headers.cookie, google.cookieName),
          url.searchParams,
        );
        res.setHeader("Set-Cookie", [
          google.clear,
          accounts.sessionCookie(
            cookieValue(req.headers.cookie, accounts.cookieName),
            next,
          ).cookie,
        ]);
        res.setHeader("Location", "/?auth=google");
      }
    } catch {
      res.setHeader("Set-Cookie", google.clear);
      res.setHeader("Location", "/?auth=failed");
    }
    res.writeHead(303).end();
    return;
  }
  const get = [
    "session",
    "campaigns",
    "roster",
    "view",
    "portrait",
    "backup",
    "catalog",
    "packs",
  ].includes(endpoint);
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
    const token = cookieValue(req.headers.cookie, accounts.cookieName);
    const auth = endpoint === "register" || endpoint === "login";
    const current = accounts.current(token);
    const user = current?.user;
    if (endpoint === "session") {
      res.end(JSON.stringify(session(user ?? null, current?.expires ?? null)));
      return;
    }
    // An older tab must never submit its work to a different player's cookie.
    const expected = req.headers["x-tallycloak-player"];
    if (
      !auth &&
      (!user || ((!get || expected !== undefined) && expected !== user.id))
    )
      throw new AccountError(401, "Sign in again.");
    const parts: Buffer[] = [];
    let size = 0;
    for await (const part of req) {
      size += part.length;
      if (
        size > (auth ? 4096 : (endpoint === "validate" ? 64 : 4) * 1024 * 1024)
      )
        throw new Error("File too large");
      parts.push(part);
    }
    const body = get ? {} : JSON.parse(Buffer.concat(parts).toString());
    if (auth || endpoint === "logout") {
      const next = auth ? await accounts.password(endpoint, body) : undefined;
      const { cookie, expires } = accounts.sessionCookie(token, next);
      res.setHeader("Set-Cookie", cookie);
      res.end(JSON.stringify(session(next ?? null, expires)));
      return;
    }
    if (!user || !accounts.current(token))
      throw new AccountError(401, "Sign in again.");
    if (endpoint === "claim") {
      accounts.claim(user, body?.code);
      res.end(
        JSON.stringify(
          session({ ...user, managePacks: true }, current.expires),
        ),
      );
      return;
    }
    const answer = await api(user, endpoint, url.searchParams, body);
    if (Buffer.isBuffer(answer)) {
      res.setHeader("Content-Type", "image/png");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      res.end(answer);
      return;
    }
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
    res.statusCode =
      e instanceof AccountError
        ? e.status
        : error.includes("changed")
          ? 409
          : 400;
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
    const url = origin + "/";
    console.log("Tallycloak running at " + url + " · Press Control-C to stop");
    if (accounts.claimCode)
      console.log("One-time roster claim code: " + accounts.claimCode);
    if (openOnStart) launch("/usr/bin/open", [url], { stdio: "ignore" });
  });
}
if (import.meta.main) startServer();
