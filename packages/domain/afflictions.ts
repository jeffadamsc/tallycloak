import { timeText, type Op, type State } from "./model.ts";
import type { Diff } from "./market.ts";
import {
  afflictionGuides,
  sourceFor,
  type Stage,
} from "../content/affliction-guides.ts";
import { rollRange } from "./dice.ts";
import { damageParts, mitigation } from "./damage.ts";
import { active } from "./health.ts";
import { fastRecovery } from "./recovery.ts";

type Save = Extract<Op, { kind: "affliction" }>;
// The spell's initial damage packet includes the stage's poison die. Later
// rounds use the ordinary stage roller and the DC recorded on first exposure.
export function stingVenom(
  s: State,
  grade: Save["grade"],
  dc: number | null,
): Save | undefined {
  if (grade === "Success" || grade === "Critical success") return;
  const old = s.afflictions?.find((x) => x.profile === 1684);
  return {
    kind: "affliction",
    source: sourceFor(afflictionGuides.get(1684)!, old ? old.dc : dc),
    grade,
    exposure: true,
    stingDamageIncluded: true,
  };
}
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
  if (old?.profile === 123)
    return { stage: grade.endsWith("uccess") ? 0 : old.stage };
  const stage = old?.stage ?? 0;
  const crit = grade.startsWith("Critical");
  if (grade === "Critical failure" || grade === "Failure")
    return { stage: Math.min(source.maxStage, stage + (crit ? 2 : 1)) };
  if (exposure) return { stage, success: old?.success };
  const fast =
    (source.type === "Poison" &&
      ["Strong-Blooded Dwarf", "Reef Merfolk"].includes(
        s.progress?.heritage ?? "",
      )) ||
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
type Case = NonNullable<State["afflictions"]>[number];
type Damage = (op: Extract<Op, { kind: "damage" }>) => void;
export function profileOf(a: Case) {
  return afflictionGuides.get(a.profile ?? 0);
}
export function stageOf(a: Case) {
  return profileOf(a)?.stages[a.stage - 1];
}

export function stageDamage(
  s: State,
  stage: Stage,
  hits: number[],
  wardType?: string,
) {
  const parts = stage.damage.map(({ type, formula }, i) => {
    const { min, max } = rollRange(formula);
    if (!Number.isInteger(hits[i]) || hits[i] < min || hits[i] > max)
      throw Error(
        "Enter " + formula + " " + type + " damage (" + min + "–" + max + ").",
      );
    return {
      type: type === "untyped" && wardType ? wardType : type,
      amount: hits[i],
    };
  });
  return damageParts(s, parts, 1);
}
export function nextDeadline(a: Case) {
  if (a.onset !== undefined) return a.onset;
  return Math.min(a.due ?? Infinity, a.expires ?? Infinity);
}
// A custom interval can come due at the same turn boundary as persistent damage.
export function dueAtTurnEnd(s: State, a: Case) {
  return !!(s.turn && a.interval && a.due !== undefined && a.due <= s.time + 6);
}
function clearStage(s: State, a: Case, diff: Diff) {
  s.effects = s.effects.filter((e) => {
    if (!e.stageBound || e.origin !== a.label) return true;
    diff(e.label + " · " + a.label, e.value, "Ended");
    return false;
  });
}
export function applyStage(
  s: State,
  a: Case,
  diff: Diff,
  warnings: string[],
  damage: Damage,
  hits?: number[],
  hours?: number,
  failed = false,
  wardType?: string,
  stingDamageIncluded = false,
) {
  const t = stageOf(a);
  if (!t || a.onset !== undefined) return;
  clearStage(s, a, diff);
  delete a.pending;
  delete a.due;
  if (t.note) warnings.push(a.label + " · " + t.note);
  const variable = a.profile === 3340 && a.stage === 4;
  const rollDamage = t.damage.length && !stingDamageIncluded;
  if ((rollDamage && !hits) || (variable && !hours)) {
    a.pending = true;
    diff(a.label + " · stage effects", "—", "Roll required");
    return;
  }
  if (t.interval) a.due = s.time + (variable ? hours! * 3600 : t.interval);
  if (rollDamage) {
    const result = stageDamage(s, t, hits!, wardType);
    const before = s.hp;
    for (const [i, line] of result.lines.entries())
      diff(
        a.label + " · " + line.type,
        hits![i] + " rolled",
        line.amount + " damage",
      );
    if (result.final)
      damage({
        kind: "damage",
        amount: result.final,
        attackTypes: [],
        types: result.lines.filter((x) => x.amount).map((x) => x.type),
      });
    if (
      a.profile === 32 ||
      a.profile === 37 ||
      a.profile === 120 ||
      a.profile === 121
    )
      a.unhealable = (a.unhealable ?? 0) + before - s.hp;
  }
  // An immunity at onset consumes the pending drain as well. It must never
  // carry over to a later save when the immunity might no longer apply.
  const delayedDrain = a.delayedDrain;
  delete a.delayedDrain;
  for (const [label, value] of Object.entries(t.effects)) {
    if (mitigation(s, label, "").immune) {
      warnings.push("Immune to " + label + ".");
      continue;
    }
    const prior = s.effects.find(
      (x) => x.label === label && x.origin === a.label,
    );
    const bound = !["Drained", "Frightened", "Blinded", "Prone"].includes(
      label,
    );
    const next =
      a.profile === 3338
        ? (prior?.value ?? 0) + (delayedDrain ?? (failed ? value : 0))
        : Math.max(value, prior?.value ?? 0);
    if (!next) continue;
    if (prior) {
      prior.value = next;
      if (bound) {
        prior.stageBound = true;
        prior.until = null;
      }
    } else
      s.effects.push({
        label,
        value: next,
        until: null,
        origin: a.label,
        ...(bound ? { stageBound: true as const } : {}),
      });
    diff(label + " · " + a.label, "—", next);
    if (label === "Unconscious" && !active(s, "Prone")) {
      s.effects.push({ label: "Prone", value: 1, until: null });
      diff("Prone", "—", "Active");
    }
  }
  if (t.speed) {
    s.effects.push({
      label: "Speed penalty",
      origin: a.label,
      stageBound: true,
      value: 1,
      until: null,
      adjustment: { targets: ["Speed"], amount: t.speed, type: "status" },
    });
    diff("Speed · " + a.label, "—", t.speed);
  }
}
export function advanceAfflictions(
  s: State,
  diff: Diff,
  warnings: string[],
  damage: Damage,
) {
  for (const a of [...(s.afflictions ?? [])]) {
    if (!a.profile && !a.interval) continue;
    if (a.triggers)
      throw Error(a.label + " · Resolve the triggered Will save first.");
    const deadline = nextDeadline(a);
    if (a.pending || (s.time > deadline && a.expires !== deadline))
      throw Error(
        a.label +
          " · Resolve the next stage before advancing further. Open it in Conditions & effects.",
      );
    if (s.time < deadline) continue;
    if (deadline === a.expires) {
      clearStage(s, a, diff);
      s.afflictions!.splice(s.afflictions!.indexOf(a), 1);
      if (!s.afflictions!.length) delete s.afflictions;
      diff(a.label, "Stage " + a.stage, "Maximum duration reached");
    } else if (a.onset !== undefined) {
      delete a.onset;
      diff(a.label, "Onset", "Stage " + a.stage);
      applyStage(s, a, diff, warnings, damage, undefined, undefined, true);
    } else warnings.push(a.label + " · A " + a.save + " save is due now.");
  }
}
export function resolveAffliction(
  s: State,
  o: Save | Extract<Op, { kind: "endAffliction" | "symptoms" }>,
  diff: Diff,
  warnings: string[],
  damage: Damage,
) {
  const label = o.kind === "affliction" ? o.source.label : o.label;
  const old = s.afflictions?.find(
    (x) => x.label.toLowerCase() === label.toLowerCase(),
  );
  if (o.kind === "endAffliction" && !old)
    throw Error("Affliction is not active.");
  if (o.kind === "symptoms") {
    if (!old?.pending) throw Error("No pending stage effects.");
    applyStage(
      s,
      old,
      diff,
      warnings,
      damage,
      o.hits,
      o.hours,
      true,
      o.damageType,
    );
    if (old.pending) throw Error("Roll the duration in hours.");
    return label + " · Stage " + old.stage;
  }
  const g =
    o.kind === "affliction" && o.source.profile
      ? afflictionGuides.get(o.source.profile)
      : undefined;
  if (o.kind === "affliction") {
    if (
      o.stingDamageIncluded &&
      (o.source.profile !== 1684 || !o.exposure || o.hits)
    )
      throw Error("Only the initial Spider Sting includes its stage damage.");
    if (old?.triggers) throw Error("Resolve the triggered Will save first.");
    if (o.source.profile !== old?.profile && old)
      throw Error("Use the existing affliction profile.");
    if (o.source.interval && o.source.profile)
      throw Error("Use the listed save interval.");
    if (
      old?.interval &&
      !o.exposure &&
      !o.early &&
      nextDeadline(old) > s.time &&
      !dueAtTurnEnd(s, old)
    )
      throw Error("The next save is not due yet.");
    if (o.source.profile) {
      if (
        !g ||
        Object.entries(sourceFor(g, o.source.dc)).some(
          ([k, v]) => o.source[k as keyof typeof o.source] !== v,
        )
      )
        throw Error("Use the listed save and stages.");
      if (!old && mitigation(s, o.source.type, g.traits).immune) {
        diff(label, "Exposure", "Immune");
        return label + " · Immune";
      }
      if (old?.pending) throw Error("Resolve pending damage first.");
      if (
        !o.exposure &&
        old &&
        (old.onset !== undefined ||
          old.due === undefined ||
          (!o.early && old.due > s.time))
      )
        throw Error("The next save is not due yet.");
    }
  }
  const next = o.kind === "affliction" ? stageChange(s, o) : { stage: 0 };
  if (
    old &&
    o.kind === "affliction" &&
    o.exposure &&
    (o.grade === "Success" || o.grade === "Critical success")
  ) {
    diff(label, "New exposure", "Resisted");
    return label + " · Resisted";
  }
  if (old && !next.stage) clearStage(s, old, diff);
  if (old) s.afflictions!.splice(s.afflictions!.indexOf(old), 1);
  if (o.kind === "affliction" && next.stage) {
    const a: Case = { ...old, ...o.source, ...next };
    if (!next.success) delete a.success;
    (s.afflictions ??= []).push(a);
    if (g) {
      if (!old) {
        if (g.id === 123 && a.stage === 1) a.expires = s.time + 6;
        if (g.onset) a.onset = s.time + g.onset;
        if (g.maximum) a.expires = s.time + g.onset + g.maximum;
      }
      if (a.onset !== undefined && g.id === 3338)
        a.delayedDrain =
          (a.delayedDrain ?? 0) + g.stages[a.stage - 1].effects.Drained;
      if (a.onset === undefined)
        applyStage(
          s,
          a,
          diff,
          warnings,
          damage,
          o.hits,
          o.hours,
          o.grade === "Failure" || o.grade === "Critical failure",
          o.damageType,
          o.stingDamageIncluded,
        );
      else warnings.push(label + " · Stage effects start after onset.");
    } else if (a.interval) {
      // A save taken just before advancing belongs to the upcoming boundary.
      const time =
        old && !o.exposure && !o.early && dueAtTurnEnd(s, old)
          ? Math.max(s.time, old.due!)
          : s.time;
      a.due = time + a.interval;
      warnings.push(
        "Next save at " +
          timeText(a.due) +
          ". Apply stage damage and conditions separately.",
      );
    } else
      warnings.push(
        "Use the source’s onset and interval. Apply the stage’s damage and conditions separately. Check the maximum duration with the GM.",
      );
  }
  if (!s.afflictions?.length) delete s.afflictions;
  const result = next.stage
    ? g && g.id >= 100 && g.id < 200
      ? "Curse active"
      : "Stage " + next.stage + (next.success ? " · 1 success" : "")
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

export function breakPromise(
  s: State,
  amount: number,
  diff: Diff,
  damage: Damage,
) {
  const curse = s.afflictions?.find((a) => a.profile === 121);
  if (!curse) throw Error("Oath of the Flesh is not active.");
  const loss = damageParts(s, [{ type: "slashing", amount }], 1).final;
  const before = s.hp;
  if (loss)
    damage({
      kind: "damage",
      amount: loss,
      types: ["slashing"],
      attackTypes: [],
    });
  curse.unhealable = (curse.unhealable ?? 0) + before - s.hp;
  diff(curse.label, "Broken promise", loss + " slashing damage");
}
export function triggerEffect(a: Case) {
  if (a.profile === 122) return { label: "Confused", value: 1, seconds: 6 };
  if (a.onset) return;
  if (a.profile === 38 && (a.stage === 2 || a.stage === 3))
    return { label: "Confused", value: 1, seconds: a.stage === 2 ? 6 : 60 };
  if (a.profile === 37 && a.stage === 3)
    return { label: "Frightened", value: 2, seconds: 0 };
  if (a.profile === 37 && a.stage === 4)
    return { label: "Paralyzed", value: 1, seconds: 6 };
}
export function queueSymptoms(
  s: State,
  types: string[],
  diff: Diff,
  warnings: string[],
) {
  for (const a of s.afflictions ?? []) {
    if (a.profile === 123) {
      a.due = s.time;
      diff(a.label, "Damage", "Fortitude save due");
      continue;
    }
    if (a.profile === 122 || !triggerEffect(a)) continue;
    if (
      a.profile === 37 &&
      !types.some((t) => t.toLowerCase() === "slashing")
    ) {
      if (!types.length)
        warnings.push(
          "If the damage was slashing, resolve Nightmare Fever’s Will save with the GM.",
        );
      continue;
    }
    a.triggers = (a.triggers ?? 0) + 1;
    diff(a.label + " · Will saves", a.triggers - 1, a.triggers);
    warnings.push(
      a.label +
        " · Will DC " +
        a.dc +
        " after damage. Open this disease in Conditions & effects.",
    );
  }
}
export function triggerSymptoms(
  s: State,
  o: Extract<Op, { kind: "afflictionTrigger" }>,
  diff: Diff,
) {
  const a = s.afflictions?.find((a) => a.label === o.label);
  const effect = a && triggerEffect(a);
  if (!a?.triggers || !effect) throw Error("No pending Will save.");
  if (--a.triggers === 0) delete a.triggers;
  const failed = o.grade.toLowerCase().endsWith("failure");
  const immune = mitigation(s, effect.label, "").immune;
  const { label, value, seconds } = effect;
  if (failed && !immune) {
    const prior = s.effects.find(
      (e) => e.origin === o.label && e.label === label,
    );
    const until = seconds ? s.time + seconds : null;
    if (prior) {
      prior.value = Math.max(value, prior.value);
      if (prior.until && until) prior.until = Math.max(prior.until, until);
    } else s.effects.push({ label, value, until, origin: o.label });
  }
  diff(
    o.label + " · Will save",
    o.grade,
    failed ? (immune ? "Immune" : label) : "Resisted",
  );
  return o.label + " · Will · " + o.grade;
}
