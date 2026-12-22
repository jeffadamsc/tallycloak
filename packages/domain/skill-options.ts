import type { Creation } from "./progression.ts";
import type { State } from "./model.ts";
import { hasPrerequisite } from "../content/core-feats.ts";

type Source = Pick<Creation, "role" | "path" | "dual">;
function chirurgeon(d: Source) {
  return [d, d.dual].some(
    (c) => c?.role === "Alchemist" && c.path === "Chirurgeon",
  );
}

// A substitution is local to the action. Keep the original ranks for other
// checks, skill increases, and proficiency granted by a dedication.
export function checkOptions(s: State, action: string, skill?: string) {
  const p = s.progress;
  if (s.build.edition !== "Remaster" || !p || !skill) return;
  const taken = p.feats.map((f) => f.label);
  const options = [skill];
  if (skill === "Medicine") {
    if (action === "Treat Wounds" && hasPrerequisite(taken, "Natural Medicine"))
      options.push("Nature");
    if (chirurgeon(p.origin ?? { role: s.build.role, path: p.path }))
      options.push("Crafting");
  }
  if (
    ["Make an Impression", "Demoralize", "Impersonate"].includes(action) &&
    hasPrerequisite(taken, "Versatile Performance")
  )
    options.push("Performance");
  if (options.length > 1) return options;
}

export function prerequisiteSkills(
  skills: Record<string, number>,
  taken: string[],
  source: Source,
  skillFeat: boolean,
) {
  let ranks = skills;
  if (chirurgeon(source) && (skills.Crafting ?? 0) > (skills.Medicine ?? 0))
    ranks = { ...ranks, Medicine: skills.Crafting };
  if (
    skillFeat &&
    skills.Performance &&
    hasPrerequisite(taken, "Versatile Performance")
  ) {
    ranks = { ...ranks };
    for (const key of ["Diplomacy", "Deception", "Intimidation"])
      ranks[key] = Math.max(skills[key] ?? 0, skills.Performance);
  }
  return ranks;
}
