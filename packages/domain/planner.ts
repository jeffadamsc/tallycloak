import { unmetCoreRequirement } from "../content/core-feats.ts";
import { currentMaxHP } from "./health.ts";
import { otherOrigin, roles, hasClass } from "./dual.ts";
import { boosted, recommendPotency, variantKeys } from "./variants.ts";
import { nextLanguage } from "./profile.ts";
import { decisions, selectionOf, missingRequirement } from "./decisions.ts";
import {
  applyArchetypeRanks,
  dedicationOptions,
  archetypeEntry,
} from "./archetypes.ts";
import { pathFeats, grants } from "./grants.ts";
import {
  attributes,
  ancestries,
  backgroundInfo,
  paths,
  skillFeats,
  skillKey,
  type Attribute,
} from "../content/creation.ts";
import {
  createHero,
  classTraining,
  advance,
  advanceNeeds,
  allowedKeys,
  creationSlots,
  skillChoices,
  trainingCount,
  startingMods,
  levelAttributes,
  maxRank,
  suggestedFeats,
  adjustBuild,
  orders,
} from "./builder.ts";
import type { Creation, Advancement, Slot } from "./progression.ts";
import type { State } from "./model.ts";
import type { Diff } from "./market.ts";

export function unique<T>(values: T[]) {
  return [...new Set(values)];
}
const basics = Object.keys(skillKey);
const priority = (key: Attribute) =>
  unique([key, "Con", "Dex", "Wis", "Str", "Int", "Cha"] as Attribute[]);
export function skillPool(d: Creation) {
  return unique([
    ...backgroundInfo(d).trained,
    ...(d.heritage === "Ant Kholo" ? ["Deception"] : []),
    ...d.classSkills,
    ...(d.dual?.skills ?? []),
  ]);
}
export function fillSkills(d: Creation) {
  const fixed = skillPool(d);
  const trained = unique([
    ...fixed,
    ...d.trained,
    "Medicine",
    "Stealth",
    "Athletics",
    "Acrobatics",
    "Society",
    "Survival",
    ...basics,
    ...[
      "Warfare",
      "Underworld",
      "Sailing",
      "Engineering",
      "Mercantile",
      "Academia",
      "Art",
      "Farming",
    ]
      .map((k) => k + " Lore")
      .filter(
        (k) =>
          k !== backgroundInfo(d).lore + " Lore" &&
          !roles(d).some((role) => classTraining(role, 1)?.auto === k),
      ),
  ]).slice(0, trainingCount(d));
  const heritageSkill =
    d.heritage === "Skilled Human"
      ? d.heritageSkill && trained.includes(d.heritageSkill)
        ? d.heritageSkill
        : trained.find((k) => !fixed.includes(k))
      : undefined;
  return { ...d, trained, heritageSkill };
}
export function eligible(
  slot: Slot,
  role: string,
  ancestry: string,
  level: number,
  skills: Record<string, number>,
  taken: string[],
  classSkill = "",
  path = "",
  attrs?: Record<Attribute, number>,
  heritage = "",
) {
  return unique(suggestedFeats(slot, role, ancestry, level, heritage)).filter(
    (name) => {
      if (
        taken.some(
          (x) =>
            x.toLowerCase() === name.toLowerCase() ||
            archetypeEntry(x)?.feat === name,
        )
      )
        return false;
      if (
        missingRequirement(name, role, path, taken, attrs) ||
        unmetCoreRequirement(name, skills, taken, attrs, slot, classSkill)
      )
        return false;
      if (
        name === "Natural Ambition" &&
        !eligible(
          "Bonus class",
          role,
          ancestry,
          1,
          skills,
          taken,
          classSkill,
          path,
          attrs,
        ).length
      )
        return false;
      if (name === "Snare Setter" && !skills.Crafting) return false;
      if (["Nocturnal Tripkee", "Natural Skill"].includes(name) && level > 1)
        return false;
      const required = skillFeats[name];
      if (!required) return true;
      const [skill, rank] = required;
      if (
        slot === "Stylish tricks" &&
        skill !== "Acrobatics" &&
        skill !== classSkill
      )
        return false;
      if (
        slot === "Skillful lesson" &&
        skill !== classSkill &&
        !["Int", "Wis", "Cha"].includes(skillKey[skill])
      )
        return false;
      return (skills[skill] ?? 0) >= rank;
    },
  );
}
export function granted(d: Creation) {
  const taken = [backgroundInfo(d).feat, ...pathFeats(d)];
  if (
    ["Fighter", "Champion", "Druid"].includes(d.role) ||
    (d.role === "Cleric" && d.path === "Warpriest")
  )
    taken.push("Shield Block");
  if (d.role === "Druid" && Object.hasOwn(orders, d.path))
    taken.push(orders[d.path][1]);
  if (d.role === "Swashbuckler" && d.path === "Battledancer")
    taken.push("Fascinating Performance");
  if (d.dual) taken.push(...granted(otherOrigin(d)));
  return unique(taken);
}
export function firstChoices(input: Creation) {
  const d = fillSkills(input),
    taken = granted(d);
  const choices: Creation["choices"] = {};
  const slots = creationSlots(d);
  for (const k of slots) {
    const source = k === "Second class" && d.dual ? d.dual : d;
    const available = eligible(
      k,
      source.role,
      d.ancestry,
      1,
      Object.fromEntries(d.trained.map((x) => [x, 1])),
      taken,
      "",
      source.path,
      startingMods(d),
      d.heritage,
    );
    const choice =
      d.choices[k] ??
      (k === "Bonus ancestry"
        ? available.find(
            (x) =>
              ![
                "Natural Ambition",
                "Natural Skill",
                "General Training",
              ].includes(x),
          )
        : undefined) ??
      available[0];
    if (choice) {
      choices[k] = choice;
      taken.push(choice);
      for (const slot of creationSlots({ ...d, choices }))
        if (!slots.includes(slot)) slots.push(slot);
    }
  }
  return { ...d, choices };
}
export function secondClass(
  role: string,
  path = paths[role]?.[0] ?? "",
): NonNullable<Creation["dual"]> {
  const key = allowedKeys(role, path)[0];
  return {
    role,
    key,
    path,
    boost: true,
    skills: skillChoices(role, path).map((x, i) =>
      x === "*"
        ? ["Arcana", "Diplomacy", "Society", "Medicine"][i]
        : x.split("/")[0],
    ),
  };
}
export function recommend(input: Partial<Creation> = {}): Creation {
  const role = input.role ?? "Fighter",
    ancestry = input.ancestry ?? "Human",
    a = ancestries[ancestry];
  const path = input.path ?? paths[role]?.[0] ?? "";
  const keys = allowedKeys(role, path),
    key = input.key && keys.includes(input.key) ? input.key : keys[0];
  const pref =
    role === "Magus"
      ? unique([key, "Int" as const, ...priority(key)])
      : priority(key);
  const background =
    input.background ??
    (
      {
        Str: "Warrior",
        Con: "Farmhand",
        Dex: "Acrobat",
        Int: "Scholar",
        Wis: "Field Medic",
        Cha: "Entertainer",
      } as const
    )[key];
  const b = backgroundInfo({ ...input, background });
  const alt = input.alternate ?? a.flaw === key;
  const fixed = alt ? [] : a.boosts;
  const first = pref.find((k) => b.options.includes(k))!;
  const classSkills = skillChoices(role, path).map((x, i) =>
    x === "*"
      ? ["Arcana", "Diplomacy"][i]
      : x.split("/").includes("Athletics") && key === "Str"
        ? "Athletics"
        : x.split("/")[0],
  );
  const d: Creation = {
    name: input.name ?? "",
    freeArchetype: input.freeArchetype,
    gradual: input.gradual,
    paragon: input.paragon,
    mythic: input.mythic,
    dual: input.dual,
    automaticBonus: input.automaticBonus,
    withoutLevel: input.withoutLevel,
    ancestry,
    heritage: input.heritage ?? a.heritages[0],
    ...(role === "Cleric" || input.dual?.role === "Cleric"
      ? { font: input.font ?? ("Heal" as const) }
      : {}),
    ...(role === "Champion" || input.dual?.role === "Champion"
      ? { devotion: input.devotion ?? ("Shields of the Spirit" as const) }
      : {}),
    ...(role === "Witch" || input.dual?.role === "Witch"
      ? { hex: input.hex ?? ("Phase Familiar" as const) }
      : {}),
    ...(role === "Wizard" || input.dual?.role === "Wizard"
      ? { thesis: input.thesis ?? "Spell Substitution" }
      : {}),
    role,
    path,
    features: selectionOf(
      decisions(
        { role, path, key, mythic: input.mythic, dual: input.dual },
        1,
        undefined,
        input.features,
      ),
    ),
    background,
    backgroundSkill: input.backgroundSkill,
    lore: input.lore,
    key,
    alternate: alt,
    ancestryBoosts: unique([...fixed, ...pref]).slice(
      0,
      !alt && a.flaw ? 3 : 2,
    ),
    backgroundBoosts: unique([first, key, "Dex" as Attribute, ...pref]).slice(
      0,
      b.boosts,
    ),
    freeBoosts: pref.slice(0, 4),
    classSkills,
    trained: [],
    choices: {
      Ancestry:
        ancestry === "Human"
          ? "Cooperative Nature"
          : (a.feats.find((x) => !x.endsWith(" Lore")) ?? a.feats[0]),
    },
    reviewed: true,
  };
  return firstChoices(d);
}
export function propose(s: State, boosts?: Attribute[]): Advancement {
  const p = s.progress!,
    role = s.build.role,
    level = s.build.level + 1,
    n = advanceNeeds(role, level, {}, p.origin);
  const boost =
    boosts ??
    priority(p.key)
      .filter((k) => !boosted(p, level).includes(k))
      .slice(0, n.boosts);
  const learn = levelAttributes(p, boost).attributes.Int > p.attributes.Int;
  const ranks = { ...p.skills },
    skills: string[] = [];
  if (level === 5 && p.heritageSkill)
    ranks[p.heritageSkill] = Math.max(2, ranks[p.heritageSkill] ?? 0);
  for (const source of p.origin ? roles(p.origin) : [role]) {
    const entry = classTraining(source, level);
    if (p.source === "guided" && entry)
      ranks[entry.auto] = Math.max(entry.rank, ranks[entry.auto] ?? 0);
  }
  applyArchetypeRanks({ ...p, skills: ranks }, level);
  const style = n.slots.includes("Stylish tricks");
  const ordered = unique([
    "Medicine",
    "Athletics",
    "Stealth",
    "Acrobatics",
    ...basics,
    ...Object.keys(ranks),
  ]);
  function add(k: string) {
    skills.push(k);
    ranks[k] = (ranks[k] ?? 0) + 1;
  }
  if (learn) {
    const lore = [
      "Local Lore",
      "Regional Lore",
      "Underworld Lore",
      "Warfare Lore",
      "Sailing Lore",
      ...Array.from({ length: 27 }, (_, i) => "Trade " + (i + 1) + " Lore"),
    ];
    add([...ordered, ...lore].find((k) => !ranks[k])!);
  }
  for (let i = 0; i < n.increases; i++) {
    const ok = ordered.filter(
      (k) =>
        !skills.includes(k) &&
        (ranks[k] ?? 0) < maxRank(level) &&
        (!style || (k !== "Acrobatics" && k !== p.classSkill)),
    );
    add(ok.find((k) => ranks[k]) ?? ok[0] ?? "Regional Lore");
  }
  if (style)
    add(
      ["Acrobatics", p.classSkill].find(
        (k) => k && !skills.includes(k) && (ranks[k] ?? 0) < maxRank(level),
      ) ?? "",
    );
  const choices: Advancement["choices"] = {},
    taken = p.feats.map((f) => f.label);
  for (const k of n.slots) {
    const second = k === "Second class" ? p.origin?.dual : undefined;
    const source = second?.role ?? role;
    const options =
      k === "Archetype"
        ? dedicationOptions(
            role,
            {
              ...p,
              attributes: levelAttributes(p, boost).attributes,
              skills: ranks,
            },
            level,
            Object.values(choices),
          )
        : eligible(
            k,
            source,
            s.build.ancestry,
            level,
            ranks,
            taken,
            p.classSkill,
            second?.path ?? p.path,
            levelAttributes(p, boost).attributes,
            p.heritage,
          );
    const choice =
      k === "Class" || k === "Ancestry" || k === "Second class"
        ? (options.find(
            (x) =>
              !suggestedFeats(
                k,
                source,
                s.build.ancestry,
                level - 1,
                p.heritage,
              ).includes(x),
          ) ?? options[0])
        : options[0];
    if (choice) {
      choices[k] = choice;
      taken.push(choice);
      if (k === "Ancestry" && choice === "Natural Ambition")
        n.slots.push("Bonus class");
      if (k === "Ancestry" && choice === "General Training")
        n.slots.push("Bonus general");
    }
  }
  const perfection = n.perfection
    ? (["Fortitude", "Reflex", "Will"] as const).find(
        (k) => p.perfections.includes(k) === (level === 15),
      )
    : undefined;
  return {
    features:
      p.source === "guided"
        ? selectionOf(decisions({ role, key: p.key, path: p.path }, level, p))
        : undefined,
    weaponGroup:
      hasClass(s, "Fighter") && [5, 13].includes(level) ? "Sword" : undefined,
    method: (s.xp ?? 0) >= 1000 ? "xp" : "milestone",
    boosts: boost,
    potency: recommendPotency(p, level),
    apex: p.origin?.automaticBonus && level === 17 ? p.key : undefined,
    skills,
    choices,
    language: learn ? nextLanguage(s) : undefined,
    notes: "",
    heal: s.hp === currentMaxHP(s),
    perfection,
    reviewed: true,
  };
}
export function nextLevel(s: State, selection: Advancement) {
  const next = structuredClone(s);
  advance(
    next,
    {
      kind: "levelUp",
      data: { ...selection, method: "milestone", heal: true },
    },
    () => {},
    [],
  );
  return next;
}
export function assemble(origin: Creation, levels: Advancement[]) {
  let s = createHero(origin);
  for (const d of levels) s = nextLevel(s, d);
  return s;
}
export function rebuild(
  s: State,
  origin: Creation,
  levels: Advancement[],
  diff: Diff,
  warnings: string[],
) {
  if (
    !s.progress?.origin ||
    s.progress.journal.length !== levels.length ||
    s.progress.journal.some((x) => !x.selection) ||
    s.progress.source !== "guided" ||
    s.build.level !== levels.length + 1 ||
    origin.role !== s.build.role ||
    JSON.stringify(origin.dual) !== JSON.stringify(s.progress.origin.dual) ||
    origin.ancestry !== s.build.ancestry
  )
    throw new Error("Keep the current class, ancestry and level for an edit.");
  const prev = structuredClone(s);
  const built = assemble(origin, levels);
  const next = built.progress!;
  for (const k of attributes)
    diff(
      k,
      s.progress.attributes[k] +
        (s.progress.partial.includes(k) ? " pending" : ""),
      next.attributes[k] + (next.partial.includes(k) ? " pending" : ""),
    );
  for (const k of ["background", "heritage", "path", "key"] as const)
    diff(k, s.progress[k], next[k]);
  for (const k of ["font", "thesis", "hex", "deity", "devotion"] as const)
    diff(k, s.progress.origin[k], origin[k]);
  const oldOrigin = s.progress.origin;
  if (
    variantKeys.some(
      (k) => k !== "freeArchetype" && !!oldOrigin[k] !== !!origin[k],
    )
  )
    throw new Error("Keep the original variant rules for this build.");
  if (!!oldOrigin.freeArchetype !== !!origin.freeArchetype)
    throw new Error("Keep the character’s original archetype rules.");

  for (const k of unique([
    ...Object.keys(oldOrigin.features ?? {}),
    ...Object.keys(origin.features ?? {}),
  ]))
    diff(k, oldOrigin.features?.[k], origin.features?.[k]);
  diff("Skilled Human", oldOrigin.heritageSkill, origin.heritageSkill);
  diff(
    "Ancestry boosts",
    oldOrigin.ancestryBoosts.join(", "),
    origin.ancestryBoosts.join(", "),
  );
  diff(
    "Ancestry method",
    oldOrigin.alternate ? "Two free" : "Standard",
    origin.alternate ? "Two free" : "Standard",
  );
  diff(
    "Background boosts",
    oldOrigin.backgroundBoosts.join(", "),
    origin.backgroundBoosts.join(", "),
  );
  diff(
    "Free boosts",
    oldOrigin.freeBoosts.join(", "),
    origin.freeBoosts.join(", "),
  );
  diff(
    "Voluntary flaws",
    oldOrigin.flaws?.join(", ") ?? "",
    origin.flaws?.join(", ") ?? "",
  );
  diff(
    "Class training",
    oldOrigin.classSkills.join(", "),
    origin.classSkills.join(", "),
  );
  for (const k of unique([
    ...Object.keys(s.progress.skills),
    ...Object.keys(next.skills),
  ]))
    diff(k + " rank", s.progress.skills[k] ?? 0, next.skills[k] ?? 0);
  for (let i = 1; i <= s.build.level; i++) {
    const choices = (p: typeof next) =>
      p.feats
        .filter((x) => x.level === i)
        .map((x) => x.label)
        .join(" · ");
    diff("Level " + i + " feats", choices(s.progress), choices(next));
    if (i > 1) {
      const prior = s.progress.journal[i - 2].selection!,
        changed = levels[i - 2];
      for (const key of unique([
        ...Object.keys(prior.features ?? {}),
        ...Object.keys(changed.features ?? {}),
      ]))
        diff(
          "Level " + i + " " + key,
          prior.features?.[key],
          changed.features?.[key],
        );
      for (const [k, title] of [
        ["skills", "skills"],
        ["boosts", "boosts"],
        ["notes", "notes"],
        ["weaponGroup", "weapon group"],
        ["perfection", "save"],
        ["language", "language"],
      ] as const)
        diff(
          "Level " + i + " " + title,
          prior[k]?.toString(),
          changed[k]?.toString(),
        );
    }
  }
  diff("Name", s.build.name, origin.name);
  s.build.name = origin.name;
  s.progress = next;
  adjustBuild(prev, s, diff);
  const hp = s.hp
    ? Math.max(
        1,
        Math.min(currentMaxHP(s), s.hp + currentMaxHP(s) - currentMaxHP(prev)),
      )
    : 0;
  diff("HP", s.hp, hp);
  s.hp = hp;
  grants(s, prev, diff, warnings);
  const old = assemble(
    prev.progress!.origin!,
    prev.progress!.journal.map((x) => x.selection!),
  );
  const extraSlots = (state: State) =>
    state.pools.filter(
      (x) =>
        x.label.includes(" · Rank ") &&
        !x.label.startsWith(s.build.role + " · Rank ") &&
        !x.label.startsWith("Curriculum · ") &&
        !x.label.startsWith("Apparition · "),
    );
  const was = extraSlots(old),
    now = extraSlots(built);
  for (const label of unique([...was, ...now].map((x) => x.label))) {
    const from = was.find((x) => x.label === label)?.max ?? 0;
    const to = now.find((x) => x.label === label)?.max ?? 0;
    if (from === to) continue;
    const pool = s.pools.find((x) => x.label === label);
    if ((pool?.max ?? 0) !== from || (pool && pool.recovery !== "Daily"))
      throw new Error(
        "Reconcile your custom pool for " +
          label +
          " before editing this archetype.",
      );
    const used = s.spells.filter((x) => x.cost === label);
    if ((!to && used.length) || used.filter((x) => x.prepared).length > to)
      throw new Error(
        "Remove spells assigned to " +
          label +
          " before editing this archetype.",
      );
    diff(label, from, to);
    if (!to) s.pools = s.pools.filter((x) => x !== pool);
    else if (pool) {
      pool.current = Math.max(0, pool.current + to - from);
      pool.max = to;
    } else s.pools.push({ label, current: to, max: to, recovery: "Daily" });
  }
  const focus = (state: State) =>
    state.spells.filter((x) => x.cost === "Focus Points").map((x) => x.label);
  if (
    (hasClass(s, "Ranger") || hasClass(s, "Druid")) &&
    focus(old).join() !== focus(built).join()
  ) {
    const pool = s.pools.find((x) => x.label === "Focus Points");
    const auto = old.pools.find((x) => x.label === "Focus Points");
    const wanted = built.pools.find((x) => x.label === "Focus Points");
    if (pool?.max === auto?.max && focus(s).join() === focus(old).join()) {
      diff("Focus spells", focus(old).join(", "), focus(built).join(", "));
      s.spells = [
        ...s.spells.filter((x) => x.cost !== "Focus Points"),
        ...built.spells.filter((x) => x.cost === "Focus Points"),
      ];
      s.pools = s.pools.filter((x) => x.label !== "Focus Points");
      if (wanted)
        s.pools.push({
          ...wanted,
          current: Math.max(
            0,
            wanted.max - ((pool?.max ?? 0) - (pool?.current ?? 0)),
          ),
        });
    } else
      warnings.push(
        "Custom focus resources preserved. Check their spells and capacity.",
      );
  }
  warnings.push(
    "Rechecked each level. Equipment, XP and session history stay with this character.",
  );
  return "Revised character build";
}
