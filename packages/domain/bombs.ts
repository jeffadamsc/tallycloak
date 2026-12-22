import { stock } from "../content/gear.ts";
import { proficiency } from "./builder.ts";
import type { Degree } from "./dice.ts";
import { otherState } from "./dual.ts";
import { penalties, stack } from "./engine.ts";
import { curseValue } from "./oracle.ts";
import type { State, Op } from "./model.ts";
import { rankAt, specialization } from "./strikes.ts";
import { unavailable, active } from "./turn.ts";
import { automatic } from "./variants.ts";

const types = new Map([
  ["Blight Bomb", "poison"],
  ["Crystal Shards", "piercing"],
  ["Ghost Charge", "vitality"],
  ["Dread Ampoule", "mental"],
  ["Acid flask", "acid"],
  ["Alchemist’s fire", "fire"],
  ["Bottled lightning", "electricity"],
  ["Frost vial", "cold"],
  // Retain the original stock id for saved Thunderstones.
  ["Thunderstone", "sonic"],
]);
const grades = ["lesser", "moderate", "greater", "major"];
const bombs = stock.flatMap((x) => {
  const [name, tier] = x.label.split(" (");
  const type = types.get(name);
  if (!type || !tier) return [];
  const bonus = grades.indexOf(tier.slice(0, -1).toLowerCase());
  if (bonus < 0) return [];
  const splash = bonus + (type === "piercing" ? 3 : 1);
  const direct =
    type === "acid"
      ? "1"
      : bonus +
        1 +
        (["sonic", "poison", "piercing"].includes(type)
          ? "d4"
          : ["fire", "vitality"].includes(type)
            ? "d8"
            : "d6");
  return [
    {
      label: x.label.replace("Thunderstone", "Blasting stone"),
      type,
      direct,
      splash,
      bonus,
      dc: type === "sonic" ? [17, 20, 28, 36][bonus] : undefined,
    },
  ];
});
export const bombNames = [
  ...bombs.map((b) => b.label),
  "Holy water",
  "Unholy Water",
];
export type Bomb = (typeof bombs)[number];
export function thrownGuide(label: string): Bomb | undefined {
  if (/^(un)?holy water$/i.test(label.trim()))
    return {
      label: /^un/i.test(label.trim()) ? "Unholy Water" : "Holy water",
      type: "spirit",
      direct: "1d6",
      splash: 1,
      bonus: 0,
      dc: undefined,
    };
  return bombGuide(label);
}
export function bombGuide(label: string) {
  const vial = /^Versatile vial \((lesser|moderate|greater|major)\)$/i.exec(
    label,
  );
  if (vial) {
    const bonus = grades.indexOf(vial[1].toLowerCase());
    return {
      label,
      type: "acid",
      bonus,
      direct: bonus + 1 + "d6",
      splash: bonus + 1,
      dc: undefined,
    };
  }
  const name = label
    .trim()
    .toLowerCase()
    .replaceAll("'", "’")
    .replace("thunderstone", "blasting stone");
  return bombs.find((b) => b.label.toLowerCase() === name);
}
type Splash = { amount: number; radius: number };
function splashModes(s: State, b: Bomb) {
  if (b.type === "spirit") return [{ amount: 1, radius: 5 }];
  const p = s.progress,
    level = s.build.level;
  const bomber = p?.path === "Bomber" || p?.origin?.dual?.path === "Bomber";
  const expanded = p?.feats.some((f) => f.label === "Expanded Splash");
  const int = p?.attributes.Int ?? 0,
    greater = bomber && level >= 13;
  const amounts = [b.splash];
  if (bomber && level >= 5 && Math.max(1, int) !== b.splash)
    amounts.push(Math.max(1, int));
  return amounts
    .sort((a, b) => b - a)
    .flatMap((amount) => {
      const modes: Splash[] = [{ amount, radius: 5 }];
      if (bomber) modes.push({ amount, radius: 0 });
      if (greater) modes.push({ amount, radius: 10 });
      if (expanded) {
        const boosted = amount + Math.max(0, int);
        if (!greater || boosted !== amount)
          modes.push({ amount: boosted, radius: 10 });
        if (greater) modes.push({ amount: boosted, radius: 15 });
      }
      return modes;
    });
}
export function bombOutcome(
  b: Bomb,
  grade: Degree,
  criticalImmune = false,
  mode: Splash = { amount: b.splash, radius: 5 },
) {
  const hit = grade === "Success" || grade === "Critical success";
  const factor = hit
    ? grade === "Critical success" && !criticalImmune
      ? 2
      : 1
    : 0;
  const splash = grade === "Critical failure" ? 0 : mode.amount;
  const nearby = hit && mode.radius ? splash : 0;
  const persistent =
    hit && b.type === "piercing"
      ? { label: "bleed", formula: String(factor) }
      : hit && b.type === "poison"
        ? { label: "poison", formula: b.splash * factor + "d4" }
        : hit &&
            ["fire", "acid"].includes(b.type) &&
            !b.label.toLowerCase().startsWith("versatile vial")
          ? {
              label: b.type,
              formula:
                String(b.splash * factor) + (b.type === "acid" ? "d6" : ""),
            }
          : undefined;
  const slow = [5, 10, 10, 15][b.bonus];
  const effect = !hit
    ? undefined
    : b.type === "mental"
      ? { label: "Frightened", value: factor, seconds: 0 }
      : b.type === "vitality"
        ? { label: "Enfeebled", value: b.bonus >= 2 ? 2 : 1, seconds: 6 }
        : b.type === "electricity"
          ? { label: "Off-guard", value: 1, seconds: 6 }
          : b.type === "cold"
            ? {
                label: "Frost vial",
                value: slow,
                seconds: 6,
                adjustment: {
                  targets: ["Speed"],
                  amount: -slow,
                  type: "status" as const,
                },
              }
            : undefined;
  const note =
    b.type === "spirit"
      ? "Only creatures with the " +
        (b.label === "Unholy Water" ? "holy" : "unholy") +
        " trait take damage."
      : b.type === "vitality"
        ? "Only against undead or void healing. If the primary target takes damage, apply enfeebled " +
          (b.bonus >= 2 ? 2 : 1) +
          " until your next turn."
        : b.type === "mental" && hit
          ? "Frightened " + factor
          : b.type === "piercing" && hit
            ? factor +
              " persistent bleed and −5 feet to Speed while bleeding. Interact to assist recovery."
            : persistent
              ? persistent.formula + " persistent " + b.type
              : effect?.label === "Off-guard"
                ? "Off-guard until the thrower’s next turn"
                : effect
                  ? "−" +
                    slow +
                    " feet to Speeds until the end of the target’s next turn"
                  : b.dc && hit
                    ? "Within 10 feet, Fortitude DC " +
                      b.dc +
                      " or Deafened until the end of the creature’s next turn"
                    : "";
  return { factor, splash, nearby, persistent, effect, note } as const;
}
export function bombAttack(s: State, b: Bomb, draw = false) {
  const p = s.progress,
    level = s.build.level;
  const feat = (name: string) => p?.feats.some((f) => f.label === name);
  const holy = b.type === "spirit";
  const w = { group: holy ? "Vial" : "Bomb", simple: holy };
  const other = p?.origin?.dual;
  const rank = Math.max(
    rankAt(s, w, false),
    other ? rankAt(otherState(s), w, false) : 0,
  );
  const trained = proficiency(level, rank, p);
  const item = (p && automatic(p, level, "Weapon potency")) ?? b.bonus;
  const base = penalties(
    s,
    "Dex",
    "attack",
    undefined,
    p?.origin?.automaticBonus ? 0 : item,
  );
  const mods =
    curseValue(s, "Tempest") >= 2
      ? stack([
          ...base.applied,
          ...base.suppressed,
          { source: "Cursebound", type: "circumstance", value: -2 },
        ])
      : base;
  const map = -5 * Math.min(s.turn?.attacks ?? 0, 2);
  const modifier = p
    ? p.attributes.Dex + trained + item + mods.total + map
    : null;
  const spec = p
    ? Math.max(
        specialization(s.build.role, level, rank, 0),
        other ? specialization(other.role, level, rank, 0) : 0,
      )
    : 0;
  const dmg = penalties(s, "Dex", "damage");
  const n = spec + dmg.total;
  const direct =
    b.direct + (n > 0 ? " + " + n : n < 0 ? " − " + Math.abs(n) : "");
  const quick = !!(!holy && draw && feat("Quick Bomber"));
  const cost = draw && !quick ? 2 : 1;
  const blocked = active(s, "Restrained")
    ? "Escape before throwing this item"
    : unavailable(s, cost, quick ? "Quick Bomber" : "Strike");
  return {
    splashOptions: splashModes(s, b),
    modifier,
    trained,
    item,
    mods,
    map,
    direct,
    range: !holy && feat("Far Lobber") ? 30 : 20,
    cost,
    quick,
    blocked,
    spec,
    dmg,
  };
}
export function throwBomb(
  s: State,
  index: number,
  grade: Degree,
  draw: boolean,
  mode = 0,
): Op[] {
  const x = s.items[index],
    b = x && thrownGuide(x.stockId ?? x.label);
  if (
    !b ||
    !x.quantity ||
    x.location === "Storage" ||
    x.location === "Companion" ||
    x.category !== "Consumables"
  )
    throw Error("Choose a carried bomb");
  const { quick, blocked, splashOptions } = bombAttack(s, b, draw);
  if (blocked) throw Error(blocked);
  const choice = splashOptions[mode];
  if (!choice) throw Error("Select a valid splash area");
  const { splash, nearby, note } = bombOutcome(b, grade, false, choice);
  const detail = [
    b.label,
    grade,
    splash
      ? splash +
        " " +
        b.type +
        " splash" +
        (nearby ? " within " + choice.radius + " feet" : " to target only")
      : "No damage",
    note,
  ]
    .filter(Boolean)
    .join(" · ");
  const ops: Op[] = [];
  if (draw && !quick)
    ops.push({
      kind: "activity",
      label: "Interact",
      cost: 1,
      detail: "Draw " + b.label,
    });
  ops.push(
    {
      kind: "activity",
      label: quick ? "Quick Bomber" : "Strike",
      cost: 1,
      attacks: 1,
      detail,
    },
    { kind: "use", index },
  );
  return ops;
}
