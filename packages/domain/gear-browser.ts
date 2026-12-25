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

// The printed item level, an etched bonus and a loose rune are separate facts.
export function gearRating(
  item: Pick<Item, "category" | "runes" | "label" | "stockId" | "invested">,
) {
  if (item.category === "Runes") return "Loose rune";
  if (item.category === "Magic") {
    const label = item.stockId ?? item.label;
    const wraps = handwrapRunes.get(label);
    if (wraps)
      return (
        wraps[0] +
        (item.invested ? " · Unarmed attacks" : " · Requires investment")
      );
    if (/^Magic (Weapon|Armor) \(/.test(label))
      return "Template only · select a base item and etch its runes for bonuses";
  }
  if (!["Armor", "Weapons", "Staves"].includes(item.category ?? "")) return "";
  const potency = item.runes
    ?.map((id) => stockByName.get(id)?.rune)
    .find((rune) => rune?.family.endsWith("potency"));
  return potency
    ? "Etched potency +" + potency.tier
    : item.runes?.length || item.category === "Staves"
      ? "No potency"
      : "Mundane";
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
    if (category && item.category !== category) continue;
    if (!gearMatches(term, item.label, item.category)) continue;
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
  if (term.trim() && !category)
    for (const item of unpricedEquipment)
      if (gearMatches(term, item.name))
        excluded.push({
          label: item.name,
          reason: "No list price · ask the GM about access.",
        });
  return { matches, excluded, priceCount };
}
