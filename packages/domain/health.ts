import type { State } from "./model.ts";
export function active(s: State, label: string) {
  return s.effects.find((x) => x.label.toLowerCase() === label.toLowerCase());
}

// Build always retains the unconditioned maximum, including while leveling.
export function currentMaxHP(s: State, drainedRecovery = 0) {
  const drained =
    s.build.edition === "Remaster" ? (active(s, "Drained")?.value ?? 0) : 0;
  return Math.max(
    0,
    s.build.maxHP - s.build.level * Math.max(0, drained - drainedRecovery),
  );
}
