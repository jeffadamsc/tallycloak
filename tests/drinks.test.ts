import { test } from "node:test";
import assert from "node:assert/strict";
import {
  act,
  stats,
  skillCheck,
  initiative,
  effectInfo,
} from "../packages/domain/engine.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import {
  active,
  healingLimit,
  currentMaxHP,
} from "../packages/domain/health.ts";
import { incomingCheck } from "../packages/domain/play.ts";
import { saveBenefit, saveOutcome } from "../packages/domain/save-benefits.ts";
import { damageProfile } from "../packages/domain/spell-defense.ts";
import { strikes } from "../packages/domain/strikes.ts";
import type { State } from "../packages/domain/model.ts";
import { drinkProfile } from "../packages/domain/drinks.ts";
function drink(
  s: State,
  label: string,
  choice?: string,
  replaceTemp?: boolean,
) {
  const index = s.items.length;
  return act(
    {
      ...s,
      items: [
        ...s.items,
        {
          label,
          stockId: label,
          category: "Consumables",
          quantity: 1,
          equipped: false,
        },
      ],
    },
    [{ kind: "use", index, drink: { choice, replaceTemp, face: 20 } }],
  ).state;
}
const advance = (s: State, seconds: number) =>
  act(s, [{ kind: "advance", seconds }]).state;
test("Drinking applies one stock dose and timed benefits without altering the build", () => {
  const s = rangerSample(),
    fast = drink(s, "Cheetah's Elixir (Moderate)");
  assert.equal(
    fast.items.some((x) => x.label.includes("Cheetah")),
    false,
  );
  assert.equal(stats(fast, "Speed").total, stats(s, "Speed").total! + 10);
  assert.deepEqual(fast.build, s.build);
  assert.equal(
    stats(advance(fast, 600), "Speed").total,
    stats(s, "Speed").total,
  );
  const eagle = drink(fast, "Eagle-Eye Elixir (Major)");
  assert.equal(
    initiative(eagle, "Perception")!.total,
    initiative(s, "Perception")!.total + 3,
  );
  assert.match(effectInfo("Eagle-Eye Elixir (Major)", 1, "Remaster"), /trap/i);
  assert.ok(active(drink(eagle, "Potion of Quickness"), "Haste"));
  assert.ok(active(drink(s, "Mistform Elixir (Lesser)"), "Concealed"));
  assert.throws(() => drink(s, "Potion of Resistance (Greater)"), /Choose/);
  assert.match(
    damageProfile(drink(s, "Potion of Resistance (Greater)", "Fire"))
      .resistances!,
    /fire 15/,
  );
  assert.throws(() => drink(s, "Invalid"), /dose/i);
  assert.throws(
    () =>
      drink(
        { ...s, effects: [{ label: "Sickened", value: 1, until: null }] },
        "Oak Potion",
      ),
    /Sickened/,
  );
});
test("Mutagens replace each other, with typed benefits, drawbacks, attack dice and actual HP loss", () => {
  const s = rangerSample();
  s.hp = currentMaxHP(s);
  s.temp = 1;
  const q = drink(s, "Quicksilver Mutagen (Greater)");
  assert.equal(q.hp, s.hp - 2 * s.build.level + 1);
  assert.equal(healingLimit(q), q.hp);
  assert.equal(stats(q, "Fortitude").total, stats(s, "Fortitude").total! - 2);
  assert.equal(
    skillCheck(q, "Stealth")!.total,
    skillCheck(s, "Stealth")!.total + 3,
  );
  const beast = drink(q, "Bestial Mutagen (Major)");
  assert.equal(healingLimit(beast), currentMaxHP(s));
  assert.equal(stats(beast, "Fortitude").total, stats(s, "Fortitude").total);
  assert.equal(stats(beast, "Reflex").total, stats(s, "Reflex").total! - 2);
  assert.match(
    strikes(beast).find((x) => x.name === "Mutagen jaws")!.formula,
    /4d10/,
  );
  assert.match(
    strikes(beast).find((x) => x.name === "Mutagen claw")!.formula,
    /4d8/,
  );
  assert.ok(
    !strikes(advance(beast, 3600)).some((x) => x.name === "Mutagen jaws"),
  );
  assert.equal(
    strikes(drink(s, "Stone Fist Elixir")).find((x) => x.name === "Fist")!
      .nonlethal,
    false,
  );
});
test("Saving throw benefits follow traits, degree, and temporary HP lifetime", () => {
  const s = rangerSample();
  s.hp = currentMaxHP(s);
  const j = drink(s, "Juggernaut Mutagen (Major)");
  assert.equal(j.temp, 45);
  assert.equal(
    saveOutcome("Critical failure", saveBenefit(j, "Fortitude", ""), false),
    "Failure",
  );
  const hit = act(j, [{ kind: "damage", amount: 15 }]).state;
  assert.equal(advance(hit, 59).temp, 30);
  assert.equal(advance(hit, 60).temp, 45);
  assert.equal(advance(j, 3600).temp, 0);
  const serene = drink(j, "Serene Mutagen (Major)");
  assert.equal(serene.temp, 0);
  assert.equal(
    incomingCheck(serene, "Will", "mental", "").total,
    stats(s, "Will").total! + 4,
  );
  assert.equal(
    incomingCheck(serene, "Will", "poison", "").total,
    stats(s, "Will").total! + 4,
  );
  const brew = drink(s, "Bravo's Brew (Greater)");
  assert.equal(saveBenefit(brew, "Will", "fear"), "Bravo's Brew (Greater)");
  assert.equal(
    incomingCheck(brew, "Will", "fear", "").total,
    stats(s, "Will").total! + 4,
  );
  assert.match(drinkProfile("OaK PoTion")?.summary ?? "", /Oaken/);
});
import {
  drinkChoices,
  doseAction,
  doseSkillGrade,
  contextualDrink,
  refreshJuggernaut,
} from "../packages/domain/drinks.ts";
import { stock } from "../packages/content/gear.ts";
import { actionList } from "../packages/domain/play.ts";
import { journeyInfo } from "../packages/domain/environment.ts";
import { frame, type Op } from "../packages/domain/model.ts";
import { casterGuide } from "../packages/domain/spell-effects.ts";
import { unavailable } from "../packages/domain/turn.ts";
type Use = NonNullable<Extract<Op, { kind: "use" }>["drink"]>;
function dose(s: State, label: string, options: Use = {}) {
  const before = structuredClone(s);
  const index =
    before.items.push({
      label,
      category: "Consumables",
      equipped: false,
      quantity: 2,
    }) - 1;
  return act(before, [{ kind: "use", index, drink: options }]).state;
}
test("Every listed elixir and potion can resolve its own choices and spend a single dose", () => {
  const s = rangerSample();
  const drinks = stock.filter((x) => drinkProfile(x.label));
  assert.equal(drinks.length, 109);
  for (const { label } of drinks) {
    const d = drinkProfile(label)!;
    const choices = drinkChoices(s, d);
    const state = dose(s, label, {
      choice: label === "Truth Potion" ? "Success" : choices?.[0],
      rounds: 3,
      results: [],
    });
    assert.equal(state.items.at(-1)?.quantity, 1, label);
    assert.deepEqual(state.build, s.build, label);
    frame.parse(state);
    if (d.seconds && !d.counter && label !== "Truth Potion") {
      const effect = active(state, d.alias ?? label)!;
      assert.equal(effect.until, state.time + d.seconds, label);
    }
    if (d.action)
      assert.ok(
        actionList(state).some((x) => x.name === d.action),
        label,
      );
  }
  assert.throws(() => dose(s, "Truth Potion"), /Will/);
  assert.equal(
    active(dose(s, "Truth Potion", { choice: "Failure" }), "Truth Potion")
      ?.value,
    1,
  );
  assert.equal(
    active(
      dose(s, "Truth Potion", { choice: "Critical failure" }),
      "Truth Potion",
    )?.value,
    2,
  );
  assert.equal(
    active(
      dose(s, "Truth Potion", { choice: "Critical success" }),
      "Truth Potion",
    ),
    undefined,
  );
  const onset = dose(s, "Shrinking Potion");
  assert.equal(active(advance(onset, 60), "Shrink")?.until, s.time + 660);
  assert.equal(active(advance(onset, 660), "Shrink"), undefined);
});
test("Time Shield pauses previous durations, skips turns, and rejects damage or another action", () => {
  const start = act(rangerSample(), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  const s = drink(start, "Juggernaut Mutagen (Moderate)");
  s.effects.push({
    label: "Protective Wards",
    value: 1,
    until: s.time + 12,
    sustainLimit: s.time + 60,
    fullUntil: s.time + 60,
  });
  s.persistent = [{ label: "fire", formula: "1d6", until: s.time + 18 }];
  s.afflictions = [
    {
      type: "Disease",
      label: "Testing",
      stage: 1,
      maxStage: 2,
      virulent: false,
      save: "Fortitude",
      dc: 20,
      due: s.time + 30,
      expires: s.time + 90,
      onset: s.time + 10,
    },
  ];
  const label = "Time Shield Potion";
  assert.throws(() => dose(s, label), /2d4/);
  for (const rounds of [1, 9]) assert.throws(() => dose(s, label, { rounds }));
  const frozen = dose(s, label, { rounds: 2 });
  assert.match(unavailable(frozen, 1), /Time Shield/);
  assert.throws(
    () => act(frozen, [{ kind: "damage", amount: 4 }]),
    /Time Shield/,
  );
  const round = act(frozen, [{ kind: "nextTurn" }]).state;
  assert.equal(round.time, s.time + 6);
  assert.ok(active(round, label));
  const next = act(round, [{ kind: "nextTurn" }]).state;
  assert.equal(next.time, s.time + 12);
  assert.equal(active(next, label), undefined);
  assert.equal(active(next, "Protective Wards")!.until, next.time + 12);
  assert.equal(active(next, "Protective Wards")!.sustainLimit, next.time + 60);
  assert.equal(next.persistent![0].until, next.time + 18);
  assert.equal(next.afflictions![0].due, next.time + 30);
  assert.equal(next.afflictions![0].expires, next.time + 90);
  assert.equal(next.afflictions![0].onset, next.time + 10);
});
test("Mutagen conflicts consume the losing dose without replacing benefits and use the appropriate skill modifiers", () => {
  const s = rangerSample();
  const j = drink(s, "Juggernaut Mutagen (Major)");
  const second = "Cognitive Mutagen (Lesser)";
  assert.throws(() => dose(j, second), /Roll to counteract/);
  const lost = dose(j, second, { face: 1 });
  assert.ok(active(lost, "Juggernaut Mutagen (Major)"));
  assert.equal(active(lost, second), undefined);
  assert.equal(lost.items.at(-1)?.quantity, 1);
  const cog = dose(s, second);
  assert.equal(
    doseSkillGrade(cog, "Nature", "Critical failure", "Recall Knowledge"),
    "Failure",
  );
  assert.equal(
    doseSkillGrade(cog, "Nature", "Critical failure", "Treat Wounds"),
    "Critical failure",
  );
  assert.equal(contextualDrink(cog, "Recall Knowledge", "Nature").length, 1);
  assert.equal(contextualDrink(cog, "Recall Knowledge", "Society").length, 0);
  assert.equal(
    contextualDrink(drink(s, "Gecko Potion"), "Climb", "Athletics")[0].value,
    1,
  );
  assert.equal(
    doseSkillGrade(
      drink(s, "Silvertongue Mutagen (Lesser)", "Medicine"),
      "Diplomacy",
      "Critical failure",
    ),
    "Failure",
  );
  const drake = drink(s, "Drakeheart Mutagen (Moderate)");
  assert.equal(doseAction(drake, "Final Surge")!.cost, 1);
  assert.ok(stats(drake, "AC").total);
  const serene = drink(s, "Serene Mutagen (Moderate)");
  assert.match(casterGuide(serene, "Fireball", 3)!.damage!, /6d6-6/);
  assert.ok(
    strikes(serene).some((x) =>
      x.damageMods.applied.some((m) => m.source.startsWith("Serene")),
    ),
  );
  j.hp = 1;
  refreshJuggernaut(j, () => {});
  assert.equal(active(j, "Juggernaut Mutagen (Major)")?.fullSince, undefined);
});
test("Energy Breath, temperature protection and retaliation use their own thresholds and clocks", () => {
  const s = rangerSample();
  const breath = drink(s, "Energy Breath Potion (Greater)", "Acid");
  assert.match(
    doseAction(breath, "Energy Breath")!.hint,
    /30-foot line.*Reflex DC 37/,
  );
  assert.match(
    doseAction(
      drink(s, "Energy Breath Potion (Lesser)", "Sonic"),
      "Energy Breath",
    )!.hint,
    /cone.*Fortitude DC 23/,
  );
  const blocked = act(breath, [
    { kind: "condition", label: "Breath recharge", value: 1, seconds: 18 },
  ]).state;
  assert.equal(doseAction(blocked, "Energy Breath"), undefined);
  assert.equal(
    doseAction(advance(blocked, 18), "Energy Breath")!.formula,
    "10d6",
  );
  const retaliation = drink(s, "Potion of Retaliation (Minor)", "Cold");
  assert.equal(doseAction(retaliation, "Retaliation")!.formula, "1");
  assert.equal(doseAction(advance(retaliation, 60), "Retaliation"), undefined);
  const protectedState = drink(s, "Cooling Elixir (Greater)");
  const trip = {
    kind: "journey" as const,
    activity: "Travel",
    minutes: 10,
    temperature: 4,
  };
  assert.equal(journeyInfo(protectedState, trip).hits, 0);
  assert.ok(journeyInfo(protectedState, { ...trip, temperature: -4 }).hits > 0);
});
test("Only the strongest matching delivery is offered and Fiery Body adds one die before a Serene Mutagen penalty", () => {
  const s = drink(
    drink(rangerSample(), "Energy Breath Potion (Lesser)", "Cold"),
    "Energy Breath Potion (Greater)",
    "Fire",
  );
  assert.equal(doseAction(s, "Energy Breath")?.formula, "10d6");
  s.effects.push({ label: "Fiery Body", value: 1, until: s.time + 60 });
  assert.equal(casterGuide(s, "Fireball", 4)?.damage, "9d6");
  assert.equal(
    casterGuide(drink(s, "Serene Mutagen (Moderate)"), "Fireball", 4)?.damage,
    "9d6-9",
  );
});
import { encumbered } from "../packages/domain/market.ts";
test("Drinking another dose refreshes its timer and changing temporary HP requires a choice", () => {
  const s = rangerSample();
  const first = drink(s, "Potion of Quickness");
  const again = drink(
    act(first, [{ kind: "advance", seconds: 12 }]).state,
    "Potion of Quickness",
  );
  assert.equal(again.effects.filter((e) => e.label === "Haste").length, 1);
  assert.equal(active(again, "Haste")!.until, again.time + 60);
  s.temp = 19;
  const kept = drink(s, "Juggernaut Mutagen (Greater)");
  assert.equal(kept.temp, 19);
  assert.equal(
    saveBenefit(kept, "Fortitude", ""),
    "Juggernaut Mutagen (Greater)",
  );
  const changed = drink(s, "Juggernaut Mutagen (Greater)", undefined, true);
  assert.equal(changed.tempSource, "Juggernaut Mutagen (Greater)");
  const minor = drink(s, "Serene Mutagen (Lesser)");
  assert.equal(saveBenefit(minor, "Will", "mental"), undefined);
});
test("Carrying limits include Ant Haul and Cognitive Mutagen separately", () => {
  const s = rangerSample();
  const limit = 5 + s.progress!.attributes.Str;
  s.items = [
    {
      label: "Heavy kit",
      category: "Adventuring gear",
      bulk: limit * 10,
      quantity: 1,
      equipped: false,
    },
  ];
  assert.equal(encumbered(s), false);
  s.effects.push({
    label: "Cognitive Mutagen (Lesser)",
    value: 1,
    until: s.time + 60,
  });
  assert.equal(encumbered(s), true);
  s.effects.push({ label: "Ant Haul", value: 1, until: s.time + 60 });
  assert.equal(encumbered(s), false);
  delete s.progress;
  assert.deepEqual(
    drinkChoices(s, drinkProfile("Silvertongue Mutagen (Lesser)")!),
    [],
  );
});
