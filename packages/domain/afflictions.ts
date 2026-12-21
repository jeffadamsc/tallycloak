import type { Op, State } from "./model.ts";
import type { Diff } from "./market.ts";
import { fastRecovery } from "./recovery.ts";

type Save = Extract<Op, { kind: "affliction" }>;
export function stageChange(s: State, o: Save) {
  const { source, grade, exposure } = o;
  const old = s.afflictions?.find(
    (x) => x.label.toLowerCase() === source.label.toLowerCase(),
  );
  if (old && exposure && source.type !== "Poison")
    throw Error("Repeat exposure does not advance this disease or curse.");
  if (!old && !exposure) throw Error("Record the initial exposure first.");
  if (
    old &&
    Object.keys(source).some(
      (k) => old[k as keyof typeof source] !== source[k as keyof typeof source],
    )
  )
    throw Error("Use the existing affliction’s save and stages.");
  const stage = old?.stage ?? 0;
  const crit = grade.startsWith("Critical");
  if (grade === "Critical failure" || grade === "Failure")
    return { stage: Math.min(source.maxStage, stage + (crit ? 2 : 1)) };
  if (exposure) return { stage, success: old?.success };
  const fast =
    (source.type === "Poison" &&
      s.progress?.heritage === "Strong-Blooded Dwarf") ||
    (source.type !== "Curse" && source.save === "Fortitude" && fastRecovery(s));
  if (source.virulent && !crit && !fast)
    return old?.success
      ? { stage: stage - 1 }
      : { stage, success: true as const };
  return {
    stage: Math.max(
      0,
      stage - (crit ? 2 : 1) - (fast ? 1 : 0) + (source.virulent ? 1 : 0),
    ),
  };
}
export function resolveAffliction(
  s: State,
  o: Save | Extract<Op, { kind: "endAffliction" }>,
  diff: Diff,
  warnings: string[],
) {
  const label = o.kind === "affliction" ? o.source.label : o.label;
  const old = s.afflictions?.find(
    (x) => x.label.toLowerCase() === label.toLowerCase(),
  );
  if (o.kind === "endAffliction" && !old)
    throw Error("Affliction is not active.");
  const next = o.kind === "affliction" ? stageChange(s, o) : { stage: 0 };
  if (old) s.afflictions!.splice(s.afflictions!.indexOf(old), 1);
  if (o.kind === "affliction" && next.stage) {
    (s.afflictions ??= []).push({
      ...o.source,
      ...next,
      ...(old?.cleansed ? { cleansed: true as const } : {}),
    });
    warnings.push(
      "Use the source’s onset and interval. Apply the stage’s damage and conditions separately. Check the maximum duration with the GM.",
    );
  }
  if (!s.afflictions?.length) delete s.afflictions;
  const result = next.stage
    ? "Stage " + next.stage + (next.success ? " · 1 success" : "")
    : old
      ? "Ended"
      : "Resisted";
  diff(
    label,
    old ? "Stage " + old.stage : "Exposure",
    o.kind === "affliction" ? o.grade + " · " + result : result,
  );
  return label + " · " + result;
}
