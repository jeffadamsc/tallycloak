import { record, moveBefore, type Battle, type Combatant } from "./battle.ts";
import { resolveDamage, type Part } from "./damage.ts";
import {
  checkHealing,
  defenses,
  hasTrait,
  immuneTo,
  keywords,
  type Energy,
} from "./creature-rules.ts";
import { degree, degrees, die } from "./dice.ts";

export type Impact = {
  traits?: string;
  factor?: number;
  attack?: boolean;
  critical?: boolean;
  nonlethal?: boolean;
  block?: number;
  shieldBlock?: boolean;
  exact?: boolean;
};
export const hazard = (f: Combatant) =>
  f.kind === "simple" || f.kind === "complex";
export function checkHazardStat(
  f: Combatant,
  stat: "AC" | "HP" | "Fortitude" | "Reflex" | "Will",
) {
  if (
    hazard(f) &&
    f.hazardStats &&
    !f.hazardStats.some((s) => s === stat.toLowerCase())
  )
    throw Error(f.name + " has no listed " + stat + ".");
}
const matches = (name: string, label: string) =>
  name.trim().toLowerCase() === label.toLowerCase();
const value = (f: Combatant, label: string) =>
  Math.max(
    0,
    ...f.effects.filter((e) => matches(e.label, label)).map((e) => e.value),
  );
function set(f: Combatant, label: string, n: number) {
  f.effects = f.effects.filter((e) => !matches(e.label, label));
  if (n > 0 && !immuneTo(f, label))
    f.effects.push({ label, value: n, timing: "manual", public: false });
}
export function defeat(f: Combatant) {
  f.actions = 0;
  f.reaction = false;
  delete f.ready;
  f.out = true;
  if (!hazard(f)) {
    f.hp = 0;
    set(f, "Doomed", 0);
    if (f.bond !== "Summon") set(f, "Dead", 1);
  }
}
export function deathThreshold(f: Combatant) {
  return Math.max(0, (f.diehard ? 5 : 4) - value(f, "Doomed"));
}
export function checkDeath(f: Combatant) {
  if (!hazard(f) && value(f, "Dying") >= deathThreshold(f)) defeat(f);
}

// A PC may spend their own points for an animal companion or familiar.
// This pool belongs only to the encounter card, even for a shared character.
export function heroPointOwner(b: Battle, f: Combatant) {
  if (f.bond === "Summon") return;
  const owner = f.controller ? participant(b, f.controller) : f;
  if (owner.kind === "pc" && owner.heroPoints) return owner;
}

function dying(b: Battle, f: Combatant, n: number, confirmed = false) {
  const previous = value(f, "Dying");
  const threshold = deathThreshold(f);
  if (!threshold) return defeat(f);
  if (f.regeneration && !f.regenerationSuppressed && n > 0)
    n = Math.min(n, threshold - 1);
  // Save the proposed increase before applying it, including a lethal one.
  // Damage, action cost and the original roll persist alongside this decision.
  if (!confirmed && n > previous && !f.hp && !f.out && heroPointOwner(b, f)) {
    f.heroicRecovery = n;
    return;
  }
  set(f, "Dying", n);
  if (n <= 0 && previous) {
    set(f, "Wounded", 1 + value(f, "Wounded"));
    if (!f.hp && !value(f, "Unconscious")) set(f, "Unconscious", 1);
  }
  checkDeath(f);
}
function participant(b: Battle, id: string) {
  const f = b.fighters.find((f) => f.id === id);
  if (!f) throw Error("Unknown combatant.");
  return f;
}
export function previewDamageParts(
  f: Combatant,
  parts: Part[],
  options: Impact,
) {
  if (options.exact) return resolveDamage({}, parts, 1);
  return resolveDamage(
    defenses(f),
    parts,
    options.factor ?? 1,
    [options.traits, options.nonlethal && "nonlethal"]
      .filter(Boolean)
      .join(", "),
    {},
    hazard(f) ? (f.hazardHardness ?? 0) : (options.block ?? 0),
    { attack: options.attack },
  );
}
// The amount already includes degree-of-success adjustments. Critical is
// retained separately because dropping to 0 HP changes the dying value.
export function previewDamage(
  f: Combatant,
  amount: number,
  type: string,
  options: Impact = {},
) {
  return previewDamageParts(f, [{ amount, type }], options);
}
export function applyDamage(
  battle: Battle,
  target: string,
  amount: number,
  type: string,
  options: Impact = {},
): Battle {
  return applyDamageParts(battle, target, [{ amount, type }], options);
}
export function applyDamageParts(
  battle: Battle,
  target: string,
  parts: Part[],
  options: Impact = {},
): Battle {
  const next = structuredClone(battle),
    f = participant(next, target);
  if (f.heroicRecovery) throw Error("Resolve Heroic Recovery first.");
  checkHazardStat(f, "HP");
  const { final, lines } = previewDamageParts(f, parts, options);
  const type = lines
    .filter((line) => line.scaled)
    .map((line) => line.type)
    .join(" + ");
  if (!hazard(f) && (options.block || options.shieldBlock))
    f.shield = Math.max(0, f.shield - final);
  record(next, f.name + " · " + final + " " + type + " damage");
  if (!final) return next;
  const suppress = keywords(f.deactivatedBy);
  if (
    f.regeneration &&
    lines.some((l) => l.amount > 0 && suppress.includes(l.type))
  ) {
    f.regenerationSuppressed = "untilStart";
    record(
      next,
      f.name + " · regeneration suppressed until the end of its next turn",
    );
  }
  const rest = Math.max(0, final - f.tempHp);
  f.tempHp = Math.max(0, f.tempHp - final);
  const standing = f.hp > 0;
  f.hp = Math.max(0, f.hp - rest);
  if (hazard(f)) {
    if (f.hp <= (f.breakThreshold ?? 0)) {
      defeat(f);
      f.acted = next.round;
      f.hazardResult = f.hp ? "Broken" : "Destroyed";
      record(next, f.name + (f.hp ? " · broken" : " · destroyed"));
    }
    return next;
  }
  if (f.troop) {
    const troop = f.troop;
    if (!f.hp) {
      troop.segments = 0;
      f.out = true;
      f.actions = 0;
      f.reaction = false;
      delete f.ready;
      record(next, f.name + " · troop dispersed");
      return next;
    }
    while (troop.segments > 2) {
      const threshold = Math.floor((troop.full * (troop.segments - 2)) / 3);
      if (f.hp >= threshold) break;
      troop.segments--;
      f.maxHp = threshold;
      record(next, f.name + " · " + troop.segments + " troop segments remain");
    }
  }
  if (f.bond === "Summon" && !f.hp) {
    defeat(f);
    record(next, f.name + " · banished");
    return next;
  }
  if (!f.hp && (hasTrait(f, "undead") || hasTrait(f, "construct"))) {
    defeat(f);
    record(next, f.name + " · destroyed");
    return next;
  }
  // Massive damage depends on the blow after defenses. Regeneration only
  // caps the dying value and never prevents an instant death.
  if (final >= f.maxHp * 2 && !(options.exact && f.hp > 0)) {
    defeat(f);
    record(next, f.name + " · massive damage");
    return next;
  }
  if (f.hp) {
    if (f.air?.rounds !== 0) set(f, "Unconscious", 0);
    return next;
  }
  const deathEffect = options.traits
    ?.split(/[,;\n]/)
    .some((t) => matches(t, "death"));
  if (
    deathEffect ||
    (!f.significant &&
      !options.nonlethal &&
      (!f.regeneration || f.regenerationSuppressed))
  ) {
    defeat(f);
    return next;
  }
  f.actions = 0;
  f.reaction = false;
  delete f.ready;
  if (standing) {
    set(f, "Unconscious", 1);
    set(f, "Prone", 1);
    if (next.current && next.current !== f.id)
      moveBefore(next, f.id, next.current);
  }
  if (!options.nonlethal || value(f, "Dying")) {
    dying(
      next,
      f,
      (value(f, "Dying") || value(f, "Wounded")) + (options.critical ? 2 : 1),
    );
  }
  return next;
}
export function healBattle(
  battle: Battle,
  target: string,
  amount: number,
  energy?: Energy,
  exact = false,
) {
  const next = structuredClone(battle),
    f = participant(next, target);
  if (f.heroicRecovery) throw Error("Resolve Heroic Recovery first.");
  if (!exact) checkHealing(f, energy);
  if (!Number.isInteger(amount) || amount <= 0 || hazard(f) || value(f, "Dead"))
    throw Error("Choose a living target and positive healing.");
  const hp = f.hp;
  f.hp = Math.min(f.maxHp, f.hp + amount);
  if (value(f, "Dying")) dying(next, f, 0);
  if (f.air?.rounds !== 0) set(f, "Unconscious", 0);
  record(next, f.name + " · restored " + (f.hp - hp) + " HP");
  return next;
}
export function dyingAtTurnStart(b: Battle, f: Combatant) {
  if (
    !b.current ||
    (f.controller ?? f.id) !== b.current ||
    b.phase !== "start" ||
    b.paused ||
    b.pending ||
    hazard(f) ||
    f.bond === "Summon" ||
    f.out ||
    f.reserve ||
    f.arrival > b.round ||
    value(f, "Dead") ||
    b.fighters.some((other) => other.heroicRecovery)
  )
    return 0;
  return value(f, "Dying");
}
export function recoveryDue(b: Battle, id = b.current) {
  if (!id) return 0;
  const f = participant(b, id);
  if (f.controller ? f.recovered : b.recovered) return 0;
  return dyingAtTurnStart(b, f);
}
export function recoveryDC(f: Combatant) {
  return 10 + value(f, "Dying") - Number(!!f.toughness);
}
function markRecovered(b: Battle, f: Combatant) {
  if (f.controller) f.recovered = true;
  else b.recovered = true;
}
export function recoverBattle(
  battle: Battle,
  face = die(20),
  dc?: number,
  id = battle.current,
) {
  if (
    !id ||
    (dc !== undefined && (!Number.isInteger(dc) || dc < 1 || dc > 200)) ||
    !Number.isInteger(face) ||
    face < 1 ||
    face > 20
  )
    throw Error("Roll once at the start of a dying creature’s turn.");
  const n = recoveryDue(battle, id);
  if (!n) throw Error("No recovery check is due.");
  const next = structuredClone(battle);
  const f = participant(next, id);
  const target = dc ?? recoveryDC(f);
  const result = degree(face, 0, target);
  markRecovered(next, f);
  dying(next, f, n + [2, 1, -1, -2][degrees.indexOf(result)]);
  record(
    next,
    f.name + " · recovery " + face + " vs DC " + target + " · " + result,
  );
  return next;
}

export function resolveHeroicRecovery(b: Battle, id: string, spend: boolean) {
  const next = structuredClone(b);
  const f = participant(next, id);
  const proposed = f.heroicRecovery;
  const owner = heroPointOwner(next, f);
  if (
    next.paused ||
    (!proposed && (!spend || !dyingAtTurnStart(next, f))) ||
    (spend && (!owner || f.hp || f.out || value(f, "Dead")))
  )
    throw Error("Heroic Recovery is unavailable.");
  delete f.heroicRecovery;
  if (spend && owner) {
    record(
      next,
      owner.name +
        " spent all " +
        owner.heroPoints +
        " Hero Points · Heroic Recovery for " +
        f.name,
    );
    owner.heroPoints = 0;
    set(f, "Dying", 0);
    if (!value(f, "Unconscious")) set(f, "Unconscious", 1);
    if (!proposed) markRecovered(next, f);
    // A single area effect may drop a PC and several of their companions.
    // Once the shared pool is spent, the other increases are unavoidable.
    for (const other of next.fighters)
      if (other.heroicRecovery && (other.controller ?? other.id) === owner.id) {
        const n = other.heroicRecovery;
        delete other.heroicRecovery;
        dying(next, other, n);
        record(next, other.name + " · Dying " + n);
      }
  } else if (proposed) {
    dying(next, f, proposed, true);
    record(
      next,
      f.name + " · Dying " + proposed + " · declined Heroic Recovery",
    );
  }
  return next;
}
