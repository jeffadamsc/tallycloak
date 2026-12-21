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
export function profileDefaults(s: State): Profile {
  const p = s.progress,
    d = p?.origin;
  if (!d || !p || p.source !== "guided") return {};
  const { ancestry, role } = s.build;
  const base = options.get(ancestry)?.[0].split(" ") ?? [];
  const learned = p.journal.flatMap((j) =>
    j.selection?.language ? [j.selection.language] : [],
  );
  const count =
    Math.max(0, p.attributes.Int - learned.length) +
    Number(ancestry === "Human");
  const languages = [
    ...new Set(
      [
        "Common",
        ...base,
        ...suggestedLanguages(ancestry).slice(0, count),
        ...learned,
        role === "Druid" || d.dual?.role === "Druid" ? "Wildsong" : "",
      ].filter(Boolean),
    ),
  ];
  const low = !["Human", "Halfling", "Lizardfolk"].includes(ancestry);
  const dark =
    (low && enhanceSight.has(p.heritage)) ||
    ["Dwarf", "Goblin", "Orc", "Hobgoblin", "Kobold"].includes(ancestry) ||
    ["Cavern Elf", "Umbral Gnome", "Deep Rat", "Cave Kholo"].includes(
      p.heritage,
    );
  const improved =
    low ||
    mixed.has(p.heritage) ||
    enhanceSight.has(p.heritage) ||
    p.heritage === "Twilight Halfling";
  const resistance = new Map([
    ["Ifrit", "Fire"],
    ["Talos", "Electricity"],
    ["Forge Dwarf", "Fire"],
    ["Strong-Blooded Dwarf", "Poison"],
    ["Arctic Elf", "Cold"],
    ["Snow Rat", "Cold"],
    ["Winter Kholo", "Cold"],
  ]).get(p.heritage);
  return {
    ...(versatile.has(p.heritage)
      ? {
          traits: [
            ancestry,
            p.heritage,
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
    size:
      p.heritage === "Ant Kholo"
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
          : "Medium",
    senses:
      p.background === "Feral Child"
        ? (dark || improved ? "Darkvision" : "Low-light vision") +
          ", imprecise scent 30 ft"
        : dark
          ? "Darkvision"
          : improved
            ? "Low-light vision"
            : "Normal vision",
    languages: languages.join(", "),
    ...(d.deity ? { deity: d.deity } : {}),
  };
}
export function sheetProfile(s: State): Profile {
  return { ...profileDefaults(s), ...s.profile };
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
