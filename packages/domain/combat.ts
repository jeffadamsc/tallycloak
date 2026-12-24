import {
  record,
  triggerTimes,
  type Battle,
  type Combatant,
  type PendingAction,
} from "./battle.ts";
import {
  applyDamageParts,
  checkHazardStat,
  hazard,
  healBattle,
  previewDamageParts,
  type Impact,
} from "./battle-damage.ts";
import { shardDamage } from "../content/spell-guides.ts";
import type { Part } from "./damage.ts";
import { exertAir, loseAir } from "./battle-environment.ts";
import {
  channel,
  channelHeals,
  combatSpell,
  conditionEffects,
  queueSpellDamage,
  spellTargetCount,
} from "./battle-magic.ts";
import {
  castCheck,
  checkHealing,
  effectValue as effect,
  hasTrait,
  immuneTo,
  keywords,
  offGuard,
  targetingCheck,
} from "./creature-rules.ts";
import { degree, degrees, die, rollDice, type Degree } from "./dice.ts";
import {
  addEffect,
  canReact,
  initiativePenalty,
  useReady,
} from "./initiative.ts";
import { npcActionSchema, type NpcAction } from "./npcs.ts";

export const combatKinds = [
  "Strike",
  "Spell attack",
  "Save",
  "Skill",
  "Move",
  "Healing",
  "Damage",
  "Special",
] as const;
export type CombatAction = NpcAction & {
  kind: (typeof combatKinds)[number];
  ability?: number;
  weapon?: number;
  linkedSpell?: number;
  area?: boolean;
  agile?: boolean;
  attackTrait?: boolean;
  ammunition?: boolean;
  nonlethal?: boolean;
  weaponNonlethal?: boolean;
  dexterityAttack?: boolean;
  strengthDamage?: boolean;
  spellDC?: boolean;
  skill?: string;
};
export type Target = {
  id: string;
  face?: number;
  saveFace?: number;
  shards?: number;
  amount?: number;
  distance?: number;
  cover?: number;
  flank?: boolean;
  adjustment?: number;
  throughWater?: boolean;
  concealed?: boolean;
  flat?: number;
  unseen?: boolean;
};
export const specialMovement = ["Fly", "Swim", "Climb", "Burrow"];
export type ActionInput = {
  action: CombatAction;
  targets: Target[];
  flat?: number;
  recharge?: number;
  second?: { face?: number; rolled?: number };
  sneakAttack?: boolean;
  silent?: boolean;
  viciousSwing?: boolean;
  distance?: number;
  destination?: string;
  movementLimit?: number;
  rolled?: number;
  traits?: string;
  extraDamage?: {
    type?: string;
    formula: string;
    kind?: "normal" | "precision" | "critical";
  }[];
};
type Response = {
  actor: string;
  at?: PendingAction["at"];
  mode: "Ready" | "Reaction" | "Free action";
  input: ActionInput;
};

export const pairedStrike = (a: CombatAction) =>
  a.kind === "Strike" &&
  (a.name === "Flurry of Blows" || a.name === "Hunted Shot");
function reactiveStrike(a: CombatAction) {
  return (
    a.cost === "reaction" &&
    a.name.trim().toLowerCase() === "reactive strike" &&
    a.kind === "Strike" &&
    !a.range
  );
}

export function cardAction(f: Combatant, ability: number): CombatAction {
  const entry = f.abilities[ability];
  if (!entry) throw Error("Choose an available ability.");
  // Some activities, including the generated Guard's reaction, call for
  // another Strike on the same card. Keep the activity's cost and uses.
  const strike = entry.strikeId
    ? f.abilities.find(
        (w) =>
          w.id === entry.strikeId &&
          w.attack !== undefined &&
          !w.spell &&
          !w.maneuver &&
          !w.impulse,
      )
    : entry.attack === undefined &&
        (entry.name === "Reactive Strike" ||
          ["guard-2", "brute-1", "archer-1"].includes(entry.id ?? ""))
      ? f.abilities.find(
          (a) =>
            !a.spell &&
            !a.maneuver &&
            !a.impulse &&
            a.cost === 1 &&
            a.attack !== undefined &&
            Boolean(a.range) === (entry.id === "archer-1"),
        )
      : undefined;
  const a = { ...strike, ...entry };
  if (a.cost === "reaction" && !a.trigger)
    a.trigger = a.effect || "Check the trigger.";
  if (a.name === "Ember bloom" && a.id === "caster-1" && !a.spell) {
    a.spell = a.name;
    a.traits = "arcane, concentrate, fire, manipulate";
  }
  if (a.spell === "Glimpse Weakness") delete a.damage;
  if (
    a.spell &&
    a.rank &&
    channel(a.spell) &&
    typeof a.cost === "number" &&
    a.cost > 0
  ) {
    return {
      ...combatSpell(f, a.spell, a.rank, a.cost),
      dc: a.dc ?? f.spellDC,
      offensiveBonus:
        a.offensiveBonus ??
        (a.spell === "Harm"
          ? Number(a.damage?.match(/d8([+-]\d+)$/)?.[1] ?? 0)
          : 0),
      damage:
        a.spell === "Harm"
          ? (a.damage ?? a.rank + "d8")
          : a.rank +
            "d8" +
            (a.offensiveBonus
              ? (a.offensiveBonus > 0 ? "+" : "") + a.offensiveBonus
              : ""),
      ability,
      name: a.name,
      uses: a.uses,
      pool: a.pool,
    };
  }
  return {
    ...a,
    ability,
    kind: a.maneuver
      ? "Skill"
      : a.healing
        ? "Healing"
        : a.save
          ? "Save"
          : a.attack !== undefined
            ? (a.spell && !strike) || a.impulse
              ? "Spell attack"
              : "Strike"
            : a.damage
              ? "Damage"
              : "Special",
    spellDC: !!a.spell,
    ...(a.strikeId && {
      traits: [strike?.traits, entry.traits].filter(Boolean).join(", "),
    }),
    nonlethal: a.weaponNonlethal || keywords(a.traits).includes("nonlethal"),
    area:
      a.area ??
      (!!a.save && /\b(burst|cone|line|emanation|area)\b/i.test(a.effect)),
    ammunition:
      a.ammunition ??
      (!a.impulse && !a.spell && !!a.range && a.attack !== undefined),
  };
}

// Only combine spells which use the Strike result. Save-based spells
// have an independent degree and stay available for a GM ruling.
export function comboOptions(f: Combatant, activity: CombatAction) {
  const smite = activity.name === "Channel Smite";
  if (!smite && activity.name !== "Spellstrike") return;
  const cards = f.abilities.map((_, i) => cardAction(f, i));
  const weapons = cards.filter(
    (w) =>
      w.kind === "Strike" &&
      w.cost === 1 &&
      !w.spell &&
      !w.strikeId &&
      !w.uses &&
      (!smite || !w.range),
  );
  const spells = cards.filter(
    (s) =>
      s.spell &&
      s.rank &&
      (smite
        ? channel(s.spell)
        : s.kind === "Spell attack" &&
          (s.cost === 1 || s.cost === 2) &&
          s.damage &&
          s.spell !== "Disintegrate"),
  );
  return { weapons, spells };
}
export function combineStrike(
  f: Combatant,
  activity: CombatAction,
  weapon: number,
  linkedSpell: number,
): CombatAction {
  const options = comboOptions(f, activity);
  const strike = options?.weapons.find((w) => w.ability === weapon);
  const spell = options?.spells.find((s) => s.ability === linkedSpell);
  if (!strike || !spell) throw Error("Choose an eligible Strike and spell.");
  const smite = activity.name === "Channel Smite";
  return {
    ...strike,
    id: activity.id,
    ability: activity.ability,
    weapon,
    linkedSpell,
    strikeId: strike.id,
    cost: activity.cost,
    name: activity.name,
    spellDC: !smite,
    traits: [
      strike.traits,
      smite ? "divine" : "arcane",
      ...(!smite && keywords(spell.traits).includes("manipulate")
        ? ["manipulate"]
        : []),
    ]
      .filter(Boolean)
      .join(", "),
    effect: (activity.effect + " · " + strike.name + " + " + spell.name).slice(
      0,
      500,
    ),
  };
}
export const isAttack = (a: CombatAction) =>
  a.kind === "Strike" ||
  a.kind === "Spell attack" ||
  (a.kind === "Skill" && !!a.attackTrait);
export { effect as combatEffect };
// Status penalties never stack. Unconscious affects AC and Reflex, while
// Off-Guard and Prone apply separate circumstance penalties.
export function statusPenalty(
  f: Combatant,
  stat?: "AC" | CombatAction["save"] | "Dex" | "Str" | "spell",
) {
  const acOrReflex = stat === "AC" || stat === "Reflex";
  const defense = acOrReflex || stat === "Fortitude" || stat === "Will";
  return Math.max(
    effect(f, "frightened"),
    effect(f, "sickened"),
    defense && effect(f, "fatigued") ? 1 : 0,
    acOrReflex || stat === "Dex" ? effect(f, "clumsy") : 0,
    stat === "Str" ? effect(f, "enfeebled") : 0,
    stat === "Fortitude" ? effect(f, "drained") : 0,
    stat === "Will" || stat === "spell" ? effect(f, "stupefied") : 0,
    acOrReflex && effect(f, "unconscious") ? 4 : 0,
  );
}
export function present(b: Battle, f: Combatant) {
  if (f.out || f.reserve || f.arrival > b.round) return false;
  if (f.controller) {
    if (f.bond === "Summon" && !f.acted) return false;
    return (
      b.order.includes(f.controller) ||
      b.fighters.some((owner) => owner.id === f.controller && owner.delayed)
    );
  }
  return f.kind === "simple" || f.delayed || b.order.includes(f.id);
}
export function priorAttacks(b: Battle, f: Combatant) {
  if (f.bond === "Mounted companion" && f.controller === b.current)
    return b.fighters.find((owner) => owner.id === f.controller)!.attacks;
  return f.id === b.current || f.controller === b.current ? f.attacks : 0;
}
export function mountOf(b: Battle, rider: string) {
  return b.fighters.find(
    (m) =>
      m.controller === rider &&
      m.bond === "Mounted companion" &&
      m.hp > 0 &&
      present(b, m),
  );
}
export function canAct(b: Battle, f: Combatant) {
  return (
    present(b, f) &&
    (!f.controller || (f.controller === b.current && f.acted === b.round)) &&
    !f.delayed &&
    f.hp > 0 &&
    !["dying", "dead", "unconscious", "petrified", "stunned"].some((label) =>
      effect(f, label),
    )
  );
}
function actor(b: Battle, id: string | null) {
  const f = b.fighters.find((f) => f.id === id);
  if (!f || !canAct(b, f)) throw Error("This participant cannot act.");
  return f;
}
function target(b: Battle, id: string) {
  const f = b.fighters.find((f) => f.id === id);
  if (!f || !present(b, f)) throw Error("Choose a target in the encounter.");
  return f;
}
function number(value: number, min = 0, max = 99999) {
  if (!Number.isInteger(value) || value < min || value > max)
    throw Error("Enter a whole number from " + min + " to " + max + ".");
  return value;
}
function reason(text: string) {
  if (!text.trim()) throw Error("Explain the ruling.");
  return text.trim();
}

export function checkModifiers(
  f: Combatant,
  t: Combatant,
  a: CombatAction,
  choice: Target,
  prior = f.attacks,
  mounted = false,
) {
  const distance = number(choice.distance ?? 0);
  const ranged = a.kind === "Strike" && !!a.range;
  const underwater =
    f.environment === "underwater" || t.environment === "underwater";
  const throughWater = underwater || choice.throughWater;
  const waterPenalty =
    throughWater &&
    (a.kind === "Strike" || a.kind === "Spell attack") &&
    ["bludgeoning", "slashing"].includes(a.damageType?.toLowerCase() ?? "") &&
    !(a.kind === "Strike" && !ranged && f.underwaterMarauder)
      ? 2
      : 0;
  const range =
    a.range !== undefined && ranged && underwater ? a.range / 2 : a.range;
  const reach = a.reach ?? (a.kind === "Strike" && !ranged ? 5 : undefined);
  if (range !== undefined && distance > range * (ranged ? 6 : 1))
    throw Error("Beyond range.");
  if (reach !== undefined && !a.range && distance > reach)
    throw Error("Beyond reach.");
  if (choice.flank && (a.kind !== "Strike" || ranged))
    throw Error("Apply flanking to melee Strikes only.");
  const rangePenalty = ranged
    ? 2 * Math.max(0, Math.ceil(distance / range!) - 1)
    : 0;
  const flurry =
    t.effects.some((e) => e.label === "Hunted prey" && e.source === f.id) &&
    f.abilities.some((e) => e.hunterEdge === "Flurry");
  const penalty =
    isAttack(a) && !reactiveStrike(a)
      ? Math.min(2, prior) *
        (flurry ? (a.agile ? 2 : 3) - Number(f.level >= 17) : a.agile ? 4 : 5)
      : 0;
  const cover =
    choice.cover === 1 && a.id === "archer-1" ? 0 : (choice.cover ?? 0);
  if (![0, 1, 2, 4].includes(cover)) throw Error("Choose a level of cover.");
  const exposed =
    choice.flank ||
    choice.unseen ||
    offGuard(t) ||
    (a.kind === "Strike" &&
      !a.range &&
      t.effects.some(
        (e) =>
          e.label === "False opening" &&
          (e.source === f.id || (e.side === f.side && f.side !== "neutral")),
      ));
  const adjustment = number(choice.adjustment ?? 0, -100, 200);
  let dc =
      a.maneuver === "False opening"
        ? 10 + t.perception - initiativePenalty(t, "Perception", false)
        : a.maneuver
          ? 10 +
            (a.maneuver === "Grab"
              ? t.fortitude - statusPenalty(t, "Fortitude")
              : t.reflex - statusPenalty(t, "Reflex"))
          : (a.dc ?? 0),
    bonus = adjustment;
  if ((a.kind === "Healing" || channel(a.spell)) && hazard(t))
    throw Error("Healing requires a living creature.");
  if (a.kind === "Save" && !channelHeals(a, t)) {
    if (!a.save || a.dc === undefined) throw Error("Choose a save and DC.");
    checkHazardStat(t, a.save);
    if (!a.fixedDC) dc -= statusPenalty(f, a.spellDC ? "spell" : undefined);
    const save = { Fortitude: t.fortitude, Reflex: t.reflex, Will: t.will }[
      a.save
    ];
    bonus +=
      save +
      (keywords(a.traits).includes("fear")
        ? effect(t, "Courageous Anthem")
        : 0) -
      statusPenalty(t, a.save) +
      (effect(t, "Soothe") && keywords(a.traits).includes("mental") ? 2 : 0) +
      (a.save === "Reflex" && a.area && cover >= 2 ? cover : 0) -
      (a.save === "Reflex" && mounted ? 2 : 0);
  } else {
    bonus += (a.attack ?? 0) - penalty - rangePenalty;
    if (a.kind === "Skill")
      bonus -= initiativePenalty(
        f,
        a.maneuver === "False opening"
          ? "Deception"
          : a.maneuver
            ? "Athletics"
            : (a.skill ?? a.name),
        false,
      );
    // Attack-trait skills use MAP. Only attack rolls take Prone's penalty.
    if (a.kind === "Strike" || a.kind === "Spell attack") {
      checkHazardStat(t, "AC");
      bonus += effect(f, "Courageous Anthem");
      const spell = a.kind === "Spell attack";
      const switchTrait =
        !spell &&
        a.weaponNonlethal !== undefined &&
        a.weaponNonlethal !== !!a.nonlethal;
      if (effect(f, "prone") || switchTrait || waterPenalty) bonus -= 2;
      bonus -= statusPenalty(
        f,
        a.impulse
          ? undefined
          : spell
            ? "spell"
            : (a.dexterityAttack ?? ranged)
              ? "Dex"
              : "Str",
      );
      dc = t.ac + cover - (exposed ? 2 : 0) - statusPenalty(t, "AC");
    }
  }
  return {
    bonus,
    dc,
    penalty,
    rangePenalty,
    ...(waterPenalty && { waterPenalty }),
  };
}

type Result = PendingAction["results"][number];
export function describeRoll(r: Result) {
  const c = r.check;
  if (!c) return r.summary;
  return (
    r.summary +
    " · d20 " +
    c.face +
    " " +
    (c.bonus < 0 ? "− " : "+ ") +
    Math.abs(c.bonus) +
    " = " +
    (c.face + c.bonus) +
    " vs DC " +
    c.dc
  );
}
function damageFactor(p: PendingAction, d?: Degree) {
  const i = d === undefined ? 0 : degrees.indexOf(d);
  return {
    attack: [0, 0, 1, 2],
    basic: [2, 1, 0.5, 0],
    save: [1, 1, 0, 0],
    check: [0, 0, 1, 1],
    flat: [1, 1, 1, 1],
  }[p.scaling ?? "flat"][i];
}

// Resolve a whole blow at once. Only mixed results need their original
// components to apply type-specific defenses, including precision resistance.
// Older saves and explicit single-total rulings already have scaled damage.
function damageInput(
  p: PendingAction,
  r: Result,
  recalculate = false,
): [Part[], Impact] {
  const options = { ...r, traits: p.traits };
  if (!recalculate && r.final !== undefined)
    return [[{ type: r.type, amount: r.final }], { ...options, exact: true }];
  if (r.prevented) return [[{ type: r.type, amount: 0 }], options];
  if (!recalculate && (!p.extraDamage || r.manualDamage || r.follow))
    return [[{ type: r.type, amount: r.damage }], options] as const;
  const parts = [
    { type: r.type, amount: r.baseRoll ?? p.rolled ?? 0 },
    ...(p.extraDamage ?? []),
  ];
  return [
    parts,
    {
      ...options,
      factor: damageFactor(p, r.degree),
      attack: p.scaling === "attack",
    },
  ] as const;
}

export function previewResult(t: Combatant, p: PendingAction, r: Result) {
  return previewDamageParts(t, ...damageInput(p, r));
}

function scale(p: PendingAction, t: Combatant, r: Result) {
  delete r.manualDamage;
  r.critical =
    p.scaling === "basic" || p.scaling === "save"
      ? r.degree === "Critical failure"
      : r.degree === "Critical success";
  if (r.healing) {
    r.damage = number(
      (p.rolled ?? 0) + (r.energy && p.cost === 2 ? 8 * (p.rank ?? 1) : 0),
    );
    return;
  }
  const follow = r.follow;
  if (follow?.kind === "Fortitude") {
    const hit = r.degree === "Success" || r.degree === "Critical success";
    follow.degree = shifted(
      follow.face,
      follow.bonus,
      follow.dc,
      r.critical ? -1 : 0,
    );
    r.damage = hit
      ? number(
          Math.floor(
            follow.rolled * [2, 1, 0.5, 0][degrees.indexOf(follow.degree)],
          ),
        )
      : 0;
    r.critical = hit && follow.degree === "Critical failure";
    return;
  }
  const { lines } = previewDamageParts(t, ...damageInput(p, r, true));
  r.damage = number(lines.reduce((sum, line) => sum + line.scaled, 0));
  if (follow) {
    const secondHit =
      follow.degree === "Success" || follow.degree === "Critical success";
    const secondCritical = follow.degree === "Critical success";
    const missed = r.degree !== "Success" && r.degree !== "Critical success";
    const second = previewDamageParts(
      t,
      [
        { type: r.type, amount: follow.rolled },
        ...(missed && r.glimpse
          ? [
              {
                type: r.type,
                amount: r.glimpse.value,
                kind: "precision" as const,
              },
            ]
          : []),
      ],
      { attack: true, factor: secondHit ? (secondCritical ? 2 : 1) : 0 },
    );
    r.damage = number(
      r.damage + second.lines.reduce((sum, l) => sum + l.scaled, 0),
    );
    r.critical ||= secondCritical;
  }
}
export function perception(b: Battle, f: Combatant, t: Combatant) {
  const seen = (observer: string, target: string) =>
    b.detection.find((d) => d.observer === observer && d.target === target)
      ?.state;
  const notice = seen(t.id, f.id);
  return { seen: seen(f.id, t.id), unseen: !!notice && notice !== "observed" };
}
function shifted(face: number, bonus: number, dc: number, shift = 0) {
  const grade = degree(face, bonus, dc);
  return degrees[Math.max(0, Math.min(3, degrees.indexOf(grade) + shift))];
}
function calculate(
  f: Combatant,
  t: Combatant,
  choice: Target,
  a: CombatAction,
  p: PendingAction,
  prior: number,
  mounted: boolean,
  seen?: string,
): Result {
  const { bonus, dc, penalty, rangePenalty, waterPenalty } = checkModifiers(
    f,
    t,
    a,
    choice,
    prior,
    mounted,
  );
  if (p.rolled || p.extraDamage) checkHazardStat(t, "HP");
  const energy = channel(a.spell)
    ? a.spell === "Heal"
      ? "vitality"
      : "void"
    : undefined;
  const r: Result = {
    target: t.id,
    ...(choice.cover && { acBonus: choice.cover }),
    summary: "",
    damage: 0,
    type: a.damageType || "untyped",
    nonlethal:
      !!a.nonlethal ||
      !!p.traits
        ?.split(/[,;\n]/)
        .some((trait) => trait.trim().toLowerCase() === "nonlethal"),
    critical: false,
    block: 0,
    healing: a.kind === "Healing" || channelHeals(a, t),
    ...(energy && { energy }),
  };
  if (energy && !r.healing && p.offensiveBonus)
    r.baseRoll = Math.max(1, (p.rolled ?? 0) + p.offensiveBonus);
  if (choice.shards && a.spell === "Force Barrage") {
    r.shards = choice.shards;
    r.baseRoll = choice.amount;
  }
  const tags = keywords(p.traits);
  const immune = tags.find(
    (word) =>
      immuneTo(t, word) &&
      (!energy || word !== "healing") &&
      (!r.healing || word !== energy) &&
      ![
        "fire",
        "cold",
        "electricity",
        "acid",
        "sonic",
        "void",
        "vitality",
      ].includes(word),
  );
  const flat = a.area ? 0 : targetingCheck(f, t, seen, choice.concealed);
  const roll = flat ? number(choice.flat ?? die(20), 1, 20) : 0;
  const visibility = flat ? "Targeting " + roll + " vs DC " + flat : "";
  if (
    a.rider?.immunity &&
    t.effects.some(
      (e) => e.source === f.id && e.label === "Immune · " + a.rider!.label,
    )
  )
    r.prevented = "Temporarily immune";
  else if (flat && roll < flat) r.prevented = visibility + " · missed";
  else if (
    a.spell === "Void Warp" &&
    (hasTrait(t, "undead") || hasTrait(t, "construct") || hazard(t))
  )
    r.prevented = "Void Warp requires a living creature.";
  else if (
    !a.area &&
    tags.includes("mental") &&
    (hasTrait(t, "Swarm Mind") ||
      (hasTrait(t, "swarm") && t.abilities.some((w) => w.id === "bites")))
  )
    r.prevented = "Immune · Swarm Mind";
  else if (immune) r.prevented = "Immune · " + immune;
  else if (energy && immuneTo(t, "healing"))
    r.prevented = "Not affected by " + a.spell;
  if (r.prevented) {
    r.summary = r.prevented;
    return r;
  }
  if (r.healing) checkHealing(t, energy);
  r.summary = [
    visibility,
    r.shards &&
      r.shards +
        " shard" +
        (r.shards === 1 ? "" : "s") +
        " · " +
        r.baseRoll +
        " force",
  ]
    .filter(Boolean)
    .join(" · ");
  if (!r.healing && p.scaling !== "flat") {
    const face = number(choice.face ?? die(20), 1, 20);
    r.check = { face, bonus, dc };
    if (
      tags.includes("incapacitation") &&
      t.level > (a.rank && a.spell ? 2 * a.rank : f.level)
    )
      r.degreeShift = a.kind === "Save" ? 1 : -1;
    r.degree = shifted(face, bonus, dc, r.degreeShift);
    const breakdown = [
      a.kind === "Save" ? a.save : a.kind,
      visibility,
      r.degreeShift && "incapacitation",
      waterPenalty && "water −2",
      choice.unseen && "unseen attacker",
      penalty && "MAP -" + penalty,
      rangePenalty && "range -" + rangePenalty,
      mounted && a.save === "Reflex" && "mounted −2",
      choice.cover && "cover " + choice.cover,
      choice.flank && "flanking",
      choice.distance && choice.distance + " ft",
      choice.adjustment && "adjustment " + choice.adjustment,
    ];
    r.summary = breakdown.filter(Boolean).join(" · ");
  }
  scale(p, t, r);
  return r;
}
export function usesSpent(f: Combatant, i: number, round?: number) {
  if (
    round !== undefined &&
    f.recharges?.some((c) => c.ability === i && c.round <= round)
  )
    return 0;
  const pool = f.abilities[i]?.pool;
  return pool
    ? f.abilities.reduce(
        (n, a, index) => n + (a.pool === pool ? (f.spent[index] ?? 0) : 0),
        0,
      )
    : (f.spent[i] ?? 0);
}

function useAbility(f: Combatant, index: number, round?: number) {
  const card = f.abilities[index];
  if (!card?.uses) return;
  while (f.spent.length <= index) f.spent.push(0);
  if (card.recharge && !usesSpent(f, index, round)) f.spent[index] = 0;
  if (usesSpent(f, index) >= card.uses) throw Error("No uses left.");
  f.spent[index]++;
}

function spend(
  f: Combatant,
  a: CombatAction,
  mode?: Response["mode"],
  swing = false,
  round?: number,
) {
  const card = a.ability === undefined ? undefined : f.abilities[a.ability];
  if (a.ability !== undefined && !card)
    throw Error("Choose an available ability.");
  const variable =
    card &&
    (channel(card.spell) || card.spell === "Force Barrage") &&
    typeof a.cost === "number" &&
    a.cost > 0;
  const cost = swing ? 2 : variable ? a.cost : (card?.cost ?? a.cost);
  if (mode === "Free action" && cost !== 0)
    throw Error("Choose a free action.");
  if (
    mode === "Ready" &&
    (cost === "reaction" || cost > 1 || (cost === 0 && a.trigger))
  )
    throw Error("Ready a single action or an untriggered free action.");
  if (mode === "Reaction" && cost !== "reaction")
    throw Error("Choose a reaction.");
  if (!mode) {
    if (cost === "reaction" || f.actions < cost)
      throw Error("Not enough actions or a reaction is required.");
    if (f.hasteAction && cost > 0) {
      if (
        cost === 1 &&
        ((a.kind === "Strike" && !a.strikeId) ||
          (a.kind === "Move" && a.name === "Stride"))
      )
        delete f.hasteAction;
      else if (cost === f.actions)
        throw Error("The Haste action requires a Strike or Stride.");
    }
    f.actions -= cost;
  }
  if (a.ability !== undefined) useAbility(f, a.ability, round);
  if (a.linkedSpell !== undefined) useAbility(f, a.linkedSpell, round);
  const weapon = a.strikeId ?? card?.id;
  if (a.kind === "Strike" && a.reload && weapon) {
    if (f.unloaded?.includes(weapon))
      throw Error("Reload this weapon before firing again.");
    (f.unloaded ??= []).push(weapon);
  }
  if (a.ammunition && f.ammo !== undefined) {
    const need = pairedStrike(a) ? 2 : 1;
    if (f.ammo < need) throw Error("No ammunition left.");
    f.ammo -= need;
  }
  return mode ? 0 : Number(cost);
}

function prepare(
  b: Battle,
  f: Combatant,
  input: ActionInput,
  prior: number,
  mode?: Response["mode"],
) {
  let { targets } = input;
  const a = { ...input.action };
  const spellstrike = a.name === "Spellstrike";
  if (spellstrike && effect(f, "Spellstrike expended"))
    throw Error("Recharge Spellstrike before using it again.");
  const linked =
    a.linkedSpell !== undefined ? cardAction(f, a.linkedSpell) : undefined;
  if (linked) {
    if (a.weapon === undefined || a.ability === undefined || input.viciousSwing)
      throw Error("Choose a Strike for the activity.");
    const combo = combineStrike(
      f,
      cardAction(f, a.ability),
      a.weapon,
      a.linkedSpell!,
    );
    if (a.kind !== "Strike") Object.assign(a, combo);
  }
  const traits = [
    ...new Set([
      ...keywords(a.traits),
      ...keywords(input.traits),
      ...(a.area ? ["area"] : []),
    ]),
  ];
  if (
    a.kind === "Strike" &&
    a.nonlethal === false &&
    traits.includes("nonlethal")
  )
    traits.splice(traits.indexOf("nonlethal"), 1);
  const physicalAttack =
    isAttack(a) || traits.includes("attack") || traits.includes("manipulate");
  const escape =
    a.kind === "Skill" && /^(escape|force open)$/i.test(a.name.trim());
  if (
    a.kind !== "Strike" &&
    physicalAttack &&
    (effect(f, "paralyzed") || (effect(f, "restrained") && !escape))
  )
    throw Error("This participant cannot attack or manipulate.");
  if (a.strikeId && a.attack === undefined)
    throw Error("Choose a valid linked Strike.");
  const submerged = f.environment === "underwater";
  if (
    submerged &&
    (traits.includes("fire") ||
      a.damageType?.toLowerCase() === "fire" ||
      keywords(linked?.traits).includes("fire") ||
      linked?.damageType?.toLowerCase() === "fire")
  )
    throw Error("Fire actions cannot be used underwater.");
  const components = [...(input.extraDamage ?? [])];
  if (
    a.secondary &&
    a.spell &&
    a.damage &&
    a.kind !== "Special" &&
    a.kind !== "Healing"
  )
    components.push(a.secondary);
  const extra = components.filter(
    (d) => !submerged || (d.type ?? a.damageType)?.toLowerCase() !== "fire",
  );
  if (linked) {
    const smite = channel(linked.spell);
    if (targets.length !== 1) throw Error("Choose a single Strike target.");
    if (!smite || !channelHeals(linked, target(b, targets[0].id))) {
      extra.push({ formula: linked.damage!, type: linked.damageType });
      if (linked.secondary) extra.push(linked.secondary);
    }
  }
  if (input.viciousSwing) {
    const dieSize = a.damage?.match(/\d+d(4|6|8|10|12)\b/i)?.[1];
    if (mode || a.kind !== "Strike" || a.range || !dieSize || a.cost !== 1)
      throw Error("Choose a melee Strike with a weapon damage die.");
    if (f.flourishRound === b.round)
      throw Error("Already used a flourish this round.");
    f.flourishRound = b.round;
    a.name = ("Vicious Swing · " + a.name).slice(0, 100);
    a.cost = 2;
    extra.push({
      formula: (f.level >= 18 ? 3 : f.level >= 10 ? 2 : 1) + "d" + dieSize,
    });
  }
  if (input.sneakAttack) {
    const choice = targets[0];
    const t = choice && target(b, choice.id);
    if (
      !t ||
      a.kind !== "Strike" ||
      !(offGuard(t) || choice.flank || perception(b, f, t).unseen)
    )
      throw Error("Choose an eligible Strike against an off-guard target.");
    const count = 1 + [5, 11, 17].filter((level) => level <= f.level).length;
    extra.push({ formula: count + "d6", kind: "precision" });
  }
  const mark =
    a.kind === "Strike" && targets.length === 1
      ? target(b, targets[0].id)
          .effects.filter(
            (e) =>
              e.label === "Glimpse Weakness" &&
              e.source &&
              e.source !== f.id &&
              f.side !== "neutral" &&
              b.fighters.some((c) => c.id === e.source && c.side === f.side),
          )
          .sort((x, y) => y.value - x.value)[0]
      : undefined;
  if (mark) extra.push({ formula: String(mark.value), kind: "precision" });
  npcActionSchema.parse(a);
  const pair = pairedStrike(a);
  if (pair) {
    if (input.viciousSwing || f.flourishRound === b.round)
      throw Error("Already used a flourish this round.");
    f.flourishRound = b.round;
  }
  if (a.rage && (effect(f, "Fatigued") || effect(f, "Rage")))
    throw Error("Cannot Rage while fatigued or raging.");
  const cost = spend(f, a, mode, input.viciousSwing, b.round);
  if (spellstrike)
    f.effects.push({
      label: "Spellstrike expended",
      value: 1,
      public: false,
      timing: "manual",
    });
  const attack = isAttack(a);
  const reactive = reactiveStrike(a);
  if (
    reactive &&
    (targets[0]?.id !== b.suspended?.at(-1)?.actor || targets[0]?.id === f.id)
  )
    throw Error("Reactive Strike must target the triggering foe.");
  if (
    attack &&
    f.bond === "Familiar" &&
    !(a.kind === "Skill" && /^(escape|force open)$/i.test(a.name.trim()))
  )
    throw Error(
      "A familiar can use attack actions only to Escape or Force Open.",
    );
  if (
    attack &&
    !reactive &&
    (f.id === b.current || f.controller === b.current)
  ) {
    f.attacks = number(
      prior + (input.viciousSwing || pair || spellstrike ? 2 : 1),
      0,
      100,
    );
    if (f.id === b.current || f.bond === "Mounted companion") {
      for (const other of b.fighters)
        if (
          other.id === b.current ||
          (other.controller === b.current &&
            other.bond === "Mounted companion" &&
            present(b, other))
        )
          other.attacks = f.attacks;
    }
  }
  if (new Set(targets.map((t) => t.id)).size !== targets.length)
    throw Error("Choose each target once.");
  if (!targets.length && a.kind !== "Special" && a.kind !== "Move")
    throw Error("Choose a target.");
  const limit = spellTargetCount(a);
  if (
    targets.length > 1 &&
    (attack || targets.length > (limit ?? (a.area ? 500 : 1)))
  )
    throw Error("Choose a single target or an area effect.");
  const p: PendingAction = {
    actor: f.id,
    action: a.name,
    trigger: a.trigger || a.kind,
    at: "Declaration",
    effect: a.effect,
    ...(a.spell && { spell: a.spell }),
    ...(a.rank && { rank: a.rank }),
    ...(reactive && { reactiveStrike: true }),
    ...(a.reloadId && { reloadId: a.reloadId }),
    ...(a.rage && { rage: a.rage }),
    ...(a.rider && { rider: a.rider }),
    ...(a.maneuver && { maneuver: a.maneuver }),
    ...(a.name === "Hunt Prey" && { huntPrey: true }),
    ...((a.name === "Recharge Spellstrike" ||
      (a.spell &&
        keywords(a.traits).includes("magus") &&
        a.pool === "Focus Points")) && { rechargeSpellstrike: true }),
    ...(a.kind === "Strike" && (a.range ? { ranged: true } : { melee: true })),
    ...(a.offensiveBonus && { offensiveBonus: a.offensiveBonus }),
    cost,
    attack,
    eligible: b.fighters
      .filter((other) => canAct(b, other))
      .map((other) => other.id),
    scaling:
      a.kind === "Save"
        ? a.basic
          ? "basic"
          : "save"
        : a.kind === "Skill"
          ? "check"
          : attack
            ? "attack"
            : "flat",
    results: [],
  };
  if (a.recharge && a.ability !== undefined) {
    p.recharge = number(input.recharge ?? die(a.recharge), 1, a.recharge);
    f.recharges = [
      ...(f.recharges ?? []).filter((c) => c.ability !== a.ability),
      { ability: a.ability, round: b.round + p.recharge },
    ];
    record(b, a.name + " recharges in round " + (b.round + p.recharge));
  }
  const casting =
    !a.impulse && (!!a.spell || !!a.spellDC || a.kind === "Spell attack");
  const castDC = castCheck(f, casting, traits.join(","));
  if (castDC) {
    const roll = number(input.flat ?? die(20), 1, 20);
    const message = f.name + " · flat check " + roll + " vs DC " + castDC;
    record(b, message);
    if (roll < castDC) p.failedCheck = message + " · action lost";
  }
  if (p.failedCheck) {
    p.eligible = [];
  } else if (a.kind === "Move") {
    const dismount = a.name === "Dismount";
    if (mountOf(b, f.id) && !dismount)
      throw Error("Dismount before moving independently.");
    if (dismount && !mountOf(b, f.id))
      throw Error("This participant is not mounted.");
    if (
      ["immobilized", "grabbed", "restrained", "paralyzed"].some((label) =>
        effect(f, label),
      )
    )
      throw Error("This participant cannot move.");
    if (!!effect(f, "prone") !== (a.name === "Stand" || a.name === "Crawl"))
      throw Error(
        "Only prone creatures can Stand or Crawl. Stand before moving normally.",
      );
    if (a.name === "Stand") {
      p.stand = true;
    } else {
      const special = specialMovement.includes(a.name);
      const limit = special ? number(input.movementLimit ?? 0, 1) : f.speed;
      const distance = dismount
        ? 5
        : number(input.distance ?? 0, a.name === "Fly" ? 0 : 1);
      const short = a.name === "Step" || a.name === "Crawl";
      if (
        (!dismount && distance > limit) ||
        (short && (f.speed < 10 || distance !== 5))
      )
        throw Error("Check Speed and distance.");
      if (!input.destination?.trim() || input.destination.length > 500)
        throw Error("Enter a destination.");
      p.destination = input.destination.trim();
      if (dismount) p.dismount = true;
      p.trigger = a.name + " " + distance + " ft";
    }
  } else {
    if (
      a.kind === "Strike" &&
      (effect(f, "paralyzed") || effect(f, "restrained"))
    )
      throw Error("This participant cannot Strike.");
    if (traits.length) {
      p.traits = traits.join(", ");
      if (p.traits.length > 500) throw Error("Shorten the traits.");
    }
    if (a.kind === "Healing" && !a.damage && !input.rolled)
      throw Error("Enter a healing amount.");
    const attackBonus =
      a.kind === "Strike" || a.kind === "Spell attack"
        ? effect(f, "Courageous Anthem") +
          (a.kind === "Strike" && !a.range
            ? Math.floor(effect(f, "Rage") / (a.agile ? 2 : 1))
            : 0)
        : 0;
    if (a.spell === "Force Barrage" && limit && a.kind === "Damage") {
      const counts = targets.map((t, i) =>
        number(t.shards ?? (i ? 1 : limit - targets.length + 1), 1, limit),
      );
      if (counts.reduce((s, n) => s + n, 0) !== limit)
        throw Error("Assign exactly " + limit + " shards.");
      if (
        input.rolled !== undefined &&
        targets.some((t) => t.amount !== undefined)
      )
        throw Error("Enter a total or individual shard amounts.");
      let remaining = input.rolled,
        left = limit;
      targets = targets.map((t, i) => {
        const n = counts[i];
        const amount = number(
          t.amount ??
            (remaining === undefined
              ? Math.max(
                  1,
                  rollDice(shardDamage(n)).total + (a.offensiveBonus ?? 0),
                )
              : Math.floor((remaining * n) / left)),
        );
        if (remaining !== undefined) remaining -= amount;
        left -= n;
        return { ...t, shards: n, amount };
      });
      p.rolled = number(targets.reduce((s, t) => s + t.amount!, 0));
      p.formula = shardDamage(limit);
    } else if (a.spell === "Glimpse Weakness") {
      if (!targets.length) throw Error("Choose a target.");
    } else if (a.damage || input.rolled !== undefined) {
      const penalty =
        a.kind === "Strike" &&
        (a.strengthDamage ?? !a.range) &&
        input.rolled === undefined
          ? effect(f, "enfeebled")
          : 0;
      p.rolled = number(
        (input.rolled ??
          Math.max(
            1,
            rollDice(channel(a.spell) && a.rank ? a.rank + "d8" : a.damage!)
              .total - penalty,
          )) + attackBonus,
      );
      p.formula =
        (a.damage || "Manual") +
        (penalty ? " − " + penalty + " (enfeebled)" : "") +
        (attackBonus ? " + " + attackBonus + " (effects)" : "");
    }
    if (extra.length) {
      if (a.kind === "Healing" || channel(a.spell) || extra.length > 8)
        throw Error("Use up to 8 additional damage rolls on damaging actions.");
      p.extraDamage = extra.map(({ formula, type, kind = "normal" }) => {
        if (kind === "critical" && p.scaling !== "attack")
          throw Error("Critical-only damage requires an attack roll.");
        const damageType = type?.trim() || a.damageType?.trim() || "untyped";
        if (damageType.length > 100 || formula.length > 140)
          throw Error("Shorten the damage type or formula.");
        return {
          type: damageType,
          kind,
          formula,
          amount: number(Math.max(0, rollDice(formula).total)),
        };
      });
    }
    p.results = targets.map((choice) => {
      const t = target(b, choice.id);
      const { seen, unseen } = perception(b, f, t);
      const result = calculate(
        f,
        t,
        { ...choice, unseen, distance: choice.distance ?? input.distance },
        { ...a, traits: p.traits },
        p,
        prior,
        !!mountOf(b, choice.id),
        seen,
      );
      if (
        !result.prevented &&
        (pair || (a.spell === "Disintegrate" && a.kind === "Spell attack"))
      ) {
        if (!pair) checkHazardStat(t, "Fortitude");
        const face = number(
          (pair ? input.second?.face : choice.saveFace) ?? die(20),
          1,
          20,
        );
        const { bonus, dc } = pair
          ? checkModifiers(
              f,
              t,
              a,
              {
                ...choice,
                unseen,
                distance: choice.distance ?? input.distance,
              },
              prior + 1,
            )
          : {
              bonus: t.fortitude - statusPenalty(t, "Fortitude"),
              dc: (a.dc ?? f.spellDC ?? 0) - statusPenalty(f, "spell"),
            };
        const rolled = pair
          ? number(
              (input.second?.rolled ??
                Math.max(
                  1,
                  rollDice(a.damage!).total -
                    (a.strengthDamage ? effect(f, "enfeebled") : 0),
                )) + attackBonus,
            )
          : (p.rolled ?? 0);
        result.follow = {
          kind: pair ? "Strike" : "Fortitude",
          face,
          bonus,
          dc,
          rolled,
          degree: degree(face, bonus, dc),
        };
      }
      if (mark) result.glimpse = { source: mark.source!, value: mark.value };
      if (result.follow) scale(p, t, result);
      return result;
    });
    if (a.spell === "Chain Lightning") stopChain(p);
  }
  if (attack || casting) exertAir(b, f, casting && !input.silent);
  b.pending = p;
  record(
    b,
    [
      f.name,
      mode ?? cost + (cost === 1 ? " action" : " actions"),
      p.action,
      p.trigger,
      p.destination,
      p.formula && p.formula + " = " + p.rolled,
      p.traits,
      ...(p.extraDamage ?? []).map(
        (d) =>
          d.formula + " = " + d.amount + " " + d.type + " (" + d.kind + ")",
      ),
    ]
      .filter(Boolean)
      .join(" · "),
  );
  for (const r of p.results)
    record(
      b,
      [target(b, r.target).name, describeRoll(r), r.degree]
        .filter(Boolean)
        .join(" · "),
    );
  return b;
}

function stopChain(p: PendingAction) {
  let stopped = false;
  for (const r of p.results) {
    if (stopped && !r.prevented) r.prevented = "Chain stopped";
    if (!stopped && r.prevented === "Chain stopped") delete r.prevented;
    if (!r.prevented && r.degree === "Critical success") stopped = true;
  }
}
export function declareAction(
  b: Battle,
  input: ActionInput,
  actorId: string | null = b.current,
) {
  if (
    b.paused ||
    b.pending ||
    b.phase !== "act" ||
    !b.current ||
    b.fighters.some((f) => f.heroicRecovery)
  )
    throw Error("Resume the turn and finish the current action first.");
  const next = structuredClone(b);
  const f = actor(next, actorId);
  if (f.id !== b.current && (f.controller !== b.current || !f.actions))
    throw Error(
      "Choose the current participant or their commanded minion with actions left.",
    );
  return prepare(next, f, input, priorAttacks(next, f));
}
function pending(b: Battle) {
  if (b.paused || !b.pending || b.fighters.some((f) => f.heroicRecovery))
    throw Error("No active interrupt to resolve.");
  return b.pending;
}
function spendReaction(f: Combatant) {
  if (!canReact(f)) throw Error("No reaction available.");
  f.reaction = false;
  delete f.ready;
}
// A response uses up that creature's opportunity for this trigger only.
// Advancing to a later trigger closes all earlier ones for this action.
export function triggerOptions(p: PendingAction) {
  return triggerTimes
    .slice(triggerTimes.indexOf(p.at ?? "Declaration"))
    .filter(
      (at) =>
        at === "Declaration" ||
        p.results.some((r) =>
          at === "Check" ? !!r.check : r.damage > 0 && !r.healing,
        ),
    );
}
export function responders(b: Battle, at: PendingAction["at"]) {
  const p = pending(b);
  return b.fighters.filter(
    (f) =>
      canAct(b, f) &&
      (at !== (p.at ?? "Declaration") || p.eligible.includes(f.id)),
  );
}
function takeTrigger(
  b: Battle,
  p: PendingAction,
  id: string,
  at: NonNullable<PendingAction["at"]>,
) {
  if (!triggerOptions(p).includes(at))
    throw Error("That trigger is unavailable.");
  const eligible = responders(b, at).map((f) => f.id);
  if (!eligible.includes(id)) throw Error("Already responded to this trigger.");
  p.at = at;
  p.eligible = eligible.filter((other) => other !== id);
  record(b, p.action + " · " + at + " trigger");
}
export function interrupt(
  b: Battle,
  { actor: id, mode, input, at = "Declaration" }: Response,
) {
  let next = structuredClone(b);
  const p = pending(next);
  const f = actor(next, id);
  if ((next.suspended?.length ?? 0) >= 10)
    throw Error("Resolve a response before adding another.");
  const block = mode === "Reaction" && input.action.name === "Shield Block";
  if (block && (at !== "Damage" || !canBlock(next, id)))
    throw Error(
      "Shield Block is unavailable. Choose the Damage trigger with a raised shield.",
    );
  takeTrigger(next, p, id, at);
  (next.suspended ??= []).push(p);
  delete next.pending;
  let prior = priorAttacks(next, f);
  if (mode === "Ready") {
    prior = f.ready?.attacks ?? 0;
    next = useReady(next, id);
  } else if (mode === "Reaction") spendReaction(f);
  const prepared = prepare(
    next,
    actor(next, id),
    block
      ? {
          action: { ...input.action, kind: "Special", damage: undefined },
          targets: [],
        }
      : input,
    prior,
    mode,
  );
  if (block) prepared.pending!.blockResponse = true;
  if (
    mode === "Reaction" &&
    ((input.action.id === "caster-2" && p.ranged) ||
      input.action.name === "Nimble Dodge") &&
    p.scaling === "attack" &&
    p.results.some((r) => r.target === id && r.check)
  )
    prepared.pending!.acResponse = input.action.id === "caster-2" ? 1 : 2;
  return prepared;
}

export function canBlock(b: Battle, id: string, includeUntrackedPC = false) {
  const p = b.pending;
  const r = p?.results.find((r) => r.target === id);
  const f = b.fighters.find((f) => f.id === id);
  return !!(
    !b.paused &&
    p?.attack &&
    r &&
    r.final === undefined &&
    f &&
    !hazard(f) &&
    canReact(f) &&
    (p.at !== "Damage" || p.eligible.includes(id)) &&
    canAct(b, f) &&
    (f.shield || (includeUntrackedPC && f.kind === "pc")) &&
    previewResult(f, p, r).lines.some(
      (line) =>
        line.amount > 0 &&
        ["bludgeoning", "piercing", "slashing", "physical"].includes(line.type),
    )
  );
}
export function blockAttack(
  b: Battle,
  id: string,
  shield?: { hp: number; hardness: number },
) {
  const next = structuredClone(b);
  const p = pending(next);
  const f = actor(next, id);
  if (shield) {
    if (f.kind !== "pc" || f.shield)
      throw Error("Only supply a missing player shield here.");
    f.shield = number(shield.hp, 1);
    f.hardness = number(shield.hardness);
  }
  if (!canBlock(next, id)) throw Error("Shield Block is unavailable.");
  const result = p.results.find((r) => r.target === id)!;
  spendReaction(f);
  takeTrigger(next, p, id, "Damage");
  applyBlock(next, f, result);
  return next;
}
function applyBlock(next: Battle, f: Combatant, result: Result) {
  result.block = f.hardness;
  result.shieldBlock = true;
  record(next, f.name + " · Shield Block · Hardness " + f.hardness);
  return next;
}
export function overrideResult(
  b: Battle,
  id: string,
  change: {
    degree?: Degree;
    damage?: number;
    bonus?: number;
    dc?: number;
    final?: number | null;
  },
  note: string,
) {
  const next = structuredClone(b);
  const p = pending(next);
  const r = p.results.find((r) => r.target === id);
  if (!r) throw Error("Choose a result.");
  const f = target(next, id);
  if (change.final !== undefined) {
    if (
      change.degree ||
      change.bonus !== undefined ||
      change.dc !== undefined ||
      change.damage !== undefined
    )
      throw Error("Choose a final amount or revise the roll, not both.");
    if (change.final === null) {
      if (r.final === undefined) throw Error("No final ruling to restore.");
      delete r.final;
      record(
        next,
        [f.name, p.action, "Restored result", reason(note)].join(" · "),
      );
      return next;
    }
    r.final = number(change.final);
    if (r.final) checkHazardStat(f, "HP");
    record(
      next,
      [
        f.name,
        "GM ruling",
        p.action,
        r.prevented || r.degree,
        r.final
          ? r.final + (r.healing ? " healing" : " final damage")
          : "No effect",
        reason(note),
      ]
        .filter(Boolean)
        .join(" · "),
    );
    return next;
  }
  if (r.prevented) throw Error("This target was missed or immune.");
  delete r.final;
  const recalculate = change.bonus !== undefined || change.dc !== undefined;
  if (recalculate || change.degree) {
    const c = r.check;
    if (!c) throw Error("No check to adjust.");
    if (change.bonus !== undefined) c.bonus = number(change.bonus, -1000, 1000);
    if (change.dc !== undefined) c.dc = number(change.dc, -1000, 1000);
    r.degree = change.degree ?? shifted(c.face, c.bonus, c.dc, r.degreeShift);
    scale(p, f, r);
    if (p.spell === "Chain Lightning") stopChain(p);
  } else if (change.damage === undefined) throw Error("Choose a change first.");
  if (change.damage !== undefined) {
    r.damage = number(change.damage);
    if (r.damage) checkHazardStat(f, "HP");
    if (p.extraDamage) r.manualDamage = true;
  }
  record(
    next,
    [f.name, describeRoll(r), r.degree, r.damage, reason(note)]
      .filter((v) => v !== undefined)
      .join(" · "),
  );
  return next;
}

export function disruptsManipulation(b: Battle) {
  const trigger = b.suspended?.at(-1);
  return !!(
    b.pending?.reactiveStrike &&
    trigger &&
    keywords(trigger.traits).includes("manipulate") &&
    b.pending.results.some(
      (r) =>
        r.target === trigger.actor &&
        r.final === undefined &&
        r.degree === "Critical success" &&
        !r.prevented,
    )
  );
}

export function resolveAction(b: Battle, disruptReason?: string): Battle {
  let next = structuredClone(b);
  const p = pending(next);
  delete next.pending;
  if (p.failedCheck) {
    record(next, p.failedCheck);
  } else if (disruptReason !== undefined) {
    record(next, p.action + " disrupted · " + reason(disruptReason));
  } else {
    if (p.destination) {
      const f = actor(next, p.actor);
      f.position = p.destination;
      const mount = mountOf(next, f.id);
      if (p.dismount && mount) mount.bond = "Companion";
      if (f.bond === "Mounted companion") {
        const rider = next.fighters.find((owner) => owner.id === f.controller);
        if (rider) rider.position = p.destination;
      }
    }
    if (p.stand) {
      const f = actor(next, p.actor);
      f.effects = f.effects.filter(
        (e) => e.label.trim().toLowerCase() !== "prone",
      );
    }
    record(next, p.action + " resolved");
    const trigger = next.suspended?.at(-1);
    if (p.blockResponse && trigger) {
      const result = trigger.results.find((r) => r.target === p.actor);
      if (result) applyBlock(next, actor(next, p.actor), result);
    }
    if (p.acResponse && trigger) {
      const r = trigger.results.find((r) => r.target === p.actor);
      if (r?.check) {
        const bonus = Math.max(0, p.acResponse - (r.acBonus ?? 0));
        r.acBonus = (r.acBonus ?? 0) + bonus;
        r.check.dc += bonus;
        r.degree = shifted(
          r.check.face,
          r.check.bonus,
          r.check.dc,
          r.degreeShift,
        );
        scale(trigger, actor(next, p.actor), r);
        record(next, p.action + " · AC +" + bonus + " · " + r.degree);
      }
    }
    if (p.rechargeSpellstrike) {
      const f = actor(next, p.actor);
      f.effects = f.effects.filter((e) => e.label !== "Spellstrike expended");
    }
    if (
      p.huntPrey &&
      p.results[0] &&
      p.results[0].final === undefined &&
      !p.results[0].prevented
    ) {
      for (const t of next.fighters)
        t.effects = t.effects.filter(
          (e) => e.label !== "Hunted prey" || e.source !== p.actor,
        );
      next = addEffect(next, p.results[0].target, {
        label: "Hunted prey",
        source: p.actor,
        value: 1,
        timing: "manual",
        public: false,
      });
    }
    if (p.rage) {
      const f = actor(next, p.actor);
      const grant = p.rage.hp > f.tempHp;
      if (grant) f.tempHp = p.rage.hp;
      next = addEffect(next, f.id, {
        label: "Rage",
        ...(grant && { temporaryHP: p.rage.hp }),
        value: p.rage.damage,
        source: f.id,
        timing: "start",
        rounds: 10,
        public: false,
      });
    }
    if (p.reloadId) {
      const f = actor(next, p.actor);
      f.unloaded = f.unloaded?.filter((id) => id !== p.reloadId);
    }
    if (trigger && disruptsManipulation(b)) {
      record(next, trigger.action + " disrupted · Reactive Strike");
      next.suspended!.pop();
    }
    for (const r of p.results) {
      const f = next.fighters.find((t) => t.id === r.target)!;
      if (!f.out && r.final === undefined) {
        const hit =
          r.degree === "Success" ||
          r.degree === "Critical success" ||
          (r.follow?.kind === "Strike" &&
            (r.follow.degree === "Success" ||
              r.follow.degree === "Critical success"));
        if (r.glimpse && !r.prevented && hit) {
          const i = f.effects.findIndex(
            (e) =>
              e.label === "Glimpse Weakness" &&
              e.source === r.glimpse!.source &&
              e.value === r.glimpse!.value,
          );
          if (i >= 0) f.effects.splice(i, 1);
          else if (p.extraDamage) {
            p.extraDamage.pop();
            if (!r.manualDamage) scale(p, f, r);
          }
        }
        const source = next.fighters.find((c) => c.id === p.actor)!;
        if (p.melee)
          f.effects = f.effects.filter(
            (e) =>
              e.label !== "False opening" ||
              (e.source !== p.actor &&
                (e.side !== source.side || source.side === "neutral")),
          );
        const rider = p.rider;
        if (rider && !r.prevented) {
          const success =
            p.scaling === "flat" ||
            (p.scaling === "basic" || p.scaling === "save" ? !hit : hit);
          const label =
            p.maneuver === "Grab" && r.degree === "Critical success"
              ? "Restrained"
              : rider.label;
          const value =
            p.action === "Frightful Presence" && r.degree
              ? [4, 2, 1, 0][degrees.indexOf(r.degree)]
              : success
                ? rider.value
                : 0;
          if (value && !immuneTo(f, label))
            next = addEffect(next, f.id, {
              label,
              value,
              ...(p.maneuver === "False opening" && { side: source.side }),
              ...(p.maneuver === "Grab" && { sourceEnd: true }),
              source: p.actor,
              timing:
                p.maneuver === "Grab"
                  ? "end"
                  : rider.saveDC
                    ? "save"
                    : rider.rounds
                      ? "start"
                      : "manual",
              rounds: rider.rounds,
              dc: rider.saveDC,
              public: false,
            });
          if (rider.immunity)
            next = addEffect(next, f.id, {
              label: "Immune · " + rider.label,
              value: 1,
              timing: "start",
              source: p.actor,
              rounds: rider.immunity,
              automatic: true,
              public: false,
            });
        }
        queueSpellDamage(next, p, r, next.fighters.find((t) => t.id === f.id)!);
        for (const e of conditionEffects(p, r, f))
          next = addEffect(next, f.id, e);
      }
    }
    for (const r of p.results) {
      if (
        r.final === undefined &&
        !r.prevented &&
        !r.healing &&
        r.critical &&
        (p.scaling === "attack" ||
          ((p.scaling === "basic" || p.scaling === "save") && r.damage))
      )
        loseAir(next, next.fighters.find((f) => f.id === r.target)!);
      const amount = r.final ?? (r.prevented ? 0 : r.damage);
      if (!amount) continue;
      next = r.healing
        ? healBattle(next, r.target, amount, r.energy, r.final !== undefined)
        : applyDamageParts(next, r.target, ...damageInput(p, r));
    }
  }
  if (next.suspended?.length) next.pending = next.suspended.pop();
  if (!next.suspended?.length) delete next.suspended;
  return next;
}
