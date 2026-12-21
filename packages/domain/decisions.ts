import { coreFeat } from "../content/core-feats.ts";
import { dualFeatures, otherProgress } from "./dual.ts";
import { callings, destinies, mythicFeats } from "../content/mythic.ts";
import { paths, type Attribute } from "../content/creation.ts";
import type { Creation, Progress } from "./progression.ts";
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
const impulses: Record<string, string[]> = {
  Air: ["Four Winds", "Aerial Boomerang", "Air Cushion", "Whisper on the Wind"],
  Earth: ["Flying Boulder", "Armor in Earth", "Stepping Stones"],
  Fire: ["Flying Flame", "Burning Jet", "Eternal Torch", "Scorching Column"],
  Metal: ["Flashforge", "Metal Carapace", "Magnetic Pinions"],
  Water: ["Ocean’s Balm", "Deflecting Wave", "Tidal Hands", "Winter’s Clutch"],
  Wood: [
    "Fresh Produce",
    "Timber Sentinel",
    "Hardwood Armor",
    "Hail of Splinters",
  ],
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
  d: Pick<Creation, "role" | "path" | "key" | "mythic" | "dual">,
  level: number,
  p?: Progress,
  selected: Selections = {},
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
  if (d.mythic || p?.origin?.mythic) {
    if (level === 1) choice("Mythic Calling", callings);
    else if (level === 12) choice("Mythic destiny", destinies);
    else if (level % 2 === 0) {
      const calling = past["Mythic Calling"],
        destiny = past["Mythic destiny"];
      const list = mythicFeats
        .filter(
          ([gate, , requirement]) =>
            level >= gate &&
            (!requirement ||
              requirement === destiny ||
              calling === requirement + "’s Calling"),
        )
        .sort((a, b) => b[0] - a[0])
        .map((x) => x[1]);
      choice("Mythic feat", list);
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
  if (role === "Kineticist" && level === 1 && Object.hasOwn(impulses, path)) {
    const gate = choice("Kinetic gate", ["Single gate", "Dual gate"]);
    const second =
      gate === "Single gate"
        ? path
        : choice(
            "Second element",
            paths.Kineticist.filter((x) => x !== path),
          );
    choice("First impulse", impulses[path]);
    choice("Second impulse", impulses[second]);
  }
  const dual = d.dual ?? p?.origin?.dual;
  if (dual) {
    for (const f of decisions(
      { role: dual.role, path: dual.path, key: dual.key },
      level,
      p?.origin?.dual ? otherProgress(p) : undefined,
      dualFeatures(selected),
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
  // Older journals and manual profiles may predate guided feature choices.
  if (!selected && fields.some((x) => x.label.startsWith("Second · ")))
    throw new Error("Choose the second class features.");
  if (!selected && fields.some((x) => x.label.startsWith("Mythic ")))
    throw new Error("Choose the required Mythic option for this level.");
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
    "Kineticist/All Shall End in Flames": "Fire",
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
) {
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
