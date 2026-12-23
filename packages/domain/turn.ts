import { impulses } from "../content/impulses.ts";
import { kineticGate } from "./gates.ts";
import { swashAction, panacheRestriction } from "./panache.ts";
import { curseRestriction, oracleAction } from "./oracle.ts";
import { featFact } from "../content/feat-facts.ts";
import { featRestriction, recordFeat } from "./feat-rules.ts";
import type { Timing } from "../content/action-rules.ts";
import type { Op, State } from "./model.ts";
import type { Diff } from "./market.ts";

import { active, sickenedBlocker } from "./health.ts";
export { active };

// Time Shield can let a round pass without starting a new character turn.
export function roundNumber(turn: NonNullable<State["turn"]>) {
  return turn.number + (turn.skippedRounds ?? 0);
}

export function effectName({ label, origin }: State["effects"][number]) {
  return origin && origin !== label ? label + " · " + origin : label;
}

export function fearDecreases(s: State, effect: State["effects"][number]) {
  return (
    s.build.edition === "Remaster" &&
    effect.label.toLowerCase() === "frightened" &&
    !(effect.origin === "Terrifying Ammunition" && effect.value === 1)
  );
}

export function costText(cost: number) {
  return cost === -1
    ? "Reaction"
    : cost === 0
      ? "Free"
      : cost === 1
        ? "1 action"
        : cost + " actions";
}
export function actionCost(cost: number, timing?: Timing, minutes?: number) {
  if (!timing) return costText(cost);
  if (!minutes) return timing;
  const duration = minutes % 60 ? minutes + " min" : minutes / 60 + " h";
  return timing + " · " + duration;
}
function pinnacleAction(label: string, cost: number) {
  return (
    cost === 1 &&
    (label === "Channel Elements" ||
      label === "Elemental Blast" ||
      !!impulses.get(label)?.stance)
  );
}
function canUseHaste(label: string, allegro = false) {
  return (
    label === "Strike" || label === "Stride" || (allegro && label === "Step")
  );
}
function flourish(label: string) {
  return (
    !!featFact(label)?.traits.includes("Flourish") ||
    ["Hunted Shot", "Flurry of Blows", "Sudden Charge"].includes(label)
  );
}
type Extra = "Shield Block" | "Reactive Strike";
export function extraReactions(s: State): Extra[] {
  const t = s.turn;
  if (!t || t.manualActions || s.build.edition !== "Remaster") return [];
  const feats = s.progress?.feats.map((f) => f.label) ?? [];
  const choices: Extra[] = [];
  if (
    feats.some((f) =>
      ["Quick Shield Block", "Quick Shield Block (Bastion)"].includes(f),
    )
  )
    choices.push("Shield Block");
  if (feats.includes("Tactical Reflexes")) choices.push("Reactive Strike");
  return choices.filter((x) => !t.spentExtras?.includes(x));
}
export function unavailable(
  s: State,
  cost: number,
  label = "",
  timing?: Timing,
) {
  const t = s.turn;
  if (timing === "Automatic") return "";
  const limitation =
    panacheRestriction(s, label, cost) ||
    curseRestriction(s, label) ||
    featRestriction(s, label);
  if (limitation) return limitation;
  if (s.build.edition === "Remaster") {
    const disabled = [
      "Time Shield Potion",
      "Stunned",
      "Unconscious",
      "Dying",
      "Petrified",
    ].find((x) => active(s, x));
    if (disabled) return disabled + " · cannot act";
    if (
      active(s, "Paralyzed") &&
      ![
        "Recall Knowledge",
        "Seek",
        "Sense Motive",

        "Devise a Stratagem",
        "Delay",
        "Return from Delay",
      ].includes(label)
    )
      return "Paralyzed · only purely mental actions";
    if (
      active(s, "Immobilized") &&
      [
        "Stride",
        "Stand",
        "Step",
        "Leap",
        "High Jump",
        "Long Jump",
        "Fly",
        "Crawl",
        "Burrow",
        "Swim",
        "Climb",
        "Sneak",
        "Tumble Through",
        "Sudden Charge",
        "Drop Prone",
        "Mount",
        "Balance",
      ].includes(label)
    )
      return "Immobilized · cannot use move actions";
    if (["Retch", "Shake It Off"].includes(label) && sickenedBlocker(s))
      return sickenedBlocker(s) + " prevents reducing Sickened.";
    if (label === "Fly" && active(s, "Grounded"))
      return "Grounded · cannot Fly";
    if (cost === -1 && active(s, "No reactions")) return "Cannot use reactions";
    if (cost === -1 && active(s, "Confused")) return "Confused · no reactions";
  }
  if (label === "Spellstrike" && active(s, "Spellstrike expended"))
    return "Recharge Spellstrike";
  if (label === "Recharge Spellstrike" && !active(s, "Spellstrike expended"))
    return "Already charged";
  if (!t) return "";
  if (timing === "Exploration" || timing === "Downtime")
    return "End the encounter first";
  if (t.delayed && label !== "Return from Delay")
    return "Return from Delay first";
  if (t.ended && cost !== -1 && timing !== "Triggered free")
    return "Turn ended by Ready";
  if (label === "Delay" && t.begun) return "Delay only at turn start";
  if (label === "Return from Delay" && !t.delayed) return "No delayed turn";
  if (label === "Escape" && t.escapeFailed) return "Escape again next turn";
  if (flourish(label) && t.flourish) return "Flourish already used";
  if (t.manualActions) return "";
  if (cost === -1 && !t.reaction && !extraReactions(s).some((x) => x === label))
    return "Reaction spent";
  if (cost > t.actions) return "Not enough actions";
  if (
    (t.haste || t.pinnacle) &&
    cost > 0 &&
    cost === t.actions &&
    !(t.haste && canUseHaste(label, t.allegro)) &&
    !(t.pinnacle && pinnacleAction(label, cost))
  )
    return t.pinnacle
      ? "Save the extra action for Kinetic Pinnacle" +
          (t.haste ? " or Haste" : "")
      : t.allegro
        ? "Save one action for Strike, Stride or Step"
        : "Save one action for Strike or Stride";
  return "";
}
// The active character chooses which remaining actions to lose. Spend a
// restricted extra action first, preserving ordinary actions for any use.
export function absorbStun(s: State, diff: Diff) {
  const t = s.turn,
    stunned = active(s, "Stunned");
  if (
    !t?.actions ||
    t.manualActions ||
    t.delayed ||
    t.ended ||
    !stunned ||
    stunned.until ||
    s.build.edition !== "Remaster"
  )
    return;
  const lost = Math.min(stunned.value, t.actions);
  diff("Actions", t.actions, t.actions - lost);
  t.actions -= lost;
  delete t.pinnacle;
  delete t.haste;
  delete t.allegro;
  diff(stunned.label, stunned.value, stunned.value - lost || "Removed");
  stunned.value -= lost;
  if (!stunned.value) s.effects.splice(s.effects.indexOf(stunned), 1);
}
function nextActions(s: State) {
  const source = active(s, "Haste");
  const allegro = active(s, "Allegro");
  const remaster = s.build.edition === "Remaster";
  const haste =
    remaster &&
    (allegro ||
      (source && (!source.until || source.until > s.time + (s.turn ? 6 : 0))));
  const pinnacle =
    remaster && s.progress?.feats.some((f) => f.label === "Kinetic Pinnacle");
  return {
    pinnacle,
    haste,
    allegro,
    full: remaster && (haste || pinnacle || active(s, "Quickened")) ? 4 : 3,
  };
}
export function turnCapacity(s: State) {
  return nextActions(s).full;
}
// Stunned absorbs actions first. The same lost actions count toward Slowed.
export function refreshedActions(
  full: number,
  slowed: number,
  stunned: number,
) {
  const lost = Math.min(full, stunned);
  return { lost, actions: Math.max(0, full - Math.max(lost, slowed)) };
}
export function startTurn(
  s: State,
  diff: Diff,
  warnings: string[],
  manualActions = s.turn?.manualActions,
) {
  for (const effect of s.effects) delete effect.repeatDone;
  const before = s.turn;
  if (before && typeof s.panache === "number" && before.number >= s.panache) {
    diff("Panache", s.panache, "Expired");
    delete s.panache;
  }
  const remaster = s.build.edition === "Remaster";
  const slowed = remaster ? (active(s, "Slowed")?.value ?? 0) : 0;
  const stunned = remaster && active(s, "Stunned");
  const { allegro, haste, pinnacle, full } = nextActions(s);
  if (full === 4 && !haste && !pinnacle)
    warnings.push(
      "Spend the extra action only as allowed by the source of Quickened.",
    );
  const { lost, actions } = refreshedActions(
    full,
    slowed,
    stunned ? (stunned.until ? full : stunned.value) : 0,
  );
  if (stunned && !stunned.until) {
    const next = stunned.value - lost;
    diff("Stunned", stunned.value, next || "Removed");
    if (next) stunned.value = next;
    else s.effects.splice(s.effects.indexOf(stunned), 1);
  }
  s.turn = {
    number: (before?.number ?? 0) + 1,
    ...(manualActions ? { manualActions } : {}),
    ...(before?.skippedRounds ? { skippedRounds: before.skippedRounds } : {}),
    actions,
    reaction: true,
    attacks: 0,
    ...(pinnacle && !lost && !slowed ? { pinnacle: true as const } : {}),
    ...(haste && !lost && !slowed
      ? { haste: true, ...(allegro ? { allegro: true as const } : {}) }
      : {}),
  };
  if (
    s.build.level >= 19 &&
    !s.kineticAura &&
    kineticGate(s) &&
    !active(s, "Unconscious") &&
    s.hp
  ) {
    s.kineticAura = 10;
    s.turn.finalGate = true;
    diff("Final Gate", "Inactive", "Channel Elements · free");
  }
  if (manualActions || before?.skippedRounds)
    diff("Round", before && roundNumber(before), roundNumber(s.turn));
  if (!manualActions) {
    diff("Turn", before?.number, s.turn.number);
    diff("Actions", before?.actions, s.turn.actions);
    diff("Reaction", before && (before.reaction ? "Ready" : "Spent"), "Ready");
  } else {
    diff("Actions granted", before?.actions, s.turn.actions);
  }
  diff("Attacks", before?.attacks, 0);
}
export function spend(
  s: State,
  op: Extract<Op, { kind: "activity" }>,
  diff: Diff,
) {
  const { label, cost, timing } = op;
  if (timing && cost !== 0)
    throw Error("This timing does not use an encounter action");
  const reason = unavailable(s, cost, label, timing);
  if (reason) throw Error(reason);
  const t = s.turn;
  if (timing !== "Automatic") {
    recordFeat(s, op, diff);
    oracleAction(s, op, diff);
    swashAction(s, op, diff);
  }
  if (t && timing !== "Automatic") {
    if (label === "Delay" || label === "Return from Delay") {
      if (timing !== "Triggered free")
        throw Error("Use a triggered free action");
      if (label === "Delay") t.delayed = true;
      else {
        delete t.delayed;
        t.begun = true;
      }
      diff(
        "Turn status",
        t.delayed ? "Active" : "Delayed",
        t.delayed ? "Delayed" : "Active",
      );
    } else if (label === "Ready") {
      if (!op.readyAction || !op.trigger || cost !== 2)
        throw Error("Choose an action and trigger for Ready");
      t.ended = true;
      t.begun = true;
      t.ready = {
        action: op.readyAction,
        trigger: op.trigger,
        attacks: t.attacks,
      };
      diff("Readied action", "—", op.readyAction + " · " + op.trigger);
      if (!t.manualActions) {
        diff("Actions", t.actions, 0);
        t.actions = 0;
      }
      delete t.haste;
      delete t.pinnacle;
    } else if (cost === -1) {
      const bonus = extraReactions(s).find((x) => x === label);
      if (bonus) {
        (t.spentExtras ??= []).push(bonus);
        diff("Extra reaction · " + bonus, "Ready", "Spent");
      } else {
        if (!t.manualActions) {
          diff("Reaction", "Ready", "Spent");
          t.reaction = false;
        }
        if (t.ready) {
          diff("Readied action", t.ready.action, "Ended");
          delete t.ready;
        }
      }
    } else if (timing !== "Triggered free") {
      t.begun = true;
      if (!t.manualActions) {
        diff("Actions", t.actions, t.actions - cost);
        t.actions -= cost;
      }
      if (
        (cost === 1 && t.haste && canUseHaste(label, t.allegro)) ||
        (t.pinnacle && pinnacleAction(label, cost))
      ) {
        delete t.haste;
        delete t.pinnacle;
      }
    }
    if (flourish(label)) t.flourish = true;
    if (op.failedEscape && label === "Escape") t.escapeFailed = true;
    if (op.attacks && cost !== -1) {
      diff("Attacks", t.attacks, t.attacks + op.attacks);
      t.attacks += op.attacks;
    }
  }
  diff(
    label,
    "—",
    [actionCost(cost, timing), op.readyAction, op.trigger, op.detail]
      .filter(Boolean)
      .join(" · "),
  );
}
