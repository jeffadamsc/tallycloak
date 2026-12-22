import { stock } from "../content/gear.ts";
import { craftFeat, knownFormula } from "./downtime.ts";
import { familiarLoad } from "./companions.ts";
import { carried } from "./economy.ts";
import { hasClass } from "./dual.ts";
import { quote, type Diff } from "./market.ts";
import { spend } from "./turn.ts";
import type { Op, State } from "./model.ts";

type Brew = Extract<Op, { kind: "alchemy" }>;
export function alchemist(s: State) {
  return (
    s.build.edition === "Remaster" &&
    ((hasClass(s, "Alchemist") && s.build.level > 0) ||
      s.progress?.origin?.apprentice?.role === "Alchemist")
  );
}
export function startingBook(s: State) {
  if (!alchemist(s)) return;
  s.alchemyPrep = s.time;
  const path =
    s.build.role === "Alchemist"
      ? s.progress?.path
      : s.progress?.origin?.dual?.path;
  const fields: Record<string, string[]> = {
    Bomber: ["Acid flask (lesser)", "Bottled lightning (lesser)"],
    Chirurgeon: ["Antidote (lesser)", "Antiplague (lesser)"],
    Mutagenist: ["Bestial Mutagen (Lesser)", "Cognitive Mutagen (Lesser)"],
    Toxicologist: ["Arsenic", "Giant Centipede Venom"],
  };
  s.formulas = [
    "Alchemist’s fire (lesser)",
    "Frost vial (lesser)",
    "Cheetah's Elixir (Lesser)",
    "Elixir of life (minor)",
    "Glue Bomb (Lesser)",
    "Smoke Ball (Lesser)",
    ...(fields[path ?? ""] ?? []),
  ].map((id) => ({ id, rarity: 0 }));
}
export function familiarBrew(s: State, ability: string) {
  return (
    !!s.familiar?.hp && familiarLoad(s, s.familiar).names.includes(ability)
  );
}
export function alchemyLimit(s: State) {
  if (s.build.level === 0) return 2;
  const feat = (name: string) =>
    s.progress?.feats.some((f) => f.label === name);
  const base = feat("Advanced Efficient Alchemy")
    ? s.build.level >= 16
      ? 10
      : 8
    : feat("Efficient Alchemy")
      ? 6
      : 4;
  return Math.max(
    0,
    base +
      (s.progress?.attributes.Int ?? 0) +
      Number(familiarBrew(s, "Extra Alchemy")),
  );
}
export function alchemyStock(s: State, unknown = false) {
  return stock.filter(
    (x) =>
      x.level <= Math.max(1, s.build.level) &&
      (x.category === "Consumables" || x.detail?.includes("Consumable")) &&
      craftFeat(x) === "Alchemical Crafting" &&
      knownFormula(s, x.label, 0) !== unknown,
  );
}
export function expireAlchemy(
  s: State,
  diff: Diff,
  event: "time" | "turn" | "prepare" | "end",
) {
  for (const x of s.items) {
    const item = x.infused;
    if (!item || !x.quantity) continue;
    if (
      event === "prepare" ||
      item.until <= s.time ||
      (event === "turn" && item.method !== "Advanced") ||
      (event === "end" && item.method === "Quick vial")
    ) {
      diff(x.label + " · infused", x.quantity, "Expired");
      x.quantity = 0;
      x.equipped = false;
    }
  }
  if (event === "prepare") {
    delete s.advancedUsed;
    delete s.extraVialUsed;
    if (alchemist(s)) s.alchemyPrep = s.time;
  }
}
export function canPrepareAlchemy(s: State) {
  return (
    !s.turn &&
    s.alchemyPrep !== null &&
    (s.alchemyPrep ?? s.time) === s.time &&
    !s.preparationPending
  );
}
export function brew(s: State, o: Brew, diff: Diff) {
  if (!alchemist(s)) throw Error("Requires Alchemist.");
  const daily = o.method === "Advanced",
    qty = o.quantity ?? 1;
  if (!daily && s.build.level === 0)
    throw Error("Apprentices only gain Advanced Alchemy.");
  if (!daily && qty !== 1) throw Error("Create one quick item at a time.");
  const vial = s.pools.find((x) => x.label === "Versatile vials");
  if (o.method === "Extra Vial") {
    if (!vial || !familiarBrew(s, "Extra Vial") || s.extraVialUsed)
      throw Error("An adjacent familiar can provide Extra Vial once per day.");
    if (vial.current === vial.max) throw Error("Vial pool is full.");
    spend(s, { kind: "activity", label: "Interact", cost: 1 }, diff);
    s.extraVialUsed = true;
    diff(vial.label, vial.current, ++vial.current);
    return "Extra Vial";
  }
  if (daily) {
    if (!canPrepareAlchemy(s))
      throw Error("Use Advanced Alchemy during daily preparations.");
    const used = s.advancedUsed ?? 0;
    if (used + qty > alchemyLimit(s))
      throw Error("Exceeds the daily Advanced Alchemy allotment.");
    diff("Advanced Alchemy", used, used + qty);
    s.advancedUsed = used + qty;
  } else {
    if (
      !o.toolkit &&
      !s.items.some(
        (x) =>
          x.equipped &&
          carried(x) &&
          (x.stockId ?? x.label) === "Alchemist’s toolkit",
      )
    )
      throw Error("Wear or hold an alchemist’s toolkit and have a free hand.");
    spend(s, { kind: "activity", label: "Quick Alchemy", cost: 1 }, diff);
    if (o.method === "Quick") {
      if (!vial?.current) throw Error("Spend one versatile vial.");
      diff(vial.label, vial.current, --vial.current);
    }
  }
  const tier =
    s.build.level >= 18
      ? "major"
      : s.build.level >= 12
        ? "greater"
        : s.build.level >= 4
          ? "moderate"
          : "lesser";
  const id = o.id;
  if (o.method !== "Quick vial" && !alchemyStock(s).some((x) => x.label === id))
    throw Error(
      "Choose a known alchemical consumable formula at or below your level.",
    );
  const item =
    o.method === "Quick vial"
      ? {
          label: "Versatile vial (" + tier + ")",
          category: "Consumables" as const,
          bulk: 0,
          pack: 1,
        }
      : quote({ id: id!, quantity: 1, mode: "free" }).item;
  s.items.push({
    ...item,
    quantity: qty,
    equipped: !daily,
    price: 0,
    pack: 1,
    infused: { method: o.method, until: s.time + (daily ? 86400 : 6) },
  });
  diff(item.label + " · infused", undefined, qty);
  return (daily ? "Advanced" : "Quick") + " Alchemy · " + item.label;
}
