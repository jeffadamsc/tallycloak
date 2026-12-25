import { z } from "zod";
import { mapMiniatures, type MapMiniature } from "./maps.ts";
import { storyText } from "./story.ts";
import { alignments } from "../content/alignments.ts";
import {
  creatureBenchmarks,
  npcProfiles,
  npcRoles,
  type NpcRole,
} from "../content/npcs.ts";
import { rollRange } from "./dice.ts";

export { npcRoles, type NpcRole };

const name = z.string().trim().min(1).max(100);
const short = z.string().max(100);
const text = z.string().max(500);
const level = z.number().int().min(-1).max(24);
const modifier = z.number().int().min(-100).max(100);
const distance = z.number().int().min(0).max(5000);
const dc = z.number().int().min(0).max(120);
const count = z.number().int().min(0).max(99999);
export const maxNpcActions = 100;
const formula = z
  .string()
  .trim()
  .max(140)
  .refine((s) => {
    try {
      rollRange(s);
      return true;
    } catch {
      return false;
    }
  }, "Use dice and numbers such as 1d8+4.");

export const npcActionSchema = z.object({
  id: name.optional(),
  name,
  cost: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal("reaction"),
  ]),
  effect: text,
  trigger: text.optional(),
  strikeId: name.optional(),
  hunterEdge: short.optional(),
  reload: z.number().int().min(1).max(3).optional(),
  reloadId: name.optional(),
  recharge: z.number().int().min(1).max(100).optional(),
  maneuver: z.enum(["Grab", "Knockdown", "False opening"]).optional(),
  rider: z
    .object({
      label: name.max(90),
      value: count.min(1),
      rounds: count.min(1).optional(),
      immunity: count.min(1).optional(),
      saveDC: dc.optional(),
    })
    .optional(),
  rage: z.object({ damage: count, hp: count }).optional(),
  impulse: z.boolean().optional(),
  offensiveBonus: modifier.optional(),
  attack: modifier.optional(),
  agile: z.boolean().optional(),
  ammunition: z.boolean().optional(),
  dexterityAttack: z.boolean().optional(),
  strengthDamage: z.boolean().optional(),
  weaponNonlethal: z.boolean().optional(),
  traits: text.optional(),
  spell: name.optional(),
  rank: z.number().int().min(1).max(10).optional(),
  area: z.boolean().optional(),
  healing: z.boolean().optional(),
  reach: distance.optional(),
  range: distance.optional(),
  damage: formula.optional(),
  damageType: short.optional(),
  secondary: z.object({ formula, type: name }).optional(),
  dc: dc.optional(),
  fixedDC: z.boolean().optional(),
  save: z.enum(["Fortitude", "Reflex", "Will"]).optional(),
  basic: z.boolean().optional(),
  uses: z.number().int().min(1).max(1000).optional(),
  pool: name.optional(),
});
export type NpcAction = z.infer<typeof npcActionSchema>;

// Keep old cards readable. Validate editable combinations before a new save.
export function cardIssue(n: Npc) {
  for (const a of n.actions) {
    if (a.trigger && a.cost !== "reaction" && a.cost !== 0)
      return a.name + " · A trigger needs a reaction or a free action.";
    if (
      a.strikeId &&
      !n.actions.some(
        (w) =>
          w.id === a.strikeId &&
          w !== a &&
          !w.spell &&
          !w.maneuver &&
          !w.impulse &&
          w.attack !== undefined,
      )
    )
      return a.name + " · Choose a linked Strike.";
    if (a.reloadId && !n.actions.some((w) => w.id === a.reloadId && w.reload))
      return a.name + " · Choose a weapon to reload.";
    if (a.recharge && (a.uses !== 1 || a.pool))
      return a.name + " · Recharge requires one use and no shared pool.";
  }
}
export const creatureActions = [
  "Grab",
  "Knockdown",
  "Breath weapon",
  "Frightful Presence",
  "Engulf",
  "Affliction",
] as const;
export function creatureAction(
  n: Npc,
  name: (typeof creatureActions)[number],
  id: string,
): NpcAction {
  const stats = npcBenchmarks(n.level);
  const dc = stats.dc.moderate;
  const attack =
    n.skills.find((s) => s.name === "Athletics")?.modifier ??
    stats.skill.moderate;
  switch (name) {
    case "Grab":
    case "Knockdown":
      return {
        id,
        name,
        cost: 1,
        maneuver: name,
        attack,
        traits: "attack",
        rider: {
          label: name === "Grab" ? "Grabbed" : "Prone",
          value: 1,
          ...(name === "Grab" && { rounds: 1 }),
        },
        effect:
          "Confirm the preceding qualifying Strike, reach and size. Roll Athletics without changing the multiple attack penalty. Review critical outcomes.",
      };
    case "Breath weapon":
      return {
        id,
        name,
        cost: 2,
        save: "Reflex",
        basic: true,
        damage: stats.limitedArea,
        dc,
        area: true,
        damageType: "fire",
        traits: "fire",
        uses: 1,
        recharge: 4,
        effect: "Choose the area and damage type for this creature.",
      };
    case "Frightful Presence":
      return {
        id,
        name,
        cost: 0,
        save: "Will",
        dc,
        area: true,
        traits: "aura, emotion, fear, mental",
        rider: { label: "Frightened", value: 2, immunity: 10 },
        effect:
          "Choose creatures entering the aura. Check degree-specific fear and immunity duration.",
      };
    case "Engulf":
      return {
        id,
        name,
        cost: 2,
        save: "Reflex",
        area: true,
        dc,
        rider: { label: "Engulfed", value: 1 },
        effect:
          "Confirm the route and eligible creatures. Review critical outcomes, damage, air, actions and Escape DC.",
      };
    case "Affliction":
      return {
        id,
        name,
        cost: 0,
        save: "Fortitude",
        dc,
        rider: { label: "Affliction", value: 1, rounds: 1, saveDC: dc },
        effect:
          "Set the exposure, onset and interval. Review stages and apply stage damage separately.",
      };
  }
}

function adjustedLevel(from: number, kind: "weak" | "elite") {
  if (kind === "elite") return from + (from < 1 ? 2 : 1);
  return from === 1 ? -1 : from - 1;
}

export const npcSchema = z
  .object({
    id: name,
    name,
    role: z.enum(npcRoles),
    art: z.enum(mapMiniatures).optional(),
    level,
    adjustment: z
      .object({ kind: z.enum(["weak", "elite"]), from: level })
      .optional(),
    goal: text,
    location: short,
    alignment: z.enum(alignments).optional(),
    allegiance: short,
    orders: text,
    motive: text,
    surrender: text,
    notes: z.string().max(4000),
    story: storyText.optional(),
    specialty: short,
    noncombatLevel: level.optional(),
    traits: text,
    size: short,
    senses: text,
    speed: distance,
    flySpeed: distance.optional(),
    swimSpeed: distance.optional(),
    climbSpeed: distance.optional(),
    burrowSpeed: distance.optional(),
    ammo: count.optional(),
    shield: count.optional(),
    hardness: count.optional(),
    fastHealing: count.optional(),
    regeneration: count.optional(),
    deactivatedBy: text.optional(),
    diehard: z.boolean().optional(),
    toughness: z.boolean().optional(),
    underwaterMarauder: z.boolean().optional(),
    spellDC: dc.optional(),
    spellAttack: modifier.optional(),
    perception: modifier,
    ac: z.number().int().min(0).max(120),
    hp: z.number().int().min(1).max(99999),
    fortitude: modifier,
    reflex: modifier,
    will: modifier,
    immunities: text,
    weaknesses: text,
    resistances: text,
    skills: z.array(z.object({ name, modifier })).max(24),
    opening: text,
    actions: z.array(npcActionSchema).min(1).max(maxNpcActions),
  })
  .superRefine(({ actions }, ctx) => {
    const limits = new Map<string, number>();
    actions.forEach(({ pool, uses }, i) => {
      if (!pool) return;
      if (!uses || (limits.has(pool) && limits.get(pool) !== uses))
        ctx.addIssue({
          code: "custom",
          path: ["actions", i, "uses"],
          message: "Set the same use limit on every action in “" + pool + "”.",
        });
      else limits.set(pool, uses);
    });
  })
  .refine(
    ({ adjustment: a, level }) =>
      !a ||
      ((a.kind !== "weak" || a.from >= 1) &&
        level === adjustedLevel(a.from, a.kind)),
    "The adjusted level does not match its starting level.",
  );
export type Npc = z.infer<typeof npcSchema>;

function ratings<T>([extreme, high, moderate, low]: [T, T, T, T]) {
  return { extreme, high, moderate, low };
}

export function npcBenchmarks(n: number) {
  const row = creatureBenchmarks[n + 1];
  if (!row) throw Error("Choose a creature level from -1 to 24.");
  const [
    save,
    [skillExtreme, skillHigh, skillModerate],
    ac,
    [high, moderate, low],
    attack,
    damage,
    [dcExtreme, dcHigh, dcModerate],
    limitedArea,
  ] = row;
  const midpoint = ([min, max]: [number, number]) =>
    Math.round((min + max) / 2);
  return {
    save: ratings(save),
    ac: ratings(ac),
    attack: ratings(attack),
    damage: ratings(damage),
    hpRange: { high, moderate, low },
    hp: {
      high: midpoint(high),
      moderate: midpoint(moderate),
      low: midpoint(low),
    },
    skill: { extreme: skillExtreme, high: skillHigh, moderate: skillModerate },
    dc: { extreme: dcExtreme, high: dcHigh, moderate: dcModerate },
    limitedArea,
  };
}

const roleArt: Record<NpcRole, MapMiniature> = {
  guard: "guard",
  archer: "archer",
  caster: "mage",
  brute: "brute",
  scout: "scout",
  specialist: "merchant",
  "magical striker": "magus",
};

// Class and ancestry names match the catalog. Examples and creature traits
// can describe the same figure in different terms.
const artNames = new Map<string, MapMiniature>([
  ...mapMiniatures.map((art) => [art, art] as const),
  ["cloistered cleric", "cleric"],
  ["simple creature", "beast"],
  ["hunting animal", "wolf"],
  ["flying dragon", "dragon"],
  ["clockwork sentinel", "clockwork"],
  ["restless dead", "zombie"],
  ["cave ooze", "ooze"],
  ["river elemental", "water elemental"],
  ["biting swarm", "swarm"],
  ["animal", "wolf"],
  ["construct", "golem"],
  ["undead", "skeleton"],
]);

export function buildArt(build: string, ancestry = "Human") {
  return artNames.get((ancestry === "Human" ? build : ancestry).toLowerCase());
}

// Match complete words, including the numbered names from batch creation.
export function artFromName(name: string) {
  const words = name.toLowerCase().split(/[^\p{L}\p{N}]+/u);
  for (const [i, word] of words.entries()) {
    const art = artNames.get(word + " " + words[i + 1]) ?? artNames.get(word);
    if (art) return art;
  }
}

export function npcArt(
  npc: Pick<Npc, "role" | "art" | "name" | "traits">,
): MapMiniature {
  if (npc.art) return npc.art;
  // Older cards only have a role, a name and creature traits. Never infer an
  // image from the GM's private story, notes or tactics.
  if (npc.name.trim().toLowerCase() !== npc.role) {
    const art = artFromName(npc.name);
    if (art) return art;
  }
  const traits = npc.traits
    .toLowerCase()
    .trim()
    .split(/\s*,\s*/);
  if (traits.includes("swarm")) return "swarm";
  if (traits.includes("elemental")) {
    for (const trait of traits) {
      const elemental = artNames.get(trait + " elemental");
      if (elemental) return elemental;
    }
  }
  for (const trait of traits) {
    const art = artNames.get(trait);
    if (art && trait !== "human") return art;
  }
  return roleArt[npc.role];
}

export function createNpc(
  role: NpcRole,
  level: number,
  id: string,
  name?: string,
): Npc {
  const stats = npcBenchmarks(level);
  const profile = npcProfiles[role];
  const strike: NpcAction = {
    ...profile.strike,
    cost: 1,
    attack: stats.attack[profile.attack],
    damage: stats.damage[profile.damage],
  };
  const option =
    role === "caster" || role === "magical striker"
      ? {
          ...profile.option,
          dc: role === "caster" ? stats.dc.high : stats.dc.moderate,
          damage: stats.limitedArea,
        }
      : profile.option;
  return npcSchema.parse({
    id,
    role,
    level,
    name: name ?? role[0].toUpperCase() + role.slice(1),
    goal: profile.goal,
    opening: profile.opening,
    location: "",
    allegiance: "",
    orders: "",
    motive: "",
    surrender: "",
    notes: "",
    specialty: "",
    traits: "Human, humanoid",
    size: "Medium",
    senses: "Vision, hearing",
    speed: profile.speed,
    perception: stats.save[profile.perception],
    ac: stats.ac[profile.ac],
    hp: stats.hp[profile.hp],
    fortitude: stats.save[profile.fortitude],
    reflex: stats.save[profile.reflex],
    will: stats.save[profile.will],
    immunities: "",
    weaknesses: "",
    resistances: "",
    skills: Object.entries(profile.skills).map(([name, band]) => ({
      name,
      modifier: stats.skill[band],
    })),
    actions: [strike, option, profile.reaction].map((action, index) => ({
      ...action,
      id: role + "-" + index,
      ...(role === "specialist" &&
        index === 1 && {
          maneuver: "False opening",
          attack: stats.skill.high,
          rider: { label: "False opening", value: 1, rounds: 1 },
        }),
      ...(((role === "guard" && index === 2) ||
        (["brute", "archer"].includes(role) && index === 1)) && {
        strikeId: role + "-0",
      }),
      ...(role === "caster" &&
        index === 1 && {
          spell: "Ember bloom",
          traits: "arcane, concentrate, fire, manipulate",
          area: true,
        }),
    })),
  });
}

// A rebuild resets the combat card. Decisions about this individual stay with their ID.
export function rebuildNpc(npc: Npc, role: NpcRole, level: number): Npc {
  const {
    id,
    name,
    location,
    allegiance,
    orders,
    motive,
    surrender,
    notes,
    specialty,
    noncombatLevel,
  } = npc;
  const next = createNpc(role, level, id, name);
  return {
    ...next,
    location,
    ...(npc.alignment && { alignment: npc.alignment }),
    ...(npc.story && { story: npc.story }),
    ...(npc.art && { art: npc.art }),
    allegiance,
    orders,
    motive,
    surrender,
    notes,
    specialty,
    ...(noncombatLevel !== undefined && { noncombatLevel }),
    goal: npc.goal === npcProfiles[npc.role].goal ? next.goal : npc.goal,
  };
}

export function copyNpcs(source: Npc, ids: string[]): Npc[] {
  const keys = z.array(name).min(1).max(500).parse(ids);
  if (new Set([source.id, ...keys]).size !== keys.length + 1)
    throw Error("Each copy needs a fresh identity.");
  return keys.map((id, i) => {
    const suffix = keys.length === 1 ? "" : " " + (i + 1);
    return npcSchema.parse({
      ...source,
      id,
      name: source.name.slice(0, 100 - suffix.length) + suffix,
    });
  });
}

export function updateNpc(list: Npc[], original: Npc, draft: Npc): Npc[] {
  const next = npcSchema.parse(draft);
  if (next.id !== original.id)
    throw Error("An edit cannot replace an NPC’s identity.");
  const i = list.findIndex((n) => n.id === original.id);
  if (JSON.stringify(list[i]) !== JSON.stringify(original))
    throw Error("This card changed. Reopen it before editing.");
  return list.with(i, next);
}

function shiftDamage(damage: string, delta: number) {
  const clean = damage.toLowerCase().replace(/−/g, "-").replace(/\s+/g, "");
  const flat = clean.match(/(?:^|[+-])\d+$/);
  const dice = clean.slice(0, flat?.index);
  const bonus = Number(flat?.[0] ?? 0) + delta;
  if (!dice) return String(bonus);
  return dice + (bonus > 0 ? "+" + bonus : bonus || "");
}

// Monster Core pp. 6–7. Adjust once from the starting level. No weak HP
// reduction is supplied for creatures already at level 0 or below.
export function adjustNpc(npc: Npc, kind: "weak" | "elite"): Npc {
  if (npc.adjustment) throw Error("Rebuild the card before adjusting again.");
  const from = npc.level;
  const elite = kind === "elite";
  if (!elite && from < 1)
    throw Error("Weak requires a starting level of at least level 1.");
  if (elite && from === 24) throw Error("Elite would exceed level 24.");
  const hp = elite
    ? from < 2
      ? 10
      : from < 5
        ? 15
        : from < 20
          ? 20
          : 30
    : from < 3
      ? -10
      : from < 6
        ? -15
        : from < 21
          ? -20
          : -30;
  const delta = elite ? 2 : -2;
  const next = structuredClone(npc);
  next.adjustment = { kind, from };
  next.level = adjustedLevel(from, kind);
  next.hp += hp;
  for (const key of [
    "ac",
    "perception",
    "fortitude",
    "reflex",
    "will",
  ] as const)
    next[key] += delta;
  if (next.spellAttack !== undefined) next.spellAttack += delta;
  if (next.spellDC !== undefined) next.spellDC += delta;
  for (const skill of next.skills) skill.modifier += delta;
  for (const action of next.actions) {
    if (action.attack !== undefined) action.attack += delta;
    if (action.dc !== undefined && !action.fixedDC) action.dc += delta;
    if (
      action.spell === "Heal" ||
      action.spell === "Harm" ||
      action.spell === "Force Barrage"
    )
      action.offensiveBonus = action.uses ? delta * 2 : delta;
    if (action.damage && !action.healing && action.spell !== "Glimpse Weakness")
      action.damage = shiftDamage(
        action.damage,
        action.uses ? delta * 2 : delta,
      );
  }
  return npcSchema.parse(next);
}

function mean(formula: string) {
  const { min, max } = rollRange(formula);
  return (min + max) / 2;
}

export function npcWarnings(npc: Npc): string[] {
  const stats = npcBenchmarks(npc.level);
  const warnings: string[] = [];
  const original = createNpc(
    npc.role,
    npc.adjustment?.from ?? npc.level,
    npc.id,
  );
  const baseline = npc.adjustment
    ? adjustNpc(original, npc.adjustment.kind)
    : original;
  if (JSON.stringify(npc.actions) !== JSON.stringify(baseline.actions))
    warnings.push("Review custom abilities and their action costs.");
  const extremes: string[] = [];
  if (npc.ac >= stats.ac.extreme || npc.ac < stats.ac.low) extremes.push("AC");
  if (npc.hp > stats.hpRange.high[1] || npc.hp < stats.hpRange.low[0])
    extremes.push("HP");
  for (const key of ["perception", "fortitude", "reflex", "will"] as const)
    if (npc[key] >= stats.save.extreme || npc[key] < stats.save.low)
      extremes.push(key);
  for (const skill of npc.skills)
    if (skill.modifier >= stats.skill.extreme) extremes.push(skill.name);
  for (const a of npc.actions) {
    if (a.fixedDC || /\bDC\s*\d/i.test(a.effect + " " + (a.trigger ?? "")))
      warnings.push("Review fixed DC in " + a.name + ".");
    if (a.dc !== undefined && a.dc >= stats.dc.extreme)
      extremes.push(a.name + " DC");
    if (a.attack !== undefined) {
      if (a.attack >= stats.attack.extreme) extremes.push(a.name + " attack");
      if (a.damage && mean(a.damage) >= mean(stats.damage.extreme))
        extremes.push(a.name + " damage");
    } else if (a.save && a.damage && mean(a.damage) > mean(stats.limitedArea)) {
      extremes.push(a.name + " damage");
    }
  }
  if (extremes.length)
    warnings.push(
      "Review extreme statistics for this level — " + extremes.join(", ") + ".",
    );
  return warnings;
}
