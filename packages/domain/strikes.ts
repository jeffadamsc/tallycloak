import { otherState, hasClass } from "./dual.ts";
import { automatic } from "./variants.ts";
import { stockByName, elements } from "../content/gear.ts";
import { proficiency } from "./builder.ts";
import { penalties } from "./engine.ts";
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
add("Brawling", 4, B, "Fist", "saf");
add("Brawling", 6, P, "Horns", "s");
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
add("Flail", 6, B, "Morningstar", "s");
add("Flail", 6, B, "Flail");
add("Flail", 10, B, "War flail");
add("Flail", 4, S, "Whip", "f");
add("Knife", 4, S, "Sickle", "saf");
add("Spear", 6, P, "Spear", "s");
add("Spear", 8, P, "Longspear", "s");
add("Spear", 8, P, "Lance/Trident");
add("Spear", 6, P, "Javelin", "srt");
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
add("Firearm", 4, P, "Flintlock pistol/Air repeater", "sr");
add("Firearm", 6, P, "Flintlock musket/Hand cannon", "sr");
add("Firearm", 6, P, "Dueling pistol/Pepperbox/Double-barreled pistol", "r");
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
export const groups = [
  ...new Set([...weapons.values()].map((w) => w.group)),
].sort();
function rankAt(s: State, w: Weapon, fist: boolean) {
  const { role, level } = s.build;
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
export function ammoOptions(s: State, type?: string) {
  return s.items.flatMap((item, index) =>
    item.quantity > 0 &&
    item.location !== "Storage" &&
    type &&
    item.category === "Ammunition" &&
    (item.stockId ?? item.label).toLowerCase() === type.toLowerCase()
      ? [{ item, index }]
      : [],
  );
}
export function strikes(s: State, hunted = false) {
  const p = s.progress;
  if (!p) return [];
  const { level, role } = s.build;
  const stats = p.attributes;
  const wraps = s.items.find(
    (x) =>
      x.equipped &&
      x.invested &&
      x.stockId?.startsWith("Handwraps of mighty blows"),
  )?.stockId;
  const entries = s.items.filter(
    (item) =>
      item.quantity &&
      item.equipped &&
      (item.category === "Weapons" || item.category === "Staves"),
  );
  return [
    ...entries,
    ...["Fist", ...(p.heritage === "Hungerseed" ? ["Horns"] : [])].map(
      (label) => ({
        label,
        stockId: label,
        runes: wraps
          ? [
              "Weapon potency +1",
              ...(wraps.includes("striking") ? ["Striking"] : []),
            ]
          : [],
      }),
    ),
  ].flatMap((item) => {
    const key = item.stockId ?? item.label,
      w = weapons.get(
        "category" in item && item.category === "Staves" ? "Staff" : key,
      );
    if (!w) return [];
    const fist = key === "Fist",
      rank = Math.max(
        rankAt(s, w, fist || key === "Horns"),
        p.origin?.dual ? rankAt(otherState(s), w, fist || key === "Horns") : 0,
      );
    const levelOf = (family: string) =>
      automatic(p, level, family) ??
      item.runes
        ?.map((x) => stockByName.get(x)?.rune)
        .find((r) => r?.family === family)?.tier ??
      0;
    const trained = proficiency(level, rank, p);
    const ability = (a: Attribute) =>
      stats[a] +
      penalties(
        s,
        a,
        "attack",
        undefined,
        p.origin?.automaticBonus ? 0 : levelOf("Weapon potency"),
      ).total;
    const attr: Attribute =
      w.ranged || (w.finesse && ability("Dex") > ability("Str"))
        ? "Dex"
        : "Str";
    const bonus = ability(attr) + trained + levelOf("Weapon potency");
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
      !w.ranged &&
      w.finesse &&
      stats.Dex + penalties(s, "Dex", "damage").total >
        stats.Str + penalties(s, "Str", "damage").total;
    const dmgAttr = w.thrown || !w.ranged ? "Str" : null;
    function specialization(role: string) {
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
      const rune = levelOf("Striking");
      const surge =
        role === "Runesmith" && level >= 7 && rune
          ? (rune + 1) * (level >= 15 ? 2 : 1)
          : 0;
      const spec =
        role === "Runesmith"
          ? surge
          : rank >= 2 && level >= specLevel
            ? rank *
              ((specLevel === 7 && level >= 15) ||
              (specLevel === 11 && level >= 17)
                ? 2
                : 1)
            : 0;
      return spec;
    }
    const second = p.origin?.dual;
    const spec = Math.max(
      specialization(role),
      second ? specialization(second.role) : 0,
    );
    const damageAttr = thief ? "Dex" : dmgAttr || w.propulsive ? "Str" : "Dex";
    const damageMods = penalties(s, damageAttr, "damage");
    const attackMods = penalties(
      s,
      attr,
      "attack",
      undefined,
      p.origin?.automaticBonus ? 0 : levelOf("Weapon potency"),
    );
    const abilityDamage = dmgAttr
      ? stats[damageAttr]
      : w.propulsive
        ? Math.min(strength, Math.floor(strength / 2))
        : 0;
    const damageBase = (role === "Exemplar" ? 0 : spec) + abilityDamage;
    const damageBonus = damageBase + damageMods.total;
    const die = fist && hasClass(s, "Monk") ? 6 : w.die;
    const dice = 1 + levelOf("Striking");
    const components = [
      {
        amount:
          dice +
          "d" +
          die +
          (damageBonus === 0
            ? ""
            : (damageBonus > 0 ? " + " : " − ") + Math.abs(damageBonus)),
        type: w.type,
      },
    ];
    if (hasClass(s, "Gunslinger")) {
      if (w.group === "Crossbow")
        components.push({ amount: "2", type: "precision" });
      if (w.group === "Firearm" && key !== "Air repeater")
        components.push({ amount: "1d4", type: "precision" });
    } else if (role === "Exemplar" && spec)
      components.push({ amount: String(spec), type: "spirit" });
    for (const [family, type] of Object.entries(elements))
      if (levelOf(family)) components.push({ amount: "1d6", type });
    return [
      {
        name: item.label,
        group: w.group,
        ammo:
          key === "Air repeater"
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
        // All four catalog bows have deadly d10. Greater and major striking
        // increase its dice count. This damage is added after doubling.
        deadly: w.group === "Bow" ? Math.max(1, dice - 1) + "d10" : undefined,
        formula: components.map((x) => x.amount).join(" + "),
        dice,
        itemIndex: "category" in item ? s.items.indexOf(item) : undefined,
        ranged: w.ranged,
        weapon: !fist && key !== "Horns",
        trained,
        potency: levelOf("Weapon potency"),
        attackMods,
        damageMods,
        damageBase,
        attacks: [bonus, bonus - map, bonus - map * 2],
      },
    ];
  });
}
