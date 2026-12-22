import { test } from "node:test";
import assert from "node:assert/strict";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { active, healingLimit } from "../packages/domain/health.ts";
import type { Op, State } from "../packages/domain/model.ts";
import {
  spellGuide,
  spellSelfEffect,
  spellModes,
  counteractConditions,
} from "../packages/content/spell-guides.ts";
import { spellChoices, applySpell } from "../packages/domain/spell-effects.ts";
import { counteractGuide } from "../packages/domain/counteract.ts";
import {
  summonLimit,
  barrier,
  protection,
  shatterDamage,
  foodServings,
  fatalAria,
  composition,
  raiseCost,
} from "../packages/content/spell-resolutions.ts";
import {
  currentForm,
  damageProfile,
} from "../packages/domain/spell-defense.ts";
import {
  spellLimits,
  checkLimits,
  describeLimits,
} from "../packages/content/spell-limits.ts";
import { casterDuration } from "../packages/content/spell-durations.ts";
import { dailyRecovery } from "../packages/domain/recovery.ts";
import { spellList } from "../packages/content/spells.ts";

const run = (s: State, ...ops: Op[]) => act(s, ops).state;
const start = () =>
  run(
    rangerSample(),
    { kind: "mode", mode: "Encounter" },
    { kind: "equip", index: 5 },
  );
const drop: Op = { kind: "grip", action: "Drop", index: 0 };
const pickup: Op = { kind: "grip", action: "Pick up", index: 0 };
test("Grease follows one item for one minute, competes with Disarm, and survives regripping", () => {
  const s = start();
  const loose = run(
    s,
    { kind: "grip", index: 0, action: "Loosen" },
    { kind: "grease", index: 0, grade: "Failure" },
  );
  assert.equal(strikes(loose)[0].attacks[0], 12);
  const fixed = run(loose, { kind: "grip", index: 0, action: "Regrip" });
  assert.equal(strikes(fixed)[0].attacks[0], 12);
  assert.equal(strikes(fixed)[1].attacks[0], 13);
  const recovered = run(fixed, drop, pickup);
  assert.equal(strikes(recovered)[0].attacks[0], 12);
  const expired = run(recovered, { kind: "advance", seconds: 60 });
  assert.equal(strikes(expired)[0].attacks[0], 14);
  assert.ok(!expired.items[0].grease);
  const released = run(s, {
    kind: "grease",
    index: 0,
    grade: "Critical failure",
  });
  assert.equal(released.items[0].grip, "dropped");
  assert.equal(released.turn?.actions, 3);
  s.items[0].bulk = 11;
  assert.throws(
    () => run(s, { kind: "grease", index: 0, grade: "Failure" }),
    /Bulk/,
  );
});
test("Grease on an unattended item checks every pickup and spends the action on failure", () => {
  const s = run(start(), drop, { kind: "grease", index: 0, dc: 21 });
  assert.equal(s.items[0].grease?.dc, 21);
  assert.throws(() => run(s, pickup), /Grease/);
  const failed = run(s, { ...pickup, grade: "Failure" });
  assert.equal(failed.items[0].grip, "dropped");
  assert.equal(failed.turn?.actions, 2);
  const got = run(failed, { ...pickup, grade: "Success" });
  assert.equal(strikes(got)[0].attacks[0], 14);
  assert.equal(got.turn?.actions, 1);
  assert.throws(() => run(got, drop, pickup), /Grease/);
});
test("Raise Dead checks level and grants one HP, depleted resources, and protected debilitation", () => {
  const s = { ...start(), hp: 0 };
  assert.throws(
    () =>
      run(
        { ...s, build: { ...s.build, level: 14 } },
        { kind: "raiseDead", rank: 6 },
      ),
    /level/,
  );
  const t = run(s, { kind: "raiseDead", rank: 6 });
  assert.equal(t.hp, 1);
  assert.ok(t.pools.every((p) => !p.current));
  for (const k of ["Drained", "Clumsy", "Enfeebled"]) {
    assert.equal(active(t, k)?.value, 2);
    assert.equal(active(t, k)?.until, t.time + 604800);
    assert.throws(
      () =>
        run(t, {
          kind: "condition",
          label: k,
          origin: "Raise Dead",
          value: 0,
          seconds: 0,
        }),
      /week/,
    );
  }
});
test("Revival uses one shared roll, prevents other healing and ends at the caster's limit", () => {
  const s = { ...start(), hp: 0 };
  const revive: Op = { kind: "raiseDead", rank: 10, revival: 90 };
  const t = run(s, revive);
  assert.equal(t.hp, 0);
  assert.equal(t.temp, 90);
  assert.equal(healingLimit(t), 0);
  assert.throws(() => run(t, { kind: "heal", amount: 1 }), /Revival/);
  assert.throws(() => run(t, { kind: "temp", amount: 100 }), /Revival/);
  assert.equal(run(t, { kind: "damage", amount: 5 }).temp, 85);
  const expired = run(t, { kind: "advance", seconds: 60 });
  assert.equal(expired.temp, 0);
  assert.ok(active(expired, "Unconscious"));
  assert.throws(() => run(s, { ...revive, revival: 49 }));
});

test("Sure Footing expands in four tiers and pauses eligible movement effects independently", () => {
  assert.deepEqual(counteractConditions("sure footing", 2), [
    "clumsy",
    "grabbed",
    "paralyzed",
  ]);
  assert.ok(!counteractConditions("sure footing", 3).includes("restrained"));
  assert.ok(counteractConditions("sure footing", 4).includes("restrained"));
  assert.ok(counteractConditions("sure footing", 6).includes("petrified"));
  assert.ok(counteractConditions("sure footing", 8).includes("stunned"));
  assert.ok(counteractGuide("Sure Footing", 2));
  const s = run(start(), {
    kind: "condition",
    label: "Restrained",
    value: 1,
    seconds: 60,
  });
  assert.equal(spellChoices(s, "Sure Footing", 2).length, 0);
  const op = spellChoices(s, "Sure Footing", 4)[0].op;
  assert.equal(op.kind, "counteractCondition");
  if (op.kind !== "counteractCondition") return;
  const paused = run(s, { ...op, suppress: true });
  assert.ok(!active(paused, "Restrained"));
  assert.equal(
    active(run(paused, { kind: "nextTurn" }), "Restrained")?.until,
    s.time + 66,
  );
});
test("Restorative Moment reduces Doomed and Drained once and leaves a day of immunity", () => {
  const s = run(
    start(),
    ...["Doomed", "Drained"].map((label) => ({
      kind: "condition" as const,
      label,
      value: 2,
      seconds: 0,
    })),
  );
  const t = run(s, ...applySpell(s, "Restorative Moment", 5));
  assert.equal(active(t, "Doomed")?.value, 1);
  assert.equal(active(t, "Drained")?.value, 1);
  assert.equal(active(t, "Restorative Moment immunity")?.until, s.time + 86400);
  assert.deepEqual(applySpell(t, "Restorative Moment", 5), []);
});
test("Mending uses item durability, known magic and rank Bulk limits, without repairing destroyed items", () => {
  const s = start();
  s.items.push({
    label: "Tool",
    category: "Tools",
    bulk: 10,
    hpLost: 12,
    quantity: 1,
    equipped: false,
    durability: { max: 20, bt: 10, hardness: 5 },
  });
  const i = s.items.length - 1;
  assert.equal(spellChoices(s, "Mending", 1).length, 0);
  const op = spellChoices(s, "Mending", 2)[0].op;
  assert.equal(run(s, op).items[i].hpLost, 2);
  s.items[i].runes = ["Weapon potency +1"];
  assert.equal(spellChoices(s, "Mending", 2).length, 0);
  assert.equal(spellChoices(s, "Mending", 3).length, 1);
  s.items[i].hpLost = 20;
  assert.equal(spellChoices(s, "Mending", 10).length, 0);
});
test("Durations, optional modes, and action costs follow the actual casting rank", () => {
  assert.equal(spellSelfEffect("Blood Ward", 5)?.seconds, 60);
  assert.equal(spellSelfEffect("Illusory Object", 1)?.seconds, 600);
  assert.equal(spellSelfEffect("Illusory Object", 2)?.seconds, 3600);
  assert.equal(spellSelfEffect("Illusory Object", 5)?.seconds, 0);
  assert.equal(spellSelfEffect("Project Image", 9)?.seconds, 600);
  assert.equal(spellGuide("Peaceful Rest", 5)?.actions, 3);
  assert.equal(spellGuide("Thoughtful Gift", 4, 3)?.actions, 1);
  assert.equal(spellGuide("Thoughtful Gift", 5, 3)?.actions, 3);
  assert.equal(
    spellGuide("Tidal Surge", 2, 2, "Unwilling target")?.defense,
    "Fortitude",
  );
  const s = start();
  const moved = run(s, ...applySpell(s, "Agile Feet", 1));
  assert.equal(stats(moved, "Speed").total!, stats(s, "Speed").total! + 5);
});

test("All summon families use the minion progression with a separate Lesser Servitor cap", () => {
  assert.equal(summonLimit("summon instrument", 3), undefined);
  for (const [index, level] of [-1, 1, 2, 3, 5, 7, 9, 11, 13, 15].entries()) {
    assert.equal(summonLimit("summon animal", index + 1), level);
    assert.equal(
      summonLimit("summon lesser servitor", index + 1),
      Math.min(level, 3),
    );
    if (index >= 4)
      assert.equal(summonLimit("summon entity", index + 1), level);
  }
});
test("Object attacks and barriers respect Hardness thresholds and stepped heightening", () => {
  assert.equal(shatterDamage(3, 6, 12), 12);
  assert.equal(shatterDamage(3, 7, 12), 5);
  assert.equal(shatterDamage(3, 15, 12), 0);
  assert.equal(barrier("wall of ice", 8)?.hp, 50);
  assert.equal(barrier("wall of stone", 9)?.hp, 80);
  assert.equal(barrier("wall of force", 7)?.hp, 60);
  assert.equal(barrier("protector tree", 10)?.hp, 100);
  assert.equal(barrier("moonlight bridge", 10)?.hp, 140);
});
test("Damage reactions cap redirected damage and use the effective rank and Strength", () => {
  assert.equal(protection("flame barrier", 5)?.amount, 15);
  assert.equal(protection("flame barrier", 6)?.amount, 20);
  assert.equal(protection("energy absorption", 6)?.amount, 25);
  assert.equal(protection("enduring might", 8, 4)?.amount, 20);
  assert.equal(protection("scintillating safeguard", 10)?.amount, 14);
  assert.equal(protection("phase familiar", 10)?.amount, 23);
  assert.equal(protection("protector's sacrifice", 7)?.amount, 21);
});
test("Target level and size thresholds affect spells even when no save is rolled", () => {
  assert.equal(fatalAria(16, 400), "Death");
  assert.equal(fatalAria(17, 51), "0 HP and Dying 1");
  assert.equal(fatalAria(17, 50), "Death");
  assert.equal(fatalAria(19, 51), "50 damage");
  assert.equal(raiseCost(6, 0), 200);
  assert.equal(raiseCost(10, 20), 64000);
  assert.equal(foodServings(2, "Tiny"), 96);
  assert.equal(foodServings(4, "Small"), 48);
  assert.equal(foodServings(7, "Large"), 5);
  assert.equal(foodServings(10, "Huge"), 2);
});
test("Battle form statistics use the chosen rank, carry temporary HP and replace older forms", () => {
  const s = start();
  const dino = run(s, ...applySpell(s, "Dinosaur Form", 6));
  assert.equal(currentForm(dino)?.skill, 21);
  assert.equal(dino.temp, 20);
  const dragon = run(dino, ...applySpell(dino, "Dragon Form", 8));
  assert.equal(currentForm(dragon)?.ac, 21);
  assert.equal(dragon.temp, 15);
  assert.ok(!active(dragon, "Dinosaur Form"));
  const sacred = run(dragon, ...applySpell(dragon, "Sacred Form", 6));
  assert.equal(currentForm(sacred)?.skill, 23);
  assert.match(damageProfile(sacred).resistances ?? "", /physical 3/);
});
test("Composition failures keep the Focus Point while success and critical success improve the next song", () => {
  const s = start();
  s.spells.push({
    label: "Lingering Composition",
    source: "Bard · Focus",
    cost: "Focus Points",
    rank: 1,
  });
  s.pools = [
    { label: "Focus Points", max: 2, current: 1, recovery: "Refocus" },
  ];
  const index = s.spells.length - 1;
  const op: Op = { kind: "cast", index, performance: "Failure" };
  assert.equal(run(s, op).pools.at(-1)?.current, 1);
  assert.equal(
    run(s, { ...op, performance: "Success" }).pools.at(-1)?.current,
    0,
  );
  assert.equal(
    composition("lingering composition", "Critical success")?.rounds,
    4,
  );
  assert.equal(composition("fortissimo composition", "Success")?.bonus, 2);
  assert.equal(
    composition("fortissimo composition", "Critical failure")?.refund,
    true,
  );
});
test("Target limits change with heightening, mode and actual actions", () => {
  assert.deepEqual(spellLimits("heal", 2, 1), { range: "touch", targets: 1 });
  assert.deepEqual(spellLimits("harm", 2, 3), { area: "30-foot emanation" });
  assert.equal(spellLimits("thoughtful gift", 5, 3).miles, 1);
  assert.equal(spellLimits("thoughtful gift", 5, 1).feet, 500);
  assert.equal(spellLimits("resist energy", 7, 2).targets, 5);
  assert.equal(spellLimits("resist energy", 2, 2).targets, 1);
  assert.equal(spellLimits("shared invisibility", 5, 2).additional, 10);
  assert.equal(spellLimits("blazing bolt", 3, 3).targets, 3);
  assert.equal(spellLimits("force barrage", 5, 3).targets, 9);
  assert.equal(spellLimits("read aura", 6, 2).targets, undefined);
  assert.equal(spellLimits("web", 4, 2).area, "20-foot burst");
  assert.equal(spellLimits("grease", 3, 2, "Item").area, undefined);
  assert.equal(spellLimits("earthquake", 10, 2).feet, 2640);
  assert.deepEqual(checkLimits(spellLimits("fear", 3, 2), 30, 5), []);
  assert.equal(checkLimits(spellLimits("fear", 2, 2), 35, 2).length, 2);
  assert.equal(checkLimits(spellLimits("teleport", 7, 2), 1000, 4).length, 0);
  assert.equal(checkLimits(spellLimits("teleport", 6, 2), 101, 5).length, 2);
});
test("Cackle extends one spell only when due, at the cost of a focus point and no extra action", () => {
  const s = start();
  s.spells.push({
    label: "Cackle",
    source: "Witch · Focus",
    cost: "Focus Points",
    rank: 1,
  });
  s.pools = [
    { label: "Focus Points", current: 2, max: 2, recovery: "Refocus" },
  ];
  const cast: Op = {
    kind: "cast",
    index: s.spells.length - 1,
    sustain: "Summon Animal",
  };
  const t = run(
    s,
    ...applySpell(s, "Summon Animal", 2, undefined, undefined, false, true),
  );
  assert.throws(() => run(t, cast), /Sustain/);
  const next = run(t, { kind: "nextTurn" });
  const cackled = run(next, cast);
  assert.equal(cackled.turn?.actions, next.turn?.actions);
  assert.equal(active(cackled, "Summon Animal")?.until, next.time + 12);
  assert.equal(cackled.pools[0].current, 1);
  assert.throws(() => run(cackled, cast), /Sustain/);
  s.spells.at(-1)!.label = "Lingering Composition";
  assert.throws(() => run(s, cast), /Cackle/);
});
test("Fortissimo and Lingering affect only the chosen song and Rallying grants physical resistance", () => {
  const s = start();
  const happy = run(
    s,
    ...applySpell(s, "Courageous Anthem", 4, "Fortissimo · critical success"),
  );
  assert.equal(active(happy, "Courageous Anthem")?.adjustment?.amount, 3);
  assert.equal(strikes(happy)[0].attacks[0], 17);
  const held = run(
    s,
    ...applySpell(s, "Rallying Anthem", 5, "Lingering · success"),
  );
  assert.equal(active(held, "Rallying Anthem")?.until, s.time + 18);
  assert.match(damageProfile(held).resistances ?? "", /physical 2/);
  assert.equal(active(held, "Rallying Anthem")?.adjustment?.amount, 1);
});
test("Symphony removes the chosen source without suppression and protected debilitation can't be counteracted", () => {
  const s = run(start(), {
    kind: "condition",
    label: "Slowed",
    value: 1,
    seconds: 60,
    origin: "Slow",
    sourceRank: 3,
  });
  const op = spellChoices(s, "Symphony of the Unfettered Heart", 5)[0].op;
  if (op.kind !== "counteractCondition") assert.fail();
  assert.throws(() => run(s, { ...op, suppress: true }), /suppress/);
  assert.ok(!active(run(s, op), "Slowed"));
  const dead = run({ ...s, hp: 0 }, { kind: "raiseDead", rank: 6 });
  assert.throws(
    () =>
      run(dead, {
        kind: "counteractCondition",
        spell: "sure footing",
        rank: 8,
        label: "Clumsy",
        origin: "Raise Dead",
      }),
    /eligible/,
  );
});
test("Medusa's Wrath applies petrification saves only on a successful unarmed Strike", () => {
  const s = start();
  const t = run(s, ...applySpell(s, "Medusa's Wrath", 8, "Critical hit"));
  assert.equal(active(t, "Slowed")?.value, 2);
  assert.equal(active(t, "Slowed")?.repeat, "Turn end");
  const next = run(t, {
    kind: "repeatSave",
    origin: "Medusa's Wrath",
    grade: "Failure",
  });
  assert.ok(active(next, "Petrified"));
  assert.deepEqual(applySpell(s, "Medusa's Wrath", 8, "Miss"), []);
});
test("An area or attack can require a caster clock without giving that clock to the target", () => {
  assert.equal(casterDuration("spiritual armament", 5), 60);
  assert.equal(casterDuration("telekinetic hand", 1), 600);
  assert.equal(casterDuration("project image", 9), 600);
  assert.equal(casterDuration("fireball", 3), undefined);
  assert.equal(casterDuration("revival", 10), 60);
  assert.equal(spellSelfEffect("Spiritual Armament", 5), undefined);
  assert.equal(spellSelfEffect("Sanctuary", 1)?.seconds, 60);
});
test("Unlimited object spells survive daily preparations while ordinary versions end", () => {
  const s = start();
  const permanent = run(
    s,
    ...applySpell(s, "Lock", 2),
    ...applySpell(s, "Invisible Item", 7),
  );
  assert.equal(active(permanent, "Lock")?.until, null);
  assert.equal(active(permanent, "Invisible Item")?.until, null);
  const daily = run(
    s,
    ...applySpell(s, "Lock", 1),
    ...applySpell(s, "Invisible Item", 5),
  );
  const { effects } = daily;
  assert.equal(effects.find((e) => e.label === "Lock")?.until, null);
  dailyRecovery(daily, () => {});
  dailyRecovery(permanent, () => {});
  assert.ok(!active(daily, "Lock") && !active(daily, "Invisible Item"));
  assert.ok(active(permanent, "Lock") && active(permanent, "Invisible Item"));
});
test("Untamed Form uses the effective rank and requires a legal form", () => {
  const s = start();
  assert.equal(applySpell(s, "Untamed Form", 1, "Animal Form").length, 0);
  const pest = run(s, ...applySpell(s, "Untamed Form", 1, "Pest Form"));
  assert.equal(active(pest, "Pest Form")?.until, s.time + 600);
  const animal = run(
    pest,
    ...applySpell(pest, "Untamed Form", 3, "Animal Form"),
  );
  assert.equal(animal.temp, 10);
  assert.equal(currentForm(animal)?.ac, 17);
  assert.ok(!active(animal, "Pest Form"));
  assert.equal(spellGuide("Inner Upheaval", 9, 1, "Spirit")?.damage, "3d6");
  assert.equal(spellGuide("Inner Upheaval", 9, 1, "Spirit")?.type, "spirit");
  assert.ok(counteractGuide("Spell Riposte", 7));
});

test("Every legal cast has coherent targeting limits, costs, and Sustain duration", () => {
  const targeted = new Set(),
    continued = new Set();
  for (const { label, minimum, rank: base } of spellList) {
    const key = label.toLowerCase().replaceAll("’", "'");
    for (let rank = minimum || base || 1; rank <= 10; rank++) {
      const seconds = casterDuration(key, rank);
      if (seconds !== undefined) {
        assert.ok(seconds > 0 && seconds % 6 === 0, label);
        continued.add(label);
      }
      for (const mode of spellModes(key, rank) ?? [undefined]) {
        const preset = spellGuide(key, rank, 2, mode)!;
        for (const cost of preset.variable ?? [preset.actions]) {
          assert.equal(spellGuide(key, rank, cost, mode)?.actions, cost, label);
          const v = spellLimits(key, rank, cost, mode);
          if (Object.keys(v).length) targeted.add(label);
          const text = describeLimits(v);
          assert.equal(!!text, !!Object.keys(v).length, label);
          assert.doesNotMatch(text, /undefined|NaN|-[0-9]+-foot/, label);
          assert.ok(
            [v.feet, v.miles, v.range].filter((x) => x !== undefined).length <=
              1,
            label,
          );
          assert.ok((v.targets ?? 1) > 0 && (v.additional ?? 1) > 0, label);
          const reach = v.feet ?? v.miles;
          const count = v.targets ?? v.additional;
          assert.deepEqual(checkLimits(v, reach, count), [], label);
          if (reach !== undefined)
            assert.equal(checkLimits(v, reach + 1, count).length, 1, label);
          if (count !== undefined)
            assert.equal(checkLimits(v, reach, count + 1).length, 1, label);
        }
      }
    }
  }
  assert.equal(continued.size, 105);
  assert.equal(targeted.size, 561);
});
test("Spell use menus omit forms unavailable at a selected rank", () => {
  assert.deepEqual(spellModes("untamed form", 1), ["Pest Form"]);
  assert.deepEqual(spellModes("untamed form", 2), ["Pest Form", "Animal Form"]);
  assert.ok(spellModes("untamed form", 6)?.includes("Dragon Form"));
  assert.match(
    spellGuide("Disintegrate", 6, 2, "Object or force construct")?.hint ?? "",
    /No Fortitude save/,
  );
  assert.equal(barrier("wall of flesh", 7)?.hp, 85);
});

test("Revival remains in force after the shared HP run out, and early dismissal still ends life", () => {
  const s = run(
    { ...start(), hp: 0 },
    { kind: "raiseDead", rank: 10, revival: 57 },
  );
  const t = run(s, { kind: "damage", amount: 57 });
  assert.ok(active(t, "Revival"));
  assert.equal(healingLimit(t), 0);
  assert.throws(() => run(t, { kind: "heal", amount: 1 }), /Revival/);
  assert.throws(
    () => run(s, { kind: "temp", source: "Revival", amount: 5 }),
    /Revival/,
  );
  const ended = run(t, {
    kind: "condition",
    origin: "Revival",
    label: "Revival",
    seconds: 0,
    value: 0,
  });
  assert.equal(active(ended, "Unconscious")?.massive, true);
});
test("A later Raise Dead renews its protected week without duplicating conditions", () => {
  const s = run(
    { ...start(), hp: 0 },
    { kind: "raiseDead", rank: 6 },
    { kind: "advance", seconds: 60 },
  );
  const t = run({ ...s, hp: 0 }, { kind: "raiseDead", rank: 6 });
  assert.equal(t.effects.filter((e) => e.ritualLock).length, 3);
  assert.equal(active(t, "Clumsy")?.until, s.time + 604800);
});
