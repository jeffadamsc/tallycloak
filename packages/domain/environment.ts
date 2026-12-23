import { hasWildHeritage } from "./wild.ts";
import { drinkProfile } from "./drinks.ts";
import type { State, Op } from "./model.ts";
import type { Degree } from "./dice.ts";
import type { Diff } from "./market.ts";
import { active, unavailable } from "./turn.ts";

// GM Core table 10–11 supplies a range. Only the GM selects the severity and roll.
export const environmentalDice = {
  Minor: [1, 2],
  Moderate: [4, 6],
  Major: [8, 12],
  Massive: [16, 24],
} as const;
export const hazards = [
  "Fall",
  "Falling object",
  "Environmental damage",
] as const;
export type Hazard = (typeof hazards)[number];

export function fall(s: State, feet: number, depth = 0, dive = false) {
  const rank = s.progress?.skills.Acrobatics ?? 0;
  const cat =
    s.build.edition === "Remaster" &&
    s.progress?.feats.some((f) => f.label === "Cat Fall");
  const wings =
    s.progress &&
    (hasWildHeritage(s.progress, "Flying Animal") ||
      hasWildHeritage(s.progress, "Elytron Surki"));
  return landing(
    feet,
    depth,
    dive,
    cat ? rank : 0,
    active(s, "Jade Cat") ? 20 : 0,
    !!wings,
  );
}
export function landing(
  feet: number,
  depth = 0,
  dive = false,
  catRank = 0,
  extra = 0,
  wings = false,
) {
  const legendary = catRank >= 4;
  const reduction = ([0, 10, 25, 50][catRank] ?? 0) + extra;
  const cushion = Math.min(depth, dive ? 30 : 20);
  const distance =
    legendary || wings
      ? 0
      : Math.max(0, Math.min(1500, feet) - cushion - reduction);
  return {
    legendary,
    reduction,
    cushion,
    distance,
    damage: distance > 5 ? Math.floor(distance / 2) : 0,
  };
}
export function impactDamage(damage: number, grade: Degree) {
  switch (grade) {
    case "Critical failure":
      return damage;
    case "Failure":
      return Math.floor(damage / 2);
    case "Success":
      return Math.floor(damage / 4);
    case "Critical success":
      return 0;
  }
}

export const activities = [
  "Travel",
  "Avoid Notice",
  "Defend",
  "Detect Magic",
  "Follow the Expert",
  "Hustle",
  "Investigate",
  "Repeat a Spell",
  "Scout",
  "Search",
  "Track",
  "Cover Tracks",
  "Sense Direction",
  "Stationary exposure",
] as const;

export function travelPace(
  speed: number,
  activity: string,
  terrain: number,
  ceiling = Infinity,
  full = false,
) {
  const pace = ["Sense Direction", "Stationary exposure"].includes(activity)
    ? 0
    : activity === "Hustle"
      ? 2
      : activity === "Travel" || full
        ? 1
        : 0.5;
  const feet = Math.min((speed * 10 * pace) / (1 + terrain), ceiling);
  return { feet, hour: feet / 100, day: (feet * 8) / 100 };
}
export function constitution(s: State) {
  return s.missingAttributes?.includes("Con")
    ? undefined
    : (s.progress ?? s.candidate)?.attributes.Con;
}
export function hustleLimit(con: number) {
  return Math.max(10, con * 10);
}
export const temperatures = [
  "Incredible cold",
  "Extreme cold",
  "Severe cold",
  "Mild cold",
  "Normal",
  "Mild heat",
  "Severe heat",
  "Extreme heat",
  "Incredible heat",
] as const;
type Weather = { soaked?: boolean; rain?: boolean; coldGear?: boolean };
export function exposure(
  temperature: number,
  { soaked, rain, coldGear }: Weather = {},
) {
  const rank = Math.max(-4, temperature - (soaked ? 1 : 0));
  const adjusted = coldGear && (rank === -3 || rank === -2) ? rank + 1 : rank;
  const tier = Math.abs(adjusted);
  const interval = tier === 4 ? 1 : tier === 3 ? 10 : tier === 2 ? 60 : 0;
  const type = rank < 0 ? "cold" : "fire";
  const severity = tier === 4 ? ("Moderate" as const) : ("Minor" as const);
  const fatigue = Math.abs(rank) === 4 ? 120 : rain || rank !== 0 ? 240 : 480;
  return { name: temperatures[rank + 4], type, interval, severity, fatigue };
}
export type Journey = Extract<Op, { kind: "journey" }>;
export function journeyInfo(s: State, o: Journey) {
  const raw = exposure(o.temperature, o);
  const climate = temperatures.indexOf(raw.name) - 4;
  // Use seconds internally so a protection ending between whole minutes
  // gives the same results on one continuous leg or several shorter ones.
  const duration = o.minutes * 60;
  const protectedSeconds = Math.min(
    duration,
    Math.max(
      0,
      ...s.effects.map((e) => {
        const limit = drinkProfile(e.label)?.climate;
        return limit &&
          Math.sign(limit) === Math.sign(climate) &&
          Math.abs(climate) <= Math.abs(limit)
          ? e.until === null
            ? duration
            : e.until - s.time
          : 0;
      }),
    ),
  );
  const risk =
    protectedSeconds >= duration
      ? { ...raw, protectedSeconds, interval: 0, fatigue: o.rain ? 240 : 480 }
      : { ...raw, protectedSeconds };
  const previous = s.journey?.wake === s.lastWake ? s.journey : undefined;
  const moving = !["Stationary exposure", "Sense Direction"].includes(
    o.activity,
  );
  const minutes = (previous?.minutes ?? 0) + (moving ? o.minutes : 0);
  const continuous = previous?.end === s.time;
  const hustle =
    o.activity === "Hustle"
      ? (continuous ? previous.hustle : 0) + o.minutes
      : 0;
  const key = risk.type + "/" + risk.interval;
  const carried =
    !protectedSeconds && continuous && previous.exposure === key
      ? previous.partial
      : 0;
  const elapsed = duration - protectedSeconds + Math.round(carried * 60);
  const hits = risk.interval ? Math.floor(elapsed / (risk.interval * 60)) : 0;
  const partial = risk.interval ? (elapsed % (risk.interval * 60)) / 60 : 0;
  const fatigue = moving && minutes >= risk.fatigue && !active(s, "Fatigued");
  const blocked =
    unavailable(s, 0, o.activity, "Exploration") ||
    (!activities.some((x) => x === o.activity)
      ? "Choose a travel activity."
      : moving && o.activity !== "Travel" && active(s, "Fatigued")
        ? "Fatigued · travel without an exploration activity."
        : hustle && (!o.hustleLimit || hustle > o.hustleLimit)
          ? "Hustle exceeds the group's limit."
          : s.air
            ? "Resolve breath in rounds before advancing travel time."
            : "");
  return {
    risk,
    minutes,
    hits,
    partial,
    hustle,
    key,
    fatigue,
    blocked,
    carried,
  };
}
export function applyJourney(
  s: State,
  o: Journey,
  diff: Diff,
  advance: (seconds: number, explore: boolean) => void,
  warnings: string[],
) {
  const { risk, minutes, hits, partial, hustle, key, fatigue, blocked } =
    journeyInfo(s, o);
  if (blocked) throw Error(blocked);
  diff(
    o.activity,
    "—",
    [
      o.minutes + " min",
      o.detail,
      risk.name,
      hits
        ? hits +
          " × " +
          risk.severity.toLowerCase() +
          " " +
          risk.type +
          " damage"
        : "",
    ]
      .filter(Boolean)
      .join(" · "),
  );
  advance(o.minutes * 60, true);
  s.journey = {
    minutes,
    wake: s.lastWake,
    activity: o.activity,
    hustle,
    exposure: key,
    partial,
    end: s.time,
  };
  if (fatigue && !active(s, "Fatigued")) {
    s.effects.push({ label: "Fatigued", value: 1, until: null });
    diff("Fatigued", minutes + " min of travel", "Active");
    warnings.push(
      "Rest before using more exploration activities while traveling.",
    );
  }
  return o.activity + " · " + o.minutes + " min";
}

export type Move =
  | "Stride"
  | "Step"
  | "Crawl"
  | "Fly"
  | "Burrow"
  | "Swim"
  | "Climb";
export function gridCost(
  squares: number,
  diagonals: number,
  terrain: number,
  previous = 0,
) {
  return (
    5 * (squares * (1 + terrain) + Math.floor((diagonals + (previous % 2)) / 2))
  );
}
export function pathCost(
  squares: number,
  diagonals: number,
  previous: number,
  difficult: number,
  greater: number,
  ignore = false,
) {
  return (
    gridCost(squares, diagonals, 0, previous) +
    5 * (ignore ? greater : difficult + 2 * greater)
  );
}
export function movement(
  action: Move,
  land: number,
  grade: Degree,
  special = 0,
) {
  if (grade === "Failure" || grade === "Critical failure") return 0;
  if (action === "Step" || action === "Crawl") return 5;
  if (action === "Fly" || action === "Burrow") return special;
  if (action === "Stride") return land;
  const extra = Math.max(0, Math.floor((land - 20) / 20)) * 5;
  return (
    (special || (action === "Swim" ? 10 : 5) + extra) +
    (grade === "Critical success" ? 5 : 0)
  );
}

export function hasFeat(s: State, label: string) {
  return (
    s.build.edition === "Remaster" &&
    !!s.progress?.feats.some((f) => f.label === label)
  );
}
export function airCapacity(s: State) {
  const con = constitution(s);
  if (con !== undefined) return breathRounds(con, hasFeat(s, "Breath Control"));
}
export function breathRounds(con: number, control = false) {
  return Math.max(0, 5 + con) * (control ? 25 : 1);
}
export function airCheck(s: State) {
  return suffocationCheck(s.air?.saves ?? 0);
}
export function suffocationCheck(n: number) {
  return { dc: 20 + n * 5, formula: 1 + n + "d10" };
}
type Breath = Extract<Op, { kind: "breath" }>;
export function changeBreath(
  s: State,
  o: Breath,
  diff: Diff,
  warnings: string[],
) {
  const a = s.air;
  if (o.event === "Hold") {
    const rounds = o.rounds ?? airCapacity(s);
    if (a || !rounds)
      throw Error("Enter available air before holding your breath.");
    s.air = { rounds, saves: 0 };
    diff("Air", "Breathing", rounds + " rounds");
    return "Hold breath";
  }
  if (!a) throw Error("Start holding your breath first.");
  if (o.event === "Restore") {
    if (!a.rounds && s.hp > 0) {
      const e = active(s, "Unconscious");
      if (e && a.priorUntil !== undefined && a.priorUntil > s.time) {
        e.until = a.priorUntil;
        diff("Unconscious", "Suffocating", "Timed");
      } else if (e && (!a.priorUnconscious || a.priorUntil !== undefined)) {
        s.effects.splice(s.effects.indexOf(e), 1);
        diff("Unconscious", "Active", "Removed");
      }
    }
    diff("Air", a.rounds + " rounds", "Breathing");
    delete s.air;
    if (s.turn) delete s.turn.breathSave;
    return "Breathing restored";
  }
  if (o.event === "Save") {
    if (a.rounds || !o.grade || s.turn?.breathSave)
      throw Error("Save once at each turn end while suffocating.");
    const check = airCheck(s);
    if (s.turn) s.turn.breathSave = true;
    a.saves++;
    diff("Suffocation", "Fortitude DC " + check.dc, o.grade);
    if (o.grade === "Critical failure")
      warnings.push(
        "Suffocation causes immediate death. Resolve any qualifying exception with the GM before continuing.",
      );
    else
      warnings.push(
        "Until air returns, the next Fortitude save is DC " +
          airCheck(s).dc +
          ".",
      );
    return "Suffocation · " + o.grade;
  }
  if (!a.rounds) throw Error("Already suffocating.");
  const spent =
    o.event === "Speak"
      ? a.rounds
      : o.event === "Exert"
        ? 2
        : o.event === "Lose"
          ? (o.rounds ?? 1)
          : 1;
  const remaining = Math.max(0, a.rounds - spent);
  diff(
    "Air",
    a.rounds + " rounds",
    remaining ? remaining + " rounds" : "Suffocating",
  );
  a.rounds = remaining;
  if (!remaining) {
    const prior = active(s, "Unconscious");
    if (prior) {
      a.priorUnconscious = true;
      if (prior.until !== null) a.priorUntil = prior.until;
    }
    for (const label of ["Unconscious", "Prone"]) {
      const e = active(s, label);
      if (e && e.until === null) continue;
      if (e) e.until = null;
      else s.effects.push({ label, value: 1, until: null });
      diff(label, e ? "Timed" : "—", "Active");
    }
    warnings.push(
      "No air. Drop held items as directed by the GM. Resolve Fortitude DC 20 at turn end in Travel & hazards.",
    );
  }
  return remaining ? "Air spent" : "Suffocating";
}
