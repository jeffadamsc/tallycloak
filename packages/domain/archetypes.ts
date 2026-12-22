import { prerequisiteSkills } from "./skill-options.ts";
import {
  coreFeats,
  additions,
  coreFeat,
  unmetCoreRequirement,
} from "../content/core-feats.ts";
import {
  morePaths,
  requirements,
  prerequisiteText,
} from "../content/dedications.ts";
import {
  classes,
  skillKey,
  extraFeats,
  type Attribute,
} from "../content/creation.ts";
import type { Progress } from "./progression.ts";
import { missingRequirement } from "./decisions.ts";
import { canRepeatQi, qiSpells } from "./qi.ts";
import type { State } from "./model.ts";
import type { Diff } from "./market.ts";

type Path = {
  id: number;
  role: string;
  keys: Attribute[];
  skills: string[];
  basic: string;
  extra: Record<string, number>;
  breadth?: string;
};
export const archetypes: Path[] = [];
function path(
  id: number,
  role: string,
  keys: Attribute[],
  skills: string[],
  basic: string,
  extra: Record<string, number>,
  breadth?: string,
) {
  archetypes.push({ id, role, keys, skills, basic, extra, breadth });
}
path(
  211,
  "Bard",
  ["Cha"],
  ["Occultism", "Performance"],
  "Muse’s Whispers",
  { "Counter Perform": 6, "Anthemic Performance": 8 },
  "Occult",
);
path(212, "Cleric", ["Wis"], ["Religion", "*"], "Dogma", {}, "Divine");
path(
  213,
  "Druid",
  ["Wis"],
  ["Nature", "*"],
  "Wilding",
  { "Order Spell": 4 },
  "Primal",
);
path(214, "Fighter", ["Str", "Dex"], ["Athletics/Acrobatics"], "Maneuver", {
  "Fighter Resiliency": 4,
  "Reactive Striker": 4,
  "Diverse Weapon Expert": 12,
});
path(215, "Ranger", ["Dex"], ["Survival"], "Hunter’s Trick", {
  "Ranger Resiliency": 4,
  "Master Spotter (Ranger)": 12,
});
path(216, "Rogue", ["Dex"], ["Stealth/Thievery", "*"], "Trickery", {
  "Sneak Attacker": 4,
  "Skill Mastery (Rogue)": 8,
  "Uncanny Dodge": 10,
  "Evasiveness (Rogue)": 12,
});
path(
  217,
  "Witch",
  ["Int"],
  ["Arcana/Religion/Occultism/Nature"],
  "Witchcraft",
  {},
  "Patron’s",
);
path(
  218,
  "Wizard",
  ["Int"],
  ["Arcana"],
  "Arcana",
  { "Arcane School Spell": 4 },
  "Arcane",
);
path(228, "Alchemist", ["Int"], ["Crafting"], "Concoction", {
  "Advanced Alchemy": 4,
  "Voluminous Vials": 6,
  "Alchemical Power": 12,
});
path(229, "Barbarian", ["Str", "Con"], ["Athletics"], "Fury", {
  "Barbarian Resiliency": 4,
  "Instinct Ability": 6,
  "Juggernaut’s Fortitude": 12,
});
path(230, "Champion", ["Str", "Cha"], ["Religion", "*"], "Devotion", {
  "Champion Resiliency": 4,
  "Devout Magic": 4,
  "Champion’s Reaction": 6,
  "Devout Blessing": 6,
});
path(231, "Investigator", ["Int"], ["Society", "*"], "Deduction", {
  "Investigator’s Stratagem": 4,
  "Keen Recollection": 6,
  "Skill Mastery": 8,
  "Master Spotter": 12,
});
path(232, "Monk", ["Str", "Dex"], ["Athletics/Acrobatics"], "Kata", {
  "Monk Resiliency": 4,
  "Monk Moves": 8,
  "Monk’s Flurry": 10,
  "Perfection’s Path": 12,
});
path(
  233,
  "Oracle",
  ["Cha"],
  ["Religion", "*"],
  "Mysteries",
  { "First Revelation": 4 },
  "Mysterious",
);
path(
  234,
  "Sorcerer",
  ["Cha"],
  ["Arcana/Religion/Occultism/Nature", "*"],
  "Blood Potency",
  { "Basic Bloodline Spell": 4 },
  "Bloodline",
);
path(
  235,
  "Swashbuckler",
  ["Dex", "Cha"],
  [
    "Acrobatics/Diplomacy/Deception/Intimidation/Performance/Athletics/Thievery",
  ],
  "Flair",
  {
    "Finishing Precision": 4,
    "Swashbuckler’s Riposte": 6,
    "Swashbuckler’s Speed": 8,
    Evasiveness: 12,
  },
);
for (const args of morePaths) path(...args);
export const eitherKey = (a: Path) => ["Exemplar", "Psychic"].includes(a.role);
export function dedicationPrereqs(a: Path) {
  return (
    prerequisiteText[a.role] ??
    coreFeat(a.role + " Dedication")?.requires ??
    (a.keys.map((k) => k + " +2").join(eitherKey(a) ? " or " : " and ") ||
      "No skill prerequisite")
  );
}
const norm = (s: string) => s.replaceAll("'", "’").trim().toLowerCase();
type Entry = {
  path: Path;
  label: string;
  level: number;
  requires?: string;
  feat?: string;
};
export const entries: Entry[] = [];
for (const a of archetypes) {
  const role = a.role,
    first = role + " Dedication";
  entries.push({ path: a, label: first, level: coreFeat(first)?.level ?? 2 });
  const add = (label: string, level: number, requires = first, feat?: string) =>
    entries.push({ path: a, label, level, requires, feat });
  if (a.breadth) {
    const basic = "Basic " + role + " Spellcasting",
      expert = "Expert " + role + " Spellcasting";
    add(basic, 4);
    if (a.breadth !== "none")
      add(
        role === "Animist" ? "Apparition Magic" : a.breadth + " Breadth",
        8,
        basic,
      );
    add(expert, 12, basic);
    add("Master " + role + " Spellcasting", 18, expert);
  }
  for (const [label, value] of Object.entries(a.extra))
    add(
      label,
      value,
      first,
      !a.basic && label.endsWith("(" + role + ")")
        ? label.split(" (")[0]
        : undefined,
    );
  if (!a.basic) continue;
  const base =
    role === "Animist"
      ? "Spiritual Awakening"
      : role === "Kineticist"
        ? "Through the Gate"
        : "Basic " + a.basic;
  const advanced =
    role === "Animist" ? "Animist’s Power" : "Advanced " + a.basic;

  const choices = new Map([
    ...classes[role].starter.map((x) => [x, 1] as [string, number]),
    ...(extraFeats[role] ?? []),
    ...additions("Class", role, 10).map(
      (name) => [name, coreFeat(name)!.level] as [string, number],
    ),
  ]);
  for (const [feat, min] of choices) {
    if (min <= 2) add(base + " · " + feat, 4, first, feat);
    if (min <= 10)
      add(advanced + " · " + feat, Math.max(6, min * 2), base, feat);
  }
}
for (const f of coreFeats) {
  if (
    f.kind !== "Archetype" ||
    f.traits.includes("Dedication") ||
    entries.some((e) => norm(e.label) === norm(f.name))
  )
    continue;
  const path = archetypes.find((a) => f.family.includes(a.role));
  if (path)
    entries.push({
      path,
      label: f.name,
      level: f.level,
      requires: path.role + " Dedication",
    });
}
const lookup = new Map(entries.map((e) => [norm(e.label), e]));
export const archetypeEntry = (label: string) => lookup.get(norm(label));
function benefitSkill(a: Path, p: Progress) {
  if (a.role === "Animist") return "Religion";
  const first = a.skills[0];
  if (!first.includes("/")) return first;
  const step = p.journal.find((j) =>
    Object.values(j.selection?.choices ?? {}).includes(a.role + " Dedication"),
  );
  return step?.selection?.dedicationSkills?.[0] ?? first.split("/")[0];
}
function reason(
  e: Entry,
  role: string,
  p: Progress,
  level: number,
  taken: string[],
) {
  const a = e.path,
    label = e.label;
  if (a.role === role || a.role === p.origin?.dual?.role)
    return "You cannot take a multiclass dedication for your own class.";
  if (level < e.level) return "Requires level " + e.level + ".";
  const requiredRanks = prerequisiteSkills(
    p.skills,
    taken,
    p.origin ?? { role, path: p.path },
    false,
  );
  const missing = unmetCoreRequirement(
    label,
    requiredRanks,
    taken,
    p.attributes,
  );
  if (missing) return "Requires " + missing + ".";
  if (!e.requires) {
    if (
      eitherKey(a)
        ? a.keys.every((k) => p.attributes[k] < 2)
        : a.keys.some((k) => p.attributes[k] < 2)
    )
      return "Requires " + dedicationPrereqs(a) + ".";
    const r = a.role;
    const martial =
      [
        "Fighter",
        "Ranger",
        "Rogue",
        "Barbarian",
        "Champion",
        "Commander",
        "Guardian",
        "Thaumaturge",
        "Magus",
        "Exemplar",
        "Gunslinger",
        "Inventor",
        "Swashbuckler",
        "Investigator",
      ].includes(role) ||
      taken.includes("Fighter Dedication") ||
      taken.includes("Exemplar Dedication");
    if (
      (r === "Weapon Improviser" && !martial) ||
      (r === "Gladiator" && !taken.includes("Impressive Performance")) ||
      (r === "Herbalist" && !taken.includes("Natural Medicine")) ||
      (r === "Duelist" &&
        !classes[role]?.armor &&
        !taken.includes("Armor Proficiency")) ||
      (r === "Eldritch Archer" &&
        role !== "Fighter" &&
        !(martial && level >= 5)) ||
      (r === "Acrobat" && !p.skills.Acrobatics) ||
      (r === "Bastion" && !taken.includes("Shield Block")) ||
      (r === "Medic" &&
        (!taken.includes("Battle Medicine") || !requiredRanks.Medicine)) ||
      (r === "Beastmaster" && !p.skills.Nature) ||
      (r === "Cavalier" && !p.skills.Nature && !p.skills.Society) ||
      (r === "Marshal" &&
        (!martial || (!p.skills.Intimidation && !p.skills.Diplomacy)))
    )
      return "Requires " + dedicationPrereqs(a) + ".";

    const last = taken.findLast((x) => {
      const entry = archetypeEntry(x);
      return entry && !entry.requires;
    });
    if (last) {
      const previous = archetypeEntry(last)!.path;
      if (taken.filter((x) => archetypeEntry(x)?.path === previous).length < 3)
        return (
          "Take two more feats from " +
          previous.role +
          " before another dedication."
        );
    }
  } else if (
    !taken.some((x) => x === e.requires || x.startsWith(e.requires + " · "))
  )
    return "Requires " + e.requires + ".";
  const prior = requirements[label];
  if (prior && !taken.some((t) => t === prior || t.startsWith(prior + " · ")))
    return "Requires " + prior;
  const skill = (
    {
      "Disarming Block": "Athletics",
      "Dread Marshal Stance": "Intimidation",
      "Inspiring Marshal Stance": "Diplomacy",
      "Born in the Saddle": "Nature",
      "Slam Down (Mauler)": "Athletics",
      "Holistic Care": "Diplomacy",
    } as Record<string, string>
  )[label];
  if (skill && !p.skills[skill]) return "Requires training in " + skill;
  if (label === "Shoving Sweep" && (p.skills.Athletics ?? 0) < 2)
    return "Requires expert Athletics.";
  if (label === "Resuscitate" && (requiredRanks.Medicine ?? 0) < 4)
    return "Requires legendary Medicine.";
  if (
    label === "Blessed Spell" &&
    !classes[role]?.slots &&
    !taken.some((k) => k.endsWith(" Spellcasting"))
  )
    return "Requires spell slots.";
  if (e.feat) {
    if (
      !canRepeatQi(e.feat, taken) &&
      taken.some((x) => x === e.feat || x.endsWith(" · " + e.feat))
    )
      return "Already trained in " + e.feat + ".";
    const required = missingRequirement(
      e.feat,
      a.role,
      "",
      [...taken, ...qiSpells(p).labels],
      p.attributes,
      {
        skills: p.skills,
        level,
        origin: p.origin,
        archetype: true,
      },
    );
    if (required) return "Requires " + required + ".";
  }
  if (
    e.label.startsWith("Basic ") &&
    e.feat &&
    taken.some((x) => x.startsWith("Basic " + a.basic + " · "))
  )
    return "Already took the basic feat.";
  if (
    label.endsWith(" Resiliency") &&
    p.hpPerLevel > (a.role === "Barbarian" ? 10 : 8)
  )
    return "Class HP exceeds the limit for " + label + ".";
  if (label.endsWith("Spellcasting") && !label.startsWith("Basic")) {
    const skill = benefitSkill(a, p),
      rank = label.startsWith("Expert") ? 3 : 4;
    if ((p.skills[skill] ?? 0) < rank)
      return (
        "Requires " +
        (rank === 3 ? "master" : "legendary") +
        " in " +
        skill +
        "."
      );
  }
  if (
    (label === "Alchemical Power" && p.skills.Crafting < 3) ||
    (label === "Voluminous Vials" && p.skills.Crafting < 2)
  )
    return "Increase Crafting proficiency first.";
  if (label.startsWith("Skill Mastery") && !Object.values(p.skills).includes(2))
    return "Requires an expert skill.";
  const idx = label.startsWith("Master Spotter")
    ? 0
    : label.startsWith("Evasiveness")
      ? 2
      : label === "Juggernaut’s Fortitude"
        ? 1
        : -1;
  if (idx >= 0 && !classes[role]?.training[idx].some((n) => n <= level))
    return "Requires expert proficiency first.";
  return "";
}
export function dedicationOptions(
  role: string,
  p: Progress,
  level: number,
  other: string[] = [],
) {
  const taken = [...p.feats.map((f) => f.label), ...other].filter(Boolean);
  return entries
    .filter(
      (e) =>
        (!taken.includes(e.label) || canRepeatQi(e.label, taken)) &&
        !reason(e, role, p, level, taken),
    )
    .map((e) => e.label);
}
// Use the same eligibility check as the picker. Feats suggested in another
// slot at this level are not part of the character's earlier training.
const dedications = entries.filter((e) => !e.requires);
export function unavailableDedications(
  role: string,
  p: Progress,
  level: number,
) {
  const taken = p.feats.map((f) => f.label);
  return dedications.flatMap((entry) => {
    if (taken.includes(entry.label)) return [];
    const message = reason(entry, role, p, level, taken);
    if (!message) return [];
    let detail = message;
    if (entry.path.role === "Medic") {
      const skills = prerequisiteSkills(
        p.skills,
        taken,
        p.origin ?? { role, path: p.path },
        false,
      );
      const medicine = skills.Medicine
        ? "Trained in Medicine"
        : "Need training in Medicine";
      const battle = taken.includes("Battle Medicine")
        ? "Battle Medicine learned"
        : "Need Battle Medicine before level " + level;
      detail = medicine + " · " + battle + ".";
      if (skills.Medicine && taken.includes("Battle Medicine"))
        detail += " " + message;
    }
    return [
      {
        name: entry.label,
        reason: detail,
        revisit: entry.level <= level && entry.path.role !== role,
      },
    ];
  });
}
export function validateArchetype(
  label: string,
  role: string,
  p: Progress,
  level: number,
) {
  const entry = archetypeEntry(label);
  if (!entry) return;
  const message = reason(
    entry,
    role,
    p,
    level,
    p.feats.map((f) => f.label),
  );
  if (message) throw new Error(message);
  return entry;
}
export function grantOptions(
  path: Path,
  skills: Record<string, number>,
  values: string[],
) {
  const ranks = { ...skills };
  return path.skills.map((part, i) => {
    const fixed = part
      .split("/")
      .filter((x) => x !== "*" && (path.role === "Marshal" || !ranks[x]));
    const choices = fixed.length
      ? fixed
      : [
          ...Object.keys(skillKey),
          "Local Lore",
          "Warfare Lore",
          "Sailing Lore",
          "Academia Lore",
          "Art Lore",
          "Cooking Lore",
          "Engineering Lore",
          "Farming Lore",
          "Fishing Lore",
          "Genealogy Lore",
          "Guild Lore",
          "Heraldry Lore",
          "Hunting Lore",
          "Legal Lore",
          "Mercantile Lore",
          "Mining Lore",
          "Pilot Lore",
          "Regional Lore",
          "Scribing Lore",
          "Scouting Lore",
          "Underworld Lore",
        ].filter(
          (x) =>
            !ranks[x] && (path.role !== "Commander" || x.endsWith(" Lore")),
        );
    const value = values[i] ?? choices[0];
    if (value) ranks[value] = 1;
    return { choices, value };
  });
}
export function grantDedication(
  p: Progress,
  label: string,
  requested: string[] | undefined,
  diff: Diff,
) {
  const entry = archetypeEntry(label);
  if (!entry || entry.requires) return;
  const upgrades: Record<string, string[]> = {
    Dandy: ["Deception", "Society"],
    Linguist: ["Society"],
  };
  for (const skill of upgrades[entry.path.role] ?? []) {
    const prior = p.skills[skill] ?? 0;
    const next = Math.max(prior, prior ? 2 : 1);
    diff("Dedication training · " + skill, prior, next);
    p.skills[skill] = next;
  }
  const options = grantOptions(entry.path, p.skills, requested ?? []);
  if (requested && requested.length !== options.length)
    throw new Error("Complete your dedication skills.");
  for (const { choices, value } of options) {
    if (!value || !choices.includes(value))
      throw new Error("Select an eligible untrained dedication skill.");
    const prior = p.skills[value] ?? 0;
    p.skills[value] =
      entry.path.role === "Marshal" && prior ? Math.max(prior, 2) : 1;
    diff("Dedication training · " + value, prior, p.skills[value]);
  }
  return options.map((x) => x.value);
}
export function applyArchetypeRanks(
  p: Progress,
  level: number,
  diff: Diff = () => {},
) {
  const has = (name: string) => p.feats.some((f) => f.label === name);
  function improve(k: string, rank: number) {
    const old = p.skills[k] ?? 0;
    if (old < rank) {
      p.skills[k] = rank;
      diff("Archetype training · " + k, old, rank);
    }
  }
  if (has("Acrobat Dedication"))
    improve("Acrobatics", level >= 15 ? 4 : level >= 7 ? 3 : 2);
  if (has("Archaeologist Dedication")) {
    improve("Society", 2);
    improve("Thievery", 2);
  }
  if (has("Wrestler Dedication")) improve("Athletics", 2);
  if (has("Herbalist Dedication")) improve("Nature", 2);
  if (has("Gladiator Dedication"))
    improve(
      "Gladiatorial Lore",
      level >= 15 ? 4 : level >= 7 ? 3 : level >= 3 ? 2 : 1,
    );
  if (has("Viking Dedication"))
    for (const k of ["Sailing Lore", "Warfare Lore"])
      improve(k, level >= 15 ? 4 : level >= 7 ? 3 : level >= 3 ? 2 : 1);
  if (has("Medic Dedication")) improve("Medicine", 2);
  if (has("Brilliant Crafter"))
    improve("Crafting", level >= 15 ? 4 : level >= 7 ? 3 : 2);
}
export function resilience(p: Progress, level: number) {
  let hp = 0;
  for (const f of p.feats) {
    const path = archetypeEntry(f.label)?.path;
    if (!path || !f.label.endsWith(" Resiliency")) continue;
    const count = p.feats.filter(
      (x) => archetypeEntry(x.label)?.path === path,
    ).length;
    hp +=
      3 *
      Math.min(
        count,
        p.origin?.freeArchetype ? Math.floor(level / 2) : Infinity,
      );
  }
  return hp;
}
export function archetypeCasting(s: State, diff: Diff) {
  const p = s.progress!,
    level = s.build.level;
  for (const a of archetypes) {
    const has = (x: string) => p.feats.some((f) => f.label === x);
    if (!a.breadth || !has("Basic " + a.role + " Spellcasting")) continue;
    const expert = has("Expert " + a.role + " Spellcasting"),
      master = has("Master " + a.role + " Spellcasting");
    const cap = [4, 6, 8, 12, 14, 16, 18, 20].filter(
      (n) =>
        n <= level && (n < 12 || (n < 18 && expert) || (n >= 18 && master)),
    ).length;
    for (let i = 1; i <= cap; i++) {
      const max =
        has(
          a.role === "Animist" ? "Apparition Magic" : a.breadth + " Breadth",
        ) && i <= cap - 2
          ? 2
          : 1;
      const label = a.role + " · Rank " + i;
      const pool = s.pools.find((x) => x.label === label);
      if (!pool) {
        s.pools.push({ label, max, current: max, recovery: "Daily" });
        diff(label, null, max);
      } else if (max === 2 && pool.max === 1 && pool.recovery === "Daily") {
        pool.max++;
        pool.current++;
        diff(label, 1, 2);
      }
    }
  }
}
