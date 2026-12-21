import { test } from "node:test";
import assert from "node:assert/strict";
import { stock, stockByName } from "../packages/content/gear.ts";
import {
  itemRules,
  itemOutcome,
} from "../packages/content/consumable-effects.ts";
import { degrees, rollRange } from "../packages/domain/dice.ts";
import {
  ammunitionWeapons,
  ammunitionSpells,
  deliveryAttack,
  applySupply,
  glueResult,
  injurySources,
  poisonSpent,
  itemCost,
  supplyResult,
} from "../packages/domain/supplies.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { frame } from "../packages/domain/model.ts";
import { talismans } from "../packages/content/talismans.ts";
import { snares } from "../packages/content/snares.ts";
import { oils } from "../packages/domain/oils.ts";
import { drinkProfile } from "../packages/domain/drinks.ts";
import { healingDice } from "../packages/content/guidance.ts";
import {
  thrownGuide,
  bombOutcome,
  throwBomb,
} from "../packages/domain/bombs.ts";
import { elixirProtection } from "../packages/domain/elixirs.ts";
const rule = (name: string) => itemRules.get(name)!;
test("Every consumable reaches one inventory workflow with a known effect or specific use", () => {
  const entries = stock.filter((x) => x.category === "Consumables");
  assert.equal(entries.length, 382);
  for (const { label } of entries) {
    assert.equal(
      [
        healingDice(label) || elixirProtection(label),
        drinkProfile(label),
        oils.has(label),
        snares.has(label),
        talismans.has(label),
        thrownGuide(label),
        itemRules.has(label),
      ].filter(Boolean).length,
      1,
      label,
    );
  }
  assert.equal(itemRules.size, 119);
  const s = rangerSample();
  for (const r of itemRules.values()) {
    assert.equal(stockByName.get(r.name)?.category, "Consumables", r.name);
    assert.doesNotMatch(r.hint, /NaN|undefined|null/);
    if (r.dice) assert.ok(rollRange(r.dice).max > 0);
    if (r.save) assert.ok(r.dc);
    const cost = itemCost(s, r);
    assert.ok(cost >= 0 && cost <= 3, r.name);
    const index =
      s.items.push({
        label: r.name,
        equipped: false,
        quantity: 1,
        category: "Consumables",
      }) - 1;
    const next = act(s, [
      { kind: "activity", cost, label: r.name },
      ...applySupply(s, r),
      { kind: "use", index },
    ]).state;
    frame.parse(next);
    assert.equal(next.items.length, index);
    if (r.duration) assert.deepEqual(applySupply(next, r), []);
    for (const grade of degrees) {
      const outcome = supplyResult(r, grade, "Success");
      assert.equal(outcome.grade, grade);
      if (r.basic)
        assert.equal(outcome.factor, [2, 1, 0.5, 0][degrees.indexOf(grade)]);
      if (r.result || r.poison) assert.ok(outcome.result);
      if (r.poison) assert.equal(!!outcome.stage, grade.endsWith("ailure"));
    }
    s.items.pop();
  }
  assert.equal(itemOutcome(rule("Candle")), undefined);
});
test("Special ammunition uses the loaded weapon, printed save and valid spell ranks", () => {
  const s = rangerSample();
  assert.deepEqual(ammunitionWeapons(s, rule("Climbing Bolt")), []);
  assert.equal(
    ammunitionWeapons(s, rule("Beacon Shot"))[0].attack.name,
    "Shortbow",
  );
  const storm = rule("Storm Arrow");
  assert.equal(ammunitionWeapons(s, storm)[0].dc, 25);
  s.items[0].runes!.push("Shock");
  const shot = ammunitionWeapons(s, storm)[0];
  assert.equal(shot.dc, 27);
  assert.ok(!shot.attack.components.some((p) => p.type === "electricity"));
  assert.ok(s.items[0].runes?.includes("Shock"));
  assert.equal(
    supplyResult(rule("Disintegration Bolt"), "Success", "Critical success")
      .factor,
    1,
  );
  assert.equal(
    supplyResult(
      rule("Disintegration Bolt"),
      "Critical failure",
      "Critical success",
    ).factor,
    2,
  );
  assert.match(
    supplyResult(rule("Freezing Ammunition"), "Critical failure").result!,
    /1 minute/,
  );
  s.spells = ["Fear", "Fireball", "Air Bubble", "Summon Animal"].map(
    (label, i) => ({
      label,
      source: "Test",
      cost: null,
      rank: i === 1 ? 3 : 1,
    }),
  );
  const magic = rule("Spellstrike Ammunition (Type II)");
  assert.deepEqual(
    ammunitionSpells(s, magic).map((x) => x.spell.label),
    ["Fear"],
  );
  assert.deepEqual(ammunitionSpells(s, storm), []);
  assert.equal(itemCost(s, magic), 3);
  assert.equal(itemCost(s, storm), 2);
});
test("An injury coating is distinct from the poison supply, survives a miss and is removed after contact or a critical miss", () => {
  const s = rangerSample(),
    venom = rule("Black Adder Venom");
  assert.equal(itemCost(s, venom), 2);
  s.progress!.feats.push({
    label: "Poison Weapon",
    level: 4,
    kind: "Class feat",
  });
  assert.equal(itemCost(s, venom), 1);
  assert.throws(() => applySupply(s, venom, "Fist"), /piercing/);
  const annotated = act(s, applySupply(s, venom, "Shortbow")).state;
  assert.throws(() => applySupply(annotated, venom, "Shortbow"), /existing/);
  assert.equal(injurySources(annotated, "Shortbow")[0].sourceDC, venom.dc);
  assert.deepEqual(poisonSpent(annotated, "Shortbow", "Failure"), []);
  assert.deepEqual(poisonSpent(annotated, "Shortbow"), []);
  for (const grade of degrees.filter((d) => d !== "Failure")) {
    const next = act(
      annotated,
      poisonSpent(annotated, "Shortbow", grade),
    ).state;
    assert.equal(injurySources(next, "Shortbow").length, 0);
  }
});
test("Glue applies no splash damage, and holy and unholy water gate opposite targets", () => {
  const s = rangerSample();
  const glue = rule("Glue Bomb (Greater)");
  assert.equal(deliveryAttack(s, glue)?.item, 2);
  assert.equal(deliveryAttack(s, rule("Oil"))?.item, 0);
  assert.equal(deliveryAttack(s, rule("Soap")), undefined);
  assert.equal(glueResult(glue, "Failure"), undefined);
  assert.match(glueResult(glue, "Success")!, /15 feet/);
  assert.match(glueResult(glue, "Critical success")!, /Immobilized/);
  const name = "Unholy Water",
    item = thrownGuide(name)!;
  assert.match(bombOutcome(item, "Success").note, /the holy trait/);
  const index =
    s.items.push({
      category: "Consumables",
      label: name,
      quantity: 1,
      equipped: true,
    }) - 1;
  assert.equal(
    act(s, throwBomb(s, index, "Success", false)).state.items.length,
    index,
  );
});
import {
  incomingSupply,
  itemSaves,
} from "../packages/content/consumable-effects.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { actionList } from "../packages/domain/play.ts";
import { active } from "../packages/domain/health.ts";
test("Incoming consumables use item defenses, saved DCs and forced movement riders", () => {
  const s = act(rangerSample(), [{ kind: "mode", mode: "Encounter" }]).state;
  for (const [name, g] of itemSaves) {
    assert.equal(incomingSupply(" " + name.toUpperCase() + " "), g);
    assert.ok(g.dc > 0 && g.defense !== "None");
    for (const degree of degrees) {
      const effects = g.effects?.(degree);
      if (effects?.length)
        frame.parse(
          act(
            s,
            effects.map((e) => ({ kind: "condition" as const, ...e })),
          ).state,
        );
    }
  }
  assert.equal(incomingSupply("Black Adder Venom"), undefined);
  assert.equal(incomingSupply("Frozen Lava of Barrowsiege")!.dc, 43);
  assert.equal(incomingSupply("Frozen Lava")!.damage, "5d6");
  const apply = (name: string) =>
    act(
      s,
      incomingSupply(name)!.effects!("Critical failure").map((e) => ({
        kind: "condition",
        ...e,
      })),
    ).state;
  assert.equal(
    strikes(apply("Storm Arrow"))[0].attacks[0],
    strikes(s)[0].attacks[0] - 2,
  );
  const fear = apply("Terrifying Ammunition");
  const held = act(fear, [{ kind: "nextTurn" }, { kind: "nextTurn" }]).state;
  assert.equal(active(held, "Frightened")?.value, 1);
  assert.ok(actionList(held).some((x) => x.name === "Calm down"));
  assert.throws(
    () => act(held, [{ kind: "activity", label: "Calm down", cost: 0 }]),
    /Spend an action/,
  );
  const calmed = act(held, [
    { kind: "activity", label: "Calm down", cost: 1 },
  ]).state;
  assert.equal(calmed.turn!.actions, 2);
  assert.equal(
    active(act(calmed, [{ kind: "nextTurn" }]).state, "Frightened"),
    undefined,
  );
});
