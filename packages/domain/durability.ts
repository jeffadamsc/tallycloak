import type { Item } from "./economy.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { stockByName } from "../content/gear.ts";

// GM Core, Reinforcing Rune. Increases to Hardness and HP, then their caps.
const runes = [
  [3, 44, 8, 64],
  [3, 52, 10, 80],
  [3, 64, 13, 104],
  [5, 80, 15, 120],
  [5, 84, 17, 136],
  [7, 108, 20, 160],
];
function base(item: Item) {
  if (item.category !== "Shields" || item.material) return;
  const name = item.stockId ?? item.label;
  let hardness: number, max: number;
  if (name === "Buckler" || name === "Wooden shield") {
    hardness = 3;
    max = name === "Buckler" ? 6 : 12;
  } else if (name === "Steel shield" || name === "Tower shield") {
    hardness = 5;
    max = 20;
  } else return;
  if (item.runes?.length) {
    const rune = stockByName.get(item.runes[0])?.rune;
    if (item.runes.length !== 1 || rune?.family !== "Reinforcing") return;
    const [h, m, hCap, mCap] = runes[rune.tier - 1];
    hardness = Math.min(hardness + h, hCap);
    max = Math.min(max + m, mCap);
  }
  return { max, hardness, bt: max / 2 };
}
export function durability(item: Item) {
  if (item.quantity !== 1) return;
  const stats = item.durability ?? base(item);
  if (stats) {
    const max = item.quality
      ? Math.max(1, Math.floor(stats.max / 2))
      : stats.max;
    return {
      ...stats,
      max,
      bt: item.quality ? Math.floor(stats.bt / 2) : stats.bt,
      hp: max - (item.hpLost ?? 0),
    };
  }
}
export function unusable(item: Item) {
  const d = durability(item);
  return !!d && d.hp <= d.bt;
}
export function durabilityText(item: Item) {
  const d = durability(item);
  if (d)
    return (
      d.hp +
      "/" +
      d.max +
      " HP" +
      (d.hp === 0 ? " · Destroyed" : d.hp <= d.bt ? " · Broken" : "")
    );
}
export function heldShield(s: State) {
  return s.items.find(
    (x) =>
      x.equipped &&
      x.category === "Shields" &&
      x.quantity === 1 &&
      !unusable(x),
  );
}
export function changeItemHP(
  s: State,
  o: Extract<Op, { kind: "itemHP" | "durability" }>,
  diff: Diff,
) {
  const item = s.items[o.index];
  if (!item || item.quantity !== 1)
    throw Error("Set durability on one item at a time.");
  if (o.kind === "durability") {
    if (item.hpLost) throw Error("Repair damage before changing durability.");
    diff(
      item.label + " durability",
      JSON.stringify(item.durability),
      JSON.stringify(o.stats),
    );
    item.durability = o.stats;
    return "Set durability · " + item.label;
  }
  const d = durability(item);
  if (!d) throw Error("Set the item’s durability before applying damage.");
  if (!d.hp) throw Error("A destroyed item cannot be repaired.");
  const before = durabilityText(item);
  const lost = Math.max(0, Math.min(d.max, (item.hpLost ?? 0) - o.delta));
  if (lost) item.hpLost = lost;
  else delete item.hpLost;
  diff(item.label + " HP", before, durabilityText(item));
  return item.label + " · " + durabilityText(item);
}
