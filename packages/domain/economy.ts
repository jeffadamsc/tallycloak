import { z } from "zod";
const unit = z.number().int().min(0).max(10_000_000_000);
export const denominations = ["pp", "gp", "sp", "cp"] as const;
export const coinValue = { pp: 1000, gp: 100, sp: 10, cp: 1 };
export const purse = z
  .object({ pp: unit, gp: unit, sp: unit, cp: unit })
  .strict();
export type Wallet = z.infer<typeof purse>;
export function amount(w: Wallet) {
  return denominations.reduce((v, k) => v + w[k] * coinValue[k], 0);
}
export function change(n: number, platinum = false): Wallet {
  unit.parse(n);
  return {
    pp: platinum ? Math.floor(n / 1000) : 0,
    gp: Math.floor((platinum ? n % 1000 : n) / 100),
    sp: Math.floor((n % 100) / 10),
    cp: n % 10,
  };
}
export function coinsText(w: Wallet) {
  return (
    denominations
      .filter((k) => w[k] > 0)
      .map((k) => w[k] + " " + k)
      .join(" ") || "0 cp"
  );
}
export const moneyText = (v: number) => coinsText(change(v));
export function spend(w: Wallet, cost: number) {
  unit.parse(cost);
  if (cost > amount(w))
    throw new Error(
      "Insufficient coins. Short by " + moneyText(cost - amount(w)) + ".",
    );
  const result = { ...w };
  for (const k of denominations) {
    const take = Math.min(result[k], Math.floor(cost / coinValue[k]));
    result[k] -= take;
    cost -= take * coinValue[k];
  }
  if (cost > 0) {
    const breakCoin = denominations.findLast(
      (k) => result[k] && coinValue[k] > cost,
    )!;
    result[breakCoin]--;
    const refund = change(coinValue[breakCoin] - cost);
    for (const k of denominations) result[k] += refund[k];
  }
  return result;
}
export const categories = [
  "Weapons",
  "Armor",
  "Shields",
  "Ammunition",
  "Adventuring gear",
  "Tools",
  "Consumables",
  "Magic",
  "Runes",
  "Scrolls",
  "Wands",
  "Staves",
  "Materials",
  "Treasure",
  "Services",
  "Other",
] as const;
export const cat = z.enum(categories);
export type Category = (typeof categories)[number];
const name = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[^<>\x00-\x1f]+$/);
const count = z.number().int().min(0).max(99999);
const quantity = count.min(1);
export const objectStats = z
  .object({ max: quantity, bt: count, hardness: count })
  .strict()
  .refine((d) => d.bt < d.max, "Broken Threshold must be below maximum HP.");
const workmanship = {
  size: z.enum(["Tiny", "Large", "Huge", "Gargantuan"]).optional(),
  quality: z.enum(["shoddy", "junk"]).optional(),
};
const properties = {
  infused: z
    .object({
      method: z.enum(["Advanced", "Quick", "Quick vial"]),
      until: z.number().int().positive(),
    })
    .strict()
    .optional(),
  ...workmanship,
  talismans: z.array(name).min(1).max(2).optional(),
  reloadLeft: quantity.max(3).optional(),
  shotsLeft: count.max(6).optional(),
  hpLost: quantity.optional(),
  durability: objectStats.optional(),
  category: cat.optional(),
  price: unit.optional(),
  bulk: z.number().int().min(0).max(9999).optional(),
  pack: quantity.optional(),
  location: name.optional(),
  notes: z.string().max(800).optional(),
  invested: z.boolean().optional(),
  spent: z.boolean().optional(),
  broken: z.boolean().optional(),
  overcharged: z.boolean().optional(),
  staff: z
    .object({
      charges: count.max(20),
      until: z.number().int().positive().max(1e12),
    })
    .strict()
    .optional(),
  charges: z
    .object({ max: quantity, current: count, daily: z.boolean() })
    .strict()
    .refine((x) => x.current <= x.max, "Charges exceed maximum")
    .optional(),
  runes: z.array(name).max(12).optional(),
  stockId: name.optional(),
  material: name.optional(),
};
export const inventoryItem = z
  .object({
    label: name,
    quantity: count,
    equipped: z.boolean(),
    grease: z
      .object({
        until: z.number().int().positive(),
        usage: z.enum(["check", "pickup", "worn"]),
        dc: count.optional(),
      })
      .strict()
      .optional(),
    grip: z.enum(["loose", "dropped"]).optional(),
    ...properties,
  })
  .strict()
  .refine(
    (item) =>
      !item.grip ||
      (item.quantity === 1 &&
        item.location !== "Storage" &&
        item.location !== "Companion" &&
        item.equipped === (item.grip === "loose")),
    "Invalid grip for this item.",
  );
export type Item = z.infer<typeof inventoryItem>;
export function carried(item: Item) {
  return (
    item.location !== "Storage" &&
    item.location !== "Companion" &&
    item.grip !== "dropped"
  );
}
export const shopLine = z
  .object({
    id: name,
    ...workmanship,
    quantity,
    material: name.optional(),
    runes: z.array(name).max(6).optional(),
    mode: z.enum(["list", "free", "custom", "half", "double"]),
    custom: unit.optional(),
    description: name.optional(),
    entry: z
      .object({
        category: cat,
        price: unit,
        bulk: z.number().int().min(0).max(9999),
        pack: quantity,
      })
      .strict()
      .optional(),
  })
  .strict();
export type Line = z.infer<typeof shopLine>;
export const marketOps = [
  z
    .object({
      kind: z.literal("shop"),
      lines: z.array(shopLine).min(1).max(60),
    })
    .strict(),
  z
    .object({
      kind: z.literal("wallet"),
      action: z.enum(["add", "spend", "set", "exchange"]),
      coins: purse,
      reason: name.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("dispose"),
      index: count,
      quantity,
      mode: z.enum(["standard", "full", "custom", "drop"]),
      custom: unit.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("manage"),
      index: count,
      label: name,
      category: cat,
      price: unit.optional(),
      bulk: properties.bulk,
      location: name,
      notes: z.string().max(800),
      invested: z.boolean(),
      split: quantity.optional(),
      capacity: count.optional(),
      remaining: count.optional(),
      daily: z.boolean().optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("etch"),
      index: count,
      rune: name,
      mode: z.enum(["buy", "owned", "free"]),
      owned: count.optional(),
    })
    .strict(),
] as const;
