import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend, assemble } from "../packages/domain/planner.ts";
import { grants } from "../packages/domain/grants.ts";
test("A wizard leaving a curriculum must unassign its preparation before the pool disappears", () => {
  const before = assemble(
    recommend({
      name: "Ellis",
      role: "Wizard",
      path: "School of Battle Magic",
    }),
    [],
  );
  const after = structuredClone(before);
  after.progress!.path = "School of Unified Magical Theory";
  after.progress!.origin!.path = after.progress!.path;
  const cost = "Curriculum · Rank 1";
  assert.ok(before.pools.some((x) => x.label === cost));
  after.spells.push({
    label: "Breathe Fire",
    source: "Wizard",
    prepared: true,
    cost,
    rank: 1,
  });
  assert.throws(() => grants(after, before), /Remove spells assigned/);
  after.spells = after.spells.filter((x) => x.cost !== cost);
  grants(after, before);
  assert.ok(!after.pools.some((x) => x.label === cost));
});
test("Losing the final class focus spell preserves a pool that still pays for another spell", () => {
  const s = assemble(recommend({ name: "Ellis", role: "Fighter" }), []);
  s.progress!.feats.push({
    label: "Blessed One Dedication",
    level: 2,
    kind: "Archetype",
  });
  grants(s);
  const cost = "Focus Points";
  assert.ok(s.pools.some((x) => x.label === cost));
  s.progress!.feats.pop();
  const withFocus = structuredClone(s);
  withFocus.spells.push({
    label: "Learned focus spell",
    cost,
    rank: 1,
    source: "Custom",
  });
  grants(withFocus);
  assert.ok(withFocus.pools.some((x) => x.label === cost));
  grants(s);
  assert.ok(!s.pools.some((x) => x.label === cost));
});

test("Improved Familiar Attunement grants a familiar, and Blessed Sacrifice supplies its focus spell", async () => {
  const { pathFeats } = await import("../packages/domain/grants.ts");
  const d = recommend({ name: "Arden", role: "Wizard" });
  assert.ok(
    pathFeats({ ...d, thesis: "Improved Familiar Attunement" }).includes(
      "Familiar",
    ),
  );
  const s = assemble(recommend({ name: "Arden", role: "Fighter" }), []);
  for (const label of ["Blessed One Dedication", "Blessed Sacrifice"])
    s.progress!.feats.push({ label, level: 4, kind: "Archetype" });
  grants(s);
  grants(s);
  assert.deepEqual(
    s.spells.filter((x) => x.cost === "Focus Points").map((x) => x.label),
    ["Lay on Hands", "Protector’s Sacrifice"],
  );
  delete s.progress;
  const before = structuredClone(s);
  grants(s);
  assert.deepEqual(s, before);
});
