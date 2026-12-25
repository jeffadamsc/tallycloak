import { prerequisiteSkills } from "./skill-options.ts";
import { domainOptions } from "../content/domains.ts";
import { wildChoices } from "./wild-choices.ts";
import { meetsWildRequirement } from "./wild.ts";
import { gateChoices, kineticRequirement } from "./gates.ts";
import {
  coreFeat,
  hasPrerequisite,
  unmetCoreRequirement,
} from "../content/core-feats.ts";
import { optionsFor } from "../content/options.ts";
import { dualFeatures, otherProgress } from "./dual.ts";
import { mythicOptions } from "./mythic.ts";
import { callings, destinies } from "../content/mythic.ts";
import { classes, paths, type Attribute } from "../content/creation.ts";
import type { Creation, Progress } from "./progression.ts";
import { qiChoices, qiField, qiSpells } from "./qi.ts";
type Selections = Record<string, string>;
type Field = { label: string; options: string[]; value: string };

export const vessels: Record<string, string> = {
  "Custodian of Groves and Gardens": "Garden of Healing",
  "Steward of Stone and Fire": "Earth’s Bile",
  "Crafter in the Vault": "Traveling Workshop",
  "Echo of Lost Moments": "Store Time",
  "Impostor in Hidden Places": "Discomfiting Whisper",
  "Lamentation of Sinister Deals": "Wish Market",
  "Lurker in Devouring Dark": "Devouring Dark Form",
  "Monarch of the Fey Courts": "Nymph’s Grace",
  "Reveler in Lost Glee": "Trickster’s Mirrors",
  "Shepherd of Errant Winds": "Gift of the Anemos",
  "Speaker in Sibilance": "Crown of Prophets",
  "Stalker in Darkened Boughs": "Darkened Forest Form",
  "Vanguard of Roaring Waters": "River Carving Mountains",
  "Witness to Ancient Battles": "Embodiment of Battle",
};
const ikons = [
  "Gleaming Blade",
  "Scar of the Survivor",
  "Mirrored Aegis",
  "Bands of Imprisonment",
  "Barrow’s Edge",
  "Fetching Bangles",
  "Eye-Catching Spot",
  "Gaze Sharp as Steel",
  "Hands of the Wildling",
  "Horn of Plenty",
  "Mortal Harvest",
  "Noble Branch",
  "Pelt of the Beast",
  "Shadow Sheath",
];
const tactics = [
  "Gather to Me!",
  "Pincer Attack",
  "Shields Up!",
  "Strike Hard!",
  "Defensive Retreat",
  "Mountaineering Training",
  "Naval Training",
  "Passage of Lines",
  "Protective Screen",
  "Shadows in the Moonlight",
  "Coordinating Maneuvers",
  "Double Team",
  "End It!",
  "Reload!",
  "Tactical Takedown",
];
export function decisions(
  d: Pick<Creation, "role" | "path" | "key" | "mythic" | "dual"> &
    Partial<Pick<Creation, "choices" | "ancestry" | "heritage" | "deity">>,
  level: number,
  p?: Progress,
  selected: Selections = {},
  secondary = false,
) {
  const result: Field[] = [];
  const { role, path } = d;
  const past: Selections = Object.assign(
    {},
    p?.origin?.features,
    ...(p?.journal ?? []).map((j) => j.selection?.features),
  );
  const seen = new Set([
    ...Object.values(past),
    ...(p?.journal ?? []).flatMap((j) =>
      Object.values(j.selection?.features ?? {}),
    ),
  ]);
  function choice(label: string, list: string[], allowRepeat = false) {
    const options = list.filter((x) => allowRepeat || !seen.has(x));
    const value = options.includes(selected[label])
      ? selected[label]
      : options[0];
    if (value) {
      result.push({ label, value, options });
      seen.add(value);
    }
    return value;
  }
  if (!secondary) wildChoices(d, level, p, past, choice);
  if (
    !secondary &&
    ((level === 1 &&
      [d, d.dual].some(
        (x) => x?.role === "Cleric" && x.path === "Cloistered Cleric",
      )) ||
      Object.values(d.choices ?? {}).includes("Domain Initiate"))
  ) {
    const { options } = domainOptions(d.deity ?? p?.origin?.deity);
    // Keep the field visible if the deity grants no eligible domain.
    if (!choice("Domain", options, true))
      result.push({ label: "Domain", options, value: "" });
  }
  // One shared tradition, even for two level-one feats or Monk Dedication.
  const qi = Object.entries(d.choices ?? {}).filter(([, feat]) =>
    qiChoices(feat),
  );
  if (qi.length) {
    const { tradition, labels } = qiSpells(p);
    if (!tradition) choice("Qi tradition", ["Divine", "Occult"], true);
    for (const label of labels) seen.add(label);
    for (const [slot, feat] of qi) choice(qiField(slot), qiChoices(feat)!);
  }
  if (d.mythic || p?.origin?.mythic) {
    if (level === 1) choice("Mythic Calling", callings);
    else if (level === 12) choice("Mythic destiny", destinies);
    else if (level % 2 === 0) {
      const calling = past["Mythic Calling"],
        destiny = past["Mythic destiny"];
      choice("Mythic feat", mythicOptions(level, calling, destiny));
    }
  }
  if (role === "Thaumaturge") {
    const availableImplements = paths.Thaumaturge.filter((x) => x !== path);
    if (level === 5 || level === 15)
      choice(
        level === 5 ? "Second implement" : "Third implement",
        availableImplements,
      );
    if (level === 7 || level === 17)
      choice(
        level === 7 ? "Adept implement" : "Paragon implement",
        [path, past["Second implement"]].filter(Boolean),
        true,
      );
  }
  if (role === "Exemplar") {
    if (level === 1) for (let i = 1; i <= 3; i++) choice("Ikon " + i, ikons);
    if (level === 3)
      choice("Root epithet", [
        "The Brave",
        "The Cunning",
        "The Deft",
        "The Mournful",
        "The Proud",
        "The Radiant",
      ]);
    if (level === 7)
      choice("Dominion epithet", [
        "Peerless under Heaven",
        "Born of the Bones of the Earth",
        "Dancer in the Seasons",
        "Of Verse Unbroken",
        "Plunderer of the Hive’s Riches",
        "Restless as the Tides",
        "Trespasser in Death’s Realm",
        "Whose Cry is Thunder",
      ]);
    if (level === 15)
      choice("Sovereignty epithet", [
        "Teacher of Heroes",
        "Healer of the World",
        "The Last Ruler",
        "Thief of Moonlight",
      ]);
  }
  if (role === "Necromancer" && level === 1)
    choice("Fatal method", ["Puppeteer", "Reaper"]);
  if (role === "Psychic" && level === 1)
    choice(
      "Subconscious mind",
      d.key === "Cha"
        ? ["Emotional Acceptance", "Wandering Reverie"]
        : ["Precise Discipline", "Gathered Lore"],
    );
  if (role === "Commander" && [1, 7, 15, 19].includes(level)) {
    const list =
      level === 1
        ? tactics
        : [
            ...tactics,
            "Alley-Oop",
            "Demoralizing Charge",
            "Seek and Destroy",
            "Take the High Ground",
          ];
    for (let i = 1; i <= (level === 1 ? 5 : 2); i++)
      choice(
        "Tactic " +
          (i + (level === 1 ? 0 : level === 7 ? 5 : level === 15 ? 7 : 9)),
        list,
      );
  }
  if (role === "Animist") {
    if (level === 1) {
      choice("Primary apparition", Object.keys(vessels));
      choice("Second apparition", Object.keys(vessels));
    }
    if (level === 7 || level === 15)
      choice(
        level === 7 ? "Third apparition" : "Fourth apparition",
        Object.keys(vessels),
      );
  }
  if (role === "Kineticist")
    gateChoices(path, level, p, Object.values(d.choices ?? {}), choice);
  const dual = d.dual ?? p?.origin?.dual;
  if (dual) {
    for (const f of decisions(
      {
        role: dual.role,
        path: dual.path,
        key: dual.key,
        choices:
          dual.role === "Kineticist"
            ? Object.fromEntries(
                Object.entries(d.choices ?? {}).filter(
                  ([, f]) => !qiChoices(f),
                ),
              )
            : undefined,
      },
      level,
      p?.origin?.dual ? otherProgress(p) : undefined,
      dualFeatures(selected),
      true,
    ))
      result.push({ ...f, label: "Second · " + f.label });
  }
  return result;
}
export function selectionOf(fields: Field[]): Selections | undefined {
  if (fields.length)
    return Object.fromEntries(fields.map((f) => [f.label, f.value]));
}
export function verifySelections(fields: Field[], selected?: Selections) {
  const domain = fields.find((f) => f.label === "Domain");
  if (domain && (!domain.value || domain.value !== selected?.Domain))
    throw new Error(
      "Choose a domain granted by your deity for Domain Initiate.",
    );
  // Older journals and manual profiles may predate guided feature choices.
  if (!selected && fields.some((x) => x.label.startsWith("Qi ")))
    throw new Error("Choose your qi spell and confirm your tradition.");
  if (!selected && fields.some((x) => x.label.startsWith("Second · ")))
    throw new Error("Choose the second class features.");
  if (!selected && fields.some((x) => x.label.startsWith("Mythic ")))
    throw new Error("Choose the required Mythic option for this level.");
  if (
    !selected &&
    fields.some((f) =>
      /^(Animal |Habitat|Second animal attack|Natural sense|Observed skill|Awakened cantrip|Speaker |Camouflage terrain|Pantheon cantrip|Crafting specialty|Magiphage tradition|Sequestered cantrip|Secondary adaptation|Evolution |Replace )/.test(
        f.label,
      ),
    )
  )
    throw Error("Complete your ancestry choices.");
  if (!selected) return;
  for (const field of fields)
    if (field.value !== selected[field.label])
      throw new Error("Review " + field.label + " and its prerequisites.");
  if (Object.keys(selected).length !== fields.length)
    throw new Error("Review the class features for this level.");
}

const requirements = new Map(
  Object.entries({
    "Mature Animal Companion": "Animal Companion",
    "Incredible Companion": "Mature Animal Companion",
    "Specialized Companion": "Incredible Companion",
    "Incredible Construct Companion": "Advanced Construct Companion",
    "Paragon Companion": "Incredible Construct Companion",
    "Incredible Ferocity": "Orc Ferocity",
    "Undying Ferocity": "Orc Ferocity",
    "Rampaging Ferocity": "Orc Ferocity",
    "Tongue Tether": "Long Tongue",
    "Monster Warden": "Monster Hunter",
    "Gigaton Strike": "Megaton Strike",
    "Improved Reflexive Shield": "Reflexive Shield",
    "Towering Size": "Hulking Size",
    "Seven-Part Link": "Paired Link",
    "Elaborate Talisman Esoterica": "Talisman Esoterica",
    "Grand Talisman Esoterica": "Elaborate Talisman Esoterica",
    "Shared Warding": "Esoteric Warden",
    "Secondary Detonation Array": "Spell Protection Array",
    "Alchemical Shot": "Munitions Crafter",
  }),
);
const pathRestrictions = new Map(
  Object.entries({
    "Inventor/Collapse Armor": "Armor",
    "Inventor/Diving Armor": "Armor",
    "Inventor/Soaring Armor": "Armor",
    "Inventor/Electrify Armor": "Armor",
    "Inventor/Collapse Construct": "Construct",
    "Inventor/Advanced Construct Companion": "Construct",
    "Inventor/Dual-Form Weapon": "Weapon",
    "Magus/Distracting Spellstrike": "Laughing Shadow",
    "Magus/Devastating Spellstrike": "Inexorable Iron",
    "Magus/Recharging Flurry": "Twisting Tree",
    "Magus/Starlit Eyes": "Starlit Span",
    "Magus/Exploding Bullet": "Volatile Spark",
    "Magus/Killshot’s Report": "Volatile Spark",
    "Psychic/Warp Space": "The Unbound Step",
  }),
);
export function missingRequirement(
  name: string,
  role: string,
  path: string,
  taken: string[],
  attrs?: Record<Attribute, number>,
  context?: {
    level: number;
    skills: Record<string, number>;
    slot?: string;
    classSkill?: string;
    origin?: Creation;
    archetype?: boolean;
  },
) {
  if (role === "Kineticist") {
    const requires = kineticRequirement(name, path, taken, context?.origin);
    if (requires) return requires;
  }
  const rule = coreFeat(name);
  const requirement = rule?.requires;
  if (requirement && context) {
    const { level, origin, skills, slot, classSkill } = context;
    if (origin && !meetsWildRequirement(rule.id, origin, taken))
      return requirement;
    if (
      rule.id === 5330 &&
      origin &&
      origin.heritage !== "Budding Speaker Centaur" &&
      ![origin, origin.dual].some(
        (x) =>
          x &&
          ([
            "Druid",
            "Cleric",
            "Oracle",
            "Champion",
            "Ranger",
            "Animist",
          ].includes(x.role) ||
            ["Divine", "Primal"].includes(
              optionsFor(x.role, x.path).tradition ?? "",
            )),
      ) &&
      !taken.some((x) =>
        [
          "Blessed One Dedication",
          "Druid Dedication",
          "Cleric Dedication",
        ].includes(x),
      ) &&
      origin.background !== "Blessed"
    )
      return requirement;
    const core = unmetCoreRequirement(
      name,
      prerequisiteSkills(
        skills,
        taken,
        origin ?? { role, path },
        rule.kind === "Skill",
      ),
      taken,
      attrs,
      slot,
      classSkill,
    );
    if (core) return core;
    if (name === "Master of Many Styles") {
      const stance =
        role === "Fighter" ? "Opening Stance (Fighter)" : "Reflexive Stance";
      if (!hasPrerequisite(taken, stance)) return stance;
    }
    if (
      requirement.includes("Debilitating Strike") &&
      (role !== "Rogue" || context.archetype || level < 9)
    )
      return "Debilitating Strike";
    const perception = requirement.match(
      /(expert|master|legendary) in Perception/i,
    );
    if (perception) {
      const rank = (owner: string) =>
        1 + (classes[owner]?.training[0].filter((n) => n <= level).length ?? 0);
      const best = Math.max(
        rank(origin?.role ?? role),
        origin?.dual ? rank(origin.dual.role) : 0,
        taken.includes("Canny Acumen (Perception)") ? (level >= 17 ? 3 : 2) : 0,
      );
      if (
        best <
        ["", "", "expert", "master", "legendary"].indexOf(
          perception[1].toLowerCase(),
        )
      )
        return perception[0];
    }
    if (rule.kind === "Class") {
      const clause = requirement.split(",")[0].toLowerCase();
      const type = clause.match(
        / (racket|muse|methodology|mystery|cause|doctrine|research field|order)$/,
      )?.[1];
      if (type) {
        const hasPath = clause.split(" or ").some((option) => {
          const required = option.replace(new RegExp(" " + type + "$"), "");
          return (
            required === path.toLowerCase() ||
            (required === "flame" && path === "Flames")
          );
        });
        if (!hasPath) return requirement.split(",")[0];
      }
      const tradition = clause.match(/^bloodline that grants (\w+) spells$/);
      if (
        tradition &&
        optionsFor(role, path).tradition?.toLowerCase() !== tradition[1]
      )
        return requirement;
      if (
        name === "Plant Shape" &&
        path !== "Leaf" &&
        !hasPrerequisite(taken, "Untamed Form")
      )
        return requirement;
      if (
        name === "Fuse Stance" &&
        taken.filter(
          (x) =>
            x.endsWith(" Stance") ||
            ["Wild Winds Initiate", "Clinging Shadows Initiate"].includes(x),
        ).length < 2
      )
        return requirement;
      if (
        requirement === "warden spells" &&
        !hasPrerequisite(taken, "Initiate Warden")
      )
        return requirement;
      if (
        requirement === "an animal companion" &&
        !hasPrerequisite(taken, "Animal Companion") &&
        !taken.includes("Beastmaster Dedication")
      )
        return requirement;
      if (origin && role === "Champion") {
        const devotion = origin.devotion ?? "Shields of the Spirit";
        for (const spell of [
          "Lay on Hands",
          "Touch of the Void",
          "Shields of the Spirit",
        ])
          if (
            requirement.includes(spell.toLowerCase()) &&
            devotion !== spell &&
            !(
              spell === "Lay on Hands" &&
              taken.includes("Blessed One Dedication")
            )
          )
            return spell;
      }
      if (
        requirement === "healing font" &&
        origin?.font === "Harm" &&
        !taken.includes("Versatile Font")
      )
        return requirement;
    }
  }
  if (name === "Fast Recovery" && attrs && attrs.Con < 2)
    return "Constitution +2";
  if (name === "Feather Step" && attrs && attrs.Dex < 2) return "Dexterity +2";
  if (
    name.startsWith("Canny Acumen (") &&
    taken.some((x) => x.startsWith("Canny Acumen"))
  )
    return "a single Canny Acumen choice";
  const requires = requirements.get(name);
  if (
    requires &&
    !taken.includes(requires) &&
    !(requires === "Munitions Crafter" && taken.includes("Alchemical Crafting"))
  )
    return requires;
  if (role === "Barbarian" && path) {
    const instinct = coreFeat(name)?.requires?.match(
      /^(animal|dragon|fury|giant|spirit|superstition) instinct$/i,
    );
    if (instinct && instinct[1].toLowerCase() !== path.toLowerCase())
      return instinct[0];
  }
  const requiredPath = pathRestrictions.get(role + "/" + name);
  if (path && requiredPath && path !== requiredPath)
    return requiredPath + (role === "Inventor" ? " innovation" : "");
  if (
    name === "Enhanced Familiar" &&
    role !== "Witch" &&
    !["Familiar", "Leshy Familiar", "Alchemical Familiar"].some((f) =>
      taken.includes(f),
    )
  )
    return "a familiar";
}
