import { curseValue } from "./oracle.ts";
import { superstitiousRage } from "./instinct.ts";
import type { Defense, Save } from "../content/spell-guides.ts";
import { stockByName } from "../content/gear.ts";
import { degrees, type Degree } from "./dice.ts";
import { hasClass } from "./dual.ts";
import type { State } from "./model.ts";
import { activeDrink, drinkProfile } from "./drinks.ts";
import { elixirProtection } from "./elixirs.ts";
import { active } from "./turn.ts";

// Features change degrees separately from proficiency. For example, Rogue
// Resilience grants this benefit at expert, while Canny Acumen never grants it.
// See docs/save-benefits.md for the sources and the choice-dependent cases.
type Progression = [
  level: number,
  name: string,
  higher?: [level: number, name: string],
];
const classGrants: Record<Save, Record<string, Progression>> = {
  Fortitude: {
    Alchemist: [11, "Chemical Hardiness"],
    Barbarian: [7, "Juggernaut", [13, "Greater Juggernaut"]],
    Champion: [9, "Sacred Body"],
    Exemplar: [15, "Mortality Reforged"],
    Fighter: [9, "Battle Hardened"],
    Guardian: [9, "Battle Hardened"],
    Gunslinger: [17, "Lead Constitution"],
    Inventor: [17, "Juggernaut"],
    Kineticist: [7, "Kinetic Durability", [15, "Greater Kinetic Durability"]],
    Magus: [15, "Spell-Tempered Body"],
    Necromancer: [11, "Unnatural Fortitude", [17, "Undying Resilience"]],
    Ranger: [11, "Warden’s Endurance"],
    Rogue: [9, "Rogue Resilience"],
    Runesmith: [11, "Forged Endurance"],
    Summoner: [11, "Twin Juggernauts"],
    Thaumaturge: [15, "Earned Resilience"],
  },
  Reflex: {
    Alchemist: [15, "Explosion Dodger"],
    Commander: [15, "Battlefield Intuition"],
    Fighter: [15, "Tempered Reflexes"],
    Gunslinger: [11, "Blast Dodger"],
    Investigator: [15, "Savvy Reflexes"],
    Kineticist: [11, "Kinetic Quickness"],
    Ranger: [7, "Natural Reflexes", [15, "Greater Natural Reflexes"]],
    Rogue: [7, "Evasive Reflexes", [13, "Greater Rogue Reflexes"]],
    Swashbuckler: [7, "Confident Evasion", [13, "Assured Evasion"]],
  },
  Will: {
    Animist: [13, "Master of Mind and Spirit"],
    Barbarian: [15, "Indomitable Will"],
    Bard: [9, "Performer’s Heart", [17, "Greater Performer’s Heart"]],
    Champion: [11, "Divine Will"],
    Cleric: [9, "Resolute Faith"],
    Commander: [11, "Commanding Will"],
    Druid: [11, "Wild Willpower"],
    Exemplar: [7, "Unassailable Soul", [13, "Greater Unassailable Soul"]],
    Guardian: [17, "Unyielding Resolve"],
    Inventor: [11, "Resolve"],
    Investigator: [11, "Dogged Will", [17, "Greater Dogged Will"]],
    Magus: [9, "Twofold Will"],
    Oracle: [7, "Mysterious Resolve", [17, "Greater Mysterious Resolve"]],
    Psychic: [11, "Walls of Will", [17, "Fortress of Will"]],
    Rogue: [17, "Agile Mind"],
    Sorcerer: [17, "Majestic Will"],
    Summoner: [15, "Shared Resolve"],
    Swashbuckler: [17, "Reinforced Ego"],
    Thaumaturge: [7, "Disciplined Mind", [13, "Perfected Mind"]],
    Witch: [17, "Will of the Pupil"],
    Wizard: [17, "Prodigious Will"],
  },
};
const thirdPath = "Third Path to Perfection";
const greater = new Set([thirdPath]);
for (const table of Object.values(classGrants))
  for (const [, , higher] of Object.values(table))
    if (higher) greater.add(higher[1]);

export function hasBravery(s: State) {
  return (
    s.build.edition === "Remaster" &&
    s.build.level >= 3 &&
    hasClass(s, "Fighter")
  );
}

// Both substitutions require a damaging effect. Callers choose a listed
// option for that roll only. Manual profiles can already include an override.
export function reflexArmorOptions(s: State) {
  const options: { name: string; value: number }[] = [];
  if (s.build.edition !== "Remaster" || s.progress?.source !== "guided")
    return options;
  const worn = s.items.find(
    (item) => item.category === "Armor" && item.equipped,
  );
  const armor = worn?.stockId && stockByName.get(worn.stockId)?.armor;
  if (!armor || !armor.weight) return options;
  const bulwark = worn.stockId === "Full plate";
  if (bulwark) options.push({ name: "Bulwark", value: 3 });
  if (s.build.level >= 19 && hasClass(s, "Guardian")) {
    const potency = s.progress.origin?.automaticBonus
      ? 0
      : (worn.runes
          ?.map((name) => stockByName.get(name)?.rune)
          .find((r) => r?.family === "Armor potency")?.tier ?? 0);
    options.push({
      name: "Guardian Mastery",
      value: armor.bonus + potency + Number(bulwark),
    });
  }
  return options;
}

function classBenefit(s: State, save: Save, role: string, path?: string) {
  const level = s.build.level;
  if (
    role === "Cleric" &&
    save === "Fortitude" &&
    path === "Warpriest" &&
    level >= 15
  )
    return "Fifth Doctrine (Warpriest)";
  if (role === "Monk") {
    const paths = s.progress?.perfections;
    if (!paths || level < 7) return;
    const first = paths[0] === save;
    const second = level >= 11 && paths[1] === save;
    if (!first && !second) return;
    if (level >= 15 && paths[2] === save) return thirdPath;
    return first ? "Path to Perfection" : "Second Path to Perfection";
  }
  const table = classGrants[save];
  if (!Object.hasOwn(table, role)) return;
  const [start, name, higher] = table[role];
  if (higher && level >= higher[0]) return higher[1];
  if (level >= start) return name;
}

function context(s: State, traits: string) {
  const tags = new Set(
    traits
      .toLowerCase()
      .split(/[,;\n]/)
      .map((t) => t.trim()),
  );
  if (tags.has("fear")) tags.add("emotion");
  if (tags.has("emotion")) tags.add("mental");
  const any = (...names: string[]) => names.some((name) => tags.has(name));
  const feat = (name: string) =>
    s.progress?.feats.some((f) => f.level <= s.build.level && f.label === name);
  const heritage = s.progress?.heritage;
  const irongut =
    heritage === "Irongut Goblin" &&
    tags.has("ingested") &&
    any("affliction", "poison", "disease", "curse", "sickened");
  return { any, feat, heritage, irongut };
}

// The UI passes a single source label back to resolveSave. Distinct labels
// preserve the cases that protect against a critical failure but don't halve damage.
const paired = new Set([
  "Juggernaut Mutagen (Major)",
  "Serene Mutagen (Major)",
  "Sewer Rat (combined)",
  "Affliction Resistance (combined)",
  "Gutsy Halfling + Irrepressible",
]);
const dragon = "Dragon’s Presence";
const sleep = "Unwavering Mien";
const dragonPairs = new Set([...greater].map((name) => name + " + " + dragon));

function fearDrawback(name?: string) {
  return name === dragon || (!!name && dragonPairs.has(name));
}

export function saveBenefit(
  s: State,
  defense: Defense,
  traits: string,
  armor?: string,
) {
  if (s.build.edition !== "Remaster" || defense === "AC" || defense === "None")
    return;
  const second = s.progress?.origin?.dual;
  const first = classBenefit(s, defense, s.build.role, s.progress?.path);
  const other = second && classBenefit(s, defense, second.role, second.path);
  const strong = [first, other].find((name) => name && greater.has(name));
  const { any, feat, heritage, irongut } = context(s, traits);
  if (any("fear") && feat(dragon))
    return strong ? strong + " + " + dragon : dragon;
  if (any("sleep") && feat(sleep)) return sleep;
  if (strong) return strong;

  const grants: string[] = [];
  const dose =
    defense === "Fortitude"
      ? activeDrink(s, "Juggernaut Mutagen")
      : defense === "Will" && any("mental")
        ? activeDrink(s, "Serene Mutagen")
        : undefined;
  if (dose && paired.has(dose.label)) return dose.label;
  if (dose && drinkProfile(dose.label)!.mutagen! >= 3) grants.push(dose.label);
  if (any("fear") && active(s, "Bravo's Brew (Greater)"))
    grants.push("Bravo's Brew (Greater)");
  if (active(s, "Raised symbol") && any("void", "vitality"))
    grants.push("Raise Symbol");
  if (defense === "Will") {
    if (hasBravery(s) && any("fear")) grants.push("Bravery");
    if (
      hasClass(s, "Necromancer") &&
      s.build.level >= 3 &&
      any("mental", "possession") &&
      any("undead", "haunt")
    )
      grants.push("Mental Wards");
  }
  if (
    defense === "Reflex" &&
    armor === "Guardian Mastery" &&
    reflexArmorOptions(s).some((option) => option.name === armor)
  )
    grants.push(armor);
  const ordinary = first ?? other;
  if (ordinary) grants.push(ordinary);
  if (s.build.ancestry === "Merfolk" && any("water"))
    grants.push("Aquatic Grace");
  if (heritage === "Death Warden Dwarf" && any("void", "undead"))
    grants.push(heritage);
  if (heritage === "Jinxed Tengu" && any("curse", "misfortune"))
    grants.push(heritage);
  if (heritage === "Dragonblood" && any("fear")) grants.push(heritage);
  if (irongut && defense === "Fortitude") grants.push("Irongut Goblin");
  if (any("emotion")) {
    if (heritage === "Gutsy Halfling" && feat("Irrepressible"))
      return "Gutsy Halfling + Irrepressible";
    if (heritage === "Gutsy Halfling") grants.push(heritage);
    for (const name of ["Forlorn", "Undaunted", "Irrepressible"])
      if (feat(name)) grants.push(name);
  }
  if (any("controlled") && feat("Ancestral Suspicion"))
    grants.push("Ancestral Suspicion");
  if (
    any("mental") &&
    any("controlled", "direct control") &&
    feat("Haughty Obstinacy")
  )
    grants.push("Haughty Obstinacy");
  if (
    any("grabbed", "immobilized", "restrained") &&
    feat("Unfettered Halfling")
  )
    grants.push("Unfettered Halfling");
  if (any("inhaled") && feat("Breath Control")) grants.push("Breath Control");
  if (any("poison", "disease")) {
    if (feat("Lab Rat")) grants.push("Lab Rat");
    if (heritage === "Sewer Rat") grants.push(heritage);
    if (feat("Affliction Resistance")) grants.push("Affliction Resistance");
    if (grants.length > 1) {
      if (heritage === "Sewer Rat") return "Sewer Rat (combined)";
      if (feat("Affliction Resistance"))
        return "Affliction Resistance (combined)";
    }
  }
  return grants[0];
}

export function greaterSaveBenefit(name?: string) {
  return !!name && (greater.has(name) || dragonPairs.has(name));
}

export function saveBenefitHint(name: string) {
  if (name === sleep) return name + " improves your save by one degree.";
  const lines = [name + " improves a successful save to a critical success."];
  if (greaterSaveBenefit(name) || paired.has(name))
    lines.push("A rolled critical failure becomes a failure.");
  if (fearDrawback(name))
    lines.push("A rolled failure becomes a critical failure.");
  else if (greaterSaveBenefit(name))
    lines.push("A rolled failure halves damage.");
  return lines.join(" ");
}

export function saveOutcome(
  grade: Degree,
  benefit: string | undefined,
  incapacitation: boolean,
): Degree {
  // The caller has already applied natural faces. Compare effects against that
  // roll so that turning a failure into a success cannot trigger another step.
  if (grade === "Failure" && fearDrawback(benefit))
    return incapacitation ? grade : "Critical failure";
  if (
    benefit === "Iron Medallion" &&
    !incapacitation &&
    !grade.endsWith("ailure")
  )
    return grade;
  if (incapacitation || benefit === sleep || benefit === "Iron Medallion")
    return degrees[Math.min(3, degrees.indexOf(grade) + 1)];
  if (benefit && grade === "Success") return "Critical success";
  if (
    benefit &&
    grade === "Critical failure" &&
    (greaterSaveBenefit(benefit) || paired.has(benefit))
  )
    return "Failure";
  return grade;
}

export function saveModifiers(
  s: State,
  save: Save,
  traits: string,
  reaction: string,
  spell: boolean,
) {
  const { any, feat, heritage, irongut } = context(s, traits);
  const mods: { source: string; value: number; type: string }[] = [];
  function bonus(source: string, value = 1, type = "circumstance") {
    mods.push({ source, value, type });
  }
  if (spell && curseValue(s, "Battle") >= 2)
    bonus("Cursebound", -Math.floor(curseValue(s, "Battle") / 2), "status");
  if (any("forced movement") && curseValue(s, "Cosmos"))
    bonus("Cursebound", -curseValue(s, "Cosmos"), "status");
  if (save === "Will")
    for (const e of s.effects) {
      if (
        (any("fear") && e.label.startsWith("Bravo's Brew (")) ||
        (any("mental") && e.label.startsWith("Serene Mutagen ("))
      ) {
        const d = drinkProfile(e.label);
        if (d) bonus(e.label, Math.min(4, d.bonus! + 1), "item");
      }
    }
  if (active(s, "Averted gaze") && any("visual")) bonus("Averted gaze", 2);
  if (any("mental")) {
    if (active(s, "Hidden Mind")) bonus("Hidden Mind", 4, "status");
    const conviction = active(s, "Zealous Conviction");
    if (save === "Will" && conviction)
      bonus(conviction.label, conviction.value >= 9 ? 3 : 2, "status");
  }
  if (any("fear") && active(s, "Iron Medallion"))
    bonus("Iron Medallion", 2, "status");
  if (any("fear") && active(s, "Courageous Anthem"))
    bonus(
      "Courageous Anthem",
      active(s, "Courageous Anthem")?.adjustment?.amount ?? 1,
      "status",
    );
  if (save === "Will" && any("sleep") && active(s, "Veil of Dreams"))
    bonus("Veil of Dreams", -2, "status");
  if (active(s, "Soothed") && any("mental")) bonus("Soothe", 2, "status");
  if (any("emotion")) {
    if (feat("Forlorn")) bonus("Forlorn");
    if (feat("Undaunted")) bonus("Undaunted");
  }
  if (active(s, "Daemon Form") && any("death"))
    bonus("Daemon Form", 2, "status");
  if (heritage === "Ponygait Centaur" && save === "Reflex") bonus(heritage);
  if (heritage === "Ghost Bull Minotaur" && any("confusion", "confused"))
    bonus(heritage);
  if (feat("Keen Nose") && save === "Fortitude" && any("olfactory"))
    bonus("Keen Nose");
  if (
    feat("Practiced Brawn") &&
    save === "Fortitude" &&
    any("fatigue", "fatigued")
  )
    bonus("Practiced Brawn");
  if (feat("Stubborn Defiance") && any("mental"))
    bonus("Stubborn Defiance", 1, "status");
  if (feat("Coral Symbiotes") && any("poison"))
    bonus("Coral Symbiotes", 1, "status");
  if (any("fear") && feat("Stone Face")) bonus("Stone Face");
  if (any("trap") && feat("Trap Finder")) bonus("Trap Finder");
  if (save === "Will" && any("illusion") && feat("Illusion Sense"))
    bonus("Illusion Sense");
  if (any("controlled") && feat("Ancestral Suspicion"))
    bonus("Ancestral Suspicion", 2);
  if (any("inhaled") && feat("Breath Control")) bonus("Breath Control");
  if (any("poison") && feat("Poison Resistance"))
    bonus("Poison Resistance", 1, "status");
  if (any("poison", "disease")) {
    for (const effect of s.effects) {
      const dose = elixirProtection(effect.label);
      if (dose && (!dose.trait || (save === "Fortitude" && any(dose.trait))))
        bonus(effect.label, dose.bonus, "item");
    }
    if (heritage === "Sewer Rat" || heritage === "Thickskin Tripkee")
      bonus(heritage);
    if (feat("Affliction Resistance")) bonus("Affliction Resistance");
    if (feat("Lab Rat")) bonus("Lab Rat");
  }
  if (heritage === "Grave Orc" && any("death", "void")) bonus(heritage);
  if (heritage === "Rock Dwarf" && any("forced movement", "prone"))
    bonus(heritage, 2);
  if (irongut) bonus("Irongut Goblin", 2);
  if (
    save === "Fortitude" &&
    feat("Death’s Drums") &&
    (active(s, "Wounded") ||
      active(s, "Persistent Damage") ||
      s.persistent?.length)
  )
    bonus("Death’s Drums", 2);
  if (save === "Reflex" && feat("Reflexive Shield")) {
    const shield = active(s, "Raised shield")?.adjustment;
    if (shield?.type === "circumstance" && shield.amount > 0)
      bonus("Reflexive Shield", shield.amount);
  }
  if (
    spell ||
    any(
      "magic",
      "magical",
      "spell",
      "arcane",
      "divine",
      "occult",
      "primal",
      "cantrip",
    )
  ) {
    if (superstitiousRage(s)) bonus("Superstition", 2, "status");
    if (feat("Bloodline Resistance"))
      bonus("Bloodline Resistance", 1, "status");
    if (feat("Lucky Keepsake")) bonus("Lucky Keepsake");
    if (
      (reaction === "Orc Superstition" || reaction === "Leshy Superstition") &&
      feat(reaction)
    )
      bonus(reaction);
    if (
      reaction === "Call on Ancient Blood" &&
      heritage === "Ancient-Blooded Dwarf"
    )
      bonus(reaction);
  }
  return mods;
}
