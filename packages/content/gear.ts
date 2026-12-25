import { coreEquipment } from "./core-equipment.ts";
import { coreWeapons } from "./core-weapons.ts";
import type { Category, Item } from "../domain/economy.ts";
// Copper per purchase lot and tenths of Bulk per lot. See docs/rules-coverage.md.
export type Stock = {
  label: string;
  category: Category;
  price: number;
  bulk: number;
  level: number;
  pack: number;
  source?: string;
  detail?: string;
  cost?: number;
  daily?: number;
  wandRank?: number;
  spell?: string;
  staff?: { label: string; rank: number }[];
  armor?: {
    weight: number;
    bonus: number;
    cap: number;
    str: number;
    penalty: number;
  };
  rune?: {
    family: string;
    tier: number;
    target: "Weapons" | "Armor" | "Shields";
  };
};
export const stock: Stock[] = [];
function add(
  category: Category,
  rows: [string, number, number, number?, number?][],
) {
  for (const [label, price, bulk, level = 0, pack = 1] of rows)
    stock.push({ label, category, price, bulk, level, pack });
}
add("Weapons", [
  ["Gauntlet", 20, 1],
  ["Spiked gauntlet", 30, 1],
  ["Katar", 30, 1],
  ["Guisarme", 200, 20],
  ["Light pick", 40, 1],
  ["Main-gauche", 50, 1],
  ["Ranseur", 200, 20],
  ["Sap", 10, 1],
  ["Scythe", 200, 20],
  ["Starknife", 200, 1],
  ["Sword cane", 500, 10],
  ["War flail", 200, 20],
  ["Katana", 200, 10],
  ["Kukri", 60, 1],
  ["Dart", 1, 1],
  ["Arbalest", 800, 20],
  ["Flintlock pistol", 400, 1],
  ["Flintlock musket", 500, 10],
  ["Air repeater", 400, 1],
  ["Dueling pistol", 1200, 1, 1],
  ["Arquebus", 800, 20],
  ["Hand cannon", 300, 1],
  ["Jezail", 1100, 10, 1],
  ["Blunderbuss", 600, 10],
  ["Harmona gun", 800, 20],
  ["Pepperbox", 900, 1],
  ["Double-barreled pistol", 600, 1],
  ["Club", 0, 10],
  ["Dagger", 20, 1],
  ["Light mace", 40, 1],
  ["Mace", 100, 10],
  ["Morningstar", 100, 10],
  ["Sickle", 20, 1],
  ["Spear", 10, 10],
  ["Staff", 0, 10],
  ["Longspear", 50, 20],
  ["Battle axe", 100, 10],
  ["Bastard sword", 400, 10],
  ["Bo staff", 20, 20],
  ["Falchion", 300, 20],
  ["Flail", 80, 10],
  ["Glaive", 100, 20],
  ["Greataxe", 200, 20],
  ["Greatclub", 100, 20],
  ["Greatpick", 100, 20],
  ["Greatsword", 200, 20],
  ["Halberd", 200, 20],
  ["Hatchet", 40, 1],
  ["Lance", 100, 20],
  ["Light hammer", 30, 1],
  ["Longsword", 100, 10],
  ["Maul", 300, 20],
  ["Pick", 70, 10],
  ["Rapier", 200, 10],
  ["Scimitar", 100, 10],
  ["Shortsword", 90, 1],
  ["Trident", 100, 10],
  ["Warhammer", 100, 10],
  ["Whip", 10, 10],
  ["Crossbow", 300, 10],
  ["Hand crossbow", 300, 1],
  ["Heavy crossbow", 400, 20],
  ["Javelin", 10, 1],
  ["Sling", 0, 1],
  ["Longbow", 600, 20],
  ["Shortbow", 300, 10],
  ["Composite longbow", 2000, 20, 1],
  ["Composite shortbow", 1400, 10, 1],
]);
add("Ammunition", [
  ["Arrows", 10, 1, 0, 10],
  ["Bolts", 10, 1, 0, 10],
  ["Firearm rounds", 10, 1, 0, 10],
  ["Sling bullets", 1, 1, 0, 10],
]);
const armor: [
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
][] = [
  ["Explorer’s clothing", 10, 1, 0, 0, 5, 0, 0],
  ["Padded armor", 20, 1, 1, 1, 3, 0, 0],
  ["Leather armor", 200, 10, 1, 1, 4, 0, 0],
  ["Studded leather armor", 300, 10, 1, 2, 3, 1, 0],
  ["Chain shirt", 500, 10, 1, 2, 3, 1, 0],
  ["Hide armor", 200, 20, 2, 3, 2, 2, 5],
  ["Scale mail", 400, 20, 2, 3, 2, 2, 5],
  ["Chain mail", 600, 20, 2, 4, 1, 3, 5],
  ["Breastplate", 800, 20, 2, 4, 1, 3, 5],
  ["Splint mail", 1300, 30, 3, 5, 1, 3, 10],
  ["Half plate", 1800, 30, 3, 5, 1, 3, 10],
  ["Full plate", 3000, 40, 3, 6, 0, 4, 10],
];
for (const [label, price, bulk, weight, bonus, cap, str, penalty] of armor)
  stock.push({
    label,
    price,
    bulk,
    level: weight === 3 ? 1 : 0,
    pack: 1,
    category: "Armor",
    armor: { weight, bonus, cap, str, penalty },
  });
add("Shields", [
  ["Buckler", 100, 1],
  ["Wooden shield", 100, 10],
  ["Steel shield", 200, 10],
  ["Tower shield", 1000, 40],
]);
add("Adventuring gear", [
  ["Adventurer’s pack", 150, 10],
  ["Backpack", 10, 0],
  ["Bedroll", 2, 1],
  ["Brass ear", 100, 0],
  ["Caltrops", 30, 1],
  ["Candles", 1, 0, 0, 10],
  ["Chalk", 1, 0, 0, 10],
  ["Chain (10 feet)", 400, 10],
  ["Chest", 60, 20],
  ["Climbing kit", 50, 10],
  ["Climbing kit (extreme)", 4000, 10, 3],
  ["Concealed sheath", 2500, 0, 3],
  ["Ordinary clothing", 10, 0],
  ["Crowbar", 50, 1],
  ["Flint and steel", 5, 0],
  ["Grappling hook", 10, 1],
  ["Lantern (hooded)", 70, 1],
  ["Mirror", 100, 0],
  ["Oil (1 pint)", 1, 0],
  ["Piton", 1, 0],
  ["Rations (1 week)", 40, 1],
  ["Rope (50 feet)", 50, 1],
  ["Sacks", 1, 1, 0, 5],
  ["Spellbook", 100, 1],
  ["Spyglass", 2000, 1],
  ["Tent (pup)", 80, 1],
  ["Torch", 1, 1],
  ["Waterskin", 5, 1],
  ["Writing set", 100, 1],
]);
add("Tools", [
  ["Alchemist’s lab", 500, 60],
  ["Alchemist’s lab (expanded)", 5500, 60, 3],
  ["Alchemist’s toolkit", 300, 10],
  ["Artisan’s toolkit", 400, 20],
  ["Basic crafter’s book", 10, 1],
  ["Disguise kit", 200, 1],
  ["Healer’s toolkit", 500, 10],
  ["Healer’s toolkit (expanded)", 5000, 10, 3],
  ["Repair toolkit", 200, 10],
  ["Thieves’ toolkit", 300, 1],
  ["Thieves’ toolkit (infiltrator)", 5000, 1, 3],
]);
function grades(
  name: string,
  levels: number[],
  prices: number[],
  labels: string[],
) {
  prices.forEach((price, i) =>
    add("Consumables", [
      [name + " (" + labels[i] + ")", price * 100, 1, levels[i]],
    ]),
  );
}
grades(
  "Healing potion",
  [1, 3, 6, 12, 18],
  [4, 12, 50, 400, 5000],
  ["minor", "lesser", "moderate", "greater", "major"],
);
grades(
  "Elixir of life",
  [1, 5, 9, 13, 15, 19],
  [3, 30, 150, 600, 1300, 8000],
  ["minor", "lesser", "moderate", "greater", "major", "true"],
);
for (const name of [
  "Acid flask",
  "Alchemist’s fire",
  "Bottled lightning",
  "Frost vial",
  "Thunderstone",
])
  grades(
    name,
    [1, 3, 11, 17],
    [3, 10, 250, 2500],
    ["lesser", "moderate", "greater", "major"],
  );
add("Consumables", [
  ["Antidote (lesser)", 300, 1, 1],
  ["Antiplague (lesser)", 300, 1, 1],
  ["Holy water", 300, 1, 1],
]);
add("Magic", [
  ["Spacious pouch (type I)", 7500, 10, 4],
  ["Spacious pouch (type II)", 30000, 10, 7],
  ["Spacious pouch (type III)", 120000, 10, 11],
  ["Spacious pouch (type IV)", 240000, 10, 13],
  ["Handwraps of mighty blows (+1)", 3500, 0, 2],
  ["Handwraps of mighty blows (+1 striking)", 10000, 0, 4],
]);
[4, 12, 30, 70, 150, 300, 600, 1300, 3000, 8000].forEach((gp, i) =>
  add("Scrolls", [["Scroll · rank " + (i + 1), gp * 100, 1, i * 2 + 1]]),
);
[60, 160, 360, 700, 1400, 3000, 6500, 15000, 40000].forEach((gp, i) =>
  add("Wands", [["Magic wand · rank " + (i + 1), gp * 100, 1, i * 2 + 3]]),
);
function runes(
  target: "Weapons" | "Armor",
  family: string,
  levels: number[],
  gp: number[],
) {
  gp.forEach((v, i) =>
    stock.push({
      category: "Runes",
      label:
        family +
        (family.endsWith("potency")
          ? " +" + (i + 1)
          : ["", " (greater)", " (major)"][i]),
      price: v * 100,
      bulk: 0,
      pack: 1,
      level: levels[i],
      rune: { target, family, tier: i + 1 },
    }),
  );
}
runes("Weapons", "Weapon potency", [2, 10, 16], [35, 935, 8935]);
runes("Armor", "Armor potency", [5, 11, 18], [160, 1060, 20560]);
runes("Weapons", "Striking", [4, 12, 19], [65, 1065, 31065]);
runes("Armor", "Resilient", [8, 14, 20], [340, 3440, 49440]);
export const elements: Record<string, string> = {
  Flaming: "fire",
  Frost: "cold",
  Shock: "electricity",
  Corrosive: "acid",
  Thundering: "sonic",
};
for (const family of Object.keys(elements))
  runes("Weapons", family, [8, 15], [500, 6500]);
runes("Armor", "Slick", [5, 8, 16], [45, 450, 9000]);
runes("Armor", "Shadow", [5, 9, 17], [55, 650, 14000]);
export const isProperty = (family: string) =>
  Object.hasOwn(elements, family) || family === "Slick" || family === "Shadow";
add("Services", [
  ["Meal (poor)", 1, 0],
  ["Meal (square)", 3, 0],
  ["Lodging (floor, one night)", 3, 0],
  ["Lodging (bed, one night)", 10, 0],
  ["Lodging (private room, one night)", 80, 0],
]);
for (const [label, level, price] of [
  ["Minor", 4, 75],
  ["Lesser", 7, 300],
  ["Moderate", 10, 900],
  ["Greater", 13, 2500],
  ["Major", 16, 8000],
  ["Supreme", 19, 32000],
] as const)
  stock.push({
    label: "Reinforcing (" + label.toLowerCase() + ")",
    level,
    price: price * 100,
    bulk: 0,
    pack: 1,
    category: "Runes",
    rune: { target: "Shields", family: "Reinforcing", tier: (level - 1) / 3 },
  });
for (const [name, level, gp] of [
  ["Cold iron", 2, 10],
  ["Silver", 2, 10],
  ["Adamantine", 8, 500],
  ["Dawnsilver", 8, 500],
  ["Duskwood", 8, 500],
  ["Orichalcum", 17, 1000],
] as const) {
  add("Materials", [
    [name + (name === "Duskwood" ? " branch" : " chunk"), gp * 100, 1, level],
    [name + (name === "Duskwood" ? " lumber" : " ingot"), gp * 1000, 10, level],
  ]);
}
// Treasure Vault, Staff of Air (base version).
stock.push({
  label: "Staff of Air",
  category: "Staves",
  level: 3,
  bulk: 10,
  pack: 1,
  price: 6000,
  detail: "While wielding it, Step into difficult terrain once per round.",
  staff: [
    { rank: 0, label: "Gale Blast" },
    { rank: 1, label: "Air Bubble" },
    { rank: 1, label: "Gust of Wind" },
  ],
});
const healing = [
  ["Stabilize"],
  ["Heal"],
  ["Clear Mind", "Heal", "Sound Body"],
  ["Cleanse Affliction", "Heal"],
  ["Cleanse Affliction", "Clear Mind", "Sound Body"],
  ["Breath of Life", "Heal"],
  ["Clear Mind", "Field of Life", "Heal"],
  ["Heal", "Regenerate"],
];
for (const [i, price] of [90, 470, 1800, 9200].entries()) {
  stock.push({
    label: "Staff of healing" + ["", " (greater)", " (major)", " (true)"][i],
    category: "Staves",
    level: (i + 1) * 4,
    bulk: 10,
    pack: 1,
    price: price * 100,
    staff: healing
      .slice(0, 2 * i + 2)
      .flatMap((spells, rank) => spells.map((label) => ({ rank, label }))),
  });
}
for (const x of coreWeapons)
  stock.push({
    label: x.label,
    category: "Weapons",
    price: x.price,
    bulk: x.bulk,
    level: 0,
    pack: 1,
    source: "Weapons.aspx?ID=" + x.id,
    detail: [x.training, x.group, x.traits].filter(Boolean).join(" · "),
  });
stock.push({
  label: "Blowgun Darts",
  price: 5,
  bulk: 1,
  level: 0,
  category: "Ammunition",
  pack: 10,
  source: "Weapons.aspx?ID=440",
});
stock.push(...coreEquipment);
export const stockByName = new Map(stock.map((x) => [x.label, x]));
// GM Core p. 290. Preserve the stock IDs, including the older capitalization.
export const handwrapRunes = new Map<string, string[]>([
  ["Handwraps of mighty blows (+1)", ["Weapon potency +1"]],
  [
    "Handwraps of mighty blows (+1 striking)",
    ["Weapon potency +1", "Striking"],
  ],
  [
    "Handwraps of Mighty Blows (+2 striking)",
    ["Weapon potency +2", "Striking"],
  ],
  [
    "Handwraps of Mighty Blows (+2 greater striking)",
    ["Weapon potency +2", "Striking (greater)"],
  ],
  [
    "Handwraps of Mighty Blows (+3 greater striking)",
    ["Weapon potency +3", "Striking (greater)"],
  ],
  [
    "Handwraps of Mighty Blows (+3 major striking)",
    ["Weapon potency +3", "Striking (major)"],
  ],
]);
// Player Core p. 268. These supplies are part of the pack’s listed Bulk.
export function bundledContents(item: Pick<Item, "stockId" | "label">) {
  if (/^adventurer[’']s pack$/i.test((item.stockId ?? item.label).trim()))
    return "50 feet of rope · 2 weeks of rations · 5 torches · 10 pieces of chalk · flint and steel · backpack · bedroll · soap · waterskin";
}
// Older imports predate the stock entry and have no stock ID.
export function staffEntry(item: Item) {
  if (item.category && !["Other", "Staves"].includes(item.category)) return;
  const entry = stockByName.get(item.stockId ?? item.label);
  if (entry?.staff) return entry;
  if (!item.stockId && /\bstaff\b/i.test(item.label))
    return stock.find(
      (x) =>
        x.staff && x.label.toLowerCase() === item.label.trim().toLowerCase(),
    );
}
export function isStaff(item: Item) {
  return (
    item.category === "Staves" ||
    !!item.staff ||
    ((!item.category || item.category === "Other") &&
      (/\bstaff\b/i.test(item.label) || !!staffEntry(item)))
  );
}
export function consumableGuide(label: string) {
  const entry = stockByName.get(label);
  if (entry?.category !== "Consumables" || !entry.source || !entry.detail)
    return;
  const traits = entry.detail;
  const use = /Talisman/.test(traits)
    ? "Affix first. Discharge on the listed trigger."
    : /Snare/.test(traits)
      ? "Set the snare before resolving its trigger."
      : /Poison/.test(traits)
        ? "Apply one dose. Check exposure and stages separately."
        : /Ammunition/.test(traits)
          ? "Activate and fire one piece of ammunition."
          : /Elixir|Potion|Mutagen/.test(traits)
            ? "Drink one dose. Track the duration and any drawback."
            : /Oil/.test(traits)
              ? "Apply one dose to the listed target."
              : "Spend one unit when used.";
  return {
    use,
    traits,
    cost: entry.cost,
    source: "https://2e.aonprd.com/" + entry.source,
  };
}

export type Variant = {
  name: string;
  price: number;
  bulk: number;
  level: number;
};
const wood = new Set([
  "Club",
  "Staff",
  "Bo staff",
  "Greatclub",
  "Longbow",
  "Shortbow",
  "Composite shortbow",
  "Composite longbow",
  "Wooden shield",
  "Tower shield",
]);
const noMaterial = new Set([
  "Sling",
  "Whip",
  "Padded armor",
  "Leather armor",
  "Studded leather armor",
  "Hide armor",
  "Explorer’s clothing",
]);
export function materials(base: Stock): Variant[] {
  const { category, label, bulk } = base;
  if (
    noMaterial.has(label) ||
    !["Weapons", "Armor", "Shields", "Ammunition"].includes(category)
  )
    return [];
  const options: Variant[] = [];
  for (const name of [
    "Cold iron",
    "Silver",
    "Adamantine",
    "Dawnsilver",
    "Duskwood",
    "Orichalcum",
  ]) {
    if (
      category !== "Ammunition" &&
      label !== "Buckler" &&
      wood.has(label) !== (name === "Duskwood")
    )
      continue;
    const common = name === "Silver" || name === "Cold iron",
      rare = name === "Orichalcum";
    const light = name === "Dawnsilver" || name === "Duskwood";
    const addGrade = (
      grade: string,
      level: number,
      gp: number,
      priceBulk = 0,
    ) => {
      options.push({
        name: name + " · " + grade,
        level,
        price: gp * (100 + 10 * priceBulk),
        bulk: light && bulk >= 10 ? Math.max(1, bulk - 10) : bulk,
      });
    };
    if (category === "Shields") {
      const small = label === "Buckler",
        tower = label === "Tower shield";
      if (common) {
        addGrade("low", 2, small ? 30 : 34);
        addGrade("standard", 7, small ? 300 : 340);
        addGrade("high", 15, small ? 5000 : 5500);
      } else if (rare) addGrade("high", 17, small ? 12000 : 13200);
      else {
        addGrade("standard", 8, small ? 400 : tower ? 560 : 440);
        addGrade("high", 16, small ? 8000 : tower ? 11200 : 8800);
      }
    } else if (category === "Armor") {
      const carried = 1 + Math.ceil(bulk / 10);
      if (common) {
        addGrade("low", 5, 140, carried);
        addGrade("standard", 11, 1200, carried);
        addGrade("high", 18, 20000, carried);
      } else if (rare) addGrade("high", 20, 55000, carried);
      else {
        addGrade("standard", 12, 1600, carried);
        addGrade("high", 19, 32000, carried);
      }
    } else {
      const units =
        category === "Ammunition" ? 0 : Math.max(1, Math.ceil(bulk / 10));
      if (common) {
        addGrade("low", 2, 40, units);
        addGrade("standard", 10, 880, units);
        addGrade("high", 16, 9000, units);
      } else if (rare) addGrade("high", 18, 22500, units);
      else {
        addGrade("standard", 11, 1400, units);
        addGrade("high", 17, 13500, units);
      }
    }
  }
  return options;
}
