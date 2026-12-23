import { test } from "node:test";
import assert from "node:assert/strict";
import {
  budget,
  cost,
  suggestedPartyLevel,
  describeThreat,
  encounterWaves,
  rollOdds,
  compositions,
  quickGroups,
  type BudgetFoe,
} from "../packages/domain/encounters.ts";

test("Quick adventure groups preserve all seven standard lineups, minimum levels and variant pricing", () => {
  assert.deepEqual(
    quickGroups(5).map(({ levels, xp }) => [levels, xp]),
    [
      [[7, 1, 1, 1, 1], 120],
      [[7, 5], 120],
      [[5, 5, 5], 120],
      [[5, 1, 1, 1, 1], 80],
      [[5, 5], 80],
      [[5, 3, 3], 80],
      [[1, 1, 1, 1, 1, 1], 60],
    ],
  );
  assert.equal(quickGroups(1).length, 4);
  assert.equal(quickGroups(0).length, 3);
  assert.equal(quickGroups(5, true)[0].xp, 132);
  assert.equal(quickGroups(5, true).at(-1)!.xp, 108);
});

test("GM Core costs stop at the table edges and use separate simple hazard prices", () => {
  const opponents = [10, 15, 20, 30, 40, 60, 80, 120, 160];
  const traps = [2, 3, 4, 6, 8, 12, 16, 24, 32];
  for (let i = 0; i < 9; ++i) {
    assert.equal(cost(i + 1, 5), opponents[i]);
    assert.equal(cost(i + 1, 5, "complex"), opponents[i]);
    assert.equal(cost(i + 1, 5, "simple"), traps[i]);
  }
  assert.equal(cost(0, 5), undefined);
  assert.equal(cost(0, 5, "simple"), 0);
  assert.equal(cost(-1, 20, "complex"), 0);
  assert.equal(cost(10, 5, "simple"), undefined);
  assert.equal(cost(-1, -1), 40);
  assert.equal(cost(2.5, 5), undefined);
});

test("Proficiency without Level uses the wider creature table while hazards retain their own table", () => {
  const costs = [9, 12, 14, 18, 21, 26, 32, 40, 48, 60, 72, 90, 108, 135, 160];
  for (const [i, xp] of costs.entries())
    assert.equal(cost(i + 1, 8, "creature", true), xp);
  assert.equal(cost(0, 8, "creature", true), undefined);
  assert.equal(cost(16, 8, "creature", true), undefined);
  assert.equal(cost(3, 5, "simple", true), 4);
  assert.equal(cost(3, 5, "complex", true), 20);
});

test("budgets apply the per-PC adjustment for each threat, including the low-threat anomaly", () => {
  assert.deepEqual(budget(4), {
    Trivial: 40,
    Low: 60,
    Moderate: 80,
    Severe: 120,
    Extreme: 160,
  });
  assert.deepEqual(budget(5), {
    Trivial: 50,
    Low: 80,
    Moderate: 100,
    Severe: 150,
    Extreme: 200,
  });
  assert.deepEqual(budget(2), {
    Trivial: 20,
    Low: 20,
    Moderate: 40,
    Severe: 60,
    Extreme: 80,
  });
  assert.deepEqual(budget(1), {
    Trivial: 10,
    Low: 0,
    Moderate: 20,
    Severe: 30,
    Extreme: 40,
  });
  assert.deepEqual(budget(0), {
    Trivial: 0,
    Low: 0,
    Moderate: 0,
    Severe: 0,
    Extreme: 0,
  });
});

test("threat uses both neighboring budgets between anchors and flags small-party ambiguity", () => {
  assert.equal(describeThreat(40, budget(4)), "Trivial");
  assert.equal(describeThreat(50, budget(4)), "Trivial (40 XP) to Low (60 XP)");
  assert.equal(
    describeThreat(75, budget(4)),
    "Low (60 XP) to Moderate (80 XP)",
  );
  assert.equal(describeThreat(20, budget(2)), "Trivial / Low");
  assert.equal(describeThreat(10, budget(1)), "Trivial");
  assert.equal(
    describeThreat(15, budget(1)),
    "Trivial (10 XP) to Moderate (20 XP)",
  );
  assert.equal(describeThreat(20, budget(1)), "Moderate");
  assert.equal(describeThreat(40, budget(1)), "Extreme");
  assert.equal(describeThreat(50, budget(1)), "Over Extreme (40 XP)");
  assert.equal(describeThreat(5, budget(4)), "Trivial");
  assert.equal(describeThreat(0, budget(1)), "No opposition");
  assert.equal(describeThreat(20, budget(0)), "No PCs present");
});

test("mixed levels use a representative party level without mutating the roster", () => {
  assert.equal(suggestedPartyLevel([]), 1);
  assert.equal(suggestedPartyLevel([0]), 0);
  assert.equal(suggestedPartyLevel([5, 4, 5, 4]), 5);
  assert.equal(suggestedPartyLevel([6, 5, 3, 4]), 5);
  assert.equal(suggestedPartyLevel([1, 2, 3]), 2);
  assert.equal(suggestedPartyLevel([3, 3, 3, 4]), 3);
  const levels = [9, 5, 5, 5];
  assert.equal(suggestedPartyLevel(levels), 5);
  assert.deepEqual(levels, [9, 5, 5, 5]);
});

const party = ["Rogue", "Wizard", "Cleric", "Fighter"].map((name) => ({
  id: name,
  name,
  level: 5,
  round: 1,
}));
function foe(id: string, round = 1, level = 3): BudgetFoe {
  return { id, name: id, level, round, kind: "creature", reserve: false };
}

test("the north gate grows from Trivial to Severe, and cutting the bell removes both later waves", () => {
  const sentries = [foe("Mara"), foe("Partner")];
  const patrol = [foe("Patrol A", 2), foe("Patrol B", 2)];
  const captain = foe("Captain", 3, 5);
  const waves = encounterWaves(5, party, [captain, ...sentries, ...patrol]);
  assert.deepEqual(
    waves.map((w) => [w.round, w.pcs, w.expected, w.worst]),
    [
      [1, 4, 40, 40],
      [2, 4, 80, 80],
      [3, 4, 120, 120],
    ],
  );
  assert.deepEqual(
    waves.map((w) => describeThreat(w.expected!, w.limits)),
    ["Trivial", "Moderate", "Severe"],
  );
  assert.deepEqual(encounterWaves(5, party, sentries), waves.slice(0, 1));
});

test("a lone rogue faces Extreme until help arrives, even when several calls reach the same people", () => {
  const late = party.slice(1).map((pc) => ({ ...pc, round: 3 }));
  const waves = encounterWaves(
    5,
    [...late, party[0], party[0]],
    [foe("Mara", 4), foe("Mara"), foe("Partner", 2)],
  );
  assert.deepEqual(
    waves.map((w) => [w.round, w.pcs, w.limits.Moderate, w.expected]),
    [
      [1, 1, 20, 20],
      [2, 1, 20, 40],
      [3, 4, 80, 40],
    ],
  );
  assert.deepEqual(
    waves.map((w) => describeThreat(w.expected!, w.limits)),
    ["Moderate", "Extreme", "Trivial"],
  );
});

test("automatic levels reprice an opening guard when stronger PCs arrive, while overrides stay fixed", () => {
  const split = [
    { ...party[0], level: 3 },
    ...party.slice(1).map((pc) => ({ ...pc, round: 2 })),
  ];
  const guard = [foe("Mara")];
  const automatic = encounterWaves(5, split, guard, false, true);
  assert.deepEqual(
    automatic.map((w) => [w.level, w.expected, w.worst]),
    [
      [3, 40, 40],
      [5, 20, 20],
    ],
  );
  const fixed = encounterWaves(5, split, guard);
  assert.deepEqual(
    fixed.map((w) => [w.level, w.expected, w.worst]),
    [
      [5, 20, 20],
      [5, 20, 20],
    ],
  );
  assert.deepEqual(encounterWaves(5, split, guard, false, false), fixed);
  assert.equal(encounterWaves(5, [], guard, false, true)[0].level, 5);
});

test("a possible early guard still arrives as expected later in either input order", () => {
  const early = { ...foe("Mara"), reserve: true };
  const confirmed = foe("Mara", 2);
  for (const calls of [
    [early, confirmed],
    [confirmed, early],
  ]) {
    const waves = encounterWaves(5, party, calls);
    assert.deepEqual(
      waves.map((w) => [w.round, w.expected, w.worst]),
      [
        [1, 0, 20],
        [2, 20, 20],
      ],
    );
  }
});

test("a guard already expected never adds another wave or more XP as a reserve", () => {
  const confirmed = foe("Mara");
  const later = { ...foe("Mara", 2), reserve: true };
  const sameTime = { ...confirmed, reserve: true };
  for (const calls of [
    [later, confirmed],
    [confirmed, later],
    [sameTime, confirmed],
    [confirmed, sameTime],
  ]) {
    assert.deepEqual(
      encounterWaves(5, party, calls).map((w) => [
        w.round,
        w.expected,
        w.worst,
      ]),
      [[1, 20, 20]],
    );
  }
});

test("a single high-level ally changes effective size when present at the suggested level", () => {
  const allies = [...party, { id: "elf", name: "Elf", level: 9, round: 2 }];
  assert.deepEqual(
    encounterWaves(5, allies, []).map((w) => [w.pcs, w.extra, w.limits.Severe]),
    [
      [4, 0, 120],
      [5, 2, 210],
    ],
  );
  assert.equal(encounterWaves(9, allies, [])[1].extra, 0);
  assert.equal(encounterWaves(5, [], [])[0].pcs, 0);
});

test("only the most expensive eligible alternative counts in each scenario, with reserves in worst case only", () => {
  const waves = encounterWaves(5, party, [
    { ...foe("Patrol"), exclusive: "alarm" },
    { ...foe("Ambush", 2, 5), exclusive: "alarm" },
    { ...foe("Runner", 2, 2), exclusive: "alarm" },
    { ...foe("Lieutenant", 2, 6), exclusive: "alarm", reserve: true },
    { ...foe("Trap", 2, 5), kind: "simple", exclusive: "route" },
    { ...foe("Pit", 3, 3), kind: "complex", exclusive: "route", reserve: true },
    { ...foe("alarm"), reserve: true },
  ]);
  assert.deepEqual(
    waves.map((w) => [w.expected, w.worst]),
    [
      [20, 40],
      [48, 88],
      [48, 100],
    ],
  );
});

test("out-of-range reserves invalidate only the affected totals, and PWL can price them", () => {
  const foes = [
    foe("Mara"),
    { ...foe("Giant", 2, 10), reserve: true },
    foe("Dragon", 3, 11),
  ];
  assert.deepEqual(
    encounterWaves(5, party, foes).map((w) => [w.expected, w.worst]),
    [
      [20, 20],
      [20, undefined],
      [undefined, undefined],
    ],
  );
  assert.deepEqual(
    encounterWaves(5, party, foes, true).map((w) => [w.expected, w.worst]),
    [
      [26, 26],
      [26, 134],
      [161, 269],
    ],
  );
});

test("Mara gains ordinary hits on 8–17 and critical hits on 18–20 against AC 20", () => {
  const odds = rollOdds(12, 20);
  assert.deepEqual(
    odds.map((r) => [r.degree, r.percent]),
    [
      ["Critical failure", 5],
      ["Failure", 30],
      ["Success", 50],
      ["Critical success", 15],
    ],
  );
  assert.deepEqual(odds[2].faces, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17]);
  assert.deepEqual(odds[3].faces, [18, 19, 20]);
  assert.deepEqual(
    rollOdds(12, 22).map((r) => r.percent),
    [5, 40, 50, 5],
  );
  assert.deepEqual(
    rollOdds(30, 10).map((r) => r.percent),
    [0, 0, 5, 95],
  );
  assert.deepEqual(
    rollOdds(-10, 30).map((r) => r.percent),
    [95, 5, 0, 0],
  );
});

test("40 XP offers one equal opponent, a pair two levels lower or a four-member patrol", () => {
  const plans = compositions(5, 40);
  assert.deepEqual(plans.find((p) => p.name === "Single")?.levels, [5]);
  assert.deepEqual(plans.find((p) => p.name === "Pair")?.levels, [3, 3]);
  assert.deepEqual(
    plans.find((p) => p.name === "Patrol")?.levels,
    [1, 1, 1, 1],
  );
  assert.deepEqual(compositions(5, 9), []);
  assert.deepEqual(compositions(5, -10), []);
});

test("boss and mixed compositions fill a Moderate four-PC encounter with distinct lineups", () => {
  const plans = compositions(5, 80);
  const boss = plans.find((p) => p.name === "Boss with escorts")!;
  assert.equal(boss.xp, 80);
  assert.ok(boss.levels.length >= 3);
  assert.ok(boss.levels.slice(1).every((level) => level < boss.levels[0]));
  const mixed = plans.find((p) => p.name === "Mixed force")!;
  assert.equal(mixed.xp, 80);
  assert.equal(mixed.levels[0], mixed.levels[1]);
  assert.ok(mixed.levels.at(-1)! < mixed.levels[0]);
  assert.deepEqual(
    plans.find((p) => p.name === "Patrol")?.levels,
    [3, 3, 3, 3],
  );
});

test("suggestions respect PWL, available NPC levels, remaining XP and the 24-person batch limit", () => {
  assert.deepEqual(compositions(6, 9, true), [
    { name: "Single", xp: 9, levels: [-1] },
  ]);
  assert.deepEqual(
    compositions(5, 52, true).find((p) => p.name === "Pair")?.levels,
    [3, 3],
  );
  assert.deepEqual(compositions(-1, 39), []);
  assert.deepEqual(compositions(1, 30)[0].levels, [0]);
  for (const level of [-1, 1, 5, 20])
    for (const pwl of [true, false])
      for (const remaining of [35, 60, 121, 10000]) {
        const plans = compositions(level, remaining, pwl);
        for (const plan of plans) {
          assert.ok(plan.levels.length >= 1 && plan.levels.length <= 24);
          assert.ok(plan.levels.every((l) => l >= -1 && l <= 24));
          assert.ok(plan.xp <= remaining);
          assert.equal(
            plan.xp,
            plan.levels.reduce(
              (total, l) => total + cost(l, level, "creature", pwl)!,
              0,
            ),
          );
        }
      }
});
