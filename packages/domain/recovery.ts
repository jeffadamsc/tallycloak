import { expireAlchemy } from "./alchemy.ts";
import { grantedFeats, recoverGrants } from "./gm-grants.ts";
import { focusedRejuvenation } from "./minions.ts";
import { reduceCurse } from "./oracle.ts";
import { spellDuration } from "../content/spell-durations.ts";
import { refreshStamina } from "./stamina.ts";
import { currentMaxHP, healingLimit, activeStage } from "./health.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { active } from "./turn.ts";

type Rest = Extract<Op, { kind: "shortRest" | "longRest" }>;
type Advance = (seconds: number, explore?: boolean) => void;

export function fullRefocus(s: State) {
  return !!s.progress?.feats.some((x) =>
    [
      "Hex Focus",
      "Revelation’s Focus",
      "Amp Focus",
      "Meditative Focus",
    ].includes(x.label),
  );
}
export function fastRecovery(s: State) {
  return (
    !!s.progress?.feats.some((f) => f.label === "Fast Recovery") ||
    grantedFeats(s).includes("Fast Recovery")
  );
}
export function restHealing(s: State) {
  const con = (s.progress ?? s.candidate)?.attributes.Con;
  if (con === undefined || s.missingAttributes?.includes("Con")) return;
  return Math.max(1, con) * s.build.level * (fastRecovery(s) ? 2 : 1);
}

export function restBlocker(s: State) {
  if (s.air) return "Resolve breath before resting.";
  if (s.turn || s.mode === "Encounter")
    return "End the encounter before resting.";
  if (s.persistent?.length) return "Resolve persistent damage before resting.";
  if (active(s, "Dying")) return "Resolve dying before resting.";
  if (!s.hp) return "Resolve recovery at 0 HP before resting.";
}
export function restSeconds(o: Rest, s?: State) {
  return o.kind === "shortRest"
    ? 600
    : (s && activeStage(s, 115) ? 43200 : 28800) + (o.prepare ? 3600 : 0);
}

export function recoverConditions(
  s: State,
  night: boolean,
  poorRest: boolean,
  diff: Diff,
  warnings: string[],
) {
  if (night) {
    refreshStamina(s, diff);
    recoverGrants(s, diff);
  }
  if (s.build.edition !== "Remaster") return;
  const remove = (name: string, reduce?: number) => {
    for (const condition of s.effects.filter(
      (e) =>
        e.label.toLowerCase() === name.toLowerCase() &&
        !e.stageBound &&
        !e.ritualLock,
    )) {
      if (
        name === "Drained" &&
        condition.origin === "King's Sleep" &&
        s.afflictions?.some((a) => a.profile === 3338)
      )
        continue;
      const next = reduce ? Math.max(0, condition.value - reduce) : 0;
      diff(name, reduce ? condition.value : "Active", next || "Removed");
      if (next) condition.value = next;
      else s.effects.splice(s.effects.indexOf(condition), 1);
    }
  };
  // Wounded requires ten minutes at full HP. Resolve rest healing afterwards.
  if (s.hp === currentMaxHP(s)) remove("Wounded");
  if (!night) return;
  s.lastWake = s.time;
  remove("Doomed", 1);
  if (active(s, "Drained")) {
    remove("Drained", fastRecovery(s) ? 2 : 1);
    warnings.push(
      "Reducing Drained restores maximum HP. Only rest healing restores current HP.",
    );
  }
  if (!poorRest) remove("Fatigued");
  else {
    const fatigue = active(s, "Fatigued");
    if (!fatigue) {
      s.effects.push({ label: "Fatigued", value: 1, until: null });
      diff("Fatigued", undefined, "Active");
    } else if (fatigue.until !== null) {
      fatigue.until = null;
      diff("Fatigued", "Timed", "Until removed");
    }
  }
}

// Ordinary and GM-approved preparations share exactly the same resource reset.
export function dailyRecovery(s: State, diff: Diff) {
  expireAlchemy(s, diff, "prepare");
  if (s.runic) s.runic.prep = s.time;
  s.effects = s.effects.filter((e) => {
    if (
      e.until === null &&
      (e.label === "Pending suggestion" ||
        spellDuration(
          e.label.toLowerCase(),
          e.sourceRank ??
            (["Lock", "Peaceful Rest", "Invisible Item"].includes(e.label)
              ? e.label === "Invisible Item"
                ? 3
                : 1
              : 10),
        ) === 0 ||
        (e.label === "Controlled" &&
          e.origin?.toLowerCase() === "dominate" &&
          (e.sourceRank ?? 0) < 10))
    ) {
      diff(e.label, "Active", "Expired at preparation");
      return false;
    }
    if (!e.label.startsWith("Used · ") || e.until !== null) return true;
    diff(e.label.slice(7), "Daily use spent", "Ready");
    return false;
  });
  for (const label of ["Mystic Armor", "Energy Aegis"]) {
    const effect = active(s, label);
    if (effect) {
      s.effects.splice(s.effects.indexOf(effect), 1);
      diff(label, "Active", "Expired at preparation");
    }
  }
  if (s.spentInvestments) {
    diff("Released investment slots", s.spentInvestments, 0);
    delete s.spentInvestments;
  }
  if (s.preparationPending) {
    // A new preparation ends the old staff's charges even with a paused clock.
    for (const item of s.items)
      if (item.staff) {
        diff(
          item.label + " charges",
          item.staff.charges,
          "Expired at preparation",
        );
        delete item.staff;
      }
    delete s.staffUntil;
    delete s.preparationPending;
  }
  if (s.vialSeconds) s.vialSeconds = 0;
  for (const p of s.pools) {
    if (
      p.recovery !== "Daily" &&
      !(p.recovery === "Refocus" && s.build.edition === "Remaster")
    )
      continue;
    diff(p.label, p.current, p.max);
    p.current = p.max;
  }
  for (const sp of s.spells)
    if (sp.prepared && sp.spent) {
      diff(sp.label, "Expended", "Prepared");
      delete sp.spent;
    }
  for (const item of s.items) {
    if (item.quantity && item.charges?.daily) {
      diff(item.label + " charges", item.charges.current, item.charges.max);
      item.charges.current = item.charges.max;
    }
    delete item.overcharged;
    if (item.spent) {
      diff(item.label, "Expended", "Ready");
      delete item.spent;
    }
  }
}

export function declaredRest(
  s: State,
  o: Rest,
  diff: Diff,
  advance: Advance,
  warnings: string[],
) {
  const blocker = restBlocker(s);
  if (blocker) throw Error(blocker);
  const night = o.kind === "longRest";
  const nightmares = night && activeStage(s, 115);
  const healing = nightmares ? 0 : (o.healing ?? restHealing(s));
  if (healing === undefined)
    throw Error("Enter the GM’s healing total. Constitution is missing.");
  const summary = night ? "Long rest" : "Short rest";
  diff(
    "GM override",
    undefined,
    summary + (o.advance ? "" : " · clock unchanged"),
  );
  if (!night && o.focus) {
    const p = s.pools.find(
      (p) => p.label === o.focus && p.recovery === "Refocus",
    );
    if (!p || s.build.edition !== "Remaster")
      throw Error("Choose an eligible Remaster focus pool.");
    if (p.current >= p.max && !s.cursebound) throw Error("Focus pool is full.");
    reduceCurse(s, diff);
    focusedRejuvenation(s, diff);
    const next = fullRefocus(s) ? p.max : Math.min(p.max, p.current + 1);
    diff(p.label, p.current, next);
    p.current = next;
  }
  if (night) {
    s.lastRest = s.time;
    s.preparationPending = true;
  }
  if (o.advance) advance(night ? (nightmares ? 43200 : 28800) : 600, !night);
  if (nightmares) {
    warnings.push(
      "Curse of Nightmares · A 12-hour rest prevents new fatigue but grants no recovery.",
    );
    s.lastWake = s.time;
    if (o.poorRest && !active(s, "Fatigued")) {
      s.effects.push({ label: "Fatigued", value: 1, until: null });
      diff("Fatigued", "Slept in armor", "Active");
    }
  } else recoverConditions(s, night, night && !!o.poorRest, diff, warnings);
  const next = Math.min(healingLimit(s), s.hp + healing);
  diff("HP", s.hp, next);
  s.hp = next;
  if (night && o.prepare) {
    s.lastPrep = s.time;
    if (o.advance) advance(3600, false);
    dailyRecovery(s, diff);
    return summary + " · Daily preparations";
  }
  return summary;
}
