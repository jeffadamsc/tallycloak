import { test } from "node:test";
import assert from "node:assert/strict";
import { Catalog } from "../packages/content/catalog.ts";
import { Store } from "../packages/storage/store.ts";
import { stock } from "../packages/content/gear.ts";
import { spellList } from "../packages/content/spells.ts";

test("search filters the full collection, pages through every choice, and links back to rules", () => {
  const store = new Store(":memory:");
  const c = new Catalog(store.db);
  const spells = c.browse("", "Spell");
  assert.equal(spells.total, spellList.length);
  assert.equal(c.browse("", "Equipment").total, stock.length);
  assert.equal(c.search("Fireball", "Spell")[0].name, "Fireball");
  assert.ok(c.search("Fireball", "Spell")[0].detail.includes("Arcane"));
  assert.ok(
    c.search("Battle Medicine", "Skill feat")[0].detail.includes("Medicine"),
  );
  assert.ok(
    c.search("Wizard Dedication", "Archetype")[0].url.includes("ID=218"),
  );
  assert.equal(
    c.browse("", "Spell", 0, 3).items.every((n) => n.level === 3),
    true,
  );
  const pages = Array.from(
    { length: Math.ceil(spells.total / 20) },
    (_, i) => c.browse("", "Spell", i).items,
  ).flat();
  assert.equal(new Set(pages.map((x) => x.name)).size, spellList.length);
  assert.equal(c.search("shortbow", "Equipment")[0].name, "Shortbow");
  assert.ok(c.browse("", "").total > 1000);
  store.close();
});
