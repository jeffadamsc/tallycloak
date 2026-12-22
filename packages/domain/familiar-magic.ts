import { classes } from "../content/creation.ts";
import { abilitiesOf, familiarLoad } from "./companions.ts";
import { otherState } from "./dual.ts";
import type { Diff } from "./market.ts";
import type { State } from "./model.ts";
import { spellChoices } from "./spells.ts";

type Familiar = NonNullable<State["familiar"]>;
const ability = (f: Familiar, name: string) =>
  abilitiesOf(f.abilities).includes(name);

export function familiarMagicOptions(s: State) {
  const sources = [s.build.role, s.progress?.origin?.dual?.role].filter(
    (role): role is string =>
      !!role && Object.hasOwn(classes, role) && !!classes[role].slots,
  );
  const slots = s.pools.flatMap((p) => {
    const match = /^(.+) · Rank (\d+)$/.exec(p.label);
    return match && p.recovery === "Daily" && sources.includes(match[1])
      ? [{ label: p.label, rank: Number(match[2]) }]
      : [];
  });
  const highest = Math.max(0, ...slots.map((x) => x.rank));
  const batteries = slots
    .filter((x) => x.rank <= highest - 3)
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.label);
  return { sources, batteries };
}

// Excess daily preparations are removed from the sheet only. Known spells in
// a wizard's book or a witch's familiar survive changes to daily abilities.
export function reconcileFamiliar(s: State, f: Familiar, diff: Diff) {
  const old = s.familiar;
  const { sources, batteries } = familiarMagicOptions(s);
  if (ability(f, "Cantrip Connection")) {
    f.cantripSource ??= sources[0];
    if (!sources.includes(f.cantripSource))
      throw Error(
        "Cantrip Connection requires a class that prepares cantrips or has a repertoire.",
      );
  } else delete f.cantripSource;
  if (ability(f, "Spell Battery")) {
    f.batterySlot ??= batteries[0];
    if (!batteries.includes(f.batterySlot))
      throw Error(
        "Spell Battery requires a spell slot at least 3 ranks below your highest slot (rank 4 or higher).",
      );
  } else delete f.batterySlot;
  if (
    ability(f, "Familiar Focus") &&
    !s.pools.some((p) => p.recovery === "Refocus")
  )
    throw Error("Familiar Focus requires a focus pool.");
  const rate = (pet: Familiar) =>
    familiarLoad(s, pet).names.includes("Tough") ? 7 : 5;
  if (
    old &&
    f.max === old.max &&
    old.max === rate(old) * s.build.level &&
    rate(f) !== rate(old)
  ) {
    f.max = rate(f) * s.build.level;
    if (f.hp) f.hp = Math.max(1, f.hp + f.max - old.max);
  }
  function release(spell: State["spells"][number]) {
    diff(spell.label, spell.source, "Removed from daily choices");
    s.spells.splice(s.spells.indexOf(spell), 1);
  }
  const before = old?.cantripSource;
  if (before !== f.cantripSource) {
    diff("Cantrip Connection", before, f.cantripSource);
    if (
      before &&
      (before === s.build.role || before === s.progress?.origin?.dual?.role)
    ) {
      const owner = before === s.build.role ? s : otherState(s);
      const { assigned, capacity } = spellChoices({ ...owner, familiar: f }, 0);
      if (assigned.length > capacity) {
        const last = assigned.findLast((x) => !x.grant);
        if (last) release(last);
      }
    }
  }
  if (old?.batterySlot !== f.batterySlot) {
    const tag = "Used · Spell Battery";
    const previous = s.pools.find((p) => p.label === old?.batterySlot);
    if (previous) {
      if (previous.max <= 1 || previous.recovery !== "Daily")
        throw Error("Check the previous Spell Battery pool.");
      diff(previous.label + " capacity", previous.max, previous.max - 1);
      previous.max--;
      if (previous.current) previous.current--;
      else if (!s.effects.some((e) => e.label === tag))
        s.effects.push({ label: tag, value: 1, until: null });
      const copies = s.spells.filter(
        (x) => x.cost === previous.label && x.prepared,
      );
      if (copies.length > previous.max)
        release(copies.findLast((x) => !x.spent) ?? copies.at(-1)!);
    }
    const next = s.pools.find((p) => p.label === f.batterySlot);
    if (next) {
      diff(next.label + " capacity", next.max, next.max + 1);
      next.max++;
      // While the benefit is absent remember any use beyond ordinary slots.
      const spent = s.effects.findIndex((e) => e.label === tag);
      if (spent < 0) next.current++;
      else s.effects.splice(spent, 1);
    }
  }
}
