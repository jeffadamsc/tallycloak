import { active, currentMaxHP } from "./health.ts";
import { z } from "zod";
import type { State } from "./model.ts";
import type { Diff } from "./market.ts";
export const animals = [
  "Wolf",
  "Bear",
  "Badger",
  "Bird",
  "Cat",
  "Dromaeosaur",
  "Horse",
  "Snake",
  "Ape",
  "Arboreal Sapling",
  "Bat",
  "Boar",
  "Crocodile",
  "Riding Drake",
  "Scorpion",
  "Shark",
] as const;
export const templates = [
  ...animals,
  "Construct",
  "Eidolon",
  "Custom",
] as const;
export const specializations = [
  "Ambusher",
  "Bully",
  "Daredevil",
  "Racer",
  "Tracker",
  "Wrecker",
] as const;
export const meleeTraits = [
  "disarm",
  "grapple",
  "nonlethal",
  "shove",
  "trip",
  "versatile B",
  "versatile P",
  "versatile S",
] as const;
export const energyTypes = ["acid", "cold", "electricity", "fire"] as const;
export const rangedTypes = [
  ...energyTypes,
  "bludgeoning",
  "piercing",
  "slashing",
  "spirit",
  "vitality",
  "void",
] as const;
export const companion = z
  .object({
    name: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .regex(/^[^<>\x00-\x1f]+$/),
    template: z.enum(templates),
    wounds: z.number().int().min(0).max(99999),
    maximum: z.number().int().positive().max(99999),
    growth: z.enum(["Nimble", "Savage"]),
    weaponry: z
      .object({
        attack: z.enum(["Primary", "Secondary"]),
        trait: z.enum(meleeTraits),
      })
      .strict()
      .optional(),
    heart: z
      .object({
        attack: z.enum(["Primary", "Secondary", "Ranged"]),
        type: z.enum(energyTypes),
      })
      .strict()
      .optional(),
    ranged: z.enum(rangedTypes).optional(),
    specialty: z.enum(specializations),
    notes: z.string().max(1200),
  })
  .strict();
export type Pet = z.infer<typeof companion>;
type Template = Pet["template"];
export function petDefaults(template: Template, name: string = template): Pet {
  return {
    template,
    name,
    maximum: 5,
    wounds: 0,
    growth: "Nimble",
    specialty: "Ambusher",
    notes: "",
  };
}
type Attack = [string, number, boolean?, boolean?];
type Base = [
  number,
  number,
  number,
  number,
  number,
  string,
  string,
  Attack[],
  string,
];
const jaws: Attack = ["Jaws", 8],
  claw: Attack = ["Claw", 6, false, true];
const base: Record<Exclude<Template, "Custom" | "Eidolon">, Base> = {
  Ape: [
    8,
    3,
    1,
    2,
    2,
    "25 ft · Climb 25 ft",
    "Intimidation",
    [["Fist", 8]],
    "Frightening Display",
  ],
  "Arboreal Sapling": [
    8,
    3,
    1,
    2,
    2,
    "25 ft",
    "Stealth",
    [["Branch", 8]],
    "Throw Rock",
  ],
  Bat: [
    6,
    2,
    3,
    2,
    1,
    "15 ft · Fly 30 ft",
    "Stealth",
    [
      ["Jaws", 6, true],
      ["Wing", 4, true, true],
    ],
    "Wing Thrash",
  ],
  Boar: [8, 3, 1, 2, 2, "35 ft", "Survival", [["Tusk", 8]], "Boar Charge"],
  Crocodile: [
    6,
    3,
    2,
    2,
    1,
    "20 ft · Swim 25 ft",
    "Stealth",
    [jaws, ["Tail", 6, true]],
    "Death Roll",
  ],
  "Riding Drake": [
    8,
    2,
    1,
    2,
    1,
    "45 ft",
    "Intimidation",
    [jaws, ["Tail", 6]],
    "Fire Breath",
  ],
  Scorpion: [
    6,
    3,
    3,
    1,
    1,
    "30 ft",
    "Stealth",
    [
      ["Stinger", 6],
      ["Pincer", 6, false, true],
    ],
    "Grab and Sting",
  ],
  Shark: [6, 3, 2, 2, 1, "Swim 40 ft", "Stealth", [jaws], "Shred"],
  Bear: [8, 3, 2, 2, 1, "35 ft", "Intimidation", [jaws, claw], "Bear Hug"],
  Badger: [
    8,
    2,
    2,
    2,
    2,
    "25 ft · Burrow 10 ft · Climb 10 ft",
    "Survival",
    [jaws, claw],
    "Badger Rage",
  ],
  Wolf: [6, 2, 3, 2, 1, "40 ft", "Survival", [["Jaws", 8, true]], "Takedown"],
  Cat: [
    4,
    2,
    3,
    1,
    2,
    "35 ft",
    "Stealth",
    [
      ["Jaws", 6, true],
      ["Claw", 4, true, true],
    ],
    "Cat Pounce",
  ],
  Bird: [
    4,
    2,
    3,
    1,
    2,
    "10 ft · Fly 60 ft",
    "Stealth",
    [
      ["Jaws", 6, true],
      ["Talon", 4, true, true],
    ],
    "Flyby Attack",
  ],
  Dromaeosaur: [
    6,
    2,
    3,
    2,
    1,
    "50 ft",
    "Stealth",
    [
      ["Jaws", 8, true],
      ["Talon", 6, true, true],
    ],
    "Darting Attack",
  ],
  Horse: [
    8,
    3,
    2,
    2,
    1,
    "40 ft",
    "Survival",
    [["Hoof", 6, false, true]],
    "Gallop",
  ],
  Snake: [
    6,
    3,
    3,
    1,
    1,
    "20 ft · Climb 20 ft · Swim 20 ft",
    "Stealth",
    [["Jaws", 8, true]],
    "Constrict",
  ],
  Construct: [
    10,
    3,
    3,
    2,
    1,
    "25 ft",
    "",
    [
      ["Fist", 8],
      ["Secondary", 6, true, true],
    ],
    "",
  ],
};
// Source ID and the Support effect in the companion's reach. Replace # with the current number of support dice.
const benefits: Record<(typeof animals)[number], [number, string]> = {
  Ape: [66, "Your damaging hit inflicts frightened 1."],
  "Arboreal Sapling": [
    67,
    "After your damaging hit, the foe treats the next square it enters as difficult terrain.",
  ],
  Badger: [
    68,
    "Your damaging hit prevents Steps until the foe changes position, unless it can Step into difficult terrain.",
  ],
  Bat: [69, "A foe damaged by your Strike takes −1 circumstance to attacks."],
  Bear: [70, "Each of your Strike hits adds #d8 slashing from the bear."],
  Bird: [
    71,
    "A damaging Strike adds #d4 persistent bleed. The foe is dazzled until it stops bleeding.",
  ],
  Boar: [72, "Your damaging Strike adds #d6 persistent bleed."],
  Cat: [
    73,
    "A foe damaged by your Strike becomes off-guard through the end of your next turn.",
  ],
  Crocodile: [
    74,
    "After your damaging Strike, latch onto one foe and follow it through your next turn. Release before biting.",
  ],
  Dromaeosaur: [
    75,
    "On each attack, count the raptor in its own square or an empty one within 10 feet for flanking.",
  ],
  Horse: [
    76,
    "While mounted, move at least 10 feet immediately before a melee Strike for +2 circumstance damage per weapon die. With jousting, raise that bonus by 2 per die instead.",
  ],
  "Riding Drake": [
    77,
    "While mounted, each of your Strike hits adds #d4 fire.",
  ],
  Scorpion: [78, "Your damaging Strike adds #d6 persistent poison."],
  Shark: [
    79,
    "Your slashing or piercing Strike damage adds #d8 slashing from the shark.",
  ],
  Snake: [
    80,
    "Threatened foes of your level or lower cannot react to your actions.",
  ],
  Wolf: [
    81,
    "Your damaging Strike gives −5 feet status to Speeds for a minute, or −10 on a critical hit.",
  ],
};
const has = (s: State, name: string) =>
  s.progress?.feats.some((f) => f.label === name);
export function grantedTemplate(s: State): Template | undefined {
  if (has(s, "Cavalier Dedication")) return "Horse";
  if (has(s, "Beastmaster Dedication")) return "Wolf";
  if (has(s, "Animal Companion") || has(s, "Faithful Steed"))
    return has(s, "Faithful Steed") ? "Horse" : "Wolf";
  if (
    (s.build.role === "Inventor" && s.progress?.path === "Construct") ||
    (s.progress?.origin?.dual?.role === "Inventor" &&
      s.progress.origin.dual.path === "Construct")
  )
    return "Construct";
}
const animal = (t: Template) => animals.some((x) => x === t);
export function companions(s: State) {
  const list = [...(s.companions ?? [])];
  const t = grantedTemplate(s);
  if (
    t &&
    !list.some((x) => t === x.template || (animal(t) && animal(x.template)))
  )
    list.unshift(petDefaults(t));
  if (
    (s.build.role === "Summoner" ||
      s.progress?.origin?.dual?.role === "Summoner" ||
      has(s, "Summoner Dedication")) &&
    !list.some((x) => x.template === "Eidolon")
  )
    list.push(
      petDefaults(
        "Eidolon",
        (s.progress?.origin?.dual?.role === "Summoner"
          ? s.progress.origin.dual.path
          : s.progress?.path || "Summoner") + " eidolon",
      ),
    );
  return list;
}
type Sheet = {
  stage: string;
  hp: number;
  max: number;
  ac?: number;
  gear?: string[];
  barding?: string;
  evolutions?: string[];
  speed?: string;
  attributes?: Record<string, number>;
  maneuver?: string;
  support?: string;
  source?: string;
  checks: Record<string, number>;
  attacks: { label: string; damage: string; bonus: number; step: number }[];
};
export function eidolonChoices(s: State) {
  return {
    weaponry: !!has(s, "Advanced Weaponry"),
    heart: !!has(s, "Energy Heart"),
    ranged: !!has(s, "Ranged Combatant"),
  };
}
export function eidolonStrike(s: State, agile: boolean, dice: number) {
  return {
    penalty: Math.min(2, s.turn?.attacks ?? 0) * (agile ? 4 : 5),
    boost: active(s, "Boost Eidolon") ? 2 * Math.min(4, dice) : 0,
  };
}
function evolutions(s: State, pet: Pet) {
  const choices = eidolonChoices(s);
  const list: string[] = [];
  if (choices.weaponry)
    list.push(
      "Advanced Weaponry · " +
        (pet.weaponry
          ? pet.weaponry.attack + " gains " + pet.weaponry.trait
          : "Choose attack and trait"),
    );
  if (choices.heart)
    list.push(
      "Energy Heart · " +
        (pet.heart
          ? pet.heart.attack +
            " deals " +
            pet.heart.type +
            " · resistance " +
            Math.max(1, Math.floor(s.build.level / 2))
          : "Choose attack and energy type"),
    );
  if (choices.ranged)
    list.push(
      "Ranged Combatant · 1d4 " +
        (pet.heart?.attack === "Ranged" && choices.heart
          ? pet.heart.type
          : (pet.ranged ?? "(choose damage type)")) +
        " · 30 ft · magical, propulsive",
    );
  return list;
}
export function sheet(s: State, pet: Pet): Sheet {
  const t = pet.template,
    level = s.build.level;
  if (t === "Eidolon")
    return {
      stage: "Eidolon · shared HP",
      evolutions: evolutions(s, pet),
      max: currentMaxHP(s),
      hp: s.hp,
      attacks: [],
      checks: {},
    };
  if (t === "Custom")
    return {
      stage: "Custom",
      max: pet.maximum,
      hp: Math.max(0, pet.maximum - pet.wounds),
      attacks: [],
      checks: {},
    };
  const construct = t === "Construct";
  const mature =
    (!construct &&
      !!(
        has(s, "Mature Beastmaster Companion") || has(s, "Impressive Mount")
      )) ||
    !!has(
      s,
      construct ? "Advanced Construct Companion" : "Mature Animal Companion",
    );
  const advanced =
    mature &&
    (!!has(
      s,
      construct ? "Incredible Construct Companion" : "Incredible Companion",
    ) ||
      (!construct &&
        !!(
          has(s, "Incredible Beastmaster Companion") ||
          has(s, "Incredible Mount")
        )));
  const final =
    advanced &&
    (!!has(s, construct ? "Paragon Companion" : "Specialized Companion") ||
      (!construct &&
        !!(
          has(s, "Specialized Beastmaster Companion") ||
          has(s, "Specialized Mount")
        )));
  const spec = final && !construct ? pet.specialty : undefined;
  const [ancestry, str, dex, con, wis, speed, skill, attacks, maneuver] =
    base[t];
  const growth =
    Number(mature) +
    Number(advanced) +
    (construct ? Number(advanced) + Number(final) : 0);
  const nimble = advanced && !construct && pet.growth === "Nimble",
    savage = advanced && !construct && !nimble;
  const Str =
      str +
      growth +
      Number(savage) +
      Number(spec === "Bully" || spec === "Wrecker"),
    Dex =
      dex +
      growth +
      Number(nimble) +
      Number(!!spec) +
      Number(spec === "Ambusher" || spec === "Daredevil"),
    Con = con + growth + Number(spec === "Racer"),
    Wis = wis + growth + Number(spec === "Tracker"),
    Cha = (t === "Riding Drake" ? 2 : 0) + (spec === "Bully" ? 3 : 0);
  const max = ancestry + level * (6 + Con);
  const rank = (n: number) =>
    2 * n + (s.progress?.origin?.withoutLevel ? 0 : level);
  const prof = rank(final ? 3 : mature ? 2 : 1),
    attack = rank(final ? 2 : 1),
    dice = final ? 3 : mature ? 2 : 1;
  const extra = (advanced ? (savage ? 3 : 2) : 0) * (final ? 2 : 1);
  const stage = construct
    ? final
      ? "Paragon"
      : advanced
        ? "Incredible"
        : mature
          ? "Advanced"
          : "Prototype"
    : advanced
      ? pet.growth
      : mature
        ? "Mature"
        : "Young";
  const checks: Record<string, number> = {
    Perception: Wis + prof,
    Fortitude: Con + (spec === "Racer" ? rank(4) : prof),
    Reflex: Dex + prof,
    Will: Wis + prof,
    Acrobatics:
      Dex +
      rank(
        (final && construct) || spec === "Daredevil"
          ? 3
          : nimble || (construct && advanced)
            ? 2
            : 1,
      ),
    Athletics:
      Str +
      rank(
        (final && construct) || spec === "Wrecker"
          ? 3
          : 1 +
              Number(savage || (construct && advanced)) +
              Number(spec === "Bully"),
      ),
  };
  for (const [key, ability, pick] of [
    ["Intimidation", Cha, "Bully"],
    ["Stealth", Dex, "Ambusher"],
    ["Survival", Wis, "Tracker"],
  ] as const) {
    const n = Number(key === skill) + Number(mature) + Number(spec === pick);
    if (n) checks[key] = ability + rank(n);
  }
  const gear = s.items.filter(
    (item) => item.location === "Companion" && item.quantity,
  );
  const armor = gear.filter(
    (item) =>
      !item.broken &&
      /^Barding \((Light|Heavy);/.test(item.stockId ?? item.label),
  );
  const barding =
    !construct && armor.length === 1
      ? (armor[0].stockId ?? armor[0].label)
      : undefined;
  const heavy = barding?.startsWith("Barding (Heavy");
  const sufficient = Str >= (heavy ? 5 : 3);
  const penalty = barding && !sufficient ? (heavy ? 3 : 1) : 0;
  const reduction = barding ? (heavy ? 10 : 5) - (sufficient ? 5 : 0) : 0;
  for (const key of ["Acrobatics", "Athletics", "Stealth"])
    if (checks[key] !== undefined) checks[key] -= penalty;
  return {
    gear: gear.map((item) => item.quantity + " × " + item.label),
    barding,
    stage: [stage, t, spec].filter(Boolean).join(" · "),
    hp: Math.max(0, max - pet.wounds),
    max,
    speed:
      speed.replace(
        /(\d+) ft/g,
        (_, n) => Math.max(5, Number(n) - reduction) + " ft",
      ) + (spec === "Racer" ? " · +10 ft to one Speed" : ""),
    maneuver: advanced ? maneuver : undefined,
    ...(!construct
      ? {
          support: benefits[t][1].replace("#", advanced ? "2" : "1"),
          source: "https://2e.aonprd.com/Companions.aspx?ID=" + benefits[t][0],
        }
      : {}),
    ac: barding
      ? 10 + rank(1) + Math.min(Dex, heavy ? 3 : 5) + (heavy ? 3 : 1)
      : 10 +
        Dex +
        rank(
          spec === "Ambusher" || spec === "Daredevil" || (final && construct)
            ? 2
            : 1,
        ),
    attributes: { Str, Dex, Con, Int: spec ? -2 : -4, Wis, Cha },
    checks,
    attacks: attacks.map(([label, die, finesse, agile]) => ({
      label,
      damage:
        dice +
        "d" +
        die +
        " + " +
        (Str + extra) +
        (t === "Scorpion" && label === "Stinger"
          ? " + " + (final ? 2 : 1) + "d4 poison"
          : ""),
      bonus: attack + (finesse ? Math.max(Str, Dex) : Str),
      step: agile ? 4 : 5,
    })),
  };
}
export function updatePet(
  s: State,
  index: number,
  data: Pet | null,
  diff: Diff,
  warnings: string[],
) {
  const list = companions(s),
    old = list[index];
  if (index > list.length || (!old && !data))
    throw new Error("Unknown companion.");
  if (
    (old?.template === "Eidolon" && data?.template !== "Eidolon") ||
    (old &&
      grantedTemplate(s) &&
      (animal(old.template) || old.template === "Construct") &&
      (!data ||
        animal(old.template) !== animal(data.template) ||
        data.template === "Custom" ||
        data.template === "Eidolon"))
  )
    throw new Error("Change the source of this companion in the build.");
  if (data) {
    const choices = eidolonChoices(s);
    if (
      (data.weaponry && !choices.weaponry) ||
      (data.ranged && !choices.ranged) ||
      (data.heart &&
        (!choices.heart ||
          (data.heart.attack === "Ranged" && !choices.ranged))) ||
      (data.template !== "Eidolon" &&
        (data.weaponry || data.ranged || data.heart))
    )
      throw Error("Choose an evolution granted to your eidolon.");
    if (
      data.template === "Eidolon" &&
      (old?.template !== "Eidolon" || data.wounds)
    )
      throw new Error("Use the summoner's shared HP.");
    if (
      data.template !== "Eidolon" &&
      data.template !== "Custom" &&
      list.some(
        (x, i) => i !== index && !["Custom", "Eidolon"].includes(x.template),
      )
    )
      throw new Error("Use one active animal or construct companion.");
    if (data.wounds > sheet(s, data).max)
      throw new Error("Check companion HP.");
    if (!old) warnings.push("Confirm companion access with the GM.");
    list[index] = data;
  } else list.splice(index, 1);
  diff("Companion", old?.name, data?.name);
  const a = old && sheet(s, old),
    b = data && sheet(s, data);
  diff("Form", a?.stage, b?.stage);
  diff("Evolutions", a?.evolutions?.join(", "), b?.evolutions?.join(", "));
  diff("HP", a && a.hp + " / " + a.max, b && b.hp + " / " + b.max);
  diff(
    "Training",
    old && old.growth + " · " + old.specialty,
    data && data.growth + " · " + data.specialty,
  );
  diff("Notes", old?.notes, data?.notes);
  s.companions = list;
  return data ? "Updated " + data.name : "Removed " + old.name;
}
export function reconcilePets(
  s: State,
  previous: State,
  diff: Diff,
  warnings: string[],
) {
  const old = companions(previous),
    next = companions(s);
  if (grantedTemplate(previous) && !grantedTemplate(s) && s.companions?.length)
    warnings.push("Check retained companions after changing the build.");
  for (const x of next) {
    const a = old.find((p) => p.name === x.name);
    if (x.template === "Eidolon") continue;
    const before = a && sheet(previous, a),
      after = sheet(s, x);
    if (before?.hp === 0 && after.hp && s.companions?.includes(x))
      x.wounds = after.max;
    diff(x.name + " · maximum HP", before?.max, after.max);
    diff(x.name + " · growth", before?.stage, after.stage);
  }
}
// Individual ability IDs from Player Core and Player Core 2.
export const forms = new Map<
  string,
  { id: number; cost: number; grants: string; special: string }
>([
  [
    "Aeon Wyrd",
    {
      id: 34,
      cost: 3,
      grants: "Construct, Flier",
      special: "Aeon Stone Reservoir, Can't Walk, Crystalline",
    },
  ],
  [
    "Fey Dragonet",
    {
      id: 35,
      cost: 5,
      grants: "Darkvision, Flier, Manual Dexterity, Speech, Touch Telepathy",
      special: "Euphoric Breath",
    },
  ],
  [
    "Homunculus",
    {
      id: 36,
      cost: 6,
      grants: "Construct, Darkvision, Manual Dexterity, Poison Reservoir",
      special: "Blood Link, Porter",
    },
  ],
  [
    "Imp",
    {
      id: 37,
      cost: 7,
      grants:
        "Darkvision, Flier, Manual Dexterity, Resistance (poison), Skilled (Deception), Speech, Touch Telepathy",
      special: "Fiendish Temptation, Imp Invisibility",
    },
  ],
  [
    "Pipefox",
    {
      id: 38,
      cost: 5,
      grants:
        "Climber, Darkvision, Second Opinion, Skilled (choose a skill), Speech",
      special: "Scholarly Linguist",
    },
  ],
  ["Poppet", { id: 39, cost: 1, grants: "Construct", special: "Flammable" }],
  [
    "Spellslime",
    {
      id: 40,
      cost: 4,
      grants: "Climber, Darkvision, Tough",
      special: "Magic Scent, Ooze Defense, Slime Rejuvenation",
    },
  ],
]);
export const abilityRules = new Map<string, { id: number; master: boolean }>([
  ["Absorb Familiar", { id: 129, master: true }],
  ["Accompanist", { id: 108, master: false }],
  ["Amphibious", { id: 139, master: false }],
  ["Burrower", { id: 140, master: false }],
  ["Cantrip Connection", { id: 130, master: true }],
  ["Climber", { id: 141, master: false }],
  ["Construct", { id: 109, master: false }],
  ["Damage Avoidance", { id: 110, master: false }],
  ["Darkvision", { id: 142, master: false }],
  ["Dragon", { id: 111, master: false }],
  ["Echolocation", { id: 143, master: false }],
  ["Elemental", { id: 112, master: false }],
  ["Familiar Focus", { id: 131, master: true }],
  ["Fast Movement", { id: 144, master: false }],
  ["Flier", { id: 145, master: false }],
  ["Focused Rejuvenation", { id: 113, master: false }],
  ["Fungus", { id: 114, master: false }],
  ["Independent", { id: 115, master: false }],
  ["Innate Surge", { id: 132, master: true }],
  ["Kinspeech", { id: 116, master: false }],
  ["Lifelink", { id: 133, master: true }],
  ["Major Resistance", { id: 117, master: false }],
  ["Manual Dexterity", { id: 146, master: false }],
  ["Master's Form", { id: 118, master: false }],
  ["Partner in Crime", { id: 119, master: false }],
  ["Plant", { id: 120, master: false }],
  ["Plant Form", { id: 121, master: false }],
  ["Recall Familiar", { id: 134, master: true }],
  ["Resistance", { id: 122, master: false }],
  ["Restorative Familiar", { id: 135, master: true }],
  ["Scent", { id: 147, master: false }],
  ["Share Senses", { id: 136, master: true }],
  ["Skilled", { id: 123, master: false }],
  ["Speech", { id: 124, master: false }],
  ["Spell Battery", { id: 137, master: true }],
  ["Spell Delivery", { id: 138, master: true }],
  ["Spellcasting", { id: 125, master: false }],
  ["Toolbearer", { id: 126, master: false }],
  ["Touch Telepathy", { id: 127, master: false }],
  ["Tough", { id: 148, master: false }],
  ["Valet", { id: 128, master: false }],
  ["Aeon Stone Reservoir", { id: 154, master: false }],
  ["Blood Link", { id: 159, master: false }],
  ["Can't Walk", { id: 155, master: false }],
  ["Crystalline", { id: 156, master: false }],
  ["Euphoric Breath", { id: 157, master: false }],
  ["Extra Alchemy", { id: 152, master: true }],
  ["Extra Vial", { id: 153, master: true }],
  ["Fiendish Temptation", { id: 161, master: false }],
  ["Flammable", { id: 163, master: false }],
  ["Imp Invisibility", { id: 160, master: false }],
  ["Item Delivery", { id: 149, master: false }],
  ["Magic Scent", { id: 164, master: false }],
  ["Ooze Defense", { id: 165, master: false }],
  ["Poison Reservoir", { id: 150, master: false }],
  ["Porter", { id: 158, master: false }],
  ["Scholarly Linguist", { id: 162, master: false }],
  ["Second Opinion", { id: 151, master: false }],
  ["Slime Rejuvenation", { id: 166, master: false }],
]);
const specialAbilities = new Set(
  [...forms.values()].flatMap((x) => abilitiesOf(x.special)),
);
export const abilityOptions = [...abilityRules.keys()].filter(
  (name) => !specialAbilities.has(name),
);
export function familiarLoad(
  s: State,
  f: { form?: string; abilities: string },
) {
  const form = f.form ? forms.get(f.form) : undefined;
  const cost = form
    ? Math.max(0, form.cost - (has(s, "Improved Familiar") ? 2 : 0))
    : 0;
  const grants = abilitiesOf(form?.grants ?? "");
  const chosen = abilitiesOf(f.abilities);
  const names = [...grants, ...chosen];
  return { form, used: cost + chosen.length, names, grants, cost };
}
export function abilitiesOf(text: string) {
  return text
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export function familiarStats(s: State) {
  const level = s.build.level,
    p = s.progress,
    other = p?.origin?.dual,
    role = other?.role === "Witch" ? other.role : s.build.role;
  const score =
    p?.attributes[
      role === "Magus" ? "Int" : other?.role === role ? other.key : p.key
    ] ?? 0;
  const base =
    role === "Witch" ? 3 + [6, 12, 18].filter((n) => level >= n).length : 2;
  const thesis =
    p?.origin?.thesis === "Improved Familiar Attunement"
      ? 1 + [6, 12, 18].filter((n) => level >= n).length
      : 0;
  return {
    limit: base + thesis + (has(s, "Enhanced Familiar") ? 2 : 0),
    check: (p?.origin?.withoutLevel ? 0 : level) + Math.max(3, score),
  };
}
