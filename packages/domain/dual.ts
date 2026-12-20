import type { Creation, Progress } from "./progression.ts";
import type { State } from "./model.ts";
// Both class projections read one character. A projection must never become a saved character.
export function dualFeatures(features?: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(features ?? {})
      .filter(([k]) => k.startsWith("Second · "))
      .map(([k, v]) => [k.slice(9), v]),
  );
}
export function otherOrigin(d: Creation): Creation {
  const second = d.dual!;
  return {
    ...d,
    dual: undefined,
    role: second.role,
    key: second.key,
    path: second.path,
    classSkills: second.skills,
    features: dualFeatures(d.features),
    mythic: false,
  };
}
export function otherProgress(p: Progress): Progress {
  const origin = otherOrigin(p.origin!);
  return {
    ...p,
    path: origin.path,
    key: origin.key,
    classSkill: origin.classSkills.at(-1) ?? "",
    origin,
    journal: p.journal.map((j) => ({
      ...j,
      selection: j.selection
        ? { ...j.selection, features: dualFeatures(j.selection.features) }
        : undefined,
    })),
  };
}
export function otherState(s: State): State {
  const progress = otherProgress(s.progress!);
  return { ...s, build: { ...s.build, role: progress.origin!.role }, progress };
}
export function hasClass(s: State, role: string) {
  return s.build.role === role || s.progress?.origin?.dual?.role === role;
}
export function roles(d: Creation) {
  return d.dual ? [d.role, d.dual.role] : [d.role];
}
