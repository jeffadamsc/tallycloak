import { test } from "node:test";
import assert from "node:assert/strict";
import { outfit, suggestions } from "../packages/domain/starting.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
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
