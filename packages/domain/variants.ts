import { skillKey } from "../content/creation.ts";
import type { Progress, Creation, Advancement } from "./progression.ts";

export const variants = {
  freeArchetype: "Free Archetype",
  dual: "Dual Class",
  gradual: "Gradual Attribute Boosts",
  paragon: "Ancestry Paragon",
  mythic: "Mythic",
  mythicTrials: "Mythic Trials",
  withoutLevel: "Proficiency without Level",
  automaticBonus: "Automatic Bonus Progression",
} as const;
export const variantKeys = Object.keys(variants) as (keyof typeof variants)[];
export function variantList(d?: Creation) {
  return variantKeys
    .filter((k) => d?.[k])
    .map((k) =>
      k === "dual" && d?.dual
        ? "Dual Class · " + d.dual.role + " " + d.dual.path
        : variants[k],
    );
}
export function boosted(p: Progress, level: number) {
  if (!p.origin?.gradual) return [];
  const start = Math.floor((level - 1) / 5) * 5 + 2;
  return p.journal
    .filter((j) => j.level >= start && j.level < level)
    .flatMap((j) => j.selection?.boosts ?? []);
}
const increases: Record<number, number[]> = {
  3: [1],
  6: [1],
  9: [2],
  13: [2, 1],
  15: [2, 1],
  17: [3, 1],
  20: [3, 2, 1],
};
export const assignments = (p: Progress, level: number) =>
  p.origin?.automaticBonus ? (increases[level] ?? []) : [];
export function skillOptions(p: Progress, value: number) {
  const pool = Array.from(
    new Set([...Object.keys(p.skills), ...Object.keys(skillKey)]),
  );
  return pool.filter((k) => (p.potency?.[k] ?? 0) === value - 1);
}
export function recommendPotency(p: Progress, level: number) {
  const ranks = assignments(p, level);
  if (!ranks.length) return undefined;
  return ranks.map(
    (v) =>
      skillOptions(p, v).sort(
        (a, b) => (p.skills[b] ?? 0) - (p.skills[a] ?? 0),
      )[0],
  );
}
export function applyPotency(
  p: Progress,
  level: number,
  d: Advancement,
  diff: (k: string, a: unknown, b: unknown) => void,
) {
  const ranks = assignments(p, level);
  if (ranks.length !== (d.potency?.length ?? 0))
    throw new Error("Check the number of skill potency choices.");
  if (!!d.apex !== !!(p.origin?.automaticBonus && level === 17))
    throw new Error(
      "Choose an apex attribute at level 17 with Automatic Bonus Progression.",
    );
  if (d.apex) {
    const k = d.apex;
    p.apex = { key: k, base: p.attributes[k] };
    p.attributes[k] = Math.max(4, p.attributes[k] + 1);
    diff("Apex · " + k, p.apex.base, p.attributes[k]);
  }
  const values = { ...p.potency };
  for (const [i, v] of ranks.entries()) {
    const key = d.potency![i];
    if (!skillOptions(p, v).includes(key))
      throw new Error("Choose an eligible skill for +" + v + " potency.");
    values[key] = v;
    diff(key + " · potency", v - 1, v);
  }
  if (ranks.length) p.potency = values;
}
const table: Record<string, number[]> = {
  "Weapon potency": [2, 10, 16],
  Striking: [4, 12, 19],
  "Armor potency": [5, 11, 18],
  Resilient: [8, 14, 20],
  Perception: [7, 13, 19],
};
export const automatic = (p: Progress, level: number, key: string) =>
  p.origin?.automaticBonus && Object.hasOwn(table, key)
    ? table[key].filter((v) => level >= v).length
    : undefined;
