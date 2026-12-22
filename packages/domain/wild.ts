import { versatile } from "../content/heritages.ts";
import type { Creation, Progress } from "./progression.ts";

export function wildFeatures(p: Progress): Record<string, string> {
  return Object.assign(
    {},
    p.origin?.features,
    ...p.journal.map((j) => j.selection?.features),
  );
}
export function hasWildHeritage(p: Progress, heritage: string) {
  return (
    p.heritage === heritage ||
    (p.origin?.ancestry === "Surki" &&
      wildFeatures(p)["Secondary adaptation"] === heritage) ||
    (p.origin?.ancestry === "Awakened Animal" &&
      p.origin.features?.["Animal heritage"] === heritage &&
      p.feats.some((f) => f.label === "Late Awakener"))
  );
}
export function wildSpeeds(p: Progress) {
  const speeds: Record<string, number> = {};
  const has = (label: string) => p.feats.some((f) => f.label === label);
  const d = p.origin;
  if (d?.ancestry === "Athamaru" || d?.ancestry === "Merfolk")
    speeds.Swim = p.heritage === "Sailfish Merfolk" ? 30 : 25;
  if (d?.ancestry === "Awakened Animal") {
    if (hasWildHeritage(p, "Climbing Animal")) speeds.Climb = 20;
    if (hasWildHeritage(p, "Swimming Animal"))
      speeds.Swim = d.features?.Habitat === "Aquatic" ? 30 : 20;
    else if (d.features?.Habitat === "Aquatic") speeds.Swim = 20;
    else if (has("Sea Legs")) speeds.Swim = 10;
    if (has("Full Flight")) speeds.Fly = 25;
  }
  if (has("Digger") || has("Generation Digger")) speeds.Burrow = 15;
  return speeds;
}

export function wildSize(d: Creation) {
  if (d.ancestry === "Awakened Animal")
    return d.features?.["Animal size"] ?? "Medium";
  if (
    d.heritage === "Hopeful Athamaru" ||
    (d.ancestry === "Centaur" && d.heritage !== "Ponygait Centaur") ||
    (d.ancestry === "Minotaur" && d.heritage !== "Littlehorn Minotaur")
  )
    return "Large";
}
export function wildHP(d: Creation) {
  if (d.ancestry === "Awakened Animal") {
    const size = wildSize(d);
    return size === "Large" ? 10 : size === "Medium" ? 8 : 6;
  }
  if (d.heritage === "Stoutheart Centaur") return 10;
}
export function wildLandSpeed(p: Progress) {
  if (p.heritage === "Fleetwind Centaur") return 35;
  if (p.origin?.ancestry === "Awakened Animal") {
    if (
      p.origin.features?.Habitat === "Aquatic" &&
      !p.feats.some((f) => f.label === "Land Legs")
    )
      return 0;
    if (hasWildHeritage(p, "Running Animal")) return 30;
  }
  if (
    p.origin?.ancestry === "Merfolk" &&
    p.feats.some((f) => f.label === "Strong Tail")
  )
    return 15;
}
export function naturalArmor(heritage?: string) {
  if (heritage === "Coral Athamaru" || heritage === "Hardshell Surki")
    return { weight: 2, bonus: 4, cap: 1, str: 3, penalty: 5 };
}

export function meetsWildRequirement(id: number, d: Creation, taken: string[]) {
  const h = d.heritage;
  const animal = taken.includes("Late Awakener")
    ? d.features?.["Animal heritage"]
    : h;
  switch (id) {
    case 5300:
      return animal === "Swimming Animal" && d.features?.Habitat === "Aquatic";
    case 5303:
      return (
        animal !== "Swimming Animal" &&
        h !== "Undine" &&
        d.features?.Habitat !== "Aquatic"
      );
    case 5304:
      return animal === "Flying Animal";
    case 5307:
      return animal === "Climbing Animal";
    case 5308:
      return versatile.has(h);
    case 5310:
      return wildSize(d) === "Tiny";
    case 5317:
      return animal === "Climbing Animal" || animal === "Running Animal";
    case 5326:
      return h === "Ironhoof Centaur";
    case 5335:
    case 5341:
      return (
        h === "Budding Speaker Centaur" || taken.includes("Speaker in Training")
      );
    case 5337:
      return h === "Mottle-Coat Centaur";
    case 5345:
      return h === "Carcharodon Merfolk" || h === "Abyssal Merfolk";
    case 5378:
      return h === "Slabsoul Minotaur";
    case 5379:
      return h === "Ghost Bull Minotaur";
    default:
      return true;
  }
}
