// Individual Archives of Nethys ancestry IDs. Specific feat effects are separate.
export const versatile = new Map<string, number>([
  ["Aiuvarin", 69],
  ["Dromaar", 70],
  ["Ardande", 57],
  ["Changeling", 67],
  ["Dhampir", 85],
  ["Dragonblood", 86],
  ["Duskwalker", 87],
  ["Fadrim", 106],
  ["Hungerseed", 94],
  ["Ifrit", 33],
  ["Nephilim", 68],
  ["Oread", 34],
  ["Suli", 35],
  ["Sylph", 36],
  ["Talos", 58],
  ["Undine", 37],
  ["Beastkin", 29],
  ["Reflection", 97],
]);
export const mixed = new Map([
  ["Aiuvarin", "Elf"],
  ["Dromaar", "Orc"],
]);
export const enhanceSight = new Set([
  "Ardande",
  "Changeling",
  "Dhampir",
  "Duskwalker",
  "Fadrim",
  "Nephilim",
  "Oread",
  "Suli",
  "Sylph",
]);
export function heritageNote(name: string) {
  const ancestry = mixed.get(name);
  if (ancestry)
    return "Low-light vision and access to " + ancestry + " ancestry feats.";
  if (enhanceSight.has(name))
    return "Gain low-light vision, or darkvision if you have low-light vision.";
  return (
    new Map([
      ["Dragonblood", "Draconic is available as an additional language."],
      ["Ifrit", "Fire resistance increases with level."],
      ["Talos", "Electricity resistance and Detect Metal."],
      ["Hungerseed", "Horns grant a piercing unarmed attack."],
      ["Undine", "Amphibious with a 10-foot swim Speed."],
      ["Beastkin", "Choose your inherent animal with the GM."],
      ["Reflection", "Check the circumstances of your creation."],
    ]).get(name) ?? "Review this heritage with the GM."
  );
}
