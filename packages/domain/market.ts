import { hasWildHeritage } from "./wild.ts";
import {
  carrier,
  carriedBulk,
  sizedBulk,
  sizeFactor,
  carryLimits,
} from "./bulk.ts";
export { carryLimits } from "./bulk.ts";
import { unusable } from "./durability.ts";
import { bySpellName } from "../content/spells.ts";
import {
  stockByName,
  materials,
  isProperty,
  staffEntry,
} from "../content/gear.ts";
import {
  amount,
  carried,
  spend,
  change,
  coinsText,
  denominations,
  moneyText,
  type Line,
  type Wallet,
  type Item,
} from "./economy.ts";
import type { Op, State } from "./model.ts";
export { amount, spend } from "./economy.ts";
export type Diff = (field: string, from: unknown, to: unknown) => void;
export const wallet = (s: State) => s.wallet ?? change(s.copper);
const supplies = new Set([
  "Candles",
  "Chalk",
  "Oil (1 pint)",
  "Rations (1 week)",
  "Torch",
]);
export function expendable(item: Item) {
  const id = item.stockId ?? item.label;
  // Pre-category saves may contain the original ungraded healing potion.
  const category = item.category ?? stockByName.get(id)?.category;
  return (
    carried(item) &&
    (["Ammunition", "Consumables", "Scrolls"].includes(category ?? "") ||
      (!category && id === "Healing potion") ||
      (category === "Adventuring gear" && supplies.has(id)))
  );
}
export function propertySlots(id: string, runes: string[], material?: string) {
  const data = runes.map((k) => stockByName.get(k)?.rune);
  const potency = data.find((r) => r?.family.endsWith("potency"))?.tier ?? 0;
  const slots =
    potency +
    Number(
      !!material?.startsWith("Orichalcum") &&
        stockByName.get(id)?.category === "Weapons",
    );
  return slots;
}
export function activeRunes(item: {
  stockId?: string;
  label: string;
  runes?: string[];
  material?: string;
}) {
  let slots = propertySlots(
    item.stockId ?? item.label,
    item.runes ?? [],
    item.material,
  );
  return item.runes?.filter(
    (x) => !isProperty(stockByName.get(x)?.rune?.family ?? "") || slots-- > 0,
  );
}
export function validateRunes(
  id: string,
  runes: string[],
  material?: string,
  allowDormant = false,
) {
  const data = runes.map((k) => stockByName.get(k)?.rune);
  const slots = propertySlots(id, runes, material);
  if (
    !allowDormant &&
    data.filter((r) => r && isProperty(r.family)).length > slots
  )
    throw new Error("Increase potency for more property rune slots.");
  if (
    data.some((r) => r?.family === "Shadow") &&
    ![1, 2].includes(stockByName.get(id)?.armor?.weight ?? -1)
  )
    throw new Error("Shadow requires light or medium armor.");
}
export function fitsRune(
  category: Item["category"],
  rune?: { target: string; family: string },
) {
  return (
    !!rune &&
    (category === "Staves"
      ? rune.target === "Weapons" && !isProperty(rune.family)
      : rune.target === category)
  );
}
export function quote(line: Line) {
  const p = line.entry ?? stockByName.get(line.id);
  if (!p) throw new Error("Unknown stock entry");
  const stockEntry = !line.entry ? stockByName.get(line.id) : undefined;
  if (stockEntry?.daily && line.quantity !== 1)
    throw Error("Add daily-use items individually to track each charge.");
  if (
    stockEntry?.spell &&
    line.description &&
    line.description !== stockEntry.spell
  )
    throw Error("This wand has a fixed spell.");
  const variant =
    stockEntry && line.material
      ? materials(stockEntry).find((x) => x.name === line.material)
      : undefined;
  if (p.category === "Staves" && (!stockEntry?.staff || line.quantity !== 1))
    throw Error("Add one staff at a time from the shop or an enabled pack.");
  if (p.category === "Wands" && line.quantity !== 1)
    throw new Error("Add wands individually to track each use.");
  if (line.material && !variant)
    throw new Error("Choose an available material for this item.");
  if (
    stockEntry &&
    ["Wands", "Scrolls"].includes(p.category) &&
    !line.description &&
    !stockEntry.spell
  )
    throw new Error("Choose the spell for this purchase.");
  if (["Scrolls", "Wands"].includes(p.category) && line.description) {
    const spell = bySpellName.get(line.description.trim().toLowerCase());
    const rank =
      stockEntry?.wandRank ?? Number(line.id.match(/rank (\d+)$/)?.[1]);
    if (spell && (spell.focus || !spell.rank || spell.rank > rank))
      throw new Error(
        "Choose a non-cantrip spell of this rank or lower. Focus spells cannot be stored.",
      );
  }
  let price = variant?.price ?? p.price,
    level = variant?.level ?? stockEntry?.level ?? 0;
  if (line.quality === "junk" && level)
    throw Error("Junk Tinker requires level 0 gear.");
  if (
    !["Magic", "Runes", "Scrolls", "Staves", "Wands"].includes(p.category) &&
    !/(Magical|Arcane|Divine|Occult|Primal)/.test(stockEntry?.detail ?? "")
  )
    price *= Math.max(1, sizeFactor(line.size));
  if (line.quality)
    price = Math.floor(price / (line.quality === "junk" ? 4 : 2));
  const families = new Set<string>();
  for (const rune of line.runes ?? []) {
    const r = stockByName.get(rune);
    if (
      !stockEntry ||
      !r?.rune ||
      !fitsRune(p.category, r.rune) ||
      families.has(r.rune.family)
    )
      throw new Error("Choose compatible runes, one per family.");
    families.add(r.rune.family);
    price += r.price;
    level = Math.max(level, r.level);
  }
  validateRunes(line.id, line.runes ?? [], line.material);
  const base = price * line.quantity;
  const cost =
    line.mode === "free"
      ? 0
      : line.mode === "custom"
        ? (line.custom ?? -1) * line.quantity
        : line.mode === "half"
          ? Math.floor(base / 2)
          : line.mode === "double"
            ? base * 2
            : base;
  if (!Number.isSafeInteger(cost) || cost < 0 || cost > 1e10)
    throw new Error("Check the agreed price.");
  const label = [line.id, line.material, stockEntry?.spell ?? line.description]
    .filter(Boolean)
    .join(" · ");
  if (label.length > 140) throw new Error("Shorten the item description.");
  const item: Item = {
    label,
    category: p.category,
    bulk: sizedBulk(variant?.bulk ?? p.bulk, line.size),
    ...(line.size ? { size: line.size } : {}),
    ...(line.quality ? { quality: line.quality } : {}),
    pack: p.pack,
    price,
    ...(line.material ? { material: line.material } : {}),
    ...(line.runes?.length ? { runes: line.runes } : {}),
    quantity: p.pack * line.quantity,
    equipped: false,
    ...(!line.entry ? { stockId: line.id } : {}),
    ...(stockEntry?.daily
      ? {
          charges: {
            current: stockEntry.daily,
            max: stockEntry.daily,
            daily: true,
          },
        }
      : {}),
  };
  if (item.quantity > 99999) throw new Error("Maximum quantity is 99,999.");
  return { item, cost, level };
}
export function investments(s: State) {
  const active = s.items.filter((x) => x.invested).length;
  return {
    active,
    used: active + (s.spentInvestments ?? 0),
    limit: s.progress?.feats.some((x) => x.label === "Incredible Investiture")
      ? 12
      : 10,
  };
}
export function returns(
  item: Item,
  q: number,
  mode: "drop" | "full" | "standard" | "custom",
  custom?: number,
) {
  if (mode === "drop") return 0;
  if (item.infused) throw Error("Infused items cannot be sold.");
  if (item.quality) throw Error("Shoddy items cannot be sold.");
  if (unusable(item) && mode !== "custom")
    throw Error("Confirm a custom sale value for damaged gear.");
  if (item.broken && mode !== "custom")
    throw Error("Repair the wand first or confirm a custom sale value.");
  if (mode === "custom") {
    if (custom === undefined) throw new Error("Enter a sale total.");
    return custom;
  }
  if (item.price === undefined)
    throw new Error(
      "No list value. Choose a custom sale total or set the item value.",
    );
  const rate =
    mode === "full" ||
    item.category === "Treasure" ||
    item.category === "Materials"
      ? 1
      : 2;
  return Math.floor((item.price * q) / ((item.pack ?? 1) * rate));
}
const containers = new Map([
  ["Backpack", 40],
  ["Adventurer’s pack", 40],
  ["Spacious pouch (type I)", 250],
  ["Spacious pouch (type II)", 500],
  ["Spacious pouch (type III)", 1000],
  ["Spacious pouch (type IV)", 1500],
]);
export function heldBulk(s: State) {
  const scale = carrier(s);
  let light =
      Math.floor(
        Object.values(wallet(s)).reduce((sum, n) => sum + n, 0) / 1000,
      ) * 10,
    unknown = 0;
  let issue: string | undefined;
  const bags = new Map<
    string,
    {
      capacity: number;
      used: number;
      reduction: number;
      parent?: string;
      pouch: boolean;
      entries: number;
    }
  >();
  for (const x of s.items) {
    const id = x.stockId ?? x.label,
      capacity = containers.get(id);
    if (capacity && x.quantity === 1 && carried(x)) {
      const pouch = id.startsWith("Spacious");
      if (bags.has(x.label))
        issue =
          "Use distinct names for carried containers before packing them.";
      bags.set(x.label, {
        parent: !x.equipped ? x.location : undefined,
        pouch,
        entries: 0,
        used: 0,
        capacity,
        reduction: pouch ? capacity : x.equipped ? 20 : 0,
      });
    }
  }
  for (const x of s.items) {
    if (!x.quantity || !carried(x)) continue;
    const bag = !x.equipped && x.location ? bags.get(x.location) : undefined;
    if (bag) bag.entries++;
    if (s.effects.some((e) => e.label === "Oil of Weightlessness · " + x.label))
      continue;
    if (x.bulk === undefined) {
      unknown++;
      continue;
    }
    const amount =
      carriedBulk(
        x.bulk +
          (x.category === "Armor" && !x.equipped ? sizedBulk(10, x.size) : 0),
        scale,
      ) * Math.ceil(x.quantity / (x.pack || 1));
    light += amount;
    if (bag) bag.used += amount;
  }
  // The outer container carries the bag's own weight plus its unshielded contents.
  const ordered = [...bags.entries()]
    .map(([name, bag]) => {
      const seen = new Set([name]);
      let current = bag,
        pouches = Number(bag.pouch);
      while (current.parent && bags.has(current.parent)) {
        if (seen.has(current.parent)) {
          issue = "A container can't contain itself, even through a cycle.";
          break;
        }
        seen.add(current.parent);
        current = bags.get(current.parent)!;
        if (current.pouch && ++pouches > 1)
          issue = "Keep extradimensional pouches separate.";
      }
      return { bag, depth: seen.size };
    })
    .sort((a, b) => b.depth - a.depth);
  if (!issue)
    for (const { bag } of ordered) {
      const parent = bag.parent && bags.get(bag.parent);
      if (parent) parent.used += Math.max(0, bag.used - bag.reduction);
    }
  const storage = Array.from(bags, ([name, b]) => ({
    name,
    ...b,
    saved: Math.min(b.used, b.reduction),
  }));
  for (const b of storage) light -= b.saved;
  return { light, unknown, storage, issue };
}
export function encumbered(s: State) {
  const p = s.progress;
  if (!p || p.source !== "guided") return false;
  const { threshold } = carryLimits(s);
  return Math.floor(heldBulk(s).light / 10) > threshold;
}
function setCoins(s: State, next: Wallet, diff: Diff) {
  if (amount(next) > 1e10) throw new Error("Coin limit exceeded");
  diff("Wallet", coinsText(wallet(s)), coinsText(next));
  s.wallet = next;
  s.copper = amount(next);
}
function pay(s: State, cost: number, diff: Diff) {
  if (!cost) return;
  if (cost > 0) setCoins(s, spend(wallet(s), cost), diff);
  else {
    const next = { ...wallet(s) },
      credit = change(-cost);
    for (const k of denominations) next[k] += credit[k];
    setCoins(s, next, diff);
  }
}
export function runeCost(item: Item, name: string) {
  const next = stockByName.get(name);
  if (!next?.rune || !fitsRune(item.category, next.rune) || item.quantity !== 1)
    throw new Error("Choose a single compatible weapon or armor.");
  const old = item.runes
    ?.map((r) => stockByName.get(r))
    .find((r) => r?.rune?.family === next.rune!.family);
  if (old && old.price >= next.price)
    throw new Error("This rune is already installed at that grade or higher.");
  validateRunes(
    item.stockId ?? item.label,
    [...(item.runes ?? []).filter((k) => k !== old?.label), name],
    item.material,
    next.rune.family.endsWith("potency"),
  );
  return { old, cost: next.price - (old?.price || 0) };
}
type MarketOp = Extract<
  Op,
  {
    kind:
      | "shop"
      | "item"
      | "coins"
      | "wallet"
      | "manage"
      | "dispose"
      | "etch"
      | "use"
      | "equip";
  }
>;
export function trade(
  s: State,
  o: MarketOp,
  diff: Diff,
  warnings: string[],
): string {
  const before = wallet(s);
  if (o.kind === "coins") {
    pay(s, -o.delta, diff);
    return "Adjusted coins";
  }
  if (o.kind === "wallet") {
    const next = { ...o.coins };
    if (o.action === "exchange" && amount(before) !== amount(next))
      throw new Error("Coin exchange must conserve total value.");
    if (o.action === "add") for (const k of denominations) next[k] += before[k];
    setCoins(
      s,
      o.action === "spend" ? spend(before, amount(next)) : next,
      diff,
    );
    return (
      {
        set: "Set balance",
        add: "Received coins",
        spend: "Spent coins",
        exchange: "Exchanged coins",
      }[o.action] + (o.reason ? " · " + o.reason : "")
    );
  }
  if (o.kind === "shop" || o.kind === "item") {
    const lines: Line[] =
      o.kind === "item"
        ? [
            {
              id: o.label,
              quantity: o.quantity,
              mode: "list",
              entry: { category: "Other", price: o.price, bulk: 0, pack: 1 },
            },
          ]
        : o.lines;
    let total = 0;
    for (const line of lines) {
      const { item, cost, level } = quote(line);
      if (
        item.quality === "junk" &&
        !s.progress?.feats.some((f) => f.label === "Junk Tinker")
      )
        throw Error("Requires Junk Tinker.");
      total += cost;
      if (item.material)
        warnings.push(
          "Confirm material availability and any special effects with the GM.",
        );
      if (level > s.build.level)
        warnings.push(
          line.id + " is above your level. Confirm availability with the GM.",
        );
      if (item.category === "Services") {
        diff(item.label, "Service", line.quantity + " × · " + moneyText(cost));
        continue;
      }
      const same = s.items.find(
        (x) =>
          !x.equipped &&
          !x.infused &&
          !x.grip &&
          !x.grease &&
          !x.invested &&
          !x.durability &&
          !x.hpLost &&
          !x.reloadLeft &&
          !x.charges &&
          !item.charges &&
          !x.runes?.length &&
          !x.notes &&
          !x.location &&
          x.quality === item.quality &&
          x.size === item.size &&
          x.label === item.label &&
          x.category === item.category &&
          x.price === item.price &&
          x.bulk === item.bulk &&
          x.pack === item.pack &&
          x.stockId === item.stockId &&
          !["Weapons", "Armor", "Shields", "Wands", "Staves"].includes(
            x.category || "",
          ) &&
          !containers.has(x.stockId ?? x.label),
      );
      diff(
        [item.label, ...(item.runes ?? []), moneyText(cost)].join(" · "),
        same?.quantity ?? 0,
        (same?.quantity ?? 0) + item.quantity,
      );
      if (same) same.quantity += item.quantity;
      else s.items.push(item);
    }
    pay(s, total, diff);
    return (
      (total ? "Purchased " : "Added ") +
      (lines.length === 1 ? lines[0].id : lines.length + " selections")
    );
  }
  const item = s.items[o.index];
  if (!item || !item.quantity) throw new Error("Item no longer available");
  if (item.grip === "dropped" && !(o.kind === "dispose" && o.mode === "drop"))
    throw Error("Pick up this item first.");
  const label = item.label;
  if (
    unusable(item) &&
    (o.kind === "use" ||
      o.kind === "etch" ||
      (o.kind === "equip" && !item.equipped))
  )
    throw Error("Repair this item before using it.");
  if (o.kind === "manage") {
    const { split, kind, index, capacity, remaining, daily, ...edits } = o;
    if (split && split >= item.quantity)
      throw new Error("Leave at least one item in the original stack.");
    if (
      (item.runes?.length || item.material || item.talismans) &&
      edits.category !== item.category
    )
      throw new Error("Keep the original category for etched gear.");
    const repairStaff =
      edits.category === "Staves" &&
      item.category !== "Staves" &&
      !item.charges &&
      item.quantity === 1 &&
      staffEntry(item);
    if (
      (item.category === "Staves" || edits.category === "Staves") &&
      edits.category !== item.category &&
      !repairStaff
    )
      throw Error("Keep the staff’s original category.");
    if (
      (item.spent || item.overcharged || item.broken) &&
      edits.category !== item.category
    )
      throw Error("Keep this wand’s category.");
    const updated = { ...item, ...edits };
    if (capacity !== undefined) {
      if (capacity) {
        if (
          (split || item.quantity) !== 1 ||
          edits.category === "Wands" ||
          edits.category === "Staves"
        )
          throw new Error(
            "Choose a single item. Wands have their own daily use.",
          );
        if ((remaining ?? capacity) > capacity)
          throw new Error("Charges exceed maximum.");
        updated.charges = {
          max: capacity,
          current: remaining ?? capacity,
          daily: !!daily,
        };
      } else delete updated.charges;
      const summary = (x: Item) =>
        x.charges
          ? x.charges.current +
            "/" +
            x.charges.max +
            (x.charges.daily ? " daily" : " manual")
          : "None";
      diff("Charges", summary(item), summary(updated));
    }
    if (updated.category !== item.category) delete updated.stockId;
    if (repairStaff) updated.stockId = repairStaff.label;
    if (
      heldBulk(s).storage.some((b) => b.name === item.label && b.entries > 0) &&
      (updated.label !== item.label ||
        updated.location === "Storage" ||
        updated.location === "Companion" ||
        updated.category !== item.category)
    )
      throw new Error("Empty this container before renaming or storing it.");
    if (
      edits.location === "Storage" ||
      edits.location === "Companion" ||
      heldBulk(s).storage.some((b) => b.name === edits.location)
    ) {
      updated.equipped = false;
      updated.invested = false;
    }
    if (!updated.equipped || updated.category !== item.category)
      delete updated.grip;
    if (updated.invested && !updated.equipped)
      throw new Error("Equip the item before investing it.");
    if (updated.invested && (split || item.quantity) !== 1)
      throw new Error("Split out a single item before investing.");
    if (split) {
      item.quantity -= split;
      updated.quantity = split;
      updated.equipped = false;
      updated.invested = false;
      s.items.push(updated);
      diff(
        "Split " + label,
        item.quantity + split,
        item.quantity + " + " + split,
      );
    } else s.items[index] = updated;
    const { storage, issue } = heldBulk(s);
    if (issue) throw Error(issue);
    const over = storage.find((b) => b.used > b.capacity);
    if (over)
      throw new Error(
        over.name + " exceeds its capacity of " + over.capacity / 10 + " Bulk.",
      );
    for (const key of [
      "label",
      "category",
      "price",
      "bulk",
      "location",
      "notes",
      "invested",
      "equipped",
    ] as const) {
      const fmt = (x: Item) =>
        key === "price"
          ? x.price === undefined
            ? "Unknown"
            : moneyText(x.price)
          : key === "bulk"
            ? x.bulk === undefined
              ? "Unknown"
              : x.bulk / 10
            : x[key];
      diff(key, fmt(item), fmt(updated));
    }
    if (
      updated.invested &&
      !item.invested &&
      investments(s).used > investments(s).limit
    )
      throw Error(
        "Daily investment limit is " + investments(s).limit + " items.",
      );
    return "Edited " + label;
  }
  if (o.kind === "etch") {
    const { old, cost } = runeCost(item, o.rune);
    if (o.mode === "owned") {
      const rune = s.items[o.owned ?? -1];
      if (!rune || rune.stockId !== o.rune || !rune.quantity)
        throw new Error("Choose a matching rune you own.");
      if (old)
        throw new Error(
          "Use the price difference to upgrade an existing rune.",
        );
      diff(o.rune, rune.quantity, rune.quantity - 1);
      rune.quantity--;
    } else if (o.mode === "buy") pay(s, cost, diff);
    item.runes = [
      ...(item.runes ?? []).filter((x) => x !== old?.label),
      o.rune,
    ];
    if (item.price !== undefined) item.price += cost;
    diff(label, old?.label ?? "No rune", o.rune);
    warnings.push(
      "Confirm crafting, material limits and any transfer costs with the GM.",
    );
    return "Etched " + label;
  }
  if (o.kind === "equip") {
    if (
      !item.equipped &&
      item.category === "Armor" &&
      s.progress &&
      (hasWildHeritage(s.progress, "Hardshell Surki") ||
        s.progress.heritage === "Coral Athamaru")
    )
      throw Error(
        "Your natural armor cannot be removed or combined with other armor.",
      );
    if (
      !item.equipped &&
      item.category === "Armor" &&
      sizeFactor(item.size) !== carrier(s)
    )
      throw Error("Choose armor fitted to your size.");
    if (
      !item.equipped &&
      heldBulk(s).storage.some((b) => b.name === item.location)
    )
      throw new Error("Move this item out of its container first.");
    if (!item.equipped && item.location === "Companion")
      throw Error("Retrieve this item from your companion first.");
    if (!item.equipped && item.location === "Storage")
      throw new Error("Move this item out of storage first.");
    if (
      !item.equipped &&
      item.category === "Armor" &&
      s.items.some((x) => x.equipped && x.category === "Armor")
    )
      throw new Error("Stow your current armor first.");
    if (
      !item.equipped &&
      item.quantity > 1 &&
      ["Weapons", "Armor", "Shields"].includes(item.category ?? "")
    )
      throw new Error("Split one item from this stack to equip it.");
    item.equipped = !item.equipped;
    if (!item.equipped) delete item.grip;
    if (!item.equipped && item.invested) {
      diff("Invested", true, false);
      item.invested = false;
    }
    diff(
      label,
      item.equipped ? "Stowed" : "Equipped",
      item.equipped ? "Equipped" : "Stowed",
    );
    warnings.push(
      "Review situational effects and any bonuses already included in your baseline.",
    );
    return (item.equipped ? "Equipped " : "Stowed ") + label;
  }
  if (
    o.kind === "dispose" &&
    heldBulk(s).storage.some((b) => b.name === item.label && b.entries > 0)
  )
    throw new Error("Empty this container before removing it.");
  if (o.kind === "use" && (!expendable(item) || item.charges || !carried(item)))
    throw new Error(
      "Only consume carried ammunition, supplies, consumables or scrolls. Mark custom single-use items as Consumables.",
    );
  if (item.talismans) throw Error("Remove the talisman first.");
  const q = o.kind === "use" ? 1 : o.quantity;
  if (q > item.quantity) throw new Error("Not enough items.");
  if (o.kind === "dispose" && o.mode !== "drop") {
    const credit = returns(item, q, o.mode, o.custom);
    if (!credit) warnings.push("This sale pays no coins.");
    pay(s, -credit, diff);
  }
  diff(label, item.quantity, item.quantity - q);
  item.quantity -= q;
  if (!item.quantity) {
    item.equipped = false;
    delete item.grip;
    delete item.grease;
    item.invested = false;
  }
  if (o.kind === "use" && !o.drink)
    warnings.push("Check any additional item effects before confirming.");
  return (
    (o.kind === "use" ? "Used " : o.mode === "drop" ? "Removed " : "Sold ") +
    q +
    " × " +
    label
  );
}
