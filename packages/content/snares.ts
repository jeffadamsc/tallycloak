import { stockByName } from "./gear.ts";
import type { SpellGuide, Effect } from "./spell-guides.ts";
import type { Degree } from "../domain/dice.ts";

// Player Core 2 snare entries. The price in stock represents materials.
// An absent DC means that entering the square does not prompt a fixed save.
type Snare = SpellGuide & { level: number; dc?: number };
export const snares = new Map<string, Snare>();
function snare(
  name: string,
  dc: number | undefined,
  hint: string,
  damage?: string,
  type = "piercing",
  extra: Partial<SpellGuide> = {},
) {
  const label = name + " Snare";
  const equipment = stockByName.get(label)!;
  snares.set(label, {
    level: equipment.level!,
    dc,
    actions: 0,
    hint,
    traits: "trap, mechanical, snare",
    defense: dc ? "Reflex" : "None",
    basic: !!damage,
    damage,
    type: damage ? type : undefined,
    source: "https://2e.aonprd.com/" + equipment.source,
    reminder: true,
    ...extra,
  });
}
const fail = (d: Degree) => d.endsWith("ailure");
const crit = (d: Degree) => d === "Critical failure";
const e = (
  label: string,
  value = 1,
  seconds = 0,
  sourceDC?: number,
): Effect => ({ label, value, seconds, sourceDC });
const slow = (
  amount: number,
  sourceDC?: number,
  type: "status" | "circumstance" = "status",
  seconds = 60,
): Effect => ({
  ...e("Snared", 1, seconds, sourceDC),
  adjustment: { targets: ["Speed"], type, amount },
});
const guard = (seconds = 6) => e("Off-guard", 1, seconds);
snare(
  "Alarm",
  undefined,
  "Choose a noise radius from 100 to 500 feet. A Small or larger creature sounds the alarm.",
);
snare(
  "Biting",
  21,
  "A critical failure slows the creature until it recovers HP.",
  "5d6",
  "piercing",
  {
    basic: false,
    scaling: [2, 1, 0.5, 0],
    effects: (d) =>
      crit(d)
        ? [{ ...slow(-10, undefined, "status", 0), label: "Bitten leg" }]
        : [],
  },
);
snare(
  "Bleeding Spines",
  31,
  "Repeat on entering or ending a turn in the square for one minute.",
  "8d8",
);
snare(
  "Bomb",
  24,
  "All adjacent creatures save. Use three times one bomb’s direct damage. Failure also applies one bomb’s riders.",
  undefined,
  undefined,
  { atTable: true, scaling: [2, 1, 0.5, 0] },
);
snare(
  "Caltrop",
  undefined,
  "Scatter the caltrops in the chosen square. Resolve Acrobatics if occupied.",
);
snare(
  "Deadweight",
  18,
  "Escape DC 18. A critical failure drops held metal items.",
  undefined,
  undefined,
  {
    effects: (d) =>
      d === "Critical success"
        ? []
        : [
            {
              ...e("Deadweight", 1, fail(d) ? 60 : 6, 18),
              adjustment: {
                targets: ["Attacks"],
                type: "status",
                amount: fail(d) ? -2 : -1,
              },
            },
          ],
  },
);
snare(
  "Engulfing",
  34,
  "Escape DC 34 or break the cage. Hardness 5, HP 30.",
  "10d8",
  "piercing",
  {
    basic: false,
    scaling: [2, 1, 0.5, 0],
    effects: (d) =>
      fail(d)
        ? [e("Prone"), e("Immobilized", 1, 0, 34)]
        : d === "Success"
          ? [guard()]
          : [],
  },
);
snare(
  "Flare",
  undefined,
  "Visible in clear skies up to two miles by day or five at night.",
);
snare(
  "Flying Blade Wheel",
  undefined,
  "Strike +35. Interact within 120 feet to pursue once per turn for a minute.",
  "8d8",
  "slashing",
  { defense: "AC", basic: false },
);
snare(
  "Grasping",
  26,
  "Escape DC 26. Failure immobilizes for the first round, then reduces Speed.",
  undefined,
  undefined,
  {
    effects: (d) =>
      crit(d)
        ? [e("Immobilized", 1, 60, 26)]
        : d === "Failure"
          ? [e("Immobilized", 1, 6, 26), slow(-5, 26, "status", 66)]
          : d === "Success"
            ? [slow(-5, 26)]
            : [],
  },
);
snare("Hail of Arrows", 37, "Resolve a 20-foot radius.", "18d6");
snare(
  "Hampering",
  undefined,
  "Difficult terrain for 1d4 rounds. Interact to clear one square.",
);
snare(
  "Hobbling",
  20,
  "Escape DC 18 to end the penalty.",
  undefined,
  undefined,
  {
    effects: (d) =>
      d === "Critical success"
        ? []
        : [slow(crit(d) ? -20 : fail(d) ? -10 : -5, 18)],
  },
);
snare(
  "Instant Evisceration",
  42,
  "The blades strike the triggering creature.",
  "18d8",
);
snare(
  "Marking",
  17,
  "Scrub with water for ten minutes to remove the mark.",
  undefined,
  undefined,
  {
    effects: (d) =>
      fail(d) ? [e("Marked"), ...(crit(d) ? [e("Blinded", 1, 6)] : [])] : [],
  },
);
snare("Mudrock", 29, "Escape DC 27 to free your legs.", undefined, undefined, {
  defense: "Fortitude",
  effects: (d) =>
    crit(d)
      ? [e("Stunned", 3), e("Immobilized", 1, 60, 27)]
      : d === "Failure"
        ? [e("Stunned", 2), slow(-10, 27, "circumstance")]
        : d === "Success"
          ? [slow(-5, 27, "circumstance")]
          : [],
});
snare("Nauseating", 24, "The smell causes nausea.", undefined, undefined, {
  defense: "Fortitude",
  effects: (d) =>
    d === "Critical success"
      ? []
      : [e("Sickened", crit(d) ? 3 : fail(d) ? 2 : 1)],
});
snare(
  "Omnidirectional Spear",
  37,
  "Spears surround the triggering creature.",
  "15d8",
);
snare(
  "Rending",
  34,
  "Failed saves cause bleeding and clumsiness.",
  "10d8",
  "piercing",
  {
    basic: false,
    scaling: [2, 1, 0.5, 0],
    effects: (d) =>
      fail(d)
        ? [e("Clumsy", 2, crit(d) ? 60 : 6)]
        : d === "Success"
          ? [guard()]
          : [],
  },
);
snare(
  "Scything Blade",
  32,
  "Resolve damage to the triggering creature.",
  "10d8",
  "slashing",
);
snare("Signaling", undefined, "Check the terrain for a trace of passage.");
snare(
  "Snagging Hook",
  29,
  "Escape DC 29 on a critical failure.",
  "5d8+5d8",
  "piercing+slashing",
  { effects: (d) => (crit(d) ? [e("Immobilized", 1, 0, 29)] : []) },
);
snare("Spike", 17, "Spikes strike the creature entering the square.", "2d8");
snare(
  "Stalker Bane",
  20,
  "If invisible, become hidden on success or concealed on failure.",
  undefined,
  undefined,
  { effects: (d) => (crit(d) ? [e("Blinded", 1, 6)] : []) },
);
snare(
  "Striking",
  26,
  "Use piercing for stakes and bludgeoning for stones.",
  "9d8",
  "bludgeoning",
);
snare(
  "Stunning",
  32,
  "A bash can stun even on a successful save.",
  "10d6",
  "bludgeoning",
  {
    basic: false,
    scaling: [2, 1, 0.5, 0],
    effects: (d) =>
      d === "Critical success"
        ? []
        : [
            guard(crit(d) ? 60 : 6),
            e("Stunned", crit(d) ? 4 : fail(d) ? 2 : 1),
          ],
  },
);
snare(
  "Trip",
  21,
  "A single wire trips creatures up to Medium.",
  "1d6",
  "bludgeoning",
  {
    basic: false,
    scaling: [1, 0, 0, 0],
    effects: (d) => (fail(d) ? [e("Prone")] : d === "Success" ? [guard()] : []),
  },
);
export function snareBleed(
  label: string,
  grade?: Degree,
): { label: string; formula: string; multiplier?: 2 | 0.5 } | undefined {
  if (!grade || grade === "Critical success") return;
  if (label === "Rending Snare" && fail(grade))
    return { label: "bleed", formula: crit(grade) ? "4d6" : "2d6" };
  if (label === "Bleeding Spines Snare")
    return {
      label: "bleed",
      formula: "2d8",
      multiplier: crit(grade) ? 2 : grade === "Success" ? 0.5 : undefined,
    };
}
export function snareGuide(label: string) {
  const key = label.toLowerCase().trim();
  return [...snares].find(([name]) => name.toLowerCase() === key)?.[1];
}
