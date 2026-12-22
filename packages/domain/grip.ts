import type { Item } from "./economy.ts";
import type { Op, State } from "./model.ts";
import type { Diff } from "./market.ts";
import { active, spend } from "./turn.ts";
import { weaponProfile } from "../content/core-weapons.ts";
import { stockByName } from "../content/gear.ts";

// Equipped includes worn armor, attachments and other objects outside a grasp.
export function heldItem(item: Item) {
  if (!item.equipped || item.location === "Storage" || item.quantity !== 1)
    return false;
  const key = item.stockId ?? item.label;
  if (
    ["Buckler", "Gauntlet", "Spiked gauntlet"].includes(key) ||
    /Free-Hand|Attached/i.test(weaponProfile.get(key)?.traits ?? "")
  )
    return false;
  return (
    [
      "Weapons",
      "Shields",
      "Staves",
      "Wands",
      "Scrolls",
      "Tools",
      "Other",
    ].includes(item.category ?? "Other") ||
    /\bheld\b/i.test(stockByName.get(key)?.detail ?? "")
  );
}

export function gripPenalty(item?: Item) {
  const penalty = (source: string) => ({
    source: source + " · " + item!.label,
    type: "circumstance",
    value: -2,
  });
  return [
    ...(item?.grip === "loose" ? [penalty("Disarm")] : []),
    ...(item?.grease?.usage === "check" ? [penalty("Grease")] : []),
  ];
}

export function changeGrip(
  s: State,
  op: Extract<Op, { kind: "grip" }>,
  diff: Diff,
) {
  const item = s.items[op.index];
  const { action, face } = op;
  if (action === "Pick up") {
    if (item?.grip !== "dropped") throw Error("Choose a dropped item.");
  } else if (!item || !heldItem(item))
    throw Error("Choose a single held item.");
  const label = action + " " + item.label;
  if (action === "Regrip" || action === "Pick up") {
    if (action === "Regrip" && item.grip !== "loose")
      throw Error("Choose an item with a weakened grip.");
    const remaster = s.build.edition === "Remaster";
    if (remaster && active(s, "Restrained"))
      throw Error("Restrained prevents Interact.");
    const grabbed = remaster && active(s, "Grabbed");
    if (grabbed && !face) throw Error("Roll the Grabbed flat check.");
    spend(
      s,
      { kind: "activity", cost: 1, label: "Interact", detail: label },
      diff,
    );
    if (grabbed) {
      diff(
        "Grabbed flat check",
        "DC 5",
        face + (face! < 5 ? " · Disrupted" : " · Success"),
      );
      if (face! < 5) return "Disrupted · " + label;
    }
    if (action === "Pick up" && item.grease?.usage === "pickup") {
      if (!op.grade)
        throw Error("Grease requires Acrobatics or Reflex to pick this up.");
      diff("Grease · " + item.label, "On the ground", op.grade);
      if (op.grade.endsWith("ailure")) return "Failed to pick up " + item.label;
    }
    diff(
      item.label,
      action === "Regrip" ? "Weakened grip" : "On the ground",
      "Firm grip",
    );
    item.equipped = true;
    delete item.grip;
  } else if (action === "Loosen") {
    diff(
      item.label,
      item.grip ? "Already weakened" : "Firm grip",
      "Weakened grip",
    );
    item.grip = "loose";
  } else {
    diff(item.label, item.grip ? "Weakened grip" : "Held", "On the ground");
    item.grip = "dropped";
    item.equipped = false;
    if (item.invested) item.invested = false;
  }
  return label;
}

export function greaseTarget(item: Item) {
  if (
    item.quantity !== 1 ||
    item.location === "Storage" ||
    (item.bulk ?? 0) > 10
  )
    return;
  if (item.grip === "dropped") return "pickup";
  if (heldItem(item)) return "check";
  if (item.equipped) return "worn";
}
export function greaseItem(
  s: State,
  op: Extract<Op, { kind: "grease" }>,
  diff: Diff,
) {
  const item = s.items[op.index];
  const usage = item && greaseTarget(item);
  if (!usage)
    throw Error("Choose a single equipped or dropped item of at most 1 Bulk.");
  const name = "Grease · " + item.label;
  if (usage === "check") {
    if (!op.grade)
      throw Error("Resolve the holder's Acrobatics check or Reflex save.");
    if (op.grade === "Critical failure") {
      changeGrip(s, { kind: "grip", index: op.index, action: "Drop" }, diff);
      diff(name, "Held", "Released into an adjacent square chosen by the GM");
      return name;
    }
    if (op.grade !== "Failure") {
      diff(name, "Held", op.grade);
      return name;
    }
  }
  item.grease = {
    usage,
    until: s.time + 60,
    ...(usage === "pickup" && op.dc !== undefined ? { dc: op.dc } : {}),
  };
  diff(
    name,
    item.label,
    (usage === "pickup"
      ? "Check before pickup"
      : usage === "worn"
        ? "+2 circumstance to Fortitude saves against Grapple"
        : "−2 circumstance to checks with this item") + " · 1 minute",
  );
  return name;
}
