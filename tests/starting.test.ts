import { test } from "node:test";
import assert from "node:assert/strict";
import { outfit, suggestions } from "../packages/domain/starting.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
test("An earlier starter kit can be retained without allowing arbitrary gear or incompatible armor", () => {
  const d = recommend({ name: "Willow", role: "Ranger", key: "Dex" });
  const s = assemble(d, []);
  const items = ["Longsword", "Breastplate"];
  assert.ok(!suggestions(d).some((x) => x.label === "Breastplate"));
  const kept = outfit(s, { funds: "standard", purchases: items });
  assert.equal(kept.copper, 600);
  assert.deepEqual(
    kept.items.filter((x) => x.equipped).map((x) => x.label),
    items,
  );
  assert.throws(
    () => outfit(s, { funds: "standard", purchases: ["Torch"] }),
    /Choose gear/,
  );
  assert.ok(
    !suggestions({ ...d, heritage: "Hardshell Surki" }, items).some(
      (x) => x.category === "Armor",
    ),
  );
});
test("Starter kits follow class paths, with a simple fallback and an explicit spell for scrolls", () => {
  const d = recommend({ name: "Bryn", role: "Magus", path: "Starlit Span" });
  assert.ok(suggestions(d).some((x) => x.label === "Shortbow"));
  assert.ok(
    suggestions({ ...d, role: "Cleric", path: "Warpriest" }).some(
      (x) => x.label === "Chain mail",
    ),
  );
  assert.deepEqual(
    suggestions({ ...d, role: "Third-party class" }).map((x) => x.label),
    ["Adventurer’s pack", "Dagger"],
  );
  const raw = {
    funds: "standard",
    purchases: [],
    extras: ["Scroll · rank 1"],
  };
  const s = assemble(d, []);
  assert.throws(() => outfit(s, raw), /Choose the spell/);
  const next = outfit(s, { ...raw, spells: { buy0: "Force Barrage" } });
  assert.ok(next.items.some((x) => x.label.includes("Force Barrage")));
});
