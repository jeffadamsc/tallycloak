import { coreFeat } from "../content/core-feats.ts";
import type { Creation, Progress } from "./progression.ts";

// Player Core 2 pp. 119–127. Each repeatable feat teaches one spell from
// its own rank. The other feats each teach a specific spell.
const choices = new Map([
  ["Qi Spells", ["Inner Upheaval", "Qi Rush"]],
  ["Advanced Qi Spells", ["Qi Blast", "Shrink the Span"]],
  ["Master Qi Spells", ["Medusa's Wrath", "Touch of Death"]],
  ["Grandmaster Qi Spells", ["Embrace Nothingness", "Qi Form"]],
]);
const fixed = new Map([
  ["Harmonize Self", "Harmonize Self"],
  ["Clinging Shadows Initiate", "Clinging Shadows Stance"],
  ["Wild Winds Initiate", "Wild Winds Stance"],
  ["Wind Jump", "Wind Jump"],
  ["Shadow's Web", "Shadow's Web"],
]);
function qiFeat(label: string) {
  return coreFeat(label.replace(/^(Basic|Advanced) Kata · /i, ""))?.name;
}
export function qiChoices(label: string) {
  return choices.get(qiFeat(label) ?? "");
}
export function canRepeatQi(label: string, taken: string[]) {
  const options = qiChoices(label);
  return (
    !!options &&
    taken.filter((x) => qiChoices(x) === options).length < options.length
  );
}
export function hasQi(p: Progress) {
  return p.feats.some(({ label }) => qiFeat(label) === "Qi Spells");
}
export function qiField(slot: string) {
  return slot === "Class" ? "Qi spell" : "Qi spell (" + slot + ")";
}
export function qiSpells(p?: Progress) {
  const labels = new Set<string>();
  let tradition: string | undefined;
  function read(step?: Pick<Creation, "choices" | "features">) {
    if (!step) return;
    tradition ??= step.features?.["Qi tradition"];
    for (const [slot, name] of Object.entries(step.choices)) {
      const feat = qiFeat(name);
      if (!feat) continue;
      const label = fixed.get(feat) ?? step.features?.[qiField(slot)];
      if (label && (fixed.has(feat) || choices.get(feat)?.includes(label)))
        labels.add(label);
    }
  }
  if (p && hasQi(p)) {
    read(p.origin);
    for (const j of p.journal) read(j.selection);
  }
  return { tradition, labels: [...labels] };
}
