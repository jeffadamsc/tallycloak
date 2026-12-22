import assert from "node:assert/strict";
import { test } from "node:test";
import { paths } from "../packages/content/creation.ts";
import { optionsFor } from "../packages/content/options.ts";
import {
  spellGuide,
  spellPersistent,
} from "../packages/content/spell-guides.ts";
import { spellLimits } from "../packages/content/spell-limits.ts";
import { grantedSpells } from "../packages/content/spell-grants.ts";
import { vessels } from "../packages/domain/decisions.ts";
import { bySpellName } from "../packages/content/spells.ts";
import { spellFactor } from "../packages/domain/play.ts";

test("Every path and vessel has an individual guide at its first effective rank", () => {
  const labels = new Set([
    ...Object.values(vessels),
    "Force Fang",
    "Runic Impression",
    "Create Thrall",
    "Thrall Charge",
    "Necrotic Bomb",
    "Boost Eidolon",
    "Reinforce Eidolon",
    "Lifelink Surge",
    "Detect Metal",
    "Claim Curse",
    "Angel Form",
    "Daemon Form",
    "Demon Form",
    "Devil Form",
  ]);
  for (const [role, names] of Object.entries(paths)) {
    for (const name of names) {
      const { psi, known, cantrip, focus } = optionsFor(role, name);
      if (focus) labels.add(focus);
      if (cantrip) labels.add(cantrip);
      for (const label of [...(psi ?? []), ...Object.values(known ?? {})])
        labels.add(label);
    }
  }
  const keys = new Set(
    [...labels].map((label) => label.replaceAll("’", "'").toLowerCase()),
  );
  for (const key of keys) {
    const spell = bySpellName.get(key);
    assert.ok(spell, key);
    const guide = spellGuide(key, spell.minimum || spell.rank || 1);
    assert.ok(guide?.hint && guide.source?.includes("Spells.aspx?ID="), key);
  }
  assert.equal(grantedSpells.length, 72);
  for (const { label } of grantedSpells)
    assert.ok(keys.has(label.toLowerCase()), label);
  assert.equal(bySpellName.get("runic impression")?.rank, 4);
  assert.equal(bySpellName.get("lifelink surge")?.rank, 2);
  assert.equal(bySpellName.get("vector screen")?.minimum, 3);
  assert.equal(bySpellName.get("dancing blade")?.minimum, 5);
  assert.equal(spellGuide("Entropic Wheel", 3)?.actions, -1);
  assert.equal(spellGuide("Wish Market", 1)?.actions, 1);
  assert.equal(
    spellGuide("Poltergeist’s Fury", 6)?.source,
    "https://2e.aonprd.com/Spells.aspx?ID=2577",
  );
});

test("Conflux, vessel and grave spells scale their own damage and conditions", () => {
  assert.equal(spellGuide("Garden of Healing", 5)?.healing, "5d4");
  assert.equal(spellGuide("Earth’s Bile", 3)?.damage, "2d4+2d4");
  assert.equal(spellPersistent("Earth's Bile", 3, "Failure")?.formula, "2");
  assert.equal(spellPersistent("Earth’s Bile", 3, "Success"), undefined);
  assert.equal(spellGuide("Force Fang", 6)?.damage, "3d4+3");
  assert.equal(spellGuide("Thunderous Strike", 4)?.damage, "5");
  assert.equal(
    spellGuide("Thunderous Strike", 4)?.effects?.("Critical failure")[0].label,
    "Prone",
  );
  assert.equal(spellGuide("Bone Spear", 4)?.damage, "8d6");
  assert.equal(spellGuide("Necrotic Bomb", 5)?.damage, "5d12");
  assert.equal(spellPersistent("Blood Infusion", 4, "Success")?.formula, "4");
  assert.equal(spellPersistent("Blood Infusion", 4, "Failure")?.formula, "4d6");
  assert.equal(
    spellPersistent("Blood Infusion", 4, "Critical failure")?.formula,
    "8d6",
  );
  assert.equal(
    spellPersistent("Blood Infusion", 4, "Critical success"),
    undefined,
  );
  assert.deepEqual(
    spellGuide("Dead Weight", 3)
      ?.effects?.("Critical failure")
      .map((x) => [x.label, x.value, x.seconds]),
    [
      ["Off-guard", 1, 6],
      ["Slowed", 2, 6],
    ],
  );
});

test("Psychic repertoire spells use their actual action, area and save progressions", () => {
  const ram = spellGuide("Kinetic Ram", 1, 2)!;
  assert.deepEqual(ram.variable, [1, 2, 3]);
  assert.equal(ram.damageByDegree?.["Critical failure"], "1d6");
  assert.equal(spellGuide("Kinetic Ram", 1, 1)?.damageByDegree, undefined);
  assert.deepEqual(spellLimits("kinetic ram", 1, 3), {
    area: "5-foot emanation",
  });
  const blast = spellGuide("Telekinetic Bombardment", 8)!;
  assert.equal(blast.damage, "16d6");
  assert.equal(spellFactor(blast, "Success"), 0.5);
  assert.deepEqual(
    blast.effects?.("Critical failure").map((e) => e.label),
    ["Prone", "Stunned"],
  );
  assert.equal(spellLimits("etheric shards", 9, 2).area, "30-foot burst");
  assert.equal(spellGuide("Frozen Fog", 8)?.damage, "9d8");
  assert.equal(spellGuide("Phase Bolt", 3)?.damage, "5d4");
});

import { psiModes, isAmp } from "../packages/content/spell-grants.ts";
import { casterDuration } from "../packages/content/spell-durations.ts";
import { applySpell } from "../packages/domain/spell-effects.ts";
import { act } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/health.ts";
import { mitigation } from "../packages/domain/damage.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";

test("A paid amp selects amped formulas and limits only for that use", () => {
  for (const { label, traits } of grantedSpells) {
    if (!traits.includes("psychic")) continue;
    const key = label.toLowerCase();
    const normal = psiModes(key, true, false),
      amped = psiModes(key, true, true);
    assert.ok(
      normal?.length &&
        amped?.length &&
        !normal.some(isAmp) &&
        amped.every(isAmp),
      label,
    );
  }
  assert.deepEqual(psiModes("phase bolt", false, false), ["Standard"]);
  assert.deepEqual(psiModes("phase bolt", true, false), ["Psi"]);
  assert.equal(spellGuide("Phase Bolt", 3, 2, "Amp")?.damage, "7d4");
  assert.equal(spellGuide("Imaginary Weapon", 4, 2, "Amp")?.damage, "8d6");
  assert.equal(spellLimits("imaginary weapon", 4, 2, "Amp").targets, 2);
  assert.equal(spellGuide("Telekinetic Rend", 3, 2, "Amp")?.damage, "2d6+2d6");
  assert.equal(
    spellGuide("Shatter Mind", 3, 2, "Amp · 60-foot cone")?.damage,
    "3d10",
  );
  assert.equal(
    spellLimits("shatter mind", 3, 2, "Amp · 60-foot cone").area,
    "60-foot cone",
  );
  assert.equal(
    spellGuide("Redistribute Potential", 7, 2, "Amp · Fire")?.damage,
    "10d6",
  );
  assert.equal(
    spellGuide("Astral Rain", 3, 2, "Amp · Piercing")?.damage,
    "4d4",
  );
  assert.equal(casterDuration("astral rain", 3, "Amp · Piercing"), 60);
  assert.equal(casterDuration("distortion lens", 3, "Amp"), undefined);
  assert.equal(
    spellGuide("Ghostly Shift", 5, 2, "Amp · pass through")?.damage,
    "3d6",
  );
  assert.equal(
    spellGuide("Discomfiting Whisper", 5, 2, "Failed affected attack")?.damage,
    "3d6",
  );
});

test("Temporary defenses, clocks, HP and linked summons follow the selected variant", () => {
  const s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  const receive = (name: string, rank: number, mode?: string) =>
    act(s, applySpell(s, name, rank, mode, undefined, false, true)).state;
  const cold = receive("Thermal Stasis", 3, "Amp");
  assert.equal(mitigation(cold, "cold", "").resistance, 6);
  assert.equal(active(cold, "Thermal Stasis")?.until, s.time + 60);
  assert.equal(
    active(receive("Thermal Stasis", 3), "Thermal Stasis")?.until,
    s.time + 6,
  );
  assert.equal(
    mitigation(receive("Ghostly Shift", 5), "fire", "").resistance,
    3,
  );
  assert.equal(
    mitigation(receive("Ghostly Shift", 5), "force", "").resistance,
    0,
  );
  assert.equal(receive("Contagious Idea", 5, "Amp · Pleasant").temp, 10);
  assert.deepEqual(applySpell(s, "Contagious Idea", 5, "Terrifying"), []);
  assert.equal(
    active(receive("Wish Market", 7, "Nature"), "Wish Market")?.adjustment
      ?.amount,
    3,
  );
  assert.equal(
    active(
      receive("Traveling Workshop", 3, "Workshop · 10 minutes"),
      "Traveling Workshop",
    )?.until,
    s.time + 28800,
  );
  assert.equal(
    spellGuide("Traveling Workshop", 3, 1, "Workshop · 10 minutes")?.minutes,
    10,
  );
  const boost = receive("Boost Eidolon", 2);
  const ward = act(boost, applySpell(boost, "Reinforce Eidolon", 2)).state;
  assert.ok(!active(ward, "Boost Eidolon"));
  assert.ok(active(ward, "Reinforce Eidolon"));
});

test("Casting a qualifying Magus conflux spell spends Focus and recharges Spellstrike unless disrupted", () => {
  const ready = assemble(recommend({ name: "Conflux", role: "Magus" }), []);
  const s = act(ready, [
    { kind: "condition", label: "Spellstrike expended", value: 1, seconds: 0 },
  ]).state;
  const index = s.spells.findIndex((sp) => sp.source === "Magus · Focus");
  const cost = s.pools.find((p) => p.label === "Focus Points")!.current;
  const cast = { kind: "cast", index } as const;
  assert.ok(
    active(
      act(s, [{ ...cast, disrupted: true }]).state,
      "Spellstrike expended",
    ),
  );
  const t = act(s, [cast]).state;
  assert.ok(!active(t, "Spellstrike expended"));
  assert.equal(
    t.pools.find((p) => p.label === "Focus Points")!.current,
    cost - 1,
  );
  s.spells[index].label = "Lay on Hands";
  assert.ok(active(act(s, [cast]).state, "Spellstrike expended"));
  assert.equal(spellGuide("Spinning Staff", 2)?.strikes, 2);
  assert.equal(spellGuide("Shielding Strike", 2)?.strikes, 1);
  assert.equal(spellGuide("Force Fang", 2)?.strikes, undefined);
});
