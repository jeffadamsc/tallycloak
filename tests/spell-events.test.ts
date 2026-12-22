import { test } from "node:test";
import assert from "node:assert/strict";
import { spellEvents } from "../packages/content/spell-events.ts";
import {
  spellGuide,
  spellModes,
  spellPersistent,
} from "../packages/content/spell-guides.ts";
import { applySpell, spellBuff } from "../packages/domain/spell-effects.ts";
import { bySpellName } from "../packages/content/spells.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { rollRange } from "../packages/domain/dice.ts";
import { damageProfile } from "../packages/domain/spell-defense.ts";
import { active } from "../packages/domain/health.ts";
import { stats } from "../packages/domain/engine.ts";
test("Later events never grant the attacker’s buff or charge a second cast", () => {
  const s = rangerSample();
  for (const [key, events] of spellEvents) {
    const spell = bySpellName.get(key)!;
    for (let r = spell.minimum || spell.rank || 1; r <= 10; r++) {
      const cast = spellGuide(key, r)!;
      assert.ok(!cast.event);
      for (const mode of events(r)) {
        const g = spellGuide(key, r, 2, mode)!;
        assert.equal(g.event, true, key + " " + mode);
        assert.ok(spellModes(key, r, true)?.includes(mode));
        assert.ok(!spellModes(key, r, false)?.includes(mode));
        assert.equal(g.actions, 0);
        assert.equal(g.minutes, undefined);
        assert.equal(g.source, cast.source);
        assert.equal(spellBuff(s, key, r, mode), undefined);
        if (g.damage || g.healing)
          assert.ok(rollRange(g.damage ?? g.healing!).max > 0);
      }
    }
  }
});
test("Vital Beacon depletes die size across uses and Cornucopia caps pieces by rank", () => {
  assert.deepEqual(
    ["First", "Second", "Third", "Fourth"].map(
      (step) => spellGuide("Vital Beacon", 6, 2, step + " healing")?.healing,
    ),
    ["6d10", "6d8", "6d6", "6d4"],
  );
  assert.equal(spellGuide("Cornucopia", 3, 2, "Eat 3")?.healing, "3d6+12");
  assert.equal(spellGuide("Cornucopia", 2, 2, "Eat 3")?.healing, undefined);
  assert.equal(
    spellGuide("Life-Giving Form", 8, 2, "Healing touch")?.healing,
    "8d8",
  );
  assert.equal(
    spellGuide("Life-Giving Form", 7, 2, "Harmful contact")?.damage,
    "3d4+1",
  );
  const s = rangerSample(),
    t = act(s, applySpell(s, "Life-Giving Form", 8)).state;
  assert.match(damageProfile(t).resistances ?? "", /precision 7/);
  assert.match(damageProfile(t).weaknesses ?? "", /void 7/);
  const h = act(s, applySpell(s, "Life-Giving Form", 8, "Healing touch")).state;
  assert.equal(active(h, "Life-Giving Form immunity")?.until, s.time + 60);
  assert.ok(!active(h, "Life-Giving Form"));
});
test("Retaliation, extra Strike damage, wall sections and independent area saves scale at the listed intervals", () => {
  for (const [label, rank, mode, damage] of [
    ["Shields of the Spirit", 5, "Attack against an ally", "3d4"],
    ["Weapon Surge", 9, "Strike damage", "3d6"],
    ["Infuse Vitality", 7, "Strike damage", "3d4"],
    ["Vibrant Thorns", 4, "After a vitality spell", "4d6"],
    ["Fire Shield", 6, "Melee Shield Block", "3d6"],
    ["Wall of Ice", 9, "Cross ice rubble", "4d6"],
    ["Unusual Anatomy", 9, "Acid contact", "4d6"],
    ["Tree of Seasons", 8, "Autumn pod", "8d6"],
    ["Storm Lord", 9, "Lightning bolt", "10d6"],
    ["Spiritual Guardian", 7, "Spirit attack", "4d8"],
  ] as const)
    assert.equal(spellGuide(label, rank, 2, mode)?.damage, damage, label);
  const g = spellGuide("Corrosive Muck", 7, 2, "Pool exposure")!;
  assert.equal(g.defense, "Reflex");
  assert.ok(g.basic);
  assert.equal(g.damage, "8d6");
  assert.deepEqual(
    spellPersistent("Corrosive Muck", 7, "Critical failure", "Pool exposure"),
    { label: "acid", formula: "1d6" },
  );
  assert.equal(
    spellPersistent("Corrosive Muck", 7, "Failure", "Pool exposure"),
    undefined,
  );
  assert.equal(
    spellPersistent("Incendiary Aura", 5, undefined, "Ignite")?.formula,
    "4d4",
  );
});
test("Bramble applies only the failed save penalties, with separate critical bleed", () => {
  const g = spellGuide("Ranger's Bramble", 5, 2, "Start turn")!;
  assert.equal(g.effects?.("Success").length, 0);
  assert.equal(g.effects?.("Failure").length, 1);
  const s = rangerSample();
  const t = act(
    s,
    g.effects!("Critical failure").map((e) => ({
      kind: "condition" as const,
      ...e,
    })),
  ).state;
  assert.equal(stats(t, "Speed").total, stats(s, "Speed").total! - 10);
  assert.equal(active(t, "Immobilized")?.until, s.time + 6);
  assert.equal(
    spellPersistent("Ranger's Bramble", 5, "Critical failure", "Start turn")
      ?.formula,
    "4d4",
  );
});

test("Crossing Grease uses Balance after the initial cast, with no roll for Step or Crawl", () => {
  const entering = spellGuide("Grease", 2, 2, "Enter surface")!;
  assert.equal(entering.defense, "Reflex");
  assert.deepEqual(entering.effects?.("Failure"), []);
  assert.equal(entering.effects?.("Critical failure")[0].label, "Prone");
  assert.equal(spellGuide("Grease", 2, 2, "Step or Crawl")?.defense, "None");
  assert.equal(
    spellGuide("Grease", 2, 2, "Surface")?.effects?.("Failure")[0].label,
    "Prone",
  );
});
test("Nature's Bounty creates food first and heals only when eaten", () => {
  assert.equal(spellGuide("Nature's Bounty", 5)?.healing, undefined);
  assert.equal(spellBuff(rangerSample(), "Nature's Bounty", 5)?.seconds, 60);
  assert.equal(
    spellGuide("Nature's Bounty", 5, 2, "Eat produce")?.healing,
    "3d10+18",
  );
});

test("A trigger that calls for a save can still affect a successful target, while a missed spell attack leaves it alone", () => {
  const animals = spellGuide("Nature's Enmity", 9, 2, "Animal attack")!;
  assert.deepEqual(animals.effects?.("Critical success"), []);
  for (const grade of ["Success", "Failure", "Critical failure"] as const) {
    assert.deepEqual(animals.effects?.(grade), [
      { label: "Off-guard", value: 1, seconds: 6 },
    ]);
  }
  const thorns = spellGuide("Impaling Briars", 8, 2, "Thorn attack")!;
  assert.equal(thorns.defense, "AC");
  assert.deepEqual(thorns.effects?.("Failure"), []);
  assert.equal(thorns.effects?.("Success")[0].adjustment?.amount, -10);
  assert.deepEqual(thorns.effects?.("Critical success"), [
    { label: "Immobilized", value: 1, seconds: 6 },
  ]);
  const lightning = spellGuide("Storm Lord", 9, 2, "Lightning bolt")!;
  assert.deepEqual(lightning.effects?.("Success"), []);
  assert.deepEqual(lightning.effects?.("Failure"), [
    { label: "Deafened", value: 1, seconds: 6 },
  ]);
});
