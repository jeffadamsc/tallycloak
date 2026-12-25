import { test } from "node:test";
import assert from "node:assert/strict";
import {
  browseGear,
  gearRating,
  itemLevel,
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
  assert.equal(gearRating(item("Splint mail")), "Mundane");
  assert.equal(gearRating(item("Torch")), "");
  assert.equal(gearRating(item("Staff of healing")), "No potency");
  assert.equal(gearRating(item("Weapon potency +1")), "Loose rune");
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
