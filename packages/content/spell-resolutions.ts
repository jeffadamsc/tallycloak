// Player Core / Player Core 2. See spellRules for each spell's source link.
// These calculations use the effective casting rank, including focus spells.
import type { Degree } from "../domain/dice.ts";

export function summonLimit(key: string, rank: number) {
  if (!key.startsWith("summon ") || key === "summon instrument") return;
  const level = [-1, 1, 2, 3, 5, 7, 9, 11, 13, 15][rank - 1];
  return key === "summon lesser servitor" ? Math.min(level, 3) : level;
}
export function barrier(key: string, rank: number) {
  const steps = Math.floor((rank - 5) / 2);
  switch (key) {
    case "wall of ice":
      return {
        hp: 40 + 10 * steps,
        hardness: 10,
        unit: "10-foot section",
        extra:
          "Weakness 15 to fire. Crossing ice rubble deals " +
          (2 + steps) +
          "d6 cold.",
      };
    case "wall of flesh":
      return {
        hp: 75 + 10 * steps,
        hardness: 0,
        unit: "5-foot section",
        extra: "Mouths deal " + (2 + steps) + "d6 piercing on a hit.",
      };
    case "wall of stone":
      return { hp: 50 + 15 * steps, hardness: 14, unit: "10-foot section" };
    case "wall of force":
      return {
        hp: 60 + 20 * Math.floor((rank - 6) / 2),
        hardness: 30,
        unit: "wall",
      };
    case "moonlight bridge":
      return {
        hp: 60 + 20 * (rank - 6),
        hardness: 30,
        unit: "bridge",
        extra:
          "Up to " +
          (120 + 20 * (rank - 6)) +
          " × " +
          (10 + 5 * (rank - 6)) +
          " feet. Only force, spirit or ghost touch can damage it.",
      };
    case "protector tree":
      return {
        hp: 10 * rank,
        hardness: 0,
        unit: "tree",
        extra:
          "Intercept a Strike against an adjacent ally. The ally takes the excess.",
      };
  }
}
export function shatterDamage(rank: number, hardness: number, rolled: number) {
  return Math.max(0, rolled - (hardness <= rank * 2 ? 0 : hardness));
}
export function protection(key: string, rank: number, strength = 0) {
  switch (key) {
    case "enduring might":
      return {
        amount: rank * 2 + strength,
        against: "all damage from the trigger",
      };
    case "energy absorption":
      return {
        amount: 15 + (rank - 4) * 5,
        against: "initial acid, cold, electricity or fire damage (choose one)",
      };
    case "phase familiar":
      return {
        amount: 5 + 2 * (rank - 1),
        against:
          "all triggering damage to the familiar, excluding precision to which it is immune",
      };
    case "flame barrier":
      return {
        amount: 15 + 5 * Math.floor((rank - 4) / 2),
        against: "fire damage from the trigger",
      };
    case "scintillating safeguard":
      return {
        amount: 10 + rank - 6,
        against: "one physical or energy type from the initial damage",
      };
    case "protector's sacrifice":
      return {
        amount: rank * 3,
        against: "damage to one ally",
        redirect: true,
      };
  }
}
export function fatalAria(level: number, hp: number) {
  if (level <= 16 || (level === 17 && hp <= 50)) return "Death";
  return level === 17 ? "0 HP and Dying 1" : "50 damage";
}
export function raiseCost(rank: number, level: number) {
  return 200 * 2 ** (rank - 6) * Math.max(level, 1);
}
export const consumption = {
  Tiny: 1 / 16,
  Small: 1 / 4,
  Medium: 1,
  Large: 10,
  Huge: 100,
  Gargantuan: 1000,
};
export function foodServings(rank: number, size: keyof typeof consumption) {
  return Math.floor(
    (rank >= 8 ? 200 : rank >= 6 ? 50 : rank >= 4 ? 12 : 6) / consumption[size],
  );
}
export function composition(key: string, grade: Degree) {
  const step = grade === "Critical success" ? 2 : grade === "Success" ? 1 : 0;
  const refund = !step;
  if (key === "lingering composition")
    return { refund, rounds: step ? 2 + step : 1 };
  if (key === "fortissimo composition") return { refund, bonus: 1 + step };
}
