// Remaster core action timing and check requirements. See docs/action-audit.md.
export const timings = [
  "Exploration",
  "Downtime",
  "Triggered free",
  "Automatic",
] as const;
export type Timing = (typeof timings)[number];
export type Requirements = {
  timing?: Timing;
  minutes?: number;
  secret?: boolean;
  trained?: boolean;
  dc?: number;
  chooseCost?: boolean;
};

const exploration = new Map<string, number>([
  ["Affix a Talisman", 10],
  ["Avoid Notice", 0],
  ["Borrow an Arcane Spell", 0],
  ["Coerce", 1],
  ["Cover Tracks", 0],
  ["Decipher Writing", 0],
  ["Defend", 0],
  ["Detect Magic", 0],
  ["Follow the Expert", 0],
  ["Gather Information", 0],
  ["Hustle", 0],
  ["Identify Alchemy", 10],
  ["Identify Magic", 10],
  ["Impersonate", 0],
  ["Investigate", 0],
  ["Learn a Spell", 0],
  ["Make an Impression", 1],
  ["Repair", 10],
  ["Repeat a Spell", 0],
  ["Scout", 0],
  ["Search", 0],
  ["Sense Direction", 0],
  ["Squeeze", 0],
  ["Sustain an Effect", 0],
  ["Track", 0],
  ["Treat Wounds", 10],
]);
const downtime = new Map<string, number>([
  ["Craft", 0],
  ["Create Forgery", 0],
  ["Earn Income", 0],
  ["Long-Term Rest", 1440],
  ["Retraining", 0],
  ["Subsist", 0],
  ["Treat Disease", 480],
]);
const secret = new Set([
  "Seek",
  "Sense Motive",
  "Recall Knowledge",
  "Conceal an Object",
  "Hide",
  "Sneak",
  "Impersonate",
  "Lie",
  "Identify Alchemy",
  "Gather Information",
  "Sense Direction",
  "Create Forgery",
  "Decipher Writing",
  "Identify Magic",
  "Recognize Spell",
  "Search",
  "Investigate",
]);
const trained = new Set([
  "Maneuver in Flight",
  "Squeeze",
  "Borrow an Arcane Spell",
  "Disarm",
  "Craft",
  "Identify Alchemy",
  "Feint",
  "Treat Disease",
  "Treat Poison",
  "Treat Wounds",
  "Create Forgery",
  "Cover Tracks",
  "Track",
  "Disable a Device",
  "Pick a Lock",
  "Decipher Writing",
  "Earn Income",
  "Identify Magic",
  "Learn a Spell",
  "Battle Medicine",
]);
const typicalDC = new Map([
  ["Aid", 15],
  ["Arrest a Fall", 15],
  ["High Jump", 30],
  ["Long Jump", 15],
  ["Battle Medicine", 15],
  ["Treat Wounds", 15],
  ["Recover from persistent damage", 15],
]);
export function requirements(name: string): Requirements {
  let timing: Timing | undefined;
  if (exploration.has(name)) timing = "Exploration";
  if (downtime.has(name)) timing = "Downtime";
  if (name === "Delay" || name === "Return from Delay")
    timing = "Triggered free";
  if (name === "Recovery check" || name === "Recover from persistent damage")
    timing = "Automatic";
  return {
    timing,
    minutes: exploration.get(name) ?? downtime.get(name),
    secret: secret.has(name),
    trained: trained.has(name),
    dc: typicalDC.get(name),
    chooseCost: ["Lie", "Cast a Spell", "Activate an Item"].includes(name),
  };
}
