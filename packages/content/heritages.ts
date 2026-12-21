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
export const localHeritages = new Map<string, { id: number; note: string }>([
  [
    "Rainfall Orc",
    {
      id: 277,
      note: "+2 circumstance to Climb or Swim, +1 circumstance against diseases.",
    },
  ],
  [
    "Ant Kholo",
    {
      id: 326,
      note: "Small size and Deception training. +1 circumstance when claiming innocence, defending such a lie or rolling Deception initiative.",
    },
  ],
  ["Cave Kholo", { id: 327, note: "Darkvision." }],
  [
    "Cavernstalker Kobold",
    {
      id: 333,
      note: "Climbing natural stone uses half Speed on success or full on critical success. Quick Climb allows full on success. Upgrade Squeeze success one step.",
    },
  ],
  [
    "Cloudleaper Lizardfolk",
    { id: 341, note: "With space to open your flaps, avoid falling damage." },
  ],
  ["Deep Rat", { id: 347, note: "Darkvision." }],
  [
    "Dog Kholo",
    { id: 328, note: "Run on all fours at 30 feet with both hands free." },
  ],
  ["Dogtooth Tengu", { id: 354, note: "Your beak gains deadly d8." }],
  [
    "Dragonscaled Kobold",
    {
      id: 334,
      note: "10 ancestry HP. +1 circumstance against dragon breath, sleep and paralysis.",
    },
  ],
  [
    "Liminal Catfolk",
    {
      id: 316,
      note: "Detect Magic at will. +1 circumstance to recall extraplanar creatures with Occultism.",
    },
  ],
  [
    "Mountainkeeper Tengu",
    {
      id: 356,
      note: "Vitality Lash at will. Choose divine or primal for tengu magic on each cast.",
    },
  ],
  [
    "Poisonhide Tripkee",
    {
      id: 361,
      note: "Toxic Skin reaction once per hour on contact. Deal 1d4 poison per two levels rounded up. Basic Fortitude against your higher class or spell DC.",
    },
  ],
  ["Riverside Tripkee", { id: 362, note: "Swim Speed 15 feet." }],
  [
    "Runtboss Hobgoblin",
    {
      id: 321,
      note: "Group Coercion. Against goblins, upgrade success or critical failure by one step when Coercing.",
    },
  ],
  [
    "Sandstrider Lizardfolk",
    {
      id: 343,
      note: "Go ten times as long without food or water. Unprotected cold is one severity higher.",
    },
  ],
  [
    "Sharp-Eared Catfolk",
    {
      id: 318,
      note: "+2 circumstance to Seek unseen creatures you can hear within 30 feet. Once a round, Point Out a heard creature as a free action.",
    },
  ],
  [
    "Shortshanks Hobgoblin",
    { id: 322, note: "Ride. Climbing does not make you off-guard." },
  ],
  [
    "Snaptongue Tripkee",
    {
      id: 363,
      note: "Deliver touch spells and simple Interact actions with your tongue. It cannot hold objects or perform checks.",
    },
  ],
  [
    "Snow Rat",
    {
      id: 352,
      note: "Cold resistance equal to half level, minimum 1. Treat cold as one severity lower.",
    },
  ],
  [
    "Spellhorn Kobold",
    {
      id: 336,
      note: "Choose a common arcane cantrip to cast at will using Charisma.",
    },
  ],
  [
    "Taloned Tengu",
    { id: 359, note: "Agile finesse talons deal 1d4 slashing or piercing." },
  ],
  ["Tunnelflood Kobold", { id: 338, note: "Swim Speed 15 feet." }],
  [
    "Unseen Lizardfolk",
    {
      id: 344,
      note: "One action to match similar surroundings. Gain +2 circumstance to Stealth until the colors or patterns change.",
    },
  ],
  [
    "Warrenbred Hobgoblin",
    {
      id: 325,
      note: "Underground, target concealed creatures at DC 3 and hidden ones at DC 9. Upgrade Squeeze success one step.",
    },
  ],
  ["Wavediver Tengu", { id: 360, note: "Swim Speed 15 feet." }],
  [
    "Windweb Tripkee",
    { id: 366, note: "A free hand prevents falling damage." },
  ],
  [
    "Winter Kholo",
    {
      id: 331,
      note: "Cold resistance equal to half level, minimum 1. Treat cold as one severity lower.",
    },
  ],
  [
    "Woodstalker Lizardfolk",
    {
      id: 346,
      note: "Terrain Stalker for underbrush. Take Cover in forests or jungles without an adjacent obstacle.",
    },
  ],
]);
export function heritageNote(name: string) {
  const entry = localHeritages.get(name);
  if (entry) return entry.note;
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
