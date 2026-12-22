import type { State } from "./model.ts";
import type { strikes } from "./strikes.ts";
import type { Degree } from "./dice.ts";

type Weapon = ReturnType<typeof strikes>[number];
export const strikeFeats = new Set([
  "Intimidating Strike",
  "Combat Grab",
  "Head Stomp",
  "Parting Shot",
  "Lunge",
  "Skirmish Strike",
  "Mug",
  "Disrupt Prey",
  "Mythic Strike",
  "Retreating Finisher",
  "Unbalancing Finisher",
  "Stunning Finisher",
  "Stumbling Finisher",
  "Targeting Finisher",
  "Mobile Finisher",
  "Bleeding Finisher",
  "Impaling Finisher",
  "Revitalizing Finisher",
]);
export function strikeEligibility(name: string, weapon: Weapon) {
  if (name.endsWith(" Finisher")) return weapon.precise;
  if (name === "Head Stomp") return !weapon.weapon && !weapon.ranged;
  if (name === "Parting Shot")
    return weapon.weapon && weapon.ranged && !weapon.reloadLeft;
  if (name === "Lunge") return weapon.weapon && !weapon.ranged;
  return (
    name === "Skirmish Strike" || name === "Mythic Strike" || !weapon.ranged
  );
}
export function proficiencyChange(s: State, weapon: Weapon, name: string) {
  return name === "Mythic Strike"
    ? 10 +
        (s.progress?.origin?.withoutLevel ? 0 : s.build.level) -
        weapon.trained
    : 0;
}
export function strikeResult(name: string, grade?: Degree) {
  const critical = grade === "Critical success";
  if (!critical && grade !== "Success") return;
  switch (name) {
    case "Combat Grab":
      return "Target grabbed until it Escapes or your next turn ends.";
    case "Intimidating Strike":
      return (
        "If you deal damage, the target is frightened " +
        (critical ? 2 : 1) +
        "."
      );
    case "Head Stomp":
      return (
        "Target is off-guard and stupefied " +
        (critical ? 2 : 1) +
        " through your next turn."
      );
    case "Mug":
      return "If you deal sneak attack damage, you can Steal even in combat.";
    case "Disrupt Prey":
      return critical ? "Disrupt the triggering action." : undefined;
  }
}
