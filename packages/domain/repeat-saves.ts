import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import type { Degree } from "./dice.ts";
import { saveBenefit, saveOutcome } from "./save-benefits.ts";
import { turnCapacity } from "./turn.ts";

type Effect = State["effects"][number];
const sources = new Map([
  ["petrify", "Slowed"],
  ["stone bullet", "Slowed"],
  ["medusa's wrath", "Slowed"],
  ["dominate", "Controlled"],
  ["confusion", "Confused"],
]);

export function repeatTiming(
  origin: string,
  label: string,
  grade?: Degree,
): Effect["repeat"] {
  const name = origin.trim().toLowerCase();
  if (name === "medusa's wrath")
    return label === "Slowed" && grade?.endsWith("uccess")
      ? "Turn end"
      : undefined;
  if (sources.get(name) !== label || !grade?.endsWith("ailure")) return;
  if (grade === "Critical failure") {
    if (name === "confusion") return;
    if (name === "dominate") return "Against nature";
  }
  return "Turn end";
}

export function pendingSave(s: State, origin?: string) {
  return s.effects.find(
    (e) =>
      e.repeat &&
      !e.repeatDone &&
      e.origin &&
      sources.get(e.origin.toLowerCase()) === e.label &&
      (origin ? e.origin === origin : e.repeat === "Turn end") &&
      (s.turn || e.repeat === "Against nature"),
  );
}

export function repeatDefense(s: State, e: Effect) {
  const stone = e.label === "Slowed";
  const dominate = e.label === "Controlled";
  const defense = stone ? "Fortitude" : "Will";
  const traits =
    e.origin === "Medusa's Wrath"
      ? "incapacitation, manipulate, monk"
      : stone
        ? "concentrate, earth, manipulate, incapacitation"
        : dominate
          ? "concentrate, incapacitation, manipulate, mental"
          : "concentrate, emotion, manipulate, mental";
  const rank = e.sourceRank ?? 6;
  const incapacitation =
    (stone || dominate) &&
    s.build.edition === "Remaster" &&
    s.build.level > 2 * rank;
  const benefit = saveBenefit(s, defense, traits);
  return { defense, traits, incapacitation, benefit, rank } as const;
}
export function repeatOutcome(s: State, e: Effect, rolled: Degree | null) {
  const { benefit, incapacitation } = repeatDefense(s, e);
  const grade = rolled ? saveOutcome(rolled, benefit, incapacitation) : null;
  const success = grade?.endsWith("uccess");
  if (e.label !== "Slowed")
    return {
      grade,
      value: success ? 0 : e.value,
      result: success ? e.label + " ends" : e.label + " continues",
    };
  if (!grade) throw Error("The Fortitude save is mandatory.");
  const value = e.value + (success ? -1 : grade === "Critical failure" ? 2 : 1);
  const statue = value >= turnCapacity(s);
  return {
    grade,
    value: statue ? 0 : value,
    statue,
    result: statue
      ? "Permanently petrified"
      : value
        ? "Slowed " + value
        : "Slowed ends",
  };
}
export function resolveRepeat(
  s: State,
  op: Extract<Op, { kind: "repeatSave" }>,
  diff: Diff,
) {
  const e = pendingSave(s, op.origin);
  if (!e) throw Error("No pending save for " + op.origin);
  const next = repeatOutcome(s, e, op.grade);
  diff(
    op.origin + " · " + (next.grade ?? "Declined"),
    e.label + " " + e.value,
    next.result,
  );
  if (next.value) {
    e.value = next.value;
    if (e.repeat === "Turn end") e.repeatDone = true;
  } else {
    s.effects.splice(s.effects.indexOf(e), 1);
    if (next.statue)
      s.effects.push({
        label: "Petrified",
        value: 1,
        origin: e.origin,
        until: null,
      });
  }
}
// Confused has its own recovery check, independent of any save the spell
// allows at turn end. Conditions bound to an affliction follow its stage.
export function confusionRecovery(
  s: State,
  damage: number,
  face: number,
): Op[] {
  if (damage <= 0 || face < 11) return [];
  return s.effects
    .filter((e) => e.label === "Confused" && !e.stageBound)
    .map((e) => ({
      kind: "condition",
      label: e.label,
      origin: e.origin,
      value: 0,
      seconds: 0,
    }));
}
