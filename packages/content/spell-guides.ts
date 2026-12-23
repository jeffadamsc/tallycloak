import {
  maneuvers,
  maneuverNamed,
  maneuverGuide,
  type Maneuver,
} from "./maneuvers.ts";
import { spellEvents, spellEvent } from "./spell-events.ts";
import { summonLimit } from "./spell-resolutions.ts";
import { spellDuration } from "./spell-durations.ts";
import { grantOutcome, grantVariants, grantedByName } from "./spell-grants.ts";
import { coreOutcome } from "./core-outcomes.ts";
import { spellRules } from "./spell-rules.ts";
import { bySpellName, eldritchLance } from "./spells.ts";
import type { Degree } from "../domain/dice.ts";
import type { Op } from "../domain/model.ts";

export const saves = ["Fortitude", "Reflex", "Will"] as const;
export type Save = (typeof saves)[number];
export type Defense = Save | "AC" | "None";
export type Effect = Omit<Extract<Op, { kind: "condition" }>, "kind">;
export function effect(label: string, value = 1, seconds = 0): Effect {
  return { label, value, seconds };
}

function spellAtRank(key: string, rank: number) {
  const spell = bySpellName.get(key);
  if (
    spell &&
    Number.isInteger(rank) &&
    rank >= Math.max(1, spell.rank) &&
    rank <= 10
  )
    return spell;
}

// Apply only to a confirmed recipient. A named timer without a modifier
// tracks expiry; its conditional benefits still need the spell's prompt.
export function spellSelfEffect(
  name: string,
  rank: number,
): Effect | undefined {
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  const spell = spellAtRank(key, rank);
  if (!spell) return;
  const timed = (seconds: number) => effect(spell.label, 1, seconds);
  const status = (target: string, amount: number, seconds = 60): Effect => ({
    ...timed(seconds),
    adjustment: { targets: [target], type: "status", amount },
  });
  switch (key) {
    case "river carving mountains":
      return status("Speed", 10);
    case "lifelink surge":
      return { ...effect("Fast Healing", 2 * rank, 24), origin: spell.label };
    case "momentary recovery":
      return effect("Slowed", 1, 12);
    case "ghostly shift":
    case "thermal stasis":
      return effect(spell.label, rank, spellDuration(key, rank));
    case "lock":
      if (rank >= 2) return { ...timed(0), sourceRank: rank };
      break;
    case "item facade":
      if (rank >= 3) return { ...timed(0), sourceRank: rank };
      break;
    case "peaceful rest":
      if (rank >= 5) return { ...timed(0), sourceRank: rank };
      break;
    case "invisible item":
      if (rank >= 7) return { ...timed(0), sourceRank: rank };
      break;
    case "nature's bounty":
      return timed(60);
    case "warp step":
      return status("Speed", 5, 6);
    case "life-giving form":
      return effect(spell.label, rank, 60);
    case "sanctuary":
    case "life link":
      return timed(60);
    case "spirit link":
      return timed(600);
    case "disperse into air":
    case "ancestral memories":
      return timed(6);
    case "interdisciplinary incantation":
      return timed(12);
    case "one with plants":
    case "one with stone":
      return timed(600);
    case "agile feet":
      return status("Speed", 5, 6);
    case "lucky break":
      return effect("Lucky Break immunity", 1, 600);
    case "read fate":
      return effect("Read Fate immunity", 1, 86400);
    case "fatal aria":
      return effect("Fatal Aria immunity", 1, 60);
    case "shields of the spirit":
      return status("AC", 1, 6);
    case "illusory object":
      return timed(rank >= 5 ? 0 : rank >= 2 ? 3600 : 600);
    case "illusory scene":
      return timed(rank >= 8 ? 0 : 3600);
    case "everlight":
    case "embed message":
    case "seize soul":
    case "wild winds stance":
    case "clinging shadows stance":
      return timed(0);
    case "tailwind":
      return status("Speed", 10, rank >= 2 ? 28800 : 3600);
    case "blur":
      return effect("Concealed", 1, 60);
    case "life boost":
      return { ...effect("Fast Healing", rank * 2, 24), origin: spell.label };
    case "malignant sustenance":
      return {
        ...effect("Fast Healing", rank * 2 - 1, 60),
        origin: spell.label,
      };
    case "protective wards":
    case "magic hide":
      return status("AC", 1);
    case "protection":
      return {
        ...timed(60),
        adjustment: { type: "status", amount: 1, targets: ["AC", "Saves"] },
      };
    case "song of strength":
      return status("Athletics", 1, 6);
    case "stoke the heart":
      return status("damage", 2 + Math.floor((rank - 1) / 2));
    case "athletic rush":
      return status("Speed", 10, 6);
    case "triple time":
      return status("Speed", 10, 6);
    case "competitive edge":
      return {
        ...timed(60),
        adjustment: {
          type: "status",
          amount: rank >= 7 ? 2 : 1,
          targets: ["Skills", "Attacks"],
        },
      };
    case "invisibility cloak":
    case "shared invisibility":
    case "fey disappearance":
      return {
        ...effect("Invisible", 1, spellDuration(key, rank)),
        origin: spell.label,
      };
    case "dirge of doom":
      return { ...effect("Frightened", 1, 6), origin: spell.label };
    case "false vitality":
    case "zealous conviction":
    case "fire shield":
    case "armor of bones":
    case "unusual anatomy":
    case "protector's sphere":
    case "healer's blessing":
    case "flaming fusillade":
    case "vital beacon":
    case "hymn of healing":
      return effect(spell.label, rank, spellDuration(key, rank));
    case "courageous anthem":
      return {
        ...timed(6),
        adjustment: {
          targets: ["Attacks", "damage"],
          type: "status",
          amount: 1,
        },
      };
    case "rallying anthem":
      return {
        ...timed(6),
        adjustment: { targets: ["AC", "Saves"], type: "status", amount: 1 },
      };
    case "bless":
      return status("Attacks", 1);
    case "fleet step":
      return status("Speed", 30);
    case "moon frenzy":
      return { ...status("Speed", 10), value: rank };
    case "foresight":
      return status("Initiative", 2, 3600);
    case "enlarge":
      return effect("Clumsy", 1, 300);
    case "regenerate":
      return effect("Regeneration", rank >= 9 ? 20 : 15, 60);
    case "invisibility":
      return effect("Invisible", 1, rank >= 4 ? 60 : 600);
    case "disappearance":
      return effect("Invisible", 1, 600);
    case "jump":
      return rank >= 3 ? timed(60) : undefined;
    case "fly":
      return timed(rank >= 7 ? 3600 : 300);
    case "water walk":
      return timed(rank >= 4 ? 3600 : 600);
    case "see the unseen":
      return timed(rank >= 5 ? 28800 : 600);
    case "indestructibility":
    case "sure strike":
      return timed(6);
    case "silence":
      return timed(60);
    case "runic body":
      return effect(spell.label, rank, 60);
    case "mirror image":
      return effect(spell.label, 3, 60);
    case "translocate":
      return rank >= 5 ? effect("Translocate immunity", 1, 3600) : undefined;
    case "mystic armor":
    case "energy aegis":
      return effect(spell.label, rank);
    case "fiery body":
    case "flicker":
    case "dinosaur form":
    case "sacred form":
    case "dragon form":
    case "animal form":
    case "insect form":
    case "aerial form":
    case "elemental form":
    case "plant form":
    case "monstrosity form":
    case "metamorphosis":
    case "avatar":
    case "nature incarnate":
    case "primal herd":
      return effect(spell.label, rank, 60);
    case "pest form":
    case "humanoid form":
    case "oaken resilience":
      return effect(spell.label, rank, 600);
    case "resist energy":
    case "unfettered movement":
    case "truesight":
      return timed(600);
    case "mountain resilience":
      return effect(spell.label, rank, 1200);
    case "illusory disguise":
    case "speak with animals":
      return timed(3600);
  }
  const seconds = spellDuration(key, rank);
  if (seconds !== undefined) return timed(seconds);
}
export type SpellGuide = {
  defense: Defense;
  basic?: boolean;
  maneuver?: Maneuver;
  attackDC?: "Reflex" | "Fortitude";
  // Subordinate weapon Strikes share the caster’s attack penalty.
  strikes?: 1 | 2;
  damageByDegree?: Partial<Record<Degree, string>>;
  variable?: number[];
  minutes?: number;
  source?: string;
  // Non-basic saves can have their own initial damage progression.
  scaling?: readonly [
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
  ];
  atTable?: boolean;
  // A later effect on a recipient, requiring no new casting.
  event?: boolean;
  traits: string;
  damage?: string;
  healing?: string;
  type?: string;
  actions: number;
  hint: string;
  // Include a reminder alongside calculated damage or conditions when the
  // spell also needs a table ruling, another roll or a later trigger.
  reminder?: boolean;
  effects?: (grade: Degree) => Effect[];
};

// Let the player describe the situation when it changes the roll.
const songModes = [
  "Standard",
  "Fortissimo · success",
  "Fortissimo · critical success",
  "Lingering · success",
  "Lingering · critical success",
];
export const spellVariants = new Map<string, string[]>([
  ...grantVariants,
  ["courageous anthem", songModes],
  ["rallying anthem", songModes],
  ["song of strength", songModes],
  [
    "untamed form",
    [
      "Pest Form",
      "Animal Form",
      "Insect Form",
      "Dinosaur Form",
      "Aerial Form",
      "Elemental Form",
      "Plant Form",
      "Dragon Form",
      "Monstrosity Form",
    ],
  ],
  ["inner upheaval", ["Force", "Spirit", "Vitality", "Void"]],
  ["primal summons", ["Air", "Earth", "Fire", "Metal", "Water", "Wood"]],
  ["ancestral memories", ["Spell attack", "Enemy save"]],
  ["prestidigitation", ["Cook", "Lift", "Make", "Tidy"]],
  ["dispel magic", ["Spell effect", "Unattended item"]],
  ["medusa's wrath", ["Strike", "Hit", "Critical hit", "Miss"]],
  ["one with plants", ["Merge", "Transform"]],
  ["one with stone", ["Merge", "Transform"]],
  [
    "shadow blast",
    ["Reflex", "Will"].flatMap((defense) =>
      [
        "Acid",
        "Bludgeoning",
        "Cold",
        "Electricity",
        "Fire",
        "Force",
        "Piercing",
        "Slashing",
        "Sonic",
        "Spirit",
      ].map((type) => defense + " · " + type),
    ),
  ],
  ["ignite ambition", ["Ordinary influence", "Advances ambitions"]],
  ["confusing colors", ["1 round", "2 rounds", "3 rounds", "4 rounds"]],
  [
    "take its course",
    [
      "Affliction · help",
      "Affliction · hinder",
      "Poison · help",
      "Poison · hinder",
    ],
  ],
  ["sweet dream", ["Insight", "Glamor", "Voyaging"]],
  ["creative splash", ["1 · White", "2 · Red", "3 · Yellow", "4 · Blue"]],
  [
    "chthonian wrath",
    ["1 · Skies", "2 · Depths", "3 · Frozen", "4 · Volcanic"],
  ],
  ["malicious shadow", ["Bludgeoning", "Piercing", "Slashing"]],
  [
    "weapon storm",
    ["Slashing", "Piercing", "Bludgeoning"].flatMap((type) =>
      [4, 6, 8, 10, 12].map((die) => type + " d" + die),
    ),
  ],
  [
    "flurry of claws",
    [
      "Force",
      "Spirit",
      "Mental",
      "Fire",
      "Acid",
      "Cold",
      "Electricity",
      "Poison",
      "Sonic",
    ],
  ],
  [
    "dragon breath",
    [
      "Force",
      "Spirit",
      "Mental",
      "Fire",
      "Acid",
      "Cold",
      "Electricity",
      "Poison",
      "Sonic",
    ],
  ],
  ["elemental blast", ["Slashing", "Fire", "Bludgeoning", "Piercing"]],
  ["elemental toss", ["Slashing", "Fire", "Bludgeoning", "Piercing"]],
  ["curse of lost time", ["Living creature", "Construct", "Object"]],
  ["reaper's lantern", ["Living target", "Undead target"]],
  ["waking nightmare", ["Awake", "Asleep"]],
  ["holy cascade", ["Standard target", "Unholy target"]],
  ["ice storm", ["Initial hail", "End of turn"]],
  ["blister", ["Grow blisters", "Burst a blister"]],
  [
    "jealous hex",
    [
      "Strength",
      "Dexterity",
      "Constitution",
      "Intelligence",
      "Wisdom",
      "Charisma",
    ],
  ],
  [
    "seal fate",
    [
      "Acid",
      "Bludgeoning",
      "Cold",
      "Electricity",
      "Fire",
      "Piercing",
      "Slashing",
      "Sonic",
      "Void",
    ],
  ],
  ["cry of destruction", ["First damage", "Already dealt damage"]],
  ["animated assault", ["Initial damage", "Sustained damage"]],
  ["lay on hands", ["Living target", "Undead target"]],
  ["touch of the void", ["Undead target", "Living target"]],
  ["soothing mist", ["Living target", "Undead target"]],
  ["telekinetic maneuver", maneuvers],
  ["cataclysm", ["Grounded or flying", "Swimming", "Other position"]],
  ["massacre", ["Initial wave", "Backlash"]],
  ["enlarge", ["Default size", "Large", "Huge"]],
  ["resist energy", ["Acid", "Cold", "Electricity", "Fire", "Sonic"]],
  ["heal", ["Living target", "Undead target"]],
  ["harm", ["Living target", "Undead target"]],
  ["field of life", ["Living target", "Undead target"]],
  ["revival", ["Living target", "Dead target"]],
  ["execute", ["Living target", "Void healing"]],
  ["holy light", ["Standard target", "Unholy target"]],
  ["crisis of faith", ["Standard target", "Divine spellcaster"]],
  ["figment", ["Vision", "Sound"]],
  ["telekinetic projectile", ["Bludgeoning", "Piercing", "Slashing"]],
  ["gouging claw", ["Slashing", "Piercing"]],
  ["ignition", ["Ranged attack", "Melee attack"]],
  ["earthquake", ["Fissures", "Collapse"]],
  ["wrathful storm", ["Blizzard", "Hail", "Lightning"]],
  [
    "disintegrate",
    [
      "Attack",
      "Object or force construct",
      "Save after hit",
      "Save after critical hit",
    ],
  ],
  ["sanctuary", ["Ward", "Attacking the ward"]],
  ["illusory creature", ["Create image", "Image Strike"]],
  ["fiery body", ["Transform", "Contact"]],
  ["moon frenzy", ["Transform", "End frenzy"]],
  ["divine immolation", ["Fire", "Spirit"]],
  ["volcanic eruption", ["Lava", "Intense heat"]],
  ["grease", ["Surface", "Item"]],
  ["tidal surge", ["Willing target", "Unwilling target"]],
  ["gust of wind", ["Grounded target", "Flying target"]],
  ["invoke spirits", ["Initial area", "Sustained area"]],
  [
    "falling stars",
    ["Fire", "Sonic", "Cold", "Electricity"].flatMap((type) => [
      type + " burst",
      type + " center",
    ]),
  ],
]);

// Persistent damage is rolled later. A critical result can double its
// amount, leave it unchanged, or trigger the first instance of it.
export function spellPersistent(
  name: string,
  rank: number,
  outcome: Degree | undefined,
  variant?: string,
): { label: string; formula: string; multiplier?: 2 | 0.5 } | undefined {
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  if (!spellAtRank(key, rank)) return;
  if (key === "incendiary aura" && variant === "Ignite")
    return { label: "fire", formula: 2 + Math.floor((rank - 1) / 2) + "d4" };
  if (!outcome) return;
  if (outcome === "Critical failure") {
    if (key === "corrosive muck" && variant === "Pool exposure")
      return { label: "acid", formula: "1d6" };
    if (key === "ranger's bramble" && variant === "Start turn")
      return { label: "bleed", formula: rank - 1 + "d4" };
  }
  const critHit = outcome === "Critical success";
  const hit = critHit || outcome === "Success";
  const critFail = outcome === "Critical failure";
  switch (key) {
    case "blood infusion":
      if (!critHit)
        return {
          label: "bleed",
          formula: hit ? String(rank) : rank * (critFail ? 2 : 1) + "d6",
        };
      break;
    case "earth's bile":
      if (!hit)
        return {
          label: "fire",
          formula: String(Math.ceil(rank / 2)),
          ...(critFail ? { multiplier: 2 } : {}),
        };
      break;
    case "blood vendetta":
    case "blistering invective":
    case "fungal infestation":
      if (!critHit)
        return {
          label:
            key === "blood vendetta"
              ? "bleed"
              : key === "blistering invective"
                ? "fire"
                : "poison",
          formula: 2 * Math.floor(rank / 2) + "d6",
          ...(critFail ? { multiplier: 2 } : hit ? { multiplier: 0.5 } : {}),
        };
      break;
    case "personal blizzard":
      if (!hit)
        return {
          label: "cold",
          formula: "1d6" + (rank > 3 ? "+" + (rank - 3) : ""),
          ...(critFail ? { multiplier: 2 } : {}),
        };
      break;
    case "whispers of the void":
      if (!critHit)
        return {
          label: "void",
          formula: Math.floor(rank / 2) * (hit ? 1 : 2) + "d8",
        };
      break;
    case "live wire":
      if (critHit)
        return { label: "electricity", formula: Math.ceil(rank / 2) + "d4" };
      break;
    case "puff of poison":
    case "savor the sting":
      if (!hit)
        return {
          label: key === "puff of poison" ? "poison" : "mental",
          formula:
            (key === "puff of poison" ? Math.ceil(rank / 2) : rank) + "d4",
          ...(critFail ? { multiplier: 2 } : {}),
        };
      break;
    case "soothing mist":
      if (!hit && variant === "Undead target")
        return { label: "vitality", formula: String(rank) };
      break;
    case "needle darts":
      if (critHit) return { label: "bleed", formula: String(rank) };
      break;
    case "ignition":
      if (critHit)
        return {
          label: "fire",
          formula: rank + (variant === "Melee attack" ? "d6" : "d4"),
        };
      break;
    case "gouging claw":
      if (hit)
        return {
          label: "bleed",
          formula: String((rank + 1) * (critHit ? 2 : 1)),
        };
      break;
    case "caustic blast":
      if (critFail)
        return { label: "acid", formula: String(Math.ceil(rank / 2)) };
      break;
    case "grim tendrils":
      if (!hit)
        return { label: "bleed", formula: String(rank * (critFail ? 2 : 1)) };
      break;
    case "acid grip":
      if (!hit) return { label: "acid", formula: Math.floor(rank / 2) + "d6" };
      break;
    case "phantom pain":
      if (!hit) return { label: "mental", formula: rank + "d4" };
      break;
    case "divine immolation":
      if (!hit)
        return {
          label: variant === "Spirit" ? "spirit" : "fire",
          formula: rank - 3 + "d6",
          ...(critFail ? { multiplier: 2 } : {}),
        };
      break;
  }
}

export function spellModes(key: string, rank?: number, incoming = false) {
  const options = spellVariants.get(key.replaceAll("’", "'"));
  if (
    (key === "devouring dark form" || key === "darkened forest form") &&
    rank !== undefined
  )
    return options?.slice(0, rank >= 5 ? 3 : rank >= 2 ? 2 : 1);
  const events = incoming && rank ? spellEvents.get(key)?.(rank) : undefined;
  if (events) return [...(options ?? ["Initial effect"]), ...events];
  if (key === "untamed form" && rank !== undefined)
    return options?.filter((name) => formStats(name.toLowerCase(), rank));
  return options;
}

export function shardDamage(count: number) {
  return count + "d4+" + count;
}
// Short Remaster prompts for one target. Ranks here are effective casting ranks, including cantrips.
export function spellGuide(
  name: string,
  rank: number,
  actions = 2,
  variant?: string,
): SpellGuide | undefined {
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  const rule = spellRules.get(key);
  const event = spellAtRank(key, rank) && spellEvent(key, rank, variant);
  if (rule && event) {
    return {
      actions: 0,
      defense: "None",
      event: true,
      reminder: true,
      traits: rule.traits,
      source: "https://2e.aonprd.com/Spells.aspx?ID=" + rule.id,
      ...event,
    };
  }
  const options = grantVariants.has(key)
    ? spellModes(key, rank)
    : spellVariants.get(key);
  if (key === "shadow blast" && variant === "Will") variant = "Will · Acid";
  if (options && (!variant || !options.includes(variant))) variant = options[0];
  const variable =
    key === "thoughtful gift" && rank >= 5 ? [1, 3] : rule?.variable;
  const count =
    key === "peaceful rest" && rank >= 5
      ? 3
      : variable?.includes(actions)
        ? actions
        : (rule?.actions ?? actions);
  const guide = spellDetails(key, rank, count, variant);
  if (!rule) return guide;
  let traits = rule.traits.split(", ");
  if (["heal", "harm"].includes(key) && count > 1) traits.push("concentrate");
  if (key === "concordant choir" && count > 1) traits.push("manipulate");
  if (["heal companion", "heal animal"].includes(key)) {
    traits.push("manipulate");
    if (count > 1) traits.push("concentrate");
  }
  if (key === "execute" && variant === "Void healing") {
    traits = traits.filter((t) => t !== "void" && t !== "death");
    traits.push("vitality");
  }
  if (key === "spider sting" && variant === "Initial sting")
    traits = traits.filter((t) => t !== "poison");
  if (key === "figment")
    traits.push(variant === "Sound" ? "auditory" : "visual");
  if (key === "illusory object" && rank >= 2)
    traits.push("auditory", "olfactory");
  if (key === "falling stars" && variant)
    traits.push(variant.split(" ")[0].toLowerCase());
  if (key === "devouring dark form" && variant !== "Tentacles")
    traits = traits.map((t) => (t === "morph" ? "polymorph" : t));
  if (key === "crown of prophets" && variant === "Toxic Prophecy")
    traits.push("poison");
  const granted = grantedByName.get(key);
  // Some catalog views ask for rank 1 even for advanced cantrips.
  const extra = granted
    ? (grantOutcome(
        key,
        Math.max(rank, granted.minimum ?? 1),
        count,
        variant,
      ) ?? battleForm(key, rank))
    : spellOutcome(key, rank, count, variant);
  const workshop =
    key === "traveling workshop" && variant === "Workshop · 10 minutes";
  return {
    defense: rule.defense,
    basic: rule.basic,
    ...(guide ??
      extra ??
      coreOutcome(key, rank, count, variant) ??
      spellReference(key, rank, variant) ?? {
        atTable: true,
        hint:
          rule.defense === "None"
            ? "Resolve the spell’s effect at the table. No standard save is listed for this cast."
            : "Use the result with the spell text. Record any additional effects separately.",
      }),
    actions: workshop ? 0 : count,
    traits: [...new Set(traits)].join(", "),
    minutes: workshop ? 10 : rule.minutes,
    ...(granted ? { reminder: true } : {}),
    ...(granted?.traits.includes("magus") &&
    key !== "force fang" &&
    key !== "runic impression"
      ? { strikes: key === "spinning staff" ? 2 : 1 }
      : {}),
    variable,
    source: rule.id
      ? "https://2e.aonprd.com/Spells.aspx?ID=" + rule.id
      : undefined,
  };
}

// Spell reference for choices, hazards and durations outside a single
// attack or saving throw. Keep manual rolls available for GM adjudication.
export function counteractConditions(key: string, rank: number) {
  if (key === "symphony of the unfettered heart")
    return rank >= 5
      ? [
          "grabbed",
          "immobilized",
          "paralyzed",
          "restrained",
          "slowed",
          "stunned",
        ]
      : [];
  if (key === "sure footing") {
    const eligible = ["clumsy", "grabbed", "paralyzed"];
    if (rank >= 4) eligible.push("immobilized", "restrained", "slowed");
    if (rank >= 6) eligible.push("petrified");
    if (rank >= 8) eligible.push("stunned");
    return eligible;
  }
  const mental = key === "clear mind";
  const list = mental
    ? ["fleeing", "frightened", "stupefied"]
    : ["blinded", "dazzled", "deafened", "enfeebled", "sickened"];
  if (rank >= 4)
    list.push(...(mental ? ["confused", "controlled"] : ["drained"]), "slowed");
  if (rank >= 6) list.push(mental ? "doomed" : "petrified");
  if (rank >= 8) list.push("stunned");
  return list;
}
function spellReference(key: string, rank: number, variant?: string) {
  const prompt = (hint: string) => ({ hint });
  const manual = (hint: string) => ({ hint, atTable: true });
  switch (key) {
    case "detect magic":
      return manual(
        "Check for magic within 30 feet. Ignore known effects if desired. Deceptive illusions must be lower rank." +
          (rank >= 3 ? " Ask for the strongest effect’s rank or level." : "") +
          (rank >= 4 ? " Locate it within a 5-foot cube." : ""),
      );
    case "light": {
      const radius = rank >= 4 ? 60 : 20;
      return prompt(
        "Place an orb within 120 feet. Bright light extends " +
          radius +
          " feet and dim light another " +
          radius +
          " feet. Sustain to move 60 feet or attach to a willing creature. Keep up to four until daily preparations.",
      );
    }
    case "prestidigitation":
      return manual(
        "Within 10 feet. " +
          (variant === "Lift"
            ? "Lift an unattended object of light Bulk or less by 1 foot."
            : variant === "Make"
              ? "Make a fragile trinket of negligible Bulk. It cannot serve as a tool, weapon or spell component."
              : variant === "Tidy"
                ? "Clean, soil or recolor an object. At 1 Bulk or more, allow a minute per Bulk."
                : "Cool, warm or flavor 1 pound of nonliving material.") +
          " Harmless only. You can change the effect each time you Sustain.",
      );
    case "read aura":
      return manual(
        "Within 30 feet, check " +
          (rank >= 6
            ? "any number of objects"
            : rank >= 3
              ? "up to 10 objects"
              : "one object") +
          " for magic. You and those you advise gain +2 circumstance to Identify Magic on them. Only lower-rank illusions are exposed.",
      );
    case "sigil":
      return prompt(
        "Touch an object or creature. Interact to toggle visibility. Removal takes 5 minutes. On a creature the mark " +
          (rank >= 7
            ? "never fades"
            : "fades after " +
              (rank >= 5 ? "a year" : rank >= 3 ? "a month" : "a week")) +
          ".",
      );
    case "message":
      return prompt(
        "Whisper to one creature within " +
          (rank >= 3 ? 500 : 120) +
          " feet. While in range and able to see you, it can reply by reaction now or free action next turn.",
      );
    case "figment":
      return manual(
        "Within 30 feet, " +
          (variant === "Sound"
            ? "make a simple wordless sound."
            : "make a visual illusion up to a 5-foot cube. Choose Sound for a wordless sound.") +
          " On cast or Sustain, you can Create a Diversion with +2 circumstance. Resolve Deception against each observer’s Perception DC at the table. Those you fail to fool disbelieve.",
      );
    case "telekinetic hand":
      return prompt(
        "Within " +
          (rank >= 5 ? 60 : 30) +
          " feet move one unattended object of up to " +
          (rank >= 7 ? "2 Bulk" : rank >= 3 ? "1 Bulk" : "light Bulk") +
          " by 20 feet. Sustain to move again. Unsupported objects fall when the spell ends.",
      );
    case "warp step":
      return prompt(
        "Gain +5 feet status to Speed through turn end and Stride twice. Substitute Burrow, Climb, Fly or Swim with a matching Speed.",
      );
    case "stabilize":
      return manual(
        "Choose one dying creature within 30 feet. Remove Dying and check Wounded. Leave the target unconscious at 0 HP.",
      );
    case "know the way":
      return manual(
        "Find north if it exists here and learn the direction of a place you visited " +
          (rank >= 7
            ? "at any time"
            : rank >= 3
              ? "in the last week"
              : "in the last 24 hours") +
          ".",
      );
    case "summon animal":
    case "summon construct":
    case "summon plant or fungus": {
      const level = summonLimit(key, rank);
      return manual(
        "Choose a common " +
          key.slice(7) +
          " of up to level " +
          level +
          " and an open space within 30 feet. Sustain for up to 1 minute. Resolve the minion’s actions separately.",
      );
    }
    case "bless":
      return prompt(
        "For 1 minute you and allies in a 15-foot emanation gain +1 status to attacks. Remove the bonus outside the aura. On later turns Sustain once per round to expand by 10 feet. Can counteract Bane.",
      );
    case "sure strike":
      return manual(
        "Roll your next attack this turn twice and keep the higher result. Ignore circumstance penalties and concealment or hidden flat checks for that attack. Track 10 minutes of immunity afterward.",
      );
    case "phantasmal minion":
      return manual(
        "Sustain a magical humanoid helper summoned within 60 feet. Choose invisible or visibly magical. Track its actions separately.",
      );
    case "illusory object":
      return manual(
        "Place a stationary image in a 20-foot burst within 500 feet. " +
          (rank >= 2 ? "Add sound, scent and touch. " : "Visual only. ") +
          (rank >= 5
            ? "Duration is unlimited."
            : rank >= 2
              ? "Lasts 1 hour."
              : "Lasts 10 minutes.") +
          " Touch or Seek allows disbelief.",
      );
    case "illusory disguise":
      return manual(
        "For 1 hour gain +4 status to maintain the disguise with Deception, adding level even if untrained. " +
          (rank < 3
            ? "Match general shape, height and weight."
            : rank < 4
              ? "Imitate the same size, including a known individual."
              : "Choose up to 10 willing creatures. " +
                (rank >= 7
                  ? "Specific impersonations allowed."
                  : "Specific impersonation requires a single target.")),
      );
    case "runic weapon":
    case "runic body": {
      const tier = rank >= 9 ? 3 : rank >= 6 ? 2 : 1;
      return manual(
        "For 1 minute give " +
          (key === "runic weapon"
            ? "one touched weapon"
            : "the willing target’s unarmed attacks") +
          " a +" +
          tier +
          " item bonus to attack and " +
          (tier + 1) +
          " dice of base damage. Check existing runes before adjusting.",
      );
    }
    case "mystic armor": {
      const ac = rank >= 10 ? 3 : rank >= 6 ? 2 : 1;
      const saves = rank >= 10 ? 3 : rank >= 8 ? 2 : rank >= 4 ? 1 : 0;
      return manual(
        "Use unarmored proficiency with a +5 Dexterity cap. Gain +" +
          ac +
          " item to AC" +
          (saves ? " and +" + saves + " item to saves" : "") +
          " until daily preparations.",
      );
    }
    case "fleet step":
      return prompt("Gain +30 feet status to Speed for 1 minute.");
    case "jump":
      return prompt(
        (rank >= 3
          ? "Touch a creature to improve its Leaps for 1 minute. "
          : "") +
          "Jump 30 feet in any direction. Without a solid landing within 30 feet, fall after the next action.",
      );
    case "pest form":
      return manual(
        "Tiny animal for 10 minutes. AC 15 + level, Speed 20 feet, physical weakness 5 and no Strikes. Athletics −4. Use the higher of +10 or your own Acrobatics and Stealth." +
          (rank >= 4 ? " Flying forms gain fly 20 feet." : ""),
      );
    case "protector tree":
      return manual(
        "Place the tree within 30 feet in an empty square. AC 10 and " +
          rank * 10 +
          " HP for 1 minute. Apply adjacent allies’ Strike damage to the tree first. Only overflow reaches the ally.",
      );
    case "dispel magic":
      return manual(
        variant === "Unattended item"
          ? "Within 120 feet, counteract an unattended magic item to suppress its magic for 10 minutes. Artifacts and similarly powerful items resist automatically."
          : "Within 120 feet, counteract a spell effect to end it. Choose Unattended item for temporary suppression.",
      );
    case "darkness":
      return manual(
        "Create a 20-foot burst within 120 feet for 1 minute. Block light and suppress magical light through rank " +
          rank +
          "." +
          (rank >= 4
            ? " Ordinary darkvision treats targets seen through this area as concealed."
            : ""),
      );
    case "resist energy":
      return manual(
        "For 10 minutes grant resistance " +
          (rank >= 7 ? 15 : rank >= 4 ? 10 : 5) +
          " to acid, cold, electricity, fire or sonic for " +
          (rank >= 7
            ? "up to five creatures"
            : rank >= 4
              ? "up to two creatures"
              : "one creature") +
          " touched and their gear. Check the chosen type when taking damage.",
      );
    case "see the unseen":
      return prompt(
        "For " +
          (rank >= 5 ? "8 hours" : "10 minutes") +
          ", see invisible creatures as concealed and glimpse spirits within 10 feet of an object’s surface. Gain +2 status to disbelieve illusions.",
      );
    case "silence":
      return prompt(
        "Silence " +
          (rank >= 4
            ? "a 10-foot emanation around a willing creature"
            : "one willing creature") +
          " for 1 minute. Prevent auditory actions, sonic attacks and spellcasting except subtle spells.",
      );
    case "clear mind":
    case "sound body": {
      const list = counteractConditions(key, rank);
      return manual(
        "Counteract one effect causing " +
          list.join(", ") +
          ". Exclude curses, diseases and natural states. If lowering the effect’s rank by 2 would suffice, suspend it and pause its duration until your next turn.",
      );
    }
    case "cleanse affliction":
      return manual(
        "Above stage 1, reduce one stage once per case." +
          (rank >= 4
            ? " Also counteract a curse, disease or poison."
            : rank >= 3
              ? " Also counteract a disease or poison."
              : ""),
      );
    case "invisibility":
      return prompt(
        "Touch one creature. Determine detection for each observer. " +
          (rank >= 4
            ? "Lasts 1 minute even through hostile actions."
            : "Lasts 10 minutes. Remove immediately after the target completes a hostile action."),
      );
    case "mirror image":
      return manual(
        "Legacy spell. For 1 minute start with three images. Randomize hits evenly among you and remaining images. An image hit or an ordinary miss removes one. A critical hit on an image also hits you normally. End at zero images.",
      );
    case "enlarge":
      return manual(
        "For 5 minutes a willing smaller target becomes clumsy 1. " +
          (rank >= 6
            ? "Choose Large or Huge for up to 10 targets. Large adds 5 feet reach and +2 melee damage. Huge adds 10 feet and +4."
            : rank >= 4
              ? "Grow to Huge for 10 feet extra reach and +4 melee damage."
              : "Grow to Large for 5 feet extra reach and +2 melee damage.") +
          " Apply damage as a status bonus to melee Strikes. Add 5 more feet of reach if originally Tiny.",
      );
    case "water walk":
      return prompt(
        (rank >= 4
          ? "Up to 10 creatures within 30 feet for 1 hour."
          : "One touched creature for 10 minutes.") +
          " Walk on liquid surfaces. Submerging still requires Swimming and air.",
      );
    case "mist":
      return manual(
        "A 20-foot burst within 120 feet lasts 1 minute or until Dismissed. Everyone inside is concealed. Observers inside also treat outside creatures as concealed.",
      );
    case "humanoid form":
      return manual(
        "For 10 minutes assume a Small or Medium humanoid shape with +4 status to Deception to pass as that ancestry. Add level even if untrained." +
          (rank >= 3
            ? " Gain the form’s darkvision or low-light vision."
            : "") +
          (rank >= 5
            ? " Large is available. Apply Enlarge if size increases."
            : ""),
      );
    case "oaken resilience": {
      const tiers = Math.floor(rank / 2);
      return manual(
        "For 10 minutes gain resistance " +
          2 * tiers +
          " to bludgeoning and piercing and weakness " +
          3 * tiers +
          " to fire. After taking fire damage, Dismiss as a free action if desired.",
      );
    }
    case "speak with animals":
      return manual(
        "For 1 hour converse and use Diplomacy with animals. Their attitudes remain unchanged.",
      );
    case "safe passage":
      return manual(
        "Sustain a 10-foot-wide and tall path up to " +
          (rank >= 8 ? 500 : rank >= 5 ? 120 : 60) +
          " feet long for 1 minute. Against hazards and terrain only, gain +2 status to AC and saves and resistance " +
          (rank >= 8 ? 15 : rank >= 5 ? 10 : 5) +
          " to damage. Difficult terrain remains.",
      );
    case "bind undead":
      return manual(
        "A mindless undead creature within 30 feet through level " +
          rank +
          " becomes your minion for 1 day. Hostility from you or an ally toward it ends control.",
      );
    case "dream message":
      return manual(
        "Send one minute of speech to " +
          (rank >= 4 ? "up to 10 creatures" : "one creature") +
          " you have met and know by name on this planet. Each hears it during sleep before your next daily preparations.",
      );
    case "ghostly weapon":
      return manual(
        "For 5 minutes grant ghost touch to one unattended weapon or one held by you or a willing ally. It counts as magical and can affect incorporeal targets.",
      );
    case "hypercognition":
      return manual(
        "Resolve up to six Recall Knowledge actions immediately. Skip special abilities, reactions and free actions triggered by those checks.",
      );
    case "mountain resilience":
      return manual(
        "Gain physical resistance " +
          5 * (Math.floor(rank / 2) - 1) +
          " except against adamantine for 20 minutes. Subtract 1 minute for each hit from a bludgeoning, piercing or slashing attack.",
      );
    case "fly":
      return prompt(
        "Touch one creature. Gain a fly Speed equal to the greater of land Speed and 20 feet for " +
          (rank >= 7 ? "1 hour." : "5 minutes."),
      );
    case "unfettered movement":
      return prompt(
        "Ignore circumstance penalties to Speed for 10 minutes. Escape automatically from immobilized, grabbed or restrained unless the effect is magical and higher than rank " +
          rank +
          ".",
      );
    case "translocate":
      return manual(
        "Teleport with your gear to an empty space. Bringing another creature wastes the spell. " +
          (rank >= 5
            ? "Within 1 mile, see the destination or know its bearing and distance from a prior visit. Track 1 hour of immunity."
            : "Choose a visible space within 120 feet."),
      );
    case "flicker":
      return manual(
        "For 1 minute gain resistance " +
          (5 + 3 * Math.floor((rank - 4) / 2)) +
          " to all damage except force. Teleport 10 feet in a random direction at turn end and whenever you Sustain.",
      );
    case "wall of stone":
      return manual(
        "Fit a continuous wall up to 120 by 20 feet within 120 feet. Each 10-foot section has AC 10, Hardness 14 and " +
          (50 + 15 * Math.floor((rank - 5) / 2)) +
          " HP. Ignore critical hits and precision. Rubble is difficult terrain.",
      );
    case "illusory scene":
      return manual(
        "Place up to 10 images in a 30-foot burst. A loop can run up to 1 minute. Touch or Seek permits disbelief of part, or all on critical success. " +
          (rank >= 6 ? "Scripted speech allowed. " : "No speech. ") +
          (rank >= 8 ? "Duration is unlimited." : "Lasts 1 hour."),
      );
    case "sending":
      return prompt(
        "Exchange one message and an immediate reply of up to 25 words each with a familiar creature on this planet.",
      );
    case "scouting eye":
      return manual(
        "Create an invisible eye in sight within 500 feet. Seek through it. First Sustain each round moves it 30 feet looking ahead or 10 feet looking all around. Damage or planar separation ends the spell.",
      );
    case "dreaming potential":
      return manual(
        "After 8 uninterrupted hours of sleep, credit a willing target one retraining day. Exclude training requiring an instructor or knowledge unavailable in the dream.",
      );
    case "wall of force":
      return manual(
        "Place up to 50 by 20 feet of invisible wall for 1 minute. AC 10, Hardness 30 and " +
          (60 + 20 * Math.floor((rank - 6) / 2)) +
          " HP. Ignore critical hits, precision and counteracts through rank " +
          rank +
          ". Disintegrate destroys it. Teleportation and visual effects pass through.",
      );
    case "mislead":
      return manual(
        "Sustain for up to 1 minute to remain invisible even while hostile and direct a harmless duplicate. Deception against observers’ Perception DCs can disguise the origin of your actions.",
      );
    case "truesight":
      return manual(
        "For 10 minutes ask the GM for secret counteract checks against illusion, morph and polymorph within 60 feet. Success reveals the truth to you while leaving the effect active.",
      );
    case "energy aegis":
      return manual(
        "Until your next daily preparations, grant resistance " +
          (rank >= 9 ? 10 : 5) +
          " to acid, cold, electricity, fire, force, sonic, vitality and void.",
      );
    case "project image":
      return manual(
        "Sustain up to " +
          (rank >= 9 ? "10 minutes" : "1 minute") +
          " within sight and 30 feet. Originate spells other than emanations from the image. It shares your AC and saves and vanishes on a hit or failed save.",
      );
    case "retrocognition":
      return manual(
        "Sustain to examine one previous " +
          (rank >= 9 ? "century" : rank >= 8 ? "year" : "day") +
          " here per minute. For traumatic events the GM sets a Will DC from 30 to 50. A failed save ends the spell.",
      );
    case "disappearance":
      return prompt(
        "Touch one target. It becomes invisible to every precise sense for 10 minutes. Observers may still Seek clues to its location.",
      );
    case "quandary":
      return manual(
        "Sustain the puzzle room. Once each turn the trapped creature can spend one action on Occultism, Perception or Thievery against spell DC. Two successes or one critical success free it. Critical failure resets progress.",
      );
    case "moment of renewal":
      return manual(
        "Up to six touched creatures gain 24 hours of rest for HP and condition recovery only. Leave spells and daily preparations unchanged. Each is immune for 1 day.",
      );
    case "divine inspiration":
      return manual(
        "Restore one prepared spell cast today or a spontaneous slot through rank 6 to a willing target. Recover Focus Points as for Refocus where applicable.",
      );
    case "foresight":
      return manual(
        "For 1 hour gain +2 status to initiative and avoid off-guard from flanking or undetected enemies. The caster may react to danger to roll twice, keeping the target’s better result or the threat’s worse result. Recasting ends the previous spell.",
      );
    case "metamorphosis":
      return manual(
        "For 1 minute choose an available polymorph form through rank 8. Replace its temporary HP with 40. Sustain to take an unused form and replenish those temporary HP.",
      );
    case "freeze time":
      return manual(
        "Use three sets of up to three actions. Each set advances a round for you and your affected or newly created effects only. Other creatures and objects cannot be targeted or affected. Resume lasting effects without initial triggers.",
      );
    case "remake":
      return manual(
        "Consume a remnant and reconstruct one clearly remembered destroyed object fitting a 5-foot cube. Exclude artifacts, similar powers and items above level 20. Restore constant magic with daily uses expended.",
      );
    case "indestructibility":
      return manual(
        "Until your next turn begins ignore harmful effects and damage, except from artifacts, deities and comparable powers. You may allow selected effects.",
      );
    case "primal herd":
      return manual(
        "Huge mammoths for 1 minute, you and up to five willing allies with room. AC 22 + level, 20 temporary HP, Speed 40 feet, Athletics at least +30. Use the best attack proficiency and item bonuses. Trample deals 4d6+13 bludgeoning with basic Reflex DC 19 + level.",
      );
  }
  return battleForm(key, rank);
}

type FormStats = [
  ac: number,
  hp: number,
  attack: number,
  skill: number,
  damage: string,
];
// The first row is the base rank. Stay on the last row when heightened
// beyond the listed improvements. Damage is applied to the chosen form.
const forms: Record<string, FormStats[]> = {
  "angel form": [[22, 40, 25, 25, "+12"]],
  "daemon form": [[21, 20, 21, 23, "+12"]],
  "demon form": [[20, 30, 22, 23, "+12"]],
  "devil form": [[22, 5, 20, 23, "+12"]],
  "dinosaur form": [
    [18, 15, 16, 18, "+9"],
    [18, 20, 18, 21, "double dice then +6"],
    [18, 20, 18, 21, "double dice then +6"],
    [21, 25, 25, 25, "double dice then +15"],
  ],
  "dragon form": [
    [18, 10, 22, 23, "+6"],
    [18, 10, 22, 23, "+6"],
    [21, 15, 28, 28, "+12"],
  ],
  "sacred form": [
    [20, 10, 21, 23, "+8 melee or +6 ranged"],
    [20, 10, 21, 23, "+8 melee or +6 ranged"],
    [21, 15, 28, 29, "+15 melee or +12 ranged"],
  ],
  "animal form": [
    [16, 5, 9, 9, "+1"],
    [17, 10, 14, 14, "+5"],
    [18, 15, 16, 16, "+9"],
    [18, 20, 18, 20, "double dice then +7"],
  ],
  "insect form": [
    [18, 10, 13, 13, "+2"],
    [18, 15, 16, 16, "+6"],
    [18, 20, 18, 20, "double dice then +2"],
  ],
  "aerial form": [
    [18, 5, 16, 16, "+5"],
    [18, 10, 18, 20, "+8"],
    [21, 15, 21, 23, "double dice then +4"],
  ],
  "plant form": [
    [19, 12, 17, 19, "+11"],
    [22, 24, 21, 22, "+16"],
  ],
  "elemental form": [
    [19, 10, 18, 20, "+9"],
    [22, 15, 23, 23, "+13"],
    [22, 20, 25, 25, "double dice then +11"],
  ],
  "monstrosity form": [
    [20, 20, 28, 30, "as listed"],
    [22, 25, 31, 33, "one extra die"],
  ],
  avatar: [[25, 30, 33, 35, "as listed by deity"]],
  "nature incarnate": [[25, 30, 34, 36, "as listed"]],
};
export function formStats(key: string, rank: number) {
  if (key === "primal herd" && rank === 10)
    return { ac: 22, hp: 20, skill: 30 };
  if (key === "pest form" && spellAtRank(key, rank))
    return { ac: 15, hp: 0, skill: 10 };
  if (!Object.hasOwn(forms, key) || !spellAtRank(key, rank)) return;
  const rows = forms[key];
  if (!rows) return;
  const base = bySpellName.get(key)!.rank;
  const [ac, hp, attack, skill, damage] =
    rows[Math.max(0, Math.min(rank - base, rows.length - 1))];
  return { ac, hp, skill, attack, damage };
}
function battleForm(key: string, rank: number) {
  const form = formStats(key, rank);
  if (!form || !("attack" in form)) return;
  const { ac, hp, skill, attack, damage } = form;
  const check =
    key === "aerial form"
      ? "Acrobatics"
      : key === "elemental form"
        ? "Acrobatics or Athletics by element"
        : "Athletics";
  return {
    atTable: true,
    hint:
      `For 1 minute use AC ${ac} + level, ${hp} temporary HP, attack +${attack}, damage ${damage} and ${check} at least +${skill}. Only the form’s Strikes apply.` +
      (key === "avatar" || key === "sacred form"
        ? ""
        : " Use your matching unarmed attack bonus if higher.") +
      " Check size, reach and movement for the chosen form.",
  };
}

const standard = [2, 1, 0.5, 0] as const;
function spellOutcome(
  key: string,
  rank: number,
  actions: number,
  variant?: string,
): (Partial<SpellGuide> & { hint: string }) | undefined {
  const hit = (type: string, damage: string, hint: string) => ({
    type,
    damage,
    hint,
  });
  const failure = (g: Degree) => g === "Failure" || g === "Critical failure";
  const attackPenalty = (label: string): Effect => ({
    ...effect(label, 1, 60),
    adjustment: { targets: ["Attacks"], amount: -1, type: "status" },
  });
  const special = (type: string, damage: string, hint: string) => ({
    ...hit(type, damage, hint),
    scaling: standard,
    reminder: true,
  });
  switch (key) {
    case "spirit link":
      return {
        healing: String(2 * rank),
        reminder: true,
        hint: "At cast and each caster turn start for 10 minutes, restore up to the missing HP. Deduct the actual transfer from the caster, bypassing temporary HP. Suspend the caster’s regeneration and fast healing. End at 0 HP.",
      };
    case "field of life": {
      const die = rank >= 9 ? "1d12" : rank >= 8 ? "1d10" : "1d8";
      return {
        ...(variant === "Undead target"
          ? { damage: die, type: "vitality" }
          : { healing: die }),
        hint: "Resolve once when the creature starts its turn inside the 20-foot burst. Sustain up to 1 minute.",
      };
    }
    case "regenerate":
      return {
        reminder: true,
        hint:
          "At turn start for 1 minute, restore " +
          (rank >= 9 ? 20 : 15) +
          " HP to a willing living target and regrow one organ. Acid or fire suppresses regeneration through its next turn. While active, prevent death from HP loss and cap Dying below lethal.",
      };
    case "revival":
      return variant === "Dead target"
        ? {
            reminder: true,
            hint: "Check Raise Dead eligibility. Exclude death effects and Disintegrate. Grant temporary HP equal to the living targets’ 10d8+40 roll, with no other HP gains. Death resumes when Sustain ends, at most 1 minute.",
          }
        : {
            healing: "10d8+40",
            hint: "Choose living recipients within 30 feet. Reuse the roll for eligible dead targets’ temporary HP. Undead gain nothing.",
          };
    case "wall of thorns":
      return hit(
        "piercing",
        rank + "d4",
        "Apply once per move action entering the wall. It grants cover and creates difficult terrain for 1 minute. Each 10-foot section has AC 10, Hardness 10 and " +
          (20 + 5 * (rank - 3)) +
          " HP.",
      );
    case "fiery body": {
      const high = rank >= 9;
      const contact = high ? "4d6" : "3d6";
      if (variant === "Contact")
        return hit(
          "fire",
          contact,
          "Trigger on touch or damage from an unarmed attack or a melee weapon without reach.",
        );
      return {
        hint:
          "For 1 minute gain fire immunity, precision resistance 10, weakness 5 to cold and water, fly " +
          (high ? 60 : 40) +
          " feet and no need to breathe. Contact deals " +
          contact +
          " fire. Unarmed attacks add " +
          (high ? 2 : 1) +
          "d4 fire. Add one fire die to fire spells. Innate Ignition takes one action.",
      };
    }
    case "illusory creature":
      if (variant === "Image Strike")
        return {
          ...hit(
            "mental",
            rank + 1 + "d4",
            "Use the caster’s spell attack. Track nonlethal damage separately. The GM checks apparent defenses. Disbelief restores half the loss and prevents more.",
          ),
          defense: "AC",
          reminder: true,
          atTable: true,
        };
      return {
        atTable: true,
        hint:
          "Create a " +
          (rank >= 4 ? "Gargantuan" : rank >= 3 ? "Huge" : "Large") +
          " or smaller image. Sustain for two actions each turn. AC equals spell DC, saves equal DC − 10. A hit, a failed save or separation over 500 feet ends it.",
      };
    case "moon frenzy": {
      if (variant === "End frenzy")
        return {
          defense: "Will",
          hint: "A target may spend one action with the rage trait to save against the caster’s DC. Success ends the effect on that target.",
        };
      const hp = rank >= 10 ? 20 : rank >= 6 ? 10 : 5;
      const dice = rank >= 10 ? 4 : rank >= 6 ? 3 : 2;
      return {
        atTable: true,
        hint:
          "Up to five willing creatures gain " +
          hp +
          " temporary HP, silver weakness " +
          hp +
          " and +10 feet status to Speeds for 1 minute. Fangs deal " +
          dice +
          "d8 piercing and claws " +
          dice +
          "d6 slashing. Critical hits add 1d4 persistent bleed. Concentrate requires rage except Seek. Check full moon growth.",
      };
    }
    case "sanctuary":
      return variant === "Attacking the ward"
        ? {
            defense: "Will",
            hint: "Critical success ends the ward. Success permits attacks this turn. A failed save wastes the attack and bars further attempts this turn, or for the remaining duration on critical failure.",
          }
        : {
            hint: "Touch one creature. Attacking it requires a Will save. The ward ends after 1 minute or when the warded creature acts with hostility.",
          };
    case "bane":
      return {
        hint: "On failure apply −1 status to attacks only while inside the aura. End when leaving or when the spell ends, at most 1 minute. Recheck unaffected enemies when the caster Sustains.",
        reminder: true,
        effects: (g) => (failure(g) ? [attackPenalty("Bane")] : []),
      };
    case "ill omen":
      return {
        effects: (g) =>
          failure(g) ? [effect("Ill Omen", g === "Failure" ? 1 : 2, 6)] : [],
        hint: "For one round, roll twice and keep the lower die for the next attack or skill check on failure, or every such roll on critical failure.",
      };
    case "spider sting":
      if (variant === "Initial sting")
        return {
          ...hit(
            "piercing",
            "1d4",
            "Apply on touch, then resolve the venom save separately.",
          ),
          defense: "None",
        };
      return {
        ...hit(
          "poison",
          "1d4",
          "The sting deals 1d4 piercing on touch. A critical success avoids the poison. Failure starts stage 1 and critical failure starts stage 2. Save each round for up to 4 rounds.",
        ),
        scaling: [1, 1, 1, 0],
        reminder: true,
        effects: (g) =>
          failure(g) ? [effect("Enfeebled", g === "Failure" ? 1 : 2, 6)] : [],
      };
    case "charm":
      return {
        hint: "Recent hostility can grant +4 circumstance to the save. Failure changes attitude to friendly or better. Critical failure makes the target helpful.",
      };
    case "calm":
      return {
        hint: "Sustain up to 1 minute. On success remove the attack penalty when Sustain ends. Failed saves suppress emotions and prevent hostility. Hostile treatment ends this on a failure only.",
        reminder: true,
        effects: (g) => (g === "Success" ? [attackPenalty("Calm")] : []),
      };
    case "laughing fit":
      return {
        hint: "Ask the GM to track the target’s actions and reactions. Reactions return when the spell ends. A prone target must still get up.",
        reminder: true,
        effects: (g) => (g === "Critical failure" ? [effect("Prone")] : []),
      };
    case "talking corpse":
      return {
        hint: "Use the corpse’s former Will. Success allows silence or lies. On a failure expect truthful but possibly cryptic answers. Critical success also prevents the caster from resting for 24 hours.",
      };
    case "banishment":
      return {
        hint: "Check the target’s home plane and the optional −2 circumstance penalty. Failure sends it home, critical failure also bars return for a week. Critical success stuns the caster 1.",
      };
    case "hallucination":
      return {
        hint: "Only critical success avoids the illusion outright. Check disbelief when interacting with it. Critical failure gives −4 circumstance to disbelieve.",
      };
    case "cursed metamorphosis":
      return {
        hint: "Failure changes the target into an animal for one minute with a chance to revert using Will. Critical failure changes body and mind indefinitely.",
        reminder: true,
        effects: (g) => (g === "Success" ? [effect("Sickened")] : []),
      };
    case "duplicate foe":
      return {
        hint: "Critical success prevents duplication. Success limits the copy to two rounds and halves Strike damage. The copy loses 4d6 HP after acting each turn.",
      };
    case "uncontrollable dance":
      return {
        hint: "Success costs one action dancing per turn for three rounds. For a minute, failure costs two per turn and critical failure costs all actions.",
      };
    case "unrelenting observation":
      return {
        hint: "Only unwilling targets save. Critical success blocks tracking. Success allows one minute and failure one hour.",
      };
    case "overwhelming presence":
      return {
        hint: "Pay tribute with two actions on success or six on failure. Critical failure requires spending every action until paid. All results grant a minute of immunity.",
      };
    case "unfathomable song":
      return {
        hint: "On failure roll 1d4 on the spell table. On critical failure roll 1d4+1 instead. Repeat the save once per sustained round unless immune.",
      };
    case "fabricated truth":
      return {
        hint: "A failed save makes the statement believable for a week or indefinitely on critical failure. Critical success reveals the deception.",
      };
    case "telekinetic maneuver":
      return maneuverGuide(maneuverNamed(variant ?? "") ?? "Trip", true);
    case "massacre":
      if (variant === "Backlash")
        return {
          defense: "None",
          type: "void",
          damage: "30",
          hint: "When the initial wave kills nobody, affect the caster and all living creatures in the line. No save or level cap.",
        };
      return {
        type: "void",
        damageByDegree: {
          Success: rank + "d6",
          Failure: rank === 10 ? "115" : "100",
        },
        atTable: true,
        hint:
          "Living targets up to level " +
          (rank === 10 ? 19 : 17) +
          ". Success deals " +
          rank +
          "d6 void damage, failure deals " +
          (rank === 10 ? 115 : 100) +
          ". Death on critical failure or reaching 0 HP. If nobody dies, deal 30 additional void to the caster and every living creature in the 60-foot line regardless of level.",
      };
    case "falling stars": {
      const center = variant?.endsWith(" center");
      const energy = (variant ?? "Fire").split(" ")[0].toLowerCase();
      return {
        damage:
          (center ? rank - 3 + "d10+" : "") + (14 + 2 * (rank - 9)) + "d6",
        type: (center ? "bludgeoning + " : "") + energy,
        reminder: true,
        hint: "Place four 40-foot bursts with separate 10-foot centers. Use one save per creature across all bursts. Apply the d10s only in a center and check each damage type separately.",
      };
    }
    case "cataclysm":
      return {
        atTable: true,
        hint: "Use one save in the 60-foot burst. Roll 3d10 each for acid, cold, electricity, fire and bludgeoning. Double the wave’s bludgeoning for swimmers. On the ground or flying, add 3d10 bludgeoning. Lower each resistance by 10.",
      };
    case "sleep":
      return {
        hint:
          rank >= 4
            ? "On a failed save fall prone and drop held items. Normal sleep follows the magic. Success gives −1 status to Perception for one round."
            : "Keep held items and stay upright. Check for waking early. Success gives −1 status to Perception for one round.",
        reminder: true,
        effects: (g) => {
          if (g === "Critical success") return [];
          if (g === "Success")
            return [
              {
                ...effect("Drowsy", 1, 6),
                adjustment: {
                  type: "status",
                  amount: -1,
                  targets: ["Perception"],
                },
              },
            ];
          const deep = rank >= 4;
          const seconds = g === "Failure" ? (deep ? 6 : 60) : deep ? 60 : 3600;
          return [
            { ...effect("Unconscious", 1, seconds), sleepRank: rank },
            ...(deep ? [effect("Prone")] : []),
          ];
        },
      };
    case "gust of wind":
      return {
        ...hit(
          "bludgeoning",
          "2d6",
          "Critical failure pushes 30 feet and deals damage. A flying creature also takes this result on failure. Success prevents movement against the wind.",
        ),
        scaling: [1, variant === "Flying target" ? 1 : 0, 0, 0],
        reminder: true,
        effects: (g) => (failure(g) ? [effect("Prone")] : []),
      };
    case "spiritual armament":
      return {
        ...hit(
          "weapon",
          1 + Math.floor(rank / 2) + "d8",
          "Use the chosen weapon’s damage type or spirit damage if applicable. Roll another attack when Sustaining.",
        ),
        reminder: true,
      };
    case "enthrall":
    case "hypnotize":
      return {
        hint:
          key === "hypnotize"
            ? "On critical failure, reactions are unavailable while fascinated. Remove fascination when the spell ends."
            : "Sustain to hold attention. Check hostility and disagreements for an early end.",
        reminder: true,
        effects: (g) => (failure(g) ? [effect("Fascinated")] : []),
      };
    case "crisis of faith":
      return {
        ...special(
          "mental",
          2 * rank + (variant === "Divine spellcaster" ? "d8" : "d6"),
          "On critical failure the target also cannot cast divine spells for one round.",
        ),
        effects: (g) =>
          g === "Critical failure" ||
          (variant === "Divine spellcaster" && g === "Failure")
            ? [effect("Stupefied", 1, 6)]
            : [],
      };
    case "control water":
      return {
        ...spellDetails("slow", rank, actions),
        hint: "Only creatures with the water trait make this save. Apply Slow for the result.",
        reminder: true,
      };
    case "invoke spirits": {
      const n = Math.floor((rank - 1) / 2);
      return {
        ...hit(
          "mental + void",
          n + "d4+" + n + "d4",
          "Check mental and void separately. On the first Sustain each later round move the area up to 30 feet. Later saves never cause fleeing.",
        ),
        basic: true,
        reminder: true,
        effects: (g) =>
          g === "Critical failure"
            ? [
                effect("Frightened", 2),
                ...(variant === "Sustained area"
                  ? []
                  : [effect("Fleeing", 1, 6)]),
              ]
            : [],
      };
    }
    case "divine immolation":
      return special(
        variant === "Spirit" ? "spirit" : "fire",
        rank + 1 + "d6",
        "Use spirit if worse for the target. On failure add " +
          (rank - 3) +
          "d6 persistent damage, doubled on critical failure.",
      );
    case "petrify":
      return {
        hint: "On failure or critical failure, repeat Fortitude at turn end with incapacitation. Update slowed until the stone clears or the target petrifies.",
        reminder: true,
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Slowed",
                  g === "Critical failure" ? 2 : 1,
                  g === "Success" ? 6 : 0,
                ),
              ],
      };
    case "never mind":
      return {
        hint: "Critical failure requires the GM to resolve a permanent loss of mental abilities. Removing this effect requires a curse remedy.",
        reminder: true,
        effects: (g) =>
          g === "Success"
            ? [effect("Stupefied", 2, 6)]
            : g === "Failure"
              ? [effect("Stupefied", 4)]
              : [],
      };
    case "blessed boundary":
      return special(
        "force",
        rank + 1 + "d8",
        "Failure stops movement and pushes up to 10 feet. Critical failure increases the push to 20 feet.",
      );
    case "warp mind":
      return {
        hint: "Success confuses only the first action next turn. All results grant 10 minutes of immunity.",
        reminder: true,
        effects: (g) =>
          failure(g) ? [effect("Confused", 1, g === "Failure" ? 60 : 0)] : [],
      };
    case "divine decree":
      return {
        ...special(
          "spirit",
          rank + "d10",
          "On critical failure check planar banishment and a second Will save for targets up to level " +
            (10 + 2 * (rank - 7)) +
            ".",
        ),
        effects: (g) => (failure(g) ? [effect("Enfeebled", 2, 60)] : []),
      };
    case "volcanic eruption":
      if (variant === "Intense heat")
        return {
          ...hit(
            "fire",
            rank - 4 + "d6",
            "Apply to creatures inside or within 5 feet of the column, even on critical save success.",
          ),
          defense: "None",
        };
      return {
        ...special(
          "fire",
          rank * 2 + "d6",
          "Escape against spell DC or take 50 damage to end encasement. Flyers descend 20 feet. Add " +
            (rank - 4) +
            "d6 heat damage separately on every result, even a critical success.",
        ),
        effects: (g) =>
          failure(g)
            ? [
                effect("Clumsy"),
                {
                  ...effect("Encased"),
                  adjustment: {
                    type: "status",
                    targets: ["Speed"],
                    amount: -10,
                  },
                },
              ]
            : [],
      };
    case "visions of danger":
      return hit(
        "mental",
        rank + 1 + "d8",
        "Check exposure to the illusion on later turns.",
      );
    case "canticle of everlasting grief":
      return {
        ...special(
          "mental",
          "10d6",
          "Suppress status and circumstance bonuses for one round on success, one week on failure or indefinitely on critical failure. Check nearby allies on critical failure.",
        ),
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Frightened",
                  g === "Success" ? 1 : g === "Failure" ? 3 : 4,
                ),
              ],
      };
    case "phantasmagoria":
      return {
        ...special(
          "mental",
          "16d6",
          "Success prevents reactions until the caster’s next turn.",
        ),
        effects: (g) =>
          failure(g) ? [effect("Confused", 1, g === "Failure" ? 6 : 60)] : [],
      };
    case "wails of the damned":
      return {
        ...hit(
          "void",
          "8d10",
          "Success still deals full damage. On failure roll 1d4 separately for drained. Critical failure gives drained 4.",
        ),
        scaling: [2, 1, 1, 0],
        reminder: true,
        effects: (g) =>
          g === "Critical failure" ? [effect("Drained", 4)] : [],
      };
    case "needle darts":
      return hit(
        "piercing",
        rank + 2 + "d4",
        "Use the held metal’s properties. A critical hit adds " +
          rank +
          " persistent bleed.",
      );
    case "divine lance":
      return hit("spirit", rank + 1 + "d4", "Roll a ranged spell attack.");
    case "void warp":
      return {
        ...hit(
          "void",
          rank + 1 + "d4",
          "A critical failure also causes enfeebled 1 for a round.",
        ),
        effects: (g) =>
          g === "Critical failure" ? [effect("Enfeebled", 1, 6)] : [],
      };
    case "vitality lash":
      return hit(
        "vitality",
        rank + 1 + "d6",
        "Target a creature with void healing.",
      );
    case "gouging claw":
      return hit(
        variant === "Piercing" ? "piercing" : "slashing",
        rank + 1 + "d6",
        "Use slashing or piercing. Also deal " +
          (rank + 1) +
          " persistent bleed, doubled on a critical hit.",
      );
    case "caustic blast":
      return hit(
        "acid",
        Math.ceil(rank / 2) + "d8",
        "A critical failure adds " +
          Math.ceil(rank / 2) +
          " persistent acid damage.",
      );
    case "tangle vine": {
      const duration = rank >= 4 ? 60 : rank >= 2 ? 12 : 6;
      return {
        hint: "On a hit, reduce Speeds by 10 feet. A critical hit also immobilizes. Escape against the spell DC ends both effects.",
        reminder: true,
        effects: (g) =>
          failure(g)
            ? []
            : [
                {
                  ...effect("Tangle Vine", 1, duration),
                  adjustment: {
                    targets: ["Speed"],
                    type: "circumstance",
                    amount: -10,
                  },
                },
                ...(g === "Critical success"
                  ? [effect("Immobilized", 1, duration)]
                  : []),
              ],
      };
    }
    case "hydraulic push":
      return hit(
        "bludgeoning",
        2 * rank + 1 + "d6",
        "Push the target 5 feet on a hit or 10 on a critical hit.",
      );
    case "blazing bolt":
      return hit(
        "fire",
        rank * (actions > 1 ? 2 : 1) + "d6",
        "Roll once per ray at the same attack bonus. Use a different target for each ray.",
      );
    case "floating flame":
      return hit(
        "fire",
        rank + 1 + "d6",
        "Resolve each creature touched by the flame once per round.",
      );
    case "chain lightning":
      return hit(
        "electricity",
        rank + 2 + "d12",
        "Use the same damage roll for the chain. A critical success stops it.",
      );
    case "howling blizzard":
      return hit(
        "cold",
        rank * 2 + "d6",
        actions === 3 ? "30-foot burst." : "60-foot cone.",
      );
    case "hydraulic torrent":
      return hit(
        "bludgeoning",
        rank * 2 + "d6",
        "Resolve forced movement separately.",
      );
    case "vampiric feast":
    case "vampiric exsanguination":
      return hit(
        "void",
        rank * 2 + "d6",
        "Grant the caster temporary HP for 1 minute equal to half the " +
          (key === "vampiric feast"
            ? "target’s final damage."
            : "largest final damage taken by any one target."),
      );
    case "phantasmal calamity":
      return hit(
        "mental",
        rank * 2 - 1 + "d6",
        "On a critical failure also check Reflex against the illusion.",
      );
    case "wall of fire":
      return hit("fire", rank + "d6", "Apply when exposed to the wall.");
    case "execute":
      return hit(
        variant === "Void healing" ? "vitality" : "void",
        String(rank * 10),
        "Use vitality damage against a target with void healing.",
      );
    case "implosion":
      return hit(
        "untyped",
        String(75 + (rank - 9) * 10),
        "Choose a different creature each round.",
      );
    case "holy light": {
      const fire = 2 * rank - 1 + "d6";
      const unholy = variant === "Unholy target";
      return {
        ...hit(
          unholy ? "fire + spirit" : "fire",
          unholy ? fire + "+" + fire : fire,
          "Counteract magical darkness in the ray’s path. Resolve fire and any spirit damage separately.",
        ),
        reminder: true,
      };
    }
    case "grim tendrils":
      return {
        ...hit(
          "void",
          2 * rank + "d4",
          "Failed saves add " +
            rank +
            " persistent bleed against living creatures. Double it on critical failure.",
        ),
        scaling: standard,
      };
    case "acid grip":
      return {
        ...hit(
          "acid",
          Math.floor(rank / 2) * 2 + "d8",
          "Move the creature up to 5 feet on success, 10 on failure or 20 on critical failure. Failed saves add " +
            Math.floor(rank / 2) +
            "d6 persistent acid. Apply −10 feet status to Speeds while it lasts.",
        ),
        scaling: standard,
      };
    case "vision of death":
      return {
        ...hit(
          "mental",
          rank * 2 + "d6",
          "Check for death at 0 HP. On a critical failure, fleeing ends when frightened ends.",
        ),
        scaling: standard,
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Critical failure"
              ? [effect("Frightened", 4), effect("Fleeing")]
              : [effect("Frightened", g === "Success" ? 1 : 2)],
      };
    case "phantom pain":
      return {
        ...hit(
          "mental",
          rank * 2 + "d4",
          "Failed saves add " +
            rank +
            "d4 persistent mental damage. Remove it when sickened ends.",
        ),
        scaling: [1, 1, 1, 0],
        effects: (g) =>
          failure(g) ? [effect("Sickened", g === "Failure" ? 1 : 2, 60)] : [],
      };
    case "divine wrath":
      return {
        ...hit(
          "spirit",
          rank + "d10",
          "On a critical failure, slowed ends when sickened ends.",
        ),
        scaling: [1, 1, 0.5, 0],
        effects: (g) =>
          g === "Critical failure"
            ? [effect("Sickened", 2), effect("Slowed")]
            : g === "Failure"
              ? [effect("Sickened")]
              : [],
      };
    case "stupefy":
      return {
        hint: "The save sets the severity and duration of stupefied.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Stupefied",
                  g === "Success" ? 1 : g === "Failure" ? 2 : 3,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "blindness":
      return {
        hint: "After the save the target is temporarily immune for one minute.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Blinded",
                  1,
                  g === "Success" ? 6 : g === "Failure" ? 60 : 0,
                ),
              ],
      };
    case "dizzying colors":
      return {
        hint: "Use the final Will result for the visual effects.",
        effects: (g) =>
          g === "Critical failure"
            ? [effect("Stunned", 1, 6), effect("Blinded", 1, 60)]
            : g === "Failure"
              ? [
                  effect("Stunned"),
                  effect("Blinded", 1, 6),
                  effect("Dazzled", 1, 60),
                ]
              : g === "Success"
                ? [effect("Dazzled", 1, 6)]
                : [],
      };
    case "revealing light":
      return {
        hint: "Also check concealment and invisibility.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Dazzled",
                  1,
                  g === "Success" ? 12 : g === "Failure" ? 60 : 600,
                ),
              ],
      };
    case "sure footing":
      return {
        hint:
          "Counteract a source of " +
          counteractConditions(key, rank).join(", ") +
          ". A near miss can suppress it until your next turn.",
      };
    case "fortissimo composition":
      return {
        hint: "If your next action is Courageous Anthem, Rallying Anthem or Song of Strength, check Performance against the highest target Will DC or the GM’s DC.",
      };
    case "lingering composition":
      return {
        hint: "If you follow with a one-round composition cantrip, check Performance against the standard DC of the highest target level or the GM’s DC.",
      };
    case "shatter":
      return {
        hint: "Deal sonic damage to one unattended object. Apply any remaining damage to that object.",
      };
    case "one with plants":
    case "one with stone":
      return {
        hint:
          variant === "Transform"
            ? "Assume the chosen form for 8 hours. Check the form’s special defenses."
            : "Merge for 10 minutes. Damage to the host can expel you and deal 10d6 damage.",
      };
    case "cackle":
      return {
        hint: "Sustain one spell with a free action. Apply its usual Sustain effects.",
      };
    case "medusa's wrath":
      return {
        hint: "Resolve an unarmed Strike. On a hit select Hit or Critical hit on the target sheet to track Slowed and end-of-turn Fortitude saves.",
        atTable: variant === "Strike",
      };
    case "symphony of the unfettered heart":
      return {
        hint:
          "Roll Performance against the source DC to counteract " +
          counteractConditions(key, rank).join(", ") +
          ". After failure, wait a day before trying this effect on this target again.",
      };
    case "lock":
      return {
        hint:
          rank >= 2
            ? "Secure the closure indefinitely. Spend 6 gp of precious metals."
            : "Secure the closure until daily preparations.",
      };
    case "peaceful rest":
      return {
        hint:
          "Prevent decay and pause time toward resurrection limits. " +
          (rank >= 5
            ? "Use embalming fluid worth 6 gp for an unlimited duration."
            : "Lasts until daily preparations."),
      };
    case "untamed form": {
      const shape = variant ?? "Pest Form";
      const info = battleForm(shape.toLowerCase(), rank);
      return {
        hint:
          (info?.hint ?? "Take Pest Form for 10 minutes.") +
          " Confirm any required shape feat. Gain +2 status on attacks only when using your own modifier.",
      };
    }
    case "inner upheaval":
      return {
        type: (variant ?? "Force").toLowerCase(),
        damage: Math.ceil(rank / 4) + "d6",
        hint: "Make an unarmed Strike or Flurry of Blows with +1 status to the attacks. Add the selected damage to each hit, choosing separately for each Strike.",
      };
    case "primal summons":
      return {
        hint:
          "Enhance your next Summon Animal or Summon Plant or Fungus. " +
          {
            Air: "Fly 60 feet.",
            Earth:
              "Burrow 20 feet, reduce land Speed by 10 feet (minimum 5), resist physical 5.",
            Fire: "Strikes add 1d6 fire. Resist fire 10, weakness 5 to cold and water.",
            Metal: "Strikes add 1d6 electricity. Resist electricity 5.",
            Water:
              "Swim 60 feet and resist fire 5. Shove after a melee attack for one action, ignoring multiple attack penalty.",
            Wood: "Climb 30 feet. Resist bludgeoning and piercing 2.",
          }[variant ?? "Air"],
      };
    case "ancestral memories":
      return {
        hint:
          (variant === "Enemy save"
            ? "One enemy within 60 feet takes a status penalty of " +
              (rank >= 8 ? 3 : rank >= 5 ? 2 : 1) +
              " to its next save against your spell"
            : "Gain +" +
              (rank >= 8 ? 3 : rank >= 5 ? 2 : 1) +
              " status to your next spell attack") + " before your turn ends.",
      };
    case "spell riposte":
      return {
        hint: "Counteract a spell that targets you. On success the original caster becomes the target in your place. Area effects are ineligible.",
      };
    case "detect poison":
      return {
        hint:
          rank >= 2
            ? "Learn the number and kinds of poisons present."
            : "Detect the presence of poison. Other poisonous substances can mask it.",
      };
    case "perfected body":
      return {
        hint: "After an eligible save fails, turn a critical failure into a failure or a failure into a success.",
      };
    case "perfected mind":
      return {
        hint: "Retry the original Will save against one mental effect. Keep the better outcome. One retry per effect.",
      };
    case "battlefield persistence":
      return {
        hint: "Gain +2 status to this save. Treat your level as two higher when checking incapacitation.",
      };
    case "unimpeded stride":
      return {
        hint:
          "Escape all magical sources of Grabbed and Immobilized of rank " +
          rank +
          " or lower. Then Stride, ignoring difficult terrain and status and circumstance penalties to Speed.",
      };
    case "community restoration":
      return {
        hint: "When a wizard slot benefits willing allies without damage, take temporary HP and divide an equal pool among affected allies.",
      };
    case "raise dead":
      return {
        hint: "For a willing soul with a relatively intact body, within 3 days of death. Confirm GM approval, any lasting changes and a week of debilitation.",
      };
    case "nature's bounty":
      return {
        hint: "Create one fruit or vegetable in a free hand. Consume with Interact within 1 minute for a meal and healing.",
      };
    case "mending":
      return {
        hint:
          "Repair up to " +
          5 * rank +
          " HP of an intact object. Confirm materials, Bulk and any magic with the GM.",
      };
    case "restorative moment":
      return {
        hint: "Reduce Doomed and Drained by 1. Attempt a save for each affliction with stages of at most a day. Then gain immunity for 1 day.",
      };
    case "tidal surge":
      return {
        defense: variant === "Unwilling target" ? "Fortitude" : "None",
        hint: "Move up to 10 feet on land or 20 feet in water. An unwilling target avoids movement on a successful Fortitude save.",
        reminder: true,
      };
    case "agile feet":
      return {
        hint: "Gain +5 feet to Speed and ignore difficult terrain this turn. Step, Stride, Tumble Through or use another eligible Speed as part of casting.",
      };
    case "grease":
      if (variant === "Item")
        return {
          reminder: true,
          hint: "Use Reflex or Acrobatics for an item of at most 1 Bulk. On failure take −2 circumstance to checks with a held item, or drop it on critical failure. Picking up an unattended item requires success.",
        };
      return {
        hint: "On the surface use Reflex or Acrobatics to stay upright. When moving onto the surface, Step and Crawl avoid the check.",
        reminder: true,
        effects: (g) => (failure(g) ? [effect("Prone")] : []),
      };
    case "disintegrate":
      if (variant === "Object or force construct")
        return {
          defense: "AC",
          hint: "On a hit destroy up to a 10-foot cube of an unattended object or a force construct. Artifacts and comparable objects are exempt. No Fortitude save.",
        };
      if (variant === "Save after hit" || variant === "Save after critical hit")
        return {
          ...hit(
            "untyped",
            2 * rank + "d10",
            "Use the save before a critical hit’s adjustment. Apply this damage once. At 0 HP the creature disintegrates, leaving its gear.",
          ),
          defense: "Fortitude",
          basic: true,
          reminder: true,
          scaling: variant === "Save after hit" ? standard : [2, 2, 1, 0.5],
        };
      return {
        atTable: true,
        // Damage follows a separate Fortitude save. Never multiply a
        // GM-resolved total by the critical attack multiplier.
        scaling: [0, 0, 1, 1],
        hint:
          "On a hit, the target makes a basic Fortitude save against " +
          rank * 2 +
          "d10. A critical hit worsens the save by one degree. Enter resolved damage or use a save mode with a known hit. Spend the cast only once. Check destruction separately for objects or force constructs.",
      };
  }
}
function spellDetails(
  name: string,
  rank: number,
  actions: number,
  variant?: string,
): SpellGuide | undefined {
  const save = (
    defense: Save,
    type: string,
    damage: string,
    hint: string,
  ): SpellGuide => ({
    defense,
    type,
    damage,
    hint,
    traits: type === "mental" ? "mental, nonlethal" : type,
    actions: 2,
    basic: true,
  });
  const attack = (type: string, damage: string, hint: string): SpellGuide => ({
    defense: "AC",
    type,
    damage,
    hint,
    traits: type === "bludgeoning" ? "attack" : "attack, " + type,
    actions: 2,
  });
  switch (name.trim().toLowerCase()) {
    case "earthquake":
      return variant === "Collapse"
        ? {
            ...save(
              "Reflex",
              "bludgeoning",
              "11d6",
              "On critical failure the target also falls into a fissure.",
            ),
            reminder: true,
            effects: (g) => (g === "Critical success" ? [] : [effect("Prone")]),
          }
        : {
            defense: "Reflex",
            actions: 3,
            traits: "earth",
            hint: "Save at the start of your turn to avoid a 40-foot fissure. Resolve falls separately.",
          };
    case "wrathful storm":
      if (variant === "Hail")
        return save(
          "Fortitude",
          "bludgeoning",
          "4d10",
          "Each creature in or under the cloud saves.",
        );
      if (variant === "Lightning")
        return save(
          "Reflex",
          "electricity",
          "7d6",
          "Resolve up to ten chosen creatures separately.",
        );
      return {
        defense: "None",
        actions: 3,
        traits: "cold",
        damage: "4d8",
        type: "cold",
        hint: "No save. The snow conceals creatures and makes the ground difficult terrain.",
      };
    case "fireball":
      return save(
        "Reflex",
        "fire",
        2 * rank + "d6",
        "20-foot burst. Roll damage once for the area.",
      );
    case "lightning bolt":
      return save(
        "Reflex",
        "electricity",
        rank + 1 + "d12",
        "120-foot line. Resolve each target separately.",
      );
    case "electric arc":
      return save(
        "Reflex",
        "electricity",
        rank + 1 + "d4",
        "One or two targets within 30 feet. Expand the limits below to add a second target. Roll damage once and resolve each save separately.",
      );
    case "frostbite":
      return {
        ...save(
          "Fortitude",
          "cold",
          rank + 1 + "d4",
          "Critical failure also gives weakness " +
            rank +
            " to bludgeoning until the caster’s next turn.",
        ),
        effects: (g) =>
          g === "Critical failure" ? [effect("Frostbite", rank, 6)] : [],
      };
    case "breathe fire":
      return save(
        "Reflex",
        "fire",
        2 * rank + "d6",
        "15-foot cone. Each creature saves separately.",
      );
    case "harm":
      if (variant === "Undead target")
        return {
          defense: "None",
          actions,
          traits: "void",
          healing: rank + "d8" + (actions === 2 ? "+" + rank * 8 : ""),
          hint: "Restore HP with void energy.",
        };
      return {
        ...save(
          "Fortitude",
          "void",
          rank + "d8",
          "Living targets save against void damage.",
        ),
        actions,
      };
    case "daze":
      return {
        ...save(
          "Will",
          "mental",
          Math.ceil(rank / 2) + "d6",
          "Critical failure also causes stunned 1.",
        ),
        effects: (g) => (g === "Critical failure" ? [effect("Stunned")] : []),
      };
    case "toxic cloud":
      return {
        ...save(
          "Fortitude",
          "poison",
          rank + 1 + "d8",
          "Breathing creatures save when starting a turn in the cloud.",
        ),
        actions: 3,
        traits: "death, poison",
      };
    case "thunderstrike":
      return {
        ...save(
          "Reflex",
          "electricity",
          rank + "d12+" + rank + "d4",
          "Electricity plus sonic. Check each damage type separately for mitigation. Metal armor gives −1 circumstance to the save and clumsy 1 for one round if damaged.",
        ),
        traits: "electricity, sonic",
        type: "electricity + sonic",
      };
    case "command":
      return {
        defense: "Will",
        actions: 2,
        traits: "mental, linguistic, auditory",
        hint: "On failure obey on your first action next turn, on critical failure use all actions. Check restrictions on reactions.",
      };
    case "enfeeble":
      return {
        defense: "Fortitude",
        traits: "manipulate, concentrate",
        actions: 2,
        hint: "Success gives enfeebled 1 for a round. Failure gives enfeebled 2 for one minute, critical failure 3.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Enfeebled",
                  g === "Success" ? 1 : g === "Failure" ? 2 : 3,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "confusion":
      return {
        defense: "Will",
        actions: 2,
        traits: "emotion, mental",
        hint: "Success causes stunned 1. Failure causes confusion for one minute with a new save at turn end. Critical failure prevents that repeat save.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Success"
              ? [effect("Stunned")]
              : [effect("Confused", 1, 60)],
      };
    case "suggestion":
      return {
        defense: "Will",
        actions: 2,
        traits: "incapacitation, linguistic, mental, subtle",
        hint: "On failure follow a valid suggestion for up to a minute, or an hour on critical failure. Check restrictions.",
      };
    case "fear":
      return {
        defense: "Will",
        traits: "emotion, fear, mental",
        actions: 2,
        hint: "Success gives frightened 1, failure 2, critical failure 3 and fleeing for one round.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Critical failure"
              ? [effect("Frightened", 3), effect("Fleeing", 1, 6)]
              : [effect("Frightened", g === "Failure" ? 2 : 1)],
      };
    case "slow":
      return {
        defense: "Fortitude",
        traits: "manipulate, concentrate",
        actions: 2,
        hint: "Success gives slowed 1 for one round. Failure gives slowed 1 for a minute, critical failure slowed 2.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Slowed",
                  g === "Critical failure" ? 2 : 1,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "ignition":
      return attack(
        "fire",
        rank + 1 + (variant === "Melee attack" ? "d6" : "d4"),
        "On a critical hit add " +
          rank +
          (variant === "Melee attack" ? "d6" : "d4") +
          " persistent fire separately.",
      );
    case "eldritch lance":
      return {
        ...attack(
          "mental",
          rank + 1 + "d6",
          "Make a ranged spell attack against one creature within 30 feet.",
        ),
        traits: "attack, cantrip, concentrate, manipulate, mental",
        source: eldritchLance.source,
      };
    case "telekinetic projectile":
      return attack(
        variant?.toLowerCase() ?? "bludgeoning",
        rank + 1 + "d6",
        "Use the object’s damage type, bludgeoning, piercing or slashing.",
      );
    case "force barrage": {
      const n = actions * Math.ceil(rank / 2);
      return {
        defense: "None",
        actions,
        damage: shardDamage(n),
        type: "force",
        traits: "force",
        hint:
          "Automatically hits. Assign " +
          n +
          (n === 1
            ? " shard."
            : " shards. Expand the limits below to split them.") +
          " Combine shards for each target before bonuses and resistances.",
      };
    }
    case "heal":
      if (variant === "Undead target")
        return save(
          "Fortitude",
          "vitality",
          rank + "d8",
          "Undead targets save against vitality damage.",
        );
      return {
        defense: "None",
        actions,
        traits: "healing, vitality",
        healing: rank + "d8" + (actions === 2 ? "+" + 8 * rank : ""),
        hint: "Touch for one action, 30 feet for two, 30-foot emanation for three.",
      };
    case "soothe":
      return {
        defense: "None",
        actions: 2,
        traits: "healing, mental, emotion",
        healing: rank + "d10+" + 4 * rank,
        hint: "Also grant +2 status to saves against mental effects for one minute.",
      };
    case "shield":
      return {
        defense: "None",
        actions: 1,
        traits: "force",
        hint:
          "+1 circumstance to AC until next turn. Block with Hardness " +
          5 * Math.ceil(rank / 2) +
          ", including magical damage. Blocking ends the spell and starts a 10-minute cooldown.",
      };
    case "gravity weapon":
      return {
        defense: "None",
        actions: 1,
        traits: "focus, ranger",
        hint: "For one minute, the first weapon Strike each round gains +2 status damage per weapon damage die.",
      };
    case "guidance":
      return {
        defense: "None",
        actions: 1,
        traits: "",
        hint: "+1 status to one eligible check before your next turn. Track the target’s one-hour immunity.",
      };
    case "haste":
      return {
        defense: "None",
        actions: 2,
        traits: "manipulate, concentrate",
        hint: "Quickened for one minute. Use the extra action to Strike or Stride.",
      };
    case "heroism":
      return {
        defense: "None",
        actions: 2,
        traits: "mental",
        hint:
          "For 10 minutes, +" +
          Math.floor(rank / 3) +
          " status to attacks, saves, Perception and skills.",
      };
    case "breath of life":
      return {
        defense: "None",
        actions: -1,
        traits: "healing, vitality",
        healing: 5 + Math.floor((rank - 5) / 2) + "d8",
        hint: "A living creature would die. Check the range, cause of death and exceptions.",
      };
  }
}
