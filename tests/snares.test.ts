import { test } from "node:test";
import assert from "node:assert/strict";
import { snareBleed, snareGuide, snares } from "../packages/content/snares.ts";
import { stock } from "../packages/content/gear.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { actionList, spellFactor } from "../packages/domain/play.ts";
import { degrees } from "../packages/domain/dice.ts";
import { act } from "../packages/domain/engine.ts";
import { frame } from "../packages/domain/model.ts";
import { setSnare, setSnares, snareSetup } from "../packages/domain/snares.ts";

test("Every stock snare has a placement, trigger and removal path and valid outcomes", () => {
  const s = rangerSample();
  const traps = stock.filter(
    (x) => x.category === "Consumables" && x.label.endsWith(" Snare"),
  );
  assert.equal(traps.length, 27);
  for (const { label } of traps) {
    const guide = snareGuide(" " + label.toUpperCase())!;
    assert.ok(guide?.source?.includes("Equipment.aspx?"), label);
    assert.equal(guide, snares.get(label));
    const index = s.items.length;
    s.items.push({
      category: "Consumables",
      equipped: false,
      quantity: 1,
      label,
      stockId: label,
    });
    const placed = act(s, setSnare(s, index, "Bridge")).state;
    assert.equal(placed.time, s.time + 60);
    assert.equal(placed.items.length, index);
    const [ready] = setSnares(frame.parse(placed));
    assert.equal(ready.dc, guide.dc);
    assert.ok(actionList(placed).some((a) => a.name === ready.name));
    assert.equal(setSnares(act(placed, [ready.remove]).state).length, 0);
    for (const grade of degrees) {
      const effects = guide.effects?.(grade) ?? [];
      if (effects.length)
        frame.parse(
          act(
            s,
            effects.map((e) => ({ kind: "condition", ...e })),
          ).state,
        );
      if (guide.damage)
        assert.ok(Number.isFinite(spellFactor(guide, grade)), label);
      const bleed = snareBleed(label, grade);
      if (bleed) assert.match(bleed.formula, /d/);
    }
    s.items.pop();
  }
  assert.equal(snareBleed("Bleeding Spines Snare", "Success")?.multiplier, 0.5);
  assert.equal(snareBleed("Rending Snare", "Critical failure")?.formula, "4d6");
  assert.equal(snareBleed("Rending Snare"), undefined);
});
test("Placement distinguishes locations and uses the crafter’s available actions", () => {
  const s = rangerSample(),
    index = s.items.length;
  s.items.push({
    label: "Biting Snare",
    quantity: 3,
    category: "Consumables",
    equipped: false,
  });
  assert.throws(() => setSnare(s, 499, "x"), /snare/);
  assert.throws(() => setSnare(s, 0, "x"), /snare/);
  assert.throws(() => setSnare(s, index, "   "), /location/);
  const placed = act(s, setSnare(s, index, "North")).state;
  assert.throws(() => setSnare(placed, index, " North "), /distinct/);
  const pair = act(placed, setSnare(placed, index, "South")).state;
  assert.equal(setSnares(pair).length, 2);
  assert.equal(
    setSnares(act(pair, [setSnares(pair)[0].remove]).state)[0].remove.origin,
    "South",
  );
  const fight = act(s, [{ kind: "mode", mode: "Encounter" }]).state;
  assert.throws(() => setSnare(fight, index, "Door"), /encounter/);
  fight.progress!.feats.push({
    label: "Snarecrafter Dedication",
    level: 2,
    kind: "Class feat",
  });
  assert.equal(snareSetup(fight, "Biting Snare")!.cost, 3);
  assert.equal(
    act(fight, setSnare(fight, index, "Door")).state.turn!.actions,
    0,
  );
  fight.progress!.feats.push({
    label: "Lightning Snares",
    level: 4,
    kind: "Class feat",
  });
  assert.equal(
    act(fight, setSnare(fight, index, "Door")).state.turn!.actions,
    2,
  );
});
test("Biting Snare's speed penalty clears on healing, preserving unrelated injuries", () => {
  const s = rangerSample();
  s.hp = 10;
  const trap = snares.get("Biting Snare")!;
  const effect = trap.effects!("Critical failure")[0];
  const hurt = act(s, [
    { kind: "condition", ...effect, origin: "Biting Snare" },
    { kind: "condition", ...effect, origin: "Other injury" },
    {
      kind: "condition",
      label: "Flat check reminder",
      value: 1,
      seconds: 6,
      origin: "Biting Snare",
    },
  ]).state;
  const healed = act(hurt, [{ kind: "heal", amount: 1 }]).state;
  assert.equal(healed.hp, 11);
  assert.deepEqual(
    healed.effects.filter((e) => e.label === "Bitten leg").map((e) => e.origin),
    ["Other injury"],
  );
  assert.ok(healed.effects.some((e) => e.label === "Flat check reminder"));
  delete s.progress;
  assert.equal(snareSetup(s, "Biting Snare")?.detection, undefined);
});
