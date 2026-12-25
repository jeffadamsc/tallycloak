import { randomUUID } from "node:crypto";
import type { MapInstance, MapRun } from "../../packages/domain/maps.ts";
import type { Store } from "../../packages/storage/store.ts";
import { AccountError } from "./accounts.ts";

// A null focus is also a migration marker. Never import a finished legacy visit again.
export function migrateLocations(store: Store) {
  store.write(() => {
    const { db } = store;
    db.exec(`
 CREATE TABLE IF NOT EXISTS map_instances(
 id TEXT PRIMARY KEY,campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 name TEXT NOT NULL,revision INTEGER NOT NULL,paused INTEGER NOT NULL,run TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS location_campaign ON map_instances(campaign);
 CREATE TABLE IF NOT EXISTS map_receipts(campaign TEXT REFERENCES campaigns(id) ON DELETE CASCADE,
 request TEXT NOT NULL, fingerprint TEXT NOT NULL,revision INTEGER NOT NULL,PRIMARY KEY(campaign,request));
 CREATE TABLE IF NOT EXISTS map_cast(instance TEXT PRIMARY KEY REFERENCES map_instances(id) ON DELETE CASCADE, data TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS map_focus(
 campaign TEXT PRIMARY KEY REFERENCES campaigns(id) ON DELETE CASCADE,
 instance TEXT REFERENCES map_instances(id) ON DELETE SET NULL, visit INTEGER NOT NULL,revision INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS location_memory(
 instance TEXT REFERENCES map_instances(id) ON DELETE CASCADE,
 seat TEXT REFERENCES encounter_seats(id) ON DELETE CASCADE,
 nonce TEXT NOT NULL,memory TEXT NOT NULL, PRIMARY KEY(instance,seat));`);
    for (const row of db
      .prepare(
        "SELECT * FROM map_sessions WHERE campaign NOT IN (SELECT campaign FROM map_focus)",
      )
      .all()) {
      const campaign = String(row.campaign);
      const instance = row.run ? randomUUID() : null;
      if (instance) {
        const run: MapRun = JSON.parse(String(row.run));
        writeLocation(store, campaign, {
          id: instance,
          name: run.plan.name,
          revision: Number(row.revision),
          paused: !!row.paused,
          run,
          occurrences: [],
        });
        db.prepare(
          "INSERT INTO location_memory SELECT ?, seat, lower(hex(randomblob(16))), memory FROM map_observations WHERE campaign=?",
        ).run(instance, campaign);
      }
      db.prepare("INSERT INTO map_focus VALUES(?,?,1,?)").run(
        campaign,
        instance,
        row.revision,
      );
    }
  });
}
export function readLocation(
  store: Store,
  campaign: string,
  instance: string,
): MapInstance {
  const row = store.db
    .prepare("SELECT * FROM map_instances WHERE campaign=? AND id=?")
    .get(campaign, instance);
  if (!row) throw new AccountError(409, "Location unavailable. Refresh maps.");
  return {
    id: instance,
    name: String(row.name),
    revision: Number(row.revision),
    paused: !!row.paused,
    occurrences: JSON.parse(
      String(
        store.db
          .prepare("SELECT data FROM map_cast WHERE instance=?")
          .get(instance)?.data ?? "[]",
      ),
    ),
    run: JSON.parse(String(row.run)),
  };
}
export function writeLocation(
  store: Store,
  campaign: string,
  location: MapInstance,
) {
  const { id, name, revision, paused, run } = location;
  const result = store.db
    .prepare(
      `INSERT INTO map_instances(id,campaign,name,revision,paused,run) VALUES(?,?,?,?,?,?)
 ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,paused=excluded.paused,run=excluded.run WHERE campaign=excluded.campaign`,
    )
    .run(id, campaign, name, revision, +paused, JSON.stringify(run));
  if (!result.changes) throw new AccountError(409, "Location changed.");
  store.db
    .prepare(
      "INSERT INTO map_cast VALUES(?,?) ON CONFLICT(instance) DO UPDATE SET data=excluded.data",
    )
    .run(id, JSON.stringify(location.occurrences));
}
