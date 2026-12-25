import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { PNG } from "pngjs";
import { portraitSize } from "./portrait.ts";
import { frame, type State, type Op, type Result } from "../domain/model.ts";
import { act } from "../domain/engine.ts";
import { readBuild } from "../importers/pathbuilder.ts";

const metadata = z.object({
  version: z.literal(1),
  rules: z.literal("solo-1"),
  content: z.literal("notes-1"),
  origin: z.enum(["ui", "ai", "import", "system"]),
  kind: z.enum(["create", "edit", "undo", "redo"]),
  summary: z.string().max(3000),
  rollSummary: z.string().max(5000).optional(),
  recorded: z.string().datetime(),
  changes: z.array(
    z.object({ field: z.string(), before: z.string(), after: z.string() }),
  ),
});
const record = metadata.extend({ state: frame });
type Entry = z.infer<typeof record>;
type EntryInfo = z.infer<typeof metadata>;
type Plan = {
  id: string;
  actor: string;
  revision: number;
  expires: number;
  origin: "ui" | "ai";
} & Result;
// The fixed-size pixel buffer divides evenly into base64 triples (no padding).
const portraitPixels = z
  .string()
  .refine(
    (value) =>
      value.length === ((portraitSize * portraitSize * 4) / 3) * 4 &&
      !/[^A-Za-z0-9+/]/.test(value),
    "Invalid portrait pixels.",
  );
const archive = z.object({
  format: z.literal("wayfinder-1"),
  raw: z.string(),
  portraitRGBA: portraitPixels.optional(),
  events: z.array(record).min(1),
});
function timeline(events: EntryInfo[]) {
  const done: number[] = [],
    undone: number[] = [];
  for (const [i, e] of events.entries()) {
    if (i === 0) {
      if (e.kind !== "create") throw new Error("Missing initial event");
      continue;
    }
    if (e.kind === "edit") {
      done.push(i);
      undone.length = 0;
    } else if (e.kind === "undo" && done.length) undone.push(done.pop()!);
    else if (e.kind === "redo" && undone.length) done.push(undone.pop()!);
    else throw new Error("Invalid history order");
  }
  return { done, undone };
}
function event(
  kind: Entry["kind"],
  origin: Entry["origin"],
  result: Result,
): Entry {
  return {
    version: 1,
    rules: "solo-1",
    content: "notes-1",
    kind,
    origin,
    recorded: new Date().toISOString(),
    state: result.state,
    summary: result.summary,
    rollSummary: result.rollSummary,
    changes: result.changes,
  };
}
export function validateBackup(input: unknown) {
  const data = archive.parse(input);
  if (data.raw) readBuild(data.raw);
  const done: number[] = [],
    undone: number[] = [];
  timeline(data.events);
  data.events.forEach((e, i) => {
    if (e.kind === "edit") {
      done.push(i);
      undone.length = 0;
    }
    if (e.kind === "undo" || e.kind === "redo") {
      if (e.kind === "undo") undone.push(done.pop()!);
      else done.push(undone.pop()!);
      if (
        JSON.stringify(e.state) !==
        JSON.stringify(data.events[done.at(-1) ?? 0].state)
      )
        throw new Error("Inconsistent backup history");
    }
  });
  return data;
}
// Expire reviews globally, but only evict a player's own pending work.
// The process-wide ceiling also bounds memory on a busy installation.
export function reserveReview<T extends { owner: string; expires: number }>(
  reviews: Map<string, T>,
  owner: string,
  limit: number,
) {
  const own: string[] = [];
  const now = Date.now();
  for (const [id, item] of reviews) {
    if (item.expires <= now) reviews.delete(id);
    else if (item.owner === owner) own.push(id);
  }
  if (own.length >= limit) reviews.delete(own[0]);
  if (reviews.size >= limit * 4)
    throw new Error("Too many pending reviews. Try again in a few minutes.");
}

export class Store {
  db: DatabaseSync;
  readonly owner: string;
  plans: Map<string, Plan & { owner: string }>;
  constructor(path: string | Store, owner = "") {
    this.owner = owner;
    if (path instanceof Store) {
      this.db = path.db;
      this.plans = path.plans;
      return;
    }
    this.plans = new Map();
    this.db = new DatabaseSync(path);
    this.db.exec(
      `PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;`,
    );
    const v = this.db.prepare("PRAGMA user_version").get()!.user_version;
    if (v === 0)
      this.db.exec(`BEGIN;
 CREATE TABLE actors(id TEXT PRIMARY KEY, revision INTEGER NOT NULL, snapshot TEXT NOT NULL, raw TEXT NOT NULL);
 CREATE TABLE events(actor TEXT REFERENCES actors(id), seq INTEGER, meta TEXT NOT NULL, state TEXT NOT NULL, PRIMARY KEY(actor,seq));
 CREATE TABLE receipts(id TEXT PRIMARY KEY, actor TEXT REFERENCES actors(id), seq INTEGER);
 PRAGMA user_version=1; COMMIT;`);
    if (v === 0 || v === 1) {
      // The empty owner reserves pre-account saves until the local operator claims them.
      this.write(() =>
        this.db.exec(`
        ALTER TABLE actors ADD COLUMN owner TEXT NOT NULL DEFAULT '';
        CREATE INDEX actors_by_owner ON actors(owner);
        ALTER TABLE receipts RENAME TO old_receipts;
        CREATE TABLE receipts(owner TEXT NOT NULL, id TEXT NOT NULL, actor TEXT REFERENCES actors(id), seq INTEGER, PRIMARY KEY(owner,id));
        INSERT INTO receipts SELECT '',id,actor,seq FROM old_receipts;
        DROP TABLE old_receipts;
        PRAGMA user_version=2;
      `),
      );
    } else if (v !== 2) throw new Error("Unsupported database version");
    this.db.exec(`CREATE TABLE IF NOT EXISTS portraits(
      actor TEXT PRIMARY KEY REFERENCES actors(id) ON DELETE CASCADE,
      version TEXT UNIQUE NOT NULL,
      image BLOB NOT NULL
    )`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS build_drafts(
      owner TEXT PRIMARY KEY, revision TEXT NOT NULL, data TEXT
    )`);
  }
  forOwner(id: string) {
    return new Store(this, id);
  }
  claimLegacy() {
    if (!this.owner) throw new Error("Sign in first");
    // Keep both characters if a starter or another receipt already exists.
    this.db
      .prepare(
        `UPDATE receipts SET owner=?, id=CASE WHEN id IN
        (SELECT id FROM receipts WHERE owner=?) THEN 'legacy-' || id ELSE id END
        WHERE owner=''`,
      )
      .run(this.owner, this.owner);
    return this.db
      .prepare("UPDATE actors SET owner=? WHERE owner=''")
      .run(this.owner).changes;
  }
  close() {
    this.db.close();
  }
  write<T>(fn: () => T) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }
  roster() {
    return this.db
      .prepare(
        "SELECT id, (SELECT version FROM portraits WHERE actor=actors.id) AS portrait, json_extract(snapshot,'$.build.name') as name, json_extract(snapshot,'$.build.level') as level, json_extract(snapshot,'$.build.role') as role, json_extract(snapshot,'$.progress.origin.dual.role') as secondClass, json_extract(snapshot,'$.sample') as sample, json_type(snapshot,'$.progress.origin') IS NOT NULL as editable FROM actors WHERE owner=? ORDER BY rowid DESC",
      )
      .all(this.owner) as {
      id: string;
      portrait: string | null;
      name: string;
      level: number;
      role: string;
      secondClass: string | null;
      sample: number;
      editable: number;
    }[];
  }
  characterSummary(id: string) {
    const row = this.db
      .prepare(
        `SELECT json_extract(snapshot,'$.build.name') AS name,
        json_extract(snapshot,'$.build.level') AS level,
        json_extract(snapshot,'$.build.role') AS role,
        json_extract(snapshot,'$.story.shared') AS backstory
      FROM actors WHERE id=? AND owner=?`,
      )
      .get(id, this.owner);
    if (!row) throw new Error("Unknown character");
    return {
      name: String(row.name),
      level: Number(row.level),
      role: String(row.role),
      ...(!!row.backstory && { backstory: String(row.backstory) }),
    };
  }
  history(id: string) {
    return this.db
      .prepare(
        "SELECT meta FROM events JOIN actors ON actors.id=events.actor WHERE actor=? AND owner=? ORDER BY seq",
      )
      .all(id, this.owner)
      .map((r) => JSON.parse(String(r.meta)) as EntryInfo);
  }
  view(id: string) {
    const row = this.db
      .prepare(
        `SELECT snapshot,revision,version AS portrait FROM actors
        LEFT JOIN portraits ON portraits.actor=actors.id WHERE actors.id=? AND owner=?`,
      )
      .get(id, this.owner);
    if (!row) throw new Error("Unknown character");
    const events = this.history(id),
      { done, undone } = timeline(events);
    return {
      id,
      portrait: row.portrait as string | null,
      revision: Number(row.revision),
      state: JSON.parse(String(row.snapshot)) as State,
      events,
      undo: events[done.at(-1) ?? -1]?.summary ?? null,
      redo: events[undone.at(-1) ?? -1]?.summary ?? null,
    };
  }
  replay(id: string, seq?: number): State {
    // Each event carries its complete resolved post-state, including undo and redo.
    const row = this.db
      .prepare(
        "SELECT state FROM events JOIN actors ON actors.id=events.actor WHERE actor=? AND owner=? AND seq<=? ORDER BY seq DESC LIMIT 1",
      )
      .get(id, this.owner, seq ?? Number.MAX_SAFE_INTEGER);
    if (!row) throw new Error("Missing event");
    return frame.parse(JSON.parse(String(row.state)));
  }
  private append(id: string, seq: number, entry: Entry, key: string) {
    const { state, ...info } = entry;
    const snapshot = JSON.stringify(frame.parse(state));
    this.db
      .prepare("INSERT INTO events VALUES(?,?,?,?)")
      .run(id, seq, JSON.stringify(metadata.parse(info)), snapshot);
    this.db
      .prepare(
        "UPDATE actors SET revision=?, snapshot=? WHERE id=? AND owner=?",
      )
      .run(seq, snapshot, id, this.owner);
    this.db
      .prepare("INSERT INTO receipts VALUES(?,?,?,?)")
      .run(this.owner, key, id, seq);
  }
  buildDraft() {
    if (!this.owner) throw new Error("Sign in first");
    const row = this.db
      .prepare("SELECT revision,data FROM build_drafts WHERE owner=?")
      .get(this.owner);
    return {
      revision: row ? String(row.revision) : null,
      draft: row?.data ? JSON.parse(String(row.data)) : null,
    };
  }
  saveBuildDraft(
    previous: string | null,
    writer: string,
    sequence: number,
    draft: object | null,
  ) {
    return this.write(() => {
      const { revision: current } = this.buildDraft();
      const revision = writer + "/" + sequence;
      // Saves from this tab may arrive out of order. Another tab must have
      // opened the current revision before it can take over the draft.
      if (current !== previous && current?.split("/")[0] !== writer)
        throw Error(
          "Draft changed in another tab. Reopen the builder to resume the latest draft.",
        );
      if (
        current &&
        current.split("/")[0] === writer &&
        Number(current.split("/")[1]) >= sequence
      )
        return { revision: current };
      this.db
        .prepare(
          `INSERT INTO build_drafts VALUES(?,?,?)
        ON CONFLICT(owner) DO UPDATE SET revision=excluded.revision,data=excluded.data`,
        )
        .run(this.owner, revision, draft && JSON.stringify(draft));
      return { revision };
    });
  }
  create(
    state: State,
    raw: string,
    receipt: string = randomUUID(),
    draftRevision?: string,
  ) {
    const first = event("create", raw ? "import" : "system", {
      state,
      summary: raw ? "Imported character" : "Created character",
      changes: [],
      warnings: [],
    });
    return this.insert([first], raw, receipt, undefined, draftRevision);
  }
  private savePortrait(actor: string, pixels: string) {
    // Encode only fixed-length pixels. Never parse an uploaded file as a server-side image.
    const image = new PNG({ width: portraitSize, height: portraitSize });
    image.data = Buffer.from(pixels, "base64");
    this.db
      .prepare(
        `INSERT INTO portraits(actor,version,image) VALUES(?,?,?)
      ON CONFLICT(actor) DO UPDATE SET version=excluded.version,image=excluded.image`,
      )
      .run(actor, randomUUID(), PNG.sync.write(image, { deflateLevel: 4 }));
  }
  setPortrait(actor: string, previous: string | null, pixels: unknown) {
    return this.write(() => {
      const current = this.view(actor);
      if (current.portrait !== previous)
        throw new Error("Portrait changed. Reload before editing it again.");
      if (pixels === null)
        this.db.prepare("DELETE FROM portraits WHERE actor=?").run(actor);
      else this.savePortrait(actor, portraitPixels.parse(pixels));
      return this.view(actor);
    });
  }
  portrait(version: string) {
    const row = this.db
      .prepare(
        `SELECT image FROM portraits JOIN actors ON actors.id=portraits.actor
      WHERE portraits.version=? AND actors.owner=?`,
      )
      .get(version, this.owner);
    if (!row) throw new Error("Unknown portrait");
    return Buffer.from(row.image as Uint8Array);
  }
  insert(
    entries: Entry[],
    raw: string,
    receipt: string,
    portraitRGBA?: string,
    draftRevision?: string,
  ) {
    return this.write(() => {
      const found = this.receipt(receipt);
      if (found) return found;
      if (draftRevision) {
        // Clear only the confirmed revision, in the same transaction. Keep
        // a fresh revision so delayed autosaves cannot resurrect its text.
        const cleared = this.db
          .prepare(
            "UPDATE build_drafts SET data=NULL,revision=? WHERE owner=? AND revision=? AND data IS NOT NULL",
          )
          .run(randomUUID() + "/0", this.owner, draftRevision);
        if (!cleared.changes)
          throw Error(
            "Draft changed. Reopen it before creating your character.",
          );
      }
      const id = randomUUID();
      this.db
        .prepare("INSERT INTO actors VALUES(?,0,'{}',?,?)")
        .run(id, raw, this.owner);
      entries.forEach((e, i) =>
        this.append(id, i + 1, e, i === 0 ? receipt : randomUUID()),
      );
      if (portraitRGBA) this.savePortrait(id, portraitRGBA);
      return this.view(id);
    });
  }
  backup(id: string) {
    const row = this.db
      .prepare(
        `SELECT raw,image FROM actors LEFT JOIN portraits ON portraits.actor=actors.id
        WHERE actors.id=? AND owner=?`,
      )
      .get(id, this.owner);
    if (!row) throw new Error("Unknown character");
    const events = this.db
      .prepare("SELECT meta,state FROM events WHERE actor=? ORDER BY seq")
      .all(id)
      .map(
        (r) =>
          ({
            ...JSON.parse(String(r.meta)),
            state: JSON.parse(String(r.state)),
          }) as Entry,
      );
    return {
      format: "wayfinder-1" as const,
      raw: String(row.raw),
      events,
      ...(row.image
        ? {
            portraitRGBA: PNG.sync
              .read(Buffer.from(row.image as Uint8Array))
              .data.toString("base64"),
          }
        : {}),
    };
  }
  restore(input: unknown, receipt: string = randomUUID()) {
    const data = validateBackup(input);
    return this.insert(data.events, data.raw, receipt, data.portraitRGBA);
  }
  receipt(key: string) {
    const row = this.db
      .prepare("SELECT actor FROM receipts WHERE owner=? AND id=?")
      .get(this.owner, key);
    return row ? this.view(String(row.actor)) : null;
  }
  current(id: string, revision: number) {
    const v = this.view(id);
    if (v.revision !== revision)
      throw new Error("Character changed. Refresh and review again.");
    return v;
  }
  preview(actor: string, revision: number, ops: Op[], origin: Plan["origin"]) {
    const v = this.current(actor, revision);
    const result = act(v.state, ops);
    const id = randomUUID(),
      expires = Date.now() + 300000;
    reserveReview(this.plans, this.owner, 100);
    this.plans.set(id, {
      owner: this.owner,
      id,
      actor,
      revision,
      expires,
      origin,
      ...result,
    });
    return {
      id,
      actor,
      revision,
      expires,
      origin,
      summary: result.summary,
      ...(result.rollSummary && { rollSummary: result.rollSummary }),
      changes: result.changes,
      warnings: result.warnings,
    };
  }
  cancel(key: string) {
    if (this.plans.get(key)?.owner === this.owner) this.plans.delete(key);
  }
  execute(key: string, claim?: () => void) {
    return this.write(() => {
      const existing = this.receipt(key);
      if (existing) return existing;
      const p = this.plans.get(key);
      if (!p || p.owner !== this.owner || p.expires < Date.now())
        throw new Error("Preview expired. Review the action again.");
      this.current(p.actor, p.revision);
      // Claim a linked offer in this same transaction, once per new edit.
      claim?.();
      this.append(p.actor, p.revision + 1, event("edit", p.origin, p), key);
      this.plans.delete(key);
      return this.view(p.actor);
    });
  }
  reverse(actor: string, revision: number, kind: "undo" | "redo", key: string) {
    return this.write(() => {
      const prior = this.receipt(key);
      if (prior) {
        if (prior.id !== actor) throw new Error("Wrong character");
        return prior;
      }
      const v = this.current(actor, revision),
        { done, undone } = timeline(v.events);
      const target = (kind === "undo" ? done : undone).at(-1);
      if (!target) throw new Error("Nothing to " + kind);
      const index = kind === "undo" ? (done.at(-2) ?? 0) : target;
      const old = v.events[target];
      const changes =
        kind === "redo"
          ? old.changes
          : old.changes
              .slice()
              .reverse()
              .map((c) => ({
                field: c.field,
                before: c.after,
                after: c.before,
              }));
      this.append(
        actor,
        revision + 1,
        event(kind, "ui", {
          state: this.replay(actor, index + 1),
          summary: (kind === "undo" ? "Undid · " : "Redid · ") + old.summary,
          changes,
          warnings: [],
        }),
        key,
      );
      return this.view(actor);
    });
  }
}
export type View = ReturnType<Store["view"]>;
export type Preview = ReturnType<Store["preview"]>;
export type Roster = ReturnType<Store["roster"]>;
