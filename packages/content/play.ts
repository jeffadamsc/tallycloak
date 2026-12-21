// Short prompts for the table. No rule text or source HTML is embedded.
export const conditions = new Map<string, string>([
  [
    "Blinded",
    "Check other precise senses before rolling Perception. Account for difficult terrain.",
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
    "Off-guard. Resolve target selection, reactions and recovery with the GM.",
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
    "Apply the Constitution penalty. Adjust HP and maximum HP separately.",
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
  ["Frightened", "Penalizes checks and DCs. Check reduction at turn end."],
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
  ["Stunned", "Resolve lost actions before applying slowed."],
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
