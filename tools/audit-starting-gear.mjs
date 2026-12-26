// Run without arguments for the local stock check. A private source inventory
// may also be piped in with --sources - (see docs/starting-gear-audit.md).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { records } from "../packages/content/catalog.ts";
import {
  coreEquipment,
  unpricedEquipment,
} from "../packages/content/core-equipment.ts";
import { coreWeapons } from "../packages/content/core-weapons.ts";
import { stock, stockByName } from "../packages/content/gear.ts";
import {
  browseGear,
  gearGroups,
  matchesGear,
  stockAlias,
  gearRating,
  startingExclusion,
} from "../packages/domain/gear-browser.ts";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import {
  allowance,
  outfit,
  permanentItem,
  treasureSlots,
} from "../packages/domain/starting.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { playReferences } from "../packages/storage/reference.ts";

const origin = recommend({ name: "Gear audit", role: "Fighter" });
let sheet = assemble(origin, []);
while (sheet.build.level < 3) sheet = nextLevel(sheet, propose(sheet));
const level = sheet.build.level;
const balance = allowance(level, "standard") * 100;
const slots = treasureSlots(level);
const byName = new Map(
  records
    .filter((x) => ["Equipment", "Special item"].includes(x.kind))
    .map((x) => [x.name, x]),
);
for (const { label, price } of [...coreEquipment, ...coreWeapons]) {
  assert.equal(byName.get(label)?.kind, "Equipment", label);
  assert.equal(stockByName.get(label)?.price, price, label);
}
for (const { name } of unpricedEquipment) {
  assert.equal(byName.get(name)?.kind, "Special item", name);
  assert.ok(!stockByName.has(name), name);
}
const browser = browseGear(origin, level, balance, {
  category: "",
  level: "",
  term: "",
  affordable: false,
});
const buys = new Set(browser.matches.map((row) => row.item.label));
const count = (entries, classify) =>
  Object.fromEntries(
    Object.entries(Object.groupBy(entries, classify)).map(([key, items]) => [
      key,
      items.length,
    ]),
  );
const route = (item) => {
  if (item.category === "Services") return "service";
  if (startingExclusion(item, level)) return "level";
  if (item.price <= balance) return "affordable";
  return slots.some((cap) => permanentItem(item, cap)) ? "grant" : "budget";
};
for (const item of stock) {
  assert.equal(byName.get(item.label)?.kind, "Equipment", item.label);
  assert.equal(
    !startingExclusion(item, level),
    buys.has(item.label),
    item.label,
  );
  const row = route(item);
  const request = {
    funds: "standard",
    purchases: [],
    extras: [item.label],
    spells: { buy0: "Heal" },
  };
  if (row === "affordable") {
    const after = outfit(sheet, request);
    assert.equal(after.copper, balance - item.price, item.label);
    assert.equal(after.items[0].stockId, item.label);
  } else {
    assert.throws(
      () => outfit(sheet, request),
      row === "level" || row === "service"
        ? /starting item level/
        : /Insufficient coins/,
      item.label,
    );
    if (row === "grant") {
      const after = outfit(sheet, {
        funds: "standard",
        purchases: [],
        permanent: [item.label],
      });
      assert.equal(after.copper, balance, item.label);
      assert.equal(after.items[0].stockId, item.label);
    }
  }
}
console.log(
  "Stock",
  stock.length,
  "Special items",
  unpricedEquipment.length,
  "Purchasable level",
  buys.size,
);
console.table(
  Object.fromEntries(
    Object.entries(Object.groupBy(stock, (x) => x.category)).map(
      ([key, items]) => [key, { count: items.length, ...count(items, route) }],
    ),
  ),
);
console.log("Totals", count(stock, route));
console.log("Overlapping search groups");
console.table(
  Object.fromEntries(
    gearGroups.map((category) => {
      const items = stock.filter((item) =>
        matchesGear(item, { category, term: "" }),
      );
      return [category, { count: items.length, ...count(items, route) }];
    }),
  ),
);
const templates = stock.filter((item) =>
  gearRating(item).startsWith("Template"),
);
for (const item of templates) {
  const s = structuredClone(sheet);
  s.items.push({
    label: item.label,
    stockId: item.label,
    category: item.category,
    equipped: true,
    quantity: 1,
  });
  assert.equal(
    strikes(s).some((x) => x.itemIndex === 0),
    false,
  );
  assert.ok(!item.armor);
}
console.log(
  "Magic weapon and armor templates",
  templates.length,
  "In level",
  templates.filter((x) => buys.has(x.label)).length,
);
const normalize = (value) =>
  value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/\s*\([^()]+\)$/, "")
    .replace(/\s+/g, " ")
    .trim();
const materials = new Set([
  "Adamantine",
  "Cold Iron",
  "Dawnsilver",
  "Dragonhide",
  "Duskwood",
  "Orichalcum",
  "Silver",
]);
function compare(label) {
  if (
    ["Fist", "Unarmored", "Alchemical Bomb"].includes(label) &&
    playReferences.some((x) => x.name === label && x.kind === "Rule")
  )
    return { route: "reference", match: "reference" };
  const family = normalize(label);
  let matches = stock.filter((x) => normalize(x.label) === family);
  let match = "family";
  if (!matches.length) {
    const special = unpricedEquipment.find((x) => normalize(x.name) === family);
    if (special) return { route: "unpriced", match };
    matches = stock.filter((x) => {
      if (materials.has(label)) {
        const title = normalize(x.label);
        return (
          title.startsWith(family + " ") &&
          / (object|armor|shield|buckler|weapon|chunk|ingot|branch|lumber)$/.test(
            title,
          )
        );
      }
      if (label === "Magic Wand")
        return x.label.startsWith("Magic wand · rank ");
      if (x.rune) return normalize(x.rune.family) === family;
      return normalize(stockAlias(x.label)) === family;
    });
    if (!matches.length) return { route: "absent", match: "absent", label };
    match = "alias";
  }
  const routes = new Set(matches.map(route));
  const best = ["affordable", "grant", "budget", "level", "service"].find((x) =>
    routes.has(x),
  );
  return { route: best, match };
}
if (process.argv[2] === "--sources") {
  const groups = JSON.parse(
    readFileSync(process.argv[3] === "-" ? 0 : process.argv[3], "utf8"),
  );
  const all = [];
  for (const { source, section, labels, expected } of groups) {
    assert.equal(labels.length, expected, source + " " + section);
    const rows = labels.map(compare);
    all.push(...rows);
    console.log(
      source,
      section,
      expected,
      count(rows, (x) => x.route),
      count(rows, (x) => x.match),
    );
  }
  console.log(
    "Listing positions",
    all.length,
    count(all, (x) => x.route),
    count(all, (x) => x.match),
  );
  console.log(
    "Unresolved names",
    all.filter((row) => row.match === "absent").map((x) => x.label),
  );
}
