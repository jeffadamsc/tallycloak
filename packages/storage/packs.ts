import { packSchema, activatePacks, type Installed } from "../content/packs.ts";
import { createHash } from "node:crypto";
import { z } from "zod";
import type { Store } from "./store.ts";
import type { Catalog } from "../content/catalog.ts";
export function packStore(store: Store, catalog: Catalog) {
  const db = store.db;
  db.exec(
    "CREATE TABLE IF NOT EXISTS content_packs (digest TEXT PRIMARY KEY, data TEXT NOT NULL, enabled INTEGER NOT NULL)",
  );
  let packs: Installed[] = db
    .prepare("SELECT * FROM content_packs ORDER BY rowid")
    .all()
    .map((r) => ({
      data: packSchema.parse(JSON.parse(String(r.data))),
      digest: String(r.digest),
      enabled: !!r.enabled,
    }));
  if (packs.length) catalog.refresh(activatePacks(packs));
  const reviewed = new Set<string>();
  function change(next: Installed[], persist?: () => void) {
    try {
      const added = activatePacks(next);
      if (persist) {
        db.exec("BEGIN IMMEDIATE");
        try {
          persist();
          catalog.refresh(added);
          db.exec("COMMIT");
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
        packs = next;
        store.plans.clear();
      }
    } finally {
      if (packs !== next) catalog.refresh(activatePacks(packs));
    }
  }
  return (path: string, b: Record<string, unknown>) => {
    switch (path) {
      case "packs":
        return packs;
      case "review-pack":
      case "install-pack": {
        const data = packSchema.parse(b.data);
        const raw = JSON.stringify(data);
        const digest = createHash("sha256").update(raw).digest("hex");
        if (packs.some((p) => p.digest === digest))
          throw new Error("Already installed. Manage this pack in Settings.");
        const next = [...packs, { data, digest, enabled: true }];
        if (path === "review-pack") {
          change(next);
          if (reviewed.size >= 50) reviewed.clear();
          reviewed.add(digest);
        } else {
          if (
            b.confirm !== true ||
            b.digest !== digest ||
            !reviewed.has(digest)
          )
            throw new Error("Review the same pack before enabling it.");
          change(next, () =>
            db
              .prepare("INSERT INTO content_packs VALUES(?,?,1)")
              .run(digest, raw),
          );
          reviewed.delete(digest);
        }
        return { data, digest };
      }
      case "toggle-pack": {
        const pack = packs.find((p) => p.digest === b.digest),
          enabled = z.boolean().parse(b.enabled);
        if (!pack || b.confirm !== true)
          throw new Error("Confirm this pack change.");
        const next = packs.map((p) => (p === pack ? { ...p, enabled } : p));
        change(next, () =>
          db
            .prepare("UPDATE content_packs SET enabled=? WHERE digest=?")
            .run(+enabled, pack.digest),
        );
        return packs;
      }
    }
  };
}
