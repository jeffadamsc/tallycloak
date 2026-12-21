import { frame } from "../packages/domain/model.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act, effectInfo, stats } from "../packages/domain/engine.ts";
import {
  actionList,
  incomingCheck,
  saveBenefit,
  selfEffect,
  outcomeEffect,
  shieldHardness,
} from "../packages/domain/play.ts";
import { durationText } from "../packages/content/play.ts";
import { familiarStats } from "../packages/domain/companions.ts";
import { type Op, type State } from "../packages/domain/model.ts";
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
test("Durations, conditioned attacks, encounter-only prompts and saving throw sources", () => {
  assert.deepEqual([0, 6, 12, 19, 60].map(durationText), [
    "Until removed",
    "1 round",
    "2 rounds",
    "19 seconds",
    "1 min",
  ]);
  assert.equal(effectInfo("Custom", 1, "Variant"), "Manual tracking");
  assert.equal(effectInfo("Custom", 1, "Remaster"), "Manual tracking");
  const s = rangerSample();
  const delayed = run(
    s,
    { kind: "mode", mode: "Encounter" },
    { kind: "activity", label: "Delay", cost: 0, timing: "Triggered free" },
  );
  assert.ok(actionList(delayed).some((a) => a.name === "Return from Delay"));
  const ready = run(
    s,
    { kind: "mode", mode: "Encounter" },
    {
      kind: "activity",
      label: "Ready",
      cost: 2,
      trigger: "Target moves",
      readyAction: "Step",
    },
  );
  assert.equal(
    actionList(ready).find((a) => a.name === "Readied action")?.cost,
    -1,
  );
  for (const [label, rank, expected] of [
    ["Haste", 3, "Haste"],
    ["Gravity Weapon", 1, "Gravity Weapon"],
    ["Soothe", 1, "Soothed"],
    ["Recharge Spellstrike", undefined, "Spellstrike expended"],
    ["Scout", undefined, "Scouting"],
    ["Stand", undefined, "Prone"],
    ["Avert Gaze", undefined, "Averted gaze"],
  ] as const)
    assert.equal(selfEffect(s, label, rank)?.label, expected);
  assert.equal(selfEffect(s, "unknown", 1), undefined);
  const t = run(s, {
    kind: "condition",
    label: "Persistent Damage",
    value: 1,
    seconds: 0,
  });
  assert.equal(
    outcomeEffect(t, "Recover from persistent damage", "Success")?.value,
    0,
  );
  s.progress!.heritage = "Death Warden Dwarf";
  assert.equal(saveBenefit(s, "Fortitude", "void"), "Death Warden Dwarf");
  s.progress!.heritage = "Ancient-Blooded Dwarf";
  assert.equal(
    incomingCheck(s, "Will", "magic", "Call on Ancient Blood").total,
    stats(s, "Will").total! + 1,
  );
  s.progress!.feats.push({ ...s.progress!.feats[0], label: "Forlorn" });
  assert.equal(saveBenefit(s, "Will", "emotion"), "Forlorn");
  assert.match(incomingCheck(s, "Will", "emotion", "").explanation, /Forlorn/);
  for (const [role, level, defense, benefit] of [
    ["Fighter", 3, "Will", "Bravery"],
    ["Fighter", 15, "Reflex", "Tempered Reflexes"],
    ["Fighter", 9, "Fortitude", "Battle Hardened"],
    ["Rogue", 17, "Will", "Agile Mind"],
    ["Rogue", 7, "Reflex", "Evasive Reflexes"],
    ["Cleric", 9, "Will", "Resolute Faith"],
    ["Ranger", 11, "Fortitude", "Warden’s Endurance"],
  ] as const) {
    assert.equal(
      saveBenefit(
        { ...sample, build: { ...sample.build, role, level } },
        defense,
        "fear",
      ),
      benefit,
    );
  }
});
test("Equipment, familiars and spellbooks keep review and baseline state independent", () => {
  for (const [stockId, expected] of [
    ["Buckler", 3],
    ["Wooden shield", 3],
    ["Steel shield", 5],
    ["Tower shield", 5],
  ] as const) {
    const t: State = {
      ...sample,
      items: [
        {
          label: stockId,
          quantity: 1,
          equipped: true,
          stockId,
          category: "Shields",
        },
      ],
    };
    assert.equal(shieldHardness(t), expected);
    assert.equal(
      selfEffect(t, "Raise a Shield")?.adjustment?.amount,
      stockId === "Buckler" ? 1 : 2,
    );
  }
  const loaded: State = {
    ...rangerSample(),
    items: [{ label: "Stone", quantity: 1, equipped: false, bulk: 200 }],
  };
  assert.equal(stats(loaded, "Speed").total, loaded.build.Speed! - 10);
  assert.equal(stats(loaded, "AC").total, loaded.build.AC! - 1);
  const entry = { label: "Fear", source: "Wizard", rank: 1 };
  const s = run(sample, { kind: "inscribe", entry });
  const t = run(
    s,
    { kind: "eraseSpell", index: 0 },
    { kind: "temp", amount: 8 },
  );
  assert.equal(t.spellbook?.length, 0);
  assert.equal(t.temp, 8);
  assert.equal(familiarStats(t).limit, 2);
  const familiar = {
    name: "Juniper",
    hp: 2,
    max: 25,
    abilities: "Speech, Flier, Tough",
    notes: "owl",
  };
  const result = act(t, [{ kind: "familiar", familiar }]);
  assert.equal(result.warnings.length, 2);
  assert.deepEqual(result.state.familiar, familiar);
  assert.equal(
    familiarStats({
      ...sample,
      build: { ...sample.build, role: "Witch", level: 18 },
    }).limit,
    6,
  );
  const wizard = rangerSample();
  wizard.progress!.origin!.thesis = "Improved Familiar Attunement";
  assert.equal(familiarStats(wizard).limit, 3);
});

test("Editing a manual maximum respects Drained without mutating previous saves", () => {
  const original = run(sample, {
    kind: "condition",
    label: "Drained",
    value: 1,
    seconds: 0,
  });
  const revised = run(original, {
    kind: "baseline",
    build: { ...original.build, maxHP: 35 },
  });
  assert.equal(revised.hp, 30);
  assert.equal(revised.build.maxHP, 35);
  assert.equal(original.hp, 43);
  assert.equal(original.build.maxHP, 48);
  assert.equal(selfEffect(revised, "Drop Prone")?.label, "Prone");
});
test("Runtime restores reject encounter turns in exploration and prepared copies in a manual pool", () => {
  const turn = run(sample, { kind: "mode", mode: "Encounter" });
  assert.throws(
    () => frame.parse({ ...turn, mode: "Exploration" }),
    /Encounter mode/,
  );
  const spell = { ...sample.spells[0], cost: "Hero Points", prepared: true };
  assert.throws(
    () => frame.parse({ ...sample, spells: [spell] }),
    /daily capacity/,
  );
  const daily = { label: "Extra slot", current: 1, max: 1, recovery: "Daily" };
  assert.throws(
    () =>
      frame.parse({
        ...sample,
        pools: [daily],
        spells: [1, 2].map(() => ({ ...spell, cost: daily.label })),
      }),
    /daily capacity/,
  );
});

test("Martial training, Archer Dedication, Reaper and invested handwraps apply only to the matching strikes", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { assemble, recommend } = await import("../packages/domain/planner.ts");
  const s = assemble(
    recommend({ role: "Wizard", name: "Archer", reviewed: true }),
    [],
  );
  s.items = ["Shortbow", "Longsword"].map((label) => ({
    label,
    stockId: label,
    quantity: 1,
    equipped: true,
    category: "Weapons",
  }));
  assert.equal(strikes(s)[0].rank, 0);
  s.progress!.feats.push({
    label: "Archer Dedication",
    kind: "Archetype",
    level: 2,
  });
  assert.equal(strikes(s)[0].rank, 1);
  assert.equal(strikes(s)[1].rank, 0);
  s.progress!.feats[0] = {
    label: "Fighter Dedication",
    kind: "Archetype",
    level: 2,
  };
  assert.equal(strikes(s)[1].rank, 1);
  s.progress!.feats = [];
  s.build.role = "Necromancer";
  s.progress!.origin!.features = { "Fatal method": "Reaper" };
  assert.equal(strikes(s)[1].rank, 1);
  s.build.level = 11;
  assert.equal(strikes(s)[1].rank, 2);
  const label = "Handwraps of mighty blows (+1 striking)";
  s.items.push({
    label,
    stockId: label,
    quantity: 1,
    equipped: true,
    invested: true,
  });
  const fist = strikes(s).find((x) => x.name === "Fist")!;
  assert.match(fist.damage, /2d4/);
  s.items.at(-1)!.invested = false;
  const ordinary = strikes(s).find((x) => x.name === "Fist")!;
  assert.match(ordinary.damage, /1d4/);
  assert.equal(fist.attacks[0], ordinary.attacks[0] + 1);
});
