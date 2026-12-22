import { test } from "node:test";
import assert from "node:assert/strict";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
import { act, penalties } from "../packages/domain/engine.ts";
import {
  quote,
  returns,
  heldBulk,
  carryLimits,
} from "../packages/domain/market.ts";
import { durability } from "../packages/domain/durability.ts";
import { strikes } from "../packages/domain/strikes.ts";
const make = () => createHero(recommend({ name: "Gear", role: "Fighter" }));
const line = { id: "Longsword", mode: "list", quantity: 1 } as const;
test("Size scales carry limits, gear price and Bulk including light and negligible gear", () => {
  const s = make();
  const n = s.progress!.attributes.Str;
  const base = carryLimits(s);
  assert.equal(base.threshold, 5 + n);
  const buff = act(s, [
    { kind: "condition", label: "Ant Haul", seconds: 600, value: 1 },
  ]).state;
  assert.deepEqual(carryLimits(buff), { threshold: 8 + n, maximum: 16 + n });
  buff.effects[0].label = "Cognitive Mutagen (Lesser)";
  assert.deepEqual(carryLimits(buff), { threshold: 3 + n, maximum: 6 + n });
  s.wallet = { pp: 0, gp: 0, sp: 0, cp: 0 };
  for (const [size, factor, light, negligible] of [
    ["Tiny", 0.5, 0, 0],
    ["Large", 2, 10, 1],
    ["Huge", 4, 20, 10],
    ["Gargantuan", 8, 40, 20],
  ] as const) {
    const big = quote({ ...line, size });
    assert.equal(big.cost, Math.max(1, factor) * 100);
    assert.equal(big.item.bulk, size === "Tiny" ? 1 : 10 * factor);
    for (const [bulk, expected] of [
      [0, negligible],
      [1, light],
    ])
      assert.equal(
        quote({
          ...line,
          size,
          entry: { category: "Other", pack: 1, price: 0, bulk },
        }).item.bulk,
        expected,
      );
    s.profile = { size };
    assert.equal(carryLimits(s).threshold, Math.floor((5 + n) * factor));
    s.items = [
      { ...big.item, bulk: light },
      { ...big.item, bulk: negligible },
    ];
    assert.equal(heldBulk(s).light, size === "Tiny" ? 2 : 1);
  }
});
test("Shoddy quality affects sale, durability, checks and AC, Junk Tinker exempts only personal work", () => {
  const s = make();
  const shield = quote({ ...line, id: "Steel shield", quality: "shoddy" });
  assert.equal(shield.cost, 100);
  assert.deepEqual(durability(shield.item), {
    hardness: 5,
    max: 10,
    hp: 10,
    bt: 5,
  });
  assert.throws(() => returns(shield.item, 1, "custom", 1), /shoddy/i);
  assert.equal(returns(shield.item, 1, "drop"), 0);
  const weapon = quote({ ...line, quality: "shoddy" }).item;
  const armor = quote({ ...line, id: "Leather armor", quality: "shoddy" }).item;
  s.items = [weapon, armor];
  weapon.equipped = armor.equipped = true;
  assert.equal(penalties(s, "Dex", "AC").total, -2);
  const attack = () =>
    strikes(s).find((x) => x.name === "Longsword")!.attacks[0];
  const before = attack();
  s.progress!.feats.push({ label: "Junk Tinker", kind: "Ancestry", level: 1 });
  assert.equal(attack(), before);
  weapon.quality = "junk";
  assert.equal(attack(), before + 2);
  const large = quote({ ...line, id: "Leather armor", size: "Large" }).item;
  s.items = [large];
  assert.throws(() => act(s, [{ kind: "equip", index: 0 }]), /size/);
});
