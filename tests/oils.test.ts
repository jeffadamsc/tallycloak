import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats } from "../packages/domain/engine.ts";
import { frame, type State } from "../packages/domain/model.ts";
import { heldBulk } from "../packages/domain/market.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { contextualDrink } from "../packages/domain/drinks.ts";
import { active } from "../packages/domain/health.ts";
import { stockByName } from "../packages/content/gear.ts";
import { rollRange } from "../packages/domain/dice.ts";
import {
  oils,
  oilEffect,
  oilTarget,
  keenResult,
} from "../packages/domain/oils.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
function apply(s: State, label: string, index?: number) {
  const original = structuredClone(s);
  const source =
    original.items.push({
      label,
      equipped: false,
      quantity: 1,
      category: "Consumables",
    }) - 1;
  return act(original, [
    { kind: "activity", cost: 1, label },
    ...oilEffect(s, label, index),
    { kind: "use", index: source },
  ]).state;
}
test("Every local oil has a specific application. Applying spends a dose and one action", () => {
  const s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  s.items.push({
    label: "Buckler",
    quantity: 1,
    equipped: true,
    category: "Shields",
    bulk: 1,
    hpLost: 2,
  });
  assert.equal(oils.size, 24);
  for (const [name, rule] of oils) {
    assert.ok(stockByName.has(name), name);
    const target = rule.slot
      ? s.items.findIndex((x) => oilTarget(x, name))
      : undefined;
    if (rule.slot) assert.notEqual(target, -1, name);
    if (rule.heal) assert.ok(rollRange(rule.heal).min > 0);
    const result = apply(s, name, target);
    frame.parse(result);
    assert.equal(result.items.length, s.items.length);
    assert.equal(result.turn!.actions, 2);
    if (name === "Oil of Mending")
      assert.equal(result.items.at(-1)!.hpLost, undefined);
  }
});
test("Armor, weapon and Bulk effects stack only once and release their modifiers on expiry", () => {
  const s = rangerSample();
  const name = "Oil of Potency (Major)";
  const weapon = apply(s, name, 0);
  assert.equal(strikes(weapon)[0].dice, 4);
  assert.equal(strikes(weapon)[0].potency, 3);
  assert.throws(() => apply(weapon, name, 0), /No change/);
  assert.equal(
    strikes(
      apply(act(weapon, [{ kind: "advance", seconds: 6 }]).state, name, 0),
    )[0].potency,
    3,
  );
  const armor = apply(s, name, 1);
  for (const stat of ["AC", "Will", "Fortitude", "Reflex"] as const) {
    assert.equal(
      stats(armor, stat).total,
      stats(s, stat).total! + (stat === "AC" ? 2 : 3),
      stat,
    );
    assert.equal(
      stats(act(armor, [{ kind: "advance", seconds: 60 }]).state, stat).total,
      stats(s, stat).total,
    );
  }
  assert.equal(
    stats(apply(s, "Shielding Salve"), "AC").total,
    stats(s, "AC").total! + 1,
  );
  assert.equal(
    contextualDrink(apply(s, "Tricky Liniment", 1), "Escape", "Acrobatics")[0]
      .value,
    2,
  );
  assert.equal(
    contextualDrink(
      { ...s, effects: [{ label: "Sneaky Key", value: 1, until: null }] },
      "Pick a Lock",
      "Thievery",
    )[0].value,
    1,
  );
  const light = apply(s, "Oil of Weightlessness", 0);
  assert.equal(heldBulk(s).light - heldBulk(light).light, s.items[0].bulk);
  assert.equal(
    heldBulk(act(light, [{ kind: "advance", seconds: 3600 }]).state).light,
    heldBulk(s).light,
  );
  assert.throws(() => oilEffect(s, name), /eligible/);
  assert.equal(
    oilTarget({ ...s.items[0], bulk: 25 }, "Oil of Weightlessness (Greater)"),
    false,
  );
  assert.equal(oilTarget(s.items[0], "Oil of Keen Edges"), false);
  assert.equal(
    oilTarget({ ...s.items[0], stockId: "Club" }, "Oil of Keen Edges"),
    false,
  );
  assert.equal(oilTarget(s.items[0], "unknown"), false);
  const dagger = s.items.findIndex((x) => x.label === "Dagger");
  s.items[dagger].equipped = true;
  const keen = apply(s, "Oil of Keen Edges", dagger);
  assert.ok(active(keen, "Oil of Keen Edges · Dagger"));
  assert.ok(strikes(keen).find((x) => x.itemIndex === dagger)?.keen);
  assert.equal(keenResult("Success", 19, true), "Critical success");
  assert.equal(keenResult("Failure", 19, true), "Failure");
  assert.equal(keenResult("Success", 18, true), "Success");
  assert.equal(keenResult("Success", 19, false), "Success");
});
test("Oil eligibility uses carried Bulk, staff damage type, runes and base weapon identity", () => {
  const gear: State["items"][number] = {
    label: "Custom armor",
    category: "Armor",
    bulk: 5,
    quantity: 1,
    equipped: false,
    hpLost: 2,
    durability: { max: 10, bt: 5, hardness: 2 },
  };
  assert.equal(oilTarget(gear, "Oil of Mending"), false);
  gear.equipped = true;
  assert.equal(oilTarget(gear, "Oil of Mending"), true);
  gear.runes = ["Striking"];
  assert.equal(oilTarget(gear, "Oil of Mending"), false);
  const staff: State["items"][number] = {
    ...gear,
    category: "Staves",
    label: "Staff of Fire",
  };
  assert.equal(oilTarget(staff, "Oil of Keen Edges"), false);
  assert.equal(
    oilTarget(
      { ...gear, category: "Weapons", label: "Dagger" },
      "Oil of Keen Edges",
    ),
    true,
  );
});
