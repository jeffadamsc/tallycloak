// Local reachability and execution checks. Published rules and remaining manual decisions are in docs/action-audit.md.
import assert from "node:assert/strict";
import { classes } from "../packages/content/creation.ts";
import { records } from "../packages/content/catalog.ts";
import { conditions } from "../packages/content/play.ts";
import {
  featureActions,
  spellGuide,
  healingDice,
} from "../packages/content/guidance.ts";
import { spellList } from "../packages/content/spells.ts";
import { stock } from "../packages/content/gear.ts";
import { act, effectInfo } from "../packages/domain/engine.ts";
import {
  actionList,
  actionType,
  checks,
  checkInfo,
} from "../packages/domain/play.ts";
import {
  assemble,
  recommend,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { expendable } from "../packages/domain/market.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

const common = actionList(sample).filter((a) => !featureActions.has(a.name));
console.log("Shared actions and prompts", common.length);
for (const [type, rows] of Object.entries(Object.groupBy(common, actionType))) {
  console.log("  " + type, rows.length);
  for (const a of rows) {
    assert.ok(a.hint, a.name);
    const action = {
      kind: "activity",
      label: a.name,
      cost: a.cost,
      timing: a.timing,
    };
    if (a.chooseCost) continue;
    const outside = a.timing === "Exploration" || a.timing === "Downtime";
    const ops = outside ? [] : [{ kind: "mode", mode: "Encounter" }];
    if (a.name === "Ready")
      Object.assign(action, { readyAction: "Step", trigger: "An ally calls" });
    ops.push(action);
    if (a.minutes) ops.push({ kind: "advance", seconds: a.minutes * 60 });
    const s = act(sample, ops).state;
    if (outside) assert.equal(s.time, sample.time + a.minutes * 60, a.name);
    else {
      assert.equal(
        s.turn.actions,
        a.name === "Ready" ? 0 : 3 - Math.max(0, a.cost),
        a.name,
      );
      assert.equal(s.turn.reaction, a.cost !== -1, a.name);
    }
  }
}
let builds = 0;
for (const role of Object.keys(classes)) {
  let s = assemble(recommend({ name: "Audit", role, reviewed: true }), []);
  for (let level = 1; level <= 20; level++) {
    if (level > 1) s = nextLevel(s, propose(s));
    const rows = actionList(s);
    assert.equal(rows.length, new Set(rows.map((a) => a.name)).size, role);
    for (const { label } of s.progress.feats)
      assert.ok(
        rows.some((a) => a.name === label),
        role + " " + label,
      );
    for (const check of checks(s))
      assert.ok(Number.isFinite(checkInfo(s, check).total), role + " " + check);
    assert.ok(strikes(s).length, role);
    builds++;
  }
}
console.log("Class and level combinations", builds);
const sheet = rangerSample();
const feats = records.filter((r) => r.kind.toLowerCase().endsWith(" feat"));
let specific = 0;
for (const feat of feats) {
  const s = {
    ...sheet,
    progress: {
      ...sheet.progress,
      feats: [{ label: feat.name, kind: feat.kind, level: 1 }],
    },
  };
  const row = actionList(s).find((a) => a.name === feat.name);
  assert.ok(row, feat.name);
  if (!row.chooseCost) specific++;
}
console.log(
  "Feat records surfaced when selected",
  feats.length,
  "with named action guidance",
  specific,
);
console.log(
  "Named feature prompts including class grants",
  featureActions.size,
);
for (const name of conditions.keys()) {
  const s = act(sheet, [
    { kind: "condition", label: name, value: 1, seconds: 60 },
  ]).state;
  assert.ok(effectInfo(name, 1, s.build.edition), name);
  for (const check of checks(s))
    assert.ok(Number.isFinite(checkInfo(s, check).total), name + " " + check);
}
console.log("Conditions applied and checked", conditions.size);
let detailed = 0;
for (const { label, rank } of spellList) {
  const s = {
    ...sheet,
    spells: [{ label, rank, cost: null, source: "Audit" }],
  };
  const result = act(s, [{ kind: "cast", index: 0 }]);
  assert.ok(result.summary.includes(label), label);
  const guide = spellGuide(label, rank || 1);
  assert.ok(guide, label);
  if (!guide.atTable) detailed++;
}
console.log(
  "Spell records cast without a pool and checked for timing and defense presets",
  spellList.length,
  "with detailed guidance",
  detailed,
  "with effects resolved at the table",
  spellList.length - detailed,
);
let uses = 0,
  heals = 0;
for (const { label, category } of stock) {
  const item = {
    label,
    stockId: label,
    category,
    quantity: 2,
    equipped: false,
  };
  if (!expendable(item)) continue;
  const result = act({ ...sheet, items: [item] }, [{ kind: "use", index: 0 }]);
  assert.equal(result.state.items[0].quantity, 1, label);
  uses++;
  if (healingDice(label)) heals++;
}
console.log(
  "Stock entries classified",
  stock.length,
  "expendable lots tested",
  uses,
  "healing formulas",
  heals,
);
