import type { State } from "./model.ts";
import type { Diff } from "./market.ts";
import { active } from "./turn.ts";
import { healingLimit } from "./health.ts";
import { recoveryInfo, wake, regenerating } from "./knockout.ts";

export function suppressRegeneration(s: State, types: string[], diff: Diff) {
  const effect = active(s, "Regeneration");
  if (!effect) return;
  const suppressors = (effect.suppressors ?? "acid, fire")
    .toLowerCase()
    .split(",")
    .map((t) => t.trim());
  if (types.some((t) => suppressors.includes(t.toLowerCase()))) {
    diff(
      "Regeneration",
      regenerating(s) ? "Active" : "Suppressed",
      "Suppressed through the next turn",
    );
    effect.suppressedUntil = s.time + 12;
  }
}
export function protectDying(s: State, diff: Diff) {
  const dying = active(s, "Dying");
  if (!dying || !regenerating(s)) return;
  const { threshold } = recoveryInfo(s);
  if (dying.value >= threshold && threshold > 1) {
    diff(
      "Regeneration",
      "Dying " + dying.value,
      "Capped at " + (threshold - 1),
    );
    dying.value = threshold - 1;
  }
}
export function turnHealing(s: State, diff: Diff) {
  const cap = healingLimit(s);
  const regeneration = regenerating(s);
  const fast = active(s, "Fast Healing");
  const total =
    (regeneration?.value ?? 0) +
    Math.max(fast?.value ?? 0, 2 * (active(s, "Hymn of Healing")?.value ?? 0));
  if (!total || s.hp >= cap) return;
  if (!s.hp) wake(s, diff, !!regeneration);
  const next = Math.min(cap, s.hp + total);
  diff(
    [regeneration?.label, fast?.label, active(s, "Hymn of Healing")?.label]
      .filter(Boolean)
      .join(" + ") + " · HP",
    s.hp,
    next,
  );
  s.hp = next;
}
