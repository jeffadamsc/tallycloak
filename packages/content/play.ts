// Short prompts for the table. No rule text or source HTML is embedded.
import { elixirProtection } from "../domain/elixirs.ts";
export const conditions = new Map<string, string>([
  [
    "Blinded",
    "You can’t see. Sight-only Perception checks critically fail. If vision is your only precise sense, apply −4 status to Perception. Normal terrain is difficult. You’re immune to visual effects, and Blinded overrides Dazzled.",
  ],
  [
    "Broken",
    "Check the object’s remaining HP and whether it can still be used.",
  ],
  [
    "Clumsy",
    "Use the value as a status penalty for Dexterity, including AC and Reflex.",
  ],
  ["Concealed", "Check the DC 5 flat check before targeting."],
  [
    "Confused",
    "Off-guard, no reactions. Strike or cast offensive cantrips at targets the GM chooses randomly. After attack or spell damage, you can roll a DC 11 flat check to recover.",
  ],
  ["Controlled", "Record who directs the creature’s actions."],
  ["Dazzled", "Check concealment when relying on sight."],
  [
    "Deafened",
    "Perception initiative takes a penalty. Check auditory actions separately.",
  ],
  ["Doomed", "Lower the dying threshold by this amount."],
  [
    "Drained",
    "Each point lowers Constitution checks and reduces current and maximum HP by your level. Reducing Drained restores capacity only.",
  ],
  ["Dying", "Resolve recovery checks and the death threshold before acting."],
  [
    "Encumbered",
    "Apply clumsy 1 and check reduced Speed. Review carried gear.",
  ],
  ["Enfeebled", "Apply the penalty to Strength rolls and relevant damage."],
  [
    "Fascinated",
    "Perception and skills take a penalty. Review concentrate actions.",
  ],
  [
    "Fatigued",
    "Apply the AC and save penalty. Review exploration restrictions.",
  ],
  ["Fleeing", "Choose a route away from the threat."],
  ["Friendly", "Track the creature’s attitude toward a particular person."],
  [
    "Frightened",
    "Subtract this number from checks and DCs. It usually drops by 1 at the end of each turn.",
  ],
  ["Grabbed", "Off-guard and immobilized. Check manipulation and Escape."],
  ["Helpful", "Record whom the creature is willing to assist."],
  [
    "Hidden",
    "Track which observers know the square. Check targeting restrictions.",
  ],
  ["Hostile", "Identify the subject of the creature’s hostility."],
  ["Immobilized", "Check movement restrictions and options to Escape."],
  ["Indifferent", "Track attitude changes after social interactions."],
  ["Invisible", "Determine detection separately for each observer."],
  ["Observed", "Identify the observer’s precise sense."],
  [
    "Off-guard",
    "Apply to all attacks only when appropriate. Check flanking separately.",
  ],
  ["Paralyzed", "Off-guard. Check which mental actions are possible."],
  [
    "Persistent Damage",
    "Record damage type and dice. Resolve damage and the recovery flat check at turn end.",
  ],
  [
    "Petrified",
    "Resolve the statue’s defenses, damage and restoration with the GM.",
  ],
  ["Prone", "Off-guard with an attack penalty. Stand to end the condition."],
  ["Quickened", "Check which action the source allows on the next turn."],
  [
    "Restrained",
    "Off-guard and immobilized. Review attack and manipulate restrictions.",
  ],
  [
    "Sickened",
    "Penalizes checks and DCs. Check retching and consumption restrictions.",
  ],
  ["Slowed", "Reduce actions regained by the listed value."],
  [
    "Stunned",
    "Lose the listed number of actions in total, or lose all actions for a specified duration.",
  ],
  [
    "Stupefied",
    "Penalizes mental checks and DCs. Check the casting flat check.",
  ],
  [
    "Unconscious",
    "Review prone, dropped items, awareness and waking conditions.",
  ],
  ["Undetected", "Track observers and guessed squares separately."],
  ["Unfriendly", "Note the affected relationship before making requests."],
  ["Unnoticed", "The observer is unaware of the creature’s presence."],
  ["Wounded", "Account for this value when gaining dying."],
]);

const conditionNames = new Map(
  Array.from(conditions.keys(), (name) => [name.toLowerCase(), name]),
);
const valueLabels = new Map([
  ["Clumsy", "Dexterity penalty"],
  ["Doomed", "Reduction to dying threshold"],
  ["Drained", "Drained value"],
  ["Dying", "Dying value"],
  ["Enfeebled", "Strength penalty"],
  ["Frightened", "Frightened value"],
  ["Persistent Damage", "Damage per turn (fixed amount)"],
  ["Sickened", "Sickened value"],
  ["Slowed", "Actions lost each turn"],
  ["Stunned", "Total actions lost"],
  ["Stupefied", "Mental attribute penalty"],
  ["Wounded", "Wounded value"],
]);
const flags = new Set([
  "averted gaze",
  "gravity weapon",
  "haste",
  "heroism",
  "raised shield",
  "scouting",
  "shield cooldown",
  "soothed",
  "spellstrike expended",
]);
export function conditionName(label: string) {
  return conditionNames.get(label.trim().toLowerCase());
}

// Unvalued conditions use 1 for active and 0 for removal in existing saves.
export function valueLabel(label: string, timed = false) {
  const key = label.trim().toLowerCase();
  if (
    !key ||
    elixirProtection(label) ||
    flags.has(key) ||
    (key === "stunned" && timed)
  )
    return;
  if (key === "regeneration" || key === "fast healing")
    return "HP restored at turn start";
  if (key === "shield spell") return "Shield Hardness";
  const name = conditionName(label);
  return name ? valueLabels.get(name) : "Value";
}

export function conditionValue(label: string, value: number, timed: boolean) {
  if (!valueLabel(label, timed)) return "Active";
  if (label.toLowerCase() === "shield spell") return "Hardness " + value;
  return String(value);
}

export function conditionTitle(label: string, value: number, timed = false) {
  if (label === "Ill Omen")
    return (
      label +
      (value === 1
        ? " · next attack roll or skill check"
        : " · every attack roll and skill check")
    );
  if (!valueLabel(label, timed)) return label;
  return label + " " + conditionValue(label, value, timed);
}

export function durationText(seconds: number) {
  if (!seconds) return "Until removed";
  if (seconds % 86400 === 0)
    return seconds === 86400 ? "1 day" : seconds / 86400 + " days";
  if (seconds % 60 === 0) return seconds / 60 + " min";
  if (seconds % 6 === 0 && seconds < 60)
    return seconds === 6 ? "1 round" : seconds / 6 + " rounds";
  return seconds + " seconds";
}

export const activities = new Map<string, string>([
  ["Aid", "Reaction · Check preparation and the ally’s triggering check."],
  ["Crawl", "1 action · Move while prone."],
  [
    "Delay",
    "Free action · At turn start, pause your turn. Return at the end of another creature’s turn. Resolve ongoing effects now.",
  ],
  ["Drop Prone", "1 action · Apply prone until you Stand."],
  [
    "Escape",
    "1 action · Use Athletics, Acrobatics or an unarmed attack against the restraint DC. Apply your multiple attack penalty.",
  ],
  ["Interact", "1 action · Draw, retrieve or manipulate an object."],
  ["Leap", "1 action · Check the distance against current Speed."],
  [
    "Ready",
    "2 actions · Choose a single action or untriggered free action and its trigger. End your turn. Use your reaction before your next turn to carry it out.",
  ],
  ["Release", "Free action · Let go of a held object."],
  ["Seek", "1 action · Choose a search area for a secret Perception check."],
  [
    "Sense Motive",
    "1 action · Ask the GM to check Perception against Deception DC.",
  ],
  ["Stand", "1 action · End prone and check reactions."],
  ["Step", "1 action · Move 5 feet and check terrain restrictions."],
  ["Stride", "1 action · Move up to your Speed."],
  ["Strike", "1 action · Choose a weapon and attack number on Overview."],
  [
    "Take Cover",
    "1 action · Check the cover grade and effects on AC, Reflex and Stealth.",
  ],
  [
    "Raise a Shield",
    "1 action · Use the equipped shield’s circumstance bonus until the start of your next turn.",
  ],
  [
    "Sustain",
    "1 action · Check duration and any changes to the sustained effect.",
  ],
  [
    "Demoralize",
    "1 action · Intimidation against Will DC. Track temporary immunity per target.",
  ],
  ["Recall Knowledge", "1 action · Choose a topic for a secret skill check."],
  [
    "Treat Wounds",
    "10 minutes · Review Medicine proficiency, tools, immunity and healing.",
  ],
  ["Repair", "10 minutes · Check tools, Crafting DC and item HP."],
  [
    "Learn a Spell",
    "Downtime or exploration · Check spell rank, skill, time and materials before updating the book.",
  ],
  [
    "Search",
    "Exploration · Check travel speed and the GM’s secret detection rolls.",
  ],
  ["Avoid Notice", "Exploration · Review travel speed and Stealth initiative."],
  ["Defend", "Exploration · Check shield readiness when an encounter starts."],
  [
    "Scout",
    "Exploration · Review the party initiative bonus at encounter start.",
  ],
  ["Investigate", "Exploration · Choose the skill relevant to the clues."],
  [
    "Repeat a Spell",
    "Exploration · Confirm the spell and travel pace with the GM.",
  ],
]);
