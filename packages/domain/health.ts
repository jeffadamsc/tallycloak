import type { State } from "./model.ts";
import { grantedSkillRank } from "./gm-grants.ts";
export function active(s: State, label: string) {
  let best: State["effects"][number] | undefined;
  const key = label.toLowerCase();
  for (const e of s.effects)
    if (
      e.label.toLowerCase() === key &&
      (!best ||
        e.value > best.value ||
        (e.value === best.value &&
          (e.until ?? Infinity) > (best.until ?? Infinity)))
    )
      best = e;
  return best;
}

export function staminaLimits(s: Pick<State, "progress" | "build">) {
  const p = s.progress;
  if (!p) return { max: 0, resolve: 0 };
  return {
    max:
      Math.max(0, Math.floor(p.hpPerLevel / 2) + p.attributes.Con) *
      s.build.level,
    resolve: Math.max(0, p.attributes[p.key]),
  };
}
export function hpAfterDamage(s: State, amount: number) {
  return Math.max(
    0,
    s.hp - Math.max(0, amount - s.temp - (s.stamina?.current ?? 0)),
  );
}
// Build always retains the unconditioned maximum, including while leveling.
export function currentMaxHP(s: State, drainedRecovery = 0) {
  let drained = 0;
  if (s.build.edition === "Remaster") {
    for (const e of s.effects) {
      if (e.label.toLowerCase() !== "drained") continue;
      const locked =
        e.ritualLock || (e.origin === "King's Sleep" && activeStage(s, 3338));
      drained = Math.max(drained, e.value - (locked ? 0 : drainedRecovery));
    }
  }
  return Math.max(
    0,
    s.build.maxHP -
      (s.stamina ? staminaLimits(s).max : 0) -
      s.build.level * drained,
  );
}

export function underRevival(s: State) {
  return s.effects.some((e) => e.label === "Revival" && e.origin === "Revival");
}

// Damage that cannot heal remains separate from a change to maximum HP.
export function healingLimit(s: State, recovery = 0) {
  if (underRevival(s)) return s.hp;
  const maximum = currentMaxHP(s, recovery);
  let locked = s.effects.reduce((sum, e) => sum + (e.lockedHP ?? 0), 0);
  for (const a of s.afflictions ?? []) {
    if (a.profile === 32 && !a.onset && a.stage === 3) return s.hp;
    locked += a.unhealable ?? 0;
  }
  return Math.max(s.hp, maximum - locked);
}
export function activeStage(s: State, id: number) {
  return s.afflictions?.find((a) => a.profile === id && !a.onset)?.stage ?? 0;
}
export function sickenedBlocker(s: State) {
  return s.afflictions?.find(
    (a) => !a.onset && [27, 30, 3322].includes(a.profile ?? 0),
  )?.label;
}

// Preview the reduced rank on each eligible check until the first one commits.
export function currentSkillRank(s: State, skill: string) {
  let base = Math.max(
    s.progress?.skills[skill] ?? 0,
    grantedSkillRank(s, skill),
  );
  for (const e of s.effects)
    if (e.drinkChoice === skill) {
      if (e.label.startsWith("Silvertongue Mutagen")) return 0;
      if (e.label.startsWith("Cognitive Mutagen")) base = Math.max(base, 1);
    }
  const thought = s.afflictions?.find((a) => a.profile === 116);
  return base && thought && (!thought.skill || thought.skill === skill)
    ? base - 1
    : base;
}
