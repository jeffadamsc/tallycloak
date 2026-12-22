import { compatibleMark, invocation, runeById } from "../content/runic.ts";
import { hasClass } from "./dual.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { spend } from "./turn.ts";
import { currentForm } from "./spell-defense.ts";
type Runic = NonNullable<State["runic"]>;
type Applied = Runic["active"][number];
type Entry = Extract<Op, { kind: "traceRune" }>["entry"];
type RunicOp = Extract<
  Op,
  {
    kind:
      | "runicBook"
      | "traceRune"
      | "etchRunes"
      | "invokeRunes"
      | "removeRune";
  }
>;
export const runesmith = (s: State) =>
  s.build.edition === "Remaster" &&
  hasClass(s, "Runesmith") &&
  s.build.level > 0;
export function runicLimits(s: State) {
  const etched = 2 + Math.floor((s.build.level - 1) / 4);
  return { known: etched * 2, etched };
}
export function runeName(x: Applied) {
  return (
    (x.mark ? runeById(x.mark.id).name : "") +
    runeById(x.id).name +
    " · " +
    x.bearer
  );
}
export const traced = (x: { turn?: number; until?: number }) =>
  !!(x.turn || x.until);
export function etchedCount(r: Runic) {
  return r.active.reduce(
    (n, x) => n + Number(!traced(x)) + Number(!!x.mark && !traced(x.mark)),
    0,
  );
}
export function expireRunes(
  s: State,
  diff: Diff,
  event: "turn" | "time" | "end",
) {
  const r = s.runic;
  if (!r) return;
  const expires = (x: { turn?: number; until?: number }) =>
    !!(
      (x.until && x.until <= s.time) ||
      (event === "end" && traced(x)) ||
      (event === "turn" && x.turn && x.turn <= (s.turn?.number ?? 0))
    );
  r.active = r.active.filter((x) => {
    if (expires(x)) {
      diff(runeName(x), "Traced", "Expired");
      return false;
    }
    if (x.mark && expires(x.mark)) {
      diff(runeName(x), "Diacritic", "Expired");
      delete x.mark;
    }
    return true;
  });
  if (r.cooldowns)
    for (const [id, time] of Object.entries(r.cooldowns))
      if (time <= s.time) delete r.cooldowns[id];
}
function traceTime(s: State) {
  return s.turn ? { turn: s.turn.number + 1 } : { until: s.time + 12 };
}
const limited = new Set([17, 21, 22, 39]);
function apply(s: State, r: Runic, e: Entry, trace: boolean, diff: Diff) {
  const { id, bearer, base, trigger } = e;
  if (!r.known.includes(id) || runeById(id).level > s.build.level)
    throw Error("Choose a known rune at your level.");
  if (
    limited.has(id) &&
    (r.active.some((x) => x.mark?.id === id) ||
      (r.cooldowns?.[id] ?? 0) > s.time)
  )
    throw Error("Only one such diacritic. Wait 10 minutes after invoking it.");
  if (id === 39 && !trigger) throw Error("Specify the trigger for Nesh-.");
  const part = { id, trigger, ...(trace ? traceTime(s) : {}) };
  if (runeById(id).mark) {
    const parent = base === undefined ? undefined : r.active[base];
    if (!parent || !compatibleMark(id, parent.id))
      throw Error("Choose a compatible base rune.");
    if (parent.mark) throw Error("Only one diacritic per base rune.");
    parent.mark = part;
    diff(runeName(parent), undefined, trace ? "Traced" : "Etched");
  } else {
    const next = { ...part, bearer };
    r.active.push(next);
    diff(runeName(next), undefined, trace ? "Traced" : "Etched");
  }
  while (etchedCount(r) > runicLimits(s).etched) {
    const index = r.active.findIndex((x) => !traced(x));
    if (index === -1) throw Error("No space for another etched mark.");
    diff(runeName(r.active[index]), "Etched", "Faded");
    r.active.splice(index, 1);
  }
}
export function resolveRunes(
  s: State,
  o: RunicOp,
  diff: Diff,
  advance: (n: number) => void,
) {
  if (!runesmith(s)) throw Error("Requires Runesmith.");
  const r: Runic = (s.runic ??= {
    known: [],
    active: [],
    prep: s.turn ? null : s.time,
  });
  if (o.kind === "runicBook") {
    if (
      new Set(o.ids).size !== o.ids.length ||
      o.ids.length > runicLimits(s).known ||
      o.ids.some((id) => runeById(id).level > s.build.level)
    )
      throw Error("Check repertoire size, levels and duplicates.");
    if (
      r.active.some(
        (x) => !o.ids.includes(x.id) || (x.mark && !o.ids.includes(x.mark.id)),
      )
    )
      throw Error("Remove active runes before forgetting them.");
    if (s.turn) throw Error("Edit your repertoire outside encounters.");
    const describe = (ids: number[]) =>
      ids.map((id) => runeById(id).name).join(", ");
    diff("Runic repertoire", describe(r.known), describe(o.ids));
    r.known = o.ids;
    return "Runic repertoire";
  }
  if (o.kind === "removeRune") {
    if (!r.active[o.index]) throw Error("Choose an active rune.");
    diff(runeName(r.active[o.index]), "Active", "Removed");
    r.active.splice(o.index, 1);
    return "Remove rune";
  }
  if (o.kind === "etchRunes") {
    if (s.turn || (!o.preparing && s.mode !== "Exploration"))
      throw Error("Etch during exploration or preparations.");
    if (o.preparing && r.prep !== s.time)
      throw Error("Use 10 minutes outside daily preparations.");
    if (o.entries.length > runicLimits(s).etched || !o.toolkit)
      throw Error(
        "Confirm your toolkit or Smithing Weapons and etching limit.",
      );
    if (!o.preparing) advance(600);
    for (const entry of o.entries) apply(s, r, entry, false, diff);
    return "Etch runes";
  }
  if (currentForm(s))
    throw Error("Cannot trace or invoke runes in a battle form.");
  if (o.kind === "traceRune") {
    spend(
      s,
      { kind: "activity", label: "Trace Rune", cost: o.ranged ? 2 : 1 },
      diff,
    );
    apply(s, r, o.entry, true, diff);
    return "Trace Rune";
  }
  const selected = o.indices.map((i) => r.active[i]);
  if (selected.some((x) => !x) || new Set(selected).size !== selected.length)
    throw Error("Choose distinct active runes.");
  if (o.reaction && (selected.length !== 1 || selected[0].mark?.id !== 39))
    throw Error("A contingency invokes just its own rune.");
  if (o.extra !== undefined) {
    const extra = r.active[o.extra],
      from = selected.find((x) => x.mark?.id === 17);
    if (
      !from ||
      !extra ||
      selected.includes(extra) ||
      extra.bearer === from.bearer ||
      o.reaction
    )
      throw Error("Succession requires another bearer.");
    selected.push(extra);
  }
  spend(
    s,
    { kind: "activity", label: "Invoke Rune", cost: o.reaction ? -1 : 1 },
    diff,
  );
  for (const x of selected) {
    const mark = x.mark?.id;
    r.active.splice(r.active.indexOf(x), 1);
    diff(runeName(x), "Invoked", invocation(x.id, s.build.level, mark));
    if (mark && limited.has(mark)) (r.cooldowns ??= {})[mark] = s.time + 600;
    if (mark === 21 || mark === 22) {
      const bearer = mark === 21 ? o.nextBearer : x.bearer;
      if (!bearer || (mark === 21 && bearer === x.bearer))
        throw Error("Choose another bearer within 15 feet.");
      apply(s, r, { id: x.id, bearer }, true, diff);
    }
  }
  return "Invoke Rune";
}
