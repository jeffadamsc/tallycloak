import { rituals } from "../content/rituals.ts";
import { afflictionGuides, sourceFor } from "../content/affliction-guides.ts";
import { staminaLimits } from "./health.ts";
import { validTrials, isMythic } from "./mythic.ts";
import { projects, projectSetup, stepSchema } from "./campaign-model.ts";
import { degrees, rollRange } from "./dice.ts";
import { timings } from "../content/action-rules.ts";
import { companion, forms } from "./companions.ts";
import { characterStory } from "./story.ts";
import { profile } from "./profile.ts";
import {
  attribute,
  validSkill,
  progress,
  levels,
  foundation,
  progressionOps,
} from "./progression.ts";
import { durability } from "./durability.ts";
import {
  objectStats,
  purse,
  amount,
  marketOps,
  inventoryItem,
  shopLine,
} from "./economy.ts";
import { z } from "zod";

export const label = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[^<>\x00-\x1f]+$/);
const count = z.number().int().min(0).max(99999);
const ritualID = count.refine(
  (id) => rituals.some((r) => r.id === id),
  "Unknown ritual.",
);
const positive = count.min(1);
const grantFields = z
  .object({
    label,
    notes: z.string().trim().max(2000).optional(),
    url: z
      .string()
      .trim()
      .max(2048)
      .url()
      .regex(/^https:\/\//i, "Use an HTTPS link.")
      .optional(),
    perRest: positive.max(999).optional(),
    spent: positive.optional(),
  })
  .strict();
const gmGrant = z
  .discriminatedUnion("type", [
    grantFields.extend({
      type: z.literal("Spell"),
      rank: count.max(10),
      attribute: attribute.optional(),
    }),
    grantFields.extend({
      type: z.literal("Skill"),
      label: label.refine(
        validSkill,
        "Choose a skill or enter a name ending in Lore.",
      ),
      rank: positive.max(4),
    }),
    grantFields.extend({ type: z.enum(["Trait", "Feat", "Ability", "Other"]) }),
  ])
  .refine(
    (g) => !g.spent || g.spent <= (g.perRest ?? 0),
    "Invalid GM grant uses.",
  );
export type GMGrant = z.infer<typeof gmGrant>;
const signed = z.number().int().min(-9999).max(9999);
const minionTurn = z
  .object({
    left: count.max(2),
    support: z.literal(true).optional(),
    other: z.literal(true).optional(),
  })
  .strict()
  .optional();
const formula = z.object({ id: label, rarity: count.max(10) }).strict();
const pendingCraft = z
  .object({
    id: label,
    quantity: positive.max(8),
    spell: label.optional(),
    grade: z.enum(["Success", "Critical success"]),
    balance: z.number().int().positive().max(1e10),
    custom: shopLine.shape.entry
      .unwrap()
      .extend({ level: count.max(20) })
      .optional(),
  })
  .strict();
const seconds = z.number().int().min(0).max(31536000);
const clock = z.number().int().min(0).max(1e12);
export const modes = ["Exploration", "Encounter", "Downtime"] as const;
export const selectors = [
  "AC",
  "Fortitude",
  "Reflex",
  "Will",
  "Perception",
  "Speed",
] as const;
export type Selector = (typeof selectors)[number];
export const buildSchema = z
  .object({
    name: label,
    level: count.max(30),
    ancestry: label,
    role: label,
    maxHP: positive,
    AC: count.nullable(),
    Fortitude: signed.nullable(),
    Reflex: signed.nullable(),
    Will: signed.nullable(),
    Perception: signed.nullable(),
    Speed: count.nullable(),
    edition: z.enum(["Remaster", "Legacy", "Variant"]),
  })
  .strict();
export type Build = z.infer<typeof buildSchema>;
export const pool = z
  .object({
    label,
    current: count,
    max: positive,
    recovery: z.enum(["Manual", "Daily", "Refocus"]),
  })
  .strict()
  .refine((p) => p.current <= p.max, "Current exceeds maximum");
export const targets = [
  ...selectors,
  "Saves",
  "Skills",
  "Initiative",
  "Attacks",
  "Strikes",
  "Strike damage",
  "damage",
  "Spell attacks",
  "Spell DC",
  "Class DC",
] as const;
const adjustment = z
  .object({
    targets: z
      .array(
        label.refine(
          (t) => targets.some((x) => x === t) || validSkill(t),
          "Unknown modifier target",
        ),
      )
      .min(1)
      .max(40),
    type: z.enum(["status", "circumstance", "item", "untyped"]),
    amount: signed
      .min(-100)
      .max(100)
      .refine((n) => n !== 0, "Choose a nonzero modifier"),
  })
  .strict()
  .refine(
    (x) => x.type !== "untyped" || x.amount < 0,
    "Only penalties can be untyped",
  )
  .optional();
export function modifierText(value: z.infer<typeof adjustment>) {
  return value
    ? (value.amount > 0 ? "+" : "") +
        value.amount +
        " " +
        value.type +
        " · " +
        value.targets.join(", ")
    : undefined;
}
const repeat = z.enum(["Turn end", "Against nature"]).optional();
const effect = z
  .object({
    label,
    value: positive,
    until: clock.nullable(),
    origin: label.optional(),
    sourceDC: count.optional(),
    sourceRank: positive.max(10).optional(),
    sleepRank: positive.max(10).optional(),
    repeat,
    repeatDone: z.literal(true).optional(),
    fullUntil: clock.optional(),
    sustainLimit: clock.optional(),
    drinkChoice: label.optional(),
    lockedHP: count.optional(),
    fullSince: clock.optional(),
    stageBound: z.literal(true).optional(),
    ritualLock: z.literal(true).optional(),
    massive: z.literal(true).optional(),
    adjustment,
    suppressors: label.optional(),
    suppressedUntil: clock.optional(),
  })
  .strict();
const bookEntry = z
  .object({ label, source: label, rank: count.max(10) })
  .strict();
export const spell = z
  .object({
    label,
    rank: count.max(10),
    source: label,
    attribute: attribute.optional(),
    cost: label.nullable(),
    prepared: z.boolean().optional(),
    spent: z.boolean().optional(),
    grant: label.optional(),
    signature: z.boolean().optional(),
    minimum: count.max(10).optional(),
  })
  .strict();
const familiar = z
  .object({
    name: label,
    hp: count,
    max: positive,
    form: z
      .string()
      .refine((name) => forms.has(name), "Unknown specific familiar")
      .optional(),
    abilities: z.string().max(500),
    cantripSource: label.optional(),
    batterySlot: label.optional(),
    notes: z.string().max(1000),
  })
  .strict()
  .refine((f) => f.hp <= f.max, "Familiar HP exceeds maximum");
const afflictionSource = z
  .object({
    label,
    type: z.enum(["Disease", "Poison", "Curse"]),
    save: z.enum(["Fortitude", "Reflex", "Will"]),
    dc: count.nullable(),
    maxStage: positive.max(100),
    interval: positive.min(6).max(86400).multipleOf(6).optional(),
    profile: positive.optional(),
    virulent: z.boolean(),
  })
  .strict();
export type AfflictionSource = z.infer<typeof afflictionSource>;
const affliction = afflictionSource
  .extend({
    stage: positive,
    onset: clock.optional(),
    due: clock.optional(),
    expires: clock.optional(),
    pending: z.literal(true).optional(),
    unhealable: count.optional(),
    triggers: positive.optional(),
    delayedDrain: positive.optional(),
    skill: label.optional(),
    success: z.literal(true).optional(),
    cleansed: z.literal(true).optional(),
  })
  .refine((a) => a.stage <= a.maxStage, "Stage exceeds the final stage");
const damageType = label.max(40).toLowerCase();
const ongoing = z
  .object({
    label: damageType,
    origin: label.optional(),
    multiplier: z.union([z.literal(2), z.literal(0.5)]).optional(),
    formula: label.refine((f) => {
      try {
        const { min, max } = rollRange(f);
        return min > 0 && max <= 99999;
      } catch {
        return false;
      }
    }, "Use a positive damage amount or dice such as 1d6."),
  })
  .strict();
const flatCheck = { face: positive.max(20), dc: positive.max(100) };
const ticks = z
  .array(
    z
      .object({
        label: damageType,
        ...flatCheck,
        faces: z.array(positive.max(100)).max(100).optional(),
        amount: positive.optional(),
      })
      .strict(),
  )
  .min(1)
  .max(32);
const runicPart = z
  .object({
    id: positive.max(44),
    turn: positive.optional(),
    until: clock.optional(),
    trigger: label.optional(),
  })
  .strict();
const runePlacement = z
  .object({
    id: positive.max(44),
    bearer: label,
    base: count.optional(),
    trigger: label.optional(),
  })
  .strict();
const runeBook = z.array(positive.max(44)).max(12);
export const frame = z
  .object({
    build: buildSchema,
    runic: z
      .object({
        known: runeBook,
        active: z
          .array(
            runicPart.extend({ bearer: label, mark: runicPart.optional() }),
          )
          .max(128),
        cooldowns: z.record(clock).optional(),
        prep: clock.nullable().optional(),
      })
      .strict()
      .optional(),
    projects: projects.optional(),
    crafts: z.array(pendingCraft).max(100).optional(),
    formulas: z.array(formula).max(1000).optional(),
    advancedUsed: positive.optional(),
    alchemyPrep: clock.nullable().optional(),
    extraVialUsed: z.literal(true).optional(),
    stamina: z
      .object({
        current: count,
        resolve: count,
        unlimited: z.boolean(),
        stabilize: z.boolean(),
        wake: z.literal(true).optional(),
        immune: z.literal(true).optional(),
      })
      .strict()
      .optional(),
    rituals: z
      .array(ritualID)
      .max(rituals.length)
      .refine((list) => new Set(list).size === list.length)
      .optional(),
    hp: count,
    temp: count,
    tempSource: label.optional(),
    mode: z.enum(modes),
    kineticAura: positive.max(30).multipleOf(5).optional(),
    turn: z
      .object({
        number: positive,
        manualActions: z.literal(true).optional(),
        skippedRounds: positive.optional(),
        actions: count.max(4),
        reaction: z.boolean(),
        spentExtras: z
          .array(z.enum(["Shield Block", "Reactive Strike"]))
          .max(2)
          .optional(),
        attacks: count,
        diagonals: count.optional(),
        breathSave: z.literal(true).optional(),
        castHoldingBreath: z.literal(true).optional(),
        delayed: z.boolean().optional(),
        ready: z
          .object({ action: label, trigger: label, attacks: count })
          .strict()
          .optional(),
        begun: z.boolean().optional(),
        ended: z.boolean().optional(),
        flourish: z.boolean().optional(),
        finisher: z.literal(true).optional(),
        haste: z.boolean().optional(),
        allegro: z.literal(true).optional(),
        overflow: z.literal(true).optional(),
        impulseJunction: z.literal(true).optional(),
        pinnacle: z.literal(true).optional(),
        finalGate: z.literal(true).optional(),
        escapeFailed: z.boolean().optional(),
        familiar: minionTurn,
        companion: minionTurn,
      })
      .strict()
      .optional(),
    time: clock,
    outOfWaterSince: clock.optional(),
    air: z
      .object({
        rounds: count,
        saves: count.max(100),
        priorUnconscious: z.literal(true).optional(),
        priorUntil: clock.optional(),
      })
      .strict()
      .optional(),
    journey: z
      .object({
        minutes: clock,
        wake: clock.optional(),
        activity: label,
        hustle: count,
        exposure: label,
        partial: z.number().nonnegative().lt(60),
        end: clock,
      })
      .strict()
      .optional(),
    pools: z.array(pool).max(120),
    effects: z.array(effect).max(80),
    suspensions: z
      .array(
        z
          .object({
            until: clock,
            effects: z.array(effect).min(1).max(80),
            persistent: z
              .array(ongoing.extend({ until: clock.optional() }))
              .max(32),
          })
          .strict(),
      )
      .min(1)
      .max(80)
      .optional(),
    spentInvestments: count.optional(),
    persistent: z
      .array(
        ongoing.extend({
          assisted: z.literal(true).optional(),
          until: clock.optional(),
        }),
      )
      .min(1)
      .max(32)
      .optional(),
    afflictions: z.array(affliction).max(80).optional(),
    spells: z.array(spell).max(500),
    gmGrants: z
      .array(gmGrant)
      .max(120)
      .refine(
        (list) =>
          new Set(list.map((g) => g.type + "/" + g.label.toLowerCase()))
            .size === list.length,
        "This GM grant already exists.",
      )
      .optional(),
    importedRepertoires: z.array(label).max(500).optional(),
    spellbook: z.array(bookEntry).max(1000).optional(),
    items: z.array(inventoryItem).max(500),
    xp: z.number().int().min(0).max(99999).optional(),
    progress: progress.optional(),
    future: levels.optional(),
    candidate: foundation.optional(),
    profile: profile.optional(),
    story: characterStory.optional(),
    missingAttributes: z.array(attribute).max(6).optional(),
    importedBoosts: z
      .array(
        z
          .object({ source: label, attributes: z.array(attribute).max(12) })
          .strict(),
      )
      .max(36)
      .optional(),
    wallet: purse.optional(),
    copper: z.number().int().min(0).max(1e10),
    familiar: familiar.nullable(),
    companions: z.array(companion).max(40).optional(),
    lastPrep: clock.nullable(),
    staffUntil: clock.optional(),
    panache: z.union([positive, z.literal("lasting")]).optional(),
    vialSeconds: seconds.optional(),
    cursebound: positive.max(4).optional(),
    forestallCurse: z.literal(true).optional(),
    lastRest: clock.nullable(),
    lastWake: clock.optional(),
    // A GM-declared night can end at the same clock time as the previous
    // preparation. Its single preparation is consumed explicitly.
    preparationPending: z.literal(true).optional(),
    notes: z.string().max(5000),
    sample: z.boolean(),
  })
  .strict()
  .superRefine((s, c) => {
    if (s.turn && s.mode !== "Encounter")
      c.addIssue({
        code: "custom",
        message: "Turn tracking requires Encounter mode.",
      });
    if ((s.build.level === 0) !== !!s.progress?.origin?.levelZero)
      c.addIssue({
        code: "custom",
        message: "Choose the level 0 variant to play a commoner.",
      });
    if (!validTrials(s.progress))
      c.addIssue({
        code: "custom",
        message: "Invalid mythic trial progression.",
      });
    if (isMythic(s.progress)) {
      const resource = s.pools.find((x) => x.label === "Mythic Points");
      if (
        !resource ||
        resource.max !== 3 ||
        resource.recovery !== "Manual" ||
        s.pools.some((x) => x.label.toLowerCase() === "hero points")
      )
        c.addIssue({
          code: "custom",
          message:
            "Mythic characters use a manual pool of three Mythic Points instead of Hero Points.",
        });
    }
    if (s.wallet && amount(s.wallet) !== s.copper)
      c.addIssue({ code: "custom", message: "Wallet total mismatch" });
    if (s.stamina) {
      const caps = staminaLimits(s);
      if (
        !s.progress ||
        s.stamina.current > caps.max ||
        s.stamina.resolve > caps.resolve ||
        s.hp > s.build.maxHP - caps.max ||
        (s.stamina.unlimited && (s.stamina.stabilize || s.stamina.resolve))
      )
        c.addIssue({
          code: "custom",
          message: "Invalid Stamina or Resolve totals.",
        });
    }
    if (s.hp > s.build.maxHP)
      c.addIssue({ code: "custom", message: "HP exceeds maximum" });
    for (const pause of s.suspensions ?? []) {
      const first = pause.effects[0];
      if (
        pause.until <= s.time ||
        pause.until > s.time + 6 ||
        pause.effects.some(
          (e) =>
            e.stageBound ||
            e.origin !== first?.origin ||
            (!e.origin && e.label !== first?.label) ||
            (e.until !== null && e.until <= pause.until),
        ) ||
        pause.persistent.some(
          (p) =>
            !p.origin ||
            p.origin !== first?.origin ||
            (p.until !== undefined && p.until <= pause.until),
        )
      )
        c.addIssue({ code: "custom", message: "Invalid suppressed effect" });
    }
    for (const a of s.afflictions ?? []) {
      const guide = afflictionGuides.get(a.profile ?? 0);
      if (a.interval && (a.profile || a.due === undefined))
        c.addIssue({ code: "custom", message: "Invalid custom save interval" });
      if (
        a.triggers &&
        (a.onset ||
          !(
            a.profile === 122 ||
            (a.profile === 38 && [2, 3].includes(a.stage)) ||
            (a.profile === 37 && [3, 4].includes(a.stage))
          ))
      )
        c.addIssue({
          code: "custom",
          message: "Invalid triggered save for affliction",
        });
      if (
        a.pending &&
        (!guide ||
          a.onset ||
          a.due ||
          (!guide.stages[a.stage - 1]?.damage.length &&
            !(a.profile === 3340 && a.stage === 4)))
      )
        c.addIssue({
          code: "custom",
          message: "Invalid pending affliction stage",
        });
      if (
        a.profile &&
        (!guide ||
          Object.entries(sourceFor(guide, a.dc)).some(
            ([k, v]) => a[k as keyof typeof a] !== v,
          ))
      )
        c.addIssue({ code: "custom", message: "Invalid affliction profile" });
    }
    for (const e of s.effects) {
      if (
        e.stageBound &&
        !s.afflictions?.some((a) => a.profile && a.label === e.origin)
      )
        c.addIssue({
          code: "custom",
          message: "Missing affliction for stage effect",
        });
    }
    for (const list of [
      s.pools,
      s.effects,
      s.afflictions ?? [],
      s.persistent ?? [],
    ]) {
      const names = list.map((x) =>
        JSON.stringify([
          x.label.toLowerCase(),
          list === s.effects && "origin" in x && x.origin
            ? String(x.origin).toLowerCase()
            : "",
        ]),
      );
      if (new Set(names).size !== names.length)
        c.addIssue({
          code: "custom",
          message: "Duplicate resource or condition",
        });
    }
    for (const p of s.pools) {
      const copies = s.spells.filter(
        (sp) => sp.cost === p.label && sp.prepared,
      );
      if (copies.length > p.max || (copies.length && p.recovery !== "Daily"))
        c.addIssue({
          code: "custom",
          message:
            "Check the daily capacity of " +
            p.label +
            " against your prepared copies.",
        });
    }
    if (
      s.spells.some(
        (sp) => sp.cost && !s.pools.some((p) => p.label === sp.cost),
      )
    )
      c.addIssue({ code: "custom", message: "Missing spell resource" });
    if (
      s.items.some(
        (x) =>
          (x.durability && x.quantity !== 1) ||
          (x.hpLost && (durability(x)?.hp ?? -1) < 0),
      )
    )
      c.addIssue({ code: "custom", message: "Invalid item durability." });
    if (
      s.effects.some((e) => e.until !== null && e.until <= s.time) ||
      s.persistent?.some((x) => x.until !== undefined && x.until <= s.time)
    )
      c.addIssue({ code: "custom", message: "Expired condition" });
  });
export type State = z.infer<typeof frame>;
export type Spell = z.infer<typeof spell>;
const command = <K extends string, S extends z.ZodRawShape>(
  kind: K,
  shape: S,
) => z.object({ kind: z.literal(kind), ...shape }).strict();
export const operation = z.discriminatedUnion("kind", [
  command("staminaRules", {
    enabled: z.boolean(),
    unlimited: z.boolean().optional(),
    stabilize: z.boolean().optional(),
  }),
  command("stamina", {
    action: z.enum([
      "Take a Breather",
      "Stabilize",
      "Steel Your Resolve",
      "Receive Rally",
      "Receive Encouraging Words",
    ]),
    grade: z.enum(degrees).optional(),
    amount: count.max(41).optional(),
    advance: z.boolean().optional(),
    tier: positive.max(4).optional(),
  }),
  command("learnRitual", {
    id: ritualID,
    forget: z.boolean().optional(),
  }),
  command("ritual", {
    id: ritualID,
    rank: positive.max(10),
    skill: label,
    target: signed.min(-1).max(20),
    companions: z.array(signed.min(-1).max(20)).max(5).optional(),
    assist: label.optional(),
    results: z.array(z.enum(degrees)).max(3),
    face: positive.max(20),
    modifier: signed.optional(),
    proficiency: count.max(4).optional(),
    dc: positive.optional(),
    advance: z.boolean().optional(),
    pay: z.boolean().optional(),
    retry: z.boolean().optional(),
    destination: count.max(1).optional(),
    unwilling: z.boolean().optional(),
  }),
  command("revive", { rank: positive.min(5).max(10), critical: z.boolean() }),
  command("transferRune", {
    from: count,
    to: count,
    rune: label,
    swap: label.optional(),
    grade: z.enum(degrees),
    extra: count.max(365).optional(),
    authorized: z.literal(true).optional(),
  }),
  command("alchemy", {
    method: z.enum(["Advanced", "Quick", "Quick vial", "Extra Vial"]),
    id: label.optional(),
    quantity: positive.max(100).optional(),
    toolkit: z.literal(true).optional(),
  }),
  command("runicBook", { ids: runeBook }),
  command("etchRunes", {
    entries: z.array(runePlacement).min(1).max(6),
    toolkit: z.literal(true).optional(),
    preparing: z.literal(true).optional(),
  }),
  command("traceRune", {
    entry: runePlacement,
    ranged: z.literal(true).optional(),
  }),
  command("invokeRunes", {
    indices: z.array(count).min(1).max(2),
    reaction: z.literal(true).optional(),
    nextBearer: label.optional(),
    extra: count.optional(),
  }),
  command("removeRune", { index: count }),
  command("formula", { formula, remove: z.boolean().optional() }),
  command("craftProgress", {
    project: pendingCraft,
    saved: count.max(99).optional(),
    previous: z.number().int().positive().max(1e10).optional(),
    complete: z.boolean().optional(),
  }),
  command("startProject", { name: label.max(80), setup: projectSetup }),
  command("project", { name: label.max(80), step: stepSchema }),
  command("journey", {
    activity: label,
    minutes: positive.max(1440),
    temperature: signed.min(-4).max(4),
    rain: z.boolean().optional(),
    soaked: z.boolean().optional(),
    coldGear: z.boolean().optional(),
    hustleLimit: positive.optional(),
    detail: z.string().trim().max(600).optional(),
  }),
  command("hydration", { away: z.boolean() }),
  command("breath", {
    event: z.enum([
      "Hold",
      "Restore",
      "Speak",
      "Lose",
      "Round",
      "Exert",
      "Save",
    ]),
    rounds: positive.optional(),
    grade: z
      .enum(["Critical failure", "Failure", "Success", "Critical success"])
      .optional(),
  }),
  command("affliction", {
    source: afflictionSource,
    grade: z.enum([
      "Critical failure",
      "Failure",
      "Success",
      "Critical success",
    ]),
    exposure: z.boolean(),
    stingDamageIncluded: z.literal(true).optional(),
    hits: z.array(positive).max(2).optional(),
    damageType: damageType.optional(),
    hours: positive.max(4).optional(),
    early: z.literal(true).optional(),
  }),
  command("endAffliction", { label }),
  command("afflictionTrigger", {
    label,
    grade: z.enum([
      "Critical failure",
      "Failure",
      "Success",
      "Critical success",
    ]),
  }),
  command("breakPromise", { amount: positive.min(3).max(18) }),
  command("symptoms", {
    label,
    damageType: damageType.optional(),
    hits: z.array(positive).max(2),
    hours: positive.max(4).optional(),
  }),
  command("persistent", { ...ongoing.shape, replace: z.boolean().optional() }),
  command("assistPersistent", {
    label: damageType,
    ...flatCheck,
    self: z.boolean(),
  }),
  command("endPersistent", { label: damageType }),
  command("persistentTick", { rolls: ticks }),
  command("nextTurn", { rolls: ticks.optional() }),
  command("raiseDead", {
    rank: positive.min(6).max(10),
    revival: positive.min(50).max(120).optional(),
  }),
  command("grease", {
    index: count,
    grade: z.enum(degrees).optional(),
    dc: count.optional(),
  }),
  command("grip", {
    grade: z.enum(degrees).optional(),
    action: z.enum(["Loosen", "Drop", "Regrip", "Pick up"]),
    index: count,
    face: positive.max(20).optional(),
  }),
  command("reload", {
    strike: count,
    rotate: z.literal(true).optional(),
    split: z.boolean().optional(),
    face: positive.max(20).optional(),
  }),
  command("panache", { grade: z.enum(degrees) }),
  command("activity", {
    bravado: z.enum(degrees).optional(),
    label,
    cost: z.number().int().min(-1).max(3),
    attacks: count.max(3).optional(),
    patient: label.max(80).optional(),
    replaceTemp: z.literal(true).optional(),
    instinct: z.literal(true).optional(),
    diagonals: count.optional(),
    timing: z.enum(timings).optional(),
    trigger: label.optional(),
    readyAction: label.optional(),
    failedEscape: z.boolean().optional(),
    detail: z.string().trim().max(600).optional(),
  }),
  command("dice", {
    label,
    formula: label,
    faces: z.array(positive.max(100)).max(100),
    shot: z.union([z.literal(1), z.literal(2)]).optional(),
    multiplier: z
      .union([z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)])
      .optional(),
  }),
  command("damage", {
    amount: count,
    attackTypes: z.array(label).max(12).optional(),
    types: z.array(label).max(12).optional(),
    ferocity: z.literal(true).optional(),
    keepHeld: z.array(count).max(500).optional(),
    impact: z.enum(["critical", "nonlethal", "manual"]).optional(),
  }),
  command("session", { phase: z.enum(["start", "end"]) }),
  command("heroicRecovery", {}),
  command("noise", { grade: z.enum(degrees) }),
  command("wake", { minutes: positive.min(10).max(1440).optional() }),
  command("longTermRest", {}),
  command("heal", { amount: positive, magical: z.literal(true).optional() }),
  command("temp", { amount: count, source: label.optional() }),
  command("restorePrepared", { index: count }),
  command("cleanse", { label }),
  command("resource", { label, delta: signed }),
  command("addPool", { pool }),
  command("updatePool", { pool }),
  command("removePool", { label }),
  command("counteractCondition", {
    spell: z.enum([
      "sound body",
      "clear mind",
      "sure footing",
      "symphony of the unfettered heart",
    ]),
    rank: positive.min(2).max(10),
    label,
    origin: label.optional(),
    suppress: z.literal(true).optional(),
  }),
  command("repeatSave", { origin: label, grade: z.enum(degrees).nullable() }),
  command("condition", {
    offTurn: z.literal(true).optional(),
    repeat,
    label,
    origin: label.optional(),
    sourceDC: count.optional(),
    sourceRank: positive.max(10).optional(),
    sleepRank: positive.max(10).optional(),
    value: count,
    seconds,
    sustain: z.literal(true).optional(),
    adjustment,
    suppressors: label.optional(),
  }),
  command("advance", {
    seconds: seconds.min(1),
    downtime: z.literal(true).optional(),
  }),
  command("durability", { index: count, stats: objectStats }),
  command("itemHP", {
    index: count,
    delta: z
      .number()
      .int()
      .min(-99999)
      .max(99999)
      .refine((n) => n !== 0),
  }),
  command("mode", {
    mode: z.enum(modes),
    manualActions: z.literal(true).optional(),
  }),
  command("refocus", { label }),
  command("shortRest", {
    advance: z.boolean(),
    healing: count,
    focus: label.optional(),
  }),
  command("longRest", {
    advance: z.boolean(),
    healing: count.optional(),
    prepare: z.boolean(),
    poorRest: z.boolean().optional(),
  }),
  command("rest", { seconds: seconds.min(1), healing: count }),
  command("prepare", {
    seconds: seconds.min(1),
    staff: z
      .object({ index: count, slot: label.optional(), copy: count.optional() })
      .strict()
      .optional(),
  }),
  command("prepareStaff", {
    index: count,
    slot: label.optional(),
    copy: count.optional(),
  }),
  command("staffCast", {
    index: count,
    rank: count.max(10),
    label,
    slot: label.optional(),
  }),
  ...marketOps,
  ...progressionOps,
  command("item", { label, quantity: positive, price: count }),
  command("affix", {
    index: count,
    from: count.optional(),
    remove: label.optional(),
  }),
  command("discharge", { index: count, label }),
  command("use", {
    index: count,
    drink: z
      .object({
        choice: label.optional(),
        face: positive.max(20).optional(),
        replaceTemp: z.boolean().optional(),
        rounds: positive.min(2).max(8).optional(),
        results: z
          .array(
            z
              .object({
                key: label,
                rank: positive.max(20),
                dc: positive,
                face: positive.max(20),
              })
              .strict(),
          )
          .max(80)
          .optional(),
      })
      .strict()
      .optional(),
  }),
  command("wand", { index: count, overcharge: positive.max(20).optional() }),
  command("repairWand", { index: count }),
  command("activate", { index: count, amount: positive }),
  command("equip", { index: count }),
  command("coins", { delta: signed }),
  command("inscribe", { entry: bookEntry }),
  command("eraseSpell", { index: count }),
  command("spell", { spell, atWill: z.literal(true).optional() }),
  command("gmGrant", {
    index: count.optional(),
    data: gmGrant.refine(
      (g) => g.spent === undefined,
      "Record uses separately.",
    ),
  }),
  command("removeGMGrant", { index: count }),
  command("useGMGrant", { index: count }),
  command("cast", {
    disrupted: z.literal(true).optional(),
    performance: z.enum(degrees).optional(),
    sustain: label.optional(),
    index: count,
    rank: count.max(10).optional(),
    amp: z.boolean().optional(),
  }),
  command("spellPlan", {
    ranks: z
      .array(
        z
          .object({
            rank: count.max(10),
            mode: z.enum(["curriculum", "study"]).optional(),
            second: z.boolean().optional(),
            labels: z.array(label).min(1).max(12),
          })
          .strict(),
      )
      .min(1)
      .max(66),
  }),
  command("learn", {
    rank: count.max(10),
    labels: z.array(label).min(1).max(12),
  }),
  command("signature", { index: count }),
  command("removeSpell", { index: count }),
  command("companion", { index: count, data: companion.nullable() }),
  command("familiar", { familiar }),
  command("reflow", {
    from: label,
    to: label,
    method: z.enum(["Daily preparations", "Rapid Reattunement", "Omnikinesis"]),
  }),
  command("kinetic", {
    label,
    element: label.optional(),
    damageType: label.optional(),
    melee: z.boolean().optional(),
    cost: z.number().int().min(-1).max(3).optional(),
    targets: positive.max(3).optional(),
    radius: positive.max(30).multipleOf(5).optional(),
    channel: z.boolean().optional(),
    junction: z.boolean().optional(),
    retaliation: z.enum(["acid", "electricity", "piercing"]).optional(),
  }),
  command("minion", {
    actor: z.enum(["companion", "familiar"]),
    action: z.enum([
      "Command",
      "Move",
      "Strike",
      "Support",
      "Other",
      "Familiar Focus",
      "Restorative Familiar",
      "Recall Familiar",
      "Share Senses",
    ]),
  }),
  command("baseline", { build: buildSchema }),
  command("profile", { data: profile, story: characterStory.optional() }),
  command("notes", { notes: z.string().max(5000) }),
  command("secretSkill", { label }),
  command("check", {
    rollType: z.enum(["skill", "attack"]).optional(),
    illOmen: z.tuple([positive.max(20), positive.max(20)]).optional(),
    label,
    face: positive.max(20),
    modifier: signed,
    adjustment: z
      .object({
        base: signed,
        value: signed
          .min(-100)
          .max(100)
          .refine((n) => n !== 0, "Choose a nonzero modifier"),
        type: z.enum(["circumstance", "status", "item", "untyped"]),
        label: z.enum(["Aid", "Guidance"]).optional(),
        source: z.string().trim().max(100),
      })
      .strict()
      .refine(
        (x) => x.type !== "untyped" || x.value < 0,
        "Only penalties can be untyped",
      )
      .optional(),
    flat: z.literal(true).optional(),
    mythic: z.boolean().optional(),
    heroReroll: positive.max(20).optional(),
    luck: z
      .object({
        feat: z.enum(["Cat’s Luck", "Halfling Luck"]),
        check: label,
        dice: z.tuple([positive.max(20), positive.max(20)]),
      })
      .strict()
      .optional(),
    sureStrike: z.tuple([positive.max(20), positive.max(20)]).optional(),
    assurance: label.optional(),
    thrown: count.optional(),
    ammo: z
      .object({
        strike: count,
        index: count.optional(),
        both: z.literal(true).optional(),
      })
      .strict()
      .optional(),
    dc: count.nullable(),
  }),
]);
export type Op = z.infer<typeof operation>;
export const batch = z.array(operation).min(1).max(12);
export type Change = { field: string; before: string; after: string };
export type Result = {
  state: State;
  summary: string;
  rollSummary?: string;
  changes: Change[];
  warnings: string[];
};
export function timeText(t: number) {
  const n = (x: number) => String(x).padStart(2, "0");
  return (
    "Day " +
    (1 + Math.floor(t / 86400)) +
    " · " +
    n(Math.floor(t / 3600) % 24) +
    ":" +
    n(Math.floor(t / 60) % 60) +
    (t % 60 ? ":" + n(t % 60) : "")
  );
}
export function plus(x: number) {
  return (x >= 0 ? "+" : "") + x;
}

// Only the explicitly chosen public label may accompany the numbers.
export function adjustmentSummary(
  {
    label,
    type,
    value,
    base,
  }: NonNullable<Extract<Op, { kind: "check" }>["adjustment"]>,
  total: number,
) {
  const detail = [label, plus(value), type].filter(Boolean).join(" ");
  const net = total - base;
  if (!net) return detail + " doesn’t stack";
  return (
    "Includes " + detail + (net === value ? "" : " (net " + plus(net) + ")")
  );
}
