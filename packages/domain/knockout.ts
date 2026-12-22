import { currentMaxHP, activeStage, healingLimit } from "./health.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { active } from "./turn.ts";

export function regenerating(s: State) {
  const effect = active(s, "Regeneration");
  if (effect && (effect.suppressedUntil ?? 0) <= s.time) return effect;
}
export function recoveryInfo(s: State) {
  const feat = (label: string) =>
    s.progress?.feats.some((f) => f.label === label);
  const dying = active(s, "Dying")?.value ?? 0;
  const doomed = active(s, "Doomed")?.value ?? 0;
  const threshold = Math.max(0, (feat("Diehard") ? 5 : 4) - doomed);
  const dc = 10 + dying - (feat("Toughness") ? 1 : 0);
  const points = s.pools.find((p) => p.label === "Hero Points")?.current ?? 0;
  return { dying, dc, threshold, points };
}

function mark(s: State, name: string, value: number, diff: Diff) {
  const old = s.effects.find(
    (x) => !x.stageBound && x.label.toLowerCase() === name.toLowerCase(),
  );
  const valued = name === "Dying" || name === "Wounded";
  if (old && !valued && value && old.until === null) return;
  if (old) s.effects.splice(s.effects.indexOf(old), 1);
  if (value) s.effects.push({ label: name, value, until: null });
  diff(
    name,
    old && (valued ? old.value : old.until ? "Timed" : "Active"),
    value ? (valued ? value : "Active") : "Removed",
  );
}

export function wounded(s: State, diff: Diff) {
  mark(
    s,
    "Wounded",
    (active(s, "Wounded")?.value ?? 0) + (activeStage(s, 32) === 2 ? 2 : 1),
    diff,
  );
}

export function knockout(
  s: State,
  damage: Extract<Op, { kind: "damage" }>,
  diff: Diff,
  warnings: string[],
) {
  if (s.build.edition !== "Remaster" || damage.impact === "manual") {
    warnings.push(
      "At 0 HP, resolve unconscious, dying and wounded with the GM.",
    );
    return;
  }
  if (!regenerating(s) && damage.amount >= 2 * currentMaxHP(s)) {
    warnings.push(
      "Massive damage reaches twice maximum HP. Resolve immediate death and any exceptions with the GM. Ordinary recovery does not apply.",
    );
    mark(s, "Unconscious", 1, diff);
    const unconscious = s.effects.find(
      (e) => e.label === "Unconscious" && !e.stageBound,
    );
    if (unconscious) unconscious.massive = true;
    mark(s, "Prone", 1, diff);
    return;
  }
  const { dying } = recoveryInfo(s);
  if (!dying) {
    warnings.push("Move initiative just before the source of the knockout.");
    mark(s, "Unconscious", 1, diff);
    mark(s, "Prone", 1, diff);
    if (damage.impact === "nonlethal") return;
  }
  // Wounded increases the initial dying value only, not later damage.
  mark(
    s,
    "Dying",
    (dying || active(s, "Wounded")?.value || 0) +
      (damage.impact === "critical" ? 2 : 1),
    diff,
  );
}

export function canRecover(s: State) {
  const unconscious = active(s, "Unconscious");
  return (
    s.build.edition === "Remaster" &&
    !s.hp &&
    !active(s, "Dying") &&
    !!unconscious &&
    !unconscious.massive &&
    !unconscious.stageBound &&
    s.air?.rounds !== 0 &&
    healingLimit(s) > 0 &&
    !s.effects.some((e) => e.stageBound && e.label === "Unconscious")
  );
}

export function wake(s: State, diff: Diff, regeneration = false) {
  if (s.build.edition !== "Remaster") return;
  if (active(s, "Dying")) {
    mark(s, "Dying", 0, diff);
    wounded(s, diff);
  }
  if (regeneration && (active(s, "Wounded")?.value ?? 0) >= 4) return;
  if (s.air?.rounds !== 0 && active(s, "Unconscious"))
    mark(s, "Unconscious", 0, diff);
}

export function heroicRecovery(s: State, diff: Diff) {
  const { dying, points } = recoveryInfo(s);
  if (s.build.edition !== "Remaster" || s.hp || !dying || !points)
    throw Error(
      "Heroic Recovery needs a dying character at 0 HP with at least 1 Hero Point.",
    );
  s.pools.find((p) => p.label === "Hero Points")!.current = 0;
  diff("Hero Points", points, 0);
  mark(s, "Dying", 0, diff);
  mark(s, "Unconscious", 1, diff);
}

export function canHearNoise(s: State) {
  const effect = active(s, "Unconscious");
  return (
    s.build.edition === "Remaster" &&
    s.hp > 0 &&
    !!effect &&
    !effect.stageBound &&
    !effect.massive &&
    (effect.sleepRank ?? 0) < 4 &&
    !active(s, "Deafened") &&
    !active(s, "Dying") &&
    s.air?.rounds !== 0 &&
    !(s.turn && (s.turn.begun || effect.repeatDone))
  );
}

export function noiseCheck(
  s: State,
  grade: Extract<Op, { kind: "noise" }>["grade"],
  diff: Diff,
) {
  if (!canHearNoise(s)) throw Error("Cannot attempt a noise check now.");
  const success = grade === "Success" || grade === "Critical success";
  diff("Noise · Perception", grade, success ? "Awake" : "Still asleep");
  if (success) wake(s, diff);
  else if (s.turn) active(s, "Unconscious")!.repeatDone = true;
}
