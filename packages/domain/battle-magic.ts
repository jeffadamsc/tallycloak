import { spellGuide, spellPersistent } from "../content/spell-guides.ts";
import { bySpellName } from "../content/spells.ts";
import { spellLimits, describeLimits } from "../content/spell-limits.ts";
import {
  record,
  type Battle,
  type Combatant,
  type PendingAction,
  type BattleEffect,
} from "./battle.ts";
import type { CombatAction } from "./combat.ts";
import { immuneTo, voidHealing, keywords } from "./creature-rules.ts";

// Explicit choices keep multi-stage spells, variant forms and unusual targeting
// out of a one-step save or attack. Both UIs use the same heightening tables.
export const spellChoices = [
  "Heal",
  "Harm",
  "Fear",
  "Slow",
  "Haste",
  "Enfeeble",
  "Daze",
  "Dizzying Colors",
  "Electric Arc",
  "Frostbite",
  "Void Warp",
  "Ignition",
  "Needle Darts",
  "Hydraulic Push",
  "Breathe Fire",
  "Fireball",
  "Lightning Bolt",
  "Soothe",
];
export const channel = (name?: string) => name === "Heal" || name === "Harm";
export function minimumRank(name: string) {
  return Math.max(1, bySpellName.get(name.toLowerCase())?.rank ?? 1);
}
export function combatSpell(
  f: Combatant,
  name: string,
  rank: number,
  actions = 2,
): CombatAction {
  if (
    !spellChoices.includes(name) ||
    rank < minimumRank(name) ||
    rank > 10 ||
    !Number.isInteger(rank)
  )
    throw Error("Check the spell and rank.");
  if (![1, 2, 3].includes(actions)) throw Error("Choose one to three actions.");
  const guide = spellGuide(name, rank, actions)!;
  const limits = spellLimits(name.toLowerCase(), rank, guide.actions);
  const save =
    guide.defense === "Fortitude" ||
    guide.defense === "Reflex" ||
    guide.defense === "Will"
      ? guide.defense
      : undefined;
  const energy = channel(name);
  return {
    name,
    spell: name,
    rank,
    cost: guide.actions as 1 | 2 | 3,
    kind:
      energy || save
        ? "Save"
        : guide.defense === "AC"
          ? "Spell attack"
          : guide.healing
            ? "Healing"
            : "Special",
    save: energy ? "Fortitude" : save,
    dc: energy || save ? f.spellDC : undefined,
    attack: guide.defense === "AC" ? f.spellAttack : undefined,
    area: !!limits.area,
    spellDC: true,
    basic: energy || !!guide.basic,
    damage: energy ? rank + "d8" : (guide.damage ?? guide.healing),
    healing: !!guide.healing && !energy,
    damageType: energy ? (name === "Heal" ? "vitality" : "void") : guide.type,
    traits: guide.traits,
    nonlethal: keywords(guide.traits).includes("nonlethal"),
    range: limits.feet ?? (limits.range === "touch" ? 5 : undefined),
    effect: [describeLimits(limits), guide.hint]
      .filter(Boolean)
      .join(" · ")
      .slice(0, 500),
  };
}
export function spellTargetCount(a: CombatAction) {
  if (a.spell === "Chain Lightning" || a.spell === "Courageous Anthem")
    return 500;
  if (!a.spell || !a.rank || typeof a.cost !== "number") return;
  return spellLimits(a.spell.toLowerCase(), a.rank, a.cost).targets;
}
export function channelHeals(a: CombatAction, t: Combatant) {
  return channel(a.spell) && (a.spell === "Harm") === voidHealing(t);
}
export function conditionEffects(
  p: PendingAction,
  r: PendingAction["results"][number],
  t: Combatant,
): BattleEffect[] {
  if (!p.spell || !p.rank || p.failedCheck || r.prevented) return [];
  if (p.spell === "Courageous Anthem")
    return [
      {
        label: p.spell,
        value: 1,
        timing: "start",
        rounds: 1,
        source: p.actor,
        public: false,
      },
    ];
  if (p.spell === "Glimpse Weakness")
    return [
      {
        label: p.spell,
        value: p.rank + 1,
        timing: "manual",
        source: p.actor,
        public: false,
      },
    ];
  if (p.spell === "Frostbite" && immuneTo(t, "cold")) return [];
  const guide = spellGuide(p.spell, p.rank, p.cost);
  const effects =
    p.spell === "Haste" || p.spell === "Soothe"
      ? [{ label: p.spell, value: 1, seconds: 60 }]
      : r.degree &&
          [
            "Fear",
            "Slow",
            "Daze",
            "Enfeeble",
            "Void Warp",
            "Dizzying Colors",
            "Frostbite",
          ].includes(p.spell)
        ? (guide?.effects?.(r.degree) ?? [])
        : [];
  return effects
    .filter((e) => !immuneTo(t, e.label))
    .map((e) => ({
      label: e.label,
      value: e.value ?? 1,
      public: false,
      timing: e.seconds ? "start" : "manual",
      source: p.actor,
      rounds: e.seconds ? Math.ceil(e.seconds / 6) : undefined,
    }));
}

// Persistent damage is rolled at the target's turn end. Only replace a
// prior entry automatically when the two formulas use the same die size.
export function queueSpellDamage(
  b: Battle,
  p: PendingAction,
  r: PendingAction["results"][number],
  t: Combatant,
) {
  if (
    !p.spell ||
    !p.rank ||
    r.prevented ||
    !["Ignition", "Needle Darts"].includes(p.spell)
  )
    return;
  const damage = spellPersistent(
    p.spell,
    p.rank,
    r.degree,
    p.spell === "Ignition" && /d6/i.test(p.formula ?? "")
      ? "Melee attack"
      : undefined,
  );
  if (!damage || immuneTo(t, damage.label)) return;
  const previous = t.effects.find(
    (e) =>
      e.timing === "persistent" && e.damageType?.toLowerCase() === damage.label,
  );
  if (previous) {
    const before = previous.damage?.trim().match(/^(\d+)(d\d+)?$/i);
    const after = damage.formula.match(/^(\d+)(d\d+)?$/i)!;
    if (
      !before ||
      before[2]?.toLowerCase() !== after[2] ||
      previous.damageDone ||
      previous.damageRoll !== undefined
    ) {
      record(
        b,
        t.name +
          " · compare " +
          damage.formula +
          " persistent " +
          damage.label +
          " with existing damage. Keep the stronger effect.",
      );
      return;
    }
    if (+before[1] >= +after[1]) return;
    t.effects.splice(t.effects.indexOf(previous), 1);
  }
  t.effects.push({
    label: "Persistent " + damage.label,
    damageType: damage.label,
    damage: damage.formula,
    timing: "persistent",
    source: p.actor,
    dc: 15,
    value: 1,
    public: false,
  });
  record(b, t.name + " · " + damage.formula + " persistent " + damage.label);
}
