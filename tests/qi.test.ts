import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { decisions, selectionOf } from "../packages/domain/decisions.ts";
import {
  assemble,
  eligible,
  firstChoices,
  nextLevel,
  propose,
  recommend,
  secondClass,
} from "../packages/domain/planner.ts";
import { qiSpells } from "../packages/domain/qi.ts";
import type { State } from "../packages/domain/model.ts";

const origin = recommend({ name: "Jun", role: "Monk" });
function monk(spell = "Inner Upheaval") {
  return assemble(
    {
      ...origin,
      choices: { ...origin.choices, Class: "Qi Spells" },
      features: { "Qi spell": spell, "Qi tradition": "Occult" },
    },
    [],
  );
}
const focus = (s: State) => s.pools.find((x) => x.label === "Focus Points")!;
function train(s: State, name?: string, spell?: string) {
  const step = propose(s);
  if (name) step.choices.Class = name;
  const p = s.progress!;
  step.features = selectionOf(
    decisions(
      { ...p.origin!, choices: step.choices },
      s.build.level + 1,
      p,
      spell ? { "Qi spell": spell } : {},
    ),
  );
  return nextLevel(s, step);
}
test("Qi spells set one tradition, use Wisdom and gain their own spell and focus pool", () => {
  const s = monk();
  assert.deepEqual(s.spells, [
    {
      label: "Inner Upheaval",
      source: "Monk · Occult Focus",
      rank: 1,
      grant: "Class",
      cost: "Focus Points",
    },
  ]);
  assert.equal(castingInfo(s, s.spells[0])?.attr, "Wis");
  assert.equal(
    castingInfo(s, s.spells[0])?.dc,
    13 + s.progress!.attributes.Wis,
  );
  assert.deepEqual(focus(s), {
    label: "Focus Points",
    max: 1,
    current: 1,
    recovery: "Refocus",
  });
  const cast = act(s, [{ kind: "cast", index: 0 }]).state;
  assert.equal(focus(cast).current, 0);
  assert.throws(() => act(cast, [{ kind: "cast", index: 0 }]));
  const next = train(cast, "Qi Spells");
  assert.deepEqual(qiSpells(next.progress).labels, [
    "Inner Upheaval",
    "Qi Rush",
  ]);
  assert.equal(focus(next).max, 2);
  assert.equal(focus(next).current, 1);
  assert.equal(
    focus(act(next, [{ kind: "refocus", label: "Focus Points" }]).state)
      .current,
    2,
  );
  const twice = next.progress!.feats.map((f) => f.label);
  assert.ok(
    !eligible("Class", "Monk", "Human", 4, {}, twice).includes("Qi Spells"),
  );
  assert.throws(() => train(train(next), "Qi Spells"), /Already selected/);
});

test("Guided qi choices enforce prerequisites, rank, distinct spells and a single tradition", () => {
  const d = { ...origin, choices: { ...origin.choices, Class: "Qi Spells" } };
  assert.throws(() => assemble(d, []), /qi spell/);
  assert.throws(() => monk("Qi Blast"), /Qi spell/);
  assert.throws(
    () =>
      assemble(
        { ...d, features: { "Qi spell": "Qi Rush", "Qi tradition": "Arcane" } },
        [],
      ),
    /Qi tradition/,
  );
  const natural = firstChoices({
    ...d,
    choices: {
      ...d.choices,
      Ancestry: "Natural Ambition",
      "Bonus class": "Qi Spells",
    },
  });
  const both = assemble(natural, []);
  assert.equal(focus(both).max, 2);
  assert.ok(both.spells.every((x) => x.source === "Monk · Divine Focus"));
  const s = monk("Qi Rush");
  const repeat = propose(s);
  repeat.choices.Class = "Qi Spells";
  repeat.features = { "Qi spell": "Qi Rush" };
  assert.throws(() => nextLevel(s, repeat), /Qi spell/);
  repeat.features = { "Qi spell": "Inner Upheaval", "Qi tradition": "Divine" };
  assert.throws(() => nextLevel(s, repeat), /features/);
  assert.throws(() => train(s, "Elemental Fist"), /Inner Upheaval/);
  assert.ok(train(monk(), "Elemental Fist"));
  assert.throws(
    () => train(train(train(assemble(origin, []))), "Harmonize Self"),
    /Qi Spells/,
  );
  const missing = train(train(train(train(assemble(origin, [])))));
  assert.throws(
    () => train(missing, "Advanced Qi Spells"),
    /requires Qi Spells/,
  );
});

test("Monks choose only within the printed tiers and gain the fixed qi spells at heightened ranks", () => {
  let s = monk("Qi Rush");
  const picks = new Map<number, string[]>([
    [2, ["Qi Spells", "Inner Upheaval"]],
    [4, ["Harmonize Self"]],
    [6, ["Advanced Qi Spells", "Shrink the Span"]],
    [8, ["Advanced Qi Spells", "Qi Blast"]],
    [10, ["Clinging Shadows Initiate"]],
    [12, ["Meditative Focus"]],
    [14, ["Shadow's Web"]],
    [16, ["Master Qi Spells", "Touch of Death"]],
    [18, ["Grandmaster Qi Spells", "Qi Form"]],
    [20, ["Grandmaster Qi Spells", "Embrace Nothingness"]],
  ]);
  for (let level = 2; level <= 20; level++) {
    const [feat, spell] = picks.get(level) ?? [];
    s = train(s, feat, spell);
    const casting = castingInfo(s, s.spells[0])!;
    assert.equal(
      casting.dc,
      10 +
        level +
        s.progress!.attributes.Wis +
        (level < 9 ? 2 : level < 17 ? 4 : 6),
    );
    assert.ok(
      s.spells.every(
        (x) =>
          x.source === "Monk · Occult Focus" && x.rank === Math.ceil(level / 2),
      ),
    );
    assert.equal(focus(s).max, level < 4 ? 2 : 3);
  }
  assert.deepEqual(qiSpells(s.progress).labels, [
    "Qi Rush",
    "Inner Upheaval",
    "Harmonize Self",
    "Shrink the Span",
    "Qi Blast",
    "Clinging Shadows Stance",
    "Shadow's Web",
    "Touch of Death",
    "Qi Form",
    "Embrace Nothingness",
  ]);
  focus(s).current = 0;
  assert.equal(
    focus(act(s, [{ kind: "refocus", label: "Focus Points" }]).state).current,
    3,
  );
});

test("Retraining a qi feat replaces its dependent choices once and reconciles the shared pool", () => {
  const first = monk();
  const retrain = {
    kind: "rebuild" as const,
    origin,
    levels: [],
    reviewed: true as const,
    retrain: { days: 7, cost: 0 },
  };
  const ordinary = act(first, [retrain]).state;
  assert.equal(focus(ordinary), undefined);
  assert.equal(ordinary.spells.length, 0);
  const divine = act(ordinary, [
    {
      ...retrain,
      origin: firstChoices({
        ...origin,
        choices: { ...origin.choices, Class: "Qi Spells" },
      }),
    },
  ]).state;
  assert.equal(divine.spells[0].source, "Monk · Divine Focus");
  const dual = recommend({
    name: "Jun",
    role: "Wizard",
    dual: secondClass("Monk"),
  });
  const pair = assemble(
    firstChoices({
      ...dual,
      choices: { ...dual.choices, "Second class": "Qi Spells" },
    }),
    [],
  );
  assert.equal(focus(pair).max, 2);
  focus(pair).current = 1;
  const revised = act(pair, [{ ...retrain, origin: dual }]).state;
  assert.equal(focus(revised).max, 1);
  assert.equal(focus(revised).current, 0);
  assert.ok(revised.spells.every((x) => !x.source.startsWith("Monk")));
});

test("Monk Dedication can grant a qi focus spell to a non-Monk", () => {
  let s = assemble(recommend({ name: "Jun", role: "Fighter" }), []);
  s = train(s, "Monk Dedication");
  s = train(s);
  s = train(s, "Basic Kata · Qi Spells", "Qi Rush");
  assert.equal(focus(s).max, 1);
  assert.equal(s.spells[0].source, "Monk · Divine Focus");
  assert.equal(castingInfo(s, s.spells[0])?.attr, "Wis");
});
