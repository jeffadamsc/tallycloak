import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  assemble,
  eligible,
  nextLevel,
  propose,
  recommend,
  savedPlanIssue,
} from "../packages/domain/planner.ts";
import { dedicationOptions } from "../packages/domain/archetypes.ts";
import { paths } from "../packages/content/creation.ts";
import type { State } from "../packages/domain/model.ts";

function start(role: string, path?: string) {
  return assemble(recommend({ name: "Reed", role, path }), []);
}
function advance(s: State, to: number, feats: Record<number, string> = {}) {
  while (s.build.level < to) {
    const d = propose(s);
    const feat = feats[s.build.level + 1];
    if (feat) d.choices.Class = feat;
    s = nextLevel(s, d);
  }
  return s;
}
const cases = [
  ["Rogue", 10, "Methodical Debilitations", "mastermind racket"],
  ["Bard", 16, "Courageous Onslaught", "Courageous Advance"],
  ["Monk", 16, "Master of Many Styles", "Reflexive Stance"],
  ["Ranger", 20, "Legendary Shot", "Far Shot"],
  ["Monk", 6, "Return Fire", "Deflect Projectile"],
  ["Wizard", 12, "Clever Counterspell", "Counterspell"],
  ["Oracle", 4, "Knowledge of Shapes", "Reach Spell or Widen Spell"],
] as const;
for (const [role, level, feat, requirement] of cases) {
  test(
    role + " checks " + feat + " in suggestions, direct choices and forecasts",
    () => {
      const s = advance(start(role), level - 1);
      const d = propose(s),
        p = s.progress!;
      assert.notEqual(d.choices.Class, feat);
      assert.ok(
        !eligible(
          "Class",
          role,
          "Human",
          level,
          p.skills,
          p.feats.map((x) => x.label),
          p.classSkill,
          p.path,
          p.attributes,
        ).includes(feat),
      );
      d.choices.Class = feat;
      assert.throws(() => nextLevel(s, d), new RegExp(requirement));
      assert.throws(
        () => act(s, [{ kind: "forecast", levels: [d], reviewed: true }]),
        new RegExp(requirement),
      );
      const old = { ...s, future: [d] };
      assert.equal(savedPlanIssue(old)?.level, level);
      assert.equal(old.future[0].choices.Class, feat);
    },
  );
}

test("Each racket keeps its own debilitations, each class checks its own stance, and both halves of a pair matter", () => {
  function offers(
    role: string,
    level: number,
    feat: string,
    taken: string[],
    path = "",
  ) {
    return eligible(
      "Class",
      role,
      "Human",
      level,
      {},
      taken,
      "",
      path,
    ).includes(feat);
  }
  for (const path of paths.Rogue)
    for (const [owner, feat] of [
      ["Thief", "Precise"],
      ["Scoundrel", "Tactical"],
      ["Mastermind", "Methodical"],
      ["Ruffian", "Vicious"],
    ])
      assert.equal(
        offers("Rogue", 10, feat + " Debilitations", [], path),
        owner === path,
      );
  for (const role of ["Monk", "Fighter"]) {
    assert.equal(
      offers(role, 16, "Master of Many Styles", ["Opening Stance (Fighter)"]),
      role === "Fighter",
    );
    assert.equal(
      offers(role, 16, "Master of Many Styles", ["Reflexive Stance"]),
      role === "Monk",
    );
  }
  for (const [role, level, feat, a, b] of [
    [
      "Bard",
      16,
      "Courageous Onslaught",
      "Courageous Assault",
      "Courageous Advance",
    ],
    ["Monk", 6, "Return Fire", "Deflect Projectile", "Monastic Archer Stance"],
    ["Wizard", 12, "Clever Counterspell", "Counterspell", "Quick Recognition"],
    ["Ranger", 14, "Shared Prey", "Double Prey", "Warden’s Boon"],
    ["Monk", 20, "Godbreaker", "Crushing Grab", "Whirling Throw"],
  ] as const) {
    assert.ok(!offers(role, level, feat, [a]));
    assert.ok(!offers(role, level, feat, [b]));
    assert.ok(offers(role, level, feat, [a, b]));
  }
  assert.ok(
    !offers("Druid", 14, "Reactive Transformation", ["Elemental Shape"]),
  );
  assert.ok(
    offers("Druid", 14, "Reactive Transformation", [
      "Untamed Form",
      "Elemental Shape",
    ]),
  );
  assert.ok(!offers("Monk", 14, "Fuse Stance", ["Crane Stance"]));
  assert.ok(
    offers("Monk", 20, "Fuse Stance", ["Crane Stance", "Dragon Stance"]),
  );
  assert.ok(offers("Oracle", 10, "Trial by Skyfire", [], "Flames"));
  assert.ok(!offers("Oracle", 10, "Trial by Skyfire", [], "Life"));
  assert.ok(offers("Investigator", 4, "Lie Detector", [], "Interrogation"));
  assert.ok(
    !offers("Investigator", 4, "Lie Detector", [], "Forensic Medicine"),
  );
  assert.ok(offers("Sorcerer", 4, "Arcane Evolution", [], "Imperial"));
  assert.ok(!offers("Sorcerer", 4, "Arcane Evolution", [], "Angelic"));
  assert.ok(
    !eligible("General", "Wizard", "Human", 19, {}, []).includes(
      "True Perception",
    ),
  );
  assert.ok(
    eligible("General", "Ranger", "Human", 19, {}, []).includes(
      "True Perception",
    ),
  );
});

test("Legal class paths and both spellshape alternatives replay through the audited levels", () => {
  for (const [role, path, steps] of [
    ["Rogue", "Mastermind", { 10: "Methodical Debilitations" }],
    ["Ranger", "Precision", { 4: "Far Shot", 20: "Legendary Shot" }],
    [
      "Bard",
      "Warrior",
      {
        4: "Courageous Advance",
        10: "Courageous Assault",
        16: "Courageous Onslaught",
      },
    ],
    ["Monk", "", { 12: "Reflexive Stance", 16: "Master of Many Styles" }],
    [
      "Fighter",
      "",
      { 14: "Opening Stance (Fighter)", 16: "Master of Many Styles" },
    ],
    ["Oracle", "Bones", { 2: "Widen Spell", 4: "Knowledge of Shapes" }],
    ["Oracle", "Life", { 2: "Reach Spell", 4: "Knowledge of Shapes" }],
  ] as const) {
    const s = advance(
      start(role, path),
      Math.max(...Object.keys(steps).map(Number)),
      steps,
    );
    assert.equal(savedPlanIssue(s), undefined, role);
  }
  let s = start("Wizard");
  for (let level = 2; level <= 12; level++) {
    const step = propose(s);
    if (level === 2) {
      step.choices.Class = "Counterspell";
      step.choices.Skill = "Recognize Spell";
    }
    if (level === 3 || level === 7) step.skills = ["Arcana"];
    if (level === 8) step.choices.Skill = "Quick Recognition";
    if (level === 12) step.choices.Class = "Clever Counterspell";
    s = nextLevel(s, step);
  }
  assert.equal(savedPlanIssue(s), undefined);
  assert.ok(
    !eligible("Skill", "Wizard", "Human", 8, { Arcana: 3 }, []).includes(
      "Quick Recognition",
    ),
  );
});

test("Rebuilding and paid retraining validate later dependencies and let a player repair a flagged save", () => {
  const valid = advance(start("Monk"), 6, {
    2: "Monastic Archer Stance",
    4: "Deflect Projectile",
    6: "Return Fire",
  });
  const levels = valid.progress!.journal.map((x) => x.selection!);
  const op = {
    kind: "rebuild" as const,
    origin: valid.progress!.origin!,
    levels,
    reviewed: true as const,
  };
  const retrain = { days: 7, cost: 45 };
  const invalid = structuredClone(levels);
  invalid[2].choices.Class = "Guarded Movement";
  for (const pay of [undefined, retrain])
    assert.throws(
      () => act(valid, [{ ...op, levels: invalid, retrain: pay }]),
      /Deflect Projectile/,
    );
  const old = structuredClone(valid);
  old.progress!.journal[2].selection = invalid[2];
  old.progress!.feats.find((x) => x.label === "Deflect Projectile")!.label =
    "Guarded Movement";
  assert.equal(savedPlanIssue(old)?.level, 6);
  const fixed = act(old, [{ ...op, retrain }]);
  assert.ok(fixed.warnings.some((x) => x.includes("Previous level 6")));
  assert.equal(savedPlanIssue(fixed.state), undefined);
  assert.equal(fixed.state.time - old.time, 7 * 86400);
  assert.equal(old.copper - fixed.state.copper, 45);
  assert.equal(
    old.progress!.journal[2].selection!.choices.Class,
    "Guarded Movement",
  );
});

test("A multiclass feat still checks its inner prerequisites", () => {
  const p = start("Fighter").progress!;
  for (const label of [
    "Monk Dedication",
    "Basic Kata · Monastic Archer Stance",
  ])
    p.feats.push({ label, kind: "Archetype", level: 4 });
  const entry = "Advanced Kata · Return Fire";
  assert.ok(!dedicationOptions("Fighter", p, 12).includes(entry));
  p.feats.push({
    label: "Advanced Kata · Deflect Projectile",
    kind: "Archetype",
    level: 8,
  });
  assert.ok(dedicationOptions("Fighter", p, 12).includes(entry));
});
