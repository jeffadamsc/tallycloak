import { ancestries, skillKey } from "../content/creation.ts";
import { versatile } from "../content/heritages.ts";
import { traditionSkill } from "../content/options.ts";
import { spellList } from "../content/spells.ts";
import type { Creation, Progress } from "./progression.ts";

type Fields = Record<string, string>;
type Input = Partial<Pick<Creation, "ancestry" | "heritage" | "choices">>;
const attacks = [
  "Claw",
  "Antler",
  "Beak",
  "Fangs",
  "Fist",
  "Horn",
  "Jaws",
  "Tail",
  "Talon",
  "Tongue",
  "Wing",
];
const senses = [
  "Darkvision",
  "Echolocation 10 ft",
  "Low-light vision",
  "Imprecise scent 30 ft",
  "Imprecise tremorsense 30 ft",
];
const evolutions = new Map([
  ["Breaker Surki", ["Digging wedge", "Grounding claw spikes"]],
  ["Elytron Surki", ["Glowing wings", "Stridulating Song"]],
  ["Hardshell Surki", ["Reinforced carapace", "Dampening Harmonics"]],
  ["Lantern Surki", ["Lantern Beam", "Lantern Strobe"]],
]);

export function wildChoices(
  d: Input,
  level: number,
  p: Progress | undefined,
  past: Fields,
  choice: (label: string, list: string[], allowRepeat?: boolean) => string,
) {
  const ancestry = d.ancestry ?? p?.origin?.ancestry;
  const heritage = d.heritage ?? p?.heritage;
  const feats = Object.values(d.choices ?? {});
  const learns = (name: string) => feats.includes(name);
  const cantrip = (field: string, tradition: string) =>
    choice(
      field,
      spellList
        .filter(
          (x) =>
            x.rank === 0 &&
            !x.focus &&
            x.traditions.some((t) => t === tradition),
        )
        .map((x) => x.label),
      true,
    );
  if (ancestry === "Awakened Animal") {
    if (level === 1) {
      choice("Animal size", ["Medium", "Small", "Tiny", "Large"], true);
      const shape =
        heritage && versatile.has(heritage)
          ? choice(
              "Animal heritage",
              ancestries["Awakened Animal"].heritages,
              true,
            )
          : heritage;
      if (shape === "Swimming Animal")
        choice("Habitat", ["Water-dwelling", "Aquatic"], true);
      if (shape === heritage) choice("Animal attack", attacks, true);
    }
    if (learns("Late Awakener")) choice("Animal attack", attacks);
    if (learns("Tooth and Claw")) choice("Second animal attack", attacks);
    if (learns("Natural Senses")) choice("Natural sense " + level, senses);
    if (learns("Learn by Watching"))
      choice("Observed skill", ["Crafting", "Medicine", "Performance"], true);
    if (learns("Awakened Magic")) cantrip("Awakened cantrip", "Primal");
  }
  if (ancestry === "Centaur") {
    const speaker = heritage === "Budding Speaker Centaur";
    if (
      (level === 1 && speaker) ||
      (!speaker && learns("Speaker in Training"))
    ) {
      const tradition = choice("Speaker tradition", ["Divine", "Primal"], true);
      if (speaker) cantrip("Speaker cantrip", tradition);
    }
    if (level === 1 && heritage === "Mottle-Coat Centaur")
      choice(
        "Camouflage terrain",
        ["Arctic", "Desert", "Forest", "Mountain", "Plains", "Swamp"],
        true,
      );
    if (learns("Merge with the Source"))
      choice(
        "Speaker form",
        past["Speaker tradition"] === "Divine"
          ? ["Angel Form", "Daemon Form", "Demon Form", "Devil Form"]
          : ["Elemental Form", "Plant Form"],
        true,
      );
  }
  if (ancestry === "Minotaur") {
    if (learns("Pantheon Magic")) cantrip("Pantheon cantrip", "Divine");
    if (learns("Artisanal Crafter"))
      choice(
        "Crafting specialty",
        ["Blacksmithing", "Leatherworking", "Stonemasonry"],
        true,
      );
  }
  if (ancestry === "Surki") {
    const tradition =
      level === 1
        ? choice("Magiphage tradition", Object.keys(traditionSkill), true)
        : past["Magiphage tradition"];
    if (learns("Sequestered Spell")) cantrip("Sequestered cantrip", tradition);
    if (learns("Secondary Adaptation"))
      choice(
        "Secondary adaptation",
        ancestries.Surki.heritages.filter((h) => h !== heritage),
        true,
      );
    if (learns("Grand Metamorphosis"))
      choice(
        "Evolution " + level,
        [heritage, past["Secondary adaptation"]].flatMap(
          (h) => evolutions.get(h ?? "") ?? [],
        ),
      );
  }
  if (level > 1 && p) {
    const occupied = new Set(Object.keys(p.skills));
    for (const skill of feats.flatMap((name) =>
      wildTraining(name ?? "", past),
    )) {
      if (occupied.has(skill)) {
        const replacement = choice(
          "Replace " + skill + " " + level,
          Object.keys(skillKey).filter((x) => !occupied.has(x)),
          true,
        );
        if (replacement) occupied.add(replacement);
      } else occupied.add(skill);
    }
  }
}
export function wildTraining(feat: string, features?: Fields): string[] {
  switch (feat) {
    case "Athamaru Lore":
      return ["Athletics", "Nature"];
    case "Awakened Animal Lore":
      return ["Arcana", "Nature"];
    case "Centaur Lore":
      return ["Medicine", "Nature"];
    case "Merfolk Lore":
      return ["Arcana", "Society"];
    case "Minotaur Lore":
      return ["Society", "Stealth"];
    case "Surki Lore":
      return [
        "Survival",
        traditionSkill[
          features?.["Magiphage tradition"] as keyof typeof traditionSkill
        ] ?? "Arcana",
      ];
    case "Seasong":
    case "You're So Cute!":
      return ["Performance"];
    case "Artisanal Crafter":
      return ["Crafting"];
    case "Fascinated by Society":
      return ["Society"];
    case "Learn by Watching":
      return [features?.["Observed skill"] ?? "Crafting"];
    default:
      return [];
  }
}
export function wildSkillPool(d: Creation) {
  return [
    ...(d.heritage === "Roaming Minotaur"
      ? ["Survival"]
      : d.heritage === "Stalker Minotaur"
        ? ["Stealth"]
        : []),
    ...[d.choices.Ancestry, d.choices["Bonus ancestry"]].flatMap((x) =>
      wildTraining(x ?? "", d.features),
    ),
  ];
}

export function grantWildTraining(
  p: Progress,
  level: number,
  features?: Fields,
) {
  const choices = Object.assign(
    {},
    p.origin?.features,
    ...p.journal.map((j) => j.selection?.features),
    features,
  );
  for (const feat of p.feats) {
    const skills = wildTraining(feat.label, choices);
    if (!skills.length) continue;
    if (feat.label.endsWith(" Lore")) {
      p.skills[feat.label] = Math.max(
        p.skills[feat.label] ?? 0,
        level >= 15 ? 4 : level >= 7 ? 3 : level >= 3 ? 2 : 1,
      );
    }
    if (feat.level !== level) continue;
    if (level !== 1)
      for (const skill of skills) {
        const chosen = choices["Replace " + skill + " " + level] ?? skill;
        p.skills[chosen] = Math.max(1, p.skills[chosen] ?? 0);
      }
    const bonus =
      feat.label === "You're So Cute!"
        ? "Impressive Performance"
        : feat.label === "Artisanal Crafter"
          ? "Specialty Crafting (" + choices["Crafting specialty"] + ")"
          : undefined;
    if (bonus && !p.feats.some((f) => f.label === bonus))
      p.feats.push({ label: bonus, kind: feat.label, level });
  }
}
