import { wildFeatures, wildSize, wildSpeeds } from "./wild.ts";
import { enhanceSight, mixed, versatile } from "../content/heritages.ts";
import { z } from "zod";
import type { State } from "./model.ts";
export const titles = {
  size: "Size",
  senses: "Senses",
  languages: "Languages",
  traits: "Traits",
  resistances: "Resistances",
  immunities: "Immunities",
  weaknesses: "Weaknesses",
  specials: "Special abilities",
  formulas: "Formulas",
  deity: "Deity",
  alignment: "Alignment",
  age: "Age",
  gender: "Gender",
  pronouns: "Pronouns",
  ethnicity: "Ethnicity",
  nationality: "Nationality",
  height: "Height",
  weight: "Weight",
  player: "Player",
};
export type ProfileField = keyof typeof titles;
export const fields = Object.keys(titles) as ProfileField[];
export const profile = z.record(
  z.enum(fields as [ProfileField, ...ProfileField[]]),
  z
    .string()
    .trim()
    .min(1)
    .max(4000)
    .regex(/^[^<>\x00-\x08\x0b-\x1f]+$/),
);
export type Profile = z.infer<typeof profile>;
const options = new Map(
  Object.entries({
    Athamaru: ["Thalassic", "Alghollthu Azlanti Fey Tien"],
    "Awakened Animal": [
      "",
      "Elven Dwarven Draconic Goblin Halfling Gnomish Orcish",
    ],
    Centaur: ["Fey", "Arboreal Cyclops Dwarven Elven Gnomish Halfling Jotun"],
    Merfolk: ["Thalassic", "Aklo Azlanti Draconic Elven Fey"],
    Minotaur: ["Jotun", "Cyclops Dwarven Fey Petran Sakvroth"],
    Surki: ["Surki", "Elven Fey Sakvroth"],
    Human: ["", "Elven Dwarven Draconic Goblin Halfling Gnomish Orcish"],
    Dwarf: ["Dwarven", "Gnomish Goblin Jotun Orcish Petran Sakvroth"],
    Elf: ["Elven", "Draconic Empyrean Fey Gnomish Goblin Kholo Orcish"],
    Gnome: ["Fey Gnomish", "Draconic Dwarven Elven Goblin Jotun Orcish"],
    Goblin: ["Goblin", "Draconic Dwarven Gnomish Halfling Kholo Orcish"],
    Halfling: ["Halfling", "Dwarven Elven Gnomish Goblin"],
    Leshy: ["Fey", "Draconic Elven Gnomish Goblin Halfling Sakvroth"],
    Orc: ["Orcish", "Goblin Jotun Petran Sakvroth"],
    Catfolk: [
      "Amurrun",
      "Draconic Elven Gnomish Goblin Halfling Iruxi Jotun Fey",
    ],
    Hobgoblin: ["Goblin", "Draconic Dwarven Jotun Halfling Kholo Orcish"],
    Kholo: ["Kholo", "Draconic Elven Fey Iruxi Necril Orcish"],
    Kobold: [
      "Sakvroth",
      "Aklo Diabolic Draconic Dwarven Empyrean Fey Gnomish Petran",
    ],
    Lizardfolk: ["Iruxi", "Amurrun Boggard Draconic Elven Fey Jotun Thalassic"],
    Ratfolk: [
      "Ysoki",
      "Aklo Draconic Dwarven Gnomish Goblin Halfling Kholo Orcish Sakvroth",
    ],
    Tengu: ["Tengu", "Dwarven Elven Halfling Gnomish Goblin Fey"],
    Tripkee: [
      "Tripkee",
      "Boggard Chthonian Draconic Elven Fey Iruxi Thalassic",
    ],
  }),
);
export function suggestedLanguages(ancestry: string) {
  return (
    options.get(ancestry)?.[1].split(" ") ?? options.get("Human")![1].split(" ")
  );
}
export function languagePlan(s: State, custom = s.profile?.languages) {
  const p = s.progress,
    d = p?.origin;
  if (!d || !p || p.source !== "guided") return;
  const { ancestry, role } = s.build;
  const base = [
    "Common",
    ...(options.get(ancestry)?.[0].split(" ") ?? []),
  ].filter(Boolean);
  const learned = p.journal.flatMap((j) =>
    j.selection?.language ? [j.selection.language] : [],
  );
  const druid = role === "Druid" || d.dual?.role === "Druid";
  const granted = [
    ...new Set([...base, ...learned, ...(druid ? ["Wildsong"] : [])]),
  ];
  const nomadic = p.heritage === "Nomadic Halfling";
  const polyglot = p.feats.some((x) => x.label === "Gnome Polyglot");
  const multilingual = p.feats.filter((x) => x.label === "Multilingual").length;
  const sources = Object.entries({
    Human: Number(ancestry === "Human"),
    Intelligence: Math.max(0, p.attributes.Int - learned.length),
    "Nomadic Halfling": nomadic ? 2 : 0,
    "Gnome Polyglot": polyglot ? 3 : 0,
    [p.background === "Emissary" ? "Emissary · Multilingual" : "Multilingual"]:
      multilingual *
      ((nomadic || polyglot ? 3 : 2) +
        Math.max(0, (p.skills.Society ?? 0) - 2)),
  }).filter(([, n]) => n > 0);
  const known = new Set(
    custom
      ?.toLowerCase()
      .split(/[,\n]/)
      .map((x) => x.trim())
      .filter(Boolean),
  );
  const has = (name: string) => known.has(name.toLowerCase());
  const selected = known.size - granted.filter(has).length;
  const remaining = Math.max(
    0,
    sources.reduce((n, [, count]) => n + count, 0) - selected,
  );
  const suggestions = suggestedLanguages(ancestry).filter(
    (x) => !granted.includes(x) && !has(x),
  );
  return {
    base,
    learned,
    druid,
    granted,
    sources,
    remaining,
    suggestions,
    omitted: known.size ? granted.filter((x) => !has(x)) : [],
  };
}
export function profileDefaults(s: State): Profile {
  const p = s.progress,
    d = p?.origin;
  if (!d || !p || p.source !== "guided") return {};
  const { ancestry } = s.build;
  const features = wildFeatures(p);
  const extraSenses = Object.entries(features)
    .filter(([k]) => k.startsWith("Natural sense "))
    .map(([, v]) => v);
  const has = (label: string) => p.feats.some((f) => f.label === label);
  if (has("Keen Nose") || p.heritage === "Carcharodon Merfolk")
    extraSenses.push("Imprecise scent 30 ft");
  if (has("Vestigial Magicsense")) extraSenses.push("Vague magicsense 30 ft");
  const specials = Object.entries(wildSpeeds(p)).map(
    ([mode, speed]) => mode + " " + speed + " ft",
  );
  if (ancestry === "Merfolk")
    specials.push(
      "Aquatic Grace",
      "Hydration · track 24 and 48 hours out of water",
    );
  if (ancestry === "Centaur")
    specials.push("Robust", "Mount · rider one size smaller");
  if (ancestry === "Surki")
    specials.push("Magiphage · " + features["Magiphage tradition"]);
  if (ancestry === "Awakened Animal") specials.push("Awakened Mind");
  const traits = new Map([
    ["Merfolk", ["Amphibious", "Humanoid"]],
    ["Athamaru", ["Amphibious", "Humanoid"]],
    ["Minotaur", ["Beast", "Humanoid"]],
    ["Centaur", ["Beast", "Humanoid"]],
    ["Surki", ["Humanoid"]],
    [
      "Awakened Animal",
      features.Habitat === "Aquatic" ? ["Beast", "Aquatic"] : ["Beast"],
    ],
  ]).get(ancestry);
  const low = !["Awakened Animal", "Human", "Halfling", "Lizardfolk"].includes(
    ancestry,
  );
  const dark =
    (low && enhanceSight.has(p.heritage)) ||
    extraSenses.includes("Darkvision") ||
    [
      "Centaur",
      "Minotaur",
      "Surki",
      "Dwarf",
      "Goblin",
      "Orc",
      "Hobgoblin",
      "Kobold",
    ].includes(ancestry) ||
    [
      "Abyssal Merfolk",
      "Cavern Elf",
      "Umbral Gnome",
      "Deep Rat",
      "Cave Kholo",
    ].includes(p.heritage);
  const improved =
    extraSenses.includes("Low-light vision") ||
    low ||
    mixed.has(p.heritage) ||
    enhanceSight.has(p.heritage) ||
    p.heritage === "Twilight Halfling";
  const resistance = new Map([
    ["Glacier Cavern Minotaur", "Cold"],
    ["Reef Merfolk", "Poison"],
    ["Ifrit", "Fire"],
    ["Talos", "Electricity"],
    ["Forge Dwarf", "Fire"],
    ["Strong-Blooded Dwarf", "Poison"],
    ["Arctic Elf", "Cold"],
    ["Snow Rat", "Cold"],
    ["Winter Kholo", "Cold"],
  ]).get(p.heritage);
  return {
    ...(traits || versatile.has(p.heritage)
      ? {
          traits: [
            ancestry,
            ...(traits ?? []),
            versatile.has(p.heritage) ? p.heritage : "",
            mixed.get(p.heritage),
            p.heritage === "Undine"
              ? "Amphibious"
              : p.heritage === "Hungerseed"
                ? "Oni"
                : p.heritage === "Beastkin"
                  ? "Beast"
                  : "",
          ]
            .filter(Boolean)
            .join(", "),
        }
      : {}),
    ...(resistance
      ? {
          resistances:
            resistance + " " + Math.max(1, Math.floor(s.build.level / 2)),
        }
      : {}),
    ...(p.heritage === "Undine" ? { specials: "Swim 10 ft" } : {}),
    ...(["Tunnelflood Kobold", "Riverside Tripkee", "Wavediver Tengu"].includes(
      p.heritage,
    )
      ? { specials: "Swim 15 ft" }
      : {}),
    ...(specials.length ? { specials: specials.join(", ") } : {}),
    size:
      wildSize(d) ??
      (p.heritage === "Ant Kholo"
        ? "Small"
        : [
              "Halfling",
              "Gnome",
              "Goblin",
              "Leshy",
              "Kobold",
              "Ratfolk",
              "Tripkee",
            ].includes(ancestry)
          ? "Small"
          : "Medium"),
    senses: [
      p.background === "Feral Child"
        ? (dark || improved ? "Darkvision" : "Low-light vision") +
          ", imprecise scent 30 ft"
        : dark
          ? "Darkvision"
          : improved
            ? "Low-light vision"
            : "Normal vision",
      ...extraSenses.filter(
        (x) => !["Low-light vision", "Darkvision"].includes(x),
      ),
    ].join(", "),
    languages: languagePlan(s)!.granted.join(", "),
    ...(d.deity ? { deity: d.deity } : {}),
  };
}
export function sheetProfile(s: State): Profile {
  const details = { ...profileDefaults(s), ...s.profile };
  const traits = s.gmGrants?.filter((g) => g.type === "Trait" && !g.perRest);
  if (traits?.length) {
    const names = new Set(details.traits?.split(/,\s*/));
    for (const g of traits) names.add(g.label);
    details.traits = [...names].join(", ");
  }
  return details;
}
export function nextLanguage(s: State) {
  const known = new Set([
    ...(sheetProfile(s).languages ?? "").split(/,\s*/),
    ...(s.progress?.journal ?? []).map((x) => x.selection?.language),
  ]);
  return [
    ...suggestedLanguages(s.build.ancestry),
    ...suggestedLanguages("Human"),
    "Fey",
    "Jotun",
    "Kholo",
    "Sakvroth",
  ].find((x) => !known.has(x));
}
