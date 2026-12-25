import { naturalArmor, wildSize } from "./wild.ts";
import { z } from "zod";
import { stockByName, type Stock } from "../content/gear.ts";
import { classes, paths } from "../content/creation.ts";
import { act } from "./engine.ts";
import { change, type Item } from "./economy.ts";
import { heldBulk, quote } from "./market.ts";
import type { State, Op } from "./model.ts";
import type { Creation } from "./progression.ts";

// GM Core, Treasure for New Characters. Each row is [currency, optional lump sum] in gp.
const wealth = [
  [15, 15],
  [20, 30],
  [25, 75],
  [30, 140],
  [50, 270],
  [80, 450],
  [125, 720],
  [180, 1100],
  [250, 1600],
  [350, 2300],
  [500, 3200],
  [700, 4500],
  [1000, 6400],
  [1500, 9300],
  [2250, 13500],
  [3250, 20000],
  [5000, 30000],
  [7500, 45000],
  [12000, 69000],
  [20000, 112000],
];
export const starting = z
  .object({
    funds: z.enum(["standard", "lump", "base"]),
    spells: z
      .record(z.string().regex(/^(gift|buy)\d+$/), z.string().trim().max(90))
      .optional(),
    permanent: z.array(z.string()).max(6).optional(),
    extras: z.array(z.string().min(1)).max(40).optional(),
    locations: z
      .record(z.string().max(150), z.string().min(1).max(140))
      .optional(),
    purchases: z
      .array(z.string())
      .max(8)
      .refine((items) => new Set(items).size === items.length),
  })
  .strict();
export type Starting = z.infer<typeof starting>;
export function allowance(level: number, mode: Starting["funds"]) {
  if (level === 0) return 5;
  return mode === "base" ? 15 : wealth[level - 1][mode === "lump" ? 1 : 0];
}
export function treasureSlots(level: number) {
  return [1, 2, 1, 2].flatMap((count, i) =>
    level > i + 1 ? Array<number>(count).fill(level - i - 1) : [],
  );
}
export function startingCeiling(level: number) {
  return Math.max(1, level - 1);
}
function armorSize(id: string, d: Creation): "Tiny" | "Large" | undefined {
  const size = wildSize(d);
  return stockByName.get(id)?.category === "Armor" &&
    (size === "Large" || size === "Tiny")
    ? size
    : undefined;
}
export function startingPrice(item: Stock, d: Creation) {
  const size = armorSize(item.label, d);
  return size
    ? quote({ id: item.label, size, mode: "list", quantity: 1 }).cost
    : item.price;
}
// The shop combines compatible lots. Identify each resulting stack independently
// of its position among unrelated purchases, including identical weapons.
export function loadoutKey(items: Item[], index: number) {
  const label = items[index].label;
  return (
    items.slice(0, index).filter((x) => x.label === label).length + ":" + label
  );
}
export function startingEquippable(item: Item) {
  return [
    "Weapons",
    "Armor",
    "Shields",
    "Staves",
    "Tools",
    "Magic",
    "Wands",
    "Adventuring gear",
  ].includes(item.category ?? "");
}
export function permanentItem(item: Stock, cap: number) {
  return (
    item.level <= cap &&
    [
      "Weapons",
      "Shields",
      "Armor",
      "Tools",
      "Magic",
      "Runes",
      "Wands",
      "Staves",
    ].includes(item.category)
  );
}
export function itemGrants(level: number) {
  return [1, 2, 1, 2]
    .flatMap((qty, i) =>
      level > i + 1 ? [qty + " × level " + (level - i - 1)] : [],
    )
    .join(", ");
}
function classKit(role: string, key: string, path: string) {
  const blade = key === "Dex" ? "Rapier" : "Longsword";
  const armor = key === "Dex" ? "Leather armor" : "Breastplate";
  const kits: Record<string, string[]> = {
    Animist: ["Spear", "Hide armor", "Wooden shield"],
    Exemplar: [blade, armor, "Steel shield"],
    Commander: ["Rapier", "Scale mail", "Steel shield"],
    Guardian: ["Longsword", "Breastplate", "Steel shield"],
    Gunslinger: ["Pistolero", "Drifter"].includes(path)
      ? [
          "Flintlock pistol",
          "Firearm rounds",
          "Leather armor",
          path === "Drifter" ? "Rapier" : "Dagger",
        ]
      : ["Crossbow", "Bolts", "Leather armor", "Dagger"],
    Inventor: ["Rapier", "Leather armor", "Artisan’s toolkit"],
    Kineticist: ["Leather armor", "Dagger"],
    Magus:
      path === "Starlit Span"
        ? ["Shortbow", "Arrows", "Leather armor"]
        : [blade, armor],
    Necromancer: ["Staff", "Leather armor"],
    Psychic: ["Dagger", "Explorer’s clothing"],
    Runesmith: ["Rapier", "Leather armor", "Steel shield"],
    Summoner: ["Dagger", "Explorer’s clothing"],
    Thaumaturge: ["Rapier", "Leather armor"],
    Alchemist: ["Dagger", "Leather armor", "Alchemist’s toolkit"],
    Barbarian: ["Greataxe", "Hide armor"],
    Bard: ["Dagger", "Leather armor"],
    Champion: [blade, armor, "Steel shield"],
    Cleric: [
      "Mace",
      path === "Warpriest" ? "Chain mail" : "Explorer’s clothing",
      "Wooden shield",
      "Healer’s toolkit",
    ],
    Druid: ["Spear", "Hide armor", "Wooden shield", "Healer’s toolkit"],
    Fighter: [blade, armor, "Steel shield"],
    Investigator: ["Rapier", "Leather armor", "Healer’s toolkit"],
    Monk: ["Explorer’s clothing", "Healer’s toolkit"],
    Oracle: ["Staff", "Leather armor", "Healer’s toolkit"],
    Ranger:
      key === "Dex"
        ? ["Shortbow", "Arrows", "Leather armor", "Dagger"]
        : ["Longsword", "Hatchet", "Hide armor"],
    Rogue: ["Rapier", "Leather armor", "Thieves’ toolkit"],
    Swashbuckler: ["Rapier", "Buckler", "Leather armor"],
    Wizard: ["Staff", "Explorer’s clothing", "Writing set"],
    Sorcerer: ["Dagger", "Explorer’s clothing"],
    Witch: ["Staff", "Explorer’s clothing"],
  };
  return ["Adventurer’s pack", ...(kits[role] ?? ["Dagger"])];
}

// A player may keep gear from a previous kit after changing classes.
// Limit auto-equipped purchases to items offered by an actual starter kit.
const kitItems = new Set(
  Object.entries(classes).flatMap(([role, c]) =>
    c.keys.flatMap((key) =>
      (paths[role] ?? [""]).flatMap((path) => classKit(role, key, path)),
    ),
  ),
);
export function suggestions(d: Creation, retained: string[] = []) {
  const { role, key, path, levelZero } = d;
  if (levelZero)
    return ["Adventurer’s pack", levelZero].flatMap(
      (x) => stockByName.get(x) ?? [],
    );
  const names = new Set([
    ...classKit(role, key, path),
    ...retained.filter((id) => kitItems.has(id)),
  ]);
  return [...names]
    .map((id) => stockByName.get(id)!)
    .filter((x) => x.category !== "Armor" || !naturalArmor(d.heritage))
    .map((x) => {
      if (x.category !== "Armor" || wildSize(d) !== "Large") return x;
      // A Large breastplate costs 16 gp before buying anything else.
      const fitted =
        x.price * 2 > allowance(1, "standard") * 100
          ? stockByName.get("Hide armor")!
          : x;
      return { ...fitted, price: fitted.price * 2 };
    })
    .filter(
      (item, i, all) => all.findIndex((x) => x.label === item.label) === i,
    );
}
// The builder can preview an earlier level using the final starting budget.
export function outfit(s: State, raw: unknown, budgetLevel = s.build.level) {
  const {
    funds,
    purchases,
    extras = [],
    permanent = [],
    spells = {},
    locations = {},
  } = starting.parse(raw);
  const caps = treasureSlots(budgetLevel);
  if (
    permanent.length &&
    (funds !== "standard" || permanent.length > caps.length)
  )
    throw new Error(
      "Use standard starting wealth and the allowed number of items.",
    );
  for (const [i, id] of permanent.entries()) {
    if (!id) continue;
    const item = stockByName.get(id);
    if (!item || !permanentItem(item, caps[i]))
      throw new Error(
        "Choose a permanent item of level " + caps[i] + " or lower.",
      );
  }
  for (const id of extras) {
    const x = stockByName.get(id);
    if (
      !x ||
      x.level > startingCeiling(budgetLevel) ||
      x.category === "Services"
    )
      throw new Error("Check the starting item level for " + id);
  }
  const gold = allowance(budgetLevel, funds);
  const gear = suggestions(s.progress!.origin!, purchases);
  const base = { ...s, copper: gold * 100, wallet: change(gold * 100) };
  if (!purchases.length && !extras.length && !permanent.some(Boolean))
    return base;
  const selectedSpell = (id: string, key: string) =>
    ["Scrolls", "Wands"].includes(stockByName.get(id)?.category ?? "")
      ? spells[key] || undefined
      : undefined;
  for (const id of purchases)
    if (!gear.some((x) => x.label === id))
      throw new Error("Choose gear from your class suggestions.");
  const bought = act(base, [
    {
      kind: "shop",
      lines: [
        ...[...purchases, ...extras].map((id, i) => ({
          id,
          description: selectedSpell(id, "buy" + (i - purchases.length)),
          size: armorSize(id, s.progress!.origin!),
          mode: "list" as const,
          quantity: 1,
        })),
        ...permanent.flatMap((id, i) =>
          id
            ? [
                {
                  id,
                  size: armorSize(id, s.progress!.origin!),
                  description: selectedSpell(id, "gift" + i),
                  mode: "free" as const,
                  quantity: 1,
                },
              ]
            : [],
        ),
      ],
    },
  ]).state;
  const ops: Op[] = [];
  const { storage } = heldBulk(bought);
  const choseArmor = bought.items.some(
    (item, index) =>
      item.category === "Armor" &&
      locations[loadoutKey(bought.items, index)] === "Equipped",
  );
  bought.items.forEach((item, index) => {
    const location = locations[loadoutKey(bought.items, index)];
    const suggested =
      index < purchases.length &&
      (item.category !== "Armor" || !choseArmor) &&
      ["Weapons", "Armor", "Shields"].includes(item.category ?? "");
    if (location === "Equipped" || (!location && suggested)) {
      if (!startingEquippable(item))
        throw Error("This item cannot be equipped.");
      ops.push({ kind: "equip", index });
    } else if (location && location !== "Carried") {
      if (!storage.some((bag) => bag.name === location))
        throw Error("Choose a container in your starting equipment.");
      ops.push({
        kind: "manage",
        index,
        label: item.label,
        category: item.category!,
        price: item.price,
        bulk: item.bulk,
        location,
        notes: "",
        invested: false,
      });
    }
  });
  return ops.length ? act(bought, ops).state : bought;
}
