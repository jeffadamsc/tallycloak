import { activeRunes } from "./market.ts";
import { wildFeatures, hasWildHeritage } from "./wild.ts";
import { shoddyPenalty } from "./bulk.ts";
import { curseValue } from "./oracle.ts";
import { gripPenalty } from "./grip.ts";
import { coreWeapons, weaponProfile } from "../content/core-weapons.ts";
import { unusable } from "./durability.ts";
import { otherState, hasClass } from "./dual.ts";
import { automatic } from "./variants.ts";
import { stockByName, elements } from "../content/gear.ts";
import { proficiency } from "./builder.ts";
import {
  traits,
  animalAttacks,
  twoHandedMelee,
  type StrikeOptions,
} from "./weapon-traits.ts";
import { active } from "./turn.ts";
import { activeDrink, drinkProfile } from "./drinks.ts";
import { penalties, stack } from "./engine.ts";
import type { State } from "./model.ts";
import type { Attribute } from "../content/creation.ts";
type Weapon = {
  die: number;
  type: string;
  group: string;
  simple: boolean;
  agile: boolean;
  finesse: boolean;
  ranged: boolean;
  propulsive: boolean;
  thrown: boolean;
};
export const weapons = new Map<string, Weapon>();
function add(
  group: string,
  die: number,
  type: string,
  names: string,
  flags = "",
) {
  for (const name of names.split("/"))
    weapons.set(name, {
      die,
      type,
      group,
      simple: flags.includes("s"),
      agile: flags.includes("a"),
      finesse: flags.includes("f"),
      ranged: flags.includes("r"),
      propulsive: flags.includes("p"),
      thrown: flags.includes("t"),
    });
}
const B = "bludgeoning",
  P = "piercing",
  S = "slashing";
add("Brawling", 4, B, "Fist/Animal wing", "saf");
add("Brawling", 8, P, "Minotaur horns/Merfolk jaws", "s");
add("Brawling", 6, P, "Littlehorn horns", "sa");
add("Brawling", 6, P, "Athamaru quills", "saf");
add("Brawling", 6, B, "Centaur hoof/Animal tongue/Animal tail", "sf");
add("Brawling", 8, B, "Steelhoof", "sf");
add("Brawling", 4, S, "Surki claw/Animal claw", "saf");
add(
  "Brawling",
  6,
  P,
  "Animal antler/Animal beak/Animal fangs/Animal horn/Animal jaws",
  "sf",
);
add("Brawling", 4, P, "Animal talon", "saf");
add("Brawling", 4, S, "Mutagen claw", "sa");
add("Brawling", 6, P, "Mutagen jaws", "s");
add("Brawling", 6, B, "Crane wing", "saf");
add("Brawling", 4, P, "Cobra fang", "saf");
add("Brawling", 10, B, "Dragon tail", "s");
add("Brawling", 8, P, "Wolf jaw", "saf");
add("Brawling", 8, S, "Tiger claw/Lashing branch", "saf");
add("Brawling", 6, P, "Horns/Kholo jaws", "s");
add("Brawling", 6, P, "Jaws/Beak/Spines/Tusks", "sf");
add("Brawling", 4, P, "Ratfolk jaws/Hybrid jaws", "saf");
add("Brawling", 6, S, "Claws", "saf");
add("Brawling", 4, S, "Lizardfolk claws/Talons", "saf");
add("Ungrouped", 4, B, "Seedpod", "sr");
add("Brawling", 4, B, "Gauntlet", "sa");
add("Brawling", 4, P, "Spiked gauntlet", "sa");
add("Club", 6, B, "Club/Mace", "s");
add("Club", 4, B, "Light mace", "saf");
add("Club", 4, B, "Staff", "s");
add("Club", 8, B, "Bo staff");
add("Club", 10, B, "Greatclub");
add("Club", 6, B, "Sap", "a");
add("Knife", 4, P, "Dagger", "saf");
add("Knife", 4, P, "Katar", "sa");
add("Knife", 4, P, "Main-gauche/Starknife", "af");
add("Knife", 6, S, "Kukri", "af");
add("Club", 6, B, "Morningstar", "s");
add("Flail", 6, B, "Flail");
add("Flail", 10, B, "War flail");
add("Flail", 4, S, "Whip", "f");
add("Knife", 4, S, "Sickle", "saf");
add("Spear", 6, P, "Spear", "s");
add("Spear", 8, P, "Longspear", "s");
add("Spear", 8, P, "Lance/Trident");
add("Dart", 6, P, "Javelin", "srt");
add("Axe", 8, S, "Battle axe");
add("Axe", 12, S, "Greataxe");
add("Axe", 6, S, "Hatchet", "a");
add("Sword", 8, S, "Bastard sword/Longsword");
add("Sword", 10, S, "Falchion");
add("Sword", 12, S, "Greatsword");
add("Sword", 6, P, "Rapier", "f");
add("Sword", 6, P, "Shortsword/Sword cane", "af");
add("Sword", 6, S, "Scimitar/Katana");
add("Polearm", 8, S, "Glaive");
add("Polearm", 10, P, "Halberd/Ranseur");
add("Polearm", 10, S, "Guisarme/Scythe");
add("Pick", 4, P, "Light pick", "a");
add("Pick", 6, P, "Pick");
add("Pick", 10, P, "Greatpick");
add("Hammer", 6, B, "Light hammer", "a");
add("Hammer", 12, B, "Maul");
add("Hammer", 8, B, "Warhammer");
add("Firearm", 4, P, "Flintlock pistol", "sr");
add("Firearm", 4, P, "Air repeater", "sra");
add("Firearm", 4, P, "Pepperbox/Double-barreled pistol", "r");
add("Firearm", 6, P, "Flintlock musket/Hand cannon", "sr");
add("Firearm", 6, P, "Dueling pistol", "r");
add("Firearm", 8, P, "Arquebus/Jezail/Blunderbuss", "r");
add("Firearm", 10, B, "Harmona gun", "r");
add("Crossbow", 8, P, "Crossbow", "sr");
add("Crossbow", 6, P, "Hand crossbow", "sr");
add("Crossbow", 10, P, "Heavy crossbow", "sr");
add("Crossbow", 10, P, "Arbalest", "r");
add("Sling", 6, B, "Sling", "srp");
add("Dart", 4, P, "Dart", "srat");
add("Bow", 8, P, "Longbow", "r");
add("Bow", 6, P, "Shortbow", "r");
add("Bow", 8, P, "Composite longbow", "rp");
add("Bow", 6, P, "Composite shortbow", "rp");
for (const x of coreWeapons) {
  weapons.set(x.label, {
    die: x.die,
    type: x.type,
    group: x.group,
    simple: x.training === "Simple",
    agile: !!x.agile,
    finesse: !!x.finesse,
    ranged: !!x.ranged,
    thrown: !!x.thrown,
    propulsive: !!x.propulsive,
  });
}
export const groups = [
  ...new Set(
    [...weapons.values()]
      .filter((w) => w.group !== "Ungrouped")
      .map((w) => w.group),
  ),
].sort();
export function specialization(
  role: string,
  level: number,
  rank: number,
  rune: number,
) {
  const specLevel =
    role === "Guardian"
      ? 11
      : [
            "Psychic",
            "Necromancer",
            "Kineticist",
            "Animist",
            "Summoner",
            "Wizard",
            "Witch",
            "Bard",
            "Cleric",
            "Oracle",
            "Druid",
            "Sorcerer",
            "Alchemist",
          ].includes(role)
        ? 13
        : 7;

  const surge =
    role === "Runesmith" && level >= 7 && rune
      ? (rune + 1) * (level >= 15 ? 2 : 1)
      : 0;
  const spec =
    role === "Runesmith"
      ? surge
      : rank >= 2 && level >= specLevel
        ? rank *
          ((specLevel === 7 && level >= 15) || (specLevel === 11 && level >= 17)
            ? 2
            : 1)
        : 0;
  return spec;
}

export function rankAt(
  s: State,
  w: Pick<Weapon, "group" | "simple"> & { label?: string },
  fist: boolean,
) {
  const { role, level } = s.build;
  if (level === 0)
    return Number(
      fist ||
        (!!w.label && s.progress?.origin?.levelZero === w.label) ||
        (!!s.progress?.origin?.apprentice?.weapon &&
          (w.simple || w.label === s.progress.origin.apprentice.weapon)),
    );
  if (role === "Alchemist" && w.group === "Bomb")
    return level >= 15 ? 3 : level >= 7 ? 2 : 1;
  if (role === "Gunslinger" && ["Firearm", "Crossbow"].includes(w.group))
    return level >= 13 ? 4 : level >= 5 ? 3 : 2;
  if (role === "Fighter") {
    const focus = s.progress?.journal
      .filter((x) => x.selection?.weaponGroup)
      .at(-1)?.selection?.weaponGroup;
    return level >= 19
      ? 4
      : (level >= 13 ? 3 : 2) + Number(level >= 5 && focus === w.group);
  }
  if (
    [
      "Exemplar",
      "Commander",
      "Guardian",
      "Gunslinger",
      "Inventor",
      "Magus",
      "Runesmith",
      "Thaumaturge",
      "Barbarian",
      "Champion",
      "Investigator",
      "Ranger",
      "Rogue",
      "Swashbuckler",
    ].includes(role)
  )
    return level >= 13 ? 3 : level >= 5 ? 2 : 1;
  if (
    role === "Necromancer" &&
    s.progress?.origin?.features?.["Fatal method"] === "Reaper"
  )
    return level >= 11 ? 2 : 1;
  if (
    !w.simple &&
    !fist &&
    s.progress?.feats.some((f) => f.label === "Weapon Proficiency")
  )
    return level >= 11 ? 2 : 1;
  if (!w.simple && !fist)
    return s.progress?.feats.some(
      (f) =>
        ["Fighter Dedication", "Exemplar Dedication"].includes(f.label) ||
        (f.label === "Archer Dedication" &&
          ["Bow", "Crossbow"].includes(w.group)),
    )
      ? 1
      : 0;
  if (role === "Monk") return level >= 13 ? 3 : level >= 5 ? 2 : 1;
  if (role === "Alchemist") return level >= 15 ? 3 : level >= 7 ? 2 : 1;
  if (role === "Cleric" && /warpriest/i.test(s.progress?.path ?? ""))
    return level >= 7 ? 2 : 1;
  return level >= 11 ? 2 : 1;
}
// Reload 0 means no action between shots. Capacity and repeating track individual chambers and magazine changes separately.
function reloadCost(key: string, group: string) {
  if (key === "Blowgun") return 1;
  if (key === "Bola") return;
  if (group === "Bow" || key === "Air repeater") return 0;
  if (key === "Heavy crossbow") return 2;
  if (group === "Crossbow" || group === "Sling") return 1;
  if (
    group === "Firearm" &&
    key !== "Pepperbox" &&
    key !== "Double-barreled pistol"
  )
    return 1;
}
export function ammoOptions(s: State, type?: string) {
  return s.items.flatMap((item, index) =>
    item.quantity > 0 &&
    item.location !== "Storage" &&
    item.location !== "Companion" &&
    type &&
    item.category === "Ammunition" &&
    (item.stockId ?? item.label).toLowerCase() === type.toLowerCase()
      ? [{ item, index }]
      : [],
  );
}
import { instinctOf, superstition } from "./instinct.ts";
export function strikes(s: State, hunted = false, options: StrikeOptions = {}) {
  const p = s.progress;
  if (!p) return [];
  const { level, role } = s.build;
  const stats = p.attributes;
  const feat = (label: string) => p.feats.some((x) => x.label === label);
  const remaster = s.build.edition === "Remaster";
  const instinct = instinctOf(s);
  const bestial = remaster && instinct === "Animal" && !!active(s, "Rage");
  const natural = ["Fist"];
  if (s.build.ancestry === "Awakened Animal") {
    const forms = wildFeatures(p);
    const attack = (name: string) =>
      name === "Fist" ? "Fist" : "Animal " + name.toLowerCase();
    if (forms["Animal attack"]) natural[0] = attack(forms["Animal attack"]);
    if (forms["Second animal attack"])
      natural.push(attack(forms["Second animal attack"]));
  }
  if (p.heritage === "Quilled Athamaru") natural.push("Athamaru quills");
  if (p.heritage === "Ironhoof Centaur")
    natural.push(feat("Steelhoof") ? "Steelhoof" : "Centaur hoof");
  if (s.build.ancestry === "Minotaur")
    natural.push(
      p.heritage === "Littlehorn Minotaur"
        ? "Littlehorn horns"
        : "Minotaur horns",
    );
  if (hasWildHeritage(p, "Breaker Surki")) natural.push("Surki claw");
  if (feat("Ocean's Bite")) natural.push("Merfolk jaws");
  const dose = activeDrink(s, "Bestial Mutagen");
  if (dose) natural.push("Mutagen claw", "Mutagen jaws");
  if (p.heritage === "Taloned Tengu") natural.push("Talons");
  if (p.heritage === "Hungerseed") natural.push("Horns");
  if (p.heritage === "Beastkin") natural.push("Hybrid jaws");
  if (["Razortooth Goblin", "Strongjaw Kobold"].includes(p.heritage))
    natural.push("Jaws");
  if (p.heritage === "Clawed Catfolk") natural.push("Claws");
  if (p.heritage === "Cactus Leshy") natural.push("Spines");
  if (s.build.ancestry === "Kholo") natural.push("Kholo jaws");
  if (s.build.ancestry === "Lizardfolk") natural.push("Lizardfolk claws");
  if (s.build.ancestry === "Ratfolk") natural.push("Ratfolk jaws");
  if (s.build.ancestry === "Tengu") natural.push("Beak");
  if (feat("Tusks")) natural.push("Tusks");
  if (feat("Seedpod")) natural.push("Seedpod");
  const stance = (name: string) =>
    remaster && (active(s, name) || active(s, name + " (Martial Artist)"));
  const exclusive = stance("Crane Stance")
    ? "Crane wing"
    : stance("Cobra Stance")
      ? "Cobra fang"
      : undefined;
  if (stance("Dragon Stance")) natural.push("Dragon tail");
  if (stance("Wolf Stance")) natural.push("Wolf jaw");
  if (stance("Tiger Stance")) natural.push("Tiger claw");
  if (stance("Tangled Forest Stance")) natural.push("Lashing branch");
  const wraps = s.items.find(
    (x) =>
      x.equipped &&
      x.invested &&
      !unusable(x) &&
      x.stockId?.startsWith("Handwraps of mighty blows"),
  )?.stockId;
  const entries = s.items.filter(
    (item) =>
      item.quantity &&
      item.equipped &&
      !unusable(item) &&
      (item.category === "Weapons" || item.category === "Staves"),
  );
  return [
    ...(exclusive || bestial ? [] : entries),
    ...(exclusive ? [exclusive] : natural).map((label) => ({
      label,
      stockId: label,
      runes: wraps
        ? [
            "Weapon potency +1",
            ...(wraps.includes("striking") ? ["Striking"] : []),
          ]
        : [],
    })),
  ].flatMap((item) => {
    const key =
      "category" in item && item.category === "Staves"
        ? "Staff"
        : (item.stockId ?? item.label);
    const base = weapons.get(key);
    if (!base) return [];
    const canChooseAnimal = bestial && key === "Fist";
    const animal =
      canChooseAnimal && options.animal
        ? animalAttacks.get(options.animal)
        : undefined;
    const mutation =
      dose && key.startsWith("Mutagen ")
        ? drinkProfile(dose.label)!.mutagen
        : undefined;
    const stone = key === "Fist" && active(s, "Stone Fist Elixir");
    const w = mutation
      ? { ...base, die: base.die + 2 * Math.min(mutation - 1, 2) }
      : stone && !animal
        ? { ...base, die: 6 }
        : animal
          ? {
              ...base,
              type: animal.type,
              finesse: false,
              agile: !!animal.agile,
              die: (animal.agile ? 6 : 10) + (level >= 7 ? 2 : 0),
            }
          : base;
    const fist = key === "Fist" && !animal,
      unarmed = !("category" in item);
    const info = weaponProfile.get(key);
    const familiarity =
      ((feat("Athamaru Weapon Familiarity") ||
        feat("Merfolk Weapon Familiarity")) &&
        [
          "Crossbow",
          "Heavy crossbow",
          "Longspear",
          "Spear",
          "Trident",
        ].includes(key)) ||
      (feat("Minotaur Weapon Familiarity") &&
        ["Battle axe", "Falchion", "Glaive", "Greataxe"].includes(key)) ||
      (feat("Centaur Weapon Familiarity") &&
        ["Lance", "Longbow", "Longspear", "Shortbow", "Spear"].includes(key)) ||
      (feat("Surki Weapon Familiarity") &&
        ["Pick", "Light pick", "Greatpick"].includes(key)) ||
      (info?.ancestry &&
        feat(
          ({ Elf: "Elven", Dwarf: "Dwarven" } as Record<string, string>)[
            info.ancestry
          ] + " Weapon Familiarity",
        )) ||
      (info?.ancestry && feat(info.ancestry + " Weapon Familiarity"));
    const training = (sheet: State) => {
      if (info?.training === "Advanced" && !familiarity) {
        return sheet.build.role === "Fighter" ? rankAt(sheet, w, false) - 1 : 0;
      }
      const simple =
        w.simple ||
        (!!familiarity && info?.training === "Martial") ||
        (info?.ancestry === "Monk" && feat("Monastic Weaponry"));
      return rankAt(sheet, { ...w, simple, label: key }, unarmed);
    };
    const rank = Math.max(
      training(s),
      p.origin?.dual ? training(otherState(s)) : 0,
    );
    const t = animal
      ? {}
      : key === "Beak" && p.heritage === "Dogtooth Tengu"
        ? { deadly: 8 }
        : active(s, "Tiger Menuki · " + item.label)
          ? { ...traits[key], forceful: true, sweep: true }
          : (traits[key] ?? {});
    const canThrow = !unarmed && (w.thrown || (!w.ranged && !!t.range));
    const thrown = canThrow && (w.thrown || !!options.thrown);
    const ranged = w.ranged || thrown;
    const type =
      options.alternate && t.versatile?.includes(options.alternate)
        ? options.alternate
        : w.type;
    const aquatic =
      s.build.edition === "Remaster" && !!active(s, "Aquatic combat");
    const underwater = aquatic && !options.surface;
    const range =
      ranged && t.range
        ? (t.range * (feat("Far Shot") ? 2 : 1)) / (underwater ? 2 : 1)
        : undefined;
    const increment =
      range && options.distance !== undefined
        ? Math.max(1, Math.ceil(options.distance / range))
        : undefined;
    const prey = hunted && (hasClass(s, "Ranger") || feat("Ranger Dedication"));
    const freeRange = prey
      ? hasClass(s, "Ranger") && rank >= 3 && level >= 17
        ? 3
        : 2
      : 1;
    const stance = ranged && !unarmed && active(s, "Point Blank Stance");
    const doubleBarrel = key === "Double-barreled pistol";
    const both = doubleBarrel && !!options.both;
    const repeating = key === "Air repeater";
    const capacity = t.capacity ?? 0;
    const shots = Math.min(
      capacity,
      ("category" in item ? item.shotsLeft : undefined) ?? capacity,
    );
    const reloadLeft = "category" in item ? item.reloadLeft : undefined;
    const nonlethal = !!t.nonlethal && !stone && !(fist && feat("Iron Fists"));
    const powerfulFist =
      hasClass(s, "Monk") ||
      s.progress?.origin?.apprentice?.role === "Monk" ||
      feat("Monk Dedication") ||
      feat("Arcane Fists") ||
      feat("Martial Artist Dedication");
    const twoHands =
      !ranged &&
      !unarmed &&
      (t.jousting
        ? !options.mountedGrip
        : (!!t.twoHand && !!options.twoHands) || twoHandedMelee.has(key));
    const mapCost =
      options.vicious && !ranged && !(twoHands && feat("Furious Focus"))
        ? 2
        : 1;
    const die =
      fist && powerfulFist
        ? 6
        : both
          ? w.die + 2
          : t.twoHand && options.twoHands
            ? t.twoHand
            : t.jousting && options.mountedGrip
              ? 6
              : w.die;
    const fatal = t.fatal
      ? t.fatal + (both ? 2 : 0)
      : options.twoHands
        ? t.fatalAim
        : undefined;
    const sneak =
      hasClass(s, "Rogue") &&
      (w.agile ||
        w.finesse ||
        w.ranged ||
        (!unarmed &&
          (p.path === "Ruffian" || p.origin?.dual?.path === "Ruffian") &&
          die <= (w.simple ? 8 : 6)));
    const spellRank =
      active(s, unarmed ? "Runic Body" : "Runic Weapon · " + item.label)
        ?.value ?? 0;
    const spellTier =
      spellRank >= 9 ? 3 : spellRank >= 6 ? 2 : spellRank ? 1 : 0;
    const live = activeRunes(item);
    const itemLevel = (family: string) =>
      automatic(p, level, family) ??
      live
        ?.map((x) => stockByName.get(x)?.rune)
        .find((r) => r?.family === family)?.tier ??
      0;
    const levelOf = (family: string) =>
      family === "Weapon potency" || family === "Striking"
        ? Math.max(
            spellTier,
            itemLevel(family),
            active(s, "Potency Crystal · " + item.label)?.value ?? 0,
            active(s, "Oil of Potency · " + item.label)?.value ?? 0,
          )
        : itemLevel(family);
    const trained = proficiency(level, rank, p);
    const ability = (a: Attribute) =>
      stats[a] +
      penalties(
        s,
        a,
        "attack",
        undefined,
        p.origin?.automaticBonus ? 0 : levelOf("Weapon potency"),
        unarmed,
      ).total;
    const canStrategize =
      remaster &&
      hasClass(s, "Investigator") &&
      (w.agile ||
        w.finesse ||
        (ranged && !thrown) ||
        (feat("Takedown Expert") && w.group === "Club" && !twoHands));
    const stratagem = canStrategize && !!options.stratagem;
    const attr: Attribute = stratagem
      ? "Int"
      : ranged || (w.finesse && ability("Dex") > ability("Str"))
        ? "Dex"
        : "Str";

    const flurry =
      hunted &&
      hasClass(s, "Ranger") &&
      (p.path === "Flurry" || p.origin?.dual?.path === "Flurry");
    const map = flurry
      ? 3 - Number(w.agile) - Number(level >= 17 && rank >= 3)
      : w.agile
        ? 4
        : 5;
    const strength = stats.Str;
    const thief =
      hasClass(s, "Rogue") &&
      (p.path === "Thief" || p.origin?.dual?.path === "Thief") &&
      !ranged &&
      w.finesse &&
      stats.Dex + penalties(s, "Dex", "damage").total >
        stats.Str + penalties(s, "Str", "damage").total;
    const dmgAttr = thrown || !ranged ? "Str" : null;
    const second = p.origin?.dual;
    let spec = Math.max(
      specialization(role, level, rank, levelOf("Striking")),
      second
        ? specialization(second.role, level, rank, levelOf("Striking"))
        : 0,
    );
    const damageAttr = thief ? "Dex" : dmgAttr || w.propulsive ? "Str" : "Dex";
    if (mutation === 4) spec = Math.max(spec, spec ? 2 * rank : rank);
    const dice = mutation ?? 1 + levelOf("Striking");
    const damage = penalties(s, damageAttr, "damage");
    const attack = penalties(
      s,
      attr,
      "attack",
      undefined,
      p.origin?.automaticBonus ? 0 : levelOf("Weapon potency"),
      unarmed,
    );
    const mods = [
      ...attack.applied,
      ...attack.suppressed,
      ...("category" in item ? gripPenalty(item) : []),
      ...("category" in item && shoddyPenalty(s, item)
        ? [{ source: "Shoddy weapon", value: -2, type: "item" }]
        : []),
    ];
    if (ranged && curseValue(s, "Tempest") >= 2)
      mods.push({ source: "Cursebound", type: "circumstance", value: -2 });
    if (increment && increment > freeRange)
      mods.push({
        source: "Range",
        type: "untyped",
        value: -(increment - 1) * (thrown && feat("Far Throw") ? 1 : 2),
      });
    if (
      t.volley &&
      options.distance !== undefined &&
      options.distance <= t.volley &&
      !stance
    )
      mods.push({ source: "Volley", type: "untyped", value: -2 });
    if (
      underwater &&
      (type === B || type === S) &&
      (ranged || unarmed || !feat("Underwater Marauder"))
    )
      mods.push({ source: "Aquatic combat", type: "circumstance", value: -2 });
    if (t.kickback && strength < 2 && !options.supported)
      mods.push({ source: "Kickback", type: "circumstance", value: -2 });
    if (t.sweep && options.sweep)
      mods.push({ source: "Sweep", type: "circumstance", value: 1 });
    if (t.backswing && options.backswing)
      mods.push({ source: "Backswing", type: "circumstance", value: 1 });
    if (
      options.switchLethality &&
      !(nonlethal && unarmed && powerfulFist) &&
      !(!nonlethal && feat("Takedown Expert"))
    )
      mods.push({
        source: nonlethal ? "Lethal" : "Nonlethal",
        type: "circumstance",
        value: -2,
      });
    if (ranged && active(s, "Buffeted by wind"))
      mods.push({ source: "Storm Arrow", type: "circumstance", value: -2 });
    const attackMods = stack(mods);
    const bonus =
      stats[attr] + trained + levelOf("Weapon potency") + attackMods.total;
    const damageAdjustments = [...damage.applied, ...damage.suppressed];
    const enlarge = !ranged && active(s, "Enlarge");
    if (enlarge)
      damageAdjustments.push({
        source: "Enlarge",
        type: "status",
        value: enlarge.value,
      });
    if (stance && !t.volley && increment === 1)
      damageAdjustments.push({
        source: "Point Blank Stance",
        type: "circumstance",
        value: 2,
      });
    if (t.forceful && options.priorAttacks)
      damageAdjustments.push({
        source: "Forceful",
        type: "circumstance",
        value: dice * Math.min(2, options.priorAttacks),
      });
    if (t.jousting && options.joust)
      damageAdjustments.push({
        source: "Jousting",
        type: "circumstance",
        value: dice,
      });
    const serene = activeDrink(s, "Serene Mutagen");
    if (serene)
      damageAdjustments.push({
        source: serene.label,
        type: "untyped",
        value: -dice,
      });
    const damageMods = stack(damageAdjustments);
    const abilityDamage = dmgAttr
      ? stats[damageAttr]
      : w.propulsive
        ? Math.min(strength, Math.floor(strength / 2))
        : 0;
    const spirit = hasClass(s, "Exemplar");
    const rage =
      remaster &&
      (!ranged || (thrown && feat("Raging Thrower"))) &&
      active(s, "Rage");
    const rageValue = rage && !rage.adjustment ? rage.value : 0;
    const boostedAnimal = animal && rageValue && level >= 7;
    const againstCaster = rageValue > 2 && superstition(s);
    const amount =
      againstCaster && options.witnessedSpell
        ? level >= 15
          ? 16
          : level >= 7
            ? 8
            : 4
        : boostedAnimal
          ? level >= 15
            ? 12
            : 5
          : rageValue;
    const rageBonus = Math.floor(amount / (w.agile ? 2 : 1));
    const mightyRage = rageBonus > 0 && level >= 11 && hasClass(s, "Barbarian");
    const dragonRage = instinct === "Dragon" && rageValue > 2;
    const rageType = dragonRage
      ? options.breath || "dragon breath"
      : instinct === "Spirit" && rageValue > 2
        ? "spirit"
        : undefined;
    const rageDamage = rageBonus * (mightyRage && options.mightyRage ? 2 : 1);
    const damageBase =
      (spirit ? 0 : spec) +
      abilityDamage +
      Number(!!t.kickback) +
      (rageType ? 0 : rageDamage);
    const damageBonus = damageBase + damageMods.total;
    const extraDice =
      options.vicious && !ranged ? (level >= 18 ? 3 : level >= 10 ? 2 : 1) : 0;
    const components = [
      {
        amount:
          (die === 1
            ? String(dice + extraDice)
            : dice + extraDice + "d" + die) +
          (damageBonus === 0
            ? ""
            : (damageBonus > 0 ? " + " : " − ") + Math.abs(damageBonus)),
        type,
      },
    ];
    if (rageType && !(underwater && rageType === "fire"))
      components.push({ amount: String(rageDamage), type: rageType });
    const precise = !!(
      remaster &&
      hasClass(s, "Swashbuckler") &&
      (w.agile || w.finesse) &&
      (!ranged ||
        unarmed ||
        (feat("Flying Blade") && thrown && (increment ?? 1) <= 1))
    );
    const offGuard: typeof components = [];
    if (!options.suppressPrecision) {
      const tier = Math.min(4, Math.floor((level - 1) / 4));
      if (stratagem)
        components.push({ amount: 1 + tier + "d6", type: "precision" });
      if (precise)
        components.push({
          amount: String(2 + tier) + (options.finisher ? "d6" : ""),
          type: "precision",
        });
      if (hasClass(s, "Gunslinger")) {
        if (w.group === "Crossbow")
          components.push({
            amount: level >= 13 ? "3" : "2",
            type: "precision",
          });
        if (w.group === "Firearm" && !repeating)
          components.push({
            amount: level >= 13 ? "1d6" : "1d4",
            type: "precision",
          });
      }
      if (t.backstabber)
        offGuard.push({
          amount: levelOf("Weapon potency") === 3 ? "2" : "1",
          type: "precision",
        });
      if (sneak)
        offGuard.push({
          amount:
            (level >= 17 ? 4 : level >= 11 ? 3 : level >= 5 ? 2 : 1) + "d6",
          type: "precision",
        });
    }
    const flame = unarmed && active(s, "Fiery Body");
    if (flame && !underwater)
      components.push({
        amount: flame.value >= 9 ? "2d4" : "1d4",
        type: "fire",
      });
    if (options.offGuard) components.push(...offGuard);
    if (spirit && spec)
      components.push({ amount: String(spec), type: "spirit" });
    for (const [family, type] of Object.entries(elements))
      if (levelOf(family) && !(underwater && type === "fire"))
        components.push({ amount: "1d6", type });
    const grace =
      feat("Deadly Grace") && !ranged && !unarmed && (w.agile || w.finesse);
    const deadlyDie = t.deadly ?? (grace ? 8 : undefined);
    const deadly = deadlyDie
      ? Math.max(1, dice - 1) * (grace && t.deadly ? 2 : 1) + "d" + deadlyDie
      : undefined;
    const brutal =
      feat("Brutal Critical") &&
      (!ranged || (thrown && feat("Raging Thrower")));
    const criticalBonuses = [
      ...(fatal ? [{ name: "Fatal", amount: "1d" + fatal }] : []),
      ...(deadly ? [{ name: "Deadly", amount: deadly }] : []),
      ...(brutal
        ? [{ name: "Brutal Critical", amount: "1d" + (fatal ?? die) }]
        : []),
    ];
    const criticalComponents = fatal
      ? components.map((part, index) =>
          index
            ? part
            : {
                ...part,
                amount: part.amount.replace(
                  /^\d+d\d+/,
                  dice + extraDice + "d" + fatal,
                ),
              },
        )
      : components;
    const formula = components.map((x) => x.amount).join(" + ");
    return [
      {
        name: animal ? "Animal · " + options.animal : item.label,
        canChooseAnimal,
        againstCaster,
        dragonRage,
        rageType,
        key,
        aquatic,
        underwater,
        traits: t,
        agile: w.agile,
        finesse: w.finesse,
        nonlethal,
        sneak,
        canThrow,
        thrown,
        range,
        increment,
        outOfRange: (increment ?? 0) > 6,
        damageType: w.type,
        capacity,
        shots,
        doubleBarrel,
        both,
        repeating,
        rotate: key === "Pepperbox" && !!reloadLeft && shots > 0,
        scatter: t.scatter ? dice : 0,
        components,
        precise,
        finisher: precise ? options.finisher : undefined,
        offGuard: options.offGuard ? [] : offGuard,
        group: w.group,
        reload: reloadCost(key, w.group),
        reloadLeft,
        ammo:
          key === "Blowgun"
            ? "Blowgun Darts"
            : key === "Bola"
              ? undefined
              : key === "Air repeater"
                ? undefined
                : (
                    {
                      Bow: "Arrows",
                      Crossbow: "Bolts",
                      Firearm: "Firearm rounds",
                      Sling: "Sling bullets",
                    } as Record<string, string>
                  )[w.group],
        attr,
        rank,
        damage: components.map((x) => x.amount + " " + x.type).join(" + "),
        damageTypes: components.map((x) => x.type).join(" + "),
        canStrategize,
        stratagem,
        rageBonus,
        mightyRage,
        mapCost,
        deadly,
        criticalDice: criticalBonuses.map((x) => x.amount).join(" + "),
        criticalLabel: criticalBonuses.map((x) => x.name).join(" + "),
        bleed: brutal
          ? "2d" + (fatal ?? die)
          : key === "Tiger claw"
            ? "1d4"
            : undefined,
        venom: key === "Cobra fang" ? (dice >= 3 ? 2 : 1) : 0,
        arcaneFists: feat("Arcane Fists") && w.group === "Brawling",
        fatal: fatal ? "1d" + fatal : undefined,
        criticalComponents,
        criticalFormula: criticalComponents.map((x) => x.amount).join(" + "),
        formula,
        dice,
        keen:
          !!active(s, "Oil of Keen Edges · " + item.label) ||
          !!live?.includes("Keen"),
        itemIndex: "category" in item ? s.items.indexOf(item) : undefined,
        ranged,
        weapon: !unarmed,
        trained,
        potency: levelOf("Weapon potency"),
        attackMods,
        damageMods,
        damageBase,
        abilityDamage,
        attacks: [bonus, bonus - map, bonus - map * 2],
      },
    ];
  });
}
