import { test } from "node:test";
import assert from "node:assert/strict";
import { spellGuide } from "../packages/content/spell-guides.ts";
import { bySpellName, spellList } from "../packages/content/spells.ts";

test("Player Core and Player Core 2 spells have unique records and linked mechanics", () => {
  assert.equal(bySpellName.size, spellList.length);
  assert.ok(spellList.length >= 630);
  assert.deepEqual(bySpellName.get("air bubble")?.traditions, [
    "Arcane",
    "Divine",
    "Primal",
  ]);
  assert.equal(spellGuide("Air Bubble", 1)?.actions, -1);
  assert.equal(spellGuide("Cackle", 1)?.actions, 0);
  assert.deepEqual(spellGuide("Aberrant Whispers", 3)?.variable, [1, 2, 3]);
  assert.equal(spellGuide("Aberrant Whispers", 3)?.defense, "Will");
  assert.deepEqual(bySpellName.get("agile feet")?.traditions, []);
});
test("Concordant Choir scales sonic damage and area with actions and rank", () => {
  for (const actions of [1, 2, 3]) {
    const g = spellGuide("Concordant Choir", 4, actions);
    assert.equal(g?.defense, "Fortitude");
    assert.equal(g?.basic, true);
    assert.equal(g?.damage, actions === 1 ? "4d4" : "8d4");
    assert.equal(g?.type, "sonic");
    assert.equal(g?.traits?.includes("manipulate"), actions > 1);
    assert.match(
      g!.hint,
      actions === 1
        ? /one enemy/i
        : actions === 2
          ? /10-foot burst/i
          : /30-foot emanation/i,
    );
  }
});
import { act } from "../packages/domain/engine.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { spellFactor } from "../packages/domain/play.ts";
import { spellPersistent } from "../packages/content/spell-guides.ts";

test("Focus spells spend a point, auto-heighten, and cannot use ordinary slots or spellbooks", () => {
  const s = structuredClone(sample);
  s.pools = [
    { label: "Focus Points", max: 1, current: 1, recovery: "Refocus" },
  ];
  const spell = {
    label: "Fire Ray",
    rank: 1,
    source: "Domain",
    cost: "Focus Points",
  };
  assert.throws(
    () => act(s, [{ kind: "spell", spell: { ...spell, cost: null } }]),
    /Focus Point/,
  );
  assert.throws(
    () =>
      act(s, [
        {
          kind: "inscribe",
          entry: { label: "Fire Ray", rank: 1, source: "Wizard" },
        },
      ]),
    /focus spell/i,
  );
  const prepared = act(s, [{ kind: "spell", spell }]).state;
  assert.equal(prepared.spells.at(-1)?.rank, Math.ceil(s.build.level / 2));
  assert.equal(
    act(prepared, [{ kind: "cast", index: prepared.spells.length - 1 }]).state
      .pools[0].current,
    0,
  );
  assert.throws(
    () =>
      act(s, [
        {
          kind: "spell",
          spell: { ...spell, label: "Allegro", cost: null, rank: 0 },
        },
      ]),
    /rank/i,
  );
});
test("Target and degree select the correct roll and follow-up", () => {
  assert.equal(spellGuide("Lay on Hands", 3)?.healing, "18");
  const harm = spellGuide("Lay on Hands", 3, 1, "Undead target")!;
  assert.equal(harm.damage, "3d6");
  assert.equal(harm.effects?.("Failure")[0].adjustment?.amount, -2);
  assert.equal(spellFactor(harm, "Success"), 0.5);
  const pulse = spellGuide("Noise Blast", 4)!;
  assert.equal(pulse.damage, "4d10");
  assert.deepEqual(
    pulse.effects?.("Critical failure").map((e) => e.label),
    ["Deafened", "Stunned"],
  );
  assert.equal(spellFactor(pulse, "Critical failure"), 2);
  assert.deepEqual(spellPersistent("Puff of Poison", 5, "Critical failure"), {
    label: "poison",
    formula: "3d4",
    multiplier: 2,
  });
  assert.equal(spellGuide("Qi Blast", 4, 3)?.damage, "6d6");
});

import { spellSelfEffect } from "../packages/content/spell-guides.ts";
test("Protective spells and composition cantrips retain their heightened clocks and affected statistics", () => {
  assert.equal(spellSelfEffect("Tailwind", 1)?.seconds, 3600);
  assert.equal(spellSelfEffect("Tailwind", 2)?.seconds, 28800);
  assert.equal(spellSelfEffect("Blur", 2)?.label, "Concealed");
  assert.equal(spellSelfEffect("Darkvision", 2)?.seconds, 3600);
  assert.equal(spellSelfEffect("Darkvision", 5)?.seconds, 86400);
  for (const [label, targets] of [
    ["Courageous Anthem", ["Attacks", "damage"]],
    ["Rallying Anthem", ["AC", "Saves"]],
  ] as const) {
    const benefit = spellSelfEffect(label, 2);
    assert.equal(benefit?.seconds, 6);
    assert.deepEqual(benefit?.adjustment, {
      targets,
      type: "status",
      amount: 1,
    });
  }
});
test("Persistent effects use the triggering degree and do not spill over to other recipients", () => {
  assert.equal(spellPersistent("Live Wire", 5, "Success"), undefined);
  assert.deepEqual(spellPersistent("Live Wire", 5, "Critical success"), {
    formula: "3d4",
    label: "electricity",
  });
  assert.deepEqual(spellPersistent("Savor the Sting", 3, "Failure"), {
    formula: "3d4",
    label: "mental",
  });
  assert.equal(spellPersistent("Savor the Sting", 3, "Success"), undefined);
  assert.deepEqual(
    spellPersistent("Soothing Mist", 3, "Failure", "Undead target"),
    { formula: "3", label: "vitality" },
  );
  assert.equal(spellPersistent("Soothing Mist", 3, "Failure"), undefined);
  assert.equal(
    spellGuide("Vomit Swarm", 2)?.effects?.("Failure")[0].label,
    "Sickened",
  );
});

test("An at-will focus cantrip is available without a Focus Point pool and refuses a cost", () => {
  const s = structuredClone(sample);
  const spell = { label: "Evil Eye", rank: 0, source: "Hex", cost: null };
  s.spells = [];
  s.pools = [];
  const prepared = act(s, [{ kind: "spell", spell }]).state;
  const cast = act(prepared, [
    { kind: "cast", index: prepared.spells.length - 1 },
  ]).state;
  assert.deepEqual(cast.pools, []);
  assert.throws(
    () =>
      act(s, [{ kind: "spell", spell: { ...spell, cost: "Focus Points" } }]),
    /cantrips are at will/i,
  );
});
