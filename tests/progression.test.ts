import { test } from "node:test";
import assert from "node:assert/strict";
import { planText, advancement } from "../packages/domain/progression.ts";
import { decisions } from "../packages/domain/decisions.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { act } from "../packages/domain/engine.ts";
test("The plan summary distinguishes boosts, powers, school and second-class spell choices", () => {
  const step = advancement.parse({
    choices: {},
    method: "milestone",
    boosts: [],
    skills: [],
    notes: "",
    heal: false,
    reviewed: true,
  });
  assert.equal(planText(undefined), undefined);
  assert.equal(planText(step), "Automatic features");
  const summary = planText({
    ...step,
    boosts: ["Int"],
    potency: ["Arcana"],
    apex: "Dex",
    magic: [
      { rank: 1, mode: "study", labels: ["Fear"] },
      { rank: 0, second: true, labels: ["Light"] },
      { rank: 1, mode: "curriculum", labels: ["Breathe Fire"] },
    ],
    features: { "Root epithet": "The Proud" },
    dedicationSkills: ["Religion"],
  });
  assert.equal(
    summary,
    "Int boost, Study Fear · Rank 1, Second · Light · Cantrip, Curriculum Breathe Fire · Rank 1, Arcana potency, Dex apex, Root epithet · The Proud, Religion",
  );
});
test("Dual-gate kineticists choose a distinct second element and a matching impulse", () => {
  const choices = decisions(
    { role: "Kineticist", path: "Air", key: "Con" },
    1,
    undefined,
    { "Kinetic gate": "Dual gate", "Second element": "Fire" },
  );
  const element = choices.find((x) => x.label === "Second element")!;
  assert.ok(!element.options.includes("Air"));
  assert.equal(element.value, "Fire");
  assert.notEqual(choices.at(-1)?.value, choices.at(-2)?.value);
});
test("An imported monk validates partial boosts, feat levels, and repeated perfection choices", () => {
  const { state } = readBuild(
    JSON.stringify({
      name: "Zen",
      class: "Monk",
      ancestry: "Human",
      maxHP: 150,
      level: 15,
      abilities: { str: 4, dex: 4, con: 3, wis: 1, int: 1, cha: 0 },
      weapons: [{ name: "Custom practice stick" }],
    }),
  );
  const data = {
    ...state.candidate!,
    partial: ["Dex" as const],
    key: "Dex" as const,
    feats: [{ label: "Fleet", kind: "General", level: 3 }],
  };
  const confirm = {
    kind: "foundation" as const,
    data,
    perfections: ["Reflex" as const, "Fortitude" as const, "Reflex" as const],
    reviewed: true as const,
  };
  assert.throws(
    () => act(state, [{ ...confirm, data: { ...data, partial: ["Wis"] } }]),
    /Partial boosts/,
  );
  assert.throws(
    () =>
      act(state, [
        {
          ...confirm,
          data: { ...data, feats: [{ ...data.feats[0], level: 16 }] },
        },
      ]),
    /feat exceeds/,
  );
  assert.throws(
    () =>
      act(state, [
        { ...confirm, perfections: ["Reflex", "Fortitude", "Will"] },
      ]),
    /repeat/,
  );
  const { state: built, changes } = act(state, [confirm]);
  assert.deepEqual(built.progress?.perfections, confirm.perfections);
  assert.equal(changes.find((x) => x.field === "Feats")?.after, "Fleet");
  assert.equal(built.items[0].label, "Custom practice stick");
  assert.equal(built.items[0].stockId, undefined);
});
