import {
  adjustCombatant,
  combatStat,
  combatantSchema,
  unverifiedStats,
  type Battle,
  type Combatant,
  type CombatStat,
} from "./battle.ts";
import type { PartyMember } from "./gm-session.ts";

export const statLabels = {
  hp: "Current HP",
  maxHp: "Maximum HP",
  tempHp: "Temporary HP",
  ac: "Armor Class",
  perception: "Perception",
  fortitude: "Fortitude",
  reflex: "Reflex",
  will: "Will",
  speed: "Speed",
} as const;
export type StatValues = Partial<Record<CombatStat, number>>;

// Compare only a current selection with its own deployed card. A matching
// value can still verify a placeholder. Leave rulings and older cards unchecked.
export function reviewStats(f: Combatant, member?: PartyMember) {
  if (f.kind !== "pc" || member?.id !== f.id || !member.stats) return [];
  const unverified = unverifiedStats(f);
  const stats = member.stats;
  return combatStat.options.flatMap((key) => {
    const value = stats[key];
    const unknown = unverified.includes(key);
    if (value === undefined || (!unknown && f[key] === value)) return [];
    const injured = f.hp < f.maxHp;
    const protectedHp =
      injured &&
      ((key === "hp" && value !== f.hp) || (key === "maxHp" && value <= f.hp));
    const selected =
      !protectedHp &&
      !!f.unverified &&
      !f.legacyStats &&
      unknown &&
      f[key] === combatantSchema.shape[key].parse(undefined) &&
      (key !== "hp" || (unverified.includes("maxHp") && !f.out));
    return [{ key, value, unknown, protectedHp, selected }];
  });
}

export function importCombatStats(b: Battle, seat: string, values: StatValues) {
  const f = b.fighters.find((f) => f.kind === "pc" && f.id === seat);
  if (!f) throw Error("Choose a deployed player character.");
  if (b.paused || b.pending || b.fighters.some((f) => f.heroicRecovery))
    throw Error("Resume the encounter and finish pending decisions first.");
  const keys = combatStat.options.filter((key) => values[key] !== undefined);
  if (!keys.length) throw Error("Select shared values to import.");
  if (
    f.hp < f.maxHp &&
    ((values.hp ?? f.hp) !== f.hp || (values.maxHp ?? f.maxHp) <= f.hp)
  )
    throw Error("Keep this injury on the card. Use a GM ruling to adjust HP.");
  return adjustCombatant(
    b,
    seat,
    {
      ...values,
      ...(values.hp !== undefined && { hpSource: "shared" as const }),
      unverified: unverifiedStats(f).filter((key) => !keys.includes(key)),
    },
    "Imported shared " + keys.map((key) => statLabels[key]).join(", "),
  );
}
