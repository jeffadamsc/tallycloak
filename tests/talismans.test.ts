import { test } from "node:test";
import assert from "node:assert/strict";
import { talismans } from "../packages/content/talismans.ts";
import { stockByName } from "../packages/content/gear.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { frame, type State } from "../packages/domain/model.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { active } from "../packages/domain/health.ts";
import { actionList, incomingCheck } from "../packages/domain/play.ts";
import { visibilityDC } from "../packages/domain/senses.ts";
import { saveOutcome } from "../packages/domain/save-benefits.ts";
import { fall } from "../packages/domain/environment.ts";
import { dailyRecovery } from "../packages/domain/recovery.ts";
import { degrees } from "../packages/domain/dice.ts";
import {
  accepts,
  affixCost,
  attached,
  talismanBlocked,
  talismanEffect,
  talismanGrade,
  talismanResult,
} from "../packages/domain/talismans.ts";
function supply(s: State, label: string, quantity = 1) {
  return (
    s.items.push({
      category: "Consumables",
      quantity,
      label,
      equipped: false,
    }) - 1
  );
}
function withTalisman(label: string) {
  const s = rangerSample();
  s.items.push({
    category: "Shields",
    label: "Steel shield",
    quantity: 1,
    equipped: true,
  });
  const index = s.items.findIndex((i) => accepts(s, i, label));
  assert.ok(index >= 0, label);
  s.items[index].equipped = true;
  const from = supply(s, label);
  const next = act(s, [{ kind: "affix", from, index }]).state;
  assert.equal(next.time, s.time + 600);
  return next;
}
function activate(s: State) {
  const [x] = attached(s);
  return act(s, [
    { kind: "discharge", index: x.index, label: x.label },
    ...talismanEffect(x, x.label.includes("Alloy Orb") ? "Silver" : undefined),
  ]).state;
}
test("All 53 talismans move from stock to a compatible item and can be recovered before use", () => {
  assert.equal(talismans.size, 53);
  for (const [label, rule] of talismans) {
    assert.ok(stockByName.get(label)?.source, label);
    const s = withTalisman(label);
    const [x] = attached(frame.parse(s));
    assert.equal(x.label, label);
    assert.equal(accepts(s, x.item, label), false);
    assert.equal(
      actionList(s).filter((a) => a.name === x.name || a.name === x.remove)
        .length,
      2,
    );
    const restored = act(s, [
      { kind: "affix", index: x.index, remove: label },
    ]).state;
    assert.equal(restored.items.at(-1)?.label, label);
    assert.equal(attached(restored).length, 0);
    if (!talismanBlocked(s, x)) {
      const next = activate(s);
      assert.equal(attached(next).length, 0);
      assert.throws(
        () => act(next, [{ kind: "discharge", index: x.index, label }]),
        /matching/,
      );
    } else assert.throws(() => activate(s), /Requires/);
    for (const grade of degrees) {
      const target = talismanResult(rule, grade);
      if (rule.save) assert.ok(target);
      assert.ok(talismanGrade(label, grade));
    }
  }
});
test("Affixation validates slots and stock and applies feat-based timing", () => {
  const s = rangerSample();
  const from = supply(s, "Potency Crystal", 2);
  assert.throws(
    () => act(s, [{ kind: "affix", index: 1, from }]),
    /compatible/,
  );
  assert.throws(() => act(s, [{ kind: "affix", index: 40, from }]), /carried/);
  assert.throws(
    () => act(s, [{ kind: "affix", index: 0, remove: "Iron Cube" }]),
    /matching/,
  );
  const next = act(s, [{ kind: "affix", index: 0, from }]).state;
  assert.throws(
    () => act(next, [{ kind: "dispose", index: 0, quantity: 1, mode: "drop" }]),
    /talisman/,
  );
  assert.equal(
    act(next, [{ kind: "affix", index: 0, remove: "Potency Crystal" }]).state
      .items[from].quantity,
    2,
  );
  assert.equal(accepts(next, next.items[0], "Dazing Coil"), false);
  next.progress!.feats.push({
    kind: "Class feat",
    level: 5,
    label: "Talismanic Sage",
  });
  assert.equal(accepts(next, next.items[0], "Dazing Coil"), true);
  next.progress!.feats.push({
    kind: "Skill feat",
    level: 5,
    label: "Rapid Affixture",
  });
  assert.equal(affixCost(next).seconds, 60);
  next.progress!.skills.Crafting = 4;
  assert.equal(affixCost(next).cost, 3);
  const encounter = act(s, [{ kind: "mode", mode: "Encounter" }]).state;
  assert.throws(
    () => act(encounter, [{ kind: "affix", index: 0, from }]),
    /encounter/,
  );
  const other = act(next, [
    { kind: "mode", mode: "Encounter" },
    { kind: "affix", index: 0, remove: "Potency Crystal" },
  ]).state;
  assert.equal(other.turn!.actions, 0);
});
test("Weapon damage, senses, reactions, saving throws and preparation consume each talisman at the correct time", () => {
  const s = withTalisman("Potency Crystal (Major)");
  const buff = activate(s);
  assert.equal(strikes(buff)[0].dice, 4);
  assert.equal(strikes(buff)[0].potency, 3);
  assert.deepEqual(buff.items[0].runes, s.items[0].runes);
  assert.equal(
    strikes(act(buff, [{ kind: "advance", seconds: 6 }]).state)[0].dice,
    strikes(s)[0].dice,
  );
  const bat = activate(withTalisman("Mummified Bat"));
  assert.equal(visibilityDC(bat, "Hidden"), 5);
  assert.equal(visibilityDC(bat, "Concealed"), 0);
  assert.equal(fall(activate(withTalisman("Jade Cat")), 30).damage, 5);
  const block = act(withTalisman("Swift Block Cabochon"), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  assert.equal(activate(block).turn!.reaction, false);
  const medallion = withTalisman("Iron Medallion");
  const check = (s: State) => incomingCheck(s, "Will", "fear", "").total!;
  assert.equal(check(activate(medallion)), check(medallion) + 2);
  assert.deepEqual(
    degrees.map((d) => saveOutcome(d, "Iron Medallion", false)),
    ["Failure", "Success", "Success", "Critical success"],
  );
  const repaired = withTalisman("Mending Lattice");
  const x = attached(repaired)[0];
  x.item.durability = { hardness: 3, max: 12, bt: 6 };
  x.item.hpLost = 2;
  assert.equal(activate(repaired).items[x.index].hpLost, undefined);
  x.item.equipped = false;
  assert.throws(() => activate(repaired), /Equip/);
  const press = act(withTalisman("Iron Cudgel"), [
    { kind: "mode", mode: "Encounter" },
  ]).state;
  assert.throws(() => activate(press), /Press/);
  const daily = activate(withTalisman("Flame Navette"));
  assert.ok(active(daily, "Used · Flame Navette"));
  daily.items[1].talismans = ["Flame Navette"];
  assert.throws(() => activate(daily), /today/);
  dailyRecovery(daily, () => {});
  assert.equal(active(daily, "Used · Flame Navette"), undefined);
});
test("Duplicate affixed weapons keep separate activation and recovery choices", () => {
  const s = withTalisman("Viper's Fang");
  const first = attached(s)[0];
  s.items.push(structuredClone(first.item));
  s.progress!.feats.push({
    label: "Reactive Strike",
    kind: "Class feat",
    level: 1,
  });
  const [one, two] = attached(s);
  assert.equal(one.cost, 0);
  assert.notEqual(one.name, two.name);
  assert.ok(two.name.endsWith("#" + s.items.length));
  two.item.location = "Storage";
  assert.equal(attached(s).length, 1);
  one.item.label = "Unknown knife";
  delete one.item.stockId;
  assert.match(talismanBlocked(s, one)!, /master weapon/);
  assert.equal(
    accepts(s, { ...one.item, talismans: undefined }, "Viper's Fang"),
    true,
  );
  assert.equal(
    accepts(
      s,
      { ...one.item, label: "Longbow", talismans: undefined },
      "Viper's Fang",
    ),
    false,
  );
  assert.throws(
    () => act(s, [{ kind: "affix", index: one.index }]),
    /open talisman slot/,
  );
  one.item.talismans = ["Unknown charm"];
  assert.deepEqual(attached(s), []);
  assert.throws(
    () =>
      act(s, [{ kind: "affix", index: one.index, remove: "Unknown charm" }]),
    /Unknown talisman/,
  );
});
test("Quick Fix changes from one minute to three actions at level twelve", () => {
  const s = rangerSample();
  s.progress!.feats.push({ kind: "Class feat", label: "Quick Fix", level: 8 });
  s.build.level = 11;
  assert.equal(affixCost(s).seconds, 60);
  s.build.level = 12;
  assert.equal(affixCost(s).cost, 3);
});
test("Tiger Menuki grants Sweep and Forceful only on the attached weapon", () => {
  const s = withTalisman("Tiger Menuki");
  const item = attached(s)[0];
  const activated = activate(s);
  const attack = (state: State) =>
    strikes(state, false, { sweep: true, priorAttacks: 2 }).find(
      (w) => w.itemIndex === item.index,
    )!;
  assert.equal(attack(activated).attacks[0], attack(s).attacks[0] + 1);
  assert.ok(
    attack(activated).damageMods.applied.some(
      (m) => m.source === "Forceful" && m.value === attack(s).dice * 2,
    ),
  );
  const ended = act(activated, [{ kind: "advance", seconds: 60 }]).state;
  assert.deepEqual(attack(ended).attacks, attack(s).attacks);
});
