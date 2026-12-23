import type { Combatant } from "./battle.ts";

export function keywords(value?: string) {
  return (value ?? "")
    .toLowerCase()
    .split(/[,;\n]/)
    .map((v) => v.trim())
    .filter(Boolean);
}
export function hasTrait(f: Combatant, name: string) {
  return keywords(f.traits).includes(name.toLowerCase());
}
export function voidHealing(f: Combatant) {
  return hasTrait(f, "undead") || hasTrait(f, "void healing");
}
export function inWater(f: Combatant) {
  return f.environment === "water" || f.environment === "underwater";
}
export function bodyImmunities(f: Combatant) {
  const tags = keywords(f.immunities);
  if (hasTrait(f, "mindless")) tags.push("mental");
  if (hasTrait(f, "construct")) {
    tags.push(
      "bleed",
      "death",
      "disease",
      "healing",
      "nonlethal",
      "poison",
      "vitality",
      "void",
      "doomed",
      "drained",
      "fatigued",
      "paralyzed",
      "sickened",
      "unconscious",
    );
  } else if (hasTrait(f, "undead")) tags.push("void", "bleed");
  else if (voidHealing(f)) tags.push("void");
  else if (f.kind === "pc" || f.kind === "npc") tags.push("vitality");
  return [...new Set(tags)];
}
export function immuneTo(f: Combatant, label: string) {
  const key = label.toLowerCase().trim();
  return bodyImmunities(f).some(
    (i) => i.replace(/ (damage|effects|attacks)$/, "") === key,
  );
}
export function defenses(f: Combatant) {
  const frostbite = effectValue(f, "Frostbite");
  return {
    immunities: bodyImmunities(f).join(", "),
    resistances: [f.resistances, inWater(f) && "acid 5, fire 5"]
      .filter(Boolean)
      .join(", "),
    weaknesses: [f.weaknesses, frostbite && "bludgeoning " + frostbite]
      .filter(Boolean)
      .join(", "),
  };
}
export type Energy = "void" | "vitality" | "recovery";
export function checkHealing(f: Combatant, energy?: Energy) {
  if (energy === "recovery") return;
  if (immuneTo(f, "healing")) throw Error(f.name + " is immune to healing.");
  if (energy === "vitality" && voidHealing(f))
    throw Error(f.name + " cannot receive vitality healing.");
  if (energy === "void" && !voidHealing(f))
    throw Error(f.name + " cannot receive void healing.");
}

export function effectValue(f: Combatant, label: string) {
  return Math.max(
    0,
    ...f.effects
      .filter((e) => e.label.trim().toLowerCase() === label.toLowerCase())
      .map((e) => e.value),
  );
}
export function offGuard(f: Combatant) {
  return !!(
    (inWater(f) && !f.swimSpeed && !f.underwaterMarauder) ||
    [
      "off-guard",
      "prone",
      "unconscious",
      "confused",
      "grabbed",
      "restrained",
      "paralyzed",
      "blinded",
    ].some((l) => effectValue(f, l))
  );
}
export function castCheck(f: Combatant, isSpell: boolean, traits?: string) {
  const stupefied = isSpell && effectValue(f, "stupefied");
  const grabbed =
    effectValue(f, "grabbed") && keywords(traits).includes("manipulate");
  return stupefied ? 5 + stupefied : grabbed ? 5 : 0;
}
export function targetingCheck(
  actor: Combatant,
  target: Combatant,
  seen?: string,
  concealed = false,
) {
  if (actor.id === target.id) return 0;
  if ((seen && seen !== "observed") || effectValue(actor, "blinded")) return 11;
  return concealed ||
    effectValue(actor, "dazzled") ||
    effectValue(target, "concealed")
    ? 5
    : 0;
}
