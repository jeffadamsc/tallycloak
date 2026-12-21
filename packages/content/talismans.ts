// Remaster talismans from Player Core 2 and GM Core. The shop links each
// grade to its source. Triggers are confirmed by the player at the table.
type Slot = "Armor" | "Weapons" | "Shields";
export type Talisman = {
  slots: Slot[];
  cost: number;
  hint: string;
  trigger?: string;
  training?: string;
  seconds?: number;
  dice?: string;
  check?: string;
  itemBonus?: boolean;
  counter?: [number, number];
  save?: "Fortitude" | "Will";
  dc?: number;
  result?: (critical: boolean) => string;
  tier?: number;
  melee?: boolean;
};
export const talismans = new Map<string, Talisman>();
function rule(
  name: string,
  slot: Slot,
  cost: number,
  hint: string,
  extra: Partial<Talisman> = {},
) {
  talismans.set(name, { slots: [slot], cost, hint, ...extra });
}
const armor = "Armor",
  weapon = "Weapons",
  shield = "Shields";
for (const greater of [false, true]) {
  const grade = greater ? " (Greater)" : "";
  rule(
    "Balisse Feather" + grade,
    weapon,
    0,
    "For an unholy target or one you saw hurt an ally or innocent within the last minute. Holy creatures are unaffected.",
    {
      trigger: "Damage that creature with this weapon",
      dc: greater ? 35 : 29,
      save: "Will",
      result: () =>
        "−2 status to AC and saves and reduce resistances by " +
        (greater ? 10 : 5) +
        " through your next turn.",
    },
  );
  rule(
    "Dragon Turtle Scale" + grade,
    armor,
    1,
    "Swim at " + (greater ? "your land Speed." : "half your land Speed."),
    { training: "Athletics", seconds: 60 },
  );
  rule(
    "Bloodseeker Beak" + grade,
    weapon,
    0,
    "Add precision damage. Sneak attack also causes " +
      (greater ? "2d4" : "1d4") +
      " persistent bleed.",
    { trigger: "Hit an off-guard creature", dice: greater ? "2d4" : "1d4" },
  );
  rule(
    "Emerald Grasshopper" + grade,
    armor,
    1,
    "Leap " +
      (greater
        ? "100 feet across and 30 up, including further Leaps this turn."
        : "40 feet across and 10 up.") +
      " Hover until turn end, then descend safely 60 feet per round.",
    { training: "Athletics", seconds: 6 },
  );
  rule(
    "Grim Trophy" + grade,
    armor,
    1,
    "Compare this Demoralize roll to the Will DCs of up to " +
      (greater ? 3 : 2) +
      " creatures.",
    { check: "Intimidation" },
  );
}
for (const [i, grade] of ["", " (Greater)", " (Major)"].entries()) {
  rule(
    "Potency Crystal" + grade,
    weapon,
    0,
    "For the rest of your turn, use at least +" +
      (i + 1) +
      " potency and " +
      (i + 2) +
      " weapon damage dice.",
    { trigger: "Before rolling an attack", seconds: 6, tier: i + 1 },
  );
  for (const exquisite of [false, true]) {
    if (!i && exquisite) continue;
    const name =
      (exquisite ? "Exquisite " : "") +
      "Alloy Orb (" +
      ["Low-Grade", "Standard-Grade", "High-Grade"][i] +
      ")";
    rule(
      name,
      weapon,
      1,
      "Temporarily replace a metal weapon’s material" +
        (i === 2 ? "." : ". Maximum weapon level " + (i === 1 ? 15 : 8) + "."),
      { seconds: 60 },
    );
  }
}
rule(
  "Flame Navette",
  armor,
  1,
  "Use Determination once per day. Use your own modifier instead if you have the feat and it is higher.",
  { counter: [8, 22] },
);
rule(
  "Hunter's Bane",
  armor,
  0,
  "Undetected becomes hidden. Hidden becomes observed. Lead blocks the effect.",
  { training: "Survival", trigger: "A hidden or undetected enemy hits you" },
);
rule(
  "Iron Cudgel",
  weapon,
  1,
  "Brutal Finish (press). Add one weapon die on success or failure if you have that feat.",
  { melee: true },
);
rule(
  "Iron Equalizer",
  weapon,
  1,
  "Certain Strike (press). With the feat a failure deals full damage.",
  { melee: true },
);
rule(
  "Jade Bauble",
  weapon,
  1,
  "Enemies within reach are off-guard until your next turn.",
  { melee: true, seconds: 6 },
);
rule("Basilisk Eye", shield, 0, "The attacker attempts a save.", {
  trigger: "Block a melee attack with this shield",
  save: "Fortitude",
  dc: 25,
  result: () => "Slowed 1 for 1 minute.",
});
rule(
  "Bronze Bull Pendant",
  armor,
  1,
  "Shove against Fortitude DC. Move the target 10 feet on success or 20 on a critical success.",
  { check: "Athletics", itemBonus: true },
);
rule(
  "Crying Angel Pendant",
  armor,
  2,
  "Administer First Aid. Success stabilizes at 1 HP or stops bleeding.",
  { check: "Medicine", itemBonus: true },
);
rule("Dazing Coil", weapon, 0, "The target attempts a save.", {
  trigger: "Damage an off-guard creature",
  save: "Will",
  dc: 31,
  result: (critical) => "Stunned " + (critical ? 2 : 1),
});
rule(
  "Dispelling Sliver",
  weapon,
  0,
  "Dispel one active spell. On a successful Dispelling Slice check each spell.",
  { trigger: "Damage the target with a Strike", counter: [8, 29] },
);
rule(
  "Effervescent Ampoule",
  armor,
  1,
  "Cross liquids and weight triggers safely until the turn ends.",
  { training: "Acrobatics", seconds: 6 },
);
rule(
  "Eye of Apprehension",
  armor,
  0,
  "Requires master Perception. Keep the higher initiative roll.",
  { trigger: "Before rolling Perception initiative", check: "Perception" },
);
rule("Fade Band", armor, 0, "Rank 2 Invisibility. Ends on a hostile action.", {
  trigger: "An attack misses you",
  training: "Stealth",
  seconds: 600,
});
rule(
  "Fear Gem",
  weapon,
  2,
  "Melee Strike. A damaging hit inflicts frightened 1, or 2 on a critical hit. Increase both by 1 with Intimidating Strike.",
  { melee: true },
);
rule(
  "Feather Step Stone",
  armor,
  0,
  "Ignore difficult and greater difficult terrain this turn.",
  { trigger: "Stride or Step", training: "Acrobatics", seconds: 6 },
);
rule(
  "Gallows Tooth",
  weapon,
  1,
  "Strike an adjacent creature. It is off-guard for the Strike and the rest of your turn.",
  { melee: true },
);
rule(
  "Ghost Dust",
  armor,
  1,
  "Rank 4 Invisibility. You can move once immediately.",
  { training: "Stealth", seconds: 60 },
);
rule(
  "Iron Cube",
  weapon,
  2,
  "Strike and on damage Trip at the same penalty. Add 2d6 bludgeoning if knocked prone. With Knockdown use a larger weapon die and ignore size limits.",
  { melee: true, dice: "2d6" },
);
rule(
  "Iron Medallion",
  armor,
  0,
  "+2 status against fear for 1 minute. Improve a failure or critical failure once on this save.",
  { trigger: "Before a Will save against fear", seconds: 60 },
);
rule(
  "Jade Cat",
  armor,
  0,
  "Subtract 20 feet from falls. Balance without becoming off-guard or treating narrow or uneven surfaces as difficult terrain.",
  { trigger: "Fall or Balance", training: "Acrobatics", seconds: 60 },
);
rule(
  "Mending Lattice",
  shield,
  0,
  "Prevent the damage and repair the item to full HP.",
  {
    trigger: "This item would take damage",
    training: "Crafting",
    slots: [shield, weapon],
  },
);
rule(
  "Mesmerizing Opal",
  armor,
  1,
  "Feint against Perception DC. Improve success and critical failure by one step.",
  { check: "Deception" },
);
rule(
  "Monkey Pin",
  armor,
  1,
  "Climb at full Speed on success. Critical failure becomes failure on the first check.",
  { check: "Athletics", itemBonus: true, seconds: 6 },
);
rule(
  "Mummified Bat",
  weapon,
  1,
  "Ignore concealment. DC 5 against hidden creatures. Sense adjacent undetected creatures up to your level as hidden. Blind-Fight grants imprecise echolocation within 30 feet.",
  { seconds: 60 },
);
rule(
  "Murderer's Knot",
  weapon,
  0,
  "1d6 persistent bleed and off-guard until it ends. With Twist the Knife use sneak attack dice.",
  { trigger: "Damage an off-guard creature with a Strike" },
);
rule("Onyx Panther", armor, 1, "Sneak at full Speed this turn.", {
  check: "Stealth",
  itemBonus: true,
  seconds: 6,
});
rule(
  "Predator's Claw",
  weapon,
  0,
  "Apply this weapon’s critical specialization.",
  { trigger: "Critically succeed with this weapon" },
);
rule(
  "Savior Spike",
  armor,
  0,
  "Grab an Edge. Improve success and critical failure by one step.",
  {
    trigger: "Before rolling to Grab an Edge",
    check: "Reflex",
    itemBonus: true,
  },
);
rule(
  "Shark Tooth Charm",
  armor,
  1,
  "Escape with Acrobatics. Improve success and critical failure by one step. On failure a grabbing creature must release you or take 2d8 piercing.",
  { check: "Acrobatics", itemBonus: true, dice: "2d8" },
);
rule(
  "Sneaky Key",
  armor,
  1,
  "+1 status to Pick a Lock. The first success or critical success adds one more success.",
  { training: "Thievery", seconds: 60 },
);
rule(
  "Swift Block Cabochon",
  shield,
  -1,
  "Shield Block with +5 Hardness. The shield stays raised.",
  { trigger: "Physical attack damage with this shield lowered" },
);
rule("Tiger Menuki", weapon, 0, "This weapon gains forceful and sweep.", {
  trigger: "Strike with this weapon",
  seconds: 60,
});
rule(
  "Vanishing Coin",
  armor,
  0,
  "Rank 2 Invisibility through your next turn.",
  {
    trigger: "Before a Stealth initiative check",
    training: "Stealth",
    seconds: 12,
  },
);
rule(
  "Viper's Fang",
  weapon,
  -1,
  "Requires master weapon proficiency. Make a melee Strike. On a critical hit disrupt a triggering manipulate action. A hit exposes the target to venom.",
  {
    trigger:
      "A foe in reach moves, manipulates, attacks at range or leaves a square during movement",
    melee: true,
    save: "Fortitude",
    dc: 32,
    result: () =>
      "Viper fang venom · 3d10 poison and enfeebled 1, up to 4 rounds.",
    dice: "3d10",
  },
);
rule(
  "Wolf Fang",
  armor,
  0,
  "Add your Strength modifier as bludgeoning damage.",
  { trigger: "Successfully Trip a foe" },
);
