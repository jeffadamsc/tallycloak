import { test } from "node:test";
import assert from "node:assert/strict";
import {
  browseGear,
  gearRating,
  itemLevel,
  matchesGear,
  type GearFilters,
} from "../packages/domain/gear-browser.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
import { outfit } from "../packages/domain/starting.ts";
import { quote } from "../packages/domain/market.ts";

const d = recommend({ name: "Willow" });
const search = (filters: Partial<GearFilters>) =>
  browseGear(d, 3, 2500, {
    term: "",
    category: "",
    level: "",
    affordable: false,
    ...filters,
  });
test("Starting gear combines name, category, maximum item level and remaining budget", () => {
  const tools = search({
    category: "Tools",
    term: "kit",
    level: "0",
    affordable: true,
  });
  assert.ok(tools.matches.length > 2);
  assert.ok(
    tools.matches.every(
      ({ item, price }) =>
        item.level === 0 && item.category === "Tools" && price <= 2500,
    ),
  );
  const magic = search({ category: "Magic" });
  assert.equal(magic.matches.length, 19);
  const runes = search({ category: "Runes" });
  assert.deepEqual(
    runes.matches.map((x) => x.item.label),
    ["Weapon potency +1"],
  );
  assert.match(runes.matches[0].short, /10 gp more/);
  const filtered = search({ category: "Runes", affordable: true });
  assert.equal(filtered.matches.length, 0);
  assert.equal(filtered.priceCount, 1);
  assert.equal(search({ category: "Runes", level: "1" }).matches.length, 0);
  assert.equal(search({}).matches.length, 330);
});
test("Family aliases and reasons identify known equipment without enabling a forbidden purchase", () => {
  assert.ok(
    search({ term: "healer's" }).matches.some(
      (x) => x.item.label === "Healer’s toolkit",
    ),
  );
  assert.ok(
    search({ term: "blasting stone" }).matches.some((x) =>
      x.item.label.startsWith("Thunderstone"),
    ),
  );
  assert.equal(
    search({ term: "magic scroll" }).matches[0].item.label,
    "Scroll · rank 1",
  );
  assert.match(
    search({ term: "Alacritous Horsehoes" }).excluded[0].label,
    /Horseshoes/,
  );
  assert.match(
    search({ term: "Magic wand" }).excluded[0].reason,
    /Item level 3/,
  );
  assert.match(search({ term: "Meals" }).excluded[0].reason, /Service/);
  assert.match(
    search({ term: "Bag of Weasels" }).excluded[0].reason,
    /No list price/,
  );
  assert.deepEqual(search({ term: "nonexistent product" }), {
    matches: [],
    excluded: [],
    priceCount: 0,
  });
});
test("Equipment ratings and item levels distinguish armor, etched weapons, loose runes, templates and spell items", () => {
  function item(id: string, runes?: string[], material?: string) {
    return quote({ id, quantity: 1, mode: "list", runes, material }).item;
  }
  assert.equal(gearRating(item("Splint mail")), "Mundane · Potency 0");
  assert.equal(gearRating(item("Torch")), "");
  assert.equal(gearRating(item("Staff of healing")), "Potency 0");
  assert.equal(
    gearRating(item("Weapon potency +1")),
    "Loose rune · Potency +1",
  );
  assert.match(gearRating(item("Magic Armor (+1)")), /Template/);
  const wraps = item("Handwraps of Mighty Blows (+3 major striking)");
  assert.match(gearRating(wraps), /\+3 .*Requires investment/);
  assert.match(gearRating({ ...wraps, invested: true }), /Unarmed/);
  for (const [i, level] of [2, 10, 16].entries()) {
    const sword = item("Longsword", ["Weapon potency +" + (i + 1)]);
    assert.equal(gearRating(sword), "Etched potency +" + (i + 1));
    assert.equal(itemLevel(sword), level);
  }
  assert.equal(
    itemLevel(item("Longsword", ["Weapon potency +1", "Striking"])),
    4,
  );
  assert.equal(
    itemLevel(item("Longsword", undefined, "Silver · standard")),
    10,
  );
  assert.equal(
    itemLevel({ label: "Custom", quantity: 1, equipped: false }),
    undefined,
  );
  assert.equal(
    gearRating(item("Splint mail", ["Armor potency +3"])),
    "Etched potency +3",
  );
});
test("Large armor prices in starting search match the fitted purchases and grants", () => {
  const large = recommend({
    name: "Big",
    ancestry: "Minotaur",
    heritage: "Ghost Bull Minotaur",
  });
  const { matches } = browseGear(large, 3, 2500, {
    term: "Splint mail",
    category: "",
    level: "",
    affordable: false,
  });
  assert.equal(matches[0].price, 2600);
  assert.match(matches[0].short, /1 gp more/);
  const worn = outfit(
    assemble(large, []),
    {
      funds: "lump",
      purchases: [],
      extras: ["Splint mail"],
      locations: { "0:Splint mail": "Equipped" },
    },
    3,
  );
  assert.equal(worn.items[0].size, "Large");
  assert.equal(worn.copper, 4900);
  const gift = outfit(
    assemble(large, []),
    {
      funds: "standard",
      purchases: [],
      permanent: ["Splint mail"],
      locations: { "0:Splint mail": "Equipped" },
    },
    3,
  );
  assert.equal(gift.items[0].size, "Large");
  assert.equal(gift.copper, 2500);
});

test("Magic gear can be found by family, aliases and exact potency without changing purchase restrictions", () => {
  const group = search({ category: "Magic & spell gear" });
  const names = group.matches.map((m) => m.item.label);
  for (const name of [
    "Weapon potency +1",
    "Scroll · rank 1",
    "Wayfinder",
    "Healing potion (minor)",
  ])
    assert.ok(names.includes(name), name);
  assert.ok(group.excluded.some((m) => m.label === "Magic wand · rank 1"));
  assert.ok(!names.includes("Longsword"));
  assert.ok(
    search({ term: "magical items" }).matches.some(
      (m) => m.item.label === "Wayfinder",
    ),
  );
  assert.ok(search({ term: "magic wand" }).excluded.length);
  assert.ok(
    search({ category: "Potions & oils" }).matches.some(
      (m) => m.item.label === "Healing potion (minor)",
    ),
  );
  assert.ok(
    search({ category: "Weapons", potency: "0" }).matches.some(
      (m) => m.item.label === "Longsword",
    ),
  );
  assert.equal(search({ category: "Weapons", potency: "1" }).matches.length, 0);
  const one = search({ potency: "1" });
  assert.ok(one.matches.some((m) => m.item.label === "Weapon potency +1"));
  assert.ok(!one.matches.some((m) => m.item.label === "Longsword"));
  assert.ok(
    search({ potency: "3" }).excluded.some(
      (m) => m.label === "Armor potency +3",
    ),
  );
  assert.ok(
    search({ term: "potency 0" }).matches.some(
      (m) => m.item.label === "Splint mail",
    ),
  );
});

test("Search groups overlap existing categories while preserving the item and its rating", () => {
  const group = (category: string) =>
    search({ category }).matches.map(({ item }) => item.label);
  const magic = group("Magic & spell gear");
  assert.equal(magic.length, 55);
  assert.equal(
    search({ category: "Magic & spell gear", affordable: true }).matches.length,
    42,
  );
  assert.ok(group("Talismans").includes("Jade Cat"));
  assert.ok(group("Alchemical gear").includes("Elixir of life (minor)"));
  assert.ok(!group("Potions & oils").includes("Elixir of life (minor)"));
  assert.ok(group("Invested items").includes("Wayfinder"));
  const blade = quote({
    id: "Longsword",
    quantity: 1,
    mode: "list",
    runes: ["Weapon potency +2"],
  }).item;
  const filters = {
    category: "Magic & spell gear",
    term: "magic longsword",
    potency: "2",
  };
  assert.ok(matchesGear(blade, filters));
  assert.ok(matchesGear(blade, { ...filters, category: "Weapons" }));
  assert.ok(!matchesGear(blade, { ...filters, potency: "1" }));
  assert.equal(gearRating(blade), "Etched potency +2");
});
