import { assemble } from "../domain/planner.ts";
import { act } from "../domain/engine.ts";
import type { Creation, Advancement } from "../domain/progression.ts";
const ranger: Creation = {
  name: "Mira Ashfall",
  ancestry: "Elf",
  heritage: "Woodland Elf",
  role: "Ranger",
  background: "Scout",
  lore: "Forest",
  path: "Precision",
  key: "Dex",
  alternate: false,
  ancestryBoosts: ["Dex", "Int", "Con"],
  backgroundBoosts: ["Dex", "Wis"],
  freeBoosts: ["Str", "Dex", "Con", "Wis"],
  classSkills: ["Nature", "Survival"],
  trained: [
    "Nature",
    "Survival",
    "Stealth",
    "Athletics",
    "Medicine",
    "Acrobatics",
    "Society",
    "Crafting",
  ],
  choices: { Class: "Hunted Shot", Ancestry: "Nimble Elf" },
  reviewed: true,
};
const step: Advancement = {
  method: "milestone",
  skills: [],
  boosts: [],
  choices: {},
  heal: true,
  notes: "",
  reviewed: true,
};
const levels: Advancement[] = [
  {
    ...step,
    choices: { Class: "Initiate Warden", Skill: "Battle Medicine" },
    notes: "Gravity Weapon",
  },
  { ...step, skills: ["Medicine"], choices: { General: "Toughness" } },
  { ...step, choices: { Class: "Hunter’s Aim", Skill: "Continual Recovery" } },
  {
    ...step,
    skills: ["Stealth"],
    boosts: ["Dex", "Str", "Con", "Wis"],
    choices: { Ancestry: "Ageless Patience" },
  },
];
export function rangerSample() {
  const s = assemble(ranger, levels);
  s.sample = true;
  s.notes =
    "Forest scout and field medic. Hunt Prey before using Hunted Shot. The Precision edge adds 1d8 precision damage on the first hit against hunted prey each round.";
  return act(s, [
    {
      kind: "shop",
      lines: [
        {
          id: "Shortbow",
          runes: ["Weapon potency +1", "Striking"],
          quantity: 1,
          mode: "free",
        },
        {
          id: "Leather armor",
          runes: ["Armor potency +1"],
          quantity: 1,
          mode: "free",
        },
        { id: "Arrows", quantity: 4, mode: "free" },
        { id: "Healer’s toolkit", quantity: 1, mode: "free" },
        { id: "Healing potion (lesser)", quantity: 2, mode: "free" },
        { id: "Dagger", quantity: 1, mode: "free" },
        { id: "Adventurer’s pack", quantity: 1, mode: "free" },
      ],
    },
    { kind: "equip", index: 0 },
    { kind: "equip", index: 1 },
    {
      kind: "manage",
      index: 1,
      label: "Leather armor",
      category: "Armor",
      invested: true,
      location: "Carried",
      notes: "",
    },
    { kind: "wallet", action: "set", coins: { pp: 1, gp: 14, sp: 7, cp: 5 } },
  ]).state;
}
