import type { Degree } from "./dice.ts";

export function counteractGuide(label: string, rank: number) {
  switch (label.toLowerCase()) {
    case "symphony of the unfettered heart":
      return "Counteract with Performance against the source DC.";
    case "spell riposte":
      return "Counteract a spell that targets you to redirect it to its caster.";
    case "dispel magic":
      return "Check the target effect’s DC. Dispelling an eligible magic item suppresses its magic for 10 minutes.";
    case "cleanse affliction":
      return rank >= 3
        ? "Counteract a disease or poison" +
            (rank >= 4 ? " or curse" : "") +
            ". A stage reduction above stage 1 is available once per case."
        : undefined;
    case "sure footing":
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

import { counteractConditions } from "../content/spell-guides.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { persistentChoice } from "./persistent.ts";

export function counteractCondition(
  s: State,
  o: Extract<Op, { kind: "counteractCondition" }>,
  diff: Diff,
) {
  if (o.suppress && o.spell === "symphony of the unfettered heart")
    throw Error("Symphony cannot suppress a stronger effect.");
  const eligible = counteractConditions(o.spell, o.rank);
  const effects = s.effects.filter((e) =>
    o.origin ? e.origin === o.origin : !e.origin && e.label === o.label,
  );
  if (
    !effects.some(
      (e) => e.label === o.label && eligible.includes(e.label.toLowerCase()),
    ) ||
    effects.some((e) => e.stageBound || e.ritualLock) ||
    s.afflictions?.some((a) => a.label === o.origin)
  )
    throw Error("Choose an eligible active condition from this spell’s list.");
  const persistent = (s.persistent ?? []).filter(
    (x) => x.origin && x.origin === o.origin,
  );
  s.effects = s.effects.filter((e) => !effects.includes(e));
  if (persistent.length) {
    s.persistent = s.persistent!.filter((p) => !persistent.includes(p));
    if (!s.persistent.length) delete s.persistent;
  }
  const result = o.suppress ? "Suppressed for 1 round" : "Counteracted";
  for (const e of effects) diff(e.label, e.origin ?? "Active", result);
  for (const p of persistent) diff("Persistent " + p.label, p.origin, result);
  if (o.suppress) {
    for (const e of effects) if (e.until !== null) e.until += 6;
    for (const x of persistent) if (x.until !== undefined) x.until += 6;
    (s.suspensions ??= []).push({
      until: s.time + 6,
      effects,
      persistent: persistent.map(({ assisted, ...rest }) => rest),
    });
  }
  return result + " · " + (o.origin ?? o.label);
}

export function resumeEffects(s: State, diff: Diff) {
  if (!s.suspensions) return;
  for (const group of s.suspensions.filter((p) => p.until <= s.time)) {
    for (const e of group.effects) {
      if (e.until !== null && e.until <= s.time) continue;
      const other = s.effects.find(
        (x) => x.label === e.label && x.origin === e.origin,
      );
      if (
        other &&
        (other.value > e.value ||
          (other.value === e.value &&
            (other.until ?? Infinity) >= (e.until ?? Infinity)))
      )
        continue;
      if (other) s.effects.splice(s.effects.indexOf(other), 1);
      s.effects.push(e);
      diff(e.label, "Suppressed", "Resumed");
    }
    for (const p of group.persistent) {
      if (p.until !== undefined && p.until <= s.time) continue;
      const other = s.persistent?.find((x) => x.label === p.label);
      if (other) {
        const compare = persistentChoice(
          other.formula,
          p.formula,
          other.multiplier,
          p.multiplier,
        );
        if (compare !== "higher") {
          diff(
            "Persistent " + p.label,
            "Suppression ended",
            compare === "choose"
              ? "Check overlapping dice with the GM · kept current damage"
              : "Kept higher damage",
          );
          continue;
        }
        s.persistent!.splice(s.persistent!.indexOf(other), 1);
      }
      (s.persistent ??= []).push(p);
      diff("Persistent " + p.label, "Suppressed", "Resumed");
    }
  }
  s.suspensions = s.suspensions.filter((x) => x.until > s.time);
  if (!s.suspensions.length) delete s.suspensions;
}
