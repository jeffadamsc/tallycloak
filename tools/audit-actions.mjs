// Local reachability and execution checks. Published rules and remaining manual decisions are in docs/action-audit.md.
import {
  itemRules,
  itemOutcome,
} from "../packages/content/consumable-effects.ts";
import { drinkProfile } from "../packages/domain/drinks.ts";
import { snares } from "../packages/content/snares.ts";
import { oils } from "../packages/domain/oils.ts";
import { talismans } from "../packages/content/talismans.ts";
import { coreFeat } from "../packages/content/core-feats.ts";
import { rituals, recipe } from "../packages/content/rituals.ts";
import { ritualCheck } from "../packages/domain/rituals.ts";
import assert from "node:assert/strict";
import { grantedActions, featFact } from "../packages/content/feat-facts.ts";
import { mythicCost, featReminder } from "../packages/domain/feat-rules.ts";
import { classes } from "../packages/content/creation.ts";
import { records } from "../packages/content/catalog.ts";
import {
  afflictionGuides,
  guideNamed,
  sourceFor,
} from "../packages/content/affliction-guides.ts";
import { degrees, rollRange } from "../packages/domain/dice.ts";
import { conditions } from "../packages/content/play.ts";
import {
  featureActions,
  spellGuide,
  healingDice,
} from "../packages/content/guidance.ts";
import { spellList } from "../packages/content/spells.ts";
import { stock, consumableGuide } from "../packages/content/gear.ts";
import { batch } from "../packages/domain/model.ts";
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
import { elixirProtection } from "../packages/domain/elixirs.ts";
import { thrownGuide, throwBomb } from "../packages/domain/bombs.ts";

const common = actionList(sample).filter((a) => !featureActions.has(a.name));
console.log("Shared actions and prompts", common.length);
const encounter = { kind: "mode", mode: "Encounter" };
const variable = new Set(common.filter((a) => a.chooseCost).map((a) => a.name));
assert.deepEqual(
  variable,
  new Set(["Lie", "Cast a Spell", "Activate an Item"]),
);
// Exercise a complete turn or exploration log through the same operation
// schema as preview. The resource-specific paths below supply their own costs.
function resolve(s, activity, other = [], minutes = 0) {
  const ops = batch.parse([
    ...(minutes ? [] : [encounter]),
    ...other,
    activity,
    ...(minutes ? [{ kind: "advance", seconds: minutes * 60 }] : []),
  ]);
  const result = act(s, ops).state;
  assert.equal(result.time, s.time + minutes * 60, activity.label);
  if (!minutes) {
    assert.equal(
      result.turn.actions,
      3 - Math.max(0, activity.cost),
      activity.label,
    );
    assert.equal(result.turn.reaction, activity.cost !== -1, activity.label);
  }
  return result;
}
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
    if (a.chooseCost) {
      if (a.name === "Lie") {
        assert.equal(a.secret, true);
        assert.equal(a.check, "Deception");
        for (const cost of [1, 2, 3]) resolve(sample, { ...action, cost });
        resolve(sample, { ...action, cost: 0, timing: "Exploration" }, [], 1);
      }
      continue;
    }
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
const feats = records.filter(
  (r) =>
    r.kind.toLowerCase().endsWith(" feat") ||
    (r.kind === "Archetype" && featFact(r.name)),
);
let specific = 0,
  activated = 0,
  benefits = 0;
const byTiming = {};
function exercise(s, row) {
  assert.ok(row.source && row.hint && !row.chooseCost, row.name);
  const timing = actionType(row);
  byTiming[timing] = (byTiming[timing] ?? 0) + 1;
  if (row.benefit) {
    benefits++;
    return;
  }
  const state = structuredClone(s);
  if (row.name === "Tough Cookie") state.hp = 1;
  const instinct = coreFeat(row.name)?.requires?.match(/^(\w+) instinct$/i);
  if (instinct) {
    state.build.role = "Barbarian";
    state.progress.path =
      instinct[1][0].toUpperCase() + instinct[1].slice(1).toLowerCase();
  }
  if (row.traits?.includes("Rage"))
    state.effects.push({ label: "Rage", value: 2, until: state.time + 60 });
  if (mythicCost.has(row.name)) {
    state.pools = [
      { label: "Mythic Points", max: 3, current: 3, recovery: "Manual" },
      ...state.pools.filter((p) => p.label !== "Hero Points"),
    ];
    state.progress.origin.mythic = true;
  }
  const outside = ["Exploration", "Downtime"].includes(timing);
  if (!outside) {
    state.mode = "Encounter";
    state.turn = {
      number: 1,
      attacks: row.traits?.includes("Press") ? 1 : 0,
      actions: 3,
      reaction: true,
    };
  }
  const activity = {
    kind: "activity",
    label: row.name,
    cost: row.cost,
    timing: row.timing,
  };
  const result = act(state, [activity]).state;
  if (!outside) {
    assert.equal(result.turn.actions, 3 - Math.max(0, row.cost), row.name);
    assert.equal(result.turn.reaction, row.cost !== -1, row.name);
  }
  if (row.frequency)
    assert.ok(
      result.effects.some((e) => e.label === "Used · " + row.name),
      row.name,
    );
  if (mythicCost.has(row.name))
    assert.equal(result.pools[0].current, 2, row.name);
  activated++;
}
for (const feat of feats) {
  const s = {
    ...sheet,
    progress: {
      ...sheet.progress,
      feats: [{ label: feat.name, kind: "Skill", level: 1 }],
    },
  };
  const row = actionList(s).find((a) => a.name === feat.name);
  assert.ok(row, feat.name);
  if (featReminder(feat.name)) specific++;
  exercise(s, row);
}
console.log(
  "Feat records surfaced when selected",
  feats.length,
  "with individual reminders",
  specific,
);
assert.equal(specific, feats.length);
for (const [name, { parent }] of grantedActions) {
  const s = structuredClone(sheet);
  s.progress.feats = [{ label: parent, kind: "Class", level: 1 }];
  exercise(
    s,
    actionList(s).find((a) => a.name === name),
  );
}
console.log(
  benefits,
  "benefits and",
  activated,
  "exercised activations including",
  grantedActions.size,
  "separate grants",
  byTiming,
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
let outcomes = 0;
for (const guide of afflictionGuides.values()) {
  const source = sourceFor(guide);
  assert.equal(guideNamed(source.label), guide);
  assert.ok(guide.url.startsWith("https://2e.aonprd.com/"));
  assert.ok(source.maxStage >= 1);
  for (const t of guide.stages) {
    assert.ok(Number.isInteger(t.interval) && t.interval >= 0, source.label);
    for (const label of Object.keys(t.effects))
      assert.ok(conditions.has(label), source.label + " · " + label);
    for (const d of t.damage)
      assert.ok(rollRange(d.formula).min > 0, source.label);
    outcomes++;
  }
  for (const grade of degrees) {
    const result = act(sample, [
      { kind: "affliction", source, grade, exposure: true },
    ]).state;
    const n = grade === "Critical failure" ? 2 : grade === "Failure" ? 1 : 0;
    const active = result.afflictions?.find((a) => a.profile === guide.id);
    assert.equal(
      active?.stage ?? 0,
      Math.min(n, source.maxStage),
      source.label,
    );
    if (active)
      assert.equal(
        act(result, [{ kind: "endAffliction", label: source.label }]).state
          .afflictions,
        undefined,
      );
  }
}
console.log(
  "Named afflictions",
  afflictionGuides.size,
  "outcomes",
  outcomes,
  "exposure checks",
  afflictionGuides.size * degrees.length,
);
let detailed = 0,
  castScenarios = 0;
for (const { label, rank, focus } of spellList) {
  const guide = spellGuide(label, rank || 1);
  assert.ok(guide?.source && guide.traits && guide.defense, label);
  const pool = {
    label: focus ? "Focus Points" : "Audit · Rank " + rank,
    current: 1,
    max: 1,
    recovery: focus ? "Refocus" : "Daily",
  };
  for (const cost of guide.variable ?? [guide.actions]) {
    const timing = guide.minutes ? "Exploration" : undefined;
    const activity = { kind: "activity", label, cost, timing };
    for (const prepared of rank && !focus ? [false, true] : [false]) {
      const s = {
        ...sheet,
        spells: [
          {
            label,
            rank,
            cost: rank ? pool.label : null,
            source: "Audit",
            prepared,
          },
        ],
        pools: rank ? [pool] : [],
      };
      const cast = { kind: "cast", index: 0 };
      const result = resolve(s, activity, [cast], guide.minutes);
      if (rank) {
        assert.equal(result.pools[0].current, 0, label);
        assert.equal(!!result.spells[0].spent, prepared, label);
        assert.throws(
          () => act(result, [cast]),
          prepared ? /expended/ : /must stay between 0 and 1/,
          label,
        );
      } else {
        assert.equal(result.pools.length, 0, label);
        assert.doesNotThrow(() => act(result, [cast]), label);
      }
      castScenarios++;
    }
  }
  if (!guide.atTable) detailed++;
}
console.log(
  "Spell records checked for timing, defense, slots, prepared copies and repeat casts",
  spellList.length,
  "cast scenarios",
  castScenarios,
  "with detailed guidance",
  detailed,
  "with manual resolution controls",
  spellList.length - detailed,
);
let uses = 0,
  heals = 0,
  thrownCount = 0,
  protectiveCount = 0,
  guidedUses = 0,
  consumables = 0;
for (const { label, category } of stock) {
  const item = {
    label,
    stockId: label,
    category,
    quantity: 2,
    equipped: false,
  };
  if (!expendable(item)) continue;
  const result = resolve(
    { ...sheet, items: [item] },
    { kind: "activity", label, cost: 1 },
    [{ kind: "use", index: 0 }],
  );
  assert.equal(result.items[0].quantity, 1, label);
  uses++;
  if (healingDice(label)) heals++;
  if (category !== "Consumables") continue;
  consumables++;
  const dose = elixirProtection(label);
  if (dose) {
    const result = act({ ...sheet, items: [item] }, [
      { kind: "use", index: 0 },
      { kind: "condition", ...dose.effect },
    ]).state;
    assert.equal(result.items[0].quantity, 1, label);
    assert.equal(
      result.effects.find((x) => x.label === label)?.until,
      result.time + dose.effect.seconds,
      label,
    );
    protectiveCount++;
  }
  const profiles = [
    !!healingDice(label) || !!dose,
    !!thrownGuide(label),
    !!drinkProfile(label),
    snares.has(label),
    oils.has(label),
    talismans.has(label),
    itemRules.has(label),
  ];
  assert.equal(
    profiles.filter(Boolean).length,
    1,
    label + " must have one inventory route",
  );
  const supply = itemRules.get(label);
  if (supply) {
    assert.ok(supply.hint, label);
    if (supply.dice) assert.ok(rollRange(supply.dice).max > 0, label);
    if (supply.save) {
      assert.ok(supply.dc, label);
      for (const grade of degrees) assert.ok(itemOutcome(supply, grade), label);
    }
  }
  if (!healingDice(label) && !dose && !thrownGuide(label)) {
    const g = consumableGuide(label);
    assert.ok(
      g?.use && g.traits && g.source.match(/Equipment\.aspx\?ID=\d+$/),
      label,
    );
    if (g.cost !== undefined)
      resolve(
        { ...sheet, items: [item] },
        { kind: "activity", label, cost: g.cost },
        [{ kind: "use", index: 0 }],
      );
    guidedUses++;
  }
  if (thrownGuide(label)) {
    const s = { ...sheet, items: [item] };
    for (const degree of [
      "Critical failure",
      "Failure",
      "Success",
      "Critical success",
    ]) {
      const used = act(s, throwBomb(s, 0, degree, true)).state;
      assert.equal(used.items[0].quantity, 1, label + " " + degree);
    }
    thrownCount++;
  }
}
console.log(
  "Stock entries classified",
  stock.length,
  "expendable lots tested",
  uses,
  "healing formulas",
  heals,
  "timed protective effects",
  protectiveCount,
  "splash weapons tested at four degrees",
  thrownCount,
  "additional consumables with item profiles",
  guidedUses,
  "items in the Consumables category",
  consumables,
);

const caster = rangerSample();
caster.build.level = 20;
caster.rituals = rituals.map((r) => r.id);
assert.equal(new Set(caster.rituals).size, 32);
let leads = 0,
  helpers = 0;
for (const ritual of rituals) {
  for (const skill of ritual.skills) {
    caster.progress.skills[skill] = 4;
    for (let rank = ritual.rank; rank <= 10; rank++) {
      const { count, assists, cost, hours, outcomes } = recipe(
        ritual.id,
        rank,
        skill,
        1,
      );
      assert.ok(count >= assists.length && cost >= 0 && hours > 0);
      assert.equal(outcomes.length, 4);
      const base = {
        kind: "ritual",
        id: ritual.id,
        rank,
        skill,
        target: ritual.id === 149 ? 2 : 1,
        modifier: 15,
        dc: 25,
      };
      for (const [i, face] of [1, 4, 10, 20].entries()) {
        const check = ritualCheck(caster, {
          ...base,
          face,
          results: assists.map(() => "Success"),
        });
        assert.equal(check.grade, degrees[i]);
        assert.equal(check.outcome, outcomes[i]);
        assert.ok(check.outcome.length > 0);
        assert.equal(check.cost, cost);
        leads++;
        for (const list of assists) {
          assert.ok(list.length);
          for (const assist of list) {
            const helper = ritualCheck(caster, {
              ...base,
              face,
              results: [],
              assist,
            });
            assert.equal(helper.grade, degrees[i]);
            assert.equal(helper.cost, 0);
            helpers++;
          }
        }
      }
    }
  }
}
console.log(
  "Rituals",
  rituals.length,
  "primary results",
  leads,
  "secondary results",
  helpers,
);
