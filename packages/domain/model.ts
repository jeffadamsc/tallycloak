import { timings } from "../content/action-rules.ts";
import { companion } from "./companions.ts";
import { profile } from "./profile.ts";
import {
  attribute,
  validSkill,
  progress,
  levels,
  foundation,
  progressionOps,
} from "./progression.ts";
import { purse, amount, marketOps, inventoryItem } from "./economy.ts";
import { z } from "zod";

export const label = z
  .string()
  .trim()
  .min(1)
  .max(140)
  .regex(/^[^<>\x00-\x1f]+$/);
const count = z.number().int().min(0).max(99999);
const positive = count.min(1);
const signed = z.number().int().min(-9999).max(9999);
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
    level: positive.max(30),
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
const effect = z
  .object({ label, value: positive, until: clock.nullable(), adjustment })
  .strict();
const bookEntry = z
  .object({ label, source: label, rank: count.max(10) })
  .strict();
export const spell = z
  .object({
    label,
    rank: count.max(10),
    source: label,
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
    abilities: z.string().max(500),
    notes: z.string().max(1000),
  })
  .strict()
  .refine((f) => f.hp <= f.max, "Familiar HP exceeds maximum");
export const frame = z
  .object({
    build: buildSchema,
    hp: count,
    temp: count,
    mode: z.enum(modes),
    turn: z
      .object({
        number: positive,
        actions: count.max(4),
        reaction: z.boolean(),
        attacks: count,
        delayed: z.boolean().optional(),
        ready: z
          .object({ action: label, trigger: label, attacks: count })
          .strict()
          .optional(),
        begun: z.boolean().optional(),
        ended: z.boolean().optional(),
        flourish: z.boolean().optional(),
        haste: z.boolean().optional(),
        escapeFailed: z.boolean().optional(),
      })
      .strict()
      .optional(),
    time: clock,
    pools: z.array(pool).max(120),
    effects: z.array(effect).max(80),
    spells: z.array(spell).max(500),
    spellbook: z.array(bookEntry).max(1000).optional(),
    items: z.array(inventoryItem).max(500),
    xp: z.number().int().min(0).max(99999).optional(),
    progress: progress.optional(),
    future: levels.optional(),
    candidate: foundation.optional(),
    profile: profile.optional(),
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
    vialSeconds: seconds.optional(),
    lastRest: clock.nullable(),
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
    if (s.progress?.origin?.mythic) {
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
    if (s.hp > s.build.maxHP)
      c.addIssue({ code: "custom", message: "HP exceeds maximum" });
    for (const list of [s.pools, s.effects]) {
      const names = list.map((x) => x.label.toLowerCase());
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
    if (s.effects.some((e) => e.until !== null && e.until <= s.time))
      c.addIssue({ code: "custom", message: "Expired condition" });
  });
export type State = z.infer<typeof frame>;
export type Spell = z.infer<typeof spell>;
const command = <K extends string, S extends z.ZodRawShape>(
  kind: K,
  shape: S,
) => z.object({ kind: z.literal(kind), ...shape }).strict();
export const operation = z.discriminatedUnion("kind", [
  command("nextTurn", {}),
  command("activity", {
    label,
    cost: z.number().int().min(-1).max(3),
    attacks: count.max(3).optional(),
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
    multiplier: z
      .union([z.literal(0), z.literal(0.5), z.literal(1), z.literal(2)])
      .optional(),
  }),
  command("damage", { amount: positive }),
  command("heal", { amount: positive }),
  command("temp", { amount: count }),
  command("resource", { label, delta: signed }),
  command("addPool", { pool }),
  command("updatePool", { pool }),
  command("removePool", { label }),
  command("condition", { label, value: count, seconds, adjustment }),
  command("advance", { seconds: seconds.min(1) }),
  command("mode", { mode: z.enum(modes) }),
  command("refocus", { label }),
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
  command("use", { index: count }),
  command("wand", { index: count, overcharge: positive.max(20).optional() }),
  command("repairWand", { index: count }),
  command("activate", { index: count, amount: positive }),
  command("equip", { index: count }),
  command("coins", { delta: signed }),
  command("inscribe", { entry: bookEntry }),
  command("eraseSpell", { index: count }),
  command("spell", { spell }),
  command("cast", {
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
  command("baseline", { build: buildSchema }),
  command("profile", { data: profile }),
  command("notes", { notes: z.string().max(5000) }),
  command("check", {
    label,
    face: positive.max(20),
    modifier: signed,
    mythic: z.boolean().optional(),
    ammo: z.object({ strike: count, index: count }).strict().optional(),
    dc: count.nullable(),
  }),
]);
export type Op = z.infer<typeof operation>;
export const batch = z.array(operation).min(1).max(12);
export type Change = { field: string; before: string; after: string };
export type Result = {
  state: State;
  summary: string;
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
