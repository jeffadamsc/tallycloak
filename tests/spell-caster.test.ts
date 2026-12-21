import { test } from "node:test";
import assert from "node:assert/strict";
import { classes, extraFeats } from "../packages/content/creation.ts";
import { featReminder } from "../packages/domain/feat-rules.ts";
import { featFact } from "../packages/content/feat-facts.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import { mitigation } from "../packages/domain/damage.ts";
import { spellChoices } from "../packages/domain/spells.ts";
import { applySpell, casterGuide } from "../packages/domain/spell-effects.ts";

function caster(role: string, feats: string[]) {
  const s = assemble(recommend({ role, name: "Test" }), []);
  for (const label of feats)
    s.progress!.feats.push({ label, level: 1, kind: "Class" });
  return s;
}
test("Every passive feat in the twelve local caster classes has an individual rule reminder", () => {
  for (const role of [
    "Wizard",
    "Cleric",
    "Druid",
    "Witch",
    "Bard",
    "Sorcerer",
    "Oracle",
    "Necromancer",
    "Magus",
    "Summoner",
    "Psychic",
    "Animist",
  ]) {
    for (const label of [
      ...classes[role].starter,
      ...extraFeats[role].map((x) => x[0]),
    ])
      if (
        featFact(label)?.cost === null ||
        label === "Autonomic Psychic Action"
      )
        assert.ok((featReminder(label)?.length ?? 0) > 15, label);
  }
});
test("Fey Caller and Rites of Transfiguration expand only the right class list and never waive rank", () => {
  const druid = caster("Druid", []);
  assert.ok(
    !spellChoices(druid, 1).options.some((x) => x.label === "Illusory Object"),
  );
  const fey = caster("Druid", ["Fey Caller"]);
  assert.ok(
    spellChoices(fey, 1).options.some((x) => x.label === "Illusory Object"),
  );
  assert.ok(
    !spellChoices(fey, 1).options.some((x) => x.label === "Illusory Scene"),
  );
  assert.ok(
    spellChoices(fey, 5).options.some((x) => x.label === "Illusory Scene"),
  );
  const witch = caster("Witch", ["Rites of Transfiguration"]);
  assert.ok(
    !spellChoices(witch, 5).options.some(
      (x) => x.label === "Cursed Metamorphosis",
    ),
  );
  assert.ok(
    spellChoices(witch, 6).options.some(
      (x) => x.label === "Cursed Metamorphosis",
    ),
  );
});
test("Panic the Dead and conditional cleric benefits use the caster, target and action count", () => {
  const cleric = caster("Cleric", [
    "Panic the Dead",
    "Irresistible Magic",
    "Communal Healing",
    "Sap Life",
    "Selective Energy",
    "Directed Channel",
  ]);
  const undead = casterGuide(cleric, "Heal", 3, 2, "Undead target")!;
  assert.match(undead.hint, /status bonus against magic by 1/);
  assert.deepEqual(
    undead.effects!("Failure").map((x) => x.label),
    ["Frightened"],
  );
  assert.deepEqual(
    casterGuide(cleric, "Heal", 3, 2, "Undead target")
      ?.effects?.("Critical failure")
      .map((x) => x.label),
    ["Frightened", "Fleeing"],
  );
  assert.deepEqual(
    casterGuide(cleric, "Heal", 3, 2, "Undead target")?.effects?.("Success"),
    [],
  );
  assert.match(casterGuide(cleric, "Heal", 3, 2)?.hint ?? "", /another.*3 HP/);
  assert.doesNotMatch(
    casterGuide(cleric, "Heal", 3, 3)?.hint ?? "",
    /another.*3 HP/,
  );
  assert.match(casterGuide(cleric, "Harm", 3, 3)?.hint ?? "", /60-foot cone/);
  assert.match(casterGuide(cleric, "Harm", 3, 3)?.hint ?? "", /exclude.*five/);
});
test("Passive resistance, Refocus and Divine Inspiration use the actual recipient’s feats", () => {
  for (const [role, label, type] of [
    ["Necromancer", "Sanguine Mastery", "bleed"],
    ["Druid", "Poison Resistance", "poison"],
  ]) {
    const s = caster(role, [label]);
    s.build.level = 9;
    assert.equal(mitigation(s, type, "").resistance, 4);
  }
  for (const [role, label] of [
    ["Witch", "Hex Focus"],
    ["Oracle", "Revelation’s Focus"],
  ]) {
    const s = caster(role, [label]);
    s.pools = s.pools.filter((p) => p.label !== "Focus Points");
    s.pools.push({
      label: "Focus Points",
      current: 0,
      max: 3,
      recovery: "Refocus",
    });
    assert.equal(
      act(s, [{ kind: "refocus", label: "Focus Points" }]).state.pools.at(-1)!
        .current,
      3,
    );
    assert.equal(
      act(s, applySpell(s, "Divine Inspiration", 8)).state.pools.at(-1)!
        .current,
      3,
    );
  }
});
