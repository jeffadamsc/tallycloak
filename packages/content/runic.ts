// Impossible Magic, runesmith runes. IDs match Archives of Nethys.
const table: [number, string, number][] = [
  [1, "Atryl", 1],
  [2, "Baruiel", 1],
  [3, "Camonica", 1],
  [4, "Esvadir", 1],
  [5, "Holtrik", 1],
  [6, "Ledria", 1],
  [7, "Lyskel", 1],
  [8, "Marssyl", 1],
  [9, "Oljinex", 1],
  [10, "Pluuna", 1],
  [11, "Ranshu", 1],
  [12, "Rehgog", 1],
  [13, "Sertum", 1],
  [14, "Thullax", 1],
  [15, "Tilus", 1],
  [16, "Zohk", 1],
  [17, "Av-", 5],
  [18, "En-", 5],
  [19, "Fob-", 5],
  [20, "Kit-", 5],
  [21, "Per-", 5],
  [22, "Sun-", 5],
  [23, "Ti-", 5],
  [24, "Ur-", 5],
  [25, "Astillu", 9],
  [26, "Cruonign", 9],
  [27, "Feikris", 9],
  [28, "Germantria", 9],
  [29, "Ichelsu", 9],
  [30, "Jurroz", 9],
  [31, "Kojastri", 9],
  [32, "Oraloq", 9],
  [33, "Piteregrin", 9],
  [34, "Trolistri", 9],
  [35, "Ulgatus", 9],
  [36, "Yudici", 9],
  [37, "Eck-", 13],
  [38, "Inth-", 13],
  [39, "Nesh-", 13],
  [40, "Sar-", 13],
  [41, "Aiuen", 17],
  [42, "Ochygholl", 17],
  [43, "Rovan", 17],
  [44, "Xinsala", 17],
];
const targets: Record<number, string> = {
  1: "Creature or object",
  2: "Willing creature",
  4: "Piercing or slashing weapon or unarmed attack",
  5: "Shield",
  7: "Creature or object",
  8: "Bludgeoning weapon or unarmed attack",
  9: "Shield",
  10: "Creature or armor",
  11: "Creature or object",
  12: "Willing creature",
  14: "Creature or object",
  26: "Piercing or slashing weapon",
  27: "Armored creature",
  31: "Armor",
  35: "Armor",
  36: "Shield",
  44: "Empty square",
};
export const runeCatalogue = table.map(([id, name, level]) => ({
  id,
  name,
  level,
  mark: name.endsWith("-"),
  usage: targets[id] ?? (name.endsWith("-") ? "Base rune" : "Creature"),
}));
export const runeById = (id: number) => runeCatalogue[id - 1];
const harmful = [1, 3, 4, 7, 8, 11, 12, 14, 26, 31, 32, 42];
export function compatibleMark(id: number, base: number) {
  if (!runeById(id)?.mark || !runeById(base) || runeById(base).mark)
    return false;
  if (id === 19) return !harmful.includes(base);
  if (id === 23) return [1, 7, 11, 14, 31, 42].includes(base);
  if (id === 20 && base === 26) return false;
  return ![18, 20, 24, 37].includes(id) || harmful.includes(base);
}
export function invocation(id: number, level: number, mark?: number) {
  const dice = Math.ceil(level / 2),
    steps = Math.floor((level - 9) / 2);
  const notes: Record<number, string> = {
    1: dice + "d8 fire · basic Fortitude · critical failure dazzled 1 round",
    2: "Reduce allies’ Frightened by 2 within 10 feet",
    3:
      dice +
      "d4 mental · basic Will · failure Stupefied 1, critical failure 2 for 1 round",
    4: dice + "d8 slashing · adjacent creature · basic Reflex",
    5: "Raise the marked shield",
    6: "Within 30 feet, free Step toward bearer",
    7:
      dice +
      "d4 cold · basic Fortitude · snow creates difficult terrain for 1 round",
    8: "Next hit adds a weapon die and may push on a failed Fortitude save",
    9: "Adjacent observers see a blocking wall for 1 round",
    10: "Fortitude against Dazzled for 1 round",
    11: dice + "d8 electricity · basic Fortitude",
    12: "Free Step and extra die on next unarmed Strike",
    13: "Up to three free Steps",
    14:
      dice +
      "d6 acid · basic Fortitude · critical failure adds " +
      dice +
      " persistent acid",
    15: "Auditory actions pass disruption flat checks for 1 round",
    16: "Teleport bearer next to you",
    17: "Optional additional invocation on another nearby bearer",
    18: "Also affect a 15-foot emanation",
    19: "Optionally share the effect",
    20: "Nonlethal · −1 status to bearer’s save",
    21: "Retrace on another bearer within 15 feet",
    22: "Retrace on the same bearer",
    23: "May switch elemental damage type",
    24: "+" + (2 + Math.floor(level / 2)) + " status damage",
    25: "Free Swim up to 60 feet without reactions",
    26: 4 + steps + "d10 void · 30-foot cone · basic Fortitude",
    27: "15-foot emanation · Fortitude against forced movement",
    28: "Both regain " + (20 + 5 * steps) + " HP",
    29: "Watch creatures in a 20-foot emanation through runic eyes",
    30: "Fly up to 60 feet toward a qualifying enemy",
    31: 8 + 2 * steps + "d4 chosen energy · basic Reflex · release on failure",
    32:
      "Will against language block and " + (20 + steps * 5) + " mental damage",
    33: "Teleport and rearrange nearby creatures",
    34: "15-foot emanation · Will against Slowed 1 for 1 round",
    35: "Resistance 10 against critical hits for 1 minute",
    36:
      "Restore " +
      (40 + 10 * Math.floor((level - 9) / 3)) +
      " shield HP and rally nearby allies",
    37: "Convert base damage to spirit",
    38: 2 + 2 * Math.floor((level - 13) / 2) + "d4 persistent fire",
    39: "Reaction on declared trigger",
    40: "Drained 1",
    41: "Teleport bearer to another rune on this plane",
    42: "3d10 bludgeoning and 8d6 fire in separate bursts · basic Reflex",
    43: "Permanent difficult terrain · Fortitude against entrapment",
    44: "Divide 70 HP among targets and apply a one-round speed and action boost",
  };
  return notes[id] + (mark ? " · " + notes[mark] : "");
}
