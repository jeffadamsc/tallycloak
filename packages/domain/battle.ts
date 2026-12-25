import { z } from "zod";
import { degrees } from "./dice.ts";
import { npcActionSchema } from "./npcs.ts";

const id = z.string().min(1).max(100);
const text = z.string().max(500);
const count = z.number().int().min(0).max(99999);
const modifier = z.number().int().min(-100).max(200);
const effect = z.object({
  label: id,
  value: count.default(1),
  source: id.optional(),
  sourceEnd: z.boolean().optional(),
  temporaryHP: count.optional(),
  automatic: z.boolean().optional(),
  side: z.enum(["party", "opposition", "neutral"]).optional(),
  timing: z
    .enum(["manual", "start", "end", "persistent", "save", "sustain"])
    .default("manual"),
  rounds: count.optional(),
  dc: count.optional(),
  damage: text.optional(),
  damageType: text.optional(),
  public: z.boolean().default(false),
  reviewed: z.boolean().optional(),
  damageRoll: count.optional(),
  damageDone: z.boolean().optional(),
});
export type BattleEffect = z.infer<typeof effect>;
export const bondSchema = z.enum([
  "Companion",
  "Mounted companion",
  "Familiar",
  "Summon",
]);
export const combatStat = z.enum([
  "hp",
  "maxHp",
  "tempHp",
  "ac",
  "perception",
  "fortitude",
  "reflex",
  "will",
  "speed",
]);
export type CombatStat = z.infer<typeof combatStat>;

export const combatantSchema = z.object({
  id,
  controller: id.optional(),
  bond: bondSchema.optional(),
  name: text.min(1),
  level: z.number().int().min(-2).max(26),
  noncombatLevel: z.number().int().min(-1).max(24).optional(),
  specialty: z.string().max(100).optional(),
  kind: z.enum(["pc", "npc", "simple", "complex"]),
  visibility: z.enum(["hidden", "anonymous", "named"]).default("hidden"),
  alias: text.default("Unknown creature"),
  significant: z.boolean().default(false),
  traits: text.optional(),
  air: z
    .object({
      rounds: count,
      saves: count,
      exerted: z.boolean().optional(),
      reviewed: z.boolean().optional(),
      saved: z.boolean().optional(),
      priorUnconscious: z.boolean().optional(),
    })
    .optional(),
  diehard: z.boolean().optional(),
  toughness: z.boolean().optional(),
  heroPoints: count.max(3).optional(),
  heroicRecovery: count.min(1).optional(),
  recovered: z.boolean().optional(),
  regenerated: z.boolean().optional(),
  deactivatedBy: text.optional(),
  regenerationSuppressed: z.enum(["untilStart", "untilEnd"]).optional(),
  environment: z.enum(["land", "water", "underwater"]).optional(),
  underwaterMarauder: z.boolean().optional(),
  flySpeed: count.optional(),
  swimSpeed: count.optional(),
  climbSpeed: count.optional(),
  burrowSpeed: count.optional(),
  spellDC: count.max(200).optional(),
  spellAttack: modifier.optional(),
  side: z.enum(["party", "opposition", "neutral"]).default("opposition"),
  // The sheet is independent. These values are GM-entered or voluntarily shared.
  unverified: z.array(combatStat).max(combatStat.options.length).optional(),
  legacyStats: z.boolean().optional(),
  hpSource: z.enum(["ruling", "shared"]).optional(),
  hp: count.default(1),
  maxHp: count.min(1).default(1),
  troop: z.object({ full: count.min(1), segments: count.max(4) }).optional(),
  tempHp: count.default(0),
  ac: modifier.default(10),
  fortitude: modifier.default(0),
  reflex: modifier.default(0),
  will: modifier.default(0),
  perception: modifier.default(0),
  speed: count.default(25),
  immunities: text.default(""),
  resistances: text.default(""),
  weaknesses: text.default(""),
  skills: z
    .array(z.object({ name: id, modifier }))
    .max(100)
    .default([]),
  abilities: z.array(npcActionSchema).max(100).default([]),
  // Indexed by ability so identical names don't share uses. No ammo pool
  // means that the table tracks ammunition elsewhere.
  spent: z.array(count.max(1000)).max(100).default([]),
  ammo: count.optional(),
  unloaded: z.array(id).max(100).optional(),
  recharges: z
    .array(z.object({ ability: count.max(99), round: count }))
    .max(100)
    .optional(),
  hasteAction: z.boolean().optional(),
  shield: count.default(0),
  hardness: count.default(0),
  hazardHardness: count.optional(),
  hazardStats: z
    .array(z.enum(["ac", "hp", "fortitude", "reflex", "will"]))
    .max(5)
    .optional(),
  breakThreshold: count.optional(),
  routineActions: count.min(1).max(10).optional(),
  hazardResult: z
    .enum(["Avoided", "Disabled", "Broken", "Destroyed"])
    .optional(),
  regeneration: count.default(0),
  fastHealing: count.optional(),
  effects: z.array(effect).max(100).default([]),
  position: text.default(""),
  notes: z.string().max(5000).default(""),
  // Initiative is independent even when a group shares a die result.
  initiative: modifier.nullable().default(null),
  initiativeMessage: z.string().uuid().optional(),
  skill: id.default("Perception"),
  initiativeBonus: modifier.optional(),
  batch: text.default(""),
  arrival: count.min(1).default(1),
  reserve: z.boolean().default(false),
  scheduled: z.boolean().optional(),
  exclusive: text.default(""),
  acted: count.default(0),
  delayed: z.boolean().default(false),
  delaySlot: count.max(499).optional(),
  out: z.boolean().default(false),
  actions: count.max(10).default(0),
  reaction: z.boolean().default(false),
  attacks: count.max(100).default(0),
  flourishRound: count.optional(),
  ready: z.object({ action: text, trigger: text, attacks: count }).optional(),
});
export type Combatant = z.infer<typeof combatantSchema>;
// Older cards have no record of which values were supplied. Never guess
// from the numbers alone (a shared save can really be +0).
export function unverifiedStats(f: Combatant): CombatStat[] {
  return f.kind === "pc" ? (f.unverified ?? combatStat.options) : [];
}
export function combatant(data: z.input<typeof combatantSchema>): Combatant {
  return combatantSchema.parse({
    ...(data.kind === "pc"
      ? { side: "party", visibility: "named", significant: true }
      : {}),
    ...data,
  });
}

// Interrupts are persisted before any damage is applied. Reloading must never reroll.
export const triggerTimes = ["Declaration", "Check", "Damage"] as const;
const pending = z.object({
  actor: id,
  action: text,
  trigger: text,
  at: z.enum(triggerTimes).optional(),
  spell: id.optional(),
  rank: count.min(1).max(10).optional(),
  failedCheck: text.optional(),
  reactiveStrike: z.boolean().optional(),
  blockResponse: z.boolean().optional(),
  rage: npcActionSchema.shape.rage,
  rider: npcActionSchema.shape.rider,
  maneuver: npcActionSchema.shape.maneuver,
  rechargeSpellstrike: z.boolean().optional(),
  huntPrey: z.boolean().optional(),
  melee: z.boolean().optional(),
  ranged: z.boolean().optional(),
  acResponse: count.max(2).optional(),
  recharge: count.optional(),
  reloadId: id.optional(),
  offensiveBonus: modifier.optional(),
  cost: count,
  attack: z.boolean(),
  effect: text.optional(),
  destination: text.optional(),
  stand: z.boolean().optional(),
  dismount: z.boolean().optional(),
  rolled: count.optional(),
  formula: text.optional(),
  traits: text.optional(),
  extraDamage: z
    .array(
      z.object({
        type: id,
        kind: z.enum(["normal", "precision", "critical"]),
        formula: text,
        amount: count,
      }),
    )
    .max(8)
    .optional(),
  scaling: z.enum(["attack", "basic", "save", "check", "flat"]).optional(),
  eligible: z.array(id).max(500),
  results: z
    .array(
      z.object({
        target: id,
        summary: text,
        degree: z.enum(degrees).optional(),
        check: z
          .object({
            face: count.min(1).max(20),
            bonus: z.number().int().min(-200000).max(200000),
            dc: z.number().int().min(-200000).max(200000),
          })
          .optional(),
        healing: z.boolean().optional(),
        energy: z.enum(["vitality", "void"]).optional(),
        prevented: text.optional(),
        degreeShift: z.union([z.literal(1), z.literal(-1)]).optional(),
        shieldBlock: z.boolean().optional(),
        acBonus: count.max(4).optional(),
        damage: count,
        shards: count.max(15).optional(),
        follow: z
          .object({
            face: count.min(1).max(20),
            bonus: modifier,
            dc: modifier,
            degree: z.enum(degrees),
            rolled: count,
            kind: z.enum(["Strike", "Fortitude"]),
          })
          .optional(),
        baseRoll: count.optional(),
        glimpse: z.object({ source: id, value: count }).optional(),
        manualDamage: z.boolean().optional(),
        // A replacement is independent of the saved roll and any prevented result.
        final: count.optional(),
        type: text,
        critical: z.boolean(),
        nonlethal: z.boolean(),
        block: count.default(0),
      }),
    )
    .max(500),
});
export type PendingAction = z.infer<typeof pending>;
export const battleSchema = z
  .object({
    id,
    round: count.min(1).default(1),
    seconds: count.default(0),
    phase: z
      .enum(["initiative", "start", "act", "end", "arrivals"])
      .default("initiative"),
    paused: z.boolean().default(false),
    delaying: z.boolean().optional(),
    recovered: z.boolean().optional(),
    regenerated: z.boolean().optional(),
    current: id.nullable().default(null),
    fighters: z.array(combatantSchema).min(1).max(500),
    order: z.array(id).max(500).default([]),
    manualOrder: z.boolean().optional(),
    pending: pending.optional(),
    suspended: z.array(pending).max(10).optional(),
    log: z.array(z.string().max(2000)).max(500).default([]),
    objective: text.default(""),
    secret: text.default(""),
    countdown: count.optional(),
    detection: z
      .array(
        z.object({
          observer: id,
          target: id,
          state: z.enum(["observed", "hidden", "undetected", "unnoticed"]),
        }),
      )
      .max(10000)
      .default([]),
  })
  .superRefine((b, ctx) => {
    const ids = new Set(b.fighters.map((f) => f.id));
    const controllers = new Set(
      b.fighters
        .filter((f) => !f.controller && (f.kind === "pc" || f.kind === "npc"))
        .map((f) => f.id),
    );
    if (
      b.fighters.some((f) =>
        f.controller
          ? !f.bond ||
            f.kind !== "npc" ||
            !controllers.has(f.controller) ||
            b.order.includes(f.id)
          : !!f.bond,
      )
    )
      ctx.addIssue({
        code: "custom",
        message:
          "A minion needs an independent deployed creature and acts on its controller’s turn.",
      });
    if (
      ids.size !== b.fighters.length ||
      new Set(b.order).size !== b.order.length
    )
      ctx.addIssue({
        code: "custom",
        message: "Duplicate participant in encounter.",
      });
    if (
      b.order.some((i) => !ids.has(i)) ||
      (b.current && !b.order.includes(b.current))
    )
      ctx.addIssue({
        code: "custom",
        message: "Unknown participant in initiative.",
      });
    if (
      (b.suspended?.length && !b.pending) ||
      [...(b.suspended ?? []), ...(b.pending ? [b.pending] : [])].some(
        (action) =>
          !ids.has(action.actor) ||
          action.eligible.some((i) => !ids.has(i)) ||
          action.results.some((r) => !ids.has(r.target)) ||
          new Set(action.results.map((r) => r.target)).size !==
            action.results.length,
      )
    )
      ctx.addIssue({ code: "custom", message: "Invalid interrupted action." });
  });
export type Battle = z.infer<typeof battleSchema>;
export function newBattle(fighters: Combatant[]): Battle {
  return battleSchema.parse({ id: crypto.randomUUID(), fighters });
}
export function record(b: Battle, message: string) {
  b.log.push(("R" + b.round + " · " + message).slice(0, 2000));
  if (b.log.length > 500) b.log.shift();
}

export function adjustCombatant(
  battle: Battle,
  id: string,
  changes: Partial<Omit<Combatant, "id" | "kind">>,
  reason: string,
): Battle {
  if (!reason.trim()) throw Error("Explain the ruling.");
  const next = structuredClone(battle);
  const index = next.fighters.findIndex((f) => f.id === id);
  if (index === -1) throw Error("Unknown participant.");
  const original = next.fighters[index];
  const changed = combatantSchema.parse({ ...original, ...changes });
  if (
    changed.initiative !== original.initiative ||
    changed.skill !== original.skill
  )
    delete changed.initiativeMessage;
  if (changed.hp > changed.maxHp) throw Error("Current HP exceeds maximum HP.");
  if (original.kind === "pc" && !changes.unverified)
    changed.unverified = unverifiedStats(original).filter(
      (key) => changed[key] === original[key],
    );
  if (
    original.kind === "pc" &&
    changes.hpSource === undefined &&
    (original.hp !== changed.hp ||
      (unverifiedStats(original).includes("hp") &&
        !unverifiedStats(changed).includes("hp")))
  )
    changed.hpSource = "ruling";
  // Verifying one field on an older card tells us nothing about the rest.
  if (
    original.kind === "pc" &&
    !original.unverified &&
    changed.unverified?.length
  )
    changed.legacyStats = true;
  if (changes.tempHp !== undefined && changes.tempHp !== original.tempHp)
    for (const e of changed.effects) delete e.temporaryHP;
  next.fighters[index] = changed;
  record(next, original.name + " · " + reason.trim());
  return next;
}

// Delayed actors leave the live order. Keep their original slots for the
// one-round deadline, including when another actor moves or joins in between.
export function battleSlots(b: Battle) {
  const byId = new Map(b.fighters.map((f) => [f.id, f]));
  const order = b.order.map((id) => byId.get(id)!);
  for (const f of b.fighters
    .filter((f) => f.delayed)
    .sort((a, b) => (a.delaySlot ?? 500) - (b.delaySlot ?? 500)))
    order.splice(f.delaySlot ?? order.length, 0, f);
  return order;
}
export function setBattleSlots(b: Battle, order: Combatant[]) {
  b.order = [];
  order.forEach((f, i) => {
    if (f.delayed) f.delaySlot = i;
    else {
      delete f.delaySlot;
      b.order.push(f.id);
    }
  });
}

// Called on a damage transaction's clone, before saving that transaction.
export function moveBefore(b: Battle, target: string, source: string): void {
  const order = battleSlots(b);
  const actor = order.find((f) => f.id === target);
  if (!actor || target === source || !b.order.includes(source)) return;
  order.splice(order.indexOf(actor), 1);
  order.splice(
    order.findIndex((f) => f.id === source),
    0,
    actor,
  );
  actor.delayed = false;
  actor.acted = b.round;
  setBattleSlots(b, order);
}
