import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act } from "../packages/domain/engine.ts";
import { amount, spend } from "../packages/domain/market.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
test("coins keep denominations, make change and conserve copper", () => {
  const wallet = { pp: 1, gp: 1, sp: 0, cp: 1 };
  assert.deepEqual(spend(wallet, 32), { pp: 1, gp: 0, sp: 6, cp: 9 });
  for (let i = 0; i <= 1101; i++)
    assert.equal(amount(spend(wallet, i)), 1101 - i);
  assert.throws(() => spend(wallet, 1102));
  assert.deepEqual(
    readBuild(JSON.stringify({ name: "Test", level: 1, money: wallet })).state
      .wallet,
    wallet,
  );
});
test("buying and selling use the list value and cannot overdraft", () => {
  const state = act(sample, [
    { kind: "shop", lines: [{ id: "Longsword", quantity: 2, mode: "list" }] },
  ]).state;
  assert.equal(state.copper, sample.copper - 200);
  const index = state.items.length - 1;
  assert.equal(
    act(state, [{ kind: "dispose", index, quantity: 1, mode: "standard" }])
      .state.copper,
    state.copper + 50,
  );
  assert.throws(() =>
    act(state, [{ kind: "dispose", index, quantity: 3, mode: "standard" }]),
  );
  assert.throws(() =>
    act(sample, [
      {
        kind: "shop",
        lines: [
          { id: "Longsword", quantity: 1, mode: "list" },
          { id: "Full plate", quantity: 2, mode: "list" },
        ],
      },
    ]),
  );
});

import { quote, heldBulk } from "../packages/domain/market.ts";
import { stock, stockByName } from "../packages/content/gear.ts";
test("zero-indexed transactions consume the last unit and remove it from the inventory", () => {
  const empty = { ...sample, items: [] };
  const bought = act(empty, [
    { kind: "shop", lines: [{ id: "Torch", quantity: 1, mode: "list" }] },
  ]).state;
  assert.equal(act(bought, [{ kind: "use", index: 0 }]).state.items.length, 0);
  const sold = act(bought, [
    { kind: "dispose", index: 0, quantity: 1, mode: "full" },
  ]).state;
  assert.equal(sold.copper, empty.copper);
  assert.deepEqual(sold.items, []);
});
test("cart totals use the correct material grade, carried Bulk, ammunition lot and compatible runes", () => {
  const line = {
    id: "Longsword",
    material: "Silver · low",
    mode: "list" as const,
    quantity: 1,
  };
  assert.equal(
    quote({ ...line, runes: ["Weapon potency +1", "Striking"] }).cost,
    14400,
  );
  assert.equal(quote({ ...line, id: "Arrows" }).cost, 4000);
  assert.equal(quote({ ...line, id: "Breastplate" }).cost, 18200);
  assert.equal(quote({ ...line, id: "Steel shield" }).cost, 3400);
  assert.throws(() => quote({ ...line, id: "Torch" }));
  assert.throws(() => quote({ ...line, runes: ["Armor potency +1"] }));
  assert.throws(() =>
    quote({ ...line, runes: ["Weapon potency +2", "Weapon potency +1"] }),
  );
  assert.equal(stock.length, stockByName.size);
});
test("rune upgrades charge only the difference and free or discounted purchases keep list value", () => {
  const rich = act({ ...sample, items: [] }, [
    { kind: "wallet", action: "set", coins: { pp: 100, gp: 0, sp: 0, cp: 0 } },
  ]).state;
  const sword = act(rich, [
    {
      kind: "shop",
      lines: [
        {
          id: "Longsword",
          mode: "half",
          quantity: 1,
          runes: ["Weapon potency +1"],
        },
      ],
    },
  ]).state;
  assert.equal(sword.copper, 98200);
  const changed = act(sword, [
    { kind: "etch", index: 0, rune: "Weapon potency +2", mode: "buy" },
  ]).state;
  assert.equal(changed.copper, 8200);
  assert.equal(changed.items[0].price, 93600);
  assert.deepEqual(changed.items[0].runes, ["Weapon potency +2"]);
  assert.throws(() =>
    act(changed, [
      { kind: "etch", index: 0, rune: "Weapon potency +1", mode: "free" },
    ]),
  );
});
test("bulk uses physical coin count, raw materials sell at full value and services stay out of inventory", () => {
  const state = act({ ...sample, items: [] }, [
    { kind: "wallet", action: "set", coins: { pp: 0, gp: 0, sp: 0, cp: 1000 } },
    {
      kind: "shop",
      lines: [{ id: "Silver chunk", mode: "free", quantity: 1 }],
    },
  ]).state;
  assert.equal(heldBulk(state).light, 11);
  const after = act(state, [
    { kind: "dispose", index: 0, mode: "standard", quantity: 1 },
    { kind: "shop", lines: [{ id: "Meal (poor)", quantity: 1, mode: "list" }] },
  ]).state;
  assert.equal(after.copper, 1999);
  assert.deepEqual(after.items, []);
  assert.throws(() =>
    act(after, [
      {
        kind: "wallet",
        action: "exchange",
        coins: { pp: 2, gp: 0, sp: 0, cp: 0 },
      },
    ]),
  );
});
test("import recognizes equipment names and leaves unknown material prices for review", () => {
  const result = readBuild(
    JSON.stringify({
      name: "Mira",
      level: 5,
      abilities: { str: 19 },
      weapons: [
        { name: "LONGSWORD", pot: 1, str: "striking" },
        { name: "Dagger", mat: "custom", runes: ["unlisted rune"] },
      ],
    }),
  );
  assert.equal(result.state.items[0].price, 10100);
  assert.deepEqual(result.state.items[0].runes, [
    "Weapon potency +1",
    "Striking",
  ]);
  assert.equal(result.state.items[1].price, undefined);
  assert.ok(result.warnings.some((w) => w.includes("Dagger")));
  assert.deepEqual(result.state.candidate?.partial, ["Str"]);
});
test("property runes use potency slots and affect equipped bonuses", async () => {
  const { assemble, recommend } = await import("../packages/domain/planner.ts");
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { skillCheck } = await import("../packages/domain/engine.ts");
  const s = assemble(recommend({ name: "Armed" }), []);
  const line = { id: "Longsword", mode: "free" as const, quantity: 1 };
  assert.throws(() => quote({ ...line, runes: ["Flaming"] }), /potency/);
  assert.throws(
    () => quote({ ...line, runes: ["Weapon potency +1", "Flaming", "Shock"] }),
    /potency/,
  );
  const sword = {
    ...line,
    runes: ["Weapon potency +1", "Striking", "Flaming"],
  };
  const armor = {
    ...line,
    id: "Leather armor",
    runes: ["Armor potency +1", "Shadow"],
  };
  const state = act(s, [
    { kind: "shop", lines: [sword, armor] },
    { kind: "equip", index: 0 },
    { kind: "equip", index: 1 },
  ]).state;
  assert.match(strikes(state)[0].damage, /1d6 fire/);
  assert.equal(
    skillCheck(state, "Stealth")!.total,
    skillCheck(s, "Stealth")!.total,
  );
  const invested = act(state, [
    {
      kind: "manage",
      index: 1,
      category: "Armor",
      location: "Carried",
      label: "Leather armor",
      notes: "",
      invested: true,
    },
  ]).state;
  assert.equal(
    skillCheck(invested, "Stealth")!.total,
    skillCheck(s, "Stealth")!.total + 1,
  );
  assert.throws(
    () => act(state, [{ kind: "etch", index: 0, rune: "Frost", mode: "free" }]),
    /potency/,
  );
});
test("worn backpacks reduce Bulk only up to their limit and fail on overflow", () => {
  const s = act({ ...sample, items: [] }, [
    {
      kind: "shop",
      lines: [
        { id: "Backpack", quantity: 1, mode: "free" },
        { id: "Longsword", quantity: 4, mode: "free" },
      ],
    },
    { kind: "equip", index: 0 },
  ]).state;
  const edit = {
    kind: "manage" as const,
    index: 1,
    category: "Weapons" as const,
    location: "Backpack",
    label: "Longsword",
    notes: "",
    invested: false,
  };
  const packed = act(s, [edit]).state;
  assert.equal(heldBulk(packed).light, heldBulk(s).light - 20);
  assert.throws(() => act(packed, [{ ...edit, bulk: 15 }]), /capacity/);
});
test("wands require a valid rank and refresh only with daily preparation", () => {
  const line = {
    id: "Magic wand · rank 1",
    mode: "free" as const,
    quantity: 1,
    description: "Heal",
  };
  assert.throws(() => quote({ ...line, description: "Fireball" }), /rank/);
  const wand = { kind: "wand" as const, index: 0 };
  const s = act({ ...sample, items: [] }, [
    { kind: "shop", lines: [line] },
    wand,
  ]).state;
  assert.throws(() => act(s, [wand]), /expended/);
  const ready = act(s, [
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  ]).state;
  assert.equal(ready.items[0].spent, undefined);
});

test("nested containers count contents once, enforce outer capacity and reject cycles", () => {
  const stock = (id: string) => ({ id, quantity: 1, mode: "free" as const });
  const base = act({ ...sample, items: [] }, [
    {
      kind: "shop",
      lines: [
        stock("Backpack"),
        stock("Adventurer’s pack"),
        stock("Longsword"),
      ],
    },
    { kind: "equip", index: 0 },
  ]).state;
  function move(index: number, location: string) {
    const x = base.items[index];
    return {
      kind: "manage" as const,
      index,
      location,
      label: x.label,
      category: x.category!,
      notes: "",
      invested: false,
    };
  }
  const nested = act(base, [
    move(1, "Backpack"),
    move(2, "Adventurer’s pack"),
  ]).state;
  assert.throws(
    () =>
      act(nested, [{ kind: "dispose", index: 0, mode: "drop", quantity: 1 }]),
    /Empty this container/,
  );
  const bags = heldBulk(nested).storage;
  assert.equal(bags[0].used, base.items[1].bulk! + 10);
  assert.equal(bags[1].used, 10);
  assert.equal(
    heldBulk(nested).light,
    heldBulk(base).light - Math.min(bags[0].used, 20),
  );
  assert.throws(
    () => act(nested, [move(0, "Adventurer’s pack")]),
    /cycle|itself/,
  );
  assert.throws(
    () => act(nested, [{ ...move(2, "Adventurer’s pack"), bulk: 40 }]),
    /capacity/,
  );
});

test("Broken gear cannot be equipped, consumed or etched, and sales without list prices require an explicit total", async () => {
  const { returns } = await import("../packages/domain/market.ts");
  const item = {
    label: "Knife",
    quantity: 1,
    equipped: false,
    durability: { hardness: 4, max: 10, bt: 5 },
    hpLost: 5,
  };
  const s = { ...sample, items: [item] };
  assert.throws(() => act(s, [{ kind: "equip", index: 0 }]), /Repair/);
  assert.throws(() => act(s, [{ kind: "use", index: 0 }]), /Repair/);
  assert.throws(
    () =>
      act(s, [
        { kind: "etch", index: 0, rune: "Weapon potency +1", mode: "free" },
      ]),
    /Repair/,
  );
  assert.equal(returns(item, 1, "custom", 14), 14);
  assert.throws(() => returns(item, 1, "custom"), /total/);
  assert.throws(
    () => returns({ ...item, hpLost: 1 }, 1, "standard"),
    /list value/,
  );
  assert.throws(
    () => returns({ ...item, hpLost: 1, broken: true }, 1, "full"),
    /wand/,
  );
});
test("A broken weapon disappears from Strikes and repairing it restores the weapon", async () => {
  const { strikes } = await import("../packages/domain/strikes.ts");
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const s = rangerSample();
  s.items = [
    {
      stockId: "Dagger",
      label: "Dagger",
      category: "Weapons",
      quantity: 1,
      equipped: true,
      durability: { hardness: 4, max: 10, bt: 5 },
    },
  ];
  const broken = act(s, [{ kind: "itemHP", index: 0, delta: -5 }]).state;
  assert.equal(strikes(broken).length, strikes(s).length - 1);
  assert.deepEqual(
    strikes(act(broken, [{ kind: "itemHP", index: 0, delta: 1 }]).state),
    strikes(s),
  );
});

test("One armor, shield or weapon must be split from a stack before equipping", () => {
  for (const category of ["Armor", "Shields", "Weapons"] as const) {
    const s = {
      ...sample,
      items: [{ label: "Twin", category, quantity: 2, equipped: false }],
    };
    assert.throws(() => act(s, [{ kind: "equip", index: 0 }]), /Split one/);
  }
});
