import { test } from "node:test";
import assert from "node:assert/strict";
import { stock } from "../packages/content/gear.ts";
import {
  bombGuide,
  bombOutcome,
  bombAttack,
  throwBomb,
} from "../packages/domain/bombs.ts";
import { act, stats } from "../packages/domain/engine.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { degrees } from "../packages/domain/dice.ts";
const fire = bombGuide("Alchemist's fire (moderate)")!;
test("Every bomb tier separates hit, splash, persistent damage and nearby targets", () => {
  const bombs = stock.filter((item) => bombGuide(item.label));
  assert.equal(bombs.length, 35);
  assert.equal(bombGuide("Alchemist’s fire"), undefined);
  for (const b of bombs) {
    const bomb = bombGuide(b.label)!;
    const crystal = b.label.startsWith("Crystal Shards");
    const base = crystal
      ? [0, 4, 12, 18].indexOf(b.level) + 1
      : [1, 3, 11, 17].indexOf(b.level) + 1;
    const tier = base + (crystal ? 2 : 0);
    assert.equal(bomb.splash, tier);
    assert.equal(bomb.bonus, base - 1);
    const results = degrees.map((g) => bombOutcome(bomb, g));
    assert.deepEqual(
      results.map((r) => r.splash),
      [0, tier, tier, tier],
    );
    assert.deepEqual(
      results.map((r) => r.nearby),
      [0, 0, tier, tier],
    );
    assert.deepEqual(
      results.map((r) => r.factor),
      [0, 0, 1, 2],
    );
    for (const r of results.slice(0, 2)) assert.ok(!r.effect && !r.persistent);
  }
  assert.equal(fire.direct, "2d8");
  assert.deepEqual(bombOutcome(fire, "Critical success").persistent, {
    label: "fire",
    formula: "4",
  });
  const acid = bombGuide("Acid flask (greater)")!;
  assert.equal(acid.direct, "1");
  assert.deepEqual(bombOutcome(acid, "Critical success").persistent, {
    label: "acid",
    formula: "6d6",
  });
  assert.equal(
    bombOutcome(acid, "Critical success", true).persistent?.formula,
    "3d6",
  );
  assert.equal(
    bombOutcome(bombGuide("Bottled lightning (major)")!, "Success").effect
      ?.label,
    "Off-guard",
  );
  for (const [i, grade] of [
    "lesser",
    "moderate",
    "greater",
    "major",
  ].entries()) {
    const frost = bombOutcome(
      bombGuide("Frost vial (" + grade + ")")!,
      "Success",
    ).effect!;
    const slowed = act(sample, [{ kind: "condition", ...frost }]).state;
    assert.equal(
      stats(slowed, "Speed").total,
      stats(sample, "Speed").total! - [5, 10, 10, 15][i],
    );
    const stone = bombGuide("Blasting stone (" + grade + ")")!;
    assert.equal(stone.dc, [17, 20, 28, 36][i]);
    assert.deepEqual(stone, bombGuide("Thunderstone (" + grade + ")"));
  }
});
test("Bomb Strikes consume one item even on a miss and use Dexterity, martial training and multiple attack penalty", () => {
  const s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  const index =
    s.items.push({
      category: "Consumables",
      label: fire.label,
      quantity: 2,
      equipped: false,
    }) - 1;
  const b = bombAttack(s, fire);
  assert.equal(b.modifier, s.progress!.attributes.Dex + s.build.level + 4 + 1);
  assert.equal(b.range, 20);
  assert.equal(b.direct, "2d8");
  const result = act(s, throwBomb(s, index, "Failure", true)).state;
  assert.equal(result.items[index].quantity, 1);
  assert.equal(result.turn!.attacks, 1);
  assert.equal(result.turn!.actions, 1);
  assert.equal(bombAttack(result, fire).modifier, b.modifier! - 5);
  assert.throws(
    () => act(result, throwBomb(result, index, "Success", true)),
    /actions/,
  );
  result.progress!.feats.push(
    ...["Quick Bomber", "Far Lobber"].map((label) => ({
      label,
      kind: "Class feat",
      level: 1,
    })),
  );
  assert.equal(bombAttack(result, fire).range, 30);
  const used = act(
    result,
    throwBomb(result, index, "Critical failure", true),
  ).state;
  assert.equal(used.turn!.actions, 0);
  assert.equal(used.turn!.attacks, 2);
  assert.ok(!used.items[index]?.quantity);
  assert.equal(bombAttack(used, fire).modifier, b.modifier! - 10);
  assert.equal(bombAttack(sample, fire).modifier, null);
  assert.throws(() => throwBomb(sample, 999, "Failure", false), /bomb/);
});
test("Alchemist bomb proficiency scales without adding Strength or runes", () => {
  const s = rangerSample();
  s.build.role = "Alchemist";
  for (const [level, trained] of [
    [1, 3],
    [7, 11],
    [13, 17],
    [15, 21],
  ]) {
    s.build.level = level;
    const b = bombAttack(s, fire);
    assert.equal(b.trained, trained);
    assert.equal(
      b.direct,
      level < 13 ? "2d8" : level === 13 ? "2d8 + 2" : "2d8 + 3",
    );
  }
});

test("Bomber choices change only the splash portion and radius at the correct levels", () => {
  const s = rangerSample();
  s.build.role = "Alchemist";
  s.progress!.path = "Bomber";
  s.progress!.attributes.Int = 4;
  const i =
    s.items.push({
      category: "Consumables",
      label: fire.label,
      equipped: false,
      quantity: 2,
    }) - 1;
  const options = (level: number) => {
    s.build.level = level;
    return bombAttack(s, fire).splashOptions;
  };
  assert.deepEqual(
    options(4).map((x) => x.radius),
    [5, 0],
  );
  assert.equal(options(4)[0].amount, 2);
  assert.equal(options(5)[0].amount, 4);
  assert.deepEqual(
    options(5).map((x) => x.amount),
    [4, 4, 2, 2],
  );
  assert.ok(options(13).some((x) => x.radius === 10 && x.amount === 4));
  s.progress!.feats.push({
    level: 10,
    label: "Expanded Splash",
    kind: "Class feat",
  });
  assert.ok(!options(10).some((x) => x.radius === 15));
  const modes = options(13);
  const expanded = modes.findIndex((x) => x.radius === 15 && x.amount === 8);
  assert.ok(expanded !== -1);
  const result = bombOutcome(fire, "Critical success", false, modes[expanded]);
  assert.equal(result.splash, 8);
  assert.equal(result.persistent!.formula, "4");
  assert.equal(bombOutcome(fire, "Success", false, modes[1]).nearby, 0);
  const action = throwBomb(s, i, "Success", false, expanded)[0];
  assert.ok(
    action.kind === "activity" &&
      action.detail?.includes("8 fire splash within 15 feet"),
  );
  assert.throws(() => throwBomb(s, i, "Failure", false, 500), /splash/);
  s.effects.push({ label: "Restrained", value: 1, until: null });
  assert.throws(() => throwBomb(s, i, "Failure", false), /Escape/);
});

test("Holy water is simple, does spirit splash, and doesn't use alchemical feats", async () => {
  const { thrownGuide } = await import("../packages/domain/bombs.ts");
  const b = thrownGuide("Holy water")!;
  const s = rangerSample();
  s.build.role = "Alchemist";
  s.progress!.path = "Bomber";
  s.progress!.feats.push(
    ...["Far Lobber", "Quick Bomber"].map((label) => ({
      label,
      kind: "Class feat",
      level: 1,
    })),
  );
  const attack = bombAttack(s, b, true);
  assert.equal(attack.range, 20);
  assert.equal(attack.cost, 2);
  assert.equal(attack.splashOptions.length, 1);
  assert.equal(attack.direct, "1d6");
  assert.equal(b.type, "spirit");
  assert.equal(bombOutcome(b, "Failure").splash, 1);
  assert.match(bombOutcome(b, "Success").note, /unholy/);
  const index =
    s.items.push({
      category: "Consumables",
      label: "Holy water",
      equipped: false,
      quantity: 1,
    }) - 1;
  assert.ok(
    !act(s, throwBomb(s, index, "Success", true)).state.items[index]?.quantity,
  );
});

import { secondClass } from "../packages/domain/planner.ts";
test("A second class can grant Bomber options and automatic potency replaces item potency", () => {
  const s = rangerSample();
  const p = s.progress!;
  p.origin!.dual = secondClass("Alchemist", "Bomber");
  p.attributes.Int = 4;
  p.origin!.automaticBonus = true;
  const base = bombAttack(s, fire);
  assert.ok(base.splashOptions.length > 1);
  assert.equal(
    bombAttack(s, bombGuide("Alchemist’s fire (major)")!).modifier,
    base.modifier,
  );
  s.effects.push({
    label: "Weakened strike",
    value: 1,
    until: null,
    adjustment: { targets: ["Strike damage"], amount: -1, type: "status" },
  });
  assert.equal(bombAttack(s, fire).direct, "2d8 − 1");
});
test("Additional bomb families separate poison, bleed, fear and vitality effects", () => {
  assert.equal(
    bombOutcome(bombGuide("Blight Bomb (Greater)")!, "Critical success")
      .persistent?.formula,
    "6d4",
  );
  assert.equal(
    bombOutcome(bombGuide("Crystal Shards (Moderate)")!, "Success").persistent
      ?.label,
    "bleed",
  );
  assert.equal(
    bombOutcome(bombGuide("Ghost Charge (Major)")!, "Success").effect?.value,
    2,
  );
  assert.equal(
    bombOutcome(bombGuide("Dread Ampoule (Lesser)")!, "Critical success").effect
      ?.label,
    "Frightened",
  );
});
