import { test } from "node:test";
import assert from "node:assert/strict";
import { incomingCheck } from "../packages/domain/play.ts";
import { act } from "../packages/domain/engine.ts";
import { batch } from "../packages/domain/model.ts";
import { degrees } from "../packages/domain/dice.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import {
  taskDC,
  forgery,
  earnIncome,
  livingCost,
  craft,
  knownFormula,
  repair,
  repairTiming,
  repairPlan,
  craftFeat,
  subsist,
  downtimeCheck,
  treatDisease,
  treatment,
} from "../packages/domain/downtime.ts";

test("GM difficulty uses task level, spell rank, simple rank and rarity, including Proficiency without Level", () => {
  assert.deepEqual(
    [0, 1, 3, 9, 14, 20, 21, 25].map((n) => taskDC("level", n)),
    [14, 15, 18, 26, 32, 40, 42, 50],
  );
  assert.equal(taskDC("level", 5, 5), 25);
  assert.equal(taskDC("level", 14, -2, true), 16);
  assert.equal(taskDC("spell", 6, 2), 30);
  assert.equal(taskDC("spell", 10, 0, true), 20);
  assert.equal(taskDC("simple", 3), 30);
  assert.equal(taskDC("simple", 4, 0, true), 30);
  assert.throws(() => taskDC("level", 26), /level/i);
  assert.throws(() => taskDC("spell", 0), /spell/i);
  assert.throws(() => taskDC("simple", 5), /simple/i);
});

const job = {
  level: 5,
  skill: "Tea Lore",
  rank: 2,
  days: 4,
  grade: "Failure" as const,
};
test("a single failed check pays the failure column for each GM-approved day. Dismissal stops on day one", () => {
  const s = rangerSample();
  s.lastWake = s.time;
  const result = act(s, batch.parse(earnIncome(job).ops));
  assert.equal(result.state.copper, 2555);
  assert.equal(result.state.time, s.time + 345600);
  assert.deepEqual(result.state.effects, []);
  const fired = earnIncome({
    ...job,
    grade: "Critical failure",
    preparation: 2,
  });
  assert.equal(fired.total, 0);
  assert.equal(fired.days, 3);
  assert.match(fired.detail, /dismiss/i);
  assert.equal(act(s, batch.parse(fired.ops)).state.copper, s.copper);
});

test("Earn Income pays by task and rank, including the top critical row and a retained result", () => {
  assert.deepEqual(
    degrees.map((grade) => earnIncome({ ...job, grade, rank: 1 }).daily),
    [0, 20, 90, 150],
  );
  assert.deepEqual(
    [1, 2, 3, 4].map(
      (rank) =>
        earnIncome({ ...job, rank, level: 20, grade: "Critical success" })
          .daily,
    ),
    [5000, 9000, 17500, 30000],
  );
  assert.equal(
    earnIncome({
      ...job,
      level: 14,
      days: 23,
      grade: "Critical success",
      rank: 4,
    }).total,
    64400,
  );
  const offer = earnIncome({
    ...job,
    level: 20,
    days: 7,
    grade: "Success",
    rank: 4,
    expenses: livingCost("Comfortable", "Week", 1),
  });
  assert.equal(offer.total, 140000);
  assert.equal(
    act(rangerSample(), batch.parse(offer.ops)).state.copper,
    142375,
  );
  assert.equal(livingCost("Subsistence", "Month", 2), 400);
  assert.equal(livingCost("Extravagant", "Year", 1), 520000);
  assert.throws(() => earnIncome({ ...job, rank: 0 }), /trained/i);
  assert.throws(() => earnIncome({ ...job, level: 21 }), /level/i);
  assert.throws(() => earnIncome({ ...job, days: 0 }), /days/i);
  assert.throws(() => earnIncome({ ...job, preparation: 363 }), /365/);
  assert.throws(() => livingCost("Fine", "Month", 1.5), /period/i);
});

const project = {
  id: "Steel shield",
  rank: 1,
  level: 5,
  grade: "Success" as const,
  extra: 1,
};
test("Craft applies the character rate after setup, preserves list value and never discounts below supplied materials", () => {
  const s = rangerSample();
  const result = craft(project);
  assert.equal(result.daily, 90);
  assert.equal(result.days, 3);
  assert.equal(result.cost, 110);
  const { state } = act(s, batch.parse(result.ops));
  assert.equal(state.time, s.time + 259200);
  assert.equal(state.copper, 2365);
  assert.equal(state.items.at(-1)?.stockId, "Steel shield");
  assert.equal(state.items.at(-1)?.price, 200);
  const critical = craft({
    ...project,
    formula: true,
    grade: "Critical success",
    extra: 30,
  });
  assert.equal(critical.cost, 100);
  assert.equal(critical.daily, 150);
  assert.equal(critical.days, 2);
  const arrows = craft({ ...project, id: "Arrows", extra: 0 });
  assert.equal(act(s, batch.parse(arrows.ops)).state.items[2].quantity, 50);
  assert.equal(arrows.cost, 10);
});

test("Craft failure costs setup time only. Critical failure ruins 10% of the materials actually supplied", () => {
  const s = rangerSample();
  const fail = craft({ ...project, grade: "Failure" });
  assert.equal(fail.cost, 0);
  assert.equal(fail.days, 2);
  const ruined = craft({
    ...project,
    materials: 150,
    grade: "Critical failure",
    formula: true,
  });
  const { state } = act(s, batch.parse(ruined.ops));
  assert.equal(state.copper, 2460);
  assert.equal(state.time, s.time + 86400);
  assert.deepEqual(state.items, s.items);
  assert.equal(craft({ ...project, id: "Dart" }).cost, 1);
});

test("a batch can be paused and resumed from History without repeated setup, payment, or adding partial items", () => {
  const s = rangerSample();
  const order = { ...project, id: "Healing potion (minor)", quantity: 4 };
  const first = craft({ ...order, finish: false });
  const { state } = act(s, batch.parse(first.ops));
  assert.equal(state.copper, 1675);
  assert.deepEqual(state.items, s.items);
  assert.equal(first.remaining, 710);
  assert.match(first.detail, /710 cp/);
  const next = craft({ ...order, balance: 710, extra: 2 });
  const finished = act(state, batch.parse(next.ops)).state;
  assert.equal(finished.time, s.time + 432000);
  assert.equal(finished.copper, 1145);
  assert.equal(finished.items.at(-1)?.quantity, 4);
  assert.equal(finished.items.at(-1)?.price, 400);
  assert.equal(craft({ ...order, extra: 0, balance: 12 }).cost, 12);
  assert.throws(
    () => craft({ ...order, extra: 0, balance: 12, finish: false }),
    /progress/i,
  );
  assert.throws(() => craft({ ...order, balance: 801 }), /balance/i);
});

test("Craft validates access, formula, level, rank, batch size and the wallet", () => {
  const s = rangerSample();
  assert.throws(() => craft({ ...project, quantity: 2 }), /batch/i);
  assert.throws(
    () => craft({ ...project, id: "Healing potion (minor)", quantity: 5 }),
    /batch/i,
  );
  assert.throws(() => craft({ ...project, id: "Meal (poor)" }), /item/i);
  assert.throws(() => craft({ ...project, id: "Unknown" }), /item/i);
  assert.throws(() => craft({ ...project, materials: 99 }), /materials/i);
  assert.throws(() => craft({ ...project, rank: 0 }), /trained/i);
  assert.throws(() => craft({ ...project, rarity: 2 }), /formula/i);
  assert.throws(
    () => craft({ ...project, id: "Healing potion (major)" }),
    /level/i,
  );
  assert.throws(
    () =>
      craft({ ...project, id: "Healing potion (major)", level: 19, rank: 3 }),
    /legendary/i,
  );
  assert.throws(
    () =>
      craft({ ...project, id: "Healing potion (greater)", level: 14, rank: 2 }),
    /master/i,
  );
  const expensive = craft({ ...project, id: "Full plate", extra: 0 });
  assert.throws(() => act(s, batch.parse(expensive.ops)), /insufficient/i);
  assert.equal(s.copper, 2475);
  const scroll = craft({
    ...project,
    id: "Scroll · rank 1",
    spell: "Heal",
    quantity: 2,
    extra: 0,
  });
  assert.equal(
    act(s, batch.parse(scroll.ops)).state.items.at(-1)?.label,
    "Scroll · rank 1 · Heal",
  );
});

const item = { hp: 4, max: 20, hardness: 5, bt: 10 };
test("Repair is untrained, doubles on a critical success and respects max HP and Hardness", () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4].map(
      (rank) => repair({ ...item, max: 80 }, rank, "Success").delta,
    ),
    [5, 10, 15, 20, 25],
  );
  assert.equal(repair({ ...item, max: 80 }, 4, "Critical success").delta, 50);
  assert.equal(repair(item, 2, "Critical success").hp, 20);
  assert.equal(repair(item, 2, "Failure").hp, 4);
  assert.equal(repair(item, 2, "Critical failure", 3).hp, 4);
  assert.equal(repair(item, 2, "Critical failure", 9).hp, 0);
  assert.equal(repair({ ...item, hp: 5 }, 0, "Success").broken, true);
  assert.equal(repair({ ...item, hp: 6 }, 0, "Success").broken, false);
  assert.throws(() => repair({ ...item, hp: 0 }, 2, "Success"), /destroyed/i);
  assert.throws(() => repair({ ...item, hp: 21 }, 2, "Success"), /HP/i);
  assert.throws(() => repair(item, 1, "Critical failure", 13), /2d6/i);
});

test("Quick Repair shortens the task and uses encounter actions at Master and Legendary", () => {
  assert.deepEqual(repairTiming(3, false), { minutes: 10, cost: 0 });
  assert.deepEqual(repairTiming(1, true), { minutes: 1, cost: 0 });
  assert.deepEqual(repairTiming(3, true), { minutes: 0, cost: 3 });
  assert.deepEqual(repairTiming(4, true), { minutes: 0, cost: 1 });
});

test("Repair uses tracked shield HP, advances the clock, and charges Quick Repair actions in an encounter", () => {
  const s = rangerSample();
  s.items.push({
    label: "Steel shield",
    category: "Shields",
    equipped: false,
    quantity: 1,
    hpLost: 13,
  });
  const index = s.items.length - 1;
  assert.throws(
    () =>
      repairPlan({
        index,
        item: { ...s.items[index], quantity: 2 },
        grade: "Success",
        rank: 1,
        quick: false,
      }),
    /durability/,
  );
  const plan = repairPlan({
    index,
    item: s.items[index],
    grade: "Success",
    rank: 1,
    quick: false,
  });
  const { state } = act(s, batch.parse(plan.ops));
  assert.equal(state.time, s.time + 600);
  assert.equal(state.items[index].hpLost, 3);
  assert.match(plan.detail, /HP 7 → 17/);
  const encounter = act(s, [{ kind: "mode", mode: "Encounter" }]).state;
  assert.throws(() => act(encounter, batch.parse(plan.ops)), /encounter/);
  const quick = repairPlan({
    index,
    item: s.items[index],
    grade: "Success",
    rank: 3,
    quick: true,
  });
  const updated = act(encounter, batch.parse(quick.ops)).state;
  assert.equal(updated.turn?.actions, 0);
  assert.equal(updated.time, s.time);
  assert.equal(updated.items[index].hpLost, undefined);
  const failed = repairPlan({
    index,
    item: s.items[index],
    grade: "Critical failure",
    damage: 12,
    rank: 0,
    quick: false,
  });
  assert.equal(act(s, batch.parse(failed.ops)).state.items[index].hpLost, 20);
  const door = repairPlan({
    label: "Oak door",
    target: item,
    grade: "Critical failure",
    rank: 1,
    damage: 10,
    quick: false,
  });
  assert.match(door.detail, /Destroyed/);
  assert.deepEqual(act(s, batch.parse(door.ops)).state.items, s.items);
});

test("Craft handles a custom permanent item without silently replacing a catalog price, and identifies special prerequisites", () => {
  const specific = {
    ...project,
    id: "Steel shield",
    custom: {
      category: "Shields" as const,
      price: 505,
      level: 3,
      bulk: 20,
      pack: 1,
    },
  };
  const result = craft(specific);
  assert.equal(result.cost, 415);
  const added = act(rangerSample(), batch.parse(result.ops)).state.items.at(-1);
  assert.equal(added?.price, 505);
  assert.equal(added?.stockId, undefined);
  assert.equal(
    craftFeat({ label: "Elixir of life", category: "Consumables" }),
    "Alchemical Crafting",
  );
  assert.equal(
    craftFeat({ label: "Healing potion (minor)", category: "Consumables" }),
    "Magical Crafting",
  );
  assert.equal(
    craftFeat({ label: "Staff of healing", category: "Staves" }),
    "Magical Crafting",
  );
  assert.equal(craftFeat({ label: "Dagger", category: "Weapons" }), undefined);
  assert.throws(() => craft({ ...project, extra: -1 }), /extra/i);
});

test("Repair of an untracked broken wand records durability without refreshing its daily use", () => {
  const s = rangerSample();
  const index =
    s.items.push({
      category: "Wands",
      label: "Magic wand",
      quantity: 1,
      equipped: false,
      broken: true,
      spent: true,
    }) - 1;
  const fixed = repairPlan({
    index,
    item: s.items[index],
    target: item,
    grade: "Success",
    rank: 1,
    quick: true,
  });
  const next = act(s, batch.parse(fixed.ops)).state;
  assert.equal(next.time, s.time + 60);
  assert.equal(next.items[index].hpLost, 6);
  assert.equal(next.items[index].spent, true);
  assert.equal(next.items[index].broken, undefined);
  const stillBroken = repairPlan({
    index,
    item: s.items[index],
    target: item,
    grade: "Success",
    rank: 0,
    quick: false,
  });
  assert.equal(
    act(s, batch.parse(stillBroken.ops)).state.items[index].broken,
    true,
  );
});

test("Subsist adds only its own circumstance penalty for one week and counts exploration once", () => {
  const s = rangerSample();
  const first = subsist(s, "Critical failure", 6);
  const next = act(s, batch.parse(first.ops)).state;
  assert.equal(next.time, s.time + 18 * 3600);
  assert.equal(next.effects[0]?.until, next.time + 604800);
  assert.equal(downtimeCheck(next, "Survival", "Subsist", 6).total, 3);
  assert.equal(downtimeCheck(next, "Survival", "Earn Income").total, 10);
  assert.equal(downtimeCheck(next, "Survival", "Subsist").total, 8);
  const loaded = act(next, [
    {
      kind: "condition",
      label: "Storm",
      value: 1,
      seconds: 0,
      adjustment: { targets: ["Survival"], type: "circumstance", amount: -3 },
    },
  ]).state;
  assert.equal(downtimeCheck(loaded, "Survival", "Subsist", 8).total, 2);
  const expired = act(next, [
    { kind: "advance", seconds: 604800, downtime: true },
  ]).state;
  assert.equal(downtimeCheck(expired, "Survival", "Subsist").total, 10);
  assert.throws(() => subsist(s, "Success", 9), /8 hours/);
});

test("Subsist fatigue lasts until shelter. Recovery from unrelated fatigue must be explicit", () => {
  const s = rangerSample();
  const hunger = act(s, batch.parse(subsist(s, "Failure").ops)).state;
  assert.equal(hunger.effects[0].label, "Fatigued");
  assert.equal(hunger.time, s.time + 86400);
  assert.equal(
    act(hunger, batch.parse(subsist(hunger, "Success").ops)).state.effects
      .length,
    1,
  );
  for (const seconds of [3600, 172800]) {
    const timed = {
      ...hunger,
      effects: [{ ...hunger.effects[0], until: hunger.time + seconds }],
    };
    const plan = subsist(timed, "Success", 0, true);
    assert.equal(
      plan.ops.some((op) => op.kind === "condition"),
      seconds > 86400,
    );
    assert.equal(act(timed, batch.parse(plan.ops)).state.effects.length, 0);
  }
  const fed = subsist(hunger, "Critical success", 0, true);
  assert.match(fed.detail, /comfortabl/i);
  assert.equal(act(hunger, batch.parse(fed.ops)).state.effects.length, 0);
  const tired = act(hunger, batch.parse(subsist(hunger, "Failure").ops)).state;
  assert.equal(tired.effects.length, 1);
});

test("only ongoing effects apply for downtime, shorter checks can still benefit", () => {
  const s = rangerSample();
  s.effects.push({
    label: "Workshop",
    value: 1,
    until: s.time + 43200,
    adjustment: { targets: ["Medicine"], type: "item", amount: 1 },
  });
  assert.equal(downtimeCheck(s, "Medicine", "Treat Disease").total, 13);
  assert.equal(downtimeCheck(s, "Medicine", "Earn Income").total, 12);
  assert.equal(downtimeCheck(s, "Medicine", "Repair").total, 13);
});

test("Treat Disease affects only the next save against its own disease, then frees the patient for treatment", () => {
  const s = rangerSample();
  s.afflictions = [
    {
      type: "Disease",
      save: "Fortitude",
      dc: 19,
      stage: 1,
      maxStage: 4,
      virulent: false,
      label: "Marsh fever",
    },
  ];
  for (const [i, grade] of degrees.entries()) {
    const plan = treatDisease(s, grade, 8, s.afflictions[0]);
    const next = act(s, batch.parse(plan.ops)).state;
    assert.equal(next.time, s.time + 28800);
    const context = treatment(next, s.afflictions[0]);
    assert.equal(context.amount, [-2, 0, 2, 4][i]);
    assert.equal(
      incomingCheck(context.state, "Fortitude", "Disease", "").total,
      [9, 11, 13, 15][i],
    );
    assert.equal(next.effects[0]?.adjustment, undefined);
    assert.equal(
      treatment(next, { ...s.afflictions[0], label: "Other fever" }).amount,
      0,
    );
    assert.throws(
      () => treatDisease(next, grade, 8, s.afflictions![0]),
      /next save/i,
    );
    const cleared = act(next, context.clear).state;
    assert.deepEqual(cleared.effects, []);
    assert.equal(treatment(cleared, s.afflictions[0]).amount, 0);
  }
  const ally = treatDisease(s, "Critical success", 10, undefined, "Rae");
  assert.match(ally.detail, /Rae.*\+4/);
  assert.equal(act(s, batch.parse(ally.ops)).state.effects.length, 0);
  assert.throws(() => treatDisease(s, "Failure", 7), /8 hours/);
});

test("A multi-day treatment uses downtime instead of granting exploration progress or fatigue", () => {
  const s = rangerSample();
  s.lastWake = s.time;
  const { state } = act(s, batch.parse(treatDisease(s, "Success", 32).ops));
  assert.equal(state.time, s.time + 115200);
  assert.equal(state.effects.length, 0);
});

test("An income entry can use a named Lore but cannot pay a skill-less or blank job", () => {
  assert.throws(() => earnIncome({ ...job, skill: " " }), /skill/i);
  assert.throws(() => earnIncome({ ...job, skill: "Reflex" }), /skill/i);
  assert.equal(earnIncome({ ...job, skill: "Legal Lore" }).daily, 20);
});

test("Create Forgery keeps the check secret, stacks a GM circumstance bonus once and records the inspection DC", () => {
  const s = rangerSample();
  const result = forgery(s, { days: 7, bonus: 4 });
  assert.equal(result.total, 12);
  assert.match(
    forgery(s, { days: 2, bonus: 0, grade: "Success" }).detail,
    /Passes casual/,
  );
  assert.match(
    forgery(s, { days: 2, bonus: 0, grade: "Critical failure" }).detail,
    /tie reveals/,
  );
  assert.match(result.detail, /DC 20/);
  assert.match(result.detail, /inspection DC 22/);
  assert.equal(
    result.ops.some((o) => o.kind === "check"),
    false,
  );
  assert.equal(act(s, batch.parse(result.ops)).state.time, s.time + 604800);
  s.effects.push({
    label: "Tools",
    value: 1,
    until: null,
    adjustment: { type: "circumstance", amount: 3, targets: ["Society"] },
  });
  assert.equal(forgery(s, { days: 1, bonus: 2 }).total, 11);
  const manual = { ...s, progress: undefined };
  const secret = forgery(manual, { days: 1, bonus: 0 });
  assert.equal(secret.total, null);
  assert.match(secret.detail, /GM rolls Society in secret/);
  assert.doesNotMatch(secret.detail, /inspection DC/);
  assert.equal(forgery(manual, { days: 1, bonus: 0, manual: 6 }).total, 6);
  assert.throws(() => forgery(s, { days: 0, bonus: 0 }), /days/i);
  assert.throws(() => forgery(s, { days: 1, bonus: 5 }), /bonus/i);
});

test("Craft saves charged work, updates only that project and remembers confirmed formulas", () => {
  const order = {
    ...project,
    id: "Healing potion (minor)",
    quantity: 4,
    formula: true,
    finish: false,
  };
  const initial = act(rangerSample(), batch.parse(craft(order).ops)).state;
  assert.equal(initial.crafts?.[0].balance, 710);
  assert.equal(initial.formulas?.[0].id, order.id);
  const saved = initial.crafts![0];
  const more = craft({ ...order, ...saved, saved: 0 });
  const next = act(initial, batch.parse(more.ops)).state;
  assert.equal(next.crafts?.length, 1);
  assert.equal(next.crafts![0].balance, 620);
  assert.equal(next.copper, initial.copper);
  assert.equal(next.formulas?.length, 1);
  assert.throws(() => act(next, batch.parse(more.ops)), /changed/);
  const complete = craft({
    ...order,
    ...next.crafts![0],
    saved: 0,
    extra: 0,
    finish: true,
  });
  const result = act(next, batch.parse(complete.ops)).state;
  assert.equal(result.crafts, undefined);
  assert.equal(result.copper, next.copper - 620);
  assert.equal(result.items.at(-1)?.quantity, 4);
});

test("Known formulas extend to related upgrades at matching rarity, stay distinct for custom work, and can be forgotten", () => {
  const formula = { id: "Healing potion (minor)", rarity: 0 };
  const s = act(rangerSample(), [{ kind: "formula", formula }]).state;
  assert.ok(knownFormula(s, "Healing potion (greater)", 0));
  assert.ok(!knownFormula(s, "Healing potion (major)", 2));
  assert.ok(!knownFormula(s, "Elixir of life (minor)", 0));
  assert.ok(!knownFormula(s, "Dagger", 0));
  assert.ok(knownFormula(s, formula.id.toUpperCase(), 0));
  const t = act(s, [
    { kind: "formula", formula },
    { kind: "formula", formula: { id: "River sextant", rarity: 2 } },
  ]).state;
  assert.equal(t.formulas?.length, 2);
  assert.ok(knownFormula(t, "River sextant", 2));
  assert.ok(!knownFormula(t, "River sextant (major)", 2));
  const next = act(s, [{ kind: "formula", formula, remove: true }]).state;
  assert.equal(next.formulas, undefined);
  assert.throws(
    () => act(next, [{ kind: "formula", formula, remove: true }]),
    /not found/,
  );
});
test("A saved custom project retains the agreed value even if a later attempt would replace its specification", () => {
  const paused = craft({
    ...project,
    id: "River sextant",
    custom: { level: 2, category: "Other", price: 1000, pack: 1, bulk: 1 },
    finish: false,
  });
  const s = act(rangerSample(), batch.parse(paused.ops)).state;
  const p = s.crafts![0];
  assert.equal(p.balance, 410);
  const close = {
    kind: "craftProgress" as const,
    project: p,
    complete: true,
    saved: 0,
    previous: p.balance,
  };
  assert.throws(
    () =>
      act(s, [
        { ...close, project: { ...p, custom: { ...p.custom!, price: 1 } } },
      ]),
    /changed/,
  );
  assert.throws(() => act(s, [{ ...close, saved: undefined }]), /saved/);
  const next = act(s, [close]).state;
  assert.equal(next.crafts, undefined);
  assert.deepEqual(next.items, s.items);
  assert.equal(next.copper, s.copper);
});
