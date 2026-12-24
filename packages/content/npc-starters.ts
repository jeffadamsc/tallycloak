import type { NpcRole } from "./npcs.ts";

// Original sketches informed by GM Core pp. 126–129. A road map selects
// benchmarks for an NPC. The GM chooses any specific class abilities.
type Band = "low" | "moderate" | "high";
type Starter = {
  role: NpcRole;
  skills: string[];
  guidance: string;
  ac?: Band | "extreme";
  hp?: Band;
  perception?: Band;
  fortitude?: Band;
  will?: Band;
  reflex?: Band;
  attack?: Band;
  damage?: Band;
  strike?: [name: string, type: string, range?: number];
  traits?: string;
  immunities?: string;
  senses?: string;
};
const caster = {
  role: "caster",
  ac: "low",
  hp: "low",
  fortitude: "low",
  perception: "low",
} as const;
const agile = {
  role: "scout",
  ac: "high",
  fortitude: "low",
  reflex: "high",
  perception: "high",
  attack: "moderate",
  damage: "moderate",
} as const;
export const classStarters: Record<string, Starter> = {
  Alchemist: {
    role: "archer",
    perception: "low",
    hp: "moderate",
    attack: "moderate",
    skills: ["Crafting"],
    strike: ["Thrown bomb", "acid", 20],
    guidance:
      "Set prepared item quantities. Resolve splash separately for nearby creatures.",
  },
  Barbarian: {
    role: "brute",
    ac: "high",
    attack: "moderate",
    skills: ["Athletics"],
    guidance:
      "Use the higher damage band only during Rage. Add an instinct and its resistance.",
  },
  Bard: {
    ...caster,
    perception: "moderate",
    ac: "moderate",
    skills: ["Performance", "Diplomacy"],
    guidance: "Choose an occult repertoire, composition and muse.",
  },
  Champion: {
    role: "guard",
    ac: "extreme",
    perception: "low",
    reflex: "low",
    attack: "moderate",
    damage: "high",
    skills: ["Athletics"],
    guidance: "Choose a cause, sanctification, aura and defensive reaction.",
  },
  "Cloistered cleric": {
    ...caster,
    perception: "high",
    skills: ["Religion"],
    guidance: "Choose a deity, divine font, domain and prepared divine spells.",
  },
  Warpriest: {
    role: "magical striker",
    ac: "high",
    reflex: "low",
    will: "high",
    perception: "moderate",
    skills: ["Athletics"],
    guidance:
      "Choose a favored weapon, deity, font and prepared divine spells.",
  },
  Druid: {
    ...caster,
    ac: "moderate",
    perception: "high",
    skills: ["Nature"],
    guidance:
      "Choose an order and prepared primal spells. Include any animal separately.",
  },
  Fighter: {
    role: "guard",
    ac: "high",
    will: "low",
    attack: "high",
    damage: "high",
    skills: ["Athletics"],
    guidance:
      "Choose a combat style and check triggers for Reactive Strike and Shield Block.",
  },
  Investigator: {
    role: "specialist",
    fortitude: "low",
    will: "high",
    perception: "high",
    attack: "moderate",
    damage: "moderate",
    skills: ["Society", "Medicine"],
    guidance:
      "Pick a methodology and lead. Use the higher damage band for a strategic strike.",
  },
  Monk: {
    role: "scout",
    ac: "high",
    attack: "moderate",
    damage: "high",
    skills: ["Acrobatics", "Athletics"],
    strike: ["Fist", "bludgeoning"],
    guidance:
      "Choose a stance. For a flurry, resolve both Strikes with their penalties and charge the activity once.",
  },
  Oracle: {
    ...caster,
    perception: "moderate",
    skills: ["Religion", "Diplomacy"],
    guidance: "Choose a mystery, curse and divine repertoire.",
  },
  Ranger: {
    role: "archer",
    ac: "high",
    perception: "high",
    skills: ["Survival"],
    guidance:
      "Use this simplified archer without Hunt Prey, or lower accuracy and add an edge.",
  },
  Rogue: {
    ...agile,
    hp: "low",
    skills: ["Stealth", "Thievery", "Deception"],
    guidance:
      "Choose a racket. Include precision damage against eligible off-guard targets.",
  },
  Sorcerer: {
    ...caster,
    skills: ["Intimidation"],
    guidance:
      "Choose a bloodline, tradition, repertoire and blood magic effect.",
  },
  Swashbuckler: {
    ...agile,
    hp: "moderate",
    skills: ["Acrobatics", "Performance"],
    guidance:
      "Choose a style and track panache. Include precision damage only when applicable.",
  },
  Witch: {
    ...caster,
    skills: ["Occultism"],
    guidance:
      "Choose a patron, tradition, hex and prepared spells. Include the familiar separately.",
  },
  Wizard: {
    ...caster,
    skills: ["Arcana"],
    guidance: "Choose a school, bonded item and prepared arcane spells.",
  },
};

const jaws = ["Jaws", "piercing"] as const;
export const creatureStarters: Record<string, Starter> = {
  "Simple creature": {
    role: "scout",
    traits: "",
    skills: ["Athletics"],
    attack: "moderate",
    damage: "moderate",
    strike: ["Strike", "bludgeoning"],
    guidance:
      "Choose traits, movement and a goal. Edit the single Strike or add other abilities.",
  },
  "Hunting animal": {
    role: "scout",
    traits: "Animal",
    senses: "Low-light vision, scent (imprecise) 30 feet",
    skills: ["Survival"],
    strike: [...jaws],
    guidance: "Hunt by scent and pursue a separated target. Cannot speak.",
  },
  "Flying dragon": {
    role: "magical striker",
    traits: "Dragon",
    senses: "Darkvision",
    skills: ["Intimidation"],
    strike: [...jaws],
    guidance: "Fly 40 feet. Speak Draconic. Track elevation and breath use.",
  },
  "Clockwork sentinel": {
    role: "guard",
    traits: "Construct, mindless",
    skills: ["Athletics"],
    strike: ["Hammer fist", "bludgeoning"],
    immunities:
      "bleed, death, disease, doomed, drained, fatigued, healing, nonlethal, paralyzed, poison, sickened, spirit, unconscious, vitality, void, mental",
    guidance:
      "Hold the assigned post until destroyed. Check object repair and destruction rules.",
  },
  "Restless dead": {
    role: "brute",
    traits: "Undead, unholy",
    senses: "Darkvision",
    skills: ["Intimidation"],
    strike: ["Claw", "slashing"],
    immunities: "death, disease, paralyzed, poison, sleep",
    guidance:
      "Pursue the living. Apply void healing, vitality damage and destruction at 0 HP.",
  },
  "Cave ooze": {
    role: "brute",
    traits: "Ooze, mindless",
    senses: "Motion sense 30 feet, no vision",
    ac: "low",
    skills: ["Athletics"],
    strike: ["Pseudopod", "bludgeoning"],
    immunities:
      "bleed, critical hits, precision, unconscious, acid, visual, mental",
    guidance:
      "Follow vibrations. Review the unusually high HP and low AC together.",
  },
  "River elemental": {
    role: "scout",
    traits: "Elemental, water",
    senses: "Darkvision",
    skills: ["Athletics"],
    strike: ["Wave", "bludgeoning"],
    immunities: "bleed, paralyzed, poison, sleep",
    guidance:
      "Swim 40 feet. Speak Thalassic. Pull intruders into deeper water.",
  },
  "Biting swarm": {
    role: "scout",
    traits: "Animal, swarm, Swarm Mind",
    hp: "low",
    skills: ["Stealth"],
    immunities: "grabbed, precision, prone, restrained",
    guidance:
      "Share space with victims. Check swarm mind, physical resistance and area and splash weaknesses.",
  },
};

// GM Core tables 2–8 and 2–12, indexed from level –1.
// prettier-ignore
export const physicalResistance = [1,1,2,2,3,4,4,5,5,6,6,7,7,8,8,9,9,9,10,10,11,11,12,12,13,13];
// prettier-ignore
export const unlimitedArea = ["1d4","1d6","2d4","2d6","2d8","3d6","2d10","4d6","4d6","5d6","5d6","6d6","6d6","5d8","7d6","4d12","6d8","8d6","8d6","9d6","7d8","6d10","10d6","8d8","11d6","11d6"];
