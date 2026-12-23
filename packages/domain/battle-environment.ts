import { record, type Battle, type Combatant } from "./battle.ts";
import { applyDamage, defeat, hazard, previewDamage } from "./battle-damage.ts";
import { mountOf, present, statusPenalty } from "./combat.ts";
import { effectValue, hasTrait, immuneTo } from "./creature-rules.ts";
import { degree, die, rollDice } from "./dice.ts";
import { impactDamage, landing, suffocationCheck } from "./environment.ts";

export function exposed(b: Battle, f: Combatant) {
  return !hazard(f) && present(b, f) && !effectValue(f, "Dead");
}

function creature(b: Battle, id: string) {
  if (b.paused || b.pending || b.fighters.some((f) => f.heroicRecovery))
    throw Error("Finish the current decision or resume the encounter first.");
  const f = b.fighters.find((f) => f.id === id);
  if (!f || !exposed(b, f)) throw Error("Choose a creature in the encounter.");
  return f;
}

function manual(f: Combatant, label: string) {
  return f.effects.find(
    (e) =>
      e.timing === "manual" &&
      e.value &&
      e.label.trim().toLowerCase() === label.toLowerCase(),
  );
}
function condition(f: Combatant, label: string) {
  if (!immuneTo(f, label) && !manual(f, label))
    f.effects.push({ label, value: 1, timing: "manual", public: false });
}

function suffocate(b: Battle, f: Combatant) {
  if (f.hp && manual(f, "Unconscious")) f.air!.priorUnconscious = true;
  condition(f, "Unconscious");
  condition(f, "Prone");
  f.actions = 0;
  f.reaction = false;
  delete f.ready;
  record(b, f.name + " · suffocating · unconscious");
}

// Called inside a transaction, including on a resisted critical hit.
export function loseAir(b: Battle, f: Combatant, rounds = 1) {
  const a = f.air;
  if (!a?.rounds || f.out) return;
  a.rounds = Math.max(0, a.rounds - rounds);
  if (!a.rounds) suffocate(b, f);
  else record(b, f.name + " · air remaining " + a.rounds);
}

export function exertAir(b: Battle, f: Combatant, speak = false) {
  if (!f.air?.rounds) return;
  if (speak) loseAir(b, f, f.air.rounds);
  else if ((f.controller ?? f.id) === b.current) f.air.exerted = true;
}

export function holdBreath(b: Battle, id: string, rounds: number) {
  const next = structuredClone(b);
  const f = creature(next, id);
  if (f.air || !Number.isInteger(rounds) || rounds < 0 || rounds > 99999)
    throw Error("Check the remaining rounds of air before starting.");
  if (
    hasTrait(f, "undead") ||
    immuneTo(f, "Unconscious") ||
    immuneTo(f, "suffocation")
  )
    throw Error("This creature is exempt from suffocation.");
  f.air = { rounds, saves: 0 };
  if (!rounds) suffocate(next, f);
  else record(next, f.name + " · holding breath · " + rounds + " rounds");
  return next;
}

export function changeAir(
  b: Battle,
  id: string,
  event: "Recover" | "Speak" | "Lose",
) {
  const next = structuredClone(b);
  const f = creature(next, id);
  if (!f.air) throw Error("Start tracking breath first.");
  if (event === "Recover") {
    const e = manual(f, "Unconscious");
    if (!f.air.rounds && !f.air.priorUnconscious && f.hp && e)
      f.effects.splice(f.effects.indexOf(e), 1);
    delete f.air;
    record(next, f.name + " · breathing restored");
  } else {
    if (!f.air.rounds) throw Error("Already suffocating.");
    loseAir(next, f, event === "Speak" ? f.air.rounds : 1);
  }
  return next;
}

// Delay resolves harmful end effects early. On return, count only any
// additional effort spent after the first end-of-turn review.
export function spendTurnAir(b: Battle, f: Combatant) {
  const a = f.air;
  if (!a || f.out) return;
  const cost = Number(!a.reviewed) + Number(!!a.exerted);
  if (cost) loseAir(b, f, cost);
  a.reviewed = true;
  delete a.exerted;
}

export function breathSaves(b: Battle) {
  if (b.phase !== "end") return [];
  return b.fighters.filter(
    (f) =>
      (f.controller ?? f.id) === b.current &&
      f.air?.rounds === 0 &&
      !f.air.saved &&
      exposed(b, f),
  );
}

function rollSave(
  b: Battle,
  f: Combatant,
  stat: "Fortitude" | "Reflex",
  dc: number,
  face = die(20),
) {
  if (!Number.isInteger(face) || face < 1 || face > 20)
    throw Error("Enter a d20 roll.");
  const bonus =
    (stat === "Fortitude" ? f.fortitude : f.reflex) -
    statusPenalty(f, stat) -
    (stat === "Reflex" && mountOf(b, f.id) ? 2 : 0);
  const result = degree(face, bonus, dc);
  record(
    b,
    f.name +
      " · " +
      stat +
      " d20 " +
      face +
      " = " +
      (face + bonus) +
      " vs DC " +
      dc +
      " · " +
      result,
  );
  return result;
}

export function saveBreath(
  b: Battle,
  id: string,
  face?: number,
  damage?: number,
) {
  const next = structuredClone(b);
  const f = creature(next, id);
  if (!breathSaves(next).includes(f)) throw Error("No suffocation save due.");
  const a = f.air!;
  const { dc, formula } = suffocationCheck(a.saves);
  const result = rollSave(next, f, "Fortitude", dc, face);
  a.saved = true;
  a.saves++;
  if (result === "Critical failure") {
    defeat(f);
    record(next, f.name + " · death by suffocation");
  } else if (result === "Failure") {
    const amount = damage ?? rollDice(formula).total;
    if (!Number.isInteger(amount) || amount < a.saves || amount > a.saves * 10)
      throw Error("Enter the total for " + formula + ".");
    record(next, f.name + " · suffocation " + formula + " · " + amount);
    return applyDamage(next, id, amount, "untyped");
  }
  return next;
}

export type FallInput = {
  feet: number;
  depth?: number;
  dive?: boolean;
  catRank?: number;
  struck?: string;
  reflex?: number;
};

export function fallResult(
  f: Combatant,
  { feet, depth, dive, catRank }: FallInput,
) {
  const result = landing(feet, depth, dive, catRank);
  const final = previewDamage(f, result.damage, "bludgeoning").final;
  return { ...result, final };
}

export function resolveFall(b: Battle, id: string, input: FallInput) {
  const { feet, depth = 0, catRank = 0, struck, reflex } = input;
  if (
    ![feet, depth, catRank].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 99999,
    ) ||
    catRank > 4 ||
    struck === id
  )
    throw Error("Check the fall distance, landing and target.");
  let next = structuredClone(b);
  const f = creature(next, id);
  const { distance, damage, final } = fallResult(f, input);
  const other = struck ? creature(next, struck) : undefined;
  record(
    next,
    f.name + " · fell " + feet + " ft · effective fall " + distance + " ft",
  );
  if (final) condition(f, "Prone");
  if (damage) next = applyDamage(next, id, damage, "bludgeoning");
  if (other && final) {
    const target = next.fighters.find((t) => t.id === other.id)!;
    const result = rollSave(next, target, "Reflex", 15, reflex);
    const amount = impactDamage(final, result);
    const critical = result === "Critical failure";
    if (critical) loseAir(next, target);
    if (amount)
      next = applyDamage(next, other.id, amount, "bludgeoning", { critical });
  }
  return next;
}
