import { grantedByName } from "../packages/content/spell-grants.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  actionList,
  actionType,
  checks,
  checkInfo,
  medicineDice,
  outcomeEffect,
  selfEffect,
  incomingCheck,
  spellFactor,
  resolveSave,
  shieldHardness,
} from "../packages/domain/play.ts";
import { act } from "../packages/domain/engine.ts";
import { actionCost } from "../packages/domain/turn.ts";
import { rollDice, degreeFromTotal, degrees } from "../packages/domain/dice.ts";
import { spellGuide, featureActions } from "../packages/content/guidance.ts";
import { coreByName } from "../packages/content/core-spells.ts";
import { spellList } from "../packages/content/spells.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

// Independent lists from Player Core. Adding a prompt alone must not count as verifying its timing.
const core = new Map([
  [
    "Single actions",
    "Crawl/Drop Prone/Escape/Interact/Leap/Seek/Sense Motive/Stand/Step/Stride/Strike/Take Cover/Avert Gaze/Burrow/Dismiss/Fly/Mount/Point Out/Raise a Shield/Sustain/Balance/Tumble Through/Maneuver in Flight/Climb/Force Open/Grapple/Reposition/Shove/Swim/Trip/Disarm/Create a Diversion/Feint/Request/Demoralize/Treat Poison/Command an Animal/Perform/Conceal an Object/Hide/Sneak/Palm an Object/Steal/Recall Knowledge",
  ],
  ["Free actions", "Delay/Release"],
  [
    "Activities",
    "Ready/High Jump/Long Jump/Administer First Aid/Disable a Device/Pick a Lock",
  ],
  ["Reactions", "Aid/Arrest a Fall/Grab an Edge"],
  ["Variable", "Activate an Item/Cast a Spell/Lie"],
  [
    "Exploration",
    "Affix a Talisman/Avoid Notice/Borrow an Arcane Spell/Coerce/Cover Tracks/Decipher Writing/Defend/Detect Magic/Follow the Expert/Gather Information/Hustle/Identify Alchemy/Identify Magic/Impersonate/Investigate/Learn a Spell/Make an Impression/Repair/Repeat a Spell/Scout/Search/Sense Direction/Squeeze/Sustain an Effect/Track/Treat Wounds",
  ],
  [
    "Downtime",
    "Craft/Create Forgery/Earn Income/Long-Term Rest/Retraining/Subsist/Treat Disease",
  ],
  ["Automatic", "Recovery check/Recover from persistent damage"],
]);
test("Core actions have the expected timing, a usable roll and a description", () => {
  const rows = actionList(sample);
  const byName = new Map(rows.map((x) => [x.name, x]));
  const expected = new Set<string>();
  for (const [type, names] of core)
    for (const name of names.split("/")) {
      assert.ok(!expected.has(name), name);
      expected.add(name);
      const a = byName.get(name);
      assert.ok(a, name);
      assert.equal(actionType(a), type, name);
      assert.ok(a.hint?.length > 12, name);
      if (a.check) assert.ok(checks(sample).includes(a.check), name);
      if (type === "Activities") assert.equal(a.cost, 2, name);
      if (a.timing) assert.notEqual(actionCost(a.cost, a.timing), "Free", name);
    }
  assert.deepEqual(
    rows
      .filter((a) => !expected.has(a.name) && !featureActions.has(a.name))
      .map((x) => x.name)
      .sort(),
    ["Aid preparation", "Retch"],
  );
  for (const name of [
    "Force Open",
    "Escape",
    "Grapple",
    "Reposition",
    "Shove",
    "Trip",
    "Disarm",
    "Strike",
  ])
    assert.ok(byName.get(name)?.attack, name);
  for (const name of [
    "Hide",
    "Seek",
    "Recall Knowledge",
    "Sense Motive",
    "Identify Magic",
    "Decipher Writing",
    "Lie",
    "Gather Information",
  ])
    assert.ok(byName.get(name)?.secret, name);
  for (const name of [
    "Maneuver in Flight",
    "Borrow an Arcane Spell",
    "Disarm",
    "Feint",
    "Treat Wounds",
    "Pick a Lock",
  ])
    assert.ok(byName.get(name)?.trained, name);
  assert.equal(byName.get("Maneuver in Flight")?.cost, 1);
  assert.equal(byName.get("High Jump")?.dc, 30);
  assert.equal(byName.get("Long Jump")?.dc, 15);
  assert.equal(byName.get("Treat Wounds")?.minutes, 10);
});
test("Guided spell costs and formulas scale across all supported ranks", () => {
  const guided = [...spellList, { label: "Gravity Weapon", rank: 1 }];
  const single = [
    "Shield",
    "Gravity Weapon",
    "Guidance",
    "Message",
    "Sure Strike",
    "Jump",
    "Hypercognition",
  ];
  const triple = [
    "Summon Construct",
    "Summon Animal",
    "Summon Plant or Fungus",
    "Darkness",
    "Mist",
    "Safe Passage",
    "Wall of Thorns",
    "Wall of Fire",
    "Wall of Stone",
    "Toxic Cloud",
    "Wrathful Storm",
    "Phantasmal Minion",
    "Sending",
    "Wall of Force",
    "Blessed Boundary",
    "Duplicate Foe",
    "Freeze Time",
    "Fabricated Truth",
    "Visions of Danger",
  ];
  const long = [
    "Read Aura",
    "Dream Message",
    "Illusory Scene",
    "Dreaming Potential",
    "Energy Aegis",
    "Remake",
    "Talking Corpse",
    "Scouting Eye",
    "Retrocognition",
  ];
  for (const { label, rank } of guided)
    for (let n = rank || 1; n <= 10; n++) {
      const guide = spellGuide(label, n);
      assert.ok(guide, label);
      const expanded =
        coreByName.get(label.toLowerCase()) ??
        grantedByName.get(label.toLowerCase());
      const expected =
        label === "Peaceful Rest" && n >= 5
          ? 3
          : expanded
            ? expanded.actions
            : label === "Breath of Life"
              ? -1
              : single.includes(label)
                ? 1
                : triple.includes(label)
                  ? 3
                  : long.includes(label)
                    ? 0
                    : 2;
      assert.equal(guide.actions, expected, label);
      assert.equal(
        !!guide.minutes,
        expanded ? !!expanded.minutes : long.includes(label),
        label,
      );
      assert.ok(
        ["None", "Reflex", "Will", "Fortitude", "AC"].includes(guide.defense),
        label,
      );
      assert.ok(guide.traits, label);
      for (const formula of [guide.damage, guide.healing]) {
        if (formula) assert.ok(rollDice(formula).total > 0, label);
      }
    }
  assert.equal(spellGuide("Force Barrage", 5, 3)?.damage, "9d4+9");
  assert.equal(spellGuide("Heal", 3, 1)?.healing, "3d8");
  assert.equal(spellGuide("Harm", 3, 3)?.actions, 3);
  assert.equal(spellGuide("Harm", 3, 2, "Undead target")?.healing, "3d8+24");
  assert.equal(spellGuide("Heal", 3, 2, "Undead target")?.damage, "3d8");
  assert.equal(spellGuide("Ignition", 3, 2, "Melee attack")?.damage, "4d6");
  assert.equal(
    spellGuide("Wrathful Storm", 9, 3, "Hail")?.defense,
    "Fortitude",
  );
  assert.equal(
    spellGuide("Wrathful Storm", 9, 3, "Lightning")?.defense,
    "Reflex",
  );
  assert.equal(spellGuide("Earthquake", 8, 3, "Collapse")?.damage, "11d6");
});
test("Defense bonuses from Avert Gaze and Soothe require matching traits", () => {
  const s = act(
    rangerSample(),
    ["Avert Gaze", "Soothe"].map((label) => ({
      kind: "condition",
      ...selfEffect(rangerSample(), label, label === "Soothe" ? 1 : undefined)!,
    })),
  ).state;
  const base = checkInfo(s, "Will").total!;
  // Fear also carries the emotion and mental traits.
  assert.equal(incomingCheck(s, "Will", "fear", "").total, base + 2);
  assert.equal(incomingCheck(s, "Will", "visual", "").total, base + 2);
  assert.equal(incomingCheck(s, "Will", "visual, mental", "").total, base + 4);
});
test("Medicine and condition actions use degree of success and maintain existing duration", () => {
  assert.equal(medicineDice("Critical success", 30), "4d8+30");
  assert.equal(medicineDice("Success", 20), "2d8+10");
  assert.equal(medicineDice("Success", 40), "2d8+50");
  assert.equal(medicineDice("Failure", 20), "");
  const s = act(
    rangerSample(),
    ["Sickened", "Grabbed"].map((label) => ({
      kind: "condition",
      label,
      value: 2,
      seconds: 30,
    })),
  ).state;
  assert.equal(outcomeEffect(s, "Retch", "Success")?.seconds, 30);
  assert.equal(outcomeEffect(s, "Retch", "Success")?.value, 1);
  assert.equal(outcomeEffect(s, "Retch", "Critical success")?.value, 0);
  assert.equal(outcomeEffect(s, "Escape", "Success", "Grabbed")?.value, 0);
  assert.equal(outcomeEffect(s, "Trip", "Critical failure")?.label, "Prone");
  assert.equal(
    outcomeEffect(s, "Disarm", "Critical failure")?.label,
    "Off-guard",
  );
});

test("Spells use the published save and distinguish attack, basic and special outcomes", () => {
  const spell = (label: string) => spellGuide(label, 5)!;
  for (const [defense, names] of Object.entries({
    Will: [
      "Fear",
      "Stupefy",
      "Phantom Pain",
      "Command",
      "Daze",
      "Vision of Death",
      "Dizzying Colors",
    ],
    Reflex: [
      "Fireball",
      "Acid Grip",
      "Lightning Bolt",
      "Chain Lightning",
      "Revealing Light",
      "Caustic Blast",
    ],
    Fortitude: [
      "Slow",
      "Blindness",
      "Divine Wrath",
      "Void Warp",
      "Enfeeble",
      "Harm",
    ],
    AC: [
      "Ignition",
      "Needle Darts",
      "Gouging Claw",
      "Divine Lance",
      "Hydraulic Push",
    ],
    None: ["Heal", "Force Barrage", "Haste", "Shield"],
  }))
    for (const name of names) assert.equal(spell(name).defense, defense, name);
  assert.deepEqual(
    degrees.map((d) => spellFactor(spell("Fireball"), d)),
    [2, 1, 0.5, 0],
  );
  assert.deepEqual(
    degrees.map((d) => spellFactor(spell("Divine Wrath"), d)),
    [1, 1, 0.5, 0],
  );
  assert.deepEqual(
    degrees.map((d) => spellFactor(spell("Phantom Pain"), d)),
    [1, 1, 1, 0],
  );
  assert.deepEqual(
    degrees.map((d) => spellFactor(spell("Needle Darts"), d)),
    [0, 0, 1, 2],
  );
  assert.equal(spell("Needle Darts").damage, "7d4");
  assert.equal(spellGuide("Chain Lightning", 6)?.damage, "8d12");
  assert.equal(
    spellFactor(spellGuide("Wails of the Damned", 9)!, "Success"),
    1,
  );
  assert.equal(
    spellFactor(spellGuide("Disintegrate", 6)!, "Critical success"),
    1,
  );
  assert.equal(spellFactor(spell("Gust of Wind"), "Failure"), 0);
  assert.equal(spell("Gust of Wind").effects?.("Failure")[0]?.label, "Prone");
  assert.equal(spell("Invoke Spirits").basic, true);
  assert.equal(spell("Control Water").effects?.("Failure")[0]?.label, "Slowed");
  assert.equal(spellGuide("Blazing Bolt", 2, 1)?.damage, "2d6");
  assert.equal(spellGuide("Blazing Bolt", 2, 2)?.damage, "4d6");
  assert.equal(spellGuide("Harm", 2, 1)?.traits.includes("concentrate"), false);
  assert.deepEqual(spell("Stupefy").effects?.("Failure"), [
    { label: "Stupefied", value: 2, seconds: 60 },
  ]);
  assert.equal(
    resolveSave("Will", false, "Failure", undefined, true).outcome,
    "Success",
  );
  assert.equal(
    resolveSave("Will", false, "Success", "Forlorn", true).outcome,
    "Critical success",
  );
});
test("Incoming attacks use the attack total with the face adjustment only once", () => {
  assert.equal(degreeFromTotal(20, 21), "Failure");
  assert.equal(degreeFromTotal(21, 21), "Success");
  assert.equal(degreeFromTotal(30, 21, 20), "Critical success");
  assert.equal(degreeFromTotal(31, 21, 1), "Success");
  const s = rangerSample();
  s.items = [
    { category: "Shields", label: "Steel shield", equipped: true, quantity: 1 },
  ];
  assert.equal(shieldHardness(s), 5);
  s.items[0].material = "Custom";
  assert.equal(shieldHardness(s), undefined);
});

test("Escape chooses the source and removes its entire restraint, including Tangle Vine on an ordinary hit", async () => {
  const { escapeTargets, escapeChecks } =
    await import("../packages/domain/play.ts");
  const s = act(rangerSample(), [
    {
      kind: "condition",
      label: "Tangle Vine",
      origin: "Tangle Vine",
      value: 1,
      seconds: 60,
    },
    {
      kind: "condition",
      label: "Immobilized",
      origin: "Tangle Vine",
      value: 1,
      seconds: 60,
    },
    {
      kind: "condition",
      label: "Immobilized",
      origin: "Net",
      value: 1,
      sourceDC: 21,
      seconds: 0,
    },
  ]).state;
  const [vine, net] = escapeTargets(s);
  assert.equal(net.dc, 21);
  assert.deepEqual(
    vine.removes.map((x) => x.label),
    ["Tangle Vine", "Immobilized"],
  );
  assert.equal(outcomeEffect(s, "Escape", "Failure", vine.key), undefined);
  assert.equal(outcomeEffect(s, "Escape", "Success", net.key)?.origin, "Net");
  const free = act(s, vine.removes).state;
  assert.deepEqual(
    free.effects.map((e) => e.origin),
    ["Net"],
  );
  assert.equal(escapeTargets({ ...s, effects: [s.effects[0]] }).length, 1);
  s.progress!.heritage = "Clawed Catfolk";
  assert.deepEqual(escapeChecks(sample).length, 3);
  assert.equal(outcomeEffect(s, "Escape", "Success", "unknown"), undefined);
  const choices = escapeChecks(s);
  assert.deepEqual(choices.slice().sort(), [
    "Acrobatics",
    "Athletics",
    "Unarmed attack",
  ]);
  assert.ok(checkInfo(s, "Unarmed attack").total! > 0);
  assert.equal(checkInfo(sample, "Unarmed attack").total, null);
  assert.ok(
    choices.every(
      (x) => checkInfo(s, x).total! <= checkInfo(s, choices[0]).total!,
    ),
  );
});

test("A Retch attempt can target one named cause and updating the DC does not reset the duration", () => {
  const s = act(sample, [
    { kind: "condition", label: "Sickened", value: 2, seconds: 0 },
    {
      kind: "condition",
      label: "Sickened",
      origin: "Miasma",
      value: 1,
      seconds: 60,
      sourceDC: 19,
    },
  ]).state;
  const t = act(s, [
    {
      kind: "condition",
      label: "Sickened",
      origin: "Miasma",
      value: 1,
      seconds: 60,
      sourceDC: 22,
    },
  ]).state;
  assert.equal(t.effects[1].until, s.time + 60);
  const change = outcomeEffect(t, "Retch", "Success", undefined, "Miasma")!;
  assert.equal(change.value, 0);
  assert.equal(change.origin, "Miasma");
  assert.equal(outcomeEffect(t, "Retch", "Success", undefined, "")?.value, 1);
});

test("A sheet without a build still offers standard checks. Unlisted grants do not overwrite known actions", () => {
  assert.ok(checks(sample).includes("Arcana"));
  const s = rangerSample();
  for (const label of ["Trip", "Shared drill"])
    s.progress!.feats.push({ kind: "Class feat", label, level: 1 });
  assert.equal(actionList(s).filter((x) => x.name === "Trip").length, 1);
  assert.equal(actionList(s).find((x) => x.name === "Trip")!.cost, 1);
  assert.equal(
    actionList(s).find((x) => x.name === "Shared drill")!.chooseCost,
    true,
  );
});
