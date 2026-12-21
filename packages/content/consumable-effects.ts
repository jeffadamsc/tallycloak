import { stock } from "./gear.ts";
import {
  guideNamed,
  sourceFor,
  type AfflictionGuide,
} from "./affliction-guides.ts";
import { durationText } from "./play.ts";
import { degrees, type Degree } from "../domain/dice.ts";
import type { SpellGuide, Effect, Save } from "./spell-guides.ts";

// Resolve the item in the character's inventory. When a creature other than
// the owner is affected, record its outcome on the activity, not the owner.
export type ItemRule = {
  name: string;
  cost: number;
  hint: string;
  duration?: number;
  minutes?: number;
  ammo?: "Arrows" | "Bolts" | "Sling bullets" | "Arrows or Bolts" | "Any";
  save?: Save;
  dc?: number;
  basic?: boolean;
  dice?: string;
  type?: string;
  spellRank?: number;
  counter?: [number, number];
  poison?: AfflictionGuide;
  glue?: { amount: number; bonus: number };
  result?: (grade: Degree) => string;
};
export const itemRules = new Map<string, ItemRule>();
function add(
  name: string,
  cost: number,
  hint: string,
  extra: Partial<ItemRule> = {},
) {
  itemRules.set(name, { name, cost, hint, ...extra });
}
const failed = (d: Degree) => d.endsWith("ailure");
const critical = (d: Degree) => d === "Critical failure";
add("Candle", 1, "Dim light within 10 feet.", { duration: 28800 });
add("Rations", 0, "One week of food. Spend one complete package.");
add("Soap", 0, "Spend this bar when it is used up.");
add(
  "Oil",
  2,
  "Prepare with Interact, then throw. On a hit roll a DC 10 flat check to ignite.",
  { dice: "1d6", type: "fire" },
);
add(
  "Candle of Revealing",
  1,
  "Invisible creatures within 10 feet become concealed. Extinguishing ends the effect.",
  { duration: 60 },
);
add(
  "Candle of Truth",
  1,
  "All creatures within 10 feet save, including you. A failed save prevents deliberate lies in the area.",
  {
    save: "Will",
    dc: 26,
    duration: 600,
    result: (d) =>
      failed(d) ? "Cannot deliberately lie in the area." : "Unaffected",
  },
);
add(
  "Everlasting Adhesive",
  0,
  "Bond two surfaces across 1 square foot. Interruption wastes the adhesive.",
  { minutes: 1 },
);
add(
  "Forensic Dye",
  1,
  "Match a sample against one item up to 1 Bulk or one 5-foot square. Blue indicates an exact match.",
);
add(
  "Ghost Ink",
  1,
  "One page. Dries invisible after 1 minute. Heat reveals it. DC 25 Perception to detect, then Decipher Writing on a critical success.",
  { duration: 60 },
);
add("Glow Rod", 1, "Bright light to 20 feet and dim light for 40 more.", {
  duration: 21600,
});
add(
  "Incense of Distilled Death",
  1,
  "Undead in a 10-foot emanation gain fast healing 4. The smoke cannot be extinguished.",
  { duration: 60 },
);
add("Matchstick", 1, "Ignite a flammable object with the same Interact.");
add(
  "Silver Salve",
  1,
  "Treat one melee or thrown weapon or ten pieces of ammunition as silver for physical damage.",
  { duration: 3600 },
);
add(
  "Skinstitch Salve",
  1,
  "Administer First Aid without tools at +13 or with +2 item. When treating wounds or using Battle Medicine instead, activate for free and upgrade success to critical success.",
);
add("Snake Oil", 1, "Looks like a remedy. It grants no healing.");
add(
  "Taper of Sanctification",
  1,
  "Pray for an hour within 10 feet. Gain the compatible sanctification on Strikes until daily preparations or a violation of anathema.",
  { duration: 3600 },
);
add(
  "Timeless Salts",
  1,
  "Pause decay and freshness on an object up to 10 cubic feet and 40 Bulk. Interact to disperse.",
  { duration: 604800 },
);
add(
  "Runestone",
  0,
  "Transfer its single rune in Inventory. The empty stone breaks on transfer.",
);
add(
  "Trident of Lightning",
  2,
  "60-foot line from you. Apply the same roll to each creature.",
  { save: "Reflex", basic: true, dc: 25, dice: "5d12", type: "electricity" },
);
for (const [i, grade] of ["Lesser", "Moderate", "Greater", "Major"].entries()) {
  if (i < 3)
    add(
      "Absolute Solvent (" + grade + ")",
      1,
      "Dissolve everlasting adhesive automatically. Counteract other adhesives.",
      {
        counter: [
          [3, 9],
          [6, 19],
          [9, 28],
        ][i] as [number, number],
      },
    );
  const dc = [17, 19, 28, 37][i],
    amount = [10, 15, 15, 20][i];
  add(
    "Glue Bomb (" + grade + ")",
    1,
    "No damage. Ineffective in water. End with Escape DC " +
      dc +
      " or three Interacts, including help.",
    { dc, glue: { amount, bonus: i } },
  );
}
for (const greater of [false, true]) {
  const grade = greater ? " (Greater)" : "";
  add(
    "Dust of Corpse Animation" + grade,
    2,
    "Animate a suitable corpse as a skeleton or zombie up to level " +
      (greater ? 11 : 3) +
      ". Command it now. Maximum four minions.",
    { duration: 60 },
  );
  add(
    "Smoke Ball" + (grade || " (Lesser)"),
    1,
    "Create a " +
      (greater ? 20 : 5) +
      "-foot burst of smoke from a corner of your space. Creatures in smoke are concealed and have their vision obscured. Strong wind disperses it.",
    { duration: 60 },
  );
  add(
    "Explosive Ammunition" + grade,
    1,
    "On a hit, roll once for everyone in a 10-foot burst.",
    {
      ammo: "Any",
      dice: greater ? "10d6" : "6d6",
      type: "fire",
      save: "Reflex",
      basic: true,
      dc: greater ? 30 : 25,
    },
  );
}
add(
  "Antler Arrow",
  1,
  "Pin to a nearby surface as for a bow critical specialization. If eligible on a critical hit use Athletics DC 15.",
  {
    ammo: "Arrows",
    save: "Reflex",
    dc: 16,
    result: (d) => (failed(d) ? "Pinned to the surface." : "Unaffected"),
  },
);
add(
  "Corrosive Ammunition",
  1,
  "1d8 persistent acid to worn armor ignoring Hardness, otherwise to the target. Interact to wipe it off. Ends when the armor breaks.",
  { ammo: "Any" },
);
add(
  "Disintegration Bolt",
  1,
  "On a hit apply Disintegrate. A critical hit lowers the target’s save by one degree.",
  {
    ammo: "Bolts",
    save: "Fortitude",
    basic: true,
    dc: 34,
    dice: "12d10",
    type: "untyped",
  },
);
add("Freezing Ammunition", 1, "On a hit, check for slowed.", {
  ammo: "Any",
  save: "Fortitude",
  dc: 19,
  result: (d) =>
    failed(d)
      ? "Slowed 1 for " + (critical(d) ? "1 minute" : "1 round")
      : "Unaffected",
});
add(
  "Slumber Arrow",
  1,
  "Replace weapon damage with this save for a living target.",
  {
    ammo: "Arrows",
    save: "Will",
    dc: 17,
    result: (d) =>
      failed(d)
        ? "−5 feet status to Speeds for 1 round" +
          (critical(d) ? " and slowed 1 for that round" : "")
        : "Unaffected",
  },
);
add(
  "Storm Arrow",
  1,
  "A shock rune changes the DC to 27 and adds no rune damage.",
  {
    ammo: "Arrows",
    save: "Reflex",
    dc: 25,
    dice: "3d12",
    type: "electricity",
    basic: true,
    result: (d) =>
      failed(d)
        ? "For 1 round, −2 circumstance to ranged attacks and −10 feet to fly Speed."
        : "No wind penalty.",
  },
);
add("Terrifying Ammunition", 1, "Only if the ammunition damages the target.", {
  ammo: "Any",
  save: "Will",
  dc: 20,
  result: (d) =>
    d === "Critical success"
      ? "Unaffected"
      : "Frightened " +
        (critical(d) ? 2 : 1) +
        (failed(d)
          ? " · minimum 1 until spending a concentrate action to calm down."
          : ""),
});
add(
  "Viper Arrow",
  1,
  "On hit, expose the target to viper venom. The summoned viper acts at turn end for up to a minute under GM control.",
  { ammo: "Arrows", duration: 60 },
);
add(
  "Beacon Shot",
  1,
  "Negate concealment and reveal invisible targets as hidden. Interact and Athletics DC 20 to remove.",
  { ammo: "Arrows or Bolts", duration: 60 },
);
add(
  "Climbing Bolt",
  0,
  "A hit on a solid surface anchors 50 feet of rope. Interact and Athletics DC 20 to free it.",
  { ammo: "Bolts" },
);
add(
  "Penetrating Ammunition",
  1,
  "Compare one attack total to every AC in a 60-foot line. Apply the natural face adjustment only to the first target and bow specialization only in the last square.",
  { ammo: "Arrows or Bolts" },
);
add(
  "Shining Ammunition",
  0,
  "Light extends 20 feet bright and 20 more dim. Interact to pull free.",
  { ammo: "Any", duration: 600 },
);
add(
  "Stone Bullet",
  1,
  "On a hit apply rank 6 Petrify. Repeat the save as instructed by the spell.",
  {
    save: "Fortitude",
    dc: 34,
    ammo: "Sling bullets",
    result: (d) =>
      critical(d)
        ? "Slowed 2. Repeat at turn end."
        : failed(d)
          ? "Slowed 1. Repeat at turn end."
          : d === "Success"
            ? "Slowed 1 for 1 round."
            : "Unaffected",
  },
);
add(
  "Vine Arrow",
  1,
  "−10-foot circumstance penalty to Speeds for 2d4 rounds or until Escape DC 19. A critical hit also immobilizes until Escape.",
  { ammo: "Arrows", dice: "2d4", type: "rounds" },
);
const miniatures: Record<string, [string, number?, string?]> = {
  Campfire: ["Create an unattended campfire.", 28800],
  Ladder: ["Create a permanent 20-foot ladder."],
  "Swift Sparrow": [
    "Choose a visible location within 200 feet. Seek in a 30-foot burst using your Perception. The sparrow returns a map.",
  ],
  "Holly Bush": [
    "Fill one square with a bush granting standard cover. Each berry restores 1 HP with Interact.",
    0,
    "2d4",
  ],
  Chest: [
    "Store up to 10 Bulk. Interact with the resulting key to recover the chest.",
  ],
  Bird: [
    "Send a minute-long message to someone you have met. Search the specified location for up to 10 hours.",
  ],
  Puddle: ["Two gallons of water. Unused water evaporates.", 86400],
  Horse: [
    "A riding horse follows commands without attacking or reacting.",
    28800,
  ],
  Fan: [
    "Give a sailing vessel +10 feet circumstance to Speed or cast Gust of Wind at DC 20.",
    28800,
  ],
  Tree: ["Create a living 60-foot oak on open soil."],
  Balloon: [
    "Lift two Medium or smaller riders. Ascend 20 feet per round for three rounds, hover for two, then descend at the same rate.",
  ],
  Anchor: ["Stop a boat in place.", 86400],
  Boat: ["Create a cutter on open water.", 86400],
  Whip: [
    "A dancing whip at +18 Trips standing enemies and attacks prone ones. A failed dancing check ends it.",
    60,
  ],
};
for (const { label: name, cost, category } of stock) {
  if (category !== "Consumables") continue;
  const poison = guideNamed(name);
  if (poison) {
    const source = sourceFor(poison);
    add(
      name,
      cost ?? 1,
      poison.traits +
        " · " +
        source.save +
        " DC " +
        source.dc +
        " · " +
        source.maxStage +
        " stages" +
        (poison.onset ? " after " + durationText(poison.onset) : "") +
        (poison.maximum ? " · maximum " + durationText(poison.maximum) : ""),
      { poison, dc: source.dc ?? undefined, save: source.save },
    );
  } else if (name.startsWith("Frozen Lava")) {
    const i = [
      "Frozen Lava",
      "Frozen Lava of Blackpeak",
      "Frozen Lava of Pale Mountain",
      "Frozen Lava of Mhar Massif",
      "Frozen Lava of Droskar's Crag",
      "Frozen Lava of Ka",
      "Frozen Lava of Sakalayo",
      "Frozen Lava of Barrowsiege",
    ].indexOf(name);
    if (i >= 0)
      add(
        name,
        2,
        "Activate and throw up to 70 feet as two Interacts. Roll once for everyone in the 20-foot burst.",
        {
          save: "Reflex",
          dc: [21, 25, 27, 30, 32, 36, 39, 43][i],
          basic: true,
          dice: 5 + 2 * i + "d6",
          type: "fire",
        },
      );
  } else if (/^\d+(st|nd|rd|th)-rank Scroll$/.test(name)) {
    add(
      name,
      0,
      "Choose the stored spell. Cast at the scroll’s rank without spending your own slot.",
      { spellRank: parseInt(name) },
    );
  } else if (name.startsWith("Spellstrike Ammunition")) {
    const r =
      ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"].indexOf(
        name.split("Type ")[1].slice(0, -1),
      ) + 1;
    add(
      name,
      2,
      "Load a spell up to rank " +
        r +
        " targeting another creature. The Strike roll replaces a spell attack. A miss or invalid target wastes the spell.",
      { spellRank: r, ammo: "Any" },
    );
  } else if (name.startsWith("Spirit Bulb")) {
    const r = name.endsWith("(Major)") ? 7 : name.endsWith("(Greater)") ? 6 : 5;
    add(
      name,
      2,
      "Eat to cast Plant Form or plant to cast Summon Plant or Fungus at rank " +
        r +
        ".",
      { spellRank: r },
    );
  } else if (/^(Marvelous Miniature|Feather Token) /.test(name)) {
    const [hint, duration, dice] = miniatures[name.split("(")[1].slice(0, -1)];
    add(name, 1, hint, { duration, dice, type: dice ? "berries" : undefined });
  }
}
export function itemOutcome(rule: ItemRule, grade?: Degree, hit?: Degree) {
  if (!grade) return;
  const adjusted =
    rule.name === "Disintegration Bolt" && hit === "Critical success"
      ? degrees[Math.max(0, degrees.indexOf(grade) - 1)]
      : grade;
  const stage =
    rule.poison && failed(adjusted)
      ? (rule.poison.stages[critical(adjusted) ? 1 : 0] ??
        rule.poison.stages[0])
      : undefined;
  const factor = rule.basic
    ? ([2, 1, 0.5, 0] as const)[degrees.indexOf(adjusted)]
    : 1;
  return {
    grade: adjusted,
    factor,
    stage,
    result: rule.poison
      ? stage
        ? "Stage " +
          (rule.poison.stages.indexOf(stage) + 1) +
          (rule.poison.onset ? " after " + durationText(rule.poison.onset) : "")
        : "No initial stage"
      : rule.result?.(adjusted),
  };
}

type ItemSave = SpellGuide & { level: number; dc: number; name: string };
export const itemSaves = new Map<string, ItemSave>();
for (const item of stock) {
  const r = itemRules.get(item.label);
  if (!r?.save || !r.dc || r.poison) continue;
  const { name } = r;
  const g: ItemSave = {
    name,
    actions: 0,
    hint: r.hint,
    defense: r.save,
    dc: r.dc,
    level: item.level,
    traits: (item.detail ?? "")
      .split(" · ")[0]
      .replaceAll(" ", ", ")
      .toLowerCase(),
    damage: r.dice,
    type: r.type,
    basic: !!r.basic,
    reminder: true,
    source: "https://2e.aonprd.com/" + item.source,
  };
  if (r.result)
    g.effects = (d) => {
      const effect = (label: string, value = 1, seconds = 0): Effect => ({
        label,
        value,
        seconds,
      });
      const speed = (amount: number): Effect => ({
        ...effect(name, 1, 6),
        adjustment: { targets: ["Speed"], amount, type: "status" },
      });
      if (name === "Terrifying Ammunition" && d !== "Critical success")
        return [
          {
            ...effect("Frightened", critical(d) ? 2 : 1),
            origin: failed(d) ? name : name + " · success",
          },
        ];
      if (name === "Stone Bullet" && d === "Success")
        return [effect("Slowed", 1, 6)];
      if (!failed(d)) return [];
      const outcomes: Record<string, Effect[]> = {
        "Antler Arrow": [{ ...effect("Immobilized"), sourceDC: 10 }],
        "Slumber Arrow": [
          speed(-5),
          ...(critical(d) ? [effect("Slowed", 1, 6)] : []),
        ],
        "Freezing Ammunition": [effect("Slowed", 1, critical(d) ? 60 : 6)],
        "Stone Bullet": [effect("Slowed", critical(d) ? 2 : 1)],
        "Candle of Truth": [effect("Cannot lie in the candlelight", 1, 600)],
        "Storm Arrow": [effect("Buffeted by wind", 1, 6)],
      };
      return outcomes[name] ?? [];
    };
  itemSaves.set(name, g);
}
export function incomingSupply(label: string) {
  const normalized = label.trim().toLowerCase();
  return [...itemSaves.values()].find(
    (g) => g.name.toLowerCase() === normalized,
  );
}
