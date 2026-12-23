import { instinctOf, superstition, healFromRage } from "./instinct.ts";
import { coreFeat } from "../content/core-feats.ts";
import { grantedFeats } from "./gm-grants.ts";
import { proficiency } from "./builder.ts";
import type { State } from "./model.ts";
import { validSkill } from "./progression.ts";
import { featFact, grantedActions } from "../content/feat-facts.ts";
import { casterBenefits } from "../content/caster-benefits.ts";
import { martialBenefits } from "../content/martial-benefits.ts";
import { heritageBenefits } from "../content/heritage-benefits.ts";
import { featPrompts } from "../content/feat-prompts.ts";
import type { Activity } from "../content/guidance.ts";
import type { Diff } from "./market.ts";
import type { Op } from "./model.ts";
import type { Degree } from "./dice.ts";
import { hasClass } from "./dual.ts";
import { encumbered } from "./market.ts";
import { stockByName } from "../content/gear.ts";
import { currentMaxHP, currentSkillRank } from "./health.ts";

export function mythicSelections(s: State) {
  if (s.progress?.trials)
    return s.progress.trials.choices.filter((_, i) => i !== 0 && i !== 6);
  return (
    s.progress?.journal.flatMap(
      (j) => j.selection?.features?.["Mythic feat"] ?? [],
    ) ?? []
  );
}
export const mythicCost = new Set([
  "We’ve Met Before",
  "Godspeed",
  "Prescience",
  "Correct the Story",
  "Divert Destiny",
  "Unrivaled Retort",
  "Repel Assault",
  "Unbelievable Interception",
  "Arc of Destruction",
  "Stages of Fate",
  "Become Destiny",
  "Mythic Strike",
  "Eyes That See Eternity",
  "Army of One",
  "Finish Their Story!",
]);
export function hasFeat(s: State, name: string) {
  const selected = grantedActions.get(name)?.parent ?? name;
  return (
    (selected === "Toxic Skin" &&
      s.progress?.heritage === "Poisonhide Tripkee") ||
    !!s.progress?.feats.some((f) => f.label === selected) ||
    grantedFeats(s).includes(selected) ||
    mythicSelections(s).includes(name)
  );
}
export function luckApplies(feat: string, check: string) {
  return feat === "Cat’s Luck"
    ? check === "Reflex"
    : validSkill(check) || ["Fortitude", "Reflex", "Will"].includes(check);
}
export function assurance(s: State, skill: string) {
  const p = s.progress;
  if (
    !p ||
    !validSkill(skill) ||
    !currentSkillRank(s, skill) ||
    !hasFeat(s, "Assurance (" + skill + ")")
  )
    return;
  return proficiency(s.build.level, currentSkillRank(s, skill), p);
}

export const featCosts = new Map<string, number[]>([
  ["Body of Air", [-1, 2]],
  ["One-Inch Punch", [2, 3]],
  ["Furious Sprint", [2, 3]],
  ["Doctor’s Visitation", [1, 2]],
  ["To Battle!", [1, 2]],
]);
const checks: Record<string, string> = {
  "Clear the Way": "Athletics",
  "Disarming Block": "Athletics",
  "Shoving Sweep": "Athletics",
  "Dread Marshal Stance": "Intimidation",
  "Crossbow Terror": "Intimidation",
  "Inspiring Marshal Stance": "Diplomacy",
  Resuscitate: "Medicine",
  "Treat Condition": "Medicine",
  "Tumbling Opportunist": "Acrobatics",
  "Tumbling Strike": "Acrobatics",
  "Empathetic Plea": "Diplomacy",
  "Threatening Approach": "Intimidation",
  "Stages of Fate": "Religion",
  "Legendary Negotiation": "Diplomacy",
  "Legendary Negotiator": "Diplomacy",
  "Train Animal": "Nature",
  "Bonded Animal": "Nature",
  Inventor: "Crafting",
  "Bon Mot": "Diplomacy",
  "No Cause for Alarm": "Diplomacy",
  "Scare to Death": "Intimidation",
  "Predictable!": "Perception",
  "Whirling Throw": "Athletics",
  "Delay Trap": "Thievery",
  Sabotage: "Thievery",
  "Magus’s Analysis": "Arcana",
  "Blast Lock": "Custom",
  "Pistol Twirl": "Deception",
  "Catfolk Dance": "Acrobatics",
  Grovel: "Deception",
  Tamper: "Crafting",
  "Helpful Tinkering": "Crafting",
  "Rapid Assessment": "Perception",
  "Connect the Dots": "Perception",
  "Glean Lore": "Religion",
  "Just One More Thing": "Deception",
  "Divine Disharmony": "Deception",
};
export const featDC: Record<string, string> = {
  "Empathetic Plea": "Attacker Will DC",
  "Threatening Approach": "Target Will DC",
  "Legendary Negotiation": "Target Will DC",
  "Legendary Negotiator": "Target Will DC",
  "Bon Mot": "Target Will DC",
  "Scare to Death": "Target Will DC",
  "No Cause for Alarm": "Target Will DC",
  "Whirling Throw": "Target Fortitude DC",
  "Predictable!": "Higher of Deception or hard level DC",
  "Delay Trap": "Disable DC",
  Sabotage: "Target Reflex DC",
  "Catfolk Dance": "Target Reflex DC",
  Grovel: "Target Will DC",
  "Pistol Twirl": "Target Perception DC",
  Tamper: "Target Reflex DC",
  "Divine Disharmony": "Target Will DC",
};
export function featReminder(name: string): string | undefined {
  if (
    !name.startsWith("Assurance (") &&
    / \((?:Archer|Martial Artist|Bastion|Mauler)\)$/.test(name)
  )
    return featReminder(name.split(" (")[0]);
  return (
    grantedActions.get(name)?.hint ??
    featPrompts[
      name === "Legendary Negotiator" ? "Legendary Negotiation" : name
    ] ??
    heritageBenefits[name] ??
    casterBenefits[name] ??
    martialBenefits[name] ??
    coreFeat(name)?.hint ??
    (name.startsWith("Assurance (")
      ? "Use a fixed skill result of 10 + proficiency. Ignore penalties, bonuses and attributes."
      : undefined)
  );
}
export function featDuration(s: State, name: string) {
  if (name === "Orc Ferocity" && hasFeat(s, "Incredible Ferocity")) return 3600;
  return featFact(name)?.frequency;
}
export function featActivity(s: State, name: string): Activity | undefined {
  const rule = featFact(name, s.build.role);
  if (!rule) return;
  const timed = rule.traits.includes("Exploration")
    ? "Exploration"
    : rule.traits.includes("Downtime")
      ? "Downtime"
      : undefined;
  const benefit = rule.cost === null && !timed;
  const frequency = featDuration(s, name);
  const timing =
    timed ?? (rule.traits.includes("Triggered") ? "Triggered free" : undefined);
  const hint =
    featReminder(name) ??
    "Check the individual feat for requirements, triggers and granted abilities.";
  return {
    name,
    cost: rule.cost ?? 0,
    benefit,
    source:
      typeof rule.id === "string"
        ? rule.id
        : "https://2e.aonprd.com/Feats.aspx?ID=" + rule.id,
    traits: rule.traits,
    hint,
    frequency,
    timing,
    check:
      name === "Shake It Off" && s.effects.some((e) => e.label === "Sickened")
        ? "Fortitude"
        : checks[name],
    attack: rule.traits.includes("Attack"),
    secret: rule.traits.includes("Secret"),
    minutes: (
      {
        "Cat Nap": 10,
        "Consult Celestial Advisor": 30,
        "Bonded Animal": 10080,
        "Read Disaster": s.progress?.skills.Religion === 4 ? 1 : 10,
        "Emblazon Armament": 10,
        "Verdant Weapon": 10,
        "Alter Admixture": 10,
        "Rapid Reattunement": 10,
      } as Record<string, number>
    )[name],
  };
}

export function limitText(seconds: number) {
  if (seconds === 86400) return "Once per day";
  if (seconds === 6) return "Once per round";
  if (seconds === 3600) return "Once per hour";
  return "Once per " + seconds / 60 + " min";
}

export function featRestriction(s: State, name: string) {
  const rule = featFact(name);
  const has = (label: string) => s.effects.some((e) => e.label === label);
  if (
    coreFeat(name)?.requires?.toLowerCase() === "superstition instinct" &&
    !superstition(s)
  )
    return "Requires the Superstition instinct and an intact anathema";
  if (enterRage(s, name)) {
    if (has("Fatigued")) return "Fatigued · cannot Rage";
    if (has("Rage")) return "Already raging";
    if (name === "Quick-Tempered") {
      if (has("Encumbered") || encumbered(s))
        return "Encumbered · cannot use Quick-Tempered";
      if (
        !hasFeat(s, "Invulnerable Rager") &&
        s.items.some(
          (i) =>
            i.equipped &&
            stockByName.get(i.stockId ?? i.label)?.armor?.weight === 3,
        )
      )
        return "Remove heavy armor first";
      if (s.turn && (s.turn.number > 1 || s.turn.begun))
        return "Only when rolling initiative";
    }
  }
  if (name === "Tough Cookie" && s.hp > currentMaxHP(s) / 2)
    return "Requires half HP or less";
  if (
    has("Rage") &&
    !has("Moment of Clarity") &&
    !rule?.traits.includes("Rage") &&
    (rule?.traits.includes("Concentrate") ||
      [
        "Demoralize",
        "Recall Knowledge",
        "Command an Animal",
        "Sustain",
        "Ready",
        "Scare to Death",
        "Hunt Prey",
      ].includes(name)) &&
    !(
      hasFeat(s, "Raging Intimidation") &&
      ["Demoralize", "Scare to Death"].includes(name)
    )
  )
    return "Cannot concentrate during Rage";
  if (!rule) return "";
  if (
    mythicCost.has(name) &&
    hasFeat(s, name) &&
    !s.pools.find((p) => p.label === "Mythic Points")?.current
  )
    return "Requires 1 Mythic Point";
  const used = s.effects.find((x) => x.label === "Used · " + name);
  if (used)
    return used.until
      ? "Ready in " + Math.ceil((used.until - s.time) / 60) + " min"
      : "Ready after daily preparations";
  if (rule.traits.includes("Stance")) {
    if (!s.turn) return "Enter a stance in an encounter";
    if (s.effects.some((x) => x.label === "Stance change"))
      return "One stance per round";
    if (s.effects.some((x) => x.label === name))
      return "Already in this stance";
  }
  if (
    rule.traits.includes("Rage") &&
    !s.effects.some((x) => x.label === "Rage")
  )
    return "Requires Rage";
  if (rule.traits.includes("Press") && s.turn && !s.turn.attacks)
    return "Make an attack before a Press action";
  return "";
}

export function endStances(s: State, diff: Diff) {
  s.effects = s.effects.filter((e) => {
    if (!featFact(e.label)?.traits.includes("Stance")) return true;
    diff(e.label, "In stance", "Ended");
    return false;
  });
}
export function patientTracker(s: State, name: string, patient: string) {
  if (!patient.trim() || !["Treat Wounds", "Battle Medicine"].includes(name))
    return;
  const label = name + " immunity · " + patient.trim();
  const seconds =
    name === "Battle Medicine"
      ? 86400
      : hasFeat(s, "Continual Recovery")
        ? 600
        : 3600;
  const prior = s.effects.find(
    (e) => e.label.toLowerCase() === label.toLowerCase(),
  );
  return {
    label,
    seconds,
    remaining: prior ? (prior.until ?? Infinity) - s.time : 0,
  };
}
export function recordFeat(
  s: State,
  op: Extract<Op, { kind: "activity" }>,
  diff: Diff,
) {
  const { label } = op,
    rule = featFact(label);
  if (rule && hasFeat(s, label)) {
    const ready =
      op.cost === -1 &&
      s.turn?.ready?.action.toLowerCase() === label.toLowerCase();
    if (
      rule.cost === null &&
      !rule.traits.some((t) => t === "Exploration" || t === "Downtime")
    )
      throw Error("This feat is a benefit, not a separate action.");
    if (
      !ready &&
      op.cost !== (rule.cost ?? 0) &&
      !featCosts.get(label)?.includes(op.cost)
    )
      throw Error("Use the listed feat cost.");
  }
  if (op.detail !== "Disrupted") {
    if (op.patient) {
      const tracker = patientTracker(s, label, op.patient);
      if (!tracker)
        throw Error(
          "Choose a patient only for Treat Wounds or Battle Medicine.",
        );
      if (tracker.remaining)
        throw Error("This patient is still immune to " + label + ".");
      s.effects.push({
        label: tracker.label,
        value: 1,
        until: s.time + tracker.seconds,
      });
      diff(
        tracker.label,
        "Eligible",
        tracker.seconds / 60 + " min from the start of treatment",
      );
    }
    applyGrant(s, op, diff);
    if (label === "Shake It Off" && hasFeat(s, label)) {
      const fear = s.effects.find((e) => e.label === "Frightened");
      if (fear) {
        diff("Frightened", fear.value, fear.value - 1);
        if (!--fear.value) s.effects.splice(s.effects.indexOf(fear), 1);
      }
    }
  }
  if (!rule || !hasFeat(s, label)) return;
  if (mythicCost.has(label)) {
    const points = s.pools.find((p) => p.label === "Mythic Points")!;
    diff(points.label, points.current, points.current - 1);
    points.current--;
  }
  if (label === "Surging Focus" && op.detail !== "Disrupted") {
    const pool = s.pools.find((x) => x.label === "Focus Points");
    if (pool && pool.current < pool.max) {
      diff(pool.label, pool.current, pool.current + 1);
      pool.current++;
    }
  }
  const seconds = featDuration(s, label);
  if (seconds) {
    const daily = seconds === 86400;
    s.effects.push({
      label: "Used · " + label,
      value: 1,
      until: daily ? null : s.time + seconds,
    });
    diff(
      label + " use",
      "Available",
      daily ? "Daily use spent" : "Spent · " + limitText(seconds),
    );
  }
  if (rule.traits.includes("Stance") && op.detail !== "Disrupted") {
    endStances(s, diff);
    const boost = label === "Crane Stance" || label === "Buckler Dance";
    s.effects.push({
      label,
      value: 1,
      until: null,
      ...(boost
        ? {
            adjustment: {
              targets: ["AC" as const],
              type: "circumstance" as const,
              amount: 1,
            },
          }
        : {}),
    });
    s.effects.push({ label: "Stance change", value: 1, until: s.time + 6 });
    diff(label, "Inactive", "In stance");
  }
}
export function featOutcome(s: State, name: string, grade: Degree) {
  const critical = grade === "Critical success",
    success = critical || grade === "Success",
    bad = grade === "Critical failure";
  switch (name) {
    case "Bon Mot":
      return success
        ? "Target · " +
            (critical ? "−3" : "−2") +
            " status to Perception and Will for 1 minute or until retort"
        : bad
          ? "You take −2 status to Perception and Will for 1 minute or until you succeed with Bon Mot"
          : "No penalty";
    case "No Cause for Alarm":
      return (
        (success
          ? "Reduce frightened by " + (critical ? 2 : 1)
          : "No reduction") + " · 1 hour immunity"
      );
    case "Scare to Death":
      return (
        (critical
          ? "Target rolls Fortitude vs Intimidation DC. Critical failure kills, otherwise frightened 2 and fleeing for 1 round"
          : success
            ? "Frightened 2"
            : bad
              ? "No effect"
              : "Frightened 1") + " · 1 minute immunity"
      );
    case "Predictable!":
      return (
        (success ? (critical ? "+2" : "+1") : bad ? "−1" : "No adjustment") +
        " to AC and next save against that foe until next turn"
      );
    case "Sabotage":
      return success
        ? s.progress
          ? proficiency(
              s.build.level,
              s.progress.skills.Thievery ?? 0,
              s.progress,
            ) *
              (critical ? 4 : 2) +
            " damage to the item"
          : "Use Thievery proficiency for damage"
        : bad
          ? "Target immune for a day"
          : "No damage";
    case "Catfolk Dance":
      return success
        ? "Target takes −2 circumstance to Reflex" +
            (critical ? " and becomes off-guard" : "") +
            " until your next turn"
        : "No penalty";
  }
}

const enterRage = (s: State, name: string) =>
  hasClass(s, "Barbarian") &&
  s.build.edition === "Remaster" &&
  (name === "Rage" ||
    name === "Quick-Tempered" ||
    (name === "Wounded Rage" && hasFeat(s, name)));
export function rageOption(s: State, name: string) {
  if (!enterRage(s, name)) return;
  const path = instinctOf(s);
  const index = s.build.level >= 15 ? 2 : s.build.level >= 7 ? 1 : 0;
  const amount = [3, 7, 13][index];
  if (path === "Fury" || superstition(s)) return { amount };
  if (path === "Dragon")
    return { amount: [4, 8, 16][index], choice: "Use dragon breath damage" };
  if (path === "Spirit") return { amount, choice: "Deal spirit damage" };
  if (path === "Giant")
    return {
      amount: [6, 10, 18][index],
      choice: "Wielding an oversized weapon · apply clumsy 1 while wielding it",
    };
  return { amount: 2 };
}
export function temporaryGrant(s: State, name: string) {
  const { level } = s.build,
    con = s.progress?.attributes.Con ?? 0;
  const grant = (amount: number, seconds: number, source = name) => ({
    amount: Math.max(0, amount),
    seconds,
    source,
  });
  if (enterRage(s, name))
    return grant(
      s.effects.some((e) => e.label === "Rage recovery") ? 0 : level + con,
      60,
      "Rage",
    );
  if (!hasFeat(s, name)) return;
  switch (name) {
    case "Cat Nap":
      return grant(level, 4200);
    case "Tough Cookie":
      return grant(Math.floor(currentMaxHP(s) / 2), 60);
    case "Benefactor’s Majesty":
      return grant(level, 60);
    case "Vivacious Bravado":
      return grant(level + (s.progress?.attributes.Cha ?? 0), 6);
    case "Renewed Vigor":
      return grant(
        (s.turn?.attacks ? level : Math.floor(level / 2)) + con,
        0,
        "Rage",
      );
  }
}
export function finishRage(s: State, diff: Diff, at = s.time) {
  const rage = s.effects.find((e) => e.label === "Rage");
  if (!rage || !hasClass(s, "Barbarian")) return;
  s.effects = s.effects.filter(
    (e) =>
      e.label !== "Rage" &&
      e.label !== "Rage recovery" &&
      !featFact(e.label)?.traits.includes("Rage"),
  );
  diff("Rage", "Active", "Ended");
  if (at + 60 > s.time)
    s.effects.push({ label: "Rage recovery", value: 1, until: at + 60 });
}
function applyGrant(
  s: State,
  op: Extract<Op, { kind: "activity" }>,
  diff: Diff,
) {
  const { label } = op;
  const rage = rageOption(s, label),
    grant = temporaryGrant(s, label);
  if (op.instinct && !rage?.choice)
    throw Error("Choose an applicable instinct.");
  if (!grant) return;
  const { amount, seconds, source } = grant;
  if (seconds) {
    const value = rage && (!rage.choice || op.instinct) ? rage.amount : 1;
    s.effects = s.effects.filter((e) => e.label !== source);
    const bonus = rage && rage.choice && !op.instinct ? 2 : value;
    s.effects.push({ label: source, value: bonus, until: s.time + seconds });
    diff(
      source,
      "Inactive",
      rage ? "+" + bonus + " melee damage · 1 min" : "Active",
    );
  }
  if (amount && (!s.temp || op.replaceTemp)) {
    diff("Temporary HP", s.temp, amount);
    s.temp = amount;
    s.tempSource = source;
    if (rage) healFromRage(s, amount, diff);
  }
}
