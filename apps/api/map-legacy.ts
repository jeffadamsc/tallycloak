import { randomUUID } from "node:crypto";
import { groundFloor, type MapPlan } from "../../packages/domain/maps.ts";
import type { Store } from "../../packages/storage/store.ts";
import { writeLocation } from "./map-instances.ts";
import { AccountError } from "./accounts.ts";

type Source = { id: string; map: string; revision: number };
export type Recovery = Source & { name: string };
export function splitLegacy(plan: MapPlan) {
  return {
    design: { ...plan, groundLayer: groundFloor(plan).id, tokens: [] },
    placements: plan.tokens,
  };
}
export function preserve(
  store: Store,
  campaign: string,
  map: string,
  revision: number,
  plan: MapPlan,
) {
  store.db
    .prepare("INSERT INTO map_legacy VALUES(?,?,?,?,?,?)")
    .run(
      randomUUID(),
      campaign,
      map,
      revision,
      plan.name,
      JSON.stringify(plan),
    );
  return splitLegacy(plan).design;
}
export function migrateDesigns(store: Store) {
  store.write(() => {
    const { db } = store;
    db.exec(`CREATE TABLE IF NOT EXISTS map_legacy(
 id TEXT PRIMARY KEY, campaign TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
 map TEXT NOT NULL,revision INTEGER NOT NULL,name TEXT NOT NULL,plan TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS map_imports(
 source TEXT REFERENCES map_legacy(id) ON DELETE CASCADE, encounter TEXT NOT NULL,
 instance TEXT REFERENCES map_instances(id) ON DELETE CASCADE, PRIMARY KEY(source,encounter));`);
    for (const row of db
      .prepare(
        "SELECT * FROM campaign_maps WHERE json_array_length(plan,'$.tokens')>0",
      )
      .all()) {
      const design = preserve(
        store,
        String(row.campaign),
        String(row.id),
        Number(row.revision),
        JSON.parse(String(row.plan)),
      );
      db.prepare(
        "UPDATE campaign_maps SET plan=?, revision=revision+1 WHERE id=?",
      ).run(JSON.stringify(design), row.id);
    }
  });
}
export function legacySource(store: Store, campaign: string, source: Source) {
  const row = store.db
    .prepare(
      "SELECT plan FROM map_legacy WHERE campaign=? AND id=? AND map=? AND revision=?",
    )
    .get(campaign, source.id, source.map, source.revision);
  if (!row) throw new AccountError(409, "That recovery is unavailable.");
  return { plan: JSON.parse(String(row.plan)) as MapPlan };
}
export function importBoard(
  store: Store,
  campaign: string,
  source: Source,
  encounter: string,
) {
  const { design, placements } = splitLegacy(
    legacySource(store, campaign, source).plan,
  );
  const prior = store.db
    .prepare("SELECT instance FROM map_imports WHERE source=? AND encounter=?")
    .get(source.id, encounter);
  const instance = String(prior?.instance ?? randomUUID());
  if (!prior) {
    writeLocation(store, campaign, {
      id: instance,
      name: design.name,
      revision: 1,
      paused: false,
      run: { plan: design, checks: [] },
      occurrences: [],
    });
    store.db
      .prepare("INSERT INTO map_imports VALUES(?,?,?)")
      .run(source.id, encounter, instance);
  }
  return { instance, placements };
}
