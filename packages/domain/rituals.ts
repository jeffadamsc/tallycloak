import { ranks } from "../content/creation.ts";
import { optionsFor } from "../content/options.ts";
import { profile, recipe } from "../content/rituals.ts";
import { degree, degrees } from "./dice.ts";
import { taskDC } from "./downtime.ts";
import { otherState } from "./dual.ts";
import { skillCheck, stack } from "./engine.ts";
import { currentMaxHP, currentSkillRank } from "./health.ts";
import { trade, type Diff } from "./market.ts";
import type { State, Op } from "./model.ts";
import { castingInfo } from "./play.ts";
import { validSkill } from "./progression.ts";

export type Attempt = Extract<Op, { kind: "ritual" }>;
const week = 604800;
const assistOutcome = [
  "−4 circumstance and lower the primary result one step.",
  "−4 circumstance on the primary check.",
  "No adjustment.",
  "+2 circumstance on the primary check.",
];
function ritualDC(s: State, skill: string) {
  const p = s.progress;
  if (!p) return;
  const tradition = (
    {
      Arcana: "Arcane",
      Occultism: "Occult",
      Nature: "Primal",
      Religion: "Divine",
    } as Record<string, string>
  )[skill];
  const casters = p.origin?.dual ? [s, otherState(s)] : [s];
  const values = casters
    .filter(
      (c) =>
        optionsFor(c.build.role, c.progress!.path).tradition?.toLowerCase() ===
        (tradition?.toLowerCase() ?? ""),
    )
    .map(
      (c) =>
        castingInfo(s, {
          source: c.build.role,
          cost: null,
          label: "Ritual",
          rank: 0,
        })!.dc,
    );
  return values.length
    ? Math.max(...values)
    : 12 +
        s.build.level +
        Math.max(p.attributes.Int, p.attributes.Wis, p.attributes.Cha);
}
export function ritualCheck(s: State, o: Attempt) {
  if (s.turn) throw Error("Finish the encounter before casting a ritual.");
  const r = recipe(o.id, o.rank, o.skill, o.target, o.retry, o.companions);
  if (o.id === 155 && o.destination === 0)
    throw Error("Only Survival can be attempted at the destination.");
  if (o.id === 149 && o.target < 2)
    throw Error("At least two participants must share the bond.");
  if (!o.assist) {
    if (!s.rituals?.includes(o.id)) throw Error("Learn this ritual first.");
    if (Math.ceil(s.build.level / 2) < o.rank)
      throw Error("Ritual rank exceeds half your level rounded up.");
    const rank = s.progress ? currentSkillRank(s, o.skill) : o.proficiency;
    if (rank === undefined || rank < r.training)
      throw Error(o.skill + " requires " + ranks[r.training] + " proficiency.");
    if (o.results.length !== r.assists.length)
      throw Error("Enter each secondary check result.");
  } else if (
    o.results.length ||
    !r.assists
      .flat()
      .some(
        (k) =>
          k === o.assist ||
          (k.endsWith("Lore") &&
            o.assist!.endsWith(" Lore") &&
            validSkill(o.assist!) &&
            k !== "Legal Lore" &&
            k !== "Farming Lore"),
      )
  )
    throw Error("Choose one eligible secondary check.");
  const check = o.assist ?? o.skill;
  const sheets = {
    ...s,
    effects: s.effects.filter(
      (x) => x.until === null || x.until >= s.time + r.hours * 3600,
    ),
  };
  const v = skillCheck(sheets, check);
  if (!v && o.modifier === undefined)
    throw Error("Enter the sustained skill modifier.");
  const bonus =
    o.id === 108 && o.retry
      ? 4
      : s.progress?.feats.some((f) => f.label === "Ritualist Dedication") ||
          o.results.includes("Critical success")
        ? 2
        : 0;
  const penalty = o.results.some(
    (x) => x === "Failure" || x === "Critical failure",
  )
    ? -4
    : 0;
  const base = o.modifier ?? v!.base;
  const mods = stack([
    ...(o.modifier === undefined ? v!.applied : []),
    ...[bonus, penalty]
      .filter(Boolean)
      .map((value) => ({ type: "circumstance", source: "Ritual", value })),
  ]);
  const modifier = base + mods.total;
  const dc =
    o.dc ??
    taskDC(
      "level",
      2 * r.rank,
      o.assist ? 0 : 5,
      s.progress?.origin?.withoutLevel,
    );
  const natural = degree(o.face, modifier, dc);
  const step = o.results.filter((x) => x === "Critical failure").length;
  let i = Math.max(0, degrees.indexOf(natural) - step);
  if (
    (o.id === 119 || o.id === 155) &&
    i === 2 &&
    o.destination !== undefined &&
    degrees.indexOf(o.results[o.destination]) >= 2
  )
    i = 3;
  const grade = degrees[i];
  const refused = o.id === 123 && o.unwilling && !o.assist && i >= 2;
  const outcome = refused
    ? "The soul cannot return. The ritual ends without consuming components."
    : o.assist
      ? assistOutcome[i]
      : r.outcomes[i];
  return {
    name: r.name,
    hours: r.hours,
    dc,
    modifier,
    grade,
    base,
    total: modifier + o.face,
    outcome,
    cost: refused || o.assist ? 0 : r.cost,
    natural,
    step,
    bonus,
    penalty,
    save: o.assist ? undefined : ritualDC(sheets, o.skill),
  };
}
function lock(
  s: State,
  origin: string,
  label: string,
  value: number,
  diff: Diff,
) {
  const prior = s.effects.find((e) => e.origin === origin && e.label === label);
  if (prior) {
    if (prior.ritualLock) {
      if (prior.until !== null && prior.until < s.time + week) {
        prior.until = s.time + week;
        diff(label, prior.value, prior.value + " · renewed for 1 week");
      }
      return;
    }
    throw Error("Resolve the existing " + origin + " effect first.");
  }
  s.effects.push({
    origin,
    label,
    value,
    until: s.time + week,
    ritualLock: true,
  });
  diff(label, undefined, value + " · 1 week");
}
function deplete(s: State, diff: Diff) {
  for (const p of s.pools) {
    diff(p.label, p.current, 0);
    p.current = 0;
  }
  for (const spell of s.spells)
    if (spell.prepared && !spell.spent) {
      diff(spell.label, "Prepared", "Expended");
      spell.spent = true;
    }
}

export function raiseDead(
  s: State,
  o: Extract<Op, { kind: "raiseDead" }>,
  diff: Diff,
) {
  const temp = o.revival;
  const source = temp ? "Revival" : "Raise Dead";
  if (
    s.hp ||
    s.build.level > o.rank * 2 + 1 ||
    s.air?.rounds === 0 ||
    (temp && o.rank !== 10) ||
    s.effects.some((e) => e.label === "Revival")
  )
    throw Error(
      "Confirm a deceased creature within the spell's level limit with access to air.",
    );
  s.effects = s.effects.filter(
    (e) => !["Dying", "Unconscious"].includes(e.label) || e.stageBound,
  );
  deplete(s, diff);
  for (const label of ["Clumsy", "Drained", "Enfeebled"])
    lock(s, source, label, 2, diff);
  if (!currentMaxHP(s))
    throw Error("Resolve the reduced maximum HP with the GM first.");
  diff("Temporary HP", s.temp, temp ?? 0);
  s.temp = temp ?? 0;
  delete s.tempSource;
  if (temp) {
    s.tempSource = source;
    s.effects.push({
      label: source,
      origin: source,
      value: 1,
      until: s.time + 60,
    });
    diff(
      source,
      "Dead",
      "Returned until the caster stops Sustaining, up to 1 minute",
    );
  } else {
    s.hp = 1;
    diff("HP", 0, 1);
  }
  return source;
}
function revive(s: State, o: Extract<Op, { kind: "revive" }>, diff: Diff) {
  if (s.hp || s.build.level > o.rank * 2 || s.air?.rounds === 0)
    throw Error(
      "Confirm a deceased target within the ritual’s level limit with access to air.",
    );
  s.effects = s.effects.filter(
    (e) => !["Dying", "Unconscious"].includes(e.label) || e.stageBound,
  );
  if (o.critical) {
    s.effects.push({
      label: "Divine inspiration after resurrection",
      origin: "Resurrect",
      value: 1,
      until: s.time + week,
      adjustment: {
        targets: ["Attacks", "Skills", "Perception", "Saves"],
        type: "status",
        amount: 1,
      },
    });
    diff("Inspiration", undefined, "+1 status for 1 week");
  } else {
    deplete(s, diff);
    if (o.rank < 9)
      for (const label of ["Clumsy", "Drained", "Enfeebled"])
        lock(s, "Resurrect", label, 1, diff);
  }
  if (!currentMaxHP(s))
    throw Error("Resolve the reduced maximum HP with the GM first.");
  s.hp = o.critical ? currentMaxHP(s) : 1;
  diff("HP", 0, s.hp);
  return "Resurrect · " + (o.critical ? "Critical success" : "Success");
}
export function ritualAction(
  s: State,
  o: Extract<Op, { kind: "revive" | "ritual" | "learnRitual" }>,
  diff: Diff,
  advance: (n: number, explore: boolean) => void,
  warnings: string[],
) {
  if (o.kind === "revive") return revive(s, o, diff);
  if (o.kind === "learnRitual") {
    const name = profile(o.id).name;
    const list = (s.rituals ??= []);
    const found = list.indexOf(o.id);
    if (o.forget) {
      if (found < 0) throw Error("Unknown ritual.");
      list.splice(found, 1);
      if (!list.length) delete s.rituals;
    } else {
      if (found >= 0) throw Error("Already known.");
      list.push(o.id);
    }
    diff("Ritual", o.forget ? name : undefined, o.forget ? undefined : name);
    return (o.forget ? "Forget " : "Learn ") + name;
  }
  const r = ritualCheck(s, o);
  if (o.pay && r.cost)
    trade(s, { kind: "coins", delta: -r.cost * 100 }, diff, warnings);
  if (r.cost)
    diff(
      "Components",
      r.cost + " gp",
      o.pay ? "Paid from wallet" : "Supplied separately",
    );
  if (o.advance) advance(r.hours * 3600, false);
  if (o.results.length)
    diff(
      "Secondary checks",
      o.results.join(", "),
      [
        r.bonus ? "+" + r.bonus : "",
        r.penalty || "",
        r.step ? "Lower " + r.step + " step(s)" : "",
      ]
        .filter(Boolean)
        .join(" · ") || "No change",
    );
  diff(
    o.assist ?? o.skill,
    "d20 " + o.face + " + " + r.modifier + " vs DC " + r.dc,
    r.total + " · " + r.grade,
  );
  diff(r.name, "Rank " + o.rank, r.outcome);
  if (!o.assist && o.id === 114 && r.grade === "Critical failure")
    lock(s, "Commune", "Stupefied", 4, diff);
  return (o.assist ? "Assist · " : "") + r.name + " · " + r.grade;
}
