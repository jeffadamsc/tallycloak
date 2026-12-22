import { curseValue } from "./oracle.ts";
import { suppressRegeneration } from "./turn-healing.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { mitigation } from "./damage.ts";
import { rollRange, rollDice, scaleRoll } from "./dice.ts";
import { hasFeat } from "./feat-rules.ts";
import { spend } from "./turn.ts";

export type Tick = Extract<Op, { kind: "persistentTick" }>["rolls"][number];
type Change = Extract<
  Op,
  { kind: "persistent" | "endPersistent" | "assistPersistent" }
>;
type Source = { formula: string; multiplier?: 2 | 0.5 };
export const persistentText = (x: Source) =>
  x.formula + (x.multiplier === 0.5 ? " × ½" : x.multiplier ? " × 2" : "");
export function persistentRange(x: Source) {
  const { min, max } = rollRange(x.formula);
  return {
    min: scaleRoll(min, x.multiplier ?? 1),
    max: scaleRoll(max, x.multiplier ?? 1),
  };
}
export function persistentChoice(
  current: string,
  proposed: string,
  existing?: 2 | 0.5,
  replacement?: 2 | 0.5,
) {
  const a = persistentRange({ formula: current, multiplier: existing }),
    b = persistentRange({ formula: proposed, multiplier: replacement });
  if (
    b.max <= a.min ||
    (existing === replacement &&
      current.toLowerCase().replace(/\s/g, "") ===
        proposed.toLowerCase().replace(/\s/g, ""))
  )
    return "lower";
  return b.min >= a.max ? "higher" : "choose";
}
export function persistentRecoveryDC(
  s: State,
  type: string,
  effective = false,
) {
  return (
    15 -
    (type.toLowerCase().trim() === "bleed" && hasFeat(s, "Scar-Thick Skin")
      ? 5
      : 0) -
    (effective ? 5 : 0)
  );
}
export function lastingEffect(
  x: NonNullable<State["persistent"]>[number],
  time: number,
) {
  if (x.origin === "Acid Grip" && x.label === "acid")
    return "Acid Grip · −10 feet to Speed until recovery";
  if (x.origin === "Phantom Pain" && x.until)
    return "Phantom Pain · ends with Sickened or in " + (x.until - time) + "s";
  return x.origin;
}
export function changePersistent(s: State, o: Change, diff: Diff) {
  const old = s.persistent?.find((x) => x.label === o.label);
  const name = "Persistent " + o.label;
  if (o.kind === "persistent") {
    if (old) {
      const choice = persistentChoice(
        old.formula,
        o.formula,
        old.multiplier,
        o.multiplier,
      );
      if (choice === "lower")
        throw Error("Keep the higher " + o.label + " damage.");
      if (choice === "choose" && !o.replace)
        throw Error("Ask the GM which damage to keep.");
    }
    diff(name, old && persistentText(old), persistentText(o));
    const next = {
      label: o.label,
      formula: o.formula,
      multiplier: o.multiplier,
      origin: o.origin,
      until:
        o.origin === "Phantom Pain" || o.origin === "Personal Blizzard"
          ? s.time + 60
          : undefined,
    };
    if (old) Object.assign(old, next);
    else (s.persistent ??= []).push(next);
    return name + " · " + persistentText(o);
  }
  if (!old) throw Error("This damage is no longer active.");
  if (o.kind === "assistPersistent") {
    if (old.assisted) throw Error("Try assisted recovery only once per round.");
    if (o.self)
      spend(s, { kind: "activity", label: "Assisted recovery", cost: 2 }, diff);
    diff(name + " recovery", "DC " + o.dc, "Flat check " + o.face);
    if (o.face < o.dc) {
      old.assisted = true;
      return name + " continues";
    }
  }
  s.persistent!.splice(s.persistent!.indexOf(old), 1);
  if (!s.persistent!.length) delete s.persistent;
  diff(name, persistentText(old), "Ended");
  return name + " ended";
}
export function resolveTick(s: State, rolls: Tick[]) {
  if (!s.persistent || rolls.length !== s.persistent.length)
    throw Error("Resolve each persistent damage type once.");
  const rows = s.persistent.map((x) => {
    const roll = rolls.find((r) => r.label === x.label);
    if (!roll || (roll.amount === undefined) === (roll.faces === undefined))
      throw Error(
        "Enter a total or roll the listed dice once for " + x.label + ".",
      );
    const raw =
      roll.amount ??
      scaleRoll(rollDice(x.formula, roll.faces).total, x.multiplier ?? 1);
    const { min, max } = persistentRange(x);
    if (raw < min || raw > max || raw % (x.multiplier ?? 1))
      throw Error(
        "Use a result between " + min + " and " + max + " for " + x.label + ".",
      );
    const m = mitigation(s, x.label, "persistent");
    const effective =
      x.label.toLowerCase() === "fire"
        ? Math.max(raw, curseValue(s, "Flames"))
        : raw;
    const damage = m.immune
      ? 0
      : Math.max(0, effective + m.weakness - m.resistance);
    return {
      ...roll,
      ...m,
      origin: x.origin,
      until: x.until,
      raw,
      damage,
      multiplier: x.multiplier,
      formula: x.formula,
      ends: roll.face >= roll.dc,
    };
  });
  return { rows, amount: rows.reduce((sum, row) => sum + row.damage, 0) };
}
export function takePersistent(s: State, rolls: Tick[], diff: Diff) {
  const { amount, rows } = resolveTick(s, rolls);
  suppressRegeneration(
    s,
    rows.filter((x) => x.damage > 0).map((x) => x.label),
    diff,
  );
  for (const x of rows) {
    const description =
      persistentText(x) +
      (x.faces?.length ? " [" + x.faces.join(", ") + "]" : "") +
      " → " +
      x.raw +
      (x.immune ? " immune" : " + " + x.weakness + " − " + x.resistance);
    diff(
      "Persistent " + x.label,
      description,
      x.damage +
        " damage · " +
        x.face +
        " vs DC " +
        x.dc +
        (x.ends ? " · Ended" : " · Continues"),
    );
  }
  s.persistent = rows
    .filter((r) => !r.ends)
    .map(({ label, formula, multiplier, origin, until }) => ({
      label,
      formula,
      multiplier,
      origin,
      until,
    }));
  if (!s.persistent.length) delete s.persistent;
  return amount;
}
