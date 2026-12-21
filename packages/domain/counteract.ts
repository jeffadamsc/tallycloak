import type { Degree } from "./dice.ts";

export function counteractGuide(label: string, rank: number) {
  switch (label.toLowerCase()) {
    case "dispel magic":
      return "Check the target effect’s DC. Dispelling an eligible magic item suppresses its magic for 10 minutes.";
    case "cleanse affliction":
      return rank >= 3
        ? "Counteract a disease or poison" +
            (rank >= 4 ? " or curse" : "") +
            ". A stage reduction above stage 1 is available once per case."
        : undefined;
    case "sound body":
    case "clear mind":
      return "Check that this spell and rank cover the condition. Curses, diseases and the target’s natural state are excluded.";
  }
}
export function counteractResult(
  rank: number,
  grade: Degree,
  target?: number,
  suppress = false,
) {
  const max =
    grade === "Critical success"
      ? rank + 3
      : grade === "Success"
        ? rank + 1
        : grade === "Failure"
          ? rank - 1
          : -1;
  if (max < 0) return "Counteract failed";
  if (target === undefined) return "Counteracts through rank " + max;
  if (target <= max) return "Counteracted · target rank " + target;
  if (suppress && target <= max + 2)
    return "Suppressed until your next turn · pause its duration";
  return "Too strong · counteracts through rank " + max;
}
