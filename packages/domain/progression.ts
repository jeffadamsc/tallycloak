import { z } from "zod";
import { attributes, skillKey } from "../content/creation.ts";
const text = z
  .string()
  .trim()
  .max(140)
  .regex(/^[^<>\x00-\x1f]*$/);
const name = text.min(1);
export const attribute = z.enum(attributes);
const modifier = z.number().int().min(-5).max(12);
export const mods = z
  .object({
    Str: modifier,
    Dex: modifier,
    Con: modifier,
    Int: modifier,
    Wis: modifier,
    Cha: modifier,
  })
  .strict();
export const initial = { Str: 0, Dex: 0, Con: 0, Int: 0, Wis: 0, Cha: 0 };
const unique = (items: string[]) => new Set(items).size === items.length;
const boosts = z
  .array(attribute)
  .max(4)
  .refine(unique, "Choose different attributes at this step.");
const feat = z
  .object({ kind: name, label: name, level: z.number().int().min(0).max(20) })
  .strict();
export const validSkill = (k: string) =>
  Object.hasOwn(skillKey, k) || /^[\p{L}\p{N} '’()-]+ Lore$/u.test(k);
const ranks = z.record(name.refine(validSkill), z.number().int().min(0).max(4));
export const foundation = z
  .object({
    attributes: mods,
    partial: z.array(attribute).max(6).refine(unique),
    heritageSkill: name.optional(),
    key: attribute,
    heritage: text,
    background: text,
    path: text,
    classSkill: text,
    hpPerLevel: z.number().int().min(1).max(30),
    skills: ranks,
    feats: z.array(feat).max(240),
  })
  .strict();
const allocation = z.object({
  alternate: z.boolean(),
  ancestryBoosts: boosts,
  backgroundBoosts: boosts,
  freeBoosts: boosts,
  flaws: z.array(attribute).max(6).refine(unique).optional(),
});
const choices = z.record(
  z.enum([
    "Ancestry",
    "Class",
    "General",
    "Skill",
    "Skillful lesson",
    "Stylish tricks",
    "Archetype",
    "Bonus general",
    "Bonus class",
    "Second class",
    "Bonus ancestry",
  ]),
  name,
);
export const creation = z
  .object({
    name,
    ancestry: name,
    role: name,
    heritage: name,
    heritageSkill: name.optional(),
    background: name,
    path: text,
    key: attribute,
    lore: name.optional(),
    backgroundSkill: name.optional(),
    flaws: allocation.shape.flaws,
    alternate: z.boolean(),
    ancestryBoosts: boosts,
    backgroundBoosts: boosts,
    freeBoosts: boosts,
    trained: z
      .array(name)
      .max(26)
      .refine(unique, "Choose distinct trained skills."),
    classSkills: z.array(name).max(4),
    dual: z
      .object({
        role: name,
        path: text,
        key: attribute,
        boost: z.boolean(),
        skills: z.array(name).max(4),
      })
      .strict()
      .optional(),
    features: z.record(name, name).optional(),
    choices,
    freeArchetype: z.boolean().optional(),
    gradual: z.boolean().optional(),
    paragon: z.boolean().optional(),
    mythic: z.boolean().optional(),
    mythicTrials: z.boolean().optional(),
    stamina: z.enum(["Standard", "Stabilize", "No limit"]).optional(),
    levelZero: name.optional(),
    apprentice: z
      .object({
        role: name,
        path: text,
        weapon: name.optional(),
        cantrips: z.array(name).length(2).optional(),
        attribute: attribute.optional(),
      })
      .strict()
      .optional(),
    withoutLevel: z.boolean().optional(),
    automaticBonus: z.boolean().optional(),
    deity: text.optional(),
    font: z.enum(["Heal", "Harm"]).optional(),
    devotion: z
      .enum(["Lay on Hands", "Touch of the Void", "Shields of the Spirit"])
      .optional(),
    hex: z.enum(["Phase Familiar", "Patron’s Puppet"]).optional(),
    thesis: name.optional(),
    reviewed: z.literal(true),
  })
  .strict();
export const advancement = z
  .object({
    features: z.record(name, name).optional(),
    potency: z.array(name.refine(validSkill)).max(3).optional(),
    apex: attribute.optional(),
    magic: z
      .array(
        z
          .object({
            rank: z.number().int().min(0).max(10),
            mode: z.enum(["curriculum", "study"]).optional(),
            second: z.boolean().optional(),
            labels: z.array(name).min(1).max(12),
          })
          .strict(),
      )
      .max(66)
      .optional(),
    method: z.enum(["xp", "milestone"]),
    dedicationSkills: z.array(name).max(2).optional(),
    boosts,
    skills: z.array(name).max(4),
    choices,
    notes: z.string().trim().max(500),
    heal: z.boolean(),
    perfection: z.enum(["Fortitude", "Reflex", "Will"]).optional(),
    weaponGroup: name.optional(),
    language: text.optional(),
    reviewed: z.literal(true),
  })
  .strict();
export const progress = foundation
  .extend({
    potency: z
      .record(name.refine(validSkill), z.number().int().min(1).max(3))
      .optional(),
    apex: z.object({ key: attribute, base: modifier }).strict().optional(),
    source: z.enum(["guided", "confirmed"]),
    allocation: allocation.optional(),
    origin: creation.optional(),
    trials: z
      .object({
        count: z.number().int().min(1).max(27),
        choices: z.array(name).min(1).max(11),
      })
      .strict()
      .optional(),
    journal: z.array(
      z
        .object({
          level: z.number().int(),
          details: z.string().max(2000),
          selection: advancement.optional(),
        })
        .strict(),
    ),
    perfections: z.array(z.enum(["Fortitude", "Reflex", "Will"])).max(3),
  })
  .strict();
export const levels = z.array(advancement).max(19);
export function planText(d?: Advancement) {
  if (!d) return;
  return (
    [
      ...d.boosts.map((x) => x + " boost"),
      ...d.skills,
      ...(d.magic ?? []).flatMap((g) =>
        g.labels.map(
          (label) =>
            (g.second ? "Second · " : "") +
            (g.mode === "study"
              ? "Study "
              : g.mode === "curriculum"
                ? "Curriculum "
                : "") +
            label +
            " · " +
            (g.rank ? "Rank " + g.rank : "Cantrip"),
        ),
      ),
      ...(d.potency ?? []).map((x) => x + " potency"),
      d.apex && d.apex + " apex",
      ...Object.entries({ ...d.choices, ...d.features }).map(
        ([k, v]) => k + " · " + v,
      ),
      ...(d.dedicationSkills ?? []),
      d.perfection,
      d.weaponGroup,
      d.language,
      d.notes,
    ]
      .filter(Boolean)
      .join(", ") || "Automatic features"
  );
}
export const progressionOps = [
  z
    .object({ kind: z.literal("mythicTrial"), choice: name.optional() })
    .strict(),
  z
    .object({
      kind: z.literal("takeClass"),
      origin: creation,
      method: z.enum(["milestone", "xp", "fast"]),
      reviewed: z.literal(true),
    })
    .strict(),
  z
    .object({ kind: z.literal("forecast"), levels, reviewed: z.literal(true) })
    .strict(),
  z
    .object({
      kind: z.literal("rebuild"),
      retrain: z
        .object({
          days: z.number().int().min(1).max(365),
          cost: z.number().int().min(0).max(1e9),
        })
        .strict()
        .optional(),
      origin: creation,
      levels,
      reviewed: z.literal(true),
    })
    .strict(),
  z
    .object({
      kind: z.literal("xp"),
      amount: z.number().int().min(-99999).max(99999),
    })
    .strict(),
  z
    .object({
      kind: z.literal("foundation"),
      data: foundation,
      perfections: z
        .array(z.enum(["Fortitude", "Reflex", "Will"]))
        .max(3)
        .optional(),
      reviewed: z.literal(true),
    })
    .strict(),
  z.object({ kind: z.literal("levelUp"), data: advancement }).strict(),
] as const;
export type Progress = z.infer<typeof progress>;
export type Foundation = z.infer<typeof foundation>;
export type Creation = z.infer<typeof creation>;
export type Advancement = z.infer<typeof advancement>;
export type Slot = keyof Advancement["choices"];
