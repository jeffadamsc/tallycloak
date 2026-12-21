import type { State } from "./model.ts";
import { healingLimit } from "./health.ts";
import type { Diff } from "./market.ts";

// Player Core 2, Superstition (Instincts.aspx?ID=13).
export function instinctOf(s: State) {
  return s.build.role === "Barbarian"
    ? s.progress?.path
    : s.progress?.origin?.dual?.role === "Barbarian"
      ? s.progress.origin.dual.path
      : undefined;
}

export function superstition(s: State) {
  return (
    s.build.edition === "Remaster" &&
    instinctOf(s) === "Superstition" &&
    !s.effects.some((e) => e.label === "Broken anathema")
  );
}
export function superstitiousRage(s: State) {
  return (
    superstition(s) &&
    s.effects.some((e) => e.label === "Rage" && !e.adjustment)
  );
}
export function spellResistance(s: State) {
  return s.build.level >= 9 && superstitiousRage(s)
    ? Math.max(0, 3 + (s.progress?.attributes.Con ?? 0))
    : 0;
}
const recovery = "Superstition recovery";
export function canHealFromRage(s: State) {
  return superstition(s) && !s.effects.some((e) => e.label === recovery);
}
export function healFromRage(s: State, amount: number, diff: Diff) {
  if (!canHealFromRage(s)) return;
  const before = s.hp;
  s.hp = Math.max(before, Math.min(healingLimit(s), before + amount));
  s.effects.push({ label: recovery, value: 1, until: s.time + 600 });
  diff("Superstition · HP", before, s.hp);
}
