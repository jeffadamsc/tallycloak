import { featFact } from "../content/feat-facts.ts";
import { hasClass } from "./dual.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";

export function oracleLimit(s: State) {
  if (s.build.edition !== "Remaster") return 0;
  if (hasClass(s, "Oracle"))
    return s.build.level >= 17 ? 4 : s.build.level >= 11 ? 3 : 2;
  return s.progress?.feats.some((f) => f.label === "Oracle Dedication") ? 1 : 0;
}
function mystery(s: State) {
  return s.build.role === "Oracle"
    ? s.progress?.path
    : s.progress?.origin?.dual?.role === "Oracle"
      ? s.progress.origin.dual.path
      : undefined;
}
export function curseValue(s: State, path: string) {
  return s.cursebound && mystery(s) === path ? s.cursebound : 0;
}
export function receivedHealing(s: State, amount: number, magical = false) {
  return Math.max(
    0,
    amount - (magical ? curseValue(s, "Life") * s.build.level : 0),
  );
}
export function curseText(s: State) {
  const n = s.cursebound ?? 0;
  const penalty = Math.floor(n / 2);
  if (!n)
    return "Cursebound actions increase your curse. Refocus reduces it by one.";
  switch (mystery(s)) {
    case "Ancestors":
      return "Clumsy " + n + " from ancestral meddling.";
    case "Battle":
      return (
        "Weakness " +
        (n >= 3 ? s.build.level : 2) +
        " to spell damage. Spell defenses suppressed." +
        (penalty ? " −" + penalty + " status to saves against spells." : "")
      );
    case "Bones":
      return (
        "Vitality and void both harm you. Weakness " +
        (n >= 3 ? 5 + s.build.level : 2) +
        " to both. Defenses against both suppressed." +
        (penalty ? " −" + penalty + " status to Fortitude." : "")
      );
    case "Cosmos":
      return (
        "Enfeebled " +
        n +
        ". Apply −" +
        n +
        " to saves and DCs against forced movement."
      );
    case "Flames":
      return (
        "Persistent fire " +
        n +
        " each turn. Fire immunity and resistance suppressed."
      );
    case "Life":
      return (
        "Magical healing received is reduced by " + n * s.build.level + " HP."
      );
    case "Lore":
      return (
        "−" +
        n +
        " to Will and Perception checks." +
        (n >= 4 ? " Stupefied 1. No speech or linguistic effects." : "")
      );
    case "Tempest":
      return (
        "Electricity weakness " +
        (n >= 3 ? 5 + s.build.level : 2) +
        ". Suppress electricity defenses and count as wearing metal." +
        (n >= 2 ? " −2 to ranged attacks." : "") +
        (n >= 4 ? " −10 feet to Speeds." : "")
      );
    default:
      return "Apply your mystery’s drawbacks. Refocus reduces Cursebound.";
  }
}
export function curseRestriction(s: State, label: string) {
  const limit = oracleLimit(s);
  if (!limit) return;
  const traits = featFact(label)?.traits;
  if (traits?.includes("Cursebound") && (s.cursebound ?? 0) >= limit)
    return "Cursebound limit reached. Refocus first.";
  if (traits?.includes("Linguistic") && curseValue(s, "Lore") >= 4)
    return "Cursebound prevents linguistic effects.";
}
export function oracleAction(
  s: State,
  op: Extract<Op, { kind: "activity" }>,
  diff: Diff,
) {
  if (!oracleLimit(s)) return;
  const ward = s.forestallCurse;
  if (ward) {
    delete s.forestallCurse;
    diff("Forestall Curse", "Ready", "Ended");
  }
  if (op.detail === "Disrupted") return;
  if (
    op.label === "Forestall Curse" &&
    s.progress?.feats.some((f) => f.label === op.label)
  ) {
    s.forestallCurse = true;
    diff("Forestall Curse", undefined, "Ready");
  } else if (!ward && featFact(op.label)?.traits.includes("Cursebound")) {
    const n = s.cursebound ?? 0;
    s.cursebound = n + 1;
    diff("Cursebound", n, n + 1);
    diff("Mystery", undefined, curseText(s));
  }
}
export function reduceCurse(s: State, diff: Diff) {
  if (!s.cursebound) return;
  diff("Cursebound", s.cursebound, s.cursebound - 1);
  if (--s.cursebound === 0) delete s.cursebound;
  delete s.forestallCurse;
}
export function oracleDebuff(s: State, attr: string, kind: string) {
  if (!s.cursebound) return 0;
  const n = s.cursebound;
  switch (mystery(s)) {
    case "Ancestors":
      return attr === "Dex" && kind !== "Speed" && kind !== "damage" ? n : 0;
    case "Cosmos":
      return attr === "Str" && kind !== "Speed" ? n : 0;
    case "Lore":
      return ["Will", "Perception"].includes(kind)
        ? n
        : n >= 4 && ["Wis", "Int", "Cha"].includes(attr)
          ? 1
          : 0;
    case "Bones":
      return kind === "Fortitude" ? Math.floor(n / 2) : 0;
    case "Tempest":
      return kind === "Speed" && n >= 4 ? 10 : 0;
    default:
      return 0;
  }
}
export function suppressDefense(s: State, word: string) {
  return (
    !!s.cursebound &&
    ((word === "fire" && !!curseValue(s, "Flames")) ||
      (["void", "vitality"].includes(word) && !!curseValue(s, "Bones")) ||
      (word === "electricity" && !!curseValue(s, "Tempest")) ||
      (word === "spells" && !!curseValue(s, "Battle")))
  );
}
