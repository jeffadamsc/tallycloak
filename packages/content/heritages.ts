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
    "Chameleon Gnome",
    {
      id: 245,
      note: "If your colors already roughly match the area, spend one action to blend in. Gain a +2 circumstance bonus to Stealth checks, including Hide, until the surroundings change color or pattern. You still need cover or concealment to Hide. A dramatic color change can take an hour.",
    },
  ],
  [
    "Coral Athamaru",
    {
      id: 284,
      note: "Wear natural medium armor (+4, Dex cap +1, Strength +3, check –2, Speed –5 feet) with aquadynamic and comfort. No other armor.",
    },
  ],
  [
    "Hopeful Athamaru",
    {
      id: 285,
      note: "Become Large. Allies within 10 feet get +1 circumstance on saves against fear.",
    },
  ],
  [
    "Kaleidoscopic Athamaru",
    {
      id: 286,
      note: "+1 circumstance to Performance in bright or dim light. Use Dazzle Seeker to force the worse of two flat checks against your concealment.",
    },
  ],
  [
    "Quilled Athamaru",
    { id: 287, note: "Gain agile, finesse quills that deal 1d6 piercing." },
  ],
  [
    "Climbing Animal",
    { id: 288, note: "Gain land and climb Speeds of 20 feet." },
  ],
  [
    "Flying Animal",
    {
      id: 289,
      note: "Land Speed 20 feet. Take no falling damage. Take Flight and its upgrades unlock flight.",
    },
  ],
  ["Running Animal", { id: 290, note: "Gain a land Speed of 30 feet." }],
  [
    "Swimming Animal",
    {
      id: 291,
      note: "Aquatic animals breathe water and swim 30 feet. Water-dwellers breathe air, hold their breath for 10 minutes and move or swim 20 feet.",
    },
  ],
  [
    "Budding Speaker Centaur",
    {
      id: 292,
      note: "Choose Faithspeaker for a divine innate cantrip or Greenspeaker for a primal one.",
    },
  ],
  ["Fleetwind Centaur", { id: 293, note: "Increase land Speed by 5 feet." }],
  [
    "Ironhoof Centaur",
    { id: 294, note: "Gain finesse hooves that deal 1d6 bludgeoning." },
  ],
  [
    "Mottle-Coat Centaur",
    {
      id: 295,
      note: "Choose a terrain for a +1 circumstance bonus to Hide, Sneak and Feint there.",
    },
  ],
  [
    "Ponygait Centaur",
    { id: 296, note: "Become Medium and add +1 circumstance on Reflex saves." },
  ],
  [
    "Stoutheart Centaur",
    {
      id: 297,
      note: "Begin with 10 ancestry HP. Gain +1 circumstance to Balance and to your DC against Trip.",
    },
  ],
  [
    "Abyssal Merfolk",
    { id: 298, note: "Gain darkvision and ignore water pressure." },
  ],
  [
    "Carcharodon Merfolk",
    {
      id: 299,
      note: "Gain imprecise scent out to 30 feet. Check longer ranges for blood on land or in water.",
    },
  ],
  [
    "Pelagic Merfolk",
    {
      id: 300,
      note: "Use Shielding Wave for one action to resist the first acid or fire damage before your next turn.",
    },
  ],
  [
    "Reef Merfolk",
    {
      id: 301,
      note: "Resist poison equal to half your level (minimum 1). Recover faster from poison on successful saves.",
    },
  ],
  [
    "Sailfish Merfolk",
    {
      id: 302,
      note: "Swim 30 feet and gain +1 circumstance on checks to jump.",
    },
  ],
  [
    "Ghost Bull Minotaur",
    {
      id: 303,
      note: "Cast Know the Way as an innate occult cantrip. Add +1 circumstance to saves against confusion.",
    },
  ],
  [
    "Glacier Cavern Minotaur",
    {
      id: 304,
      note: "Resist cold equal to half your level (minimum 1). Treat environmental cold as one step milder.",
    },
  ],
  [
    "Littlehorn Minotaur",
    {
      id: 305,
      note: "Become Medium. Your horns gain agile and deal 1d6 piercing.",
    },
  ],
  [
    "Roaming Minotaur",
    {
      id: 306,
      note: "Train Survival or replace duplicate training. Gain Terrain Expertise.",
    },
  ],
  [
    "Slabsoul Minotaur",
    {
      id: 307,
      note: "Raise Slabs once daily for two actions. Adjacent creatures attempt basic Reflex against 1d6 bludgeoning per odd level. Critical failure knocks prone.",
    },
  ],
  [
    "Stalker Minotaur",
    {
      id: 308,
      note: "Train Stealth or replace duplicate training. Gain Terrain Stalker for rubble.",
    },
  ],
  [
    "Breaker Surki",
    {
      id: 309,
      note: "Gain agile, finesse claws that deal 1d4 slashing or bludgeoning.",
    },
  ],
  [
    "Elytron Surki",
    { id: 310, note: "Use your wings to avoid falling damage." },
  ],
  [
    "Hardshell Surki",
    {
      id: 311,
      note: "Wear a natural medium plate shell (+4, Dex cap +1, Strength +3, check –2, Speed –5 feet). No other armor.",
    },
  ],
  [
    "Lantern Surki",
    {
      id: 312,
      note: "Interact to switch your lanterns on or off. Shed bright light for 20 feet and dim light for 20 more.",
    },
  ],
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
