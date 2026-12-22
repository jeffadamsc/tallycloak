import type { Degree } from "../domain/dice.ts";
import type { SpellGuide } from "./spell-guides.ts";

const rules = {
  Trip: { dc: "Reflex", id: 2382 },
  Disarm: { dc: "Reflex", id: 2383 },
  Shove: { dc: "Fortitude", id: 2380 },
  Reposition: { dc: "Fortitude", id: 2379 },
} as const;
export type Maneuver = keyof typeof rules;
export const maneuvers = Object.keys(rules) as Maneuver[];
export function maneuverNamed(value: string) {
  return maneuvers.find(
    (name) => name.toLowerCase() === value.trim().toLowerCase(),
  );
}

// Player Core 235–236. The spell substitutes a spell attack for Athletics.
export function maneuverGuide(name: Maneuver, spell = false): SpellGuide {
  const { dc, id } = rules[name];
  return {
    defense: "AC",
    attackDC: dc,
    maneuver: name,
    actions: spell ? 2 : 1,
    traits: spell ? "attack, concentrate, force, manipulate" : "attack",
    source: "https://2e.aonprd.com/Actions.aspx?ID=" + id,
    scaling: [0, 0, 1, 1],
    ...(name === "Trip"
      ? {
          type: "bludgeoning",
          damageByDegree: { "Critical success": "1d6" },
          effects: (grade: Degree) =>
            grade === "Success" || grade === "Critical success"
              ? [{ label: "Prone", value: 1, seconds: 0 }]
              : [],
        }
      : {}),
    hint:
      (spell ? "One creature within 60 feet. Spell attack" : "Athletics") +
      " against " +
      dc +
      " DC.",
  };
}

export function maneuverResult(
  name: Maneuver,
  grade: Degree,
  incoming = false,
) {
  const critical = grade === "Critical success";
  const miss = grade === "Critical failure";
  const success = critical || grade === "Success";
  const actor = incoming ? "The attacker" : "You";
  const reach = incoming ? "the attacker’s" : "your";
  const reverse = incoming ? "your" : "the target’s";
  const fall = incoming ? "The attacker falls prone" : "You fall prone";
  const forced = " Forced movement doesn’t trigger movement reactions.";
  switch (name) {
    case "Trip":
      return success
        ? (incoming ? "You fall prone" : "Target falls prone") +
            (critical
              ? (incoming ? " and take" : " and takes") +
                " 1d6 bludgeoning damage"
              : "")
        : miss
          ? fall
          : incoming
            ? "You stay upright"
            : "Target stays upright";
    case "Disarm":
      return critical
        ? "Item falls to the ground in " +
            (incoming ? "your" : "the target’s") +
            " space"
        : success
          ? "Weakened grip · +2 circumstance to further Disarm attempts on this item. −2 circumstance to attacks and checks requiring a firm grip on it until " +
            (incoming ? "you Interact" : "the target Interacts") +
            " to regrip or let" +
            (incoming ? "" : "s") +
            " go."
          : miss
            ? (incoming ? "The attacker becomes" : "You become") +
              " off-guard until the start of " +
              (incoming ? "their" : "your") +
              " next turn"
            : "Grip unchanged";
    case "Shove":
      if (!success) return miss ? fall : "Stay in place";
      return (
        (incoming ? "You are pushed" : "Push the target") +
        (critical ? " up to 10" : " 5") +
        " feet away from " +
        (incoming ? "the attacker" : "you") +
        ". Stop at the last legal space. " +
        actor +
        " can Stride the same distance in the same direction." +
        forced
      );
    case "Reposition":
      if (!success && !miss) return "Stay in place";
      return (
        (miss
          ? incoming
            ? "You can move the attacker"
            : "The target can move you"
          : incoming
            ? "The attacker can move you"
            : "Move the target") +
        " up to " +
        (critical ? 10 : 5) +
        " feet within " +
        (miss ? reverse : reach) +
        " reach throughout. Avoid obstacles, hazards and ledges." +
        forced
      );
  }
}
