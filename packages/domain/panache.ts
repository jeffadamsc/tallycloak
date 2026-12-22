import { featFact } from "../content/feat-facts.ts";
import { hasClass } from "./dual.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";

const styles: Record<string, string[]> = {
  Battledancer: ["Perform"],
  Braggart: ["Demoralize"],
  Fencer: ["Create a Diversion", "Feint"],
  Gymnast: ["Grapple", "Reposition", "Shove", "Trip"],
  Rascal: ["Dirty Trick"],
  Wit: ["Bon Mot"],
};
export const swash = (s: State) =>
  s.build.edition === "Remaster" && hasClass(s, "Swashbuckler");
export function bravado(s: State, label: string) {
  if (!s.turn || !swash(s)) return false;
  const style =
    s.build.role === "Swashbuckler"
      ? s.progress?.path
      : s.progress?.origin?.dual?.path;
  return (
    label === "Tumble Through" ||
    label === "Opportune Riposte" ||
    !!styles[style ?? ""]?.includes(label) ||
    !!featFact(label)?.traits.includes("Bravado")
  );
}
export function panacheSpeed(s: State) {
  if (!swash(s)) return 0;
  const speed = 5 + 5 * Math.floor((s.build.level + 1) / 4);
  return s.panache ? speed : 5 * Math.floor(speed / 10);
}
export function isFinisher(name: string) {
  return (
    name === "Confident Finisher" ||
    !!featFact(name)?.traits.includes("Finisher")
  );
}
export function panacheRestriction(
  s: State,
  label: string,
  cost: number,
  attack = false,
) {
  if (!swash(s)) return;
  if (
    s.turn?.finisher &&
    cost !== -1 &&
    (attack ||
      isFinisher(label) ||
      [
        "Strike",
        "Grapple",
        "Shove",
        "Trip",
        "Disarm",
        "Reposition",
        "Escape",
        "Spell attack",
      ].includes(label) ||
      featFact(label)?.traits.includes("Attack"))
  )
    return "No more attacks this turn after a finisher.";
  if (isFinisher(label) && !s.panache)
    return "Gain panache before using a finisher.";
}
export function changePanache(
  s: State,
  grade: Extract<Op, { kind: "panache" }>["grade"],
  diff: Diff,
) {
  if (!swash(s) || !s.turn)
    throw Error("Panache requires a Swashbuckler in an encounter.");
  if (grade === "Critical failure" || s.panache === "lasting") return;
  const next = grade === "Failure" ? s.turn.number + 1 : "lasting";
  diff("Panache", s.panache, next);
  s.panache = next;
}
export function swashAction(
  s: State,
  op: Extract<Op, { kind: "activity" }>,
  diff: Diff,
) {
  const blocked = panacheRestriction(s, op.label, op.cost, !!op.attacks);
  if (blocked) throw Error(blocked);
  if (op.bravado) {
    if (!bravado(s, op.label))
      throw Error("Requires a qualifying bravado action.");
    if (op.detail !== "Disrupted") changePanache(s, op.bravado, diff);
  }
  if (s.turn && swash(s) && isFinisher(op.label)) {
    diff("Panache", s.panache, "Spent");
    delete s.panache;
    s.turn.finisher = true;
  }
}
