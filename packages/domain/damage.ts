import type { State } from "./model.ts";
import { damageProfile } from "./spell-defense.ts";
import { scaleRoll } from "./dice.ts";

export type Part = {
  type: string;
  amount: number;
  kind?: "normal" | "precision" | "critical" | "splash";
};
const key = (s: string) => s.trim().toLowerCase();
export const physical = (type: string) =>
  ["bleed", "bludgeoning", "piercing", "slashing", "physical"].includes(
    key(type),
  );
const entries = (s = "") =>
  s
    .split(/[,;\n]/)
    .map(key)
    .filter(Boolean);
export function splitFormula(type?: string, formula?: string) {
  const types = type?.split("+").map(key),
    formulas = formula?.split("+").map(key);
  if (types?.length !== 2 || formulas?.length !== 2) return;
  return types.map((type, i) => ({ type, formula: formulas[i] }));
}
export function effectTraits(traits: string, parts: { type: string }[]) {
  // A listed damage type has its own line. Don't apply its defenses to other lines.
  return entries(traits)
    .filter((t) => !parts.some((p) => key(p.type) === t))
    .join(", ");
}
function applies(word: string, type: string, tags: string[]) {
  return (
    word === type ||
    word === "all" ||
    (word === "physical" && physical(type)) ||
    tags.includes(word)
  );
}
function defenses(value: string | undefined, tags: string[], type?: string) {
  const found = new Map<string, number>();
  for (const entry of entries(value)) {
    const m = entry.match(
      /^([a-z -]+?)\s+(\d{1,5})(?:\s+\(except ([a-z -]+)\))?$/,
    );
    if (!m || tags.includes(m[3]) || (type && m[3] === type)) continue;
    const name = m[1].replace(/ damage$/, "");
    found.set(name, Math.max(found.get(name) ?? 0, +m[2]));
  }
  return [...found].sort((a, b) => b[1] - a[1]);
}
function immunities(s: State) {
  return entries(damageProfile(s).immunities).map((x) =>
    x.replace(/ damage$/, ""),
  );
}
export function mitigation(s: State, type: string, traits: string) {
  const p = damageProfile(s),
    tags = entries(traits);
  const match = (word: string) => applies(word, key(type), tags);
  return {
    resistance: Math.max(
      0,
      ...defenses(p.resistances, tags, key(type))
        .filter(([w]) => match(w))
        .map(([, n]) => n),
    ),
    weakness: defenses(p.weaknesses, tags).reduce(
      (sum, [w, n]) => sum + (match(w) ? n : 0),
      0,
    ),
    immune: immunities(s).find((word) =>
      word.endsWith(" effects")
        ? tags.includes(word.slice(0, -8))
        : match(word),
    ),
  };
}
export function criticalHitImmune(s: State) {
  return immunities(s).includes("critical hits");
}
type DamageOverrides = {
  immune?: boolean;
  resistance?: number;
  weakness?: number;
  attack?: boolean;
  resolved?: boolean;
  resistanceReduction?: number;
  cringe?: boolean;
};

export function damageParts(
  s: State,
  parts: Part[],
  factor: number,
  traits = "",
  assign: Record<string, string> = {},
  block = 0,
  override: DamageOverrides = {},
) {
  const cringe =
    override.cringe && s.progress?.feats.some((f) => f.label === "Cringe")
      ? s.build.level + 2
      : 0;
  return resolveDamage(
    damageProfile(s),
    parts,
    factor,
    traits,
    assign,
    block,
    override,
    cringe,
  );
}

export function resolveDamage(
  profile: { immunities?: string; resistances?: string; weaknesses?: string },
  parts: Part[],
  factor: number,
  traits = "",
  assign: Record<string, string> = {},
  block = 0,
  override: DamageOverrides = {},
  cringe = 0,
) {
  const tags = entries(effectTraits(traits, parts)),
    immunity = entries(profile.immunities).map((x) =>
      x.replace(/ damage$/, ""),
    );
  const critical = factor === 2 && override.attack !== false;
  const multiplier =
    override.resolved || (critical && immunity.includes("critical hits"))
      ? 1
      : factor;
  const groups = new Map<
    string,
    { base: number; extra: number; precision: number }
  >();
  for (const row of parts) {
    const type = key(row.type),
      group = groups.get(type) ?? { base: 0, extra: 0, precision: 0 };
    groups.set(type, group);
    if (row.kind === "precision" && immunity.includes("precision")) continue;
    if (row.kind === "precision") group.precision += row.amount;
    if (row.kind === "critical") {
      if (critical) group.extra += row.amount;
    } else if (row.kind === "splash") group.extra += row.amount;
    else group.base += row.amount;
  }
  const reduction = override.resistanceReduction ?? 0;
  const precisionLimit = Math.max(
    0,
    (defenses(profile.resistances, tags).find(
      ([name]) => name === "precision",
    )?.[1] ?? 0) - reduction,
  );
  const lines = [...groups].map(([type, group], i) => {
    const immune =
      (i === 0 ? override.immune : undefined) ??
      immunity.some((w) =>
        w.endsWith(" effects")
          ? entries(traits).includes(w.slice(0, -8))
          : applies(w, type, tags),
      );
    const penalty = i === 0 && critical ? cringe : 0;
    const scaled = Math.max(
      0,
      scaleRoll(group.base, multiplier) + group.extra - penalty,
    );
    return {
      type,
      scaled,
      immune,
      resistance: Math.min(
        scaleRoll(group.precision, multiplier),
        precisionLimit,
      ),
      weakness: 0,
      amount: immune ? 0 : scaled,
    };
  });
  const targets = (word: string) =>
    lines.filter((l) => l.amount > 0 && applies(word, l.type, tags));
  for (const [w, n] of defenses(profile.weaknesses, tags)) {
    const line = targets(w)[0];
    if (line) line.weakness += n;
  }
  const choices: {
    name: string;
    value: number;
    types: string[];
    assigned: string;
  }[] = [];
  const rules = entries(profile.resistances)
    .flatMap((entry) =>
      defenses(entry, tags).map(([name, value]) => ({
        name,
        value: Math.max(0, value - reduction),
        eligible: targets(name).filter(
          (line) => !entry.endsWith("(except " + line.type + ")"),
        ),
      })),
    )
    .filter((rule) => rule.value > 0)
    .sort((a, b) => b.value - a.value)
    .filter(
      (rule, index, all) =>
        all.findIndex(
          (x) =>
            x.name === rule.name &&
            x.eligible.length === rule.eligible.length &&
            x.eligible.every((line, i) => line === rule.eligible[i]),
        ) === index,
    );
  // Assign single-type entries first. For a shared resistance suggest the largest additional reduction.
  for (const { name, value, eligible } of rules.sort(
    (a, b) => a.eligible.length - b.eligible.length,
  )) {
    if (!eligible.length) continue;
    const gain = (l: (typeof lines)[number]) =>
      Math.max(0, Math.min(l.amount + l.weakness, value) - l.resistance);
    const line =
      eligible.find((l) => l.type === assign[name]) ??
      eligible.reduce((best, l) => (gain(l) > gain(best) ? l : best));
    line.resistance = Math.max(line.resistance, value);
    if (eligible.length > 1)
      choices.push({
        name,
        value,
        types: eligible.map((l) => l.type),
        assigned: line.type,
      });
  }
  for (const [i, l] of lines.entries()) {
    if (!i) {
      l.resistance = override.resistance ?? l.resistance;
      l.weakness = override.weakness ?? l.weakness;
    }
    if (l.amount) l.amount = Math.max(0, l.amount + l.weakness - l.resistance);
  }
  const mitigated = lines.reduce((n, l) => n + l.amount, 0);
  return {
    lines,
    choices,
    scaled: lines[0]?.scaled ?? 0,
    mitigated,
    final: Math.max(0, mitigated - block),
  };
}
