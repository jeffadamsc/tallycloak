import type { NpcAction } from "../domain/npcs.ts";

// GM Core, Building Creatures (tables 2–2, 2–3, 2–5 through 2–7, 2–9 through 2–12).
// https://2e.aonprd.com/Rules.aspx?ID=2874
// Perception and saves coincide. Use the rounded midpoint of each HP band.
type Ratings<T> = [extreme: T, high: T, moderate: T, low: T];
type Upper = [extreme: number, high: number, moderate: number];
type HpBand = [min: number, max: number];
type Row = [
  save: Ratings<number>,
  skill: Upper,
  ac: Ratings<number>,
  hp: [high: HpBand, moderate: HpBand, low: HpBand],
  attack: Ratings<number>,
  damage: Ratings<string>,
  spellDC: Upper,
  limitedArea: string,
];
// prettier-ignore
export const creatureBenchmarks: Row[] = [
  /* -1 */ [[9,8,5,2], [8,5,4], [18,15,14,12], [[9,9],[7,8],[5,6]], [10,8,6,4], ["1d6+1","1d4+1","1d4","1d4"], [19,16,13], "1d6"],
  /*  0 */ [[10,9,6,3], [9,6,5], [19,16,15,13], [[17,20],[14,16],[11,13]], [10,8,6,4], ["1d6+3","1d6+2","1d4+2","1d4+1"], [19,16,13], "1d10"],
  /*  1 */ [[11,10,7,4], [10,7,6], [19,16,15,13], [[24,26],[19,21],[14,16]], [11,9,7,5], ["1d8+4","1d6+3","1d6+2","1d4+2"], [20,17,14], "2d6"],
  /*  2 */ [[12,11,8,5], [11,8,7], [21,18,17,15], [[36,40],[28,32],[21,25]], [13,11,9,7], ["1d12+4","1d10+4","1d8+4","1d6+3"], [22,18,15], "3d6"],
  /*  3 */ [[14,12,9,6], [13,10,9], [22,19,18,16], [[53,59],[42,48],[31,37]], [14,12,10,8], ["1d12+8","1d10+6","1d8+6","1d6+5"], [23,20,17], "4d6"],
  /*  4 */ [[15,14,11,8], [15,12,10], [24,21,20,18], [[72,78],[57,63],[42,48]], [16,14,12,9], ["2d10+7","2d8+5","2d6+5","2d4+4"], [25,21,18], "5d6"],
  /*  5 */ [[17,15,12,9], [16,13,12], [25,22,21,19], [[91,97],[72,78],[53,59]], [17,15,13,11], ["2d12+7","2d8+7","2d6+6","2d4+6"], [26,22,19], "6d6"],
  /*  6 */ [[18,17,14,11], [18,15,13], [27,24,23,21], [[115,123],[91,99],[67,75]], [19,17,15,12], ["2d12+10","2d8+9","2d6+8","2d4+7"], [27,24,21], "7d6"],
  /*  7 */ [[20,18,15,12], [20,17,15], [28,25,24,22], [[140,148],[111,119],[82,90]], [20,18,16,13], ["2d12+12","2d10+9","2d8+8","2d6+6"], [29,25,22], "8d6"],
  /*  8 */ [[21,19,16,13], [21,18,16], [30,27,26,24], [[165,173],[131,139],[97,105]], [22,20,18,15], ["2d12+15","2d10+11","2d8+9","2d6+8"], [30,26,23], "9d6"],
  /*  9 */ [[23,21,18,15], [23,20,18], [31,28,27,25], [[190,198],[151,159],[112,120]], [23,21,19,16], ["2d12+17","2d10+13","2d8+11","2d6+9"], [32,28,25], "10d6"],
  /* 10 */ [[24,22,19,16], [25,22,19], [33,30,29,27], [[215,223],[171,179],[127,135]], [25,23,21,17], ["2d12+20","2d12+13","2d10+11","2d6+10"], [33,29,26], "11d6"],
  /* 11 */ [[26,24,21,18], [26,23,21], [34,31,30,28], [[240,248],[191,199],[142,150]], [27,24,22,19], ["2d12+22","2d12+15","2d10+12","2d8+10"], [34,30,27], "12d6"],
  /* 12 */ [[27,25,22,19], [28,25,22], [36,33,32,30], [[265,273],[211,219],[157,165]], [28,26,24,20], ["3d12+19","3d10+14","3d8+12","3d6+10"], [36,32,29], "13d6"],
  /* 13 */ [[29,26,23,20], [30,27,24], [37,34,33,31], [[290,298],[231,239],[172,180]], [29,27,25,21], ["3d12+21","3d10+16","3d8+14","3d6+11"], [37,33,30], "14d6"],
  /* 14 */ [[30,28,25,22], [31,28,25], [39,36,35,33], [[315,323],[251,259],[187,195]], [31,29,27,23], ["3d12+24","3d10+18","3d8+15","3d6+13"], [39,34,31], "15d6"],
  /* 15 */ [[32,29,26,23], [33,30,27], [40,37,36,34], [[340,348],[271,279],[202,210]], [32,30,28,24], ["3d12+26","3d12+17","3d10+14","3d6+14"], [40,36,33], "16d6"],
  /* 16 */ [[33,30,28,25], [35,32,28], [42,39,38,36], [[365,373],[291,299],[217,225]], [34,32,30,25], ["3d12+29","3d12+18","3d10+15","3d6+15"], [41,37,34], "17d6"],
  /* 17 */ [[35,32,29,26], [36,33,30], [43,40,39,37], [[390,398],[311,319],[232,240]], [35,33,31,27], ["3d12+31","3d12+19","3d10+16","3d6+16"], [43,38,35], "18d6"],
  /* 18 */ [[36,33,30,27], [38,35,31], [45,42,41,39], [[415,423],[331,339],[247,255]], [37,35,33,28], ["3d12+34","3d12+20","3d10+17","3d6+17"], [44,40,37], "19d6"],
  /* 19 */ [[38,35,32,29], [40,37,33], [46,43,42,40], [[440,448],[351,359],[262,270]], [38,36,34,29], ["4d12+29","4d10+20","4d8+17","4d6+14"], [46,41,38], "20d6"],
  /* 20 */ [[39,36,33,30], [41,38,34], [48,45,44,42], [[465,473],[371,379],[277,285]], [40,38,36,31], ["4d12+32","4d10+22","4d8+19","4d6+15"], [47,42,39], "21d6"],
  /* 21 */ [[41,38,35,32], [43,40,36], [49,46,45,43], [[495,505],[395,405],[295,305]], [41,39,37,32], ["4d12+34","4d10+24","4d8+20","4d6+17"], [48,44,41], "22d6"],
  /* 22 */ [[43,39,36,33], [45,42,37], [51,48,47,45], [[532,544],[424,436],[317,329]], [43,41,39,33], ["4d12+37","4d10+26","4d8+22","4d6+18"], [50,45,42], "23d6"],
  /* 23 */ [[44,40,37,34], [46,43,38], [52,49,48,46], [[569,581],[454,466],[339,351]], [44,42,40,35], ["4d12+39","4d12+24","4d10+20","4d6+19"], [51,46,43], "24d6"],
  /* 24 */ [[46,42,38,36], [48,45,40], [54,51,50,48], [[617,633],[492,508],[367,383]], [46,44,42,36], ["4d12+42","4d12+26","4d10+22","4d6+21"], [52,48,45], "25d6"],
];

export const npcRoles = [
  "guard",
  "brute",
  "scout",
  "archer",
  "caster",
  "specialist",
  "magical striker",
] as const;
export type NpcRole = (typeof npcRoles)[number];
type Rating = "high" | "moderate" | "low";
type Profile = {
  goal: string;
  opening: string;
  speed: number;
  perception: Rating;
  ac: Rating;
  hp: Rating;
  fortitude: Rating;
  reflex: Rating;
  will: Rating;
  skills: Record<string, "high" | "moderate">;
  attack: Rating;
  damage: Rating;
  strike: Pick<NpcAction, "name" | "reach" | "range" | "damageType" | "effect">;
  option: NpcAction;
  reaction: NpcAction;
};

// Original examples built from the seven base road maps in GM Core.
export const npcProfiles: Record<NpcRole, Profile> = {
  "magical striker": {
    goal: "Break up a group and close in on an isolated foe.",
    opening: "Stride into reach and use Arc flash against clustered enemies.",
    speed: 25,
    perception: "moderate",
    ac: "moderate",
    hp: "moderate",
    fortitude: "moderate",
    reflex: "high",
    will: "low",
    skills: { Arcana: "high", Athletics: "moderate" },
    attack: "high",
    damage: "high",
    strike: {
      name: "Rune blade Strike",
      reach: 5,
      damageType: "slashing",
      effect: "Cut with the inscribed blade.",
    },
    option: {
      name: "Arc flash",
      cost: 2,
      range: 15,
      save: "Reflex",
      basic: true,
      uses: 1,
      damageType: "electricity",
      effect:
        "Release stored lightning in a 15-foot cone. Use a single damage roll.",
    },
    reaction: {
      name: "Grounding rune",
      cost: "reaction",
      trigger: "You would take electricity damage while holding the blade.",
      effect:
        "Gain resistance 3 to electricity against this instance of damage.",
    },
  },
  guard: {
    goal: "Hold the gate until help arrives.",
    opening:
      "Stride to the bell, ring it and cover the entrance with the polearm.",
    speed: 25,
    perception: "moderate",
    ac: "high",
    hp: "moderate",
    fortitude: "high",
    reflex: "low",
    will: "moderate",
    skills: { Athletics: "high", Intimidation: "moderate" },
    attack: "high",
    damage: "high",
    strike: {
      name: "Polearm Strike",
      reach: 10,
      damageType: "slashing",
      effect: "Wield the polearm in both hands.",
    },
    option: {
      name: "Bar the way",
      cost: 1,
      effect:
        "Choose a square in reach. Until your next turn, enemies treat that square as difficult terrain.",
    },
    reaction: {
      name: "Guard the gap",
      cost: "reaction",
      trigger: "An enemy Strides out of a square in your reach.",
      effect:
        "Make a melee Strike against that enemy before it leaves the square.",
    },
  },
  brute: {
    goal: "Break the front line and make a path for allies.",
    opening: "Stride up to the nearest defender and use Shoulder check.",
    speed: 25,
    perception: "low",
    ac: "low",
    hp: "high",
    fortitude: "high",
    reflex: "low",
    will: "low",
    skills: { Athletics: "high", Intimidation: "high" },
    attack: "high",
    damage: "high",
    strike: {
      name: "Maul Strike",
      reach: 5,
      damageType: "bludgeoning",
      effect: "Swing the maul with both hands.",
    },
    option: {
      name: "Shoulder check",
      cost: 2,
      effect:
        "Make a melee Strike. On a hit, push the target 5 feet away if it is no more than one size larger.",
    },
    reaction: {
      name: "Dig in",
      cost: "reaction",
      trigger: "A foe would push you while you are standing.",
      effect: "Shorten that push by 5 feet.",
    },
  },
  scout: {
    goal: "Spot hidden threats and get a warning back to camp.",
    opening:
      "Seek a hidden threat, mark it with Trail call and Stride to cover.",
    speed: 35,
    perception: "high",
    ac: "moderate",
    hp: "moderate",
    fortitude: "low",
    reflex: "high",
    will: "moderate",
    skills: { Stealth: "high", Survival: "high", Acrobatics: "moderate" },
    attack: "moderate",
    damage: "moderate",
    strike: {
      name: "Spear Strike",
      reach: 5,
      damageType: "piercing",
      effect: "Thrust at one enemy.",
    },
    option: {
      name: "Trail call",
      cost: 1,
      range: 60,
      effect:
        "Point out a foe you see. Allies who hear you gain a +1 circumstance bonus to Seek it until your next turn.",
    },
    reaction: {
      name: "Slip past",
      cost: "reaction",
      trigger: "A foe critically fails a melee Strike against you.",
      effect: "Step away from the attacker.",
    },
  },
  archer: {
    goal: "Keep enemies away from the firing line.",
    opening:
      "Stride to high ground and take a Sighted shot at the fastest foe.",
    speed: 25,
    perception: "high",
    ac: "moderate",
    hp: "low",
    fortitude: "low",
    reflex: "high",
    will: "moderate",
    skills: { Stealth: "high", Acrobatics: "moderate" },
    attack: "high",
    damage: "high",
    strike: {
      name: "Bow Strike",
      range: 60,
      damageType: "piercing",
      effect: "Fire one arrow. Use 60 feet as the range increment.",
    },
    option: {
      name: "Sighted shot",
      cost: 2,
      effect:
        "Make a ranged Strike, ignoring lesser cover from a creature in the way.",
    },
    reaction: {
      name: "Duck back",
      cost: "reaction",
      trigger: "A ranged attack misses you while you have standard cover.",
      effect: "Take Cover behind the same obstacle.",
    },
  },
  caster: {
    goal: "Drive enemies out of cover without catching allies in the blast.",
    opening: "Stride into sight and cast Ember bloom among clustered foes.",
    speed: 25,
    perception: "moderate",
    ac: "moderate",
    hp: "low",
    fortitude: "low",
    reflex: "moderate",
    will: "high",
    skills: { Arcana: "high", Occultism: "moderate" },
    attack: "low",
    damage: "low",
    strike: {
      name: "Staff Strike",
      reach: 5,
      damageType: "bludgeoning",
      effect: "Strike with the butt of the staff.",
    },
    option: {
      name: "Ember bloom",
      cost: 2,
      range: 60,
      damageType: "fire",
      save: "Reflex",
      basic: true,
      uses: 1,
      effect:
        "Cast an arcane spell in a 10-foot burst. Roll damage once for everyone inside.",
    },
    reaction: {
      name: "Ash veil",
      cost: "reaction",
      trigger: "A ranged Strike targets you.",
      effect:
        "Swirling ash grants a +1 circumstance bonus to AC against that Strike.",
    },
  },
  specialist: {
    goal: "Buy time to bargain or escape.",
    opening: "Use False opening on a nearby foe, then Strike and Step away.",
    speed: 25,
    perception: "moderate",
    ac: "moderate",
    hp: "moderate",
    fortitude: "low",
    reflex: "moderate",
    will: "high",
    skills: {
      Deception: "high",
      Diplomacy: "high",
      Society: "high",
      Stealth: "moderate",
      Thievery: "moderate",
    },
    attack: "moderate",
    damage: "moderate",
    strike: {
      name: "Cane Strike",
      reach: 5,
      damageType: "bludgeoning",
      effect: "Swing the weighted handle.",
    },
    option: {
      name: "False opening",
      cost: 1,
      reach: 5,
      effect:
        "Roll Deception against a foe’s Perception DC. On success the foe is off-guard against the next melee Strike you or an ally makes before your next turn.",
    },
    reaction: {
      name: "Spot the feint",
      cost: "reaction",
      trigger: "A foe tries to Feint against an adjacent ally.",
      effect:
        "Shout a warning. Your ally gains a +1 circumstance bonus to Perception DC against that Feint.",
    },
  },
};
