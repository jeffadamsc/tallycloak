import type { Item } from "./economy.ts";
import type { State } from "./model.ts";
import { sheetProfile } from "./profile.ts";

const sizes: Record<string, number> = {
  tiny: 0.5,
  large: 2,
  huge: 4,
  gargantuan: 8,
};
export function sizeFactor(size?: string) {
  return sizes[size?.trim().toLowerCase() ?? ""] ?? 1;
}
export const carrier = (s: State) => sizeFactor(sheetProfile(s).size);
export function sizedBulk(bulk: number, size?: string) {
  const factor = sizeFactor(size);
  if (factor === 1) return bulk;
  if (factor === 0.5)
    return bulk <= 1 ? 0 : Math.max(1, 10 * Math.floor(bulk / 20));
  if (bulk === 0) return factor === 2 ? 1 : factor * 2.5;
  return bulk === 1 ? factor * 5 : bulk * factor;
}
export function carriedBulk(bulk: number, factor: number) {
  if (factor === 0.5) return bulk === 0 ? 1 : bulk === 1 ? 10 : bulk;
  if (factor === 1) return bulk;
  if (bulk < factor * 5) return 0;
  return bulk === factor * 5 ? 1 : bulk;
}
export function shoddyPenalty(s: State, item: Item) {
  return (
    !!item.quality &&
    !(
      item.quality === "junk" &&
      s.progress?.feats.some((f) => f.label === "Junk Tinker")
    )
  );
}
export function carryLimits(s: State) {
  const p = s.progress;
  const strength =
    (p?.attributes.Str ?? 0) +
    (s.build.ancestry === "Centaur" ? 2 : 0) +
    (p?.feats.some((f) => f.label === "Beast of Burden") ? 4 : 0) +
    (p?.feats.some((f) => f.label === "Hefty Hauler") ? 2 : 0);
  const extra =
    (s.effects.some((e) => e.label === "Ant Haul") ? 3 : 0) -
    (s.effects.some((e) => e.label.startsWith("Cognitive Mutagen (")) ? 2 : 0);
  const scale = carrier(s);
  return {
    threshold: Math.floor((5 + strength + extra) * scale),
    maximum: Math.floor((10 + strength + extra * 2) * scale),
  };
}
