import {
  additions,
  coreFeat,
  unmetCoreRequirement,
} from "../content/core-feats.ts";
import { currentMaxHP } from "./health.ts";
import { roles, otherProgress, otherOrigin } from "./dual.ts";
import { paths as classPaths } from "../content/creation.ts";
import { mixed } from "../content/heritages.ts";
import { learnGroup } from "./spells.ts";
import { applyPotency, automatic, boosted } from "./variants.ts";
import {
  decisions,
  verifySelections,
  missingRequirement,
} from "./decisions.ts";
import {
  archetypeEntry,
  validateArchetype,
  grantDedication,
  applyArchetypeRanks,
  archetypeCasting,
  resilience,
} from "./archetypes.ts";
import { optionsFor } from "../content/options.ts";
import { grants, pathFeats } from "./grants.ts";
import {
  ancestries,
  backgrounds,
  backgroundInfo,
  ancestryGates,
  classes,
  skillKey,
  extraFeats,
  generalFeats,
  generalLevel,
  skillFeats,
  type Attribute,
} from "../content/creation.ts";
import { stockByName } from "../content/gear.ts";
import { frame, plus, type State, type Op, type Selector } from "./model.ts";
import { classFeature } from "../content/features.ts";
import {
  creation,
  validSkill,
  initial,
  type Progress,
  type Creation,
  type Slot,
  type Advancement,
  type Foundation,
} from "./progression.ts";
import type { Diff } from "./market.ts";

const has = (p: Foundation, name: string) =>
  p.feats.some((f) => f.label.toLowerCase() === name.toLowerCase());
export const classInfo = (role: string) =>
  Object.hasOwn(classes, role) ? classes[role] : undefined;
export function missingProfile(d?: Creation) {
  return (
    !!d &&
    (!Object.hasOwn(ancestries, d.ancestry) ||
      !Object.hasOwn(backgrounds, d.background) ||
      roles(d).some((role) => !classInfo(role)))
  );
}
export const proficiency = (level: number, rank: number, p?: Progress) =>
  p?.origin?.withoutLevel
    ? rank
      ? rank * 2
      : -2
    : rank
      ? level + rank * 2
      : 0;
export const maxRank = (level: number) =>
  level >= 15 ? 4 : level >= 7 ? 3 : level >= 2 ? 2 : 1;
export function levelAttributes(
  p: Foundation & Pick<Progress, "apex">,
  boosts: Attribute[],
) {
  const attributes = { ...p.attributes },
    partial = [...p.partial];
  const apex = p.apex ? { ...p.apex } : undefined;
  if (apex) attributes[apex.key] = apex.base;
  for (const a of boosts) {
    if (attributes[a] >= 4 && !partial.includes(a)) partial.push(a);
    else {
      attributes[a]++;
      if (partial.includes(a)) partial.splice(partial.indexOf(a), 1);
    }
  }
  if (apex) {
    apex.base = attributes[apex.key];
    attributes[apex.key] = Math.max(4, apex.base + 1);
    return { attributes, partial, apex };
  }
  return { attributes, partial };
}
export function advanceNeeds(
  role: string,
  level: number,
  choices: Advancement["choices"] = {},
  rules?: Creation,
) {
  const slots: Slot[] = [];
  const secondary = rules?.dual;
  const hasRole = (name: string) => role === name || secondary?.role === name;
  if (level % 4 === 1 || (rules?.paragon && level % 2)) slots.push("Ancestry");
  if (level === 1 && rules?.paragon) slots.push("Bonus ancestry");
  if (level % 4 === 3) slots.push("General");
  if (
    level % 2 === 0 ||
    (level === 1 && (!classInfo(role)?.slots || role === "Summoner"))
  )
    slots.push("Class");
  if (
    secondary &&
    (level % 2 === 0 ||
      (level === 1 &&
        (!classInfo(secondary.role)?.slots ||
          secondary.role === "Summoner" ||
          secondary.path === "School of Unified Magical Theory")))
  )
    slots.push("Second class");
  if (rules?.freeArchetype && level % 2 === 0) slots.push("Archetype");
  if (level % 2 === 0 || hasRole("Rogue")) slots.push("Skill");
  if (!hasRole("Rogue") && hasRole("Investigator") && level > 1 && level % 2)
    slots.push("Skillful lesson");
  if (hasRole("Swashbuckler") && [3, 7, 15].includes(level))
    slots.push("Stylish tricks");
  if (level > 1 && choices.Ancestry === "Natural Ambition")
    slots.push("Bonus class");
  if (level > 1 && choices.Ancestry === "General Training")
    slots.push("Bonus general");
  const increases =
    level === 1
      ? 0
      : level % 2 === 1 || hasRole("Rogue") || hasRole("Investigator")
        ? 1
        : 0;
  return {
    slots,
    increases,
    boosts: rules?.gradual ? Number(level % 5 !== 1) : level % 5 === 0 ? 4 : 0,
    perfection: hasRole("Monk") && [7, 11, 15].includes(level),
  };
}
export function slotsAt(role: string, level: number) {
  const cap = classInfo(role)?.slots;
  if (!cap) return [];
  return Array.from(
    {
      length: Math.min(
        ["Magus", "Summoner", "Animist"].includes(role) ? 9 : 10,
        Math.ceil(level / 2),
      ),
    },
    (_, i) => (i === 9 ? 1 : cap - (level === i * 2 + 1 ? 1 : 0)),
  );
}
export function startingMods(d: Creation) {
  const a = { ...initial };
  const profile = ancestries[d.ancestry];
  if (!d.alternate && profile?.flaw) a[profile.flaw]--;
  for (const k of d.flaws ?? []) a[k]--;
  for (const k of [
    ...d.ancestryBoosts,
    ...d.backgroundBoosts,
    ...d.freeBoosts,
    d.key,
    ...(d.dual?.boost && d.dual.key !== d.key ? [d.dual.key] : []),
  ])
    a[k]++;
  return a;
}
export const orders: Record<string, [string, string, string]> = {
  Animal: ["Athletics", "Animal Companion", "Heal Animal"],
  Leaf: ["Diplomacy", "Leshy Familiar", "Cornucopia"],
  Storm: ["Acrobatics", "Storm Born", "Tempest Surge"],
  Untamed: ["Intimidation", "Untamed Form", "Untamed Shift"],
  Flame: ["Acrobatics", "Fire Lung", "Wildfire"],
  Stone: ["Crafting", "Steadying Stone", "Crushing Ground"],
  Wave: ["Medicine", "Shore Step", "Rising Surf"],
};
const styles: Record<string, string> = {
  Battledancer: "Performance",
  Braggart: "Intimidation",
  Fencer: "Deception",
  Gymnast: "Athletics",
  Wit: "Diplomacy",
  Rascal: "Thievery",
};
export function skillChoices(role: string, path: string) {
  if (role === "Druid" && Object.hasOwn(orders, path))
    return ["Nature", orders[path][0]];
  if (role === "Swashbuckler" && Object.hasOwn(styles, path))
    return ["Acrobatics", styles[path]];
  if (role === "Rogue") {
    if (path === "Thief") return ["Stealth", "Thievery"];
    if (path === "Mastermind")
      return ["Stealth", "Society", "Arcana/Nature/Occultism/Religion"];
    if (path === "Scoundrel") return ["Stealth", "Deception", "Diplomacy"];
    if (path === "Ruffian") return ["Stealth", "Intimidation"];
  }
  return optionsFor(role, path).skills ?? classInfo(role)?.skills ?? [];
}
export function allowedKeys(role: string, path: string) {
  if (role === "Rogue")
    return (
      path === "Ruffian"
        ? ["Dex", "Str"]
        : path === "Scoundrel"
          ? ["Dex", "Cha"]
          : path === "Mastermind"
            ? ["Dex", "Int"]
            : ["Dex"]
    ) as Attribute[];
  return classInfo(role)?.keys ?? [];
}
export function trainingCount(d: Creation) {
  const fixed = classTraining(d.role, 1)?.auto;
  return (
    Number(!!fixed && fixed === backgroundInfo(d).lore + " Lore") +
    backgroundInfo(d).trained.length +
    skillChoices(d.role, d.path).length +
    (d.dual?.skills.length ?? 0) +
    Math.max(
      0,
      Math.max(...roles(d).map((role) => classInfo(role)?.extra ?? 0)) +
        startingMods(d).Int,
    ) +
    (["Skilled Human", "Ant Kholo"].includes(d.heritage) ? 1 : 0) +
    ([d.choices.Ancestry, d.choices["Bonus ancestry"]].includes("Natural Skill")
      ? 2
      : 0)
  );
}
export function creationSlots(d: Creation) {
  const slots = advanceNeeds(d.role, 1, {}, d).slots;
  if (d.role === "Wizard" && d.path === "School of Unified Magical Theory")
    slots.push("Class");
  if (
    d.heritage === "Versatile Human" ||
    [d.choices.Ancestry, d.choices["Bonus ancestry"]].includes(
      "General Training",
    )
  )
    slots.push("Bonus general");
  if (
    d.heritage === "Versatile Human" &&
    [d.choices.Ancestry, d.choices["Bonus ancestry"]].includes(
      "General Training",
    )
  )
    slots.push("General");
  if (
    [d.choices.Ancestry, d.choices["Bonus ancestry"]].includes(
      "Natural Ambition",
    )
  )
    slots.push("Bonus class");
  return slots;
}
export function suggestedFeats(
  slot: Slot,
  role: string,
  ancestry: string,
  level: number,
  heritage = "",
) {
  if (slot === "Archetype") return [];
  if (slot === "Ancestry" || slot === "Bonus ancestry")
    return [
      ...[ancestry, mixed.get(heritage)].flatMap((a) =>
        a && Object.hasOwn(ancestries, a)
          ? [
              ...ancestries[a].feats,
              ...(ancestryGates[a] ?? [])
                .filter(([, min]) => min <= level)
                .map(([feat]) => feat),
              ...additions("Ancestry", a, level),
            ]
          : [],
      ),
      ...additions("Ancestry", heritage, level),
    ];
  if (slot === "Class" || slot === "Bonus class" || slot === "Second class")
    return [
      ...(classInfo(role)?.starter ?? []),
      ...(Object.hasOwn(extraFeats, role) ? extraFeats[role] : [])
        .filter(([, min]) => min <= (slot === "Bonus class" ? 1 : level))
        .map(([name]) => name),
      ...additions("Class", role, slot === "Bonus class" ? 1 : level),
    ];
  return [
    ...(slot === "General" || slot === "Bonus general"
      ? generalFeats.filter(
          (x) => generalLevel(x) <= (slot === "Bonus general" ? 1 : level),
        )
      : []),
    ...Object.keys(skillFeats).filter(
      (k) => skillFeats[k][2] <= (slot === "Bonus general" ? 1 : level),
    ),
    ...additions("Skill", "Skill", slot === "Bonus general" ? 1 : level),
    ...(["General", "Bonus general"].includes(slot)
      ? additions("General", "General", slot === "Bonus general" ? 1 : level)
      : []),
  ];
}
function requireThat(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
export const staminaFeats = ["Steel Your Resolve", "Encouraging Words"];
export function staminaRequirement(
  name: string,
  slot: Slot,
  level: number,
  skills: Record<string, number>,
  style?: string,
) {
  if (name === "Steel Your Resolve")
    return slot !== "General" || level < 3
      ? "Requires a General feat at level 3 or higher."
      : undefined;
  if (
    level < 2 ||
    !(
      ["General", "Skill", "Skillful lesson"].includes(slot) ||
      (slot === "Stylish tricks" && style === "Diplomacy")
    )
  )
    return "Choose a skill or general feat slot at level 2 or higher.";
  if (!skills.Diplomacy) return "Requires trained proficiency in Diplomacy.";
}
let known: Set<string> | undefined;
function knownFeats() {
  return (known ??= new Set(
    [
      ...Object.keys(classes).flatMap((c) =>
        suggestedFeats("Class", c, "", 20),
      ),
      ...Object.keys(ancestries).flatMap((a) =>
        suggestedFeats("Ancestry", "", a, 20),
      ),
    ].map((name) => name.toLowerCase()),
  ));
}
function chooseFeats(
  p: Progress,
  slots: Slot[],
  choices: Advancement["choices"],
  role: string,
  ancestry: string,
  level: number,
) {
  requireThat(
    Object.keys(choices).length === slots.length,
    "Complete the required feat choices for this level.",
  );
  for (const kind of slots) {
    const second = kind === "Second class" ? p.origin?.dual : undefined;
    const owner = second?.role ?? role;
    const feat = choices[kind];
    requireThat(feat, "Choose a " + kind + " feat.");
    const canonical = feat.toLowerCase();
    requireThat(
      !has(p, feat) &&
        !p.feats.some(
          (f) => archetypeEntry(f.label)?.feat?.toLowerCase() === canonical,
        ),
      "Already selected " +
        feat +
        ". Specify the specialization for repeatable feats.",
    );
    const entry = validateArchetype(feat, role, p, level);
    if (entry) {
      requireThat(
        kind === "Class" || kind === "Second class" || kind === "Archetype",
        "Use an eligible class or archetype slot.",
      );
      p.feats.push({ label: entry.label, kind, level });
      continue;
    }
    if (kind === "Archetype" && !feat.startsWith("Custom · "))
      throw new Error(
        "Choose an eligible archetype feat, or prefix a manually verified choice with Custom · .",
      );
    const variant = staminaFeats.find((x) => x.toLowerCase() === canonical);
    if (variant) {
      const reason = staminaRequirement(
        variant,
        kind,
        level,
        p.skills,
        p.classSkill,
      );
      requireThat(!reason, reason ?? "");
      p.feats.push({ label: variant, kind, level });
      continue;
    }
    const rule = coreFeat(feat);
    if (rule) {
      requireThat(
        suggestedFeats(
          kind,
          owner,
          ancestry,
          kind.startsWith("Bonus") ? 1 : level,
          p.heritage,
        ).includes(rule.name),
        feat + " is unavailable in this slot or at this level.",
      );
      const missing = unmetCoreRequirement(
        feat,
        p.skills,
        p.feats.map((x) => x.label),
        p.attributes,
        kind,
        p.classSkill,
      );
      requireThat(!missing, feat + " requires " + missing + ".");
    }
    const knownSkill = Object.keys(skillFeats).find(
      (k) => k.toLowerCase() === canonical,
    );
    if (
      knownSkill ||
      knownFeats().has(canonical) ||
      generalFeats.some((f) => f.toLowerCase() === canonical)
    ) {
      requireThat(
        suggestedFeats(
          kind,
          owner,
          ancestry,
          kind.startsWith("Bonus") ? 1 : level,
          p.heritage,
        ).some((x) => x.toLowerCase() === canonical),
        feat + " is unavailable in this slot or at this level.",
      );
    }
    if (feat === "Snare Setter")
      requireThat(
        p.skills.Crafting >= 1,
        "Snare Setter requires trained Crafting.",
      );
    if (feat === "Nocturnal Tripkee")
      requireThat(level === 1, "Choose Nocturnal Tripkee at first level.");
    if (knownSkill) {
      const [skill, rank] = skillFeats[knownSkill];
      requireThat(
        p.skills[skill] >= rank,
        "Insufficient proficiency in " + skill + " for " + feat + ".",
      );
      if (kind === "Stylish tricks")
        requireThat(
          skill === "Acrobatics" || skill === p.classSkill,
          "Choose an Acrobatics or style skill feat.",
        );
      if (kind === "Skillful lesson")
        requireThat(
          ["Int", "Wis", "Cha"].includes(skillKey[skill]) ||
            skill === p.classSkill,
          "Select a mental or methodology skill feat.",
        );
    }
    const known = suggestedFeats(kind, owner, ancestry, level, p.heritage).find(
      (x) => x.toLowerCase() === canonical,
    );
    const need = missingRequirement(
      known ?? feat,
      owner,
      second?.path ?? p.path,
      p.feats.map((f) => f.label),
      p.attributes,
    );
    requireThat(!need, feat + " requires " + need + ".");
    p.feats.push({ label: known ?? feat, kind, level });
  }
}
export function training(
  role: string,
  p: Progress,
  level: number,
  index: number,
): number {
  if (p.origin?.dual && index < 4) {
    const first = { ...p, origin: { ...p.origin, dual: undefined } };
    return Math.max(
      training(role, first, level, index),
      training(p.origin.dual.role, otherProgress(p), level, index),
    );
  }
  const cls = classInfo(role);
  if (!cls) return 1;
  const track =
    role === "Cleric" && index === 1
      ? /warpriest/i.test(p.path)
        ? [1, 15]
        : [3]
      : cls.training[index];
  const save = ["Perception", "Fortitude", "Reflex", "Will"][index];
  const natural =
    1 +
    track.filter((n) => n <= level).length +
    (role === "Monk" ? p.perfections.filter((k) => k === save).length : 0);
  return save && has(p, "Canny Acumen (" + save + ")")
    ? Math.max(natural, level >= 17 ? 3 : 2)
    : natural;
}
export function classTraining(role: string, level: number) {
  const auto =
    role === "Commander"
      ? "Warfare Lore"
      : role === "Inventor"
        ? "Crafting"
        : role === "Thaumaturge"
          ? "Esoteric Lore"
          : role === "Necromancer"
            ? "Undead Lore"
            : null;
  if (!auto) return;
  const rank = level < 3 ? 1 : role === "Commander" ? 2 : maxRank(level);
  return { auto, rank };
}
export function casting(role: string, p: Progress, level: number) {
  const track =
    role === "Cleric" && /warpriest/i.test(p.path)
      ? [11, 19]
      : ["Magus", "Summoner"].includes(role)
        ? [9, 17]
        : [7, 15, 19];
  const spell =
    p.attributes[role === "Magus" ? "Int" : p.key] +
    proficiency(level, 1 + track.filter((n) => n <= level).length, p);
  return {
    spell,
    dc: 10 + spell,
    classDC:
      10 +
      p.attributes[p.key] +
      proficiency(level, training(role, p, level, 5), p),
  };
}
export function levelStats(s: State, p: Progress, level: number) {
  const base = oneClassStats(s, p, level);
  if (p.origin?.dual) {
    const secondary = otherProgress(p);
    const alt = oneClassStats(
      { ...s, build: { ...s.build, role: p.origin.dual.role } },
      secondary,
      level,
    );
    base.AC = Math.max(base.AC, alt.AC);
    base.Speed = Math.max(base.Speed, alt.Speed);
  }
  return base;
}
function oneClassStats(s: State, p: Progress, level: number) {
  const role = s.build.role,
    cls = classInfo(role),
    a = p.attributes;
  const item =
    p.source === "guided"
      ? s.items.find((x) => x.category === "Armor" && x.equipped)
      : undefined;
  const suit = item?.stockId ? stockByName.get(item.stockId)?.armor : undefined;
  const rune = (family: string) =>
    automatic(p, level, family) ??
    (family === "Resilient" && !item?.invested ? undefined : item?.runes)
      ?.map((n) => stockByName.get(n)?.rune)
      .find((r) => r?.family === family)?.tier ??
    0;
  const normal =
    (role === "Cleric" && /warpriest/i.test(p.path)) ||
    (role === "Rogue" && p.path === "Ruffian") ||
    (role === "Necromancer" &&
      p.origin?.features?.["Fatal method"] === "Reaper")
      ? 2
      : (cls?.armor ?? 0);
  const trained =
    has(p, "Champion Dedication") ||
    has(p, "Guardian Dedication") ||
    has(p, "Sentinel Dedication")
      ? normal >= 2
        ? 3
        : 2
      : normal;
  const def =
    role === "Guardian" && suit && suit.weight >= 2
      ? 1 + [5, 11, 15].filter((n) => n <= level).length
      : suit && suit.weight > trained
        ? has(p, "Armor Proficiency") && suit.weight === trained + 1
          ? level >= 13
            ? 2
            : 1
          : has(p, "Rogue Dedication") && suit.weight === 1
            ? 1
            : 0
        : training(role, p, level, 4);
  const lighter = item?.material?.startsWith("Dawnsilver") ? 1 : 0;
  const speedPenalty = suit
    ? Math.max(
        0,
        suit.penalty - 5 * lighter - (a.Str >= suit.str - lighter ? 5 : 0),
      )
    : 0;
  const bonus = (i: number) =>
    proficiency(level, training(role, p, level, i), p);
  const tough =
    level *
    (Number(has(p, "Toughness")) + Number(has(p, "Mountain’s Stoutness")));
  const origin = Object.hasOwn(ancestries, s.build.ancestry)
    ? ancestries[s.build.ancestry]
    : undefined;
  const health = [
    "Hold-Scarred Orc",
    "Unbreakable Goblin",
    "Dragonscaled Kobold",
  ].includes(p.heritage)
    ? p.heritage === "Hold-Scarred Orc"
      ? 12
      : 10
    : (origin?.hp ?? 0);
  const fast = 10 + 5 * Math.floor((level - 3) / 4);
  const movement =
    level < 3
      ? 0
      : role === "Monk" && !suit?.weight
        ? fast
        : role === "Barbarian"
          ? 5
          : role === "Swashbuckler"
            ? Math.floor(fast / 10) * 5
            : 0;
  return {
    AC:
      10 +
      Math.min(a.Dex, suit?.cap ?? Infinity) +
      proficiency(level, def, p) +
      (suit?.bonus ?? 0) +
      rune("Armor potency"),
    Fortitude: a.Con + bonus(1) + rune("Resilient"),
    Reflex: a.Dex + bonus(2) + rune("Resilient"),
    Will: a.Wis + bonus(3) + rune("Resilient"),
    Perception: a.Wis + bonus(0) + (automatic(p, level, "Perception") ?? 0),
    maxHP:
      health + level * (p.hpPerLevel + a.Con) + tough + resilience(p, level),
    Speed:
      (origin?.speed ?? 0) +
      (has(p, "Fleet") ? 5 : 0) +
      (has(p, "Nimble Elf") ? 5 : 0) +
      movement -
      (has(p, "Unburdened Iron") ? 0 : speedPenalty),
  };
}
export function adjustBuild(before: State, s: State, diff: Diff) {
  const p = s.progress,
    old = before.progress;
  if (!p || !old) return;
  const prev = levelStats(before, old, before.build.level),
    next = levelStats(s, p, s.build.level);
  for (const key of [
    ...([
      "AC",
      "Fortitude",
      "Reflex",
      "Will",
      "Perception",
      "Speed",
    ] as Selector[]),
    "maxHP" as const,
  ]) {
    const score = s.build[key];
    if (score === null || prev[key] === next[key]) continue;
    const value = score + next[key] - prev[key];
    diff(key, score, value);
    s.build[key] = value;
  }
}
export function createHero(input: Creation): State {
  const d = creation.parse(input),
    a = ancestries[d.ancestry],
    c = classInfo(d.role);
  requireThat(
    c &&
      Object.hasOwn(ancestries, d.ancestry) &&
      Object.hasOwn(backgrounds, d.background),
    "Choose a supported ancestry, background and class.",
  );
  if (d.dual) {
    const x = d.dual;
    requireThat(
      x.role !== d.role && classInfo(x.role),
      "Choose two different classes.",
    );
    requireThat(
      (classPaths[x.role]?.length
        ? classPaths[x.role].includes(x.path)
        : !x.path) && allowedKeys(x.role, x.path).includes(x.key),
      "Review the second class path and key attribute.",
    );
    const skills = skillChoices(x.role, x.path);
    requireThat(
      skills.length === x.skills.length &&
        skills.every(
          (k, i) =>
            validSkill(x.skills[i]) &&
            (k === "*" || k.split("/").includes(x.skills[i])),
        ),
      "Review your second class skills.",
    );
  }
  verifySelections(decisions(d, 1, undefined, d.features), d.features);
  const b = backgroundInfo(d);
  requireThat(
    d.alternate || !a.flaw || !d.flaws?.includes(a.flaw),
    "An ancestry flaw cannot be applied twice.",
  );
  const boosts = d.ancestryBoosts;
  requireThat(
    d.alternate
      ? boosts.length === 2
      : boosts.length === (a.flaw ? 3 : 2) &&
          a.boosts.every((k) => boosts.includes(k)),
    "Select the required ancestry boosts.",
  );
  requireThat(
    d.backgroundBoosts.length === b.boosts &&
      d.backgroundBoosts.some((k) => b.options.includes(k)),
    "Choose both background boosts, including a listed attribute.",
  );
  requireThat(
    allowedKeys(d.role, d.path).includes(d.key) && d.freeBoosts.length === 4,
    "Choose an eligible key attribute and four different free boosts.",
  );
  requireThat(!c.sub || d.path, c.sub + " is required.");
  requireThat(
    !Object.values(ancestries).some((x) => x.heritages.includes(d.heritage)) ||
      a.heritages.includes(d.heritage),
    "Heritage belongs to another ancestry.",
  );
  const attributes = startingMods(d);
  requireThat(
    Math.max(...Object.values(attributes)) <= 4,
    "No modifier above +4 at creation.",
  );
  const required = skillChoices(d.role, d.path);
  requireThat(
    required.length === d.classSkills.length &&
      required.every(
        (x, i) => x === "*" || x.split("/").includes(d.classSkills[i]),
      ),
    "Choose eligible class skills.",
  );
  requireThat(
    d.trained.length === trainingCount(d) &&
      d.trained.every(validSkill) &&
      [
        ...d.classSkills,
        ...(d.dual?.skills ?? []),
        ...b.trained,
        ...(d.heritage === "Ant Kholo" ? ["Deception"] : []),
      ].every((k) => d.trained.includes(k)),
    "Review the required skills and number of trained skills.",
  );
  const skills = Object.fromEntries(
    [...d.trained, ...(b.lore ? [b.lore + " Lore"] : [])].map((k) => [k, 1]),
  );
  requireThat(
    Object.keys(skills).length === d.trained.length + Number(!!b.lore),
    "Choose a different Lore skill from your background.",
  );
  if (d.heritage === "Skilled Human")
    requireThat(
      d.heritageSkill && d.trained.includes(d.heritageSkill),
      "Select your Skilled Human training.",
    );
  const p: Progress = {
    source: "guided",
    origin: d,
    allocation: {
      ancestryBoosts: d.ancestryBoosts,
      backgroundBoosts: d.backgroundBoosts,
      freeBoosts: d.freeBoosts,
      flaws: d.flaws,
      alternate: d.alternate,
    },
    heritageSkill: d.heritage === "Skilled Human" ? d.heritageSkill : undefined,
    attributes,
    partial: [],
    key: d.key,
    hpPerLevel: Math.max(...roles(d).map((x) => classInfo(x)!.hp)),
    skills,
    classSkill:
      (d.dual && ["Swashbuckler", "Investigator"].includes(d.dual.role)
        ? d.dual.skills
        : d.classSkills
      ).at(-1) ?? "",
    heritage: d.heritage,
    background: d.background,
    path: d.path,
    feats: [
      b.feat,
      ...(d.background === "Returned" ? ["Additional Lore (Boneyard)"] : []),
    ]
      .filter(Boolean)
      .map((label) => ({ kind: "Background", label, level: 1 })),
    journal: [],
    perfections: [],
  };
  if (
    ["Fighter", "Champion", "Druid"].includes(d.role) ||
    (d.role === "Cleric" && /warpriest/i.test(d.path))
  )
    p.feats.push({ label: "Shield Block", kind: "Class feature", level: 1 });
  const auto = classTraining(d.role, 1);
  if (auto) p.skills[auto.auto] = 1;
  const druidPath =
    d.role === "Druid" ? d.path : d.dual?.role === "Druid" ? d.dual.path : "";
  const order = Object.hasOwn(orders, druidPath) ? orders[druidPath] : null;
  if (d.dual) {
    const x = otherOrigin(d),
      entry = classTraining(x.role, 1);
    if (entry) p.skills[entry.auto] = 1;
    for (const feat of [
      ...pathFeats(x),
      ...(["Fighter", "Champion", "Druid"].includes(x.role) ||
      (x.role === "Cleric" && x.path === "Warpriest")
        ? ["Shield Block"]
        : []),
      ...(x.role === "Swashbuckler" && x.path === "Battledancer"
        ? ["Fascinating Performance"]
        : []),
    ])
      if (!has(p, feat))
        p.feats.push({ kind: x.role + " feature", label: feat, level: 1 });
  }
  if (order) p.feats.push({ label: order[1], kind: "Order", level: 1 });
  if (
    d.role === "Swashbuckler" &&
    d.path === "Battledancer" &&
    !has(p, "Fascinating Performance")
  )
    p.feats.push({ label: "Fascinating Performance", kind: "Style", level: 1 });
  const bonus = new Map([
    ["Poisonhide Tripkee", "Toxic Skin"],
    ["Shortshanks Hobgoblin", "Ride"],
    ["Runtboss Hobgoblin", "Group Coercion"],
    ["Woodstalker Lizardfolk", "Terrain Stalker"],
  ]).get(d.heritage);
  if (bonus && !has(p, bonus))
    p.feats.push({ label: bonus, kind: "Heritage", level: 1 });
  for (const label of pathFeats(d))
    if (!has(p, label))
      p.feats.push({ label, kind: "Class feature", level: 1 });
  chooseFeats(p, creationSlots(d), d.choices, d.role, d.ancestry, 1);
  const start: State = {
    build: {
      name: d.name,
      ancestry: d.ancestry,
      role: d.role,
      level: 1,
      edition: "Remaster",
      AC: null,
      Speed: null,
      Fortitude: null,
      Reflex: null,
      Will: null,
      Perception: null,
      maxHP: 1,
    },
    hp: 1,
    temp: 0,
    progress: p,
    xp: 0,
    mode: "Exploration",
    time: 28800,
    sample: false,
    lastPrep: null,
    lastRest: null,
    items: [],
    spells: [],
    effects: [],
    notes: "",
    familiar: null,
    copper: 1500,
    wallet: { pp: 0, gp: 15, sp: 0, cp: 0 },
    pools: [
      {
        label: d.mythic ? "Mythic Points" : "Hero Points",
        max: 3,
        current: d.mythic ? 3 : 1,
        recovery: "Manual",
      },
      ...roles(d).flatMap((role) =>
        slotsAt(role, 1).map((max, i) => ({
          label: role + " · Rank " + (i + 1),
          current: max,
          max,
          recovery: "Daily" as const,
        })),
      ),
    ],
  };
  if (order) {
    const spells = [
      order[2],
      ...(druidPath === "Untamed" ? ["Untamed Form"] : []),
    ];
    start.spells = spells.map((label) => ({
      label,
      source: "Druid · Focus",
      rank: 1,
      cost: "Focus Points",
    }));
    start.pools.push({
      label: "Focus Points",
      current: spells.length,
      max: spells.length,
      recovery: "Refocus",
    });
  }
  if (has(p, "Initiate Warden")) {
    start.spells.push({
      label: "Gravity Weapon",
      rank: 1,
      source: "Ranger · Warden",
      cost: "Focus Points",
    });
    start.pools.push({
      label: "Focus Points",
      current: 1,
      max: 1,
      recovery: "Refocus",
    });
  }
  grants(start);
  Object.assign(start.build, levelStats(start, p, 1));
  start.hp = start.build.maxHP;
  return frame.parse(start);
}
export function advance(
  s: State,
  o: Extract<Op, { kind: "levelUp" | "foundation" | "xp" }>,
  diff: Diff,
  warnings: string[],
) {
  if (o.kind === "xp") {
    const next = (s.xp ?? 0) + o.amount;
    requireThat(next >= 0 && next <= 99999, "XP must be between 0 and 99,999.");
    diff("XP", s.xp ?? 0, next);
    s.xp = next;
    return "Experience " + plus(o.amount);
  }
  const role = s.build.role,
    cls = classInfo(role);
  if (o.kind === "foundation") {
    requireThat(
      !s.progress,
      "This character already has an advancement profile.",
    );
    if (s.build.edition === "Remaster") {
      const boostRounds = Math.floor(s.build.level / 5);
      requireThat(
        !cls || allowedKeys(role, o.data.path).includes(o.data.key),
        "Choose a key attribute for this class and path.",
      );
      requireThat(
        Object.values(o.data.attributes).every(
          (v) =>
            v >= -1 &&
            v <=
              4 + Math.floor(boostRounds / 2) + (s.build.level >= 17 ? 1 : 0),
        ),
        "Check modifiers against this level. Use modifiers, not ability scores.",
      );
      requireThat(
        !o.data.partial.length || boostRounds > 0,
        "Partial boosts begin at level 5.",
      );
    }
    requireThat(!cls || cls.hp === o.data.hpPerLevel, "Check class HP.");
    requireThat(
      o.data.partial.every((k) => o.data.attributes[k] >= 4),
      "Partial boosts require +4 or higher.",
    );
    requireThat(
      Object.values(o.data.skills).every((r) => r <= maxRank(s.build.level)),
      "Skill proficiency is too high for this level.",
    );
    requireThat(
      o.data.feats.every((f) => f.level <= s.build.level),
      "A feat exceeds the current level.",
    );
    const paths = o.perfections ?? [];
    const pathCount =
      role === "Monk"
        ? [7, 11, 15].filter((n) => n <= s.build.level).length
        : 0;
    requireThat(
      paths.length === pathCount &&
        new Set(paths).size === Math.min(pathCount, 2) &&
        (!paths[1] || paths[0] !== paths[1]),
      "Choose distinct first and second paths and repeat one for the third.",
    );
    if (o.data.heritage === "Skilled Human" && s.build.level < 5)
      requireThat(
        o.data.heritageSkill && o.data.skills[o.data.heritageSkill] > 0,
        "Select a trained skill for Skilled Human.",
      );
    s.progress = {
      ...o.data,
      source: "confirmed",
      journal: [],
      perfections: paths,
    };
    delete s.candidate;
    delete s.missingAttributes;
    diff("Class HP per level", null, o.data.hpPerLevel);
    diff(
      "Attributes",
      null,
      Object.entries(o.data.attributes)
        .map(([k, v]) => k + " " + plus(v))
        .join(", "),
    );
    diff(
      "Trained skills and Lore",
      null,
      Object.keys(o.data.skills)
        .filter((k) => o.data.skills[k])
        .join(", ") || "None",
    );
    diff("Feats", null, o.data.feats.map((f) => f.label).join(", ") || "None");
    warnings.push(
      "Existing sheet totals stay unchanged. Future levels apply differences from these confirmed values.",
    );
    return "Confirmed advancement profile";
  }
  const p = s.progress,
    d = o.data,
    level = s.build.level + 1;
  requireThat(p, "Confirm baseline attributes and proficiencies first.");
  requireThat(
    !missingProfile(p.origin),
    "Enable this character’s original content pack before advancing.",
  );
  requireThat(level <= 20, "Level 20 is the standard maximum.");
  requireThat(
    s.build.edition === "Remaster",
    "Use the Remaster rules profile for standard advancement.",
  );
  const start = structuredClone(s);
  if (p.source === "guided") {
    verifySelections(
      decisions({ role, key: p.key, path: p.path }, level, p, d.features),
      d.features,
    );
    for (const [key, value] of Object.entries(d.features ?? {}))
      diff(key, null, value);
  }
  const needs = advanceNeeds(role, level, d.choices, p.origin);
  if (d.method === "xp") {
    requireThat(
      (s.xp ?? 0) >= 1000,
      "Earn 1,000 XP or confirm a GM milestone.",
    );
    diff("XP", s.xp!, s.xp! - 1000);
    s.xp = s.xp! - 1000;
  } else warnings.push("GM milestone · XP is unchanged.");
  requireThat(
    d.boosts.length === needs.boosts,
    "Check the number of attribute boosts.",
  );
  requireThat(
    !d.boosts.some((k) => boosted(p, level).includes(k)),
    "That attribute was already boosted in this set.",
  );
  const growth = levelAttributes(p, d.boosts);
  const learn = growth.attributes.Int > p.attributes.Int;
  for (const a of d.boosts)
    diff(
      a,
      plus(p.attributes[a]) + (p.partial.includes(a) ? " ½" : ""),
      plus(growth.attributes[a]) + (growth.partial.includes(a) ? " ½" : ""),
    );
  Object.assign(p, growth);
  applyPotency(p, level, d, diff);
  if (p.source === "guided") {
    for (const owner of p.origin ? roles(p.origin) : [role]) {
      const entry = classTraining(owner, level);
      if (entry && entry.rank > (p.skills[entry.auto] ?? 0)) {
        diff(
          entry.auto + " · class training",
          p.skills[entry.auto],
          entry.rank,
        );
        p.skills[entry.auto] = entry.rank;
      }
      const feat =
        owner === "Guardian" && level === 3
          ? "Diehard"
          : owner === "Runesmith" && level === 2
            ? "Magical Crafting"
            : undefined;
      if (feat && !has(p, feat)) {
        p.feats.push({ label: feat, level, kind: "Class feature" });
        diff("Class feature", null, feat);
      }
    }
  }
  applyArchetypeRanks(p, level, diff);
  const feature = classFeature(role, level);
  if (feature) diff("Class progression", null, feature);
  if (p.origin?.dual) {
    const more = classFeature(p.origin.dual.role, level);
    if (more) diff(p.origin.dual.role + " progression", null, more);
  }
  if (
    level === 5 &&
    p.heritage === "Skilled Human" &&
    p.heritageSkill &&
    p.skills[p.heritageSkill] === 1
  ) {
    p.skills[p.heritageSkill] = 2;
    diff(p.heritageSkill + " · Skilled Human", "Trained", "Expert");
  }
  const stylish = needs.slots.includes("Stylish tricks");
  requireThat(
    d.skills.length === needs.increases + Number(stylish) + Number(learn),
    "Choose the required skill increases.",
  );
  const changed = new Set<string>();
  for (const [i, skill] of d.skills.entries()) {
    requireThat(
      validSkill(skill),
      "Choose a skill or name a Lore specialization.",
    );
    const rank = p.skills[skill] ?? 0;
    if (learn && i === 0)
      requireThat(
        rank === 0 && d.language,
        "Choose an untrained skill and a language for Intelligence.",
      );
    if (stylish && i === d.skills.length - 1)
      requireThat(
        skill === "Acrobatics" || skill === p.classSkill,
        "Stylish tricks must use Acrobatics or your style skill.",
      );
    requireThat(
      !changed.has(skill) && rank < maxRank(level),
      "Invalid or repeated skill increase. Master requires level 7 and legendary requires level 15.",
    );
    changed.add(skill);
    p.skills[skill] = rank + 1;
    diff(
      skill,
      ["Untrained", "Trained", "Expert", "Master"][rank],
      ["Trained", "Expert", "Master", "Legendary"][rank],
    );
  }
  if (learn) diff("Language", null, d.language);
  if (needs.perfection) {
    requireThat(
      d.perfection && p.perfections.includes(d.perfection) === (level === 15),
      "Choose an eligible path to perfection save.",
    );
    p.perfections.push(d.perfection);
  }
  chooseFeats(p, needs.slots, d.choices, role, s.build.ancestry, level);
  let dedicationSkills: string[] | undefined;
  for (const feat of Object.values(d.choices))
    if (feat)
      dedicationSkills =
        grantDedication(p, feat, d.dedicationSkills, diff) ?? dedicationSkills;
  applyArchetypeRanks(p, level, diff);
  if (
    !has(start.progress!, "Initiate Warden") &&
    has(p, "Initiate Warden") &&
    p.source === "guided" &&
    !s.pools.some((x) => x.label === "Focus Points")
  ) {
    s.pools.push({
      label: "Focus Points",
      max: 1,
      current: 1,
      recovery: "Refocus",
    });
    s.spells.push({
      label: "Gravity Weapon",
      rank: Math.ceil(level / 2),
      source: "Ranger · Warden",
      cost: "Focus Points",
    });
    diff("Warden spell", null, "Gravity Weapon");
  }
  if (p.background === "Returned" && [3, 7, 15].includes(level)) {
    const before = p.skills["Boneyard Lore"] ?? 0;
    p.skills["Boneyard Lore"] = Math.max(
      before,
      level === 3 ? 2 : level === 7 ? 3 : 4,
    );
    diff("Boneyard Lore", before, p.skills["Boneyard Lore"]);
  }
  for (const sp of s.spells)
    if (sp.cost === "Focus Points" && !sp.grant && p.source === "guided")
      sp.rank = Math.ceil(level / 2);
  for (const [kind, name] of Object.entries(d.choices))
    diff(kind + " feat", null, name);
  diff("Level", s.build.level, level);
  s.build.level = level;
  adjustBuild(start, s, diff);
  if (d.heal && s.hp > 0) {
    const hp = Math.max(0, s.hp + currentMaxHP(s) - currentMaxHP(start));
    diff("Current HP", s.hp, hp);
    s.hp = hp;
  }
  if (p.source === "guided") {
    grants(s, start, diff, warnings);
    archetypeCasting(s, diff);
    for (const role of p.origin ? roles(p.origin) : [s.build.role])
      slotsAt(role, level).forEach((max, i) => {
        const label = role + " · Rank " + (i + 1),
          pool = s.pools.find((r) => r.label === label);
        const prev = slotsAt(role, level - 1)[i] ?? 0;
        if (prev === max) return;
        if (!pool && prev === 0) {
          s.pools.push({ label, current: max, max, recovery: "Daily" });
          diff(label, 0, max);
        } else if (pool && pool.max === prev && pool.recovery === "Daily") {
          diff(label + " capacity", prev, max);
          pool.max = max;
          pool.current += max - prev;
        } else warnings.push("Check the custom pool for " + label + ".");
      });
  } else
    warnings.push(
      "Confirmed totals use standard class deltas. Reconcile armor caps, subclass exceptions and spell pools manually.",
    );
  if (!cls)
    warnings.push(
      "Custom class · confirm all class-specific increases separately.",
    );
  if (d.weaponGroup) diff("Weapon group", null, d.weaponGroup);
  for (const g of d.magic ?? []) learnGroup(s, g, diff);
  if (d.notes) diff("Class choices", null, d.notes);
  const details = [
    ...Object.values(d.choices),
    ...Object.values(d.features ?? {}),
    ...d.skills,
    ...d.boosts,
    ...(d.potency ?? []).map((x) => x + " potency"),
    d.apex && d.apex + " apex",
    learn ? d.language : null,
    d.perfection,
    d.notes,
  ]
    .filter(Boolean)
    .join(" · ");
  p.journal.push({
    level,
    details,
    selection: dedicationSkills ? { ...d, dedicationSkills } : d,
  });
  warnings.push(
    "Review unmodeled feat prerequisites, spell selections and class features against your class entry.",
  );
  return "Advanced to level " + level;
}
