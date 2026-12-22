import type { State, Op } from "./model.ts";
import type { Degree } from "./dice.ts";
import { skillCheck, stats } from "./engine.ts";
import { checkInfo, selfEffect, mitigation, incomingDamage } from "./play.ts";
import { active } from "./turn.ts";
import { hasFeat, type Move } from "./environment.ts";
import { activeDrink } from "./drinks.ts";
import { wildSpeeds } from "./wild.ts";

export function travelEffects(s: State, activity: string, minutes = 1): Op[] {
  const effect =
    activity === "Defend"
      ? selfEffect(s, "Raise a Shield")
      : activity === "Scout"
        ? selfEffect(s, "Scout")
        : undefined;
  const previous = effect && active(s, effect.label);
  return effect &&
    (!previous ||
      (previous.until !== null && previous.until <= s.time + minutes * 60))
    ? [{ kind: "condition", ...effect }]
    : [];
}
function skillBonus(
  s: State,
  key: string,
  label: string,
  amount: number,
  type: "circumstance" | "item" = "circumstance",
) {
  return checkInfo(
    {
      ...s,
      effects: [
        ...s.effects,
        {
          label,
          value: 1,
          until: null,
          adjustment: { targets: [key], amount, type },
        },
      ],
    },
    key,
  );
}
export function followExpert(s: State, key: string, rank: number) {
  const v = skillBonus(s, key, "Follow the Expert", rank);
  const trained = skillCheck(s, key)?.trained ?? 0;
  const extra = s.progress?.origin?.withoutLevel
    ? 0
    : Math.max(0, s.build.level - trained);
  return extra && v.total !== null
    ? {
        total: v.total + extra,
        explanation:
          v.explanation + " · Proficiency raised to level (+" + extra + ")",
      }
    : v;
}
export function directionCheck(s: State, compass: boolean) {
  return compass
    ? checkInfo(s, "Survival")
    : skillBonus(s, "Survival", "No compass", -2, "item");
}
export function movementCheck(s: State, action: Move, special: number) {
  return special && ["Climb", "Swim"].includes(action)
    ? skillBonus(s, "Athletics", action + " Speed", 4)
    : checkInfo(s, "Athletics");
}
export function movementEffects(
  s: State,
  action: Move,
  grade: Degree,
  special: number,
  ground: boolean,
): Op[] {
  const ops: Op[] = [];
  const critical = grade === "Critical failure";
  if (critical && action === "Swim" && s.air?.rounds)
    ops.push({ kind: "breath", event: "Lose" });
  if (action === "Climb") {
    if (critical && ground && !active(s, "Prone"))
      ops.push({ kind: "condition", label: "Prone", value: 1, seconds: 0 });
    const climbing =
      !critical &&
      (grade !== "Failure" || !ground) &&
      !special &&
      !hasFeat(s, "Combat Climber") &&
      !hasFeat(s, "Gecko’s Grip");
    if (climbing !== !!active(s, "Climbing"))
      ops.push({
        kind: "condition",
        label: "Climbing",
        value: climbing ? 1 : 0,
        seconds: 0,
        adjustment: climbing
          ? { targets: ["AC"], type: "circumstance", amount: -2 }
          : undefined,
      });
  }
  return ops;
}
export function aquaticCombat(s: State, swimSpeed: boolean): Op {
  return {
    kind: "condition",
    label: "Aquatic combat",
    value: 1,
    seconds: 0,
    adjustment:
      swimSpeed || hasFeat(s, "Underwater Marauder")
        ? undefined
        : { targets: ["AC"], type: "circumstance", amount: -2 },
  };
}

// Defenses can expire between hits on the same leg.
export function exposureAmounts(
  s: State,
  risk: { type: string; interval: number; protectedSeconds?: number },
  carried: number,
  raw: number[],
) {
  return raw.map((amount, i) => {
    const time =
      s.time +
      (risk.protectedSeconds ?? 0) +
      (i + 1) * risk.interval * 60 -
      Math.round(carried * 60);
    const snapshot = {
      ...s,
      time,
      effects: s.effects.filter((x) => x.until === null || x.until > time),
    };
    const mods = mitigation(snapshot, risk.type, "");
    return incomingDamage(
      amount,
      1,
      !!mods.immune,
      mods.weakness,
      mods.resistance,
      0,
    ).final;
  });
}

export function specialSpeed(s: State, action: Move) {
  const heritage = s.progress?.origin?.heritage ?? s.progress?.heritage;
  let speed = 0;
  if (action === "Burrow" && hasFeat(s, "Warren Digger")) speed = 15;
  if (
    action === "Fly" &&
    (hasFeat(s, "Soaring Form") || hasFeat(s, "True Dragon's Flight"))
  )
    speed = 20;
  if (action === "Swim") {
    if (heritage === "Undine") speed = 10;
    if (
      [
        "Wetlander Lizardfolk",
        "Riverside Tripkee",
        "Wavediver Tengu",
        "Tunnelflood Kobold",
      ].includes(heritage ?? "")
    )
      speed = 15;
    if (hasFeat(s, "Swift Swimmer"))
      speed = heritage === "Wetlander Lizardfolk" ? 25 : 15;
    if (activeDrink(s, "Sea Touch Elixir")) speed = Math.max(20, speed);
  }
  if (action === "Climb") {
    if (
      hasFeat(s, "Tree Climber") ||
      hasFeat(s, "Cave Climber") ||
      hasFeat(s, "Climbing Claws")
    )
      speed = 10;
    if (hasFeat(s, "Prodigious Climber"))
      speed = heritage === "Stickytoe Tripkee" ? 20 : 10;
    if (hasFeat(s, "Gecko’s Grip") && heritage === "Cliffscale Lizardfolk")
      speed = Math.max(15, speed);
  }
  if (
    (action === "Swim" || action === "Climb") &&
    hasFeat(s, "Quick " + action) &&
    s.progress?.skills.Athletics === 4
  )
    speed = Math.max(speed, stats(s, "Speed").total ?? 0);
  return (
    Math.max(speed, s.progress ? (wildSpeeds(s.progress)[action] ?? 0) : 0) ||
    undefined
  );
}
