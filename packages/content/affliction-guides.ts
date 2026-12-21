import type { AfflictionSource } from "../domain/model.ts";

// Mechanical profiles from GM Core pp. 86–89 and Player Core 2 pp. 291–294.
// All durations are seconds of game time. Zero duration means no listed limit.
const round = 6,
  minute = 60,
  hour = 3600,
  day = 86400,
  week = 7 * day;
export type Stage = {
  interval: number;
  damage: { type: string; formula: string }[];
  effects: Record<string, number>;
  speed?: number;
  note?: string;
};
export type AfflictionGuide = {
  id: number;
  name: string;
  dc: number | null;
  onset: number;
  maximum: number;
  stages: Stage[];
  url: string;
  traits: string;
};
export const afflictionGuides = new Map<number, AfflictionGuide>();
export function sourceFor(
  g: AfflictionGuide,
  dc: number | null = null,
): AfflictionSource {
  return {
    label: g.name,
    profile: g.id,
    type: g.id < 100 ? "Disease" : g.id < 200 ? "Curse" : "Poison",
    save: [37, 115, 116, 117, 118, 120, 122, 127, 129, 130].includes(g.id)
      ? "Will"
      : "Fortitude",
    dc: g.dc ?? dc,
    maxStage: g.stages.length,
    virulent: [32, 36, 38, 39, 3325, 3338, 3348].includes(g.id),
  };
}
export function guideNamed(label: string) {
  const key = label
    .trim()
    .toLowerCase()
    .replaceAll("’", "'")
    .replace("cowards's roots", "coward's roots")
    .replace("sellswords's folly", "sellsword's folly");
  return [...afflictionGuides.values()].find(
    (g) => g.name.toLowerCase() === key,
  );
}
function stage(
  interval: number,
  effects: Stage["effects"] = {},
  note?: string,
  speed?: number,
  dice?: string,
  type = "poison",
): Stage {
  return {
    interval,
    effects,
    note,
    speed,
    damage: dice ? [{ type, formula: dice }] : [],
  };
}
function register(
  id: number,
  name: string,
  dc: number | null,
  onset: number,
  maximum: number,
  stages: Stage[],
  traits = "",
) {
  const path =
    id < 100
      ? "Diseases"
      : id < 200
        ? "Curses"
        : id === 1684
          ? "Spells"
          : "Equipment";
  if (id >= 3322) {
    const method = [3322, 3323, 3331, 3332, 3337, 3338, 3344, 3349].includes(id)
      ? "ingested"
      : [3325, 3326, 3343, 3345, 3347, 3348].includes(id)
        ? "contact"
        : [3327, 3341].includes(id)
          ? "inhaled"
          : "injury";
    traits = ["alchemical", "consumable", method, traits]
      .filter(Boolean)
      .join(", ");
  }
  afflictionGuides.set(id, {
    id,
    name,
    dc,
    onset,
    maximum,
    stages,
    traits,
    url:
      "https://2e.aonprd.com/" +
      path +
      ".aspx?ID=" +
      (path === "Curses" ? id - 100 : id),
  });
}
function poison(
  id: number,
  name: string,
  dc: number,
  dice: string[],
  effects: Stage["effects"][] = [],
  onset = 0,
  maximum = 36,
  interval = round,
  traits = "",
) {
  register(
    id,
    name,
    dc,
    onset,
    maximum,
    dice.map((d, i) => stage(interval, effects[i], undefined, undefined, d)),
    traits,
  );
}
const severity = (name: string, ...values: number[]) =>
  values.map((n) => (n ? { [name]: n } : {}));
const sixMinutes = 6 * minute;
// Player Core p. 358. The spell has its own progression and DC, distinct from the alchemical item.
register(
  1684,
  "Spider Sting venom",
  null,
  0,
  4 * round,
  [1, 2].map((Enfeebled) =>
    stage(round, { Enfeebled }, undefined, undefined, "1d4"),
  ),
  "magical",
);
poison(
  3322,
  "Arsenic",
  18,
  ["1d4", "1d6", "1d8"],
  severity("Sickened", 1, 2, 3),
  600,
  300,
  minute,
);
register(3323, "Belladonna", 19, 600, 1800, [
  stage(600, { Dazzled: 1 }),
  stage(600, { Sickened: 1 }, undefined, undefined, "1d6"),
  stage(minute, { Confused: 1, Sickened: 1 }, undefined, undefined, "1d6"),
]);
poison(3324, "Black Adder Venom", 18, ["1d4", "1d6", "1d8"], [], 0, 18);
poison(
  3325,
  "Black Lotus Extract",
  42,
  ["13d6", "15d6", "17d6"],
  severity("Drained", 1, 1, 2),
  minute,
);
poison(3326, "Blightburn Resin", 30, ["6d6", "7d6", "9d6"], [], minute);
poison(
  3327,
  "Brimstone Fumes",
  36,
  ["7d8", "8d8", "10d8"],
  severity("Enfeebled", 1, 2, 3),
  round,
);
poison(
  3328,
  "Cave Worm Venom",
  32,
  ["5d6", "6d6", "8d6"],
  severity("Enfeebled", 2, 2, 2),
);
poison(3329, "Cerulean Scourge", 37, ["10d6", "12d6", "14d6"]);
poison(3330, "Cytillesh Oil", 19, ["1d8", "1d10", "2d8"], [], 0, 24);
poison(
  3331,
  "Deathcap Powder",
  33,
  ["7d8", "9d6", "8d10"],
  severity("Sickened", 0, 2, 3),
  600,
  sixMinutes,
  minute,
);
poison(
  3332,
  "Enervating Powder",
  28,
  ["", "5d6", "6d6"],
  [{ Fatigued: 1 }, { Fatigued: 1 }, { Fatigued: 1, Paralyzed: 1 }],
  600,
  sixMinutes,
  minute,
);
poison(
  3333,
  "Fearflower Nectar",
  21,
  ["1d6", "1d6", "1d6"],
  severity("Frightened", 1, 2, 3),
);
poison(
  3334,
  "Giant Centipede Venom",
  17,
  ["1d4", "1d4", "1d4"],
  [{}, { Fatigued: 1 }, { Fatigued: 1, Clumsy: 1 }],
);
poison(
  3335,
  "Giant Scorpion Venom",
  22,
  ["2d6", "2d8", "2d10"],
  severity("Enfeebled", 1, 1, 2),
);
poison(
  3336,
  "Graveroot",
  19,
  ["1d8", "1d10", "2d6"],
  severity("Stupefied", 0, 1, 2),
  0,
  24,
);
poison(
  3337,
  "Hemlock",
  38,
  ["16d6", "17d6", "18d6"],
  severity("Enfeebled", 2, 3, 4),
  1800,
  hour,
  600,
);
poison(
  3338,
  "King's Sleep",
  41,
  ["", "", ""],
  severity("Drained", 1, 1, 2),
  day,
  0,
  day,
);
register(
  3339,
  "Leadenleg",
  20,
  0,
  36,
  ["1d10", "2d6", "2d6"].map((d, i) =>
    stage(round, {}, undefined, [-5, -10, -20][i], d),
  ),
);
register(
  3340,
  "Lethargy Poison",
  18,
  0,
  4 * hour,
  [
    stage(round, { Slowed: 1 }),
    stage(minute, { Slowed: 1 }),
    stage(round, { Unconscious: 1 }, "Noise cannot wake you."),
    stage(hour, { Unconscious: 1 }, "Roll 1d4 hours. Noise cannot wake you."),
  ],
  "incapacitation, sleep",
);
poison(
  3341,
  "Mindfog Mist",
  35,
  ["", "", ""],
  [
    { Stupefied: 2 },
    { Confused: 1, Stupefied: 3 },
    { Confused: 1, Stupefied: 4 },
  ],
  round,
);
register(
  3342,
  "Nethershade",
  29,
  0,
  36,
  [1, 2, 3].map((n) => ({
    ...stage(round, n > 1 ? { Enfeebled: n - 1 } : {}),
    damage: [
      { type: "void", formula: n === 1 ? "2d6" : "3d6" },
      { type: "poison", formula: n === 3 ? "3d6" : "2d6" },
    ],
  })),
  "void",
);
poison(
  3343,
  "Nettleweed Residue",
  27,
  ["3d6", "4d6", "6d6"],
  [],
  minute,
  sixMinutes,
  minute,
);
register(
  3344,
  "Slumber Wine",
  32,
  hour,
  7 * day,
  [1, 2, 3].map((n) =>
    stage(
      n * day,
      { Unconscious: 1 },
      "Cannot wake until cured. To tell you are alive, check Medicine against DC 40.",
    ),
  ),
  "sleep",
);
poison(
  3345,
  "Spider Root",
  28,
  ["3d6", "4d6", "6d6"],
  severity("Clumsy", 1, 2, 3),
  minute,
  sixMinutes,
  minute,
);
poison(
  3346,
  "Spider Venom",
  22,
  ["1d10", "1d12", "2d6"],
  [{ Sickened: 1 }, { Clumsy: 1, Sickened: 2 }, { Clumsy: 2, Sickened: 3 }],
);
register(
  3347,
  "Tangle Root Toxin",
  26,
  minute,
  sixMinutes,
  [1, 2, 3].map((n) =>
    stage(
      minute,
      { Clumsy: n, ...(n === 3 ? { "Off-guard": 1 } : {}) },
      undefined,
      -10 * n,
    ),
  ),
);
register(
  3348,
  "Tears of Death",
  44,
  minute,
  600,
  ["20d6", "22d6", "24d6"].map((d, i) =>
    stage(i ? minute : round, { Paralyzed: 1 }, undefined, undefined, d),
  ),
);
poison(
  3349,
  "Wolfsbane",
  30,
  ["3d10", "4d10", "5d10"],
  [],
  600,
  sixMinutes,
  minute,
);
afflictionGuides.get(3349)!.stages[2].note =
  "Surviving this stage can cure a werecreature curse. Confirm with the GM.";
poison(3350, "Wyvern Poison", 26, ["3d6", "3d8", "3d10"]);

const death = stage(
  0,
  {},
  "Death. Check exceptions with the GM before making further changes.",
);
const disease = (
  id: number,
  name: string,
  dc: number,
  onsetDays: number,
  stages: Stage[],
  traits = "",
) => register(id, name, dc, onsetDays * day, 0, stages, traits);
const daily = (effects: Stage["effects"] = {}, note?: string) =>
  stage(day, effects, note);
const mute = "You cannot speak.";
disease(26, "Bog Rot", 13, 1, [
  daily({ Clumsy: 1 }),
  stage(day, { Clumsy: 1 }, undefined, -5),
  stage(day, { Clumsy: 2 }, undefined, -10),
]);
disease(27, "Scarlet Fever", 13, 2, [
  daily({ Sickened: 1 }),
  daily({ Sickened: 2 }),
  daily({ Sickened: 3 }, mute),
  death,
]);
disease(28, "Tetanus", 14, 10, [
  stage(week, { Clumsy: 1 }),
  daily({ Clumsy: 2 }, mute),
  daily({ Paralyzed: 1 }, "Muscle spasms."),
  death,
]);
disease(29, "Tuberculosis", 15, 7, [
  stage(week),
  stage(
    week,
    {},
    "Concentrate spells and item activations require a DC 5 flat check.",
  ),
  stage(
    week,
    { Fatigued: 1 },
    "Concentrate spells and item activations require a DC 15 flat check.",
  ),
  stage(week, { Unconscious: 1 }),
  death,
]);
disease(30, "Malaria", 16, 10, [
  daily({ Sickened: 1 }),
  daily({ Sickened: 2 }),
  daily(
    { Sickened: 2 },
    "Record a recurrence in 1d4 months, including after a cure.",
  ),
  daily({ Unconscious: 1 }),
  death,
]);
disease(31, "Bubonic Plague", 17, 1, [
  daily({ Fatigued: 1 }),
  daily({ Enfeebled: 2, Fatigued: 1 }),
  daily(
    { Enfeebled: 3, Fatigued: 1 },
    "Every 1d20 minutes apply 1d6 persistent bleed.",
  ),
]);
disease(
  32,
  "Scarlet Leprosy",
  19,
  1,
  [1, 2, 3].map((n) =>
    stage(
      day,
      {},
      n === 2
        ? "Gain 1 extra Wounded when becoming wounded."
        : n === 3
          ? "You cannot heal HP."
          : "This damage cannot heal before the cure.",
      undefined,
      n === 3 ? "4d6" : "2d6",
      "bludgeoning",
    ),
  ),
);
disease(
  33,
  "Bonechill",
  20,
  1,
  [
    daily({ Clumsy: 1 }),
    daily({ Clumsy: 2 }, "Cold damage cannot heal before the cure."),
    daily({ Clumsy: 3 }, "Treat cold weather as one category worse."),
    daily({ Paralyzed: 1 }, "Treat cold weather as one category worse."),
  ],
  "primal",
);
disease(34, "Choking Death", 22, 1, [
  daily({}, "Hoarse voice."),
  daily({ Drained: 1 }),
  daily({ Drained: 2 }, mute),
  death,
]);
disease(35, "Blinding Sickness", 23, 0, [
  daily(),
  daily({ Enfeebled: 1 }),
  daily({ Enfeebled: 2 }),
  daily({ Enfeebled: 2, Blinded: 1 }, "Blindness persists after this stage."),
  daily({ Enfeebled: 4 }),
  daily({ Unconscious: 1 }),
  death,
]);
disease(36, "Sewer Haze", 23, 3, [
  daily({ Stupefied: 2 }),
  daily({ Drained: 2, Stupefied: 2 }),
  daily({ Drained: 3, Stupefied: 3 }),
]);
disease(
  37,
  "Nightmare Fever",
  25,
  0,
  ["2d6", "4d6", "4d6", "6d6", "6d6"].map((d, i) =>
    stage(
      i === 4 ? 0 : day,
      i === 4 ? { Unconscious: 1 } : { Fatigued: 1 },
      [
        undefined,
        undefined,
        "After slashing damage, save Will DC 25 or gain Frightened 2.",
        "After slashing damage, save Will DC 25 or gain Paralyzed for 1 round.",
        "Resolve the final unconscious stage with your GM.",
      ][i],
      undefined,
      d,
      "slashing",
    ),
  ),
  "occult",
);
disease(38, "Brain Worms", 28, 1, [
  daily({ Stupefied: 2 }),
  daily(
    { Stupefied: 2 },
    "After damage, save Will DC 28 or become confused for 1 round.",
  ),
  daily(
    { Stupefied: 3 },
    "After damage, save Will DC 28 or become confused for 1 minute.",
  ),
  daily(
    { Stupefied: 4, Confused: 1 },
    "Use a bite when confused. Damage cannot end confusion.",
  ),
  daily({ Unconscious: 1 }),
  death,
]);
disease(39, "Crimson Ooze", 34, 0, [
  daily({ Clumsy: 1 }),
  daily({ Clumsy: 2 }, "Using the affected hand causes 3d6 persistent bleed."),
  daily({ Clumsy: 2, Stupefied: 2 }, "The infected hand is unusable."),
  daily(
    { Clumsy: 3, Stupefied: 3 },
    "The infected hand is permanently unusable.",
  ),
  daily({ Confused: 1 }, "Damage cannot end confusion."),
  death,
]);

// Curses use a separate Archives of Nethys ID range. The second entry,
// when present, is the initial critical failure rather than a recurring save.
function curse(
  id: number,
  name: string,
  dc: number | null,
  note: string,
  traits = "magical",
  interval = 0,
) {
  register(100 + id, name, dc, 0, 0, [stage(interval, {}, note)], traits);
}
curse(
  15,
  "Curse of Nightmares",
  16,
  "Rest 12 hours to avoid fatigue. Rest gives no recovery, but you can still prepare for the day.",
  "magical, mental",
);
curse(
  16,
  "Theft of Thought",
  18,
  "The first trained skill you use loses one rank until cured.",
  "magical, mental",
);
curse(
  17,
  "Slayer's Haunt",
  19,
  "Before identifying a creature or seeing its real form, attempt Will DC 19. A critical failure gives Frightened 1.",
  "magical, illusion, visual",
);
curse(
  18,
  "Coward's Roots",
  20,
  "When frightened at the start of a turn, choose Immobilized or Fleeing for that turn.",
  "magical, emotion, mental, fear",
);
curse(
  19,
  "Curse of the Ravenous",
  20,
  "After one day you begin starving. Repeat the save weekly.",
  "magical",
  week,
);
register(
  120,
  "Wizard's Ward",
  22,
  0,
  0,
  [
    stage(
      0,
      {},
      "Use the type of damage dealt to the book. Restore the book and its text to end the curse.",
      undefined,
      "5d6",
      "untyped",
    ),
  ],
  "magical",
);
curse(
  21,
  "Oath of the Flesh",
  23,
  "Breaking a marked promise deals 3d6 slashing damage that cannot heal until cured.",
);
curse(
  22,
  "Sellsword's Folly",
  26,
  "On combat initiative, attempt Will DC 26 with incapacitation. Failure gives Confused for one round.",
  "magical, emotion, mental",
);
register(
  123,
  "Curse of Slumber",
  28,
  0,
  0,
  [
    stage(
      0,
      { Unconscious: 1 },
      "Sleep for one round. Damage grants another save. Noise cannot wake you.",
    ),
    stage(
      0,
      { Unconscious: 1 },
      "Sleep until freed. Damage grants another save. Medicine DC 30 reveals you are alive.",
    ),
  ],
  "magical, incapacitation, sleep",
);
register(
  124,
  "Reviling Earth",
  30,
  0,
  0,
  [stage(0, { Doomed: 1 }), stage(0, { Doomed: 2 })],
  "magical, death",
);
curse(
  25,
  "Spirit Anchor",
  31,
  "On death, your spirit remains on this plane. Resolve the new undead form with the GM.",
);
curse(
  26,
  "Unending Thirst",
  32,
  "Liquids no longer quench thirst. Repeat the save each day.",
  "magical",
  day,
);
curse(
  27,
  "Reviled of Nature",
  38,
  "An animal noticing you makes its own Will save against DC 38. On failure it attacks until death. The GM resolves that roll.",
  "emotion, magical, mental",
);
curse(
  28,
  "Thief's Retribution",
  39,
  "After a theft, lose a more valuable possession. Resolve the loss with your GM, including the risk of losing a limb.",
);
curse(
  29,
  "Sword of Anathema",
  40,
  "Apply weakness 10 to damage from worshippers of the offended deity.",
  "divine",
);
curse(
  30,
  "Grave Curse",
  null,
  "Use the high spell DC for the curse’s level. A nightly DC 15 flat check determines whether an undead spirit disrupts the night.",
);
