import { staffSlots } from "./staves.ts";
import { counteractResult } from "./counteract.ts";
import { degrees } from "./dice.ts";
import type { State } from "./model.ts";
import type { Diff } from "./market.ts";

import {
  school,
  duelSkills,
  type Vehicle,
  type Step,
  type Project,
  type Setup,
} from "./campaign-model.ts";
export * from "./campaign-model.ts";

export function hexBudget(speed: number) {
  return speed < 15 ? 0.5 : Math.min(4, Math.floor(speed / 15));
}
export function vehicleStats(v: Vehicle) {
  const broken = v.hp * 2 <= v.maximum;
  return {
    broken,
    speed: broken ? Math.floor(v.speed / 2) : v.speed,
    ac: v.ac - (broken ? 2 : 0),
    dc: v.dc + (broken ? 5 : 0),
    collision: v.collision - (broken ? 2 : 0),
  };
}
export function reputation(n: number) {
  return n >= 30
    ? "Revered"
    : n >= 15
      ? "Admired"
      : n >= 5
        ? "Liked"
        : n >= -4
          ? "Ignored"
          : n >= -14
            ? "Disliked"
            : n >= -29
              ? "Hated"
              : "Hunted";
}
export function organization(n: number) {
  const level = [
    0, 1, 3, 5, 7, 10, 14, 19, 28, 37, 54, 76, 100, 151, 216, 301, 426, 601,
    851, 1201, 1701,
  ].findLastIndex((x) => n >= x);
  const deputies = [
    "0",
    "0",
    "0",
    "1",
    "1",
    "1",
    "2",
    "2",
    "3",
    "4–5",
    "6–7",
    "8–10",
    "11–15",
    "16–22",
    "23–30",
    "31–42",
    "43–60",
    "61–85",
    "86–120",
    "121–170",
    "171–240",
  ][level];
  const ranks = [
    "",
    "",
    "",
    "1",
    "1",
    "1",
    "2",
    "2",
    "2–3",
    "2–3",
    "3–4",
    "3–4",
    "3–5",
    "3–5",
    "4–6",
    "4–6",
    "4–7",
    "4–7",
    "5–8",
    "5–8",
    "5–9",
  ][level];
  return {
    level,
    deputies,
    ranks,
    max: [6, 10, 14, 18].filter((x) => level >= x).length,
  };
}
export function alarmBonus(n: number) {
  return n >= 15 ? 2 : n >= 5 ? 1 : 0;
}
export function describe(d: Project): string {
  switch (d.type) {
    case "Victory":
    case "Influence":
    case "Research":
      return (
        d.points +
        " / " +
        d.goal +
        (d.type === "Victory" && d.defend ? " remaining" : " points")
      );
    case "Chase":
    case "Infiltration":
      return (
        "Obstacle " +
        d.obstacle +
        " · " +
        d.points +
        " / " +
        d.goal +
        (d.type === "Chase"
          ? " CP"
          : " IP · Round " +
            d.round +
            " · Awareness " +
            d.awareness +
            " / " +
            d.alarm +
            " · Edge " +
            d.edge)
      );
    case "Reputation":
      return reputation(d.score) + " · " + d.score;
    case "Leadership": {
      const a = organization(d.followers);
      return (
        d.followers +
        " followers · Level " +
        a.level +
        (a.level
          ? " · Followers through level " +
            a.max +
            " · " +
            a.deputies +
            " lieutenants" +
            (a.ranks ? " (level " + a.ranks + ")" : "")
          : "")
      );
    }
    case "Hexploration":
      return (
        "Day " +
        d.day +
        " · " +
        d.left +
        " activities left" +
        (d.pending
          ? " · " + d.pending.action + " needs " + d.pending.remaining + " more"
          : "") +
        (d.survey ? " · Surveyed" : "") +
        (d.mapped ? " · Mapped (navigation DC −2)" : "") +
        (d.camp ? " · Fortified camp" : "")
      );
    case "Vehicle":
      return (
        d.hp +
        " / " +
        d.maximum +
        " HP · " +
        (!d.hp
          ? "Destroyed"
          : (vehicleStats(d).broken ? "Broken · " : "") +
            (d.pilot ? "Piloting" : d.aboard ? "Aboard" : "Outside") +
            (d.motion
              ? " · " + d.motion + " ft" + (!d.pilot ? " uncontrolled" : "")
              : " · Stopped"))
      );
    case "Duel":
      return (
        (d.magic ? "Spellcasting" : "Combat") +
        " duel · " +
        (d.skill
          ? d.skill + (d.trained ? " · " + duelSkills[d.skill] : "")
          : "Roll initiative")
      );
  }
}
export function createProject(s: Setup): Project {
  switch (s.type) {
    case "Victory":
      return { ...s, points: s.defend ? s.goal : 0 };
    case "Influence":
      return { ...s, points: 0 };
    case "Research":
      return { ...s, points: 0, sources: [] };
    case "Chase":
      return { ...s, points: 0, obstacle: 1 };
    case "Infiltration":
      return { ...s, points: 0, obstacle: 1, round: 1, awareness: 0 };
    case "Vehicle":
      return {
        ...s,
        maximum: s.hp,
        aboard: false,
        pilot: false,
        motion: 0,
        moved: false,
      };
    case "Hexploration":
      return {
        ...s,
        left: hexBudget(s.speed),
        day: 1,
        survey: false,
        mapped: false,
        camp: false,
      };
    default:
      return s;
  }
}
function requireRule(condition: unknown, reason: string): asserts condition {
  if (!condition) throw Error(reason);
}
function unsupported(): never {
  throw Error("Choose an action for this challenge.");
}
function moveVehicle(d: Vehicle, o: Step) {
  const { speed } = vehicleStats(d);
  if (o.action === "Vehicle damage") {
    d.hp = Math.max(0, d.hp - Math.max(0, o.amount - d.hardness));
    if (!d.hp) {
      d.motion = 0;
      d.pilot = false;
      d.moved = false;
    }
    return;
  }
  requireRule(d.hp, "The vehicle is destroyed.");
  switch (o.action) {
    case "Repair vehicle":
      d.hp = Math.min(d.maximum, d.hp + o.amount);
      break;
    case "Board":
      requireRule(
        !d.motion || o.grade,
        "Check Acrobatics or Athletics against AC.",
      );
      if (
        !d.motion ||
        o.grade === "Success" ||
        o.grade === "Critical success"
      ) {
        d.aboard = !d.aboard;
        d.pilot = false;
      }
      break;
    case "Take Control":
      requireRule(d.aboard, "Board first.");
      d.pilot ||= degrees.indexOf(o.grade) >= 2;
      break;
    case "Coast":
      requireRule(d.motion, "The vehicle is stopped.");
      d.pilot = false;
      d.motion = Math.max(0, d.motion - 10);
      d.moved = true;
      break;
    case "Stop":
    case "Drive":
    case "Run Over": {
      requireRule(d.pilot, "Take control as pilot first.");
      if (o.action === "Stop") {
        requireRule(d.motion, "The vehicle is stopped.");
        d.motion = 0;
        d.moved = true;
        break;
      }
      const reckless = o.action === "Run Over" || o.cost > 1;
      const success = degrees.indexOf(o.grade) >= 2;
      const max = speed * (o.action === "Run Over" ? 2 : o.cost);
      if (success)
        requireRule(
          (o.distance ?? max) <= max,
          "Movement exceeds the vehicle’s Speed.",
        );
      d.motion = success ? (o.distance ?? max) : speed;
      if (!success && (reckless || o.grade === "Critical failure"))
        d.pilot = false;
      d.moved = true;
      break;
    }
    default:
      unsupported();
  }
}
function explore(d: Extract<Project, { type: "Hexploration" }>, o: Step) {
  if (o.action === "New day") {
    d.left = hexBudget(o.speed);
    d.speed = o.speed;
    d.day++;
    d.camp = false;
    return;
  }
  requireRule(d.left, "No activities remaining. Start a new day.");
  if (d.pending)
    requireRule(
      o.action === d.pending.action,
      "Complete " + d.pending.action + " first.",
    );
  if (o.action === "Travel" || o.action === "Reconnoiter") {
    const needed =
      d.pending?.remaining ??
      Math.max(1, o.terrain - (o.action === "Travel" && o.road ? 1 : 0));
    const paid = Math.min(d.left, needed);
    d.left -= paid;
    if (paid < needed)
      d.pending = { action: o.action, remaining: needed - paid };
    else {
      delete d.pending;
      if (o.action === "Travel") {
        d.survey = false;
        d.mapped = false;
        d.camp = false;
      } else d.survey = true;
    }
    return;
  }
  requireRule(d.left >= 1, "This task needs one full activity.");
  d.left--;
  if (o.action === "Map the Area") {
    requireRule(d.survey, "Reconnoiter this hex first.");
    if (degrees.indexOf(o.grade) > 1) d.mapped = true;
  } else if (o.action === "Fortify Camp") {
    if (degrees.indexOf(o.grade) > 1) d.camp = true;
  } else if (o.action !== "Individual activity") unsupported();
}
export function duelReaction(
  skill: keyof typeof duelSkills,
  opponent?: keyof typeof duelSkills,
) {
  switch (skill) {
    case "Intimidation":
      return (
        "Before your melee Strike. On a hit, the opponent becomes frightened " +
        (opponent === "Perception" ? 2 : 1) +
        "."
      );
    case "Deception":
      return (
        "After a normal melee hit, have the opponent reroll and keep the new result" +
        (opponent === "Intimidation" ? " with a −2 circumstance penalty." : ".")
      );
    case "Perception":
      return (
        "Before your melee Strike. Your opponent is off-guard " +
        (opponent === "Deception"
          ? "until their next turn."
          : "against this attack.")
      );
    default:
      return (
        "Spend a prepared spell or slot to counteract an opposing " +
        duelSkills[skill] +
        " spell."
      );
  }
}
// GM records track the table's result without accessing a private sheet.
// Player operations also check the actor's proficiencies and spend resources.
export function updateProject(d: Project, o: Step, s?: State) {
  const i = "grade" in o && o.grade ? degrees.indexOf(o.grade) : 0;
  const delta = [-1, 0, 1, 2][i];
  if (o.action === "Adjust points" && "points" in d) {
    d.points += o.amount;
    if ("obstacle" in d || (d.type === "Victory" && d.defend))
      d.points = Math.min(d.goal, d.points);
    return;
  }
  if (o.action === "Next obstacle" && "obstacle" in d) {
    requireRule(d.points >= d.goal, "Finish the current obstacle first.");
    if (d.type === "Infiltration")
      requireRule(d.awareness < d.alarm, "Alarm raised.");
    d.obstacle++;
    d.points = 0;
    d.goal = o.goal;
    return;
  }
  switch (d.type) {
    case "Victory":
      if (o.action !== "Victory") unsupported();
      d.points = d.defend
        ? Math.max(0, Math.min(d.goal, d.points + [-2, -1, 0, 1][i]))
        : d.points + delta;
      break;
    case "Influence":
      if (o.action === "Discover")
        return "Ask the GM for a secret check. Learn a skill, resistance or weakness.";
      if (o.action !== "Influence") unsupported();
      d.points += delta;
      break;
    case "Research": {
      if (o.action !== "Research") unsupported();
      let book = d.sources.find(
        (x) => x.source.toLowerCase() === o.source.toLowerCase(),
      );
      if (!book) {
        book = { source: o.source, used: 0, limit: o.limit };
        d.sources.push(book);
      }
      requireRule(book.limit === o.limit, "Keep the recorded research limit.");
      requireRule(book.used < book.limit, "This source is exhausted.");
      const earned = Math.min(delta, book.limit - book.used);
      book.used += Math.max(0, earned);
      d.points += earned;
      break;
    }
    case "Chase":
      if (o.action !== "Chase") unsupported();
      requireRule(d.points < d.goal, "Obstacle complete.");
      d.points = Math.min(d.goal, d.points + delta);
      break;
    case "Infiltration": {
      requireRule(d.awareness < d.alarm, "Alarm raised.");
      const before = d.awareness;
      if (o.action === "End round") {
        d.round++;
        d.awareness++;
      } else if (o.action === "Noise") d.awareness += o.amount;
      else if (o.action === "Gain Edge") d.edge += o.amount;
      else if (o.action === "Infiltrate" || o.action === "Complication") {
        if (o.action === "Infiltrate")
          requireRule(d.points < d.goal, "Obstacle complete.");
        if (o.edge) {
          requireRule(
            i < 2 && d.edge,
            "Spend available Edge only on a failure.",
          );
          d.edge--;
        }
        if (i < 2 && !o.edge) d.awareness += 2 - i;
        else if (o.action === "Infiltrate")
          d.points = Math.min(d.goal, d.points + (o.edge ? 1 : delta));
      } else unsupported();
      const tiers = [5, 10, 15].filter(
        (t) => before < t && d.awareness >= t && t < d.alarm,
      );
      return d.awareness >= d.alarm
        ? "Alarm raised · infiltration fails"
        : tiers.length
          ? "Complication at " +
            tiers.join(", ") +
            " Awareness · obstacle DC +" +
            alarmBonus(d.awareness)
          : undefined;
    }
    case "Reputation": {
      if (o.action !== "Favor" && o.action !== "Disservice") unsupported();
      const favor = o.action === "Favor";
      const need = favor
        ? d.score >= 15
          ? 5
          : d.score >= 5 || d.score <= -30
            ? 2
            : 1
        : d.score <= -15
          ? 5
          : d.score <= -5 || d.score >= 30
            ? 2
            : 1;
      requireRule(
        o.size >= need,
        "This standing requires a " +
          (need === 2 ? "moderate or major" : "major") +
          " contribution.",
      );
      d.score = Math.max(
        -50,
        Math.min(50, d.score + (favor ? o.size : -o.size)),
      );
      break;
    }
    case "Leadership":
      if (o.action !== "Followers") unsupported();
      d.followers += o.amount;
      requireRule(
        d.followers >= 0 && d.followers <= 2400,
        "Use a total of 0–2400 followers.",
      );
      if (d.followers >= 14)
        return "Level 6 or higher normally requires a base.";
      break;
    case "Hexploration":
      explore(d, o);
      break;
    case "Vehicle":
      moveVehicle(d, o);
      break;
    case "Duel": {
      if (s) requireRule(s.turn, "Start an encounter for a duel.");
      if (
        o.action === "Duel initiative" ||
        o.action === "Change Tradition Focus"
      ) {
        const magic = school.safeParse(o.skill).success;
        requireRule(
          (o.action === "Duel initiative" && o.skill === "Perception") ||
            d.magic === magic,
          "Select an initiative skill for this duel.",
        );
        const trained =
          o.skill === "Perception"
            ? !!s?.progress || !!o.trained
            : s?.progress
              ? (s.progress.skills[o.skill] ?? 0) > 0
              : !!o.trained;
        if (o.action === "Change Tradition Focus")
          requireRule(
            trained && d.magic && o.skill !== d.skill,
            "Choose another trained tradition.",
          );
        d.skill = o.skill;
        d.trained = trained && (!d.magic || magic);
      } else if (o.action === "Duel reaction") {
        requireRule(d.skill && d.trained, "Roll trained initiative first.");
        return duelReaction(d.skill, o.opponent);
      } else unsupported();
    }
  }
}
export function counterSlots(s: State) {
  return staffSlots(s)
    .filter((x) => x.pool.current > 0)
    .flatMap(({ pool, rank, spontaneous }) => {
      const rows: {
        slot: string;
        rank: number;
        copy?: number;
        label: string;
      }[] = [];
      if (spontaneous) rows.push({ slot: pool.label, rank, label: pool.label });
      else
        s.spells.forEach((x, i) => {
          if (x.prepared && !x.spent && x.cost === pool.label)
            rows.push({
              slot: pool.label,
              rank,
              copy: i,
              label: x.label + " · " + pool.label,
            });
        });
      return rows;
    });
}
export function applyProject(
  s: State,
  o: Extract<import("./model.ts").Op, { kind: "project" | "startProject" }>,
  diff: Diff,
  warnings: string[],
  spend: (label: string, cost: number) => void,
) {
  const rows = (s.projects ??= []);
  const index = rows.findIndex(
    (x) => x.name.toLowerCase() === o.name.toLowerCase(),
  );
  if (o.kind === "startProject") {
    requireRule(index < 0, "Choose a new project name.");
    const data = createProject(o.setup);
    rows.push({ name: o.name, data });
    diff(o.name, data.type, describe(data));
    return "Start " + o.name;
  }
  requireRule(index >= 0, "Unknown challenge.");
  const { data: d, name } = rows[index];
  const before = describe(d);
  const step = o.step;
  if (step.action === "Finish") {
    rows.splice(index, 1);
    if (!rows.length) delete s.projects;
    diff(name, before, "Finished");
    return "Finish " + name;
  }
  let note = updateProject(d, step, s);
  if (step.action === "Duel reaction" && d.type === "Duel" && d.magic) {
    const payment = step.spell;
    const found = counterSlots(s).find(
      (x) => x.slot === payment?.slot && x.copy === payment.copy,
    );
    requireRule(
      payment && found,
      "Choose an available prepared spell or spell slot.",
    );
    const pool = s.pools.find((p) => p.label === found.slot)!;
    diff(found.slot, pool.current, pool.current - 1);
    pool.current--;
    if (found.copy !== undefined) {
      s.spells[found.copy].spent = true;
      diff(s.spells[found.copy].label, "Prepared", "Expended to counter");
    }
    note = counteractResult(found.rank, payment.grade, payment.target);
    diff("Dueling Counter", payment.grade, note);
  }
  const vehicleCosts = ["Board", "Take Control", "Stop", "Drive", "Run Over"];
  if (
    vehicleCosts.includes(step.action) ||
    step.action === "Change Tradition Focus" ||
    step.action === "Duel reaction"
  ) {
    const reaction =
      step.action === "Duel reaction" && d.type === "Duel" && d.skill;
    spend(
      reaction
        ? d.type === "Duel" && d.magic
          ? "Dueling Counter"
          : duelSkills[reaction]
        : step.action,
      reaction
        ? -1
        : step.action === "Drive"
          ? step.cost
          : step.action === "Run Over"
            ? 3
            : 1,
    );
  }
  const detail =
    step.action +
    ("grade" in step && step.grade ? " · " + step.grade : "") +
    (step.action === "Research" ? " · " + step.source : "");
  const after = describe(d);
  diff(name, before, after === before ? after + " · " + detail : after);
  if (note) warnings.push(note);
  if (
    "points" in d &&
    before !== after &&
    d.points >= d.goal &&
    !(d.type === "Victory" && d.defend)
  )
    warnings.push("Threshold reached · " + name);
  return name + " · " + detail;
}
export function endProjectTurn(s: State, diff: Diff, exit = false) {
  for (const { data: d, name } of s.projects ?? []) {
    if (d.type === "Duel" && (exit || !d.magic)) {
      delete d.skill;
      delete d.trained;
    }
    if (d.type !== "Vehicle") continue;
    if (!exit && d.motion && !d.moved) {
      const before = describe(d);
      moveVehicle(d, { action: "Coast" });
      diff(name, before, describe(d));
    }
    d.moved = false;
  }
}
