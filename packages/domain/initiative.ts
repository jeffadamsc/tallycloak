import { skillKey } from "../content/creation.ts";
import {
  adjustCombatant,
  battleSlots,
  setBattleSlots,
  record,
  type Battle,
  type Combatant,
  type BattleEffect,
} from "./battle.ts";
import { die } from "./dice.ts";
import {
  applyDamageParts,
  checkDeath,
  hazard,
  healBattle,
  recoveryDC,
  recoveryDue,
} from "./battle-damage.ts";
import { immuneTo } from "./creature-rules.ts";
import { breathSaves, spendTurnAir } from "./battle-environment.ts";
import { refreshedActions } from "./turn.ts";
export { moveBefore } from "./battle.ts";
export { recoveryDue } from "./battle-damage.ts";

function check(b: Battle, phase?: Battle["phase"]) {
  if (b.paused) throw Error("Resume the encounter first.");
  if (b.fighters.some((f) => f.heroicRecovery))
    throw Error("Resolve Heroic Recovery first.");
  if (b.pending) throw Error("Resolve the interrupt first.");
  if (phase && b.phase !== phase) throw Error("The turn has changed.");
}
function fighter(b: Battle, id: string | null) {
  const found = b.fighters.find((f) => f.id === id);
  if (!found) throw Error("Unknown participant.");
  return found;
}

export function initiativeBonus(f: Combatant, skill = f.skill) {
  if (skill === f.skill && f.initiativeBonus !== undefined)
    return f.initiativeBonus;
  if (skill.toLowerCase() === "perception") return f.perception;
  return f.skills.find((s) => s.name.toLowerCase() === skill.toLowerCase())
    ?.modifier;
}

// Include only penalties the encounter card can establish. The GM supplies
// situational modifiers and enters physical totals after all adjustments.
export function initiativePenalty(
  f: Combatant,
  skill = f.skill,
  initiative = true,
) {
  const name = skill.trim().toLowerCase();
  const perception = name === "perception";
  const attribute = Object.entries(skillKey).find(
    ([key]) => key.toLowerCase() === name,
  )?.[1];
  const labels = ["frightened", "sickened"];
  if (attribute === "Str") labels.push("enfeebled");
  else if (attribute === "Dex") labels.push("clumsy");
  else if (attribute || perception || /\blore$/.test(name))
    labels.push("stupefied");
  return Math.max(
    ...labels.map((label) => condition(f, label)?.value ?? 0),
    condition(f, "fascinated") ? 2 : 0,
    perception && initiative && condition(f, "deafened") ? 2 : 0,
    perception && condition(f, "unconscious") ? 4 : 0,
  );
}

export function openingActor(b: Battle, f: Combatant) {
  return (
    !f.controller &&
    !f.out &&
    f.kind !== "simple" &&
    !f.reserve &&
    f.arrival <= b.round
  );
}
function rank(a: Combatant, b: Combatant) {
  return (
    (b.initiative ?? -101) - (a.initiative ?? -101) ||
    Number(b.side === "opposition") - Number(a.side === "opposition")
  );
}
export function sortInitiative(b: Battle): Battle {
  check(b, "initiative");
  return updateOrder(b, structuredClone(b));
}

function updateOrder(before: Battle, next: Battle) {
  if (next.phase !== "initiative") return next;
  // Reinsert only new or changed totals. Existing ties keep the table's ruling,
  // even when the GM placed a PC ahead of an enemy.
  const totals = new Map(before.fighters.map((f) => [f.id, f.initiative]));
  const remaining = new Map(
    next.fighters.filter((f) => openingActor(next, f)).map((f) => [f.id, f]),
  );
  const order: Combatant[] = [];
  for (const id of before.order) {
    const f = remaining.get(id);
    if (f && totals.get(id) === f.initiative) {
      order.push(f);
      remaining.delete(id);
    }
  }
  // A GM can explicitly change opening positions independently of the rolls.
  // Only insert new or rerolled participants into that saved order.
  if (!before.manualOrder)
    order.sort((a, b) => (b.initiative ?? -101) - (a.initiative ?? -101));
  for (const f of remaining.values()) order.splice(insertion(order, f), 0, f);
  next.order = order.map((f) => f.id);
  return next;
}

function canRoll(b: Battle, f: Combatant) {
  if (f.controller) return false;
  return b.phase === "initiative"
    ? openingActor(b, f)
    : f.reserve && !f.out && f.kind !== "simple" && f.arrival <= b.round;
}

export function setInitiative(
  b: Battle,
  id: string,
  entry: {
    skill: string;
    bonus?: number;
    total: number | null;
    reaction: boolean;
    batch?: string;
  },
) {
  check(b);
  const f = fighter(b, id);
  if (!canRoll(b, f))
    throw Error("This participant is not rolling initiative.");
  const changes = {
    skill: entry.skill.trim(),
    initiativeBonus: entry.bonus,
    initiative: entry.total,
    reaction: entry.reaction,
    batch: entry.batch?.trim() ?? f.batch,
  };
  const next = adjustCombatant(
    b,
    id,
    changes,
    changes.skill +
      " initiative " +
      (entry.total ?? "pending") +
      " · " +
      (entry.reaction ? "reaction allowed" : "no early reaction"),
  );
  return updateOrder(b, next);
}

// The batch shares only its d20. Players and already entered totals are never
// overwritten by Roll NPCs, even if their batch name is the same.
export function rollInitiative(b: Battle, id?: string, roll = () => die(20)) {
  check(b);
  const next = structuredClone(b);
  const selected = id ? fighter(next, id) : undefined;
  if (selected && !canRoll(next, selected))
    throw Error("This participant is not rolling initiative.");
  const rolls = new Map<string, number>();
  for (const f of next.fighters) {
    if (!canRoll(next, f)) continue;
    if (f !== selected) {
      if (f.kind === "pc" || f.initiative !== null) continue;
      if (
        selected &&
        (!f.batch || f.batch !== selected.batch || selected.kind === "pc")
      )
        continue;
    }
    const face = (f.batch ? rolls.get(f.batch) : undefined) ?? roll();
    if (f.batch) rolls.set(f.batch, face);
    const bonus = initiativeBonus(f);
    if (bonus === undefined)
      throw Error(
        "Enter a modifier for " + f.name + "’s " + f.skill + " check.",
      );
    const penalty = initiativePenalty(f);
    const total = face + bonus - penalty;
    if (
      !Number.isInteger(face) ||
      face < 1 ||
      face > 20 ||
      total > 200 ||
      total < -100
    )
      throw Error("Check the initiative roll and modifier.");
    f.initiative = total;
    delete f.initiativeMessage;
    record(
      next,
      f.name +
        " · " +
        f.skill +
        " d20 " +
        face +
        (penalty ? " · status −" + penalty : "") +
        " · initiative " +
        f.initiative,
    );
  }
  return updateOrder(b, next);
}
export function moveTie(b: Battle, id: string, before: string) {
  check(b, "initiative");
  const next = structuredClone(b);
  if (
    id === before ||
    !b.order.includes(id) ||
    !b.order.includes(before) ||
    fighter(b, id).initiative !== fighter(b, before).initiative
  )
    throw Error("Choose two tied participants.");
  next.order.splice(next.order.indexOf(id), 1);
  next.order.splice(next.order.indexOf(before), 0, id);
  record(
    next,
    "Tie · " + fighter(b, id).name + " before " + fighter(b, before).name,
  );
  return next;
}

export function beginInitiative(b: Battle): Battle {
  const next = sortInitiative(b);
  if (next.order.some((id) => fighter(next, id).initiative === null))
    throw Error("Enter initiative for everyone taking a turn.");
  for (const f of next.fighters) {
    if (!f.controller && f.arrival > b.round && !f.reserve) {
      f.reserve = true;
      f.scheduled = true;
    }
  }
  delete next.manualOrder;
  record(next, "Initiative confirmed");
  next.phase = "arrivals";
  if (next.order.length) takeNextTurn(next);
  return next;
}

// Insert a newcomer without re-sorting turns moved by Delay or knockout.
function insertion(order: Combatant[], f: Combatant) {
  const i = order.findIndex((other) => rank(f, other) < 0);
  return i < 0 ? order.length : i;
}
export function suggestArrival(b: Battle, id: string) {
  const order = battleSlots(b);
  return (
    b.round +
    Number(
      insertion(order, fighter(b, id)) <=
        order.findIndex((f) => f.id === b.current),
    )
  );
}
function arrival(b: Battle, id: string, simple: boolean) {
  check(b);
  const f = fighter(b, id);
  if (
    b.phase === "initiative" ||
    f.controller ||
    f.out ||
    f.delayed ||
    f.acted ||
    b.order.includes(id) ||
    f.arrival > b.round ||
    (simple
      ? f.kind !== "simple"
      : f.kind === "simple" || !f.reserve || f.initiative === null)
  )
    throw Error("Check the arrival, initiative and signal.");
  if (
    f.exclusive &&
    b.fighters.some(
      (other) =>
        other.id !== id && other.exclusive === f.exclusive && !other.reserve,
    )
  )
    throw Error("An alternative from this group has already joined.");
  f.reserve = false;
  delete f.scheduled;
  f.arrival = b.round;
  return f;
}
export function confirmHazard(b: Battle, id: string) {
  const next = structuredClone(b);
  const f = arrival(next, id, true);
  f.acted = b.round;
  f.out = true;
  record(next, f.name + " · simple hazard triggered");
  return next;
}
export function admitReserve(b: Battle, id: string, firstRound: number) {
  const next = structuredClone(b);
  const f = arrival(next, id, false);
  if (firstRound !== b.round && firstRound !== b.round + 1)
    throw Error("Confirm this round or next.");
  f.acted = firstRound - 1;
  const order = battleSlots(next);
  order.splice(insertion(order, f), 0, f);
  setBattleSlots(next, order);
  record(next, f.name + " joined · first turn in round " + firstRound);
  return next;
}

function condition(f: Combatant, name: string) {
  return f.effects
    .filter((e) => e.label.trim().toLowerCase() === name && e.value > 0)
    .sort((a, b) => b.value - a.value)[0];
}
function incapacitated(f: Combatant) {
  return (
    f.out ||
    !f.hp ||
    ["dead", "dying", "unconscious", "petrified"].some((label) =>
      condition(f, label),
    )
  );
}
function unable(f: Combatant) {
  return incapacitated(f) || !!condition(f, "stunned");
}

// A condition can block an unspent reaction temporarily. Check at the trigger,
// even if the condition was gained after this participant's turn.
export function canReact(f: Combatant) {
  return (
    f.reaction &&
    !f.controller &&
    !f.delayed &&
    !unable(f) &&
    !condition(f, "no reactions") &&
    !condition(f, "confused")
  );
}

export function canDelayOrReady(f: Combatant) {
  return !f.controller && !hazard(f) && !unable(f) && !condition(f, "confused");
}

function applyDefeat(f: Combatant) {
  if (condition(f, "dead")) f.out = true;
  if (f.out) {
    f.actions = 0;
    f.reaction = false;
  }
  if (!f.reaction) delete f.ready;
}

export function adjustCounters(
  b: Battle,
  id: string,
  changes: Partial<
    Pick<Combatant, "hp" | "actions" | "reaction" | "attacks" | "out">
  >,
  reason: string,
) {
  check(b);
  const f = fighter(b, id);
  if (f.delayed && (changes.actions || changes.reaction))
    throw Error("Return from Delay first.");
  const next = adjustCombatant(b, id, changes, reason);
  applyDefeat(fighter(next, id));
  return next;
}

export function readyAction(b: Battle, action: string, trigger: string) {
  check(b, "act");
  const next = structuredClone(b);
  const f = fighter(next, b.current);
  if (!canDelayOrReady(f)) throw Error("This participant cannot Ready.");
  if (
    !action.trim() ||
    !trigger.trim() ||
    action.length > 500 ||
    trigger.length > 500 ||
    f.actions - Number(!!f.hasteAction) < 2
  )
    throw Error("Ready requires two actions, an action to take and a trigger.");
  f.ready = {
    action: action.trim(),
    trigger: trigger.trim(),
    attacks: f.attacks,
  };
  endActions(next, f);
  record(next, f.name + " readied " + action + " · " + trigger);
  return next;
}
export function useReady(b: Battle, id: string) {
  check(b);
  const next = structuredClone(b);
  const f = fighter(next, id);
  if (!f.ready || !canReact(f) || f.id === b.current)
    throw Error("No readied reaction available.");
  record(
    next,
    f.name + " · " + f.ready.action + " · previous attacks " + f.ready.attacks,
  );
  f.reaction = false;
  delete f.ready;
  return next;
}

export function nextActor(b: Battle) {
  return battleSlots(b).find(
    (f) => !f.controller && !f.out && f.acted < b.round && f.id !== b.current,
  );
}
// Damage during this turn suppresses regeneration through the *next* turn.
// Start and end markers also work when a delayed turn crosses a round boundary.
function finishSuppression(b: Battle, id: string) {
  for (const f of b.fighters)
    if (
      (f.id === id || f.controller === id) &&
      f.regenerationSuppressed === "untilEnd"
    )
      delete f.regenerationSuppressed;
}
function takeNextTurn(b: Battle) {
  const f = nextActor(b);
  // Keep the initiative point of a defeated source without granting it a turn.
  const skipped = new Set<string>();
  for (const slot of battleSlots(b)) {
    if (slot.id === f?.id) break;
    if (slot.out && slot.acted < b.round) {
      skipped.add(slot.id);
      slot.acted = b.round;
    }
  }
  for (const m of b.fighters)
    if (
      m.controller &&
      (skipped.has(m.controller) || (m.out && m.controller === f?.id))
    )
      skipped.add(m.id);
  if (skipped.size)
    for (const t of b.fighters)
      t.effects = t.effects.filter((e) => {
        if (
          !e.source ||
          !skipped.has(e.source) ||
          (e.timing !== "start" && e.timing !== "sustain" && !e.sourceEnd)
        )
          return true;
        if (e.timing === "start" && e.rounds && --e.rounds > 0) return true;
        record(
          b,
          t.name + " · " + e.label + " ended at the departed source’s turn",
        );
        return false;
      });
  if (!f) {
    b.current = null;
    b.phase = "arrivals";
    b.seconds += 6;
    b.round++;
    if (b.countdown) b.countdown--;
    record(b, "Review signals, arrivals and morale");
    return;
  }
  if (f.delayed) {
    finishSuppression(b, f.id);
    const order = battleSlots(b);
    f.delayed = false;
    setBattleSlots(b, order);
    record(b, f.name + " lost the delayed turn");
  }
  b.current = f.id;
  b.phase = "start";
  f.acted = b.round;
  f.actions = 0;
  delete f.ready;
  delete b.recovered;
  delete b.regenerated;
  const owners = turnOwners(b);
  for (const target of b.fighters) {
    if (owners.has(target.id) && target.recharges) {
      target.recharges = target.recharges.filter((c) => {
        if (c.round > b.round) return true;
        target.spent[c.ability] = 0;
        record(
          b,
          target.name + " · " + target.abilities[c.ability].name + " recharged",
        );
        return false;
      });
    }
    if (owners.has(target.id) && target.air) {
      delete target.air.saved;
      delete target.air.reviewed;
      delete target.air.exerted;
    }
    if (owners.has(target.id) && target.regenerationSuppressed === "untilStart")
      target.regenerationSuppressed = "untilEnd";
    if (target.controller === f.id) {
      delete target.recovered;
      delete target.regenerated;
      target.actions = 0;
      target.attacks = 0;
      target.reaction = false;
      delete target.ready;
    }
    target.effects = target.effects.filter(
      (e) =>
        !e.automatic ||
        !owners.has(owner(target, e)) ||
        !e.rounds ||
        --e.rounds > 0,
    );
    for (const e of target.effects)
      if (owners.has(owner(target, e))) {
        delete e.reviewed;
        delete e.damageRoll;
        delete e.damageDone;
      }
  }
  record(b, f.name + " · start of turn");
}
export function startTurn(b: Battle) {
  check(b, "arrivals");
  const next = structuredClone(b);
  takeNextTurn(next);
  return next;
}

// Only the highest value applies, but losing an action reduces every valued
// instance of Stunned. A duration instead blocks the entire action pool.
function afterStun(f: Combatant, full: number, slowed = 0) {
  const stuns = f.effects.filter(
    (e) => e.label.trim().toLowerCase() === "stunned" && e.value > 0,
  );
  const severity = Math.max(
    0,
    ...stuns.map((e) => (e.rounds ? full : e.value)),
  );
  const { actions, lost } = refreshedActions(full, slowed, severity);
  for (const stun of stuns) {
    if (stun.rounds) continue;
    stun.value -= lost;
    if (stun.value <= 0) f.effects.splice(f.effects.indexOf(stun), 1);
  }
  return actions;
}

function grantActions(f: Combatant, base: number) {
  const extra = condition(f, "quickened") || condition(f, "haste");
  const full =
    f.kind === "complex" ? (f.routineActions ?? 3) : base + Number(!!extra);
  const actions = afterStun(f, full, condition(f, "slowed")?.value);
  f.actions = unable(f) ? 0 : actions;
  if (f.actions > base && condition(f, "haste") && !condition(f, "quickened"))
    f.hasteAction = true;
  else delete f.hasteAction;
  f.reaction = !f.controller && !unable(f);
}

export function commandMinion(
  b: Battle,
  id: string,
  mode: "command" | "independent" | "summoned",
) {
  check(b, "act");
  const next = structuredClone(b);
  const pc = fighter(next, next.current);
  const minion = fighter(next, id);
  if (
    hazard(pc) ||
    !!pc.controller ||
    unable(pc) ||
    pc.delayed ||
    pc.reserve ||
    minion.controller !== pc.id ||
    !minion.bond ||
    incapacitated(minion) ||
    minion.reserve ||
    minion.arrival > b.round ||
    minion.delayed
  )
    throw Error("Choose an available minion on its controller’s turn.");
  if (minion.acted >= b.round)
    throw Error("This minion already received its actions this round.");
  const summon = minion.bond === "Summon";
  if (mode === "summoned" && (!summon || minion.acted))
    throw Error("Only a newly cast summon can act immediately.");
  if (summon && !minion.acted && mode !== "summoned")
    throw Error("Cast the summoning spell before using Sustain.");
  if (mode === "independent" && summon)
    throw Error("Sustain the summon to grant its actions.");
  if (mode === "command") {
    if (pc.actions <= Number(!!pc.hasteAction))
      throw Error("Command or Sustain requires one action.");
    pc.actions--;
  }
  minion.attacks = minion.bond === "Mounted companion" ? pc.attacks : 0;
  minion.acted = b.round;
  grantActions(minion, mode === "independent" ? 1 : 2);
  const label =
    mode === "command"
      ? summon
        ? "Sustain"
        : "Command"
      : mode === "independent"
        ? "Independent action"
        : "Summoned";
  record(
    next,
    pc.name +
      " · " +
      label +
      " · " +
      minion.name +
      " · " +
      minion.actions +
      " actions",
  );
  return next;
}

function endActions(b: Battle, f: Combatant) {
  f.actions = 0;
  b.phase = "end";
  for (const minion of b.fighters) {
    if (minion.controller !== f.id) continue;
    minion.actions = 0;
    if (
      minion.bond === "Summon" &&
      !minion.out &&
      minion.acted &&
      minion.acted < b.round
    ) {
      minion.out = true;
      record(b, minion.name + " · summon ended without Sustain");
    }
  }
  const owners = turnOwners(b);
  for (const target of b.fighters)
    if (owners.has(target.id)) spendTurnAir(b, target);
}

function refresh(b: Battle, f: Combatant) {
  f.attacks = 0;
  grantActions(f, 3);
  b.phase = "act";
  record(b, f.name + " · " + f.actions + " actions");
}
export function turnHealing(f: Combatant) {
  return (f.regenerationSuppressed ? 0 : f.regeneration) + (f.fastHealing ?? 0);
}
export function regenerationDue(b: Battle) {
  if (
    b.phase !== "start" ||
    b.paused ||
    b.pending ||
    b.fighters.some((f) => f.heroicRecovery)
  )
    return [];
  const owners = turnOwners(b);
  return b.fighters.filter(
    (f) =>
      owners.has(f.id) &&
      !f.out &&
      !hazard(f) &&
      !condition(f, "dead") &&
      f.hp < f.maxHp &&
      turnHealing(f) > 0 &&
      !(f.controller ? f.regenerated : b.regenerated),
  );
}
export function regenerate(b: Battle, id = b.current) {
  check(b, "start");
  const f = regenerationDue(b).find((f) => f.id === id);
  if (!f) throw Error("No regeneration or fast healing due.");
  const next = healBattle(b, f.id, turnHealing(f), "recovery");
  if (f.controller) fighter(next, f.id).regenerated = true;
  else next.regenerated = true;
  return next;
}

// The GM may heal before another start effect. Any healing left over occurs
// before actions refresh, including when Delay closes the start of the turn.
function finishStartHealing(b: Battle) {
  let next = structuredClone(b);
  for (const f of regenerationDue(b)) next = regenerate(next, f.id);
  return next;
}

export function minionRecoveries(b: Battle) {
  return b.fighters.flatMap((f) =>
    f.controller === b.current && recoveryDue(b, f.id)
      ? [{ name: f.name, id: f.id, dc: recoveryDC(f) }]
      : [],
  );
}

function resolved(b: Battle) {
  if (breathSaves(b).length) throw Error("Resolve the suffocation save first.");
  if (effectPrompt(b)) throw Error("Resolve the pending effect first.");
  if (recoveryDue(b) || minionRecoveries(b).length)
    throw Error("Resolve the recovery check first.");
}
export function advancePhase(b: Battle): Battle {
  check(b);
  if (b.phase === "initiative") return beginInitiative(b);
  if (b.phase === "arrivals") return startTurn(b);
  resolved(b);
  const next = b.phase === "start" ? finishStartHealing(b) : structuredClone(b);
  const f = fighter(next, next.current);
  if (next.phase === "start") refresh(next, f);
  else if (next.phase === "act") {
    endActions(next, f);
    record(next, f.name + " · end of turn");
  } else {
    if (next.delaying) {
      const order = battleSlots(next);
      f.delayed = !f.out;
      setBattleSlots(next, order);
      delete next.delaying;
    } else finishSuppression(next, f.id);
    takeNextTurn(next);
  }
  return next;
}

export function delayTurn(b: Battle): Battle {
  check(b, "start");
  resolved(b);
  const next = finishStartHealing(b);
  const f = fighter(next, b.current);
  if (!canDelayOrReady(f)) throw Error("This participant cannot Delay.");
  f.reaction = false;
  next.delaying = true;
  endActions(next, f);
  record(next, f.name + " · Delay");
  return effectPrompt(next) || breathSaves(next).length
    ? next
    : advancePhase(next);
}
export function returnFromDelay(b: Battle, id: string) {
  check(b, "end");
  resolved(b);
  const next = structuredClone(b);
  const f = fighter(next, id);
  if (
    !f.delayed ||
    unable(f) ||
    next.delaying ||
    fighter(next, b.current).kind === "complex"
  )
    throw Error("Return only after another creature’s turn ends.");
  const order = battleSlots(next).filter((other) => other !== f);
  finishSuppression(next, next.current!);
  order.splice(order.findIndex((other) => other.id === b.current) + 1, 0, f);
  f.delayed = false;
  setBattleSlots(next, order);
  f.acted = b.round;
  next.current = f.id;
  record(next, f.name + " · returned from Delay");
  refresh(next, f);
  return next;
}

// Round durations and Sustain follow the creator. Damage, afflictions and
// conditions ending on the target's turn follow that target instead.
function owner(target: Combatant, e: BattleEffect) {
  return (e.timing === "start" || e.timing === "sustain" || e.sourceEnd) &&
    e.source
    ? e.source
    : target.id;
}
function turnOwners(b: Battle) {
  const owners = new Set([b.current]);
  for (const f of b.fighters)
    if (
      f.controller === b.current &&
      !f.out &&
      !f.reserve &&
      f.arrival <= b.round &&
      (f.bond !== "Summon" || f.acted)
    )
      owners.add(f.id);
  return owners;
}
export const conditions = [
  "Frightened",
  "Sickened",
  "Clumsy",
  "Enfeebled",
  "Drained",
  "Stupefied",
  "Fatigued",
  "Fascinated",
  "Deafened",
  "Grabbed",
  "Restrained",
  "Paralyzed",
  "Immobilized",
  "Slowed",
  "Quickened",
  "Haste",
  "Stunned",
  "Confused",
  "No reactions",
  "Petrified",
  "Off-Guard",
  "Prone",
  "Dying",
  "Wounded",
  "Doomed",
  "Unconscious",
  "Dead",
];
export function addEffect(b: Battle, id: string, input: BattleEffect) {
  check(b);
  const f = fighter(b, id);
  if (immuneTo(f, input.label))
    throw Error(f.name + " is immune to " + input.label + ".");
  if (input.source) fighter(b, input.source);
  const label = input.label.trim();
  const e = {
    ...input,
    label:
      conditions.find((name) => name.toLowerCase() === label.toLowerCase()) ??
      label,
  };
  if (
    e.timing === "persistent" &&
    e.damageType &&
    f.effects.some(
      (other) =>
        other.timing === "persistent" &&
        other.damageType?.toLowerCase() === e.damageType!.toLowerCase(),
    )
  )
    throw Error(
      "Keep only the stronger persistent damage of this type. Remove the old effect first to replace it.",
    );
  if (
    (e.timing === "sustain" || e.sourceEnd) &&
    turnOwners(b).has(owner(f, e)) &&
    b.phase === "act"
  )
    e.reviewed = true;
  const next = adjustCombatant(
    b,
    id,
    { effects: [...f.effects, e] },
    "Added " + e.label + " " + e.value,
  );
  resolveImmediateCondition(next, id, e.label);
  return next;
}

// Apply the consequences to an already cloned battle, including when a GM
// explicitly waived an immunity for this condition.
export function resolveImmediateCondition(
  next: Battle,
  id: string,
  label: string,
) {
  const updated = fighter(next, id);
  const name = label.trim().toLowerCase();
  if (name === "doomed" || name === "dying") checkDeath(updated);
  if (
    (next.current === id || updated.controller === next.current) &&
    next.phase === "act" &&
    name === "stunned"
  )
    updated.actions = afterStun(updated, updated.actions);
  applyDefeat(updated);
}
function checkRemoval(effects: BattleEffect[], index: number) {
  if (
    effects[index].timing === "persistent" &&
    effects.some((e) => e.damageRoll !== undefined)
  )
    throw Error("Finish entering simultaneous damage first.");
}
export function removeEffect(b: Battle, id: string, index: number) {
  check(b);
  const { effects, air } = fighter(b, id);
  if (!effects[index]) throw Error("No such effect.");
  if (
    air?.rounds === 0 &&
    effects[index].label.trim().toLowerCase() === "unconscious" &&
    effects[index].timing === "manual"
  )
    throw Error("Restore access to air before ending Unconscious.");
  checkRemoval(effects, index);
  return adjustCombatant(
    b,
    id,
    {
      effects: effects.toSpliced(index, 1),
      ...(effects[index].temporaryHP && { tempHp: 0 }),
    },
    "Ended " + effects[index].label,
  );
}

export function sustainOptions(b: Battle) {
  const owners = turnOwners(b);
  return b.fighters.flatMap((target) =>
    target.effects.flatMap((effect, index) =>
      effect.timing === "sustain" &&
      !effect.reviewed &&
      owners.has(owner(target, effect))
        ? [
            {
              target,
              effect,
              index,
              creator: fighter(b, owner(target, effect)),
            },
          ]
        : [],
    ),
  );
}
export function sustainEffect(b: Battle, id: string, index: number) {
  check(b, "act");
  const next = structuredClone(b);
  const option = sustainOptions(next).find(
    (o) => o.target.id === id && o.index === index,
  );
  if (
    !option ||
    option.creator.actions <= Number(!!option.creator.hasteAction) ||
    unable(option.creator)
  )
    throw Error("Check the creator and remaining actions.");
  const f = option.creator;
  option.effect.reviewed = true;
  f.actions--;
  record(
    next,
    f.name + " sustained " + option.effect.label + " on " + option.target.name,
  );
  return next;
}

type EffectPrompt = { target: Combatant; effect: BattleEffect; index: number };
const fear = (e: BattleEffect) =>
  e.timing === "manual" && e.label.trim().toLowerCase() === "frightened";

// The actor chooses the order of start and end tasks. Only the persistent
// damage → flat checks → afflictions → condition changes sequence is fixed.
export function effectPrompts(b: Battle): EffectPrompt[] {
  if (b.phase !== "start" && b.phase !== "end") return [];
  const owners = turnOwners(b);
  const independent: EffectPrompt[] = [];
  const checks: EffectPrompt[] = [];
  for (const target of b.fighters) {
    if (!target.effects.length) continue;
    const damage: EffectPrompt[] = [];
    const flat: EffectPrompt[] = [];
    const saves: EffectPrompt[] = [];
    let frightened: EffectPrompt | undefined;
    for (const [index, effect] of target.effects.entries()) {
      if (
        effect.automatic ||
        effect.reviewed ||
        !owners.has(owner(target, effect))
      )
        continue;
      const option = { target, effect, index };
      if (b.phase === "start") {
        if (effect.timing === "start") independent.push(option);
      } else if (effect.timing === "end" || effect.timing === "sustain") {
        independent.push(option);
      } else if (effect.timing === "persistent") {
        if (effect.damageDone) flat.push(option);
        else if (effect.damageRoll === undefined) damage.push(option);
      } else if (effect.timing === "save") saves.push(option);
      else if (
        fear(effect) &&
        !b.delaying &&
        effect.value > (frightened?.effect.value ?? 0)
      )
        frightened = option;
    }
    if (damage.length) checks.push(...damage);
    else if (flat.length) checks.push(...flat);
    else if (saves.length) checks.push(...saves);
    else if (frightened) checks.push(frightened);
  }
  return independent.concat(checks);
}
export function effectPrompt(b: Battle) {
  return effectPrompts(b)[0];
}

type Decision = "tick" | "keep" | "expire" | "damage" | "flat";
export function resolveEffect(
  b: Battle,
  id: string,
  index: number,
  decision: Decision,
  amount?: number,
  note = "",
  stage?: number,
) {
  check(b);
  const next = structuredClone(b);
  const prompt = effectPrompts(next).find(
    (item) => item.target.id === id && item.index === index,
  );
  if (!prompt) throw Error("Resolve the current effect first.");
  const { effect: e, target } = prompt;
  let ended = false;
  if (decision === "damage") {
    if (
      e.timing !== "persistent" ||
      e.damageDone ||
      amount === undefined ||
      !Number.isInteger(amount) ||
      amount < 0 ||
      amount > 99999
    )
      throw Error("Enter persistent damage once, before the flat check.");
    e.damageRoll = amount;
    record(
      next,
      target.name + " · " + e.label + " persistent damage " + amount,
    );
    // All damage types hit simultaneously, increasing Dying only once.
    const group = target.effects.filter(
      (item) =>
        item.timing === "persistent" && !item.damageDone && !item.reviewed,
    );
    if (group.some((item) => item.damageRoll === undefined)) return next;
    const parts = group.map((item) => ({
      amount: item.damageRoll!,
      type: item.damageType || "untyped",
    }));
    for (const item of group) {
      item.damageDone = true;
      delete item.damageRoll;
    }
    return applyDamageParts(next, id, parts);
  }
  if (decision === "flat") {
    if (
      !e.damageDone ||
      amount === undefined ||
      !Number.isInteger(amount) ||
      amount < 1 ||
      amount > 20
    )
      throw Error("After damage, enter the d20 flat check.");
    ended = amount >= (e.dc ?? 15);
  } else if (decision === "tick") {
    if (!["manual", "start", "end", "save"].includes(e.timing))
      throw Error("This effect has no countdown.");
    if (e.timing === "manual") ended = --e.value <= 0;
    else if (e.rounds && e.rounds > 1) e.rounds--;
    else ended = true;
  } else if (decision === "keep") {
    if (e.timing === "persistent")
      throw Error("Resolve damage and the flat check.");
    if (e.timing === "save" && amount !== undefined) {
      if (!Number.isInteger(amount) || amount < 1 || amount > 99999)
        throw Error("Choose when the next save is due.");
      if (stage !== undefined) {
        if (!Number.isInteger(stage) || stage < 1 || stage > 99999)
          throw Error("Choose a positive stage.");
        e.value = stage;
      }
      e.rounds = amount;
    }
  } else {
    checkRemoval(target.effects, index);
    ended = true;
  }
  if (fear(e)) {
    // Different sources can impose different values. One decrease applies
    // to all of them, and the end of this turn is only reviewed once.
    target.effects = target.effects.filter((item) => {
      if (!fear(item) || item.reviewed) return true;
      if (item !== e && decision === "tick") item.value--;
      item.reviewed = true;
      return !ended && item.value > 0;
    });
  } else if (ended) {
    if (e.temporaryHP) target.tempHp = 0;
    target.effects.splice(index, 1);
  } else e.reviewed = true;
  record(
    next,
    [
      target.name,
      e.label,
      decision,
      amount,
      ended ? "ended" : "continues",
      note,
    ]
      .filter((x) => x !== undefined && x !== "")
      .join(" · "),
  );
  return next;
}
