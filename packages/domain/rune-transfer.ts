import { stockByName, isProperty } from "../content/gear.ts";
import type { State, Op } from "./model.ts";
import { fitsRune, validateRunes, type Diff } from "./market.ts";
import { degrees } from "./dice.ts";
import { rate, taskDC } from "./downtime.ts";
import { hasClass } from "./dual.ts";
import { unusable } from "./durability.ts";
import type { Item } from "./economy.ts";
type Transfer = Extract<Op, { kind: "transferRune" }>;

function shifted(item: Item, take?: string, add?: string) {
  const slots = item.runes ?? [];
  if (take && !slots.includes(take))
    throw Error("Select a rune on the source item.");
  const runes = slots.filter((x) => x !== take);
  if (add) {
    const entry = stockByName.get(add)?.rune;
    if (!entry || !fitsRune(item.category, entry))
      throw Error("Choose a compatible rune and item.");
    if (runes.some((x) => entry.family === stockByName.get(x)?.rune?.family))
      throw Error("Swap the existing rune of that family.");
    runes.push(add);
  }
  validateRunes(item.stockId ?? item.label, runes, item.material, true);
  return runes;
}
export function transferPlan(s: State, o: Transfer) {
  if (s.turn) throw Error("End the encounter before working on runes.");
  if (o.from === o.to) throw Error("Choose two different items.");
  const a = s.items[o.from],
    b = s.items[o.to];
  if (
    !a ||
    !b ||
    [a, b].some((x) => x.quantity !== 1 || unusable(x) || x.infused)
  )
    throw Error("Choose two single, usable items.");
  const first = stockByName.get(o.rune),
    second = o.swap ? stockByName.get(o.swap) : undefined;
  if (!first?.rune || (o.swap && !second?.rune))
    throw Error("Choose a known rune.");
  if (
    second?.rune &&
    (isProperty(first.rune.family) !== isProperty(second.rune.family) ||
      o.swap === o.rune)
  )
    throw Error("Swap distinct fundamental runes or distinct property runes.");
  const left = shifted(a, o.rune, o.swap),
    right = shifted(b, o.swap, o.rune);
  const level = Math.max(first.level, second?.level ?? 0),
    price = Math.floor(Math.max(first.price, second?.price ?? 0) / 10);
  const rank = s.progress?.skills.Crafting ?? 0;
  if (
    (level > s.build.level ||
      rank < (level >= 17 ? 4 : level >= 9 ? 3 : 1) ||
      !s.progress?.feats.some((x) => x.label === "Magical Crafting")) &&
    !o.authorized
  )
    throw Error(
      "Confirm Magical Crafting, item level and Crafting proficiency or an eligible crafter.",
    );
  const grade =
    hasClass(s, "Runesmith") && s.build.level >= 9 && !o.authorized
      ? degrees[Math.min(3, degrees.indexOf(o.grade) + 1)]
      : o.grade;
  const success = grade === "Success" || grade === "Critical success";
  const deposit = Math.ceil(price / 2);
  const daily = success && !o.authorized ? rate(s.build.level, rank, grade) : 0;
  const extra = daily
    ? Math.min(o.extra ?? 0, Math.ceil((price - deposit) / daily))
    : 0;
  const cost = success
    ? Math.max(deposit, price - daily * extra)
    : grade === "Critical failure"
      ? Math.floor(deposit / 10)
      : 0;
  return {
    grade,
    level,
    dc: taskDC("level", level, 0, s.progress?.origin?.withoutLevel),
    price,
    success,
    cost,
    days: 1 + extra,
    left,
    right,
    delta: first.price - (second?.price ?? 0),
  };
}
export function transferRune(s: State, o: Transfer, diff: Diff) {
  const plan = transferPlan(s, o);
  diff("Crafting · DC " + plan.dc, undefined, plan.grade);
  if (plan.success) {
    for (const [item, runes, delta] of [
      [s.items[o.from], plan.left, -plan.delta],
      [s.items[o.to], plan.right, plan.delta],
    ] as const) {
      diff(
        item.label + " runes",
        item.runes?.join(", "),
        runes.join(", ") || "None",
      );
      if (runes.length) item.runes = runes;
      else delete item.runes;
      if (item.price !== undefined)
        item.price = Math.max(0, item.price + delta);
    }
  }
  return plan;
}
