import { spellGuide } from "../content/spell-guides.ts";
import type { State, Op } from "./model.ts";
import { counteractResult } from "./counteract.ts";
import { degree } from "./dice.ts";
import type { Diff } from "./market.ts";
import type { Drink } from "./drinks.ts";

type Target = {
  key: string;
  label: string;
  dc?: number;
  rank?: number;
  affliction?: boolean;
  effects: State["effects"];
};
export function remedyTargets(s: State, name: string) {
  const targets = new Map<string, Target>();
  const panacea = name === "Panacea";
  if (panacea)
    for (const a of s.afflictions ?? []) {
      if (a.type === "Poison") continue;
      const key = "a" + targets.size;
      targets.set(key, {
        key,
        label: a.label,
        dc: a.dc ?? undefined,
        affliction: true,
        effects: [],
      });
    }
  const catharsis = name.startsWith("Bottled Catharsis");
  for (const [i, e] of s.effects.entries()) {
    if (
      e.stageBound ||
      e.ritualLock ||
      s.afflictions?.some((a) => a.label === e.origin)
    )
      continue;
    const spell = e.origin
      ? spellGuide(e.origin, e.sourceRank ?? 1)
      : undefined;
    const eligible = panacea
      ? spell &&
        (["Blinded", "Deafened"].includes(e.label) ||
          /\bcurse\b/i.test(spell.traits))
      : catharsis
        ? e.label === "Stupefied" || /\bemotion\b/i.test(spell?.traits ?? "")
        : ["Clumsy", "Enfeebled"].includes(e.label);
    if (!eligible) continue;
    const key = e.origin
      ? "o" + s.effects.findIndex((x) => x.origin === e.origin)
      : "e" + i;
    if (!targets.has(key))
      targets.set(key, {
        key,
        label: e.origin ?? e.label,
        dc: e.sourceDC,
        rank: e.sourceRank,
        effects: e.origin
          ? s.effects.filter(
              (x) => x.origin === e.origin && !x.stageBound && !x.ritualLock,
            )
          : [e],
      });
  }
  return [...targets.values()];
}
type Roll = NonNullable<
  NonNullable<Extract<Op, { kind: "use" }>["drink"]>["results"]
>[number];
export function remedyOutcome(d: Drink, roll: Roll) {
  return counteractResult(
    d.counter!.rank,
    degree(roll.face, d.counter!.mod, roll.dc),
    roll.rank,
  );
}
export function resolveRemedy(
  s: State,
  d: Drink,
  rolls: Roll[],
  diff: Diff,
  endAffliction: (label: string) => void,
) {
  const targets = remedyTargets(s, d.label);
  if (rolls.length !== targets.length)
    throw Error("Roll once for each affected source.");
  for (const target of targets) {
    const row = rolls.find((x) => x.key === target.key);
    if (
      !row ||
      (target.dc !== undefined && row.dc !== target.dc) ||
      (target.rank !== undefined && row.rank !== target.rank)
    )
      throw Error("Use the saved DC and rank for each source.");
    const result = remedyOutcome(d, row);
    diff(
      "Counteract " + target.label,
      "d20 " + row.face + " + " + d.counter!.mod + " vs DC " + row.dc,
      result,
    );
    if (!result.startsWith("Counteracted")) continue;
    if (target.affliction) {
      endAffliction(target.label);
      continue;
    }
    s.effects = s.effects.filter((e) => !target.effects.includes(e));
    if (target.effects[0].origin) {
      s.persistent = s.persistent?.filter(
        (p) => p.origin !== target.effects[0].origin,
      );
      if (!s.persistent?.length) delete s.persistent;
    }
  }
}
