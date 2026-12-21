import { stockByName } from "../content/gear.ts";
import { durability } from "./durability.ts";
import { weapons } from "./strikes.ts";
import type { State, Op } from "./model.ts";
import type { Item } from "./economy.ts";
import type { Degree } from "./dice.ts";

export type Oil = {
  hint: string;
  seconds?: number;
  slot?: "weapon" | "armor" | "gear" | "item";
  tier?: number;
  heal?: string;
  limit?: number;
  counter?: [number, number];
  hands?: number;
};
export const oils = new Map<string, Oil>();
function add(name: string, hint: string, extra: Omit<Oil, "hint"> = {}) {
  oils.set(name, { hint, ...extra });
}
for (const [n, tier] of ["", " (Greater)", " (Major)"].entries()) {
  add(
    "Oil of Potency" + tier,
    "Grant +" +
      (n + 1) +
      " potency and " +
      (n + 2) +
      " weapon dice or +" +
      (n + 1) +
      " resilient armor.",
    { slot: "gear", tier: n + 1, seconds: 60 },
  );
  if (n === 2) continue;
  add(
    "Oil of Weightlessness" + tier,
    "Reduce an item of up to " + (n + 1) + " Bulk to negligible.",
    { slot: "item", limit: (1 + n) * 10, seconds: n ? 28800 : 3600 },
  );
  add(
    "Oil of Dynamism" + tier,
    "Animate an object up to level " +
      (n ? 11 : 3) +
      ". Command it now. Maximum four minions.",
    { seconds: 60 },
  );
  add(
    "Salve of Antiparalysis" + tier,
    "Counteract magical paralysis." + (n ? " Also reverse petrification." : ""),
    { counter: n ? [6, 31] : [3, 22] },
  );
}
for (const [i, grade] of [
  "Minor",
  "Lesser",
  "Moderate",
  "Greater",
  "Major",
].entries()) {
  add(
    "Oil of Unlife (" + grade + ")",
    "Restore HP to a creature with void healing, including incorporeal undead.",
    { hands: 1, heal: ["1d8", "2d8+5", "3d8+10", "6d8+20", "8d8+30"][i] },
  );
}
add(
  "Shielding Salve",
  "+1 circumstance to AC. Prevent 5 damage from the first physical attack or Force Barrage to hit, then end.",
  { seconds: 6 },
);
add("Tricky Liniment", "+2 item to Acrobatics to Escape or Squeeze.", {
  slot: "armor",
  seconds: 28800,
});
add(
  "Oil of Revelation",
  "First wound illuminates for 1 minute. Negate poor light and reveal invisible targets as hidden.",
  { slot: "weapon", seconds: 3600 },
);
add(
  "Antimagic Oil",
  "Ignore magic below level 20 except this armor and attacking weapons’ fundamental runes. Suppress your own magic too.",
  { slot: "armor", seconds: 60 },
);
add(
  "Nectar of Purification",
  "Cast rank 1 Cleanse Cuisine on the food or drink.",
);
add(
  "Obfuscation Oil",
  "Ward against detection, revelation and scrying through rank 8. Remove with acid.",
  { slot: "item", seconds: 0, limit: 30 },
);
add(
  "Oil of Animation",
  "Animated melee weapon until a failed flat check makes it fall.",
  { slot: "weapon", seconds: 0 },
);
add(
  "Oil of Keen Edges",
  "Piercing or slashing melee weapon. A hit on a natural 19 becomes a critical hit.",
  { slot: "weapon", seconds: 60 },
);
add(
  "Oil of Mending",
  "Restore 10 HP to a non-magical item of 1 Bulk or less.",
  { slot: "item", limit: 10 },
);
add(
  "Oil of Repulsion",
  "After a melee hit the attacker saves against Fortitude DC 28. Failure pushes it up to 10 feet. Critical failure also knocks it prone.",
  { slot: "armor", seconds: 60 },
);
export function oilTarget(item: Item, label: string) {
  const spec = oils.get(label);
  if (!spec?.slot || item.quantity !== 1 || item.location === "Storage")
    return false;
  if (
    spec.limit !== undefined &&
    (item.bulk === undefined ||
      item.bulk + (item.category === "Armor" && !item.equipped ? 10 : 0) >
        spec.limit)
  )
    return false;
  if (label === "Oil of Mending")
    return (
      !!item.hpLost &&
      !!durability(item)?.hp &&
      !item.runes?.length &&
      !/\bmagical\b/i.test(
        stockByName.get(item.stockId ?? item.label)?.detail ?? "",
      )
    );
  const armor = item.category === "Armor",
    weapon = item.category === "Weapons" || item.category === "Staves";
  if (spec.slot === "armor") return armor;
  if (spec.slot === "gear") return armor || weapon;
  if (spec.slot === "item") return true;
  const w = weapons.get(
    item.category === "Staves" ? "Staff" : (item.stockId ?? item.label),
  );
  return (
    weapon &&
    (label === "Oil of Revelation" ||
      (!w?.ranged &&
        (label !== "Oil of Keen Edges" || w?.type !== "bludgeoning")))
  );
}
export function oilEffect(s: State, label: string, index?: number): Op[] {
  const spec = oils.get(label)!;
  const item = index === undefined ? undefined : s.items[index];
  if (spec.slot && (!item || !oilTarget(item, label)))
    throw Error("Select an eligible item.");
  if (label === "Oil of Mending")
    return [{ kind: "itemHP", index: index!, delta: 10 }];
  if (spec.seconds === undefined) return [];
  const key = label.split(" (")[0] + (item ? " · " + item.label : "");
  return [
    {
      kind: "condition",
      label: key,
      value: spec.tier ?? 1,
      seconds: spec.seconds,
      ...(label === "Shielding Salve"
        ? { adjustment: { targets: ["AC"], type: "circumstance", amount: 1 } }
        : {}),
    },
  ];
}
export function keenResult(
  grade: Degree | undefined,
  face: number,
  keen: boolean,
) {
  return keen && face === 19 && grade === "Success"
    ? "Critical success"
    : grade;
}
