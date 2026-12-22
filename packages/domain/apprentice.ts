import { classes, paths } from "../content/creation.ts";
import { optionsFor } from "../content/options.ts";
import { coreWeapons } from "../content/core-weapons.ts";
import { stockByName } from "../content/gear.ts";
import { spellList } from "../content/spells.ts";
import type { Creation } from "./progression.ts";

type Apprentice = NonNullable<Creation["apprentice"]>;
export const martialWeapons = [
  ...new Set([
    ..."Longsword/Bo staff/Greatclub/Sap/Main-gauche/Starknife/Kukri/Flail/War flail/Whip/Lance/Trident/Battle axe/Greataxe/Hatchet/Bastard sword/Falchion/Greatsword/Rapier/Shortsword/Sword cane/Scimitar/Katana/Glaive/Halberd/Ranseur/Guisarme/Scythe/Light pick/Pick/Greatpick/Light hammer/Maul/Warhammer/Pepperbox/Double-barreled pistol/Dueling pistol/Arquebus/Jezail/Blunderbuss/Harmona gun/Arbalest/Longbow/Shortbow/Composite longbow/Composite shortbow".split(
      "/",
    ),
    ...coreWeapons.filter((x) => x.training === "Martial").map((x) => x.label),
  ]),
]
  .filter((x) => stockByName.has(x))
  .sort();
export function martialApprentice(a?: Apprentice) {
  return (
    !!a &&
    !classes[a.role]?.slots &&
    !["Alchemist", "Monk", "Kineticist"].includes(a.role)
  );
}
export function apprenticeCantrips(a: Apprentice) {
  const tradition = optionsFor(a.role, a.path).tradition;
  return spellList
    .filter(
      (x) =>
        !x.rank && !x.focus && tradition && x.traditions.includes(tradition),
    )
    .map((x) => x.label)
    .sort();
}
export function apprentice(
  role: string,
  path = paths[role]?.[0] ?? "",
): Apprentice {
  const a: Apprentice = { role, path };
  if (martialApprentice(a)) a.weapon = "Longsword";
  else if (classes[role].slots) {
    a.cantrips = apprenticeCantrips(a).slice(0, 2);
    if (role === "Psychic") a.attribute = "Int";
  }
  return a;
}
export function apprenticeBenefit(a: Apprentice) {
  if (a.role === "Monk")
    return "Powerful Fist · 1d6 fist and no penalty for lethal unarmed attacks.";
  if (a.role === "Alchemist")
    return "Advanced Alchemy · two daily items. Confirm access to starter formulas with the GM.";
  if (a.role === "Kineticist")
    return "Trained in Nature. Ask the GM for an alternate benefit for a class without martial weapon training.";
  if (a.weapon)
    return "Trained in light armor, all simple weapons and " + a.weapon + ".";
  return (
    optionsFor(a.role, a.path).tradition +
    " · trained spellcasting with two fixed cantrips."
  );
}
export function validateApprentice(d: Creation) {
  const a = d.apprentice;
  if (!a) return;
  if (
    !d.levelZero ||
    !Object.hasOwn(classes, a.role) ||
    !(paths[a.role] ?? [""]).includes(a.path)
  )
    throw Error("Choose a level 0 apprentice class and path.");
  if (
    martialApprentice(a)
      ? !a.weapon || !martialWeapons.includes(a.weapon)
      : a.weapon !== undefined
  )
    throw Error("Choose one martial weapon for a martial apprentice only.");
  if (classes[a.role].slots) {
    const allowed = apprenticeCantrips(a);
    if (
      !a.cantrips ||
      a.cantrips.length !== 2 ||
      new Set(a.cantrips).size !== 2 ||
      a.cantrips.some((x) => !allowed.includes(x))
    )
      throw Error(
        "Choose two distinct apprentice cantrips from the class tradition.",
      );
  } else if (a.cantrips)
    throw Error("Only spellcasting apprentices receive cantrips.");
  if (
    a.role === "Psychic"
      ? !["Int", "Cha"].includes(a.attribute ?? "")
      : a.attribute !== undefined
  )
    throw Error("Check the apprentice spellcasting attribute.");
}
