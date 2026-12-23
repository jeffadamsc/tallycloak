import { degree, degrees } from "./dice.ts";

export const threats = [
  "Trivial",
  "Low",
  "Moderate",
  "Severe",
  "Extreme",
] as const;
export type Threat = (typeof threats)[number];

type Participant = { id: string; name: string; level: number; round: number };
export type BudgetPC = Participant & { ac?: number };
export type BudgetFoe = Participant & {
  kind: "creature" | "simple" | "complex";
  reserve: boolean;
  attack?: number;
  exclusive?: string;
};

// GM Core pp. 56, 75, 85. The alternate table replaces creature XP only.
const standard = [10, 15, 20, 30, 40, 60, 80, 120, 160];
const noLevel = [9, 12, 14, 18, 21, 26, 32, 40, 48, 60, 72, 90, 108, 135, 160];
export function cost(
  level: number,
  partyLevel: number,
  kind: BudgetFoe["kind"] = "creature",
  pwl = false,
): number | undefined {
  const difference = level - partyLevel;
  // GM Core p. 99 gives hazards below the table an explicit zero award.
  if (kind !== "creature" && difference < -4 && Number.isInteger(difference))
    return 0;
  if (pwl && kind === "creature") return noLevel[difference + 7];
  const xp = standard[difference + 4];
  return xp && kind === "simple" ? xp / 5 : xp;
}

export function budget(partySize: number): Record<Threat, number> {
  return {
    Trivial: 10 * partySize,
    Low: Math.max(0, 60 + (partySize - 4) * 20),
    Moderate: 20 * partySize,
    Severe: 30 * partySize,
    Extreme: 40 * partySize,
  };
}

export function describeThreat(xp: number, limits: Record<Threat, number>) {
  if (!limits.Extreme) return "No PCs present";
  if (!xp) return "No opposition";
  if (xp < limits.Trivial) return "Trivial";
  if (xp > limits.Extreme) return `Over Extreme (${limits.Extreme} XP)`;
  const label = (amount: number) =>
    threats.filter((threat) => limits[threat] === amount).join(" / ");
  const anchors = Object.values(limits);
  if (anchors.includes(xp)) return label(xp);
  const below = Math.max(...anchors.filter((n) => n < xp));
  const above = Math.min(...anchors.filter((n) => n > xp));
  return `${label(below)} (${below} XP) to ${label(above)} (${above} XP)`;
}

// GM Core p. 57. A single outlier changes the effective budget size,
// without adding a participant or changing who can give aid.
export function partyProfile(levels: number[]) {
  if (!levels.length) return { level: 1, basis: "empty", extra: 0 };
  const sorted = [...levels].sort((a, b) => b - a);
  const outlier = sorted.length > 1 && sorted[0] - sorted[1] >= 2;
  const peers = outlier ? sorted.slice(1) : sorted;
  const highest = peers[0];
  const behind = peers.filter((level) => level < highest).length;
  const average =
    behind > 2 || (behind > 0 && new Set(peers).size === peers.length);
  const level = average
    ? Math.round(peers.reduce((a, b) => a + b) / peers.length)
    : highest;
  return {
    level,
    basis: outlier ? "outlier" : average ? "average" : "highest",
    extra: outlier ? Math.floor((sorted[0] - level) / 2) : 0,
  };
}

export function suggestedPartyLevel(levels: number[]): number {
  return partyProfile(levels).level;
}

export function rollOdds(modifier: number, dc: number) {
  const die = Array.from({ length: 20 }, (_, i) => i + 1);
  return degrees.map((result) => {
    const faces = die.filter((face) => degree(face, modifier, dc) === result);
    return { degree: result, faces, percent: faces.length * 5 };
  });
}

export function arrivals<T extends Participant>(participants: T[]) {
  const seen = new Set<string>();
  return [...participants]
    .sort((a, b) => a.round - b.round)
    .filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
}

export function foeArrivals(foes: BudgetFoe[]) {
  // The earliest possible arrival can precede the earliest confirmed one.
  return {
    expected: arrivals(foes.filter((foe) => !foe.reserve)),
    possible: arrivals(foes),
  };
}

function overlap(level: number, foes: BudgetFoe[], pwl: boolean) {
  let xp = 0;
  const alternatives = new Map<string, number>();
  for (const foe of foes) {
    const amount = cost(foe.level, level, foe.kind, pwl);
    if (amount === undefined) return undefined;
    const key = foe.exclusive?.trim();
    if (key)
      alternatives.set(key, Math.max(amount, alternatives.get(key) ?? 0));
    else xp += amount;
  }
  for (const amount of alternatives.values()) xp += amount;
  return xp;
}

export function encounterWaves(
  partyLevel: number,
  party: BudgetPC[],
  foes: BudgetFoe[],
  pwl = false,
  autoLevel = false,
) {
  const pcs = arrivals(party);
  const { expected, possible } = foeArrivals(foes);
  const rounds = new Set([
    1,
    ...pcs.map((pc) => pc.round),
    ...expected.map((foe) => foe.round),
    ...possible.map((foe) => foe.round),
  ]);
  return [...rounds]
    .sort((a, b) => a - b)
    .map((round) => {
      const present = pcs.filter((pc) => pc.round <= round);
      const profile = partyProfile(present.map((pc) => pc.level));
      const level = autoLevel && present.length ? profile.level : partyLevel;
      const extra = level === profile.level ? profile.extra : 0;
      const available = (foe: BudgetFoe) => foe.round <= round;
      return {
        round,
        level,
        pcs: present.length,
        extra,
        limits: budget(present.length + extra),
        expected: overlap(level, expected.filter(available), pwl),
        worst: overlap(level, possible.filter(available), pwl),
      };
    });
}

type Composition = { name: string; levels: number[]; xp: number };

// GM Core, Encounter Design, Quick Adventure Groups. A group is made of individual
// creatures. Exclude impossible lineups instead of clamping their levels.
const groups = {
  "Boss with four lackeys": [2, -4, -4, -4, -4],
  "Boss and lieutenant": [2, 0],
  "Three equals": [0, 0, 0],
  "Lieutenant with four lackeys": [0, -4, -4, -4, -4],
  "Matched pair": [0, 0],
  "Leader and two followers": [0, -2, -2],
  "Six lackeys": [-4, -4, -4, -4, -4, -4],
};
export function quickGroups(level: number, pwl = false) {
  return Object.entries(groups).flatMap(([name, deltas]) => {
    const levels = deltas.map((d) => level + d);
    if (levels.some((l) => !Number.isInteger(l) || l < -1 || l > 24)) return [];
    return [
      {
        name,
        levels,
        xp: levels.reduce(
          (sum, l) => sum + cost(l, level, "creature", pwl)!,
          0,
        ),
      },
    ];
  });
}

// Enumerate groups of one or two creature levels. For a fixed front line,
// fill the rest with as many of the cheaper creatures as fit.
export function compositions(
  partyLevel: number,
  remaining: number,
  pwl = false,
) {
  const best = new Map<string, Composition>();
  const prices = [];
  for (let level = 24; level >= -1; --level) {
    const xp = cost(level, partyLevel, "creature", pwl);
    if (xp && xp <= remaining) prices.push({ level, xp });
  }
  function consider(
    name: string,
    xp: number,
    count: number,
    level: number,
    others = 0,
    lower = level,
  ) {
    const current = best.get(name);
    if (
      current &&
      (current.xp > xp ||
        (current.xp === xp &&
          Math.abs(current.levels.length - 4) <= Math.abs(count + others - 4)))
    )
      return;
    const levels = [...Array(count).fill(level), ...Array(others).fill(lower)];
    best.set(name, { name, xp, levels });
  }
  for (const { level, xp } of prices) {
    const max = Math.min(24, Math.floor(remaining / xp));
    consider("Single", xp, 1, level);
    if (max >= 2) consider("Pair", xp * 2, 2, level);
    if (max >= 3) consider("Patrol", xp * max, max, level);
    for (const lower of prices) {
      if (lower.level >= level) continue;
      for (let count = 1; count <= max; count++) {
        const others = Math.min(
          24 - count,
          Math.floor((remaining - count * xp) / lower.xp),
        );
        if (!others || count + others < 3) break;
        consider(
          count === 1 ? "Boss with escorts" : "Mixed force",
          count * xp + others * lower.xp,
          count,
          level,
          others,
          lower.level,
        );
      }
    }
  }
  return [...best.values()];
}
