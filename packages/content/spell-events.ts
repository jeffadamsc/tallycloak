import type { Effect, SpellGuide } from "./spell-guides.ts";

// These are later events affecting a recipient. Resolving one never starts
// another spell, grants the original buff, or expends another spell slot.
type Result = Pick<
  SpellGuide,
  "hint" | "type" | "healing" | "damage" | "effects" | "basic"
> & { defense?: "AC" | "Reflex" | "Fortitude" };
type EventRule = (rank: number, mode: string) => Result;
const rules = new Map<string, EventRule>();
export const spellEvents = new Map<string, (rank: number) => string[]>();
function add(
  name: string,
  modes: string[] | ((rank: number) => string[]),
  rule: EventRule,
) {
  spellEvents.set(name, typeof modes === "function" ? modes : () => modes);
  rules.set(name, rule);
}
function damage(type: string, damage: string, hint: string): Result {
  return { type, damage, hint };
}
function burst(type: string, dice: string, hint: string): Result {
  return { ...damage(type, dice, hint), defense: "Reflex", basic: true };
}
function penalty(label: string, seconds: number): Effect {
  return {
    label,
    value: 1,
    seconds,
    adjustment: { type: "circumstance", targets: ["Speed"], amount: -10 },
  };
}
const immobilized: Effect = { label: "Immobilized", seconds: 6, value: 1 };
add("ghostly shift", ["Amp · pass through"], (rank) => ({
  ...damage(
    "force",
    Math.ceil(rank / 2) + "d6",
    "Once per round while moving through one creature. You must leave its space.",
  ),
  defense: "Fortitude",
  basic: true,
}));
add("discomfiting whisper", ["Failed affected attack"], (rank) =>
  damage(
    "void",
    Math.ceil(rank / 2) + "d6",
    "Only apply after the first attack with misfortune from a failed Will save misses.",
  ),
);
add("grease", ["Enter surface", "Step or Crawl"], (_, mode) =>
  mode === "Step or Crawl"
    ? { hint: "Step or Crawl onto the surface without a check." }
    : {
        defense: "Reflex",
        hint: "Use Reflex or Acrobatics to Balance against the spell DC. You are off-guard while balancing.",
        effects: (g) =>
          g === "Critical failure"
            ? [{ label: "Prone", value: 1, seconds: 0 }]
            : [],
      },
);
add("nature's bounty", ["Eat produce"], (r) => ({
  healing: "3d10+" + (12 + 6 * (r - 4)),
  hint: "Consume the produce with an Interact within one minute for healing and one meal.",
}));
const stages = [
  "First healing",
  "Second healing",
  "Third healing",
  "Fourth healing",
];
add("vital beacon", stages, (r, m) => ({
  healing: r + "d" + (10 - 2 * stages.indexOf(m)),
  hint: "Interact to touch the caster. Count earlier uses by all recipients. End the beacon after the fourth healing.",
}));
add(
  "cornucopia",
  (r) => Array.from({ length: r }, (_, i) => "Eat " + (i + 1)),
  (_, m) => {
    const n = Number(m.slice(4));
    return {
      healing: n + "d6+" + 4 * n,
      hint: "One Interact consumes the selected pieces from one casting. Count those pieces against the shared supply.",
    };
  },
);
add(
  "life-giving form",
  ["Healing touch", "Harmful contact", "Unarmed damage"],
  (r, m) => {
    if (m === "Healing touch")
      return {
        healing: r + "d8",
        hint: "A living creature other than the caster can benefit from this Interact once a minute.",
      };
    if (m === "Unarmed damage")
      return damage("vitality", "1d4", "Add to the caster’s unarmed Strike.");
    return damage(
      "vitality",
      "3d4" + (r > 6 ? "+" + (r - 6) : ""),
      "A creature harmed by vitality touches the caster or deals damage with an unarmed or non-reach melee attack.",
    );
  },
);
add("shields of the spirit", ["Attack against an ally"], (r) =>
  damage(
    "spirit",
    Math.ceil(r / 2) + "d4",
    "Apply to an enemy attacking a protected ally in the aura, even on a miss.",
  ),
);
add("vibrant thorns", ["Melee hit", "After a vitality spell"], (r, m) =>
  damage(
    "piercing",
    m === "Melee hit" ? String(r) : r + "d6",
    "Apply to an adjacent melee attacker or an unarmed attacker on a hit. The increase ends when the caster’s next turn starts.",
  ),
);
add("fire shield", ["Melee Shield Block"], (r) =>
  damage(
    "fire",
    Math.floor(r / 2) + "d6",
    "Apply after blocking a melee attack from an adjacent attacker or an unarmed melee attack.",
  ),
);
add("unusual anatomy", ["Acid contact"], (r) =>
  damage(
    "acid",
    Math.floor((r - 1) / 2) + "d6",
    "The attacker hit with an unarmed attack or a non-reach melee weapon.",
  ),
);
add("wall of ice", ["Cross ice rubble"], (r) =>
  damage(
    "cold",
    Math.floor((r - 1) / 2) + "d6",
    "Crossing an ice section destroyed without fire deals cold damage.",
  ),
);
add("weapon surge", ["Strike damage"], (r) =>
  damage(
    "spirit",
    Math.ceil(r / 4) + "d6",
    "Add to the qualifying Strike. End the surge after the Strike or if the caster loses the weapon.",
  ),
);
add("infuse vitality", ["Strike damage"], (r) =>
  damage(
    "vitality",
    Math.min(3, Math.ceil(r / 2)) + "d4",
    "Add only to a qualifying Strike against a creature harmed by vitality.",
  ),
);
add("celestial brand", ["Holy creature deals damage"], (r) =>
  damage(
    "spirit",
    "1d4" + (r > 5 ? "+" + (r - 5) : ""),
    "Additional spirit damage against the branded creature. Check its one-minute immunity.",
  ),
);
add("corrosive muck", ["Pool exposure"], () =>
  burst(
    "acid",
    "8d6",
    "At turn start in a pool or upon entry during movement, resolve overlapping pools only once. Critical failure also causes persistent acid damage.",
  ),
);
add("incendiary aura", ["Ignite"], (r) => ({
  hint:
    "Fire damage in the emanation ignites the target for " +
    (2 + Math.floor((r - 1) / 2)) +
    "d4 persistent fire damage.",
}));
for (const key of ["entangling flora", "ranger's bramble"]) {
  add(key, ["Start turn"], () => ({
    defense: "Reflex",
    hint: "Save at turn start inside the area. Escape or leave to remove the Speed penalty. Immobilized lasts one round unless escaped. Bleeding continues independently.",
    effects: (g) =>
      g.endsWith("ailure")
        ? [
            penalty("Entangled", 0),
            ...(g === "Critical failure" ? [immobilized] : []),
          ]
        : [],
  }));
}
const seasons = new Map([
  ["Spring pod", "electricity"],
  ["Summer pod", "fire"],
  ["Autumn pod", "poison"],
  ["Winter pod", "cold"],
]);
add("tree of seasons", [...seasons.keys()], (r, m) =>
  burst(
    seasons.get(m)!,
    r + "d6",
    "Resolve a thrown pod in a 5-foot burst. Each season has one pod per tree.",
  ),
);
add("storm lord", ["Lightning bolt"], () => ({
  ...burst(
    "electricity",
    "10d6",
    "One action, once per round, against a visible target in range.",
  ),
  effects: (g) =>
    g.endsWith("ailure") ? [{ label: "Deafened", value: 1, seconds: 6 }] : [],
}));
add("nature's enmity", ["Animal attack"], () => ({
  ...burst(
    "slashing",
    "2d10",
    "After failing the DC 8 flat check at turn start, make this save.",
  ),
  effects: (g) =>
    g !== "Critical success"
      ? [{ label: "Off-guard", value: 1, seconds: 6 }]
      : [],
}));
add("impaling briars", ["Thorn attack"], () => ({
  defense: "AC",
  type: "piercing",
  damage: "10d6",
  hint: "Use the caster’s spell attack. Escape can end Immobilized.",
  effects: (g) =>
    g === "Critical success"
      ? [immobilized]
      : g === "Success"
        ? [penalty("Impaling Briars", 6)]
        : [],
}));
const attacks = [
  "Bludgeoning attack",
  "Piercing attack",
  "Slashing attack",
  "Spirit attack",
];
for (const name of [
  "weapon of judgment",
  "spiritual guardian",
  "wall of flesh",
]) {
  add(
    name,
    name === "wall of flesh" ? ["Piercing attack"] : attacks,
    (r, m) => ({
      defense: "AC",
      type: m.split(" ")[0].toLowerCase(),
      damage:
        name === "weapon of judgment"
          ? r - 5 + "d10"
          : name === "wall of flesh"
            ? Math.floor((r - 1) / 2) + "d6"
            : Math.floor((r + 1) / 2) + "d8",
      hint:
        name === "wall of flesh"
          ? "Use the caster’s spell attack for mouths against a creature ending its turn within 5 feet."
          : "Choose the weapon’s damage type or spirit if more harmful. Use the attack total supplied by the caster.",
    }),
  );
}

export function spellEvent(key: string, rank: number, mode?: string) {
  if (!mode || !spellEvents.get(key)?.(rank).includes(mode)) return;
  return rules.get(key)!(rank, mode);
}
