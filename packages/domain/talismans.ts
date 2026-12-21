import { talismans, type Talisman } from "../content/talismans.ts";
import { stockByName } from "../content/gear.ts";
import { active } from "./health.ts";
import { training } from "./builder.ts";
import { spend, unavailable } from "./turn.ts";
import { skillCheck } from "./engine.ts";
import { strikes, weapons } from "./strikes.ts";
import { hasFeat } from "./feat-rules.ts";
import { trade, type Diff } from "./market.ts";
import type { Item } from "./economy.ts";
import type { Op, State } from "./model.ts";
import { unusable, durability } from "./durability.ts";
import type { Degree } from "./dice.ts";

export function affixCost(s: State) {
  const quick = hasFeat(s, "Quick Fix");
  const rapid = quick || hasFeat(s, "Rapid Affixture");
  const encounter =
    rapid &&
    ((quick && s.build.level >= 12) || skillCheck(s, "Crafting")?.rank === 4);
  const cost = encounter ? 3 : 0;
  const seconds = cost ? 0 : rapid ? 60 : 600;
  const timing = cost ? undefined : ("Exploration" as const);
  return {
    cost,
    seconds,
    timing,
    quick,
    blocked: unavailable(s, cost, "Affix a Talisman", timing),
  };
}
export function accepts(s: State, item: Item, name: string) {
  const rule = talismans.get(name);
  if (
    !rule ||
    !rule.slots.some(
      (k) =>
        item.category === k || (k === "Weapons" && item.category === "Staves"),
    ) ||
    item.location === "Storage" ||
    item.quantity !== 1 ||
    item.talismans?.includes(name)
  )
    return false;
  if (
    item.talismans?.length &&
    (!hasFeat(s, "Talismanic Sage") ||
      s.items.some((i) => i.talismans?.length === 2))
  )
    return false;
  if (rule.melee && weapons.get(item.stockId ?? item.label)?.ranged)
    return false;
  const max = name.includes("Low-Grade")
    ? 8
    : name.includes("Standard-Grade")
      ? 15
      : Infinity;
  return (stockByName.get(item.stockId ?? item.label)?.level ?? 0) <= max;
}
function detach(item: Item, name: string) {
  if (!item.talismans?.includes(name)) throw Error("No matching talisman.");
  item.talismans = item.talismans.filter((t) => t !== name);
  if (!item.talismans.length) delete item.talismans;
}
export function affix(s: State, o: Extract<Op, { kind: "affix" }>, diff: Diff) {
  const item = s.items[o.index];
  const { cost, timing, seconds } = affixCost(s);
  if (!item || item.location === "Storage")
    throw Error("Choose carried equipment.");
  const title = o.remove ? "Remove a Talisman" : "Affix a Talisman";
  spend(s, { kind: "activity", label: title, cost, timing }, diff);
  if (o.remove && o.from === undefined) {
    detach(item, o.remove);
    const data = stockByName.get(o.remove);
    if (!data || !talismans.has(o.remove)) throw Error("Unknown talisman.");
    const held = s.items.find(
      (x) => (x.stockId ?? x.label) === o.remove && x.location !== "Storage",
    );
    if (held) held.quantity++;
    else
      s.items.push({
        stockId: data.label,
        label: data.label,
        quantity: 1,
        category: "Consumables",
        price: data.price,
        bulk: data.bulk,
        equipped: false,
      });
    diff(item.label, o.remove, "Recovered");
  } else {
    const source = o.from === undefined ? undefined : s.items[o.from];
    const name = source?.stockId ?? source?.label;
    if (!name || o.remove || !accepts(s, item, name))
      throw Error("Choose a compatible item with an open talisman slot.");
    trade(s, { kind: "use", index: o.from! }, diff, []);
    (item.talismans ??= []).push(name);
    diff(item.label, "Open slot", name);
  }
  return { seconds, title };
}
export function attached(s: State) {
  return s.items.flatMap((item, index) =>
    item.location === "Storage"
      ? []
      : (item.talismans ?? []).flatMap((label) => {
          const rule = talismans.get(label);
          if (!rule) return [];
          const cost =
            label === "Viper's Fang" && hasFeat(s, "Reactive Strike")
              ? 0
              : rule.cost;
          const suffix =
            " · " +
            item.label +
            (s.items.some(
              (x) =>
                x !== item &&
                x.label === item.label &&
                x.talismans?.includes(label),
            )
              ? " #" + (index + 1)
              : "");
          const name = "Activate " + label + suffix;
          return [
            {
              item,
              index,
              label,
              rule,
              cost,
              name,
              remove: "Remove " + label + suffix,
            },
          ];
        }),
  );
}
export type Attached = ReturnType<typeof attached>[number];
export function talismanBlocked(s: State, x: Attached) {
  const { item, index, label, cost, rule } = x;
  if (!item.equipped || unusable(item) || item.broken)
    return "Equip and repair " + item.label + " before activation.";
  if (rule.training && skillCheck(s, rule.training)?.rank === 0)
    return "Requires trained " + rule.training + ".";
  if (label === "Flame Navette" && active(s, "Used · Flame Navette"))
    return "Already used today.";
  if (
    label === "Eye of Apprehension" &&
    s.progress?.source === "guided" &&
    training(s.build.role, s.progress, s.build.level, 0) < 3
  )
    return "Requires master Perception.";
  if (
    label === "Viper's Fang" &&
    (strikes(s).find((w) => w.itemIndex === index)?.rank ?? 0) < 3
  )
    return "Requires master weapon proficiency.";
  if (label.startsWith("Iron ") && rule.melee && s.turn && !s.turn.attacks)
    return "Press requires an earlier attack.";
  return unavailable(s, cost, label, cost ? undefined : "Triggered free");
}
export function discharge(
  s: State,
  o: Extract<Op, { kind: "discharge" }>,
  diff: Diff,
) {
  const x = attached(s).find((t) => t.index === o.index && t.label === o.label);
  if (!x) throw Error("No matching talisman.");
  const problem = talismanBlocked(s, x);
  if (problem) throw Error(problem);
  const { item, label, rule, cost } = x;
  spend(
    s,
    {
      kind: "activity",
      label,
      cost,
      timing: cost ? undefined : "Triggered free",
      trigger: rule.trigger,
      attacks:
        label === "Iron Cube"
          ? 2
          : rule.melee ||
              ["Bronze Bull Pendant", "Shark Tooth Charm"].includes(label)
            ? 1
            : 0,
    },
    diff,
  );
  detach(item, label);
  diff(item.label, label, "Discharged");
  if (label === "Mending Lattice" && item.hpLost) {
    diff(item.label + " HP", durability(item)?.hp, durability(item)?.max);
    delete item.hpLost;
  }
  return "Activated " + label;
}
export function talismanEffect(x: Attached, material?: string): Op[] {
  const { label, rule, item } = x;
  if (label === "Flame Navette")
    return [
      {
        kind: "condition",
        label: "Used · Flame Navette",
        value: 1,
        seconds: 0,
      },
    ];
  if (!rule.seconds) return [];
  const invisible = ["Fade Band", "Vanishing Coin", "Ghost Dust"].includes(
    label,
  );
  const name = invisible
    ? "Invisible"
    : rule.tier
      ? "Potency Crystal · " + item.label
      : label === "Tiger Menuki"
        ? label + " · " + item.label
        : material
          ? material + " · " + item.label
          : label;
  return [
    {
      kind: "condition",
      label: name,
      origin: invisible ? label : undefined,
      seconds: rule.seconds,
      value: label === "Iron Medallion" ? 2 : (rule.tier ?? 1),
    },
  ];
}
export function talismanGrade(label: string, grade?: Degree) {
  if (
    ["Mesmerizing Opal", "Savior Spike", "Shark Tooth Charm"].includes(label)
  ) {
    if (grade === "Success") return "Critical success";
    if (grade === "Critical failure") return "Failure";
  }
  if (label === "Monkey Pin" && grade === "Critical failure") return "Failure";
  return grade;
}
export function talismanResult(rule: Talisman, grade: Degree) {
  return grade.endsWith("ailure")
    ? rule.result?.(grade === "Critical failure")
    : "Unaffected";
}
