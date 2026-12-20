import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { z } from "zod";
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
const archive = z.object({
  format: z.literal("wayfinder-1"),
  raw: z.string(),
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
export class Store {
  db: DatabaseSync;
  plans = new Map<string, Plan>();
  constructor(path: string) {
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
    else if (v !== 1) throw new Error("Unsupported database version");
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
        "SELECT id, json_extract(snapshot,'$.build.name') as name, json_extract(snapshot,'$.build.level') as level, json_extract(snapshot,'$.build.role') as role, json_extract(snapshot,'$.progress.origin.dual.role') as secondClass, json_extract(snapshot,'$.sample') as sample, json_type(snapshot,'$.progress.origin') IS NOT NULL as editable FROM actors ORDER BY rowid DESC",
      )
      .all() as {
      id: string;
      name: string;
      level: number;
      role: string;
      secondClass: string | null;
      sample: number;
      editable: number;
    }[];
  }
  history(id: string) {
    return this.db
      .prepare("SELECT meta FROM events WHERE actor=? ORDER BY seq")
      .all(id)
      .map((r) => JSON.parse(String(r.meta)) as EntryInfo);
  }
  view(id: string) {
    const row = this.db
      .prepare("SELECT snapshot,revision FROM actors WHERE id=?")
      .get(id);
    if (!row) throw new Error("Unknown character");
    const events = this.history(id),
      { done, undone } = timeline(events);
    return {
      id,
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
        "SELECT state FROM events WHERE actor=? AND seq<=? ORDER BY seq DESC LIMIT 1",
      )
      .get(id, seq ?? Number.MAX_SAFE_INTEGER);
    if (!row) throw new Error("Missing event");
    return frame.parse(JSON.parse(String(row.state)));
  }
  append(id: string, seq: number, entry: Entry, key: string) {
    const { state, ...info } = entry;
    const snapshot = JSON.stringify(frame.parse(state));
    this.db
      .prepare("INSERT INTO events VALUES(?,?,?,?)")
      .run(id, seq, JSON.stringify(metadata.parse(info)), snapshot);
    this.db
      .prepare("UPDATE actors SET revision=?, snapshot=? WHERE id=?")
      .run(seq, snapshot, id);
    this.db.prepare("INSERT INTO receipts VALUES(?,?,?)").run(key, id, seq);
  }
  create(state: State, raw: string, receipt: string = randomUUID()) {
    const first = event("create", raw ? "import" : "system", {
      state,
      summary: raw ? "Imported character" : "Created character",
      changes: [],
      warnings: [],
    });
    return this.insert([first], raw, receipt);
  }
  insert(entries: Entry[], raw: string, receipt: string) {
    return this.write(() => {
      const found = this.receipt(receipt);
      if (found) return found;
      const id = randomUUID();
      this.db.prepare("INSERT INTO actors VALUES(?,0,'{}',?)").run(id, raw);
      entries.forEach((e, i) =>
        this.append(id, i + 1, e, i === 0 ? receipt : randomUUID()),
      );
      return this.view(id);
    });
  }
  backup(id: string) {
    const row = this.db.prepare("SELECT raw FROM actors WHERE id=?").get(id);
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
    return { format: "wayfinder-1" as const, raw: String(row.raw), events };
  }
  restore(input: unknown, receipt: string = randomUUID()) {
    const data = validateBackup(input);
    return this.insert(data.events, data.raw, receipt);
  }
  receipt(key: string) {
    const row = this.db
      .prepare("SELECT actor FROM receipts WHERE id=?")
      .get(key);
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
    for (const [k, p] of this.plans)
      if (p.expires < Date.now()) this.plans.delete(k);
    if (this.plans.size >= 100)
      this.plans.delete(this.plans.keys().next().value!);
    this.plans.set(id, { id, actor, revision, expires, origin, ...result });
    return {
      id,
      actor,
      revision,
      expires,
      origin,
      summary: result.summary,
      changes: result.changes,
      warnings: result.warnings,
    };
  }
  execute(key: string) {
    return this.write(() => {
      const existing = this.receipt(key);
      if (existing) return existing;
      const p = this.plans.get(key);
      if (!p || p.expires < Date.now())
        throw new Error("Preview expired. Review the action again.");
      this.current(p.actor, p.revision);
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
