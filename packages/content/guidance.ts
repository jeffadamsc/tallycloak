import type { Requirements } from "./action-rules.ts";
import type { Degree } from "../domain/dice.ts";
export * from "./spell-guides.ts";

const restoratives = new Map([
  ["Healing potion", ["1d8", "2d8+5", "3d8+10", "6d8+20", "8d8+30"]],
  ["Elixir of life", ["1d6", "3d6+6", "5d6+12", "7d6+18", "8d6+21", "10d6+27"]],
]);
export function healingDice(name: string) {
  const [kind, grade] = name.split(" (");
  return restoratives.get(kind)?.[
    ["minor)", "lesser)", "moderate)", "greater)", "major)", "true)"].indexOf(
      grade,
    )
  ];
}

export type Activity = Requirements & {
  name: string;
  hint: string;
  cost: number;
  check?: string;
  attack?: boolean;
  benefit?: boolean;
  source?: string;
  traits?: string[];
  frequency?: number;
};
const extra = new Map<string, Omit<Activity, "name">>();
function add(
  name: string,
  hint: string,
  check?: string,
  cost = 1,
  attack = false,
) {
  extra.set(name, { hint, check, cost, attack });
}
add(
  "Avert Gaze",
  "Until your next turn, gain +2 circumstance to saves against visual effects that require looking at the source.",
);
add("Burrow", "Move through eligible material using a burrow Speed.");
add("Dismiss", "End a dismissible effect you created.");
add("Fly", "Move using a fly Speed. Check ascent, descent and hovering.");
add("Mount", "Get on or off a willing adjacent mount of suitable size.");
add("Point Out", "Show allies where you observe a creature they cannot see.");
add(
  "Arrest a Fall",
  "When falling with a fly Speed, roll Acrobatics or Reflex, usually DC 15. Success prevents the fall damage.",
  "Acrobatics",
  -1,
);
add(
  "Grab an Edge",
  "When falling past a reachable edge, try to catch it against the Climb DC.",
  "Reflex",
  -1,
);
add(
  "Grapple",
  "Against Fortitude DC. Success grabs, critical success restrains. Check hand and size limits.",
  "Athletics",
  1,
  true,
);
add(
  "Trip",
  "Against Reflex DC. Knock the target prone. Critical success adds 1d6 bludgeoning. Critical failure knocks you prone.",
  "Athletics",
  1,
  true,
);
add(
  "Shove",
  "Against Fortitude DC. Push 5 feet or 10 on a critical success. Critical failure knocks you prone.",
  "Athletics",
  1,
  true,
);
add(
  "Reposition",
  "Against Fortitude DC. Move a target within reach by 5 feet or 10 on a critical success.",
  "Athletics",
  1,
  true,
);
add(
  "Disarm",
  "Against Reflex DC. Loosen the grip or knock the item away on a critical success.",
  "Athletics",
  1,
  true,
);
add(
  "Feint",
  "Deception against Perception DC. A success makes the target off-guard to your next melee attack this turn.",
  "Deception",
);
add(
  "Create a Diversion",
  "Roll against observers’ Perception DCs to become hidden briefly.",
  "Deception",
);
add(
  "Hide",
  "Use cover or concealment. Secret Stealth against Perception DC.",
  "Stealth",
);
add(
  "Sneak",
  "Move while avoiding detection. Secret Stealth against Perception DC.",
  "Stealth",
);
add(
  "Tumble Through",
  "Stride through a foe’s space against its Reflex DC.",
  "Acrobatics",
);
add(
  "Balance",
  "Cross a narrow or uneven surface. Check the terrain DC.",
  "Acrobatics",
);
add(
  "Climb",
  "Move along a slope or wall. Check free hands and surface DC.",
  "Athletics",
);
add("Swim", "Move through water. Check current and conditions.", "Athletics");
add("High Jump", "Stride and attempt a vertical Leap.", "Athletics", 2);
add(
  "Long Jump",
  "Stride at least 10 feet. On a DC 15 success round the check result down to 5 feet, capped at Speed.",
  "Athletics",
  2,
);
add(
  "Administer First Aid",
  "Stabilize at the recovery DC + 5 or stop bleeding at the source DC. Choose before rolling.",
  "Medicine",
  2,
);
add(
  "Disable a Device",
  "Check training, tools and the number of successes required.",
  "Thievery",
  2,
);
add("Pick a Lock", "Check thieves’ tools and the lock’s DC.", "Thievery", 2);
add(
  "Steal",
  "Take a loose object from a creature against Perception DC.",
  "Thievery",
);
add(
  "Command an Animal",
  "Issue a command against the animal’s Will DC.",
  "Nature",
);
add(
  "Perform",
  "Give a short performance. Check the relevant audience DC.",
  "Performance",
);
add(
  "Raise a Shield",
  "Raise a held shield and apply its circumstance bonus until your next turn.",
);
add(
  "Cast a Spell",
  "Choose the Spells filter to cast a prepared or known spell with its resource cost.",
  undefined,
  2,
);
add(
  "Activate an Item",
  "Choose the Equipment filter to use a carried item and track its charges.",
);
add(
  "Aid preparation",
  "Set up help for an ally’s next check. Confirm the approach with the GM.",
);
add(
  "Request",
  "Ask a friendly or helpful creature for assistance.",
  "Diplomacy",
);
add(
  "Conceal an Object",
  "Secret Stealth check against observers’ Perception DCs.",
  "Stealth",
);
add(
  "Palm an Object",
  "Conceal a small unattended object against Perception DC.",
  "Thievery",
);
add(
  "Treat Poison",
  "Use healer’s tools to help the next save against poison.",
  "Medicine",
);
add(
  "Retch",
  "Roll Fortitude against the source DC to reduce sickened.",
  "Fortitude",
);
add(
  "Recover from persistent damage",
  "At turn end · Resolve damage first, then usually attempt a DC 15 flat check.",
  "Flat check",
  0,
);
add(
  "Recovery check",
  "Start of turn · Flat check against 10 plus your dying value.",
  "Flat check",
  0,
);
for (const [name, skill, hint] of [
  [
    "Identify Magic",
    "Arcana",
    "Use the relevant tradition. Check training and identification time.",
  ],
  [
    "Decipher Writing",
    "Society",
    "Choose a skill suited to the text and its language.",
  ],
  [
    "Craft",
    "Crafting",
    "Check item level, materials, downtime and proficiency.",
  ],
  ["Earn Income", "Performance", "Choose a skill and task level with the GM."],
  [
    "Subsist",
    "Survival",
    "Find food and shelter. Society can apply in settlements.",
  ],
  ["Track", "Survival", "Follow tracks and check terrain and travel speed."],
  [
    "Sense Direction",
    "Survival",
    "Use landmarks or a compass to orient yourself.",
  ],
  ["Cover Tracks", "Survival", "Conceal your trail while moving."],
  [
    "Treat Disease",
    "Medicine",
    "Use a healer’s toolkit to help with an ongoing affliction.",
  ],
  ["Gather Information", "Diplomacy", "Ask around for relevant information."],
  [
    "Make an Impression",
    "Diplomacy",
    "Attempt to improve an NPC’s attitude against Will DC.",
  ],
  [
    "Coerce",
    "Intimidation",
    "Use a threat against Will DC to compel cooperation.",
  ],
  ["Lie", "Deception", "Roll against listeners’ Perception DCs."],
  [
    "Impersonate",
    "Deception",
    "Set up a disguise and check against Perception.",
  ],
  ["Squeeze", "Acrobatics", "Pass through a tight space."],

  [
    "Identify Alchemy",
    "Crafting",
    "Examine an alchemical item using an appropriate toolkit.",
  ],
  [
    "Create Forgery",
    "Society",
    "Prepare a false document. Check language and materials.",
  ],
])
  add(name, hint, skill, 0);
add(
  "Maneuver in Flight",
  "Attempt a difficult aerial maneuver against the GM’s DC. Check your fly Speed.",
  "Acrobatics",
);
add(
  "Force Open",
  "Break open a barrier. When prying without a crowbar, apply a −2 item penalty.",
  "Athletics",
  1,
  true,
);
add(
  "Borrow an Arcane Spell",
  "Prepare a spell from another arcane source during preparations. Check rank, rarity and access.",
  "Arcana",
  0,
);
add(
  "Affix a Talisman",
  "Use a repair toolkit to attach or remove one talisman. Check the item's current attachments.",
  undefined,
  0,
);
add(
  "Detect Magic",
  "Repeat the cantrip as you explore. Check travel speed and the area scanned.",
  undefined,
  0,
);
add(
  "Follow the Expert",
  "Match a willing expert’s skill activity. Use level for untrained proficiency and add +2, +3 or +4 circumstance for an expert, master or legendary guide.",
  undefined,
  0,
);
add(
  "Hustle",
  "Double your travel speed. Use the party’s lowest Constitution modifier × 10 minutes, minimum 10 minutes.",
  undefined,
  0,
);
add(
  "Sustain an Effect",
  "Maintain an ongoing effect as you travel. Confirm duration and fatigue.",
  undefined,
  0,
);
add(
  "Long-Term Rest",
  "Rest for a full day and night. Heal twice your level times your Constitution modifier (minimum +1).",
  undefined,
  0,
);
add(
  "Retraining",
  "Agree on instruction, cost and time. Use Build to replace a choice and apply its downtime together.",
  undefined,
  0,
);

export const extraActions = extra;
export const featureActions = new Map<string, Omit<Activity, "name">>([
  [
    "Sudden Charge",
    {
      cost: 2,
      hint: "Flourish. Stride twice, then you can make a melee Strike in reach. The two actions include that Strike.",
    },
  ],
  [
    "Quick-Tempered",
    {
      cost: 0,
      timing: "Triggered free",
      hint: "When rolling initiative, Rage if eligible. Check encumbrance and heavy armor.",
    },
  ],
  [
    "Hunt Prey",
    {
      cost: 1,
      hint: "Designate one prey you can sense or track. Check your hunter’s edge before attacking.",
    },
  ],
  [
    "Hunted Shot",
    {
      cost: 1,
      hint: "Flourish. Make two ranged Strikes against hunted prey with a reload 0 weapon. Apply the attack penalty to each and combine hits for resistance.",
    },
  ],
  [
    "Hunter’s Aim",
    {
      cost: 2,
      hint: "Make a ranged Strike against hunted prey with +2 circumstance to the attack. Ignore concealment.",
    },
  ],
  [
    "Battle Medicine",
    {
      cost: 1,
      check: "Medicine",
      hint: "Use a healer’s toolkit. At DC 15 restore 2d8 HP on success, 4d8 on a critical success. Critical failure deals 1d8. Check immunity.",
    },
  ],
  [
    "Reactive Strike",
    {
      cost: -1,
      hint: "A foe in reach moves, leaves a square while moving, manipulates or makes a ranged attack. Make a melee Strike without multiple attack penalty. A critical hit can disrupt manipulation.",
    },
  ],
  [
    "Reactive Shield",
    {
      cost: -1,
      hint: "When an enemy hits with a melee Strike, raise your held shield. Recheck the triggering hit against the higher AC.",
    },
  ],
  [
    "Shield Block",
    {
      cost: -1,
      hint: "When a physical attack would damage you with your shield raised, prevent up to its Hardness. You and the shield take the remainder.",
    },
  ],
  [
    "Call on Ancient Blood",
    {
      cost: -1,
      hint: "Before rolling a save against magic, gain +1 circumstance. Check other eligible saves through this turn.",
    },
  ],
  [
    "Nimble Dodge",
    {
      cost: -1,
      hint: "A visible creature targets you with an attack. Gain +2 circumstance to AC against that attack. Check encumbrance.",
    },
  ],
  [
    "Opportune Riposte",
    {
      cost: -1,
      hint: "When a foe in reach critically fails a Strike against you, Strike in melee or attempt to Disarm.",
    },
  ],
  [
    "Recognize Spell",
    {
      cost: -1,
      check: "Arcana",
      hint: "When you notice a spell being cast, check proficiency and tradition. Ask the GM for a secret identification check.",
    },
  ],
  [
    "Flurry of Blows",
    {
      cost: 1,
      hint: "Flourish. Make two unarmed Strikes and apply the attack penalty to each.",
    },
  ],
  [
    "Rage",
    {
      cost: 1,
      hint: "Gain temporary HP equal to level plus Constitution. Check your instinct’s damage bonus, fatigue and concentrate restrictions.",
    },
  ],
  [
    "Devise a Stratagem",
    {
      cost: 1,
      hint: "Roll a d20 in advance for a Strike against a chosen creature. Check whether your investigation makes this free.",
    },
  ],
  [
    "Spellstrike",
    {
      cost: 2,
      hint: "Combine a spell attack and a Strike. Spend the spell and recharge before using again.",
    },
  ],
  [
    "Recharge Spellstrike",
    { cost: 1, hint: "Restore your ability to Spellstrike." },
  ],
]);

export function actionOutcome(name: string, grade: Degree, rank = 0) {
  const success = grade === "Success" || grade === "Critical success";
  const critical = grade === "Critical success";
  switch (name) {
    case "Force Open":
      return critical
        ? "Open it without damage if you choose"
        : success
          ? "Open it and check whether it breaks"
          : grade === "Critical failure"
            ? "Jammed · −2 circumstance on future attempts"
            : "Still closed";
    case "Disarm":
      return critical
        ? "Item falls in the target’s space"
        : success
          ? "Grip weakened · +2 to further Disarm attempts and −2 to checks using the item until regripped"
          : grade === "Critical failure"
            ? "You become off-guard until your next turn"
            : "Grip unchanged";
    case "Treat Poison":
    case "Treat Disease": {
      const bonus = critical
        ? "+4"
        : success
          ? "+2"
          : grade === "Critical failure"
            ? "−2"
            : "No";
      return bonus + " circumstance adjustment to the patient’s next save";
    }
    case "Arrest a Fall":
      return success ? "Prevent the fall damage" : "Continue falling";
    case "Grab an Edge":
      return critical
        ? "Catch the edge and subtract 30 feet from the fall"
        : success
          ? "Catch it with a free hand and subtract 20 feet from the fall"
          : grade === "Critical failure"
            ? "Keep falling and add 10 damage per 20 feet already fallen"
            : "Continue falling";
    case "Aid":
      return success
        ? "Ally gains +" + (critical ? Math.max(2, rank) : 1) + " circumstance"
        : grade === "Critical failure"
          ? "Ally takes −1 circumstance"
          : "No bonus";
    case "Demoralize":
      return success
        ? "Target gains frightened " + (critical ? 2 : 1)
        : "No fear applied";
    case "Trip":
      return success
        ? "Target falls prone" + (critical ? " and takes 1d6 bludgeoning" : "")
        : grade === "Critical failure"
          ? "You fall prone"
          : "Target stays upright";
    case "Grapple":
      return success
        ? "Target is " + (critical ? "restrained" : "grabbed")
        : "Check whether an existing hold ends";
    case "Shove":
    case "Reposition":
      if (success)
        return "Move the target up to " + (critical ? 10 : 5) + " feet";
      if (grade === "Critical failure")
        return name === "Shove"
          ? "You fall prone"
          : "The target can move you up to 5 feet";
      break;
    case "Feint":
      if (success)
        return (
          "Target is off-guard " +
          (critical
            ? "against your melee attacks through your next turn"
            : "to your next melee attack this turn")
        );
      break;
    case "Escape":
      if (success)
        return critical
          ? "Escape and optionally Stride up to 5 feet"
          : "Remove the restraint you escaped";
      if (grade === "Critical failure")
        return "You cannot Escape again until your next turn";
      break;
    case "Retch":
      if (success) return "Reduce sickened by " + (critical ? 2 : 1);
      break;
  }
}
