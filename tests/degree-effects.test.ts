import { test } from "node:test";
import assert from "node:assert/strict";
import {
  spellGuide,
  spellPersistent,
} from "../packages/content/spell-guides.ts";
import {
  persistentRange,
  resolveTick,
  persistentText,
} from "../packages/domain/persistent.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { damageProfile } from "../packages/domain/spell-defense.ts";
import { spellFactor } from "../packages/domain/play.ts";
import { unavailable } from "../packages/domain/turn.ts";
import { degrees } from "../packages/domain/dice.ts";
test("Persistent save spells scale the rolled total before defenses and release linked weaknesses", () => {
  for (const [name, label] of [
    ["Blood Vendetta", "bleed"],
    ["Blistering Invective", "fire"],
    ["Fungal Infestation", "poison"],
  ]) {
    const [crit, fail, success, avoid] = degrees.map((g) =>
      spellPersistent(name, 4, g),
    );
    assert.equal(avoid, undefined);
    assert.equal(crit?.multiplier, 2);
    assert.equal(fail?.formula, "4d6");
    assert.deepEqual(success, { label, formula: "4d6", multiplier: 0.5 });
    assert.deepEqual(persistentRange(success!), { min: 2, max: 12 });
    assert.equal(persistentText(success!), "4d6 × ½");
    const state = act(sample, [
      { kind: "persistent", origin: name, ...success! },
    ]).state;
    assert.equal(
      resolveTick(state, [{ label, faces: [2, 2, 2, 3], face: 4, dc: 15 }])
        .amount,
      4,
    );
    const full = act(sample, [
      { kind: "persistent", origin: name, ...fail! },
    ]).state;
    if (name === "Blood Vendetta")
      assert.match(damageProfile(full).weaknesses!, /piercing 1/);
    if (name === "Fungal Infestation")
      assert.match(damageProfile(full).weaknesses!, /fire 2/);
    const clear = act(full, [{ kind: "endPersistent", label }]).state;
    assert.equal(
      damageProfile(clear).weaknesses,
      damageProfile(sample).weaknesses,
    );
  }
});
test("Named spells generate separate damage types and save-specific effects", () => {
  assert.equal(spellGuide("Hellfire Plume", 7)!.damage, "6d6+6d6");
  assert.equal(
    spellGuide("Holy Cascade", 5, 2, "Unholy target")!.type,
    "bludgeoning+spirit",
  );
  assert.equal(spellGuide("Ice Storm", 6)!.damage, "3d8+3d8");
  assert.equal(spellGuide("Live Wire", 5)!.damage, "3d4+3d4");
  assert.equal(spellFactor(spellGuide("Live Wire", 3)!, "Failure"), 1);
  assert.equal(
    spellGuide("Vampiric Maiden", 5)!.effects!("Critical failure")[0].label,
    "Immobilized",
  );
  assert.equal(spellGuide("Horrific Visage", 4)!.effects!("Success").length, 0);
  assert.deepEqual(
    spellGuide("Horrific Visage", 5)!.effects!("Critical failure").map(
      (e) => e.label,
    ),
    ["Frightened", "Fleeing"],
  );
  assert.equal(
    spellGuide("Jealous Hex", 1, 2, "Dexterity")!.effects!(
      "Critical failure",
    )[0].label,
    "Clumsy",
  );
  const dust = spellGuide("Faerie Dust", 1)!.effects!("Critical failure");
  const state = act(
    sample,
    dust.map((e) => ({ kind: "condition", ...e })),
  ).state;
  assert.equal(stats(state, "Will").total, stats(sample, "Will").total! - 2);
  assert.match(unavailable(state, -1), /reaction/i);
  const later = act(state, [{ kind: "advance", seconds: 6 }]).state;
  assert.equal(stats(later, "Will").total, stats(sample, "Will").total! - 1);
  assert.equal(unavailable(later, -1), "");
});
import { spellList } from "../packages/content/spells.ts";
import { spellVariants } from "../packages/content/spell-guides.ts";
import {
  degreeEffects,
  spellResult,
} from "../packages/content/degree-effects.ts";
import { operation } from "../packages/domain/model.ts";
import { targetVisibility } from "../packages/domain/senses.ts";
test("Every declared outcome variant builds a valid condition and keeps its own degree result", () => {
  const resolved = new Set<string>();
  for (const { label, rank: base } of spellList) {
    const key = label.toLowerCase();
    for (let rank = Math.max(base, 1); rank <= 10; rank++) {
      for (const mode of spellVariants.get(key) ?? [undefined]) {
        const get = degreeEffects(key, rank, mode);
        for (const grade of degrees) {
          const result = spellResult(label, grade, mode);
          if (result) {
            resolved.add(label);
            assert.doesNotMatch(result, /NaN|undefined/);
          }
          for (const e of get?.(grade) ?? [])
            operation.parse({ kind: "condition", ...e });
          const p = spellPersistent(label, rank, grade, mode);
          if (p) assert.ok(persistentRange(p).max >= 1, label);
        }
      }
    }
  }
  assert.ok(resolved.size >= 18);
  assert.equal(spellResult("Gravity Well", undefined), undefined);
  assert.match(spellResult("Gravity Well", "Critical failure")!, /30 feet/);
  assert.match(spellResult("Gravity Well", "Success")!, /5 feet/);
  assert.equal(
    spellPersistent("Personal Blizzard", 5, "Failure")?.formula,
    "1d6+2",
  );
  assert.equal(
    spellPersistent("Whispers of the Void", 6, "Success")?.formula,
    "3d8",
  );
});
test("Blizzard concealment and Shroud of Night change sight only while active", () => {
  const personal = {
    ...sample,
    effects: [
      {
        label: "Concealed",
        origin: "Personal Blizzard",
        value: 1,
        until: null,
      },
    ],
  };
  assert.equal(targetVisibility(personal), "Concealed");
  personal.effects[0].origin = "Other source";
  assert.equal(targetVisibility(personal), "Observed");
  const shroud = act(sample, [
    { kind: "condition", label: "Shroud of Night", seconds: 6, value: 1 },
  ]).state;
  assert.equal(targetVisibility(shroud), "Concealed");
  assert.equal(
    targetVisibility({
      ...shroud,
      profile: { ...shroud.profile, senses: "Greater darkvision" },
    }),
    "Observed",
  );
  assert.equal(
    targetVisibility(act(shroud, [{ kind: "advance", seconds: 6 }]).state),
    "Observed",
  );
});
