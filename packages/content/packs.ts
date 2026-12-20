import { z } from "zod";
import {
  ancestries,
  ancestryGates,
  attributes,
  backgrounds,
  classes,
  extraFeats,
  generalFeats,
  localLevels,
  paths,
  skillFeats,
  skillKey,
} from "./creation.ts";
import { spellList, bySpellName } from "./spells.ts";
import { stock, stockByName } from "./gear.ts";
import { cat } from "../domain/economy.ts";
import { groups, weapons } from "../domain/strikes.ts";
import { localTraditions } from "./options.ts";
import { records, indexRecords, type Note } from "./catalog.ts";

const name = z
  .string()
  .trim()
  .min(1)
  .max(110)
  .regex(/^[^<>/\x00-\x1f]+$/)
  .refine(
    (n) => !Object.hasOwn(Object.prototype, n) && !n.startsWith("__"),
    "Reserved name",
  );
const text = z
  .string()
  .trim()
  .max(1800)
  .regex(/^[^<>\x00-\x08\x0b-\x1f]*$/);
const field = { name, description: text.optional() };
const integer = z.number().int().nonnegative();
const level = integer.min(1).max(20);
const skill = name.refine((n) => Object.hasOwn(skillKey, n), "Unknown skill");
const attr = z.enum(attributes);
const tradition = z.enum(["Arcane", "Divine", "Occult", "Primal"]);
const distinct = (xs: unknown[]) => new Set(xs).size === xs.length;
const names = z.array(name).min(1).max(100).refine(distinct);
const feat = { ...field, level };
const weapon = z
  .object({
    group: name,
    die: z.union([
      z.literal(4),
      z.literal(6),
      z.literal(8),
      z.literal(10),
      z.literal(12),
    ]),
    type: name,
    simple: z.boolean().default(false),
    agile: z.boolean().default(false),
    finesse: z.boolean().default(false),
    ranged: z.boolean().default(false),
    propulsive: z.boolean().default(false),
    thrown: z.boolean().default(false),
  })
  .strict();
const armor = z
  .object({
    weight: integer.max(3),
    bonus: integer.max(10),
    cap: integer.max(10),
    str: z.number().int().min(-5).max(10),
    penalty: integer.max(30),
  })
  .strict();
const record = z.discriminatedUnion("kind", [
  z
    .object({
      ...field,
      kind: z.literal("Ancestry"),
      hp: integer.min(1).max(24),
      speed: integer.min(5).max(100),
      boosts: z.array(attr).max(2).refine(distinct).default([]),
      flaw: attr.optional(),
      heritages: names,
      feats: names,
    })
    .strict(),
  z.object({ ...field, kind: z.literal("Heritage"), ancestry: name }).strict(),
  z
    .object({
      ...field,
      kind: z.literal("Background"),
      options: z.array(attr).length(2).refine(distinct),
      skill,
      lore: name,
      feat: name,
    })
    .strict(),
  z
    .object({
      ...field,
      kind: z.literal("Class"),
      hp: integer.min(1).max(30),
      keys: z.array(attr).min(1).max(6).refine(distinct),
      skills: z.array(skill).max(4).refine(distinct),
      armor: integer.max(3),
      extra: integer.max(10),
      starter: names,
      training: z.array(z.array(level).max(3).refine(distinct)).length(6),
      slots: integer.max(4).default(0),
      tradition: tradition.optional(),
      paths: names.optional(),
    })
    .strict(),
  z.object({ ...feat, kind: z.literal("Class feat"), role: name }).strict(),
  z
    .object({ ...feat, kind: z.literal("Ancestry feat"), ancestry: name })
    .strict(),
  z.object({ ...feat, kind: z.literal("General feat") }).strict(),
  z
    .object({
      ...feat,
      kind: z.literal("Skill feat"),
      skill,
      rank: integer.min(1).max(4),
    })
    .strict(),
  z
    .object({
      ...field,
      kind: z.literal("Spell"),
      rank: integer.max(10),
      traditions: z.array(tradition).min(1).max(4).refine(distinct),
    })
    .strict(),
  z
    .object({
      ...field,
      kind: z.literal("Equipment"),
      level: integer.max(30),
      price: integer.max(1e9),
      bulk: integer.max(9999),
      category: cat,
      pack: integer.min(1).max(99999).default(1),
      weapon: weapon.optional(),
      armor: armor.optional(),
      staff: z
        .array(z.object({ label: name, rank: integer.max(10) }).strict())
        .min(1)
        .max(80)
        .optional(),
    })
    .strict(),
  z
    .object({
      ...field,
      kind: z.enum([
        "Action",
        "Condition",
        "Creature",
        "Hazard",
        "Rule",
        "Ritual",
        "Trait",
        "Language",
        "Formula",
        "Ability",
        "Archetype note",
      ]),
      level: z.number().int().min(-1).max(30).optional(),
      description: text.min(1),
    })
    .strict(),
]);
export const packSchema = z
  .object({
    format: z.literal("wayfinder-1"),
    title: name,
    revision: name,
    source: text.min(1),
    rights: z.enum(["original", "authorized"]),
    entries: z.array(record).min(1).max(5000),
  })
  .strict();
export type Pack = z.infer<typeof packSchema>;
export type Installed = { data: Pack; digest: string; enabled: boolean };
const norm = (s: string) =>
  s.normalize("NFKC").trim().replace(/[’']/g, "").toLowerCase();
const baseNames = new Set(records.map((n) => norm(n.name)));
const undo: (() => void)[] = [];
function insert<T>(list: T[], value: T) {
  list.push(value);
  undo.push(() => list.pop());
}
function set<T>(obj: Record<string, T>, key: string, value: T) {
  const before = obj[key];
  obj[key] = value;
  undo.push(() => {
    if (before === undefined) delete obj[key];
    else obj[key] = before;
  });
}
function put<T>(map: Map<string, T>, key: string, value: T) {
  if (map.has(key)) throw new Error("Already defined · " + key);
  map.set(key, value);
  undo.push(() => map.delete(key));
}
export function resetPacks() {
  while (undo.length) undo.pop()!();
}
function register(p: Pack, reserved: Set<string>) {
  const extra: Note[] = [];
  const metadata = new Map<string, string>();
  function unique(n: string, description = "") {
    if (reserved.has(norm(n)))
      throw new Error("Choose a unique local name for " + n + ".");
    reserved.add(norm(n));
    metadata.set(n, description);
  }
  for (const e of p.entries) {
    unique(e.name, e.description);
    if (e.kind === "Ancestry") {
      if (
        e.boosts.length !== (e.flaw ? 2 : 0) ||
        (e.flaw && e.boosts.includes(e.flaw))
      )
        throw new Error(
          "Choose two ancestry boosts and a separate flaw, or use free boosts.",
        );
      for (const k of [...e.heritages, ...e.feats]) unique(k);
      set(ancestries, e.name, { ...e, heritages: [...e.heritages] });
      set(ancestryGates, e.name, []);
    }
    if (e.kind === "Class") {
      if (!!e.slots !== !!e.tradition || e.slots === 1)
        throw new Error(
          "Use 2–4 slots and a tradition for a spellcasting class.",
        );
      for (const k of [...e.starter, ...(e.paths ?? [])]) unique(k);
      set(classes, e.name, {
        ...e,
        sub: e.paths ? "Specialty" : "",
        bookId: 0,
      });
      set(paths, e.name, e.paths ?? []);
      set(extraFeats, e.name, []);
      if (e.tradition) put(localTraditions, e.name, e.tradition);
    }
  }
  for (const e of p.entries) {
    const k = e.name;
    switch (e.kind) {
      case "Ancestry":
      case "Class":
        break;
      case "Heritage":
      case "Ancestry feat": {
        if (!Object.hasOwn(ancestries, e.ancestry))
          throw new Error("Unknown ancestry for " + k);
        if (e.kind === "Heritage") insert(ancestries[e.ancestry].heritages, k);
        else
          set(ancestryGates, e.ancestry, [
            ...(ancestryGates[e.ancestry] ?? []),
            [k, e.level],
          ]);
        break;
      }
      case "Class feat":
        if (!Object.hasOwn(classes, e.role))
          throw new Error("Unknown class for " + k);
        set(extraFeats, e.role, [...(extraFeats[e.role] ?? []), [k, e.level]]);
        break;
      case "General feat":
        insert(generalFeats, k);
        put(localLevels, k, e.level);
        break;
      case "Skill feat":
        set(skillFeats, k, [e.skill, e.rank, e.level]);
        break;
      case "Background":
        if (!/^[\p{L}\p{N} '’()-]+$/u.test(e.lore))
          throw new Error("Check Lore for " + k);
        set(backgrounds, k, e);
        break;
      case "Equipment": {
        if (
          (e.armor && e.category !== "Armor") ||
          (e.category === "Staves" ? !e.staff || e.pack !== 1 : !!e.staff) ||
          (e.weapon && e.category !== "Weapons")
        )
          throw new Error("Check equipment category for " + k);
        if (e.weapon) {
          if (!groups.includes(e.weapon.group))
            throw new Error("Unknown weapon group for " + k);
          put(weapons, k, e.weapon);
        }
        const line = { ...e, label: k };
        insert(stock, line);
        put(stockByName, k, line);
        break;
      }
      case "Spell": {
        const spell = { label: k, rank: e.rank, traditions: e.traditions };
        insert(spellList, spell);
        put(bySpellName, k.toLowerCase(), spell);
        break;
      }
      default:
        extra.push({
          name: k,
          kind: e.kind,
          detail: e.description,
          level: e.level,
          path: "",
          url: "",
          status: "Reference",
          version: "",
          page: "",
          terms: "",
          edition: "Remaster",
        });
    }
  }
  return [...indexRecords().filter((r) => metadata.has(r.name)), ...extra].map(
    (n) => ({
      ...n,
      version: p.revision,
      source: p.title,
      page: p.title + " · " + p.revision,
      terms: n.terms + " " + p.title,
      url: "",
      path: "",
      detail: [
        n.detail,
        n.detail !== metadata.get(n.name) && metadata.get(n.name),
      ]
        .filter(Boolean)
        .join(" · "),
    }),
  );
}
export function activatePacks(packs: Installed[]) {
  resetPacks();
  const reserved = new Set(baseNames),
    titles = new Set<string>();
  try {
    return packs.flatMap(({ data, enabled }) => {
      if (!enabled) return [];
      if (titles.has(norm(data.title)) || norm(data.title) === "built-in")
        throw new Error("Choose a unique pack title.");
      titles.add(norm(data.title));
      return register(data, reserved);
    });
  } catch (e) {
    resetPacks();
    throw e;
  }
}
