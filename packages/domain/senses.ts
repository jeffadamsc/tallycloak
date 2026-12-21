import type { State } from "./model.ts";
import { active } from "./health.ts";

export type Visibility = "Observed" | "Concealed" | "Hidden";
// Profile entries such as "Scent (imprecise)" never replace precise vision.
export function reliesOnVision(s: State) {
  const other = s.profile?.senses
    ?.split(/[,;\n]/)
    .some((x) => /\bprecise\b/i.test(x) && !/vision|sight|visual/i.test(x));
  return !other;
}
export function targetVisibility(s: State): Visibility {
  if (s.build.edition === "Remaster" && reliesOnVision(s)) {
    if (active(s, "Blinded") || active(s, "Unconscious")) return "Hidden";
    if (
      active(s, "Dazzled") ||
      s.effects.some(
        (e) => e.origin === "Personal Blizzard" && e.label === "Concealed",
      ) ||
      (active(s, "Shroud of Night") &&
        !/greater darkvision/i.test(s.profile?.senses ?? ""))
    )
      return "Concealed";
  }
  return "Observed";
}
export function visibilityDC(
  s: State,
  visibility: Visibility,
  sure = false,
  aim = false,
  catsEye = false,
) {
  if (sure || visibility === "Observed") return 0;
  const fight =
    active(s, "Mummified Bat") ||
    catsEye ||
    s.progress?.feats.some((f) => f.label === "Blind-Fight");
  if (visibility === "Hidden") return fight ? 5 : 11;
  return fight || aim ? 0 : 5;
}
