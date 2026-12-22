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

import { quote, heldBulk, returns } from "../packages/domain/market.ts";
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

test("Individual purchases enforce quantity, price, description and spell requirements", () => {
  const line = { id: "Longsword", quantity: 1, mode: "list" as const };
  assert.throws(() => quote({ ...line, id: "Unknown stock" }), /Unknown stock/);
  assert.throws(() => quote({ ...line, mode: "custom" }), /agreed price/);
  assert.throws(
    () => quote({ ...line, description: "x".repeat(139) }),
    /Shorten/,
  );
  assert.throws(
    () => quote({ ...line, id: "Arrows", quantity: 10000 }),
    /Maximum quantity/,
  );
  assert.throws(
    () => quote({ ...line, id: "Staff of healing", quantity: 2 }),
    /one staff/,
  );
  assert.throws(
    () =>
      quote({
        ...line,
        id: "Magic wand · rank 1",
        quantity: 2,
        description: "Heal",
      }),
    /individually/,
  );
  assert.throws(
    () => quote({ ...line, id: "Scroll · rank 1" }),
    /Choose the spell/,
  );
});

test("Staves, special metals and armor allow different rune combinations", async () => {
  const { fitsRune, runeCost } = await import("../packages/domain/market.ts");
  assert.equal(fitsRune("Staves", stockByName.get("Striking")?.rune), true);
  assert.equal(fitsRune("Staves", stockByName.get("Flaming")?.rune), false);
  const line = { id: "Longsword", quantity: 1, mode: "list" as const };
  assert.throws(
    () =>
      quote({
        ...line,
        id: "Full plate",
        runes: ["Armor potency +1", "Shadow"],
      }),
    /light or medium/,
  );
  assert.throws(
    () => quote({ ...line, runes: ["Flaming"] }),
    /property rune slots/,
  );
  assert.deepEqual(
    quote({ ...line, material: "Orichalcum · high", runes: ["Flaming"] }).item
      .runes,
    ["Flaming"],
  );
  const old = {
    label: line.id,
    quantity: 1,
    equipped: true,
    category: "Weapons" as const,
  };
  assert.equal(runeCost(old, "Weapon potency +1").cost, 3500);
  assert.throws(
    () => runeCost({ ...old, quantity: 2 }, "Weapon potency +1"),
    /single compatible/,
  );
});

test("Packed equipment, worn armor and spent investments protect the daily loadout", async () => {
  const { investments, expendable, returns } =
    await import("../packages/domain/market.ts");
  const { rangerSample } = await import("../packages/test-fixtures/ranger.ts");
  const s = rangerSample();
  const item = (id: string) => quote({ id, quantity: 1, mode: "free" }).item;
  s.items = [
    item("Backpack"),
    { ...item("Torch"), location: "Backpack" },
    { ...item("Leather armor"), equipped: true },
    item("Full plate"),
  ];
  assert.ok(expendable({ ...s.items[1], stockId: undefined }));
  assert.throws(() => act(s, [{ kind: "equip", index: 1 }]), /container/);
  assert.throws(() => act(s, [{ kind: "equip", index: 3 }]), /current armor/);
  assert.throws(
    () => act(s, [{ kind: "equip", index: 4 }]),
    /no longer available/,
  );
  s.spentInvestments = 2;
  s.progress!.feats.push({
    label: "Incredible Investiture",
    level: 1,
    kind: "General",
  });
  assert.deepEqual(investments(s), { used: 2, active: 0, limit: 12 });
  const old = { label: "Gem", price: 33, quantity: 1, equipped: false };
  assert.equal(returns(old, 1, "drop"), 0);
  assert.equal(returns(old, 1, "standard"), 16);
  assert.throws(
    () =>
      act(s, [
        {
          kind: "wallet",
          action: "set",
          coins: { pp: 10000001, gp: 0, sp: 0, cp: 0 },
        },
      ]),
    /Coin limit/,
  );
});
test("Core equipment uses linked prices, independent daily charges and single-use doses", () => {
  const ring = { id: "Fire-Jump Ring", quantity: 1, mode: "list" as const };
  const item = quote(ring).item;
  assert.equal(item.price, 94000);
  assert.deepEqual(item.charges, { current: 1, max: 1, daily: true });
  assert.throws(() => quote({ ...ring, quantity: 2 }), /individually/);
  const s = { ...structuredClone(sample), items: [item] };
  const used = act(s, [{ kind: "activate", index: 0, amount: 1 }]).state;
  assert.equal(used.items[0].charges?.current, 0);
  assert.throws(() => act(used, [{ kind: "activate", index: 0, amount: 1 }]));
  const dose = quote({
    ...ring,
    id: "Quicksilver Mutagen (Lesser)",
    quantity: 2,
  }).item;
  assert.equal(dose.price, 400);
  assert.equal(
    act({ ...s, items: [dose] }, [{ kind: "use", index: 0 }]).state.items[0]
      .quantity,
    1,
  );
});

import { craftFeat } from "../packages/domain/downtime.ts";
test("A specialty wand cannot be redirected to another spell and crafting uses the stock traits", () => {
  const wand = {
    id: "Wand of Crackling Lightning (3rd-Rank Spell)",
    quantity: 1,
    mode: "list" as const,
  };
  assert.throws(
    () => quote({ ...wand, description: "Fireball" }),
    /fixed spell/,
  );
  assert.equal(
    craftFeat({ label: wand.id, category: "Wands" }),
    "Magical Crafting",
  );
  assert.equal(
    craftFeat({
      label: "Quicksilver Mutagen (Lesser)",
      category: "Consumables",
    }),
    "Alchemical Crafting",
  );
  assert.equal(
    craftFeat({ label: "Alarm Snare", category: "Consumables" }),
    "Snare Crafting",
  );
  assert.equal(
    craftFeat({ label: "Beverages (Mug of Ale)", category: "Services" }),
    undefined,
  );
});

test("a rank five magic wand uses the corrected GM Core price", () => {
  const { cost, item } = quote({
    id: "Magic wand · rank 5",
    mode: "list",
    quantity: 1,
    description: "Heal",
  });
  assert.equal(cost, 140000);
  assert.equal(item.price, cost);
  assert.equal(returns(item, 1, "standard"), 70000);
});

test("Uncategorized durable items survive Use until the player explicitly classifies a consumable", () => {
  const token = {
    label: "Merchant key",
    category: "Other" as const,
    quantity: 1,
    equipped: false,
  };
  assert.throws(
    () => act({ ...sample, items: [token] }, [{ kind: "use", index: 0 }]),
    /consume/,
  );
  const dose = {
    ...token,
    label: "Mystery tonic",
    category: "Consumables" as const,
  };
  assert.equal(
    act({ ...sample, items: [dose] }, [{ kind: "use", index: 0 }]).state.items
      .length,
    0,
  );
});
