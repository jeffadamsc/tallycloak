import { unpricedEquipment } from "../content/core-equipment.ts";
import {
  stock,
  stockByName,
  handwrapRunes,
  materials,
  type Stock,
} from "../content/gear.ts";
import { moneyText, type Item } from "./economy.ts";
import type { Creation } from "./progression.ts";
import { startingCeiling, startingPrice } from "./starting.ts";

export function stockAlias(label: string) {
  if (label.startsWith("Thunderstone (")) return "Blasting Stone";
  if (label.startsWith("Scroll ·")) return "Magic Scroll";
  if (label.startsWith("Meal (")) return "Meals";
  if (label.startsWith("Alacritous Horseshoes")) return "Alacritous Horsehoes";
  return "";
}

export function gearMatches(
  term: string,
  label: string,
  ...details: (string | undefined)[]
) {
  const normalize = (value: string) => value.toLowerCase().replace(/[’']/g, "");
  const text = normalize([label, stockAlias(label), ...details].join(" "));
  return normalize(term)
    .split(/\s+/)
    .every((part) => text.includes(part));
}

type Gear = Pick<Item, "category" | "runes" | "label" | "stockId" | "invested">;
// These are search groups. Buying and equipping still use the actual category.
export const gearGroups = [
  "Magic & spell gear",
  "Potions & oils",
  "Talismans",
  "Alchemical gear",
  "Invested items",
] as const;

function magicGear(item: Gear, detail: string) {
  return (
    ["Magic", "Runes", "Wands", "Staves", "Scrolls"].includes(
      item.category ?? "",
    ) ||
    !!item.runes?.length ||
    /\b(Magical|Arcane|Occult|Primal|Divine)\b/.test(detail) ||
    /^(Healing potion \(|Holy water$|Hearing Aid \(Magical\))/i.test(
      item.stockId ?? item.label,
    )
  );
}

function inCategory(item: Gear, category: string, detail: string) {
  switch (category) {
    case "Magic & spell gear":
      return magicGear(item, detail);
    case "Potions & oils":
      return (
        /\b(Potion|Oil)\b/.test(detail) ||
        /^Healing potion \(/i.test(item.stockId ?? item.label)
      );
    case "Talismans":
      return /\bTalisman\b/.test(detail);
    case "Alchemical gear":
      return (
        /\bAlchemical\b/.test(detail) ||
        /^(Elixir of life|Acid flask|Alchemist’s fire|Bottled lightning|Frost vial|Thunderstone|Antidote|Antiplague) \(/i.test(
          item.stockId ?? item.label,
        )
      );
    case "Invested items":
      return (
        item.invested ||
        /\bInvested\b/.test(detail) ||
        handwrapRunes.has(item.stockId ?? item.label)
      );
    default:
      return !category || (item.category ?? "Other") === category;
  }
}

export function gearPotency(item: Gear) {
  const name = item.stockId ?? item.label;
  if (item.category === "Runes") {
    const rune = stockByName.get(name)?.rune;
    return rune?.family.endsWith("potency") ? rune.tier : undefined;
  }
  if (item.category === "Magic") {
    const template = /^Magic (?:Weapon|Armor) \(\+(\d+)/.exec(name);
    if (template) return Number(template[1]);
    if (!handwrapRunes.has(name)) return;
  } else if (!["Armor", "Weapons", "Staves"].includes(item.category ?? ""))
    return;
  return (
    (handwrapRunes.get(name) ?? item.runes ?? [])
      .map((id) => stockByName.get(id)?.rune)
      .find((r) => r?.family.endsWith("potency"))?.tier ?? 0
  );
}

export function matchesGear(
  item: Gear,
  filters: Pick<GearFilters, "term" | "category" | "potency">,
  ...extra: (string | undefined)[]
) {
  const { term, category, potency } = filters;
  const detail = stockByName.get(item.stockId ?? item.label)?.detail ?? "";
  if (
    !inCategory(item, category, detail) ||
    (potency && gearPotency(item) !== Number(potency))
  )
    return false;
  if (!term.trim()) return true;
  return gearMatches(
    term,
    item.label,
    item.category,
    item.stockId,
    detail,
    gearRating(item),
    magicGear(item, detail) ? "magic magical items" : "",
    ...(item.runes ?? []),
    ...extra,
  );
}

// The printed item level, an etched bonus and a loose rune are separate facts.
export function gearRating(item: Gear) {
  const potency = gearPotency(item);
  if (item.category === "Runes")
    return potency ? "Loose rune · Potency +" + potency : "Loose rune";
  if (item.category === "Magic") {
    const label = item.stockId ?? item.label;
    const wraps = handwrapRunes.get(label);
    if (wraps)
      return (
        wraps[0] +
        (item.invested ? " · Unarmed attacks" : " · Requires investment")
      );
    if (/^Magic (Weapon|Armor) \(/.test(label))
      return (
        "Template · Potency +" +
        potency +
        " · select a base item and etch its runes for bonuses"
      );
  }
  if (!["Armor", "Weapons", "Staves"].includes(item.category ?? "")) return "";
  return potency
    ? "Etched potency +" + potency
    : item.runes?.length || item.category === "Staves"
      ? "Potency 0"
      : "Mundane · Potency 0";
}

export function itemLevel(item: Item) {
  const base = stockByName.get(item.stockId ?? item.label);
  if (!base) return;
  const variant =
    item.material && materials(base).find((x) => x.name === item.material);
  return Math.max(
    variant ? variant.level : base.level,
    ...(item.runes ?? []).map((name) => stockByName.get(name)?.level ?? 0),
  );
}
export function startingExclusion(item: Stock, level: number) {
  if (item.category === "Services")
    return "Service · use the Inventory shop after creation.";
  if (item.level > startingCeiling(level))
    return (
      "Item level " +
      item.level +
      " exceeds the starting limit of " +
      startingCeiling(level) +
      "."
    );
}
export type GearFilters = {
  term: string;
  category: string;
  potency?: string;
  level: string;
  affordable: boolean;
};
export function browseGear(
  d: Creation,
  target: number,
  balance: number,
  filters: GearFilters,
) {
  const { term, category, level, affordable } = filters;
  const matches = [];
  const excluded = [];
  let priceCount = 0;
  for (const item of stock) {
    if (!matchesGear(item, filters)) continue;
    const reason = startingExclusion(item, target);
    if (reason) {
      excluded.push({ label: item.label, reason });
      continue;
    }
    if (level && item.level > +level) continue;
    const price = startingPrice(item, d);
    if (price > balance && affordable) {
      priceCount++;
      continue;
    }
    matches.push({
      item,
      price,
      short:
        price > balance
          ? "You need " + moneyText(price - balance) + " more."
          : "",
    });
  }
  if (term.trim() && !category && !filters.potency)
    for (const item of unpricedEquipment)
      if (gearMatches(term, item.name))
        excluded.push({
          label: item.name,
          reason: "No list price · ask the GM about access.",
        });
  return { matches, excluded, priceCount };
}
