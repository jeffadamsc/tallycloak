import { fitsRune } from "../domain/market.ts";
import {
  petDefaults,
  animals,
  sheet,
  abilitiesOf,
} from "../domain/companions.ts";
import { profile, fields, type Profile } from "../domain/profile.ts";
import { rememberSpell } from "../domain/spells.ts";
import {
  attributes,
  attrName,
  paths,
  skillKey,
  type Attribute,
} from "../content/creation.ts";
import { classInfo } from "../domain/builder.ts";
import { initial, foundation, validSkill } from "../domain/progression.ts";
import { purse, amount, type Category } from "../domain/economy.ts";
import { stock } from "../content/gear.ts";
import { z } from "zod";
import { frame, label, type State } from "../domain/model.ts";
const root = z.record(z.unknown());
const normalize = (s: string) =>
  s.toLowerCase().replace(/[’']/g, "").replace(/\s+/g, " ").trim();
const byName = new Map(stock.map((x) => [normalize(x.label), x]));
function gearDetails(item: Record<string, unknown>, name: string) {
  const entry =
    byName.get(normalize(name)) ??
    stock.find((x) => normalize(x.label) === normalize(name));
  const notes: string[] = [],
    runes: string[] = [];
  let extra = 0,
    unknown = false;
  const addRune = (label: string) => {
    const rune = byName.get(normalize(label));
    if (rune?.rune && entry && fitsRune(entry.category, rune.rune)) {
      if (!runes.includes(rune.label)) {
        runes.push(rune.label);
        extra += rune.price;
      }
    } else {
      unknown = true;
      notes.push(label);
    }
  };
  const material = typeof item.mat === "string" ? item.mat.trim() : "";
  if (material && !/^(none|standard)$/i.test(material)) {
    unknown = true;
    notes.push(material);
  }
  if (typeof item.damageType === "string") notes.push(item.damageType);
  const potency = integer(item.pot);
  if (potency)
    addRune(
      (entry?.category === "Armor" ? "Armor" : "Weapon") +
        " potency +" +
        potency,
    );
  for (const tag of [item.str, item.res, ...list(item.runes)]) {
    if (typeof tag !== "string" || !tag.trim() || /^none$/i.test(tag)) continue;
    addRune(tag.replace(/^(greater|major) (striking|resilient)$/i, "$2 ($1)"));
  }
  return {
    entry,
    unknown,
    details: {
      ...(entry
        ? {
            stockId: entry.label,
            bulk: entry.bulk,
            pack: entry.pack,
            ...(!unknown ? { price: entry.price + extra } : {}),
          }
        : {}),
      ...(runes.length ? { runes } : {}),
      ...(notes.length ? { notes: notes.join(" · ").slice(0, 800) } : {}),
    },
  };
}
function inspect(value: unknown, depth = 0) {
  if (depth > 30) throw new Error("JSON nesting exceeds 30 levels");
  if (typeof value === "string" && /<\s*\/?[a-z!][^>]*>/i.test(value))
    throw new Error("Remove markup from the export first");
  if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (["__proto__", "prototype", "constructor"].includes(k))
        throw new Error("Invalid field name");
      inspect(v, depth + 1);
    }
}
const text = (value: unknown, alt: string) =>
  typeof value === "string" && value.trim() ? label.parse(value) : alt;
const integer = (v: unknown) =>
  typeof v === "number" && Number.isSafeInteger(v) ? v : null;
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const object = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : {};
export function blank(): State {
  return {
    sample: false,
    build: {
      name: "",
      level: 1,
      role: "",
      ancestry: "",
      maxHP: 0,
      AC: null,
      Fortitude: null,
      Reflex: null,
      Will: null,
      Perception: null,
      Speed: null,
      edition: "Remaster",
    },
    time: 28800,
    mode: "Exploration",
    hp: 0,
    temp: 0,
    pools: [{ label: "Hero Points", current: 0, max: 3, recovery: "Manual" }],
    effects: [],
    copper: 0,
    items: [],
    spells: [],
    notes: "",
    familiar: null,
    lastPrep: null,
    lastRest: null,
  };
}
export function readBuild(raw: string) {
  if (Buffer.byteLength(raw) > 1024 * 1024)
    throw new Error("Choose a JSON export under 1 MiB");
  const data = root.parse(JSON.parse(raw));
  inspect(data);
  if (data.success === false)
    throw new Error("Pathbuilder marked this export unsuccessful");
  const b = "build" in data ? root.parse(data.build) : data;
  const state = blank(),
    warnings: string[] = [];
  const ac = object(b.acTotal);
  const currentHP = integer(b.currentHP) ?? integer(b.currentHp);
  state.hp = currentHP ?? 0;
  state.build = {
    name: label.parse(b.name),
    level: z.number().int().min(1).max(30).parse(b.level),
    role: text(b.class, ""),
    ancestry: text(b.ancestry, ""),
    maxHP: integer(b.maxHP) ?? integer(b.maxHp) ?? 0,
    AC: integer(ac.acTotal) ?? integer(b.acTotal) ?? integer(b.ac),
    Fortitude: integer(b.fortitudeTotal),
    Reflex: integer(b.reflexTotal),
    Will: integer(b.willTotal),
    Perception: integer(b.perceptionTotal),
    Speed: integer(b.speed),
    edition: "Remaster",
  };
  const abilities = object(b.abilities),
    profs = object(b.proficiencies),
    mods = { ...initial };
  const missing: Attribute[] = [];
  const byAttribute = (name: unknown) =>
    attributes.find((k) =>
      [k.toLowerCase(), attrName[k].toLowerCase()].includes(
        String(name).trim().toLowerCase(),
      ),
    );
  const flat = Object.fromEntries(
    Object.entries(abilities).map(([key, v]) => [
      (byAttribute(key) ?? key).toLowerCase(),
      integer(v),
    ]),
  );
  const numeric = attributes
    .map((k) => flat[k.toLowerCase()])
    .filter((x): x is number => typeof x === "number");
  const hasScores = numeric.some((n) => n >= 8) && numeric.every((n) => n >= 1);
  const breakdown = object(abilities.breakdown);
  const levelled = object(breakdown.mapLevelledBoosts);
  const starting = [
    "ancestryFree",
    "ancestryBoosts",
    "ancestryFlaws",
    "backgroundBoosts",
    "classBoosts",
  ];
  const tracked =
    starting.every((key) => Array.isArray(breakdown[key])) &&
    Array.isArray(levelled["1"]);
  const computed = { ...initial };
  const recorded: Attribute[] = [];
  const apply = (x: unknown, delta: number) => {
    for (const value of list(x)) {
      const k = byAttribute(value);
      if (!k) continue;
      if (delta === 1 && computed[k] >= 4 && !recorded.includes(k))
        recorded.push(k);
      else {
        computed[k] += delta;
        if (recorded.includes(k)) recorded.splice(recorded.indexOf(k), 1);
      }
    }
  };
  if (tracked) {
    const rows: NonNullable<State["importedBoosts"]> = [];
    function record(source: string, raw: unknown) {
      const attributes = list(raw)
        .map(byAttribute)
        .filter((k): k is Attribute => !!k);
      if (attributes.length) rows.push({ source, attributes });
    }
    record("Ancestry", breakdown.ancestryBoosts);
    record("Ancestry free", breakdown.ancestryFree);
    record("Flaws", breakdown.ancestryFlaws);
    record("Background", breakdown.backgroundBoosts);
    record("Class", breakdown.classBoosts);
    for (let i = 1; i <= state.build.level; i++)
      record(i === 1 ? "Free" : "Level " + i, levelled[String(i)]);
    if (rows.length) state.importedBoosts = rows;
    apply(breakdown.ancestryFlaws, -1);
    for (const k of [
      "ancestryBoosts",
      "ancestryFree",
      "backgroundBoosts",
      "classBoosts",
    ])
      apply(breakdown[k], 1);
    for (let i = 1; i <= state.build.level; i++) apply(levelled[String(i)], 1);
  }
  const partial: Attribute[] = [];
  for (const a of attributes) {
    const value = flat[a.toLowerCase()];
    if (value === null || value === undefined) {
      if (tracked) mods[a] = computed[a];
      else missing.push(a);
    } else {
      mods[a] = hasScores ? Math.floor((value - 10) / 2) : value;
      if (tracked && computed[a] !== mods[a])
        warnings.push(
          "Review " +
            a +
            " · exported total differs from the boost history. Using the exported total.",
        );
    }
    if (
      (hasScores && value != null && value >= 19 && value % 2 === 1) ||
      (recorded.includes(a) && computed[a] === mods[a])
    )
      partial.push(a);
  }
  if (missing.length) state.missingAttributes = missing;
  const parts = object(b.attributes);
  const base = integer(parts.ancestryhp),
    rate = integer(parts.classhp),
    speed = integer(parts.speed);
  if (
    !state.build.maxHP &&
    base !== null &&
    rate !== null &&
    !missing.includes("Con")
  ) {
    state.build.maxHP =
      base +
      (integer(parts.bonushp) ?? 0) +
      state.build.level *
        (mods.Con + rate + (integer(parts.bonushpPerLevel) ?? 0));
    warnings.push(
      "Maximum HP calculated from exported ancestry, class, Constitution and HP bonuses. Confirm the result.",
    );
  }
  if (state.build.Speed === null && speed !== null)
    state.build.Speed = speed + (integer(parts.speedBonus) ?? 0);
  const derived: string[] = [];
  for (const [field, attr] of [
    ["Fortitude", "Con"],
    ["Reflex", "Dex"],
    ["Will", "Wis"],
    ["Perception", "Wis"],
  ] as const) {
    const r = integer(profs[field.toLowerCase()]);
    if (
      state.build[field] === null &&
      r !== null &&
      [0, 2, 4, 6, 8].includes(r) &&
      !missing.includes(attr)
    ) {
      state.build[field] = mods[attr] + (r ? state.build.level + r : 0);
      derived.push(field);
    }
  }
  if (derived.length)
    warnings.push(
      "Proficiency and attribute estimates for " +
        derived.join(", ") +
        ". Check equipment and other bonuses before saving.",
    );
  const skills: Record<string, number> = {};
  for (const key of Object.keys(skillKey)) {
    const prof = integer(profs[key.toLowerCase()]);
    if (prof !== null && [2, 4, 6, 8].includes(prof)) skills[key] = prof / 2;
  }
  for (const l of list(b.lores)) {
    const [name, value] = list(l);
    if (
      typeof name === "string" &&
      typeof value === "number" &&
      [2, 4, 6, 8].includes(value)
    ) {
      const k = name.replace(/ lore$/i, "") + " Lore";
      skills[k] = value / 2;
    }
  }
  const cls = classInfo(state.build.role),
    key = byAttribute(b.keyability) ?? cls?.keys[0] ?? ("Str" as Attribute);
  const feats = list(b.feats).flatMap((x) => {
    const [label, choice, kind, level] = list(x);
    if (
      typeof label !== "string" ||
      !label.trim() ||
      (typeof level === "number" && level > state.build.level)
    )
      return [];
    return [
      {
        label:
          label === "Assurance" &&
          typeof choice === "string" &&
          validSkill(choice)
            ? `Assurance (${choice})`
            : label,
        kind: typeof kind === "string" && kind ? kind : "Imported",
        level: Math.max(1, integer(level) ?? 1),
      },
    ];
  });
  const named = [
    b.classPath,
    b.subclass,
    ...list(b.specials).map((value) =>
      state.build.role === "Sorcerer" && typeof value === "string"
        ? value.replace(/^bloodline:\s*/i, "")
        : value,
    ),
    ...feats.map((f) => f.label),
  ]
    .filter((x): x is string => typeof x === "string")
    .map(normalize);
  const matching = (
    Object.hasOwn(paths, state.build.role) ? paths[state.build.role] : []
  ).filter((path) => named.includes(normalize(path)));
  if (matching.length > 1)
    warnings.push(
      "Several class choices match. Confirm the class path in Build.",
    );
  const candidate = foundation.safeParse({
    attributes: mods,
    key,
    skills,
    feats,
    hpPerLevel: cls?.hp ?? integer(object(b.attributes).classhp) ?? 8,
    heritage: b.heritage ?? "",
    background: b.background ?? "",
    path: matching.length === 1 ? matching[0] : "",
    classSkill: "",
    partial,
  });
  if (candidate.success) state.candidate = candidate.data;
  else
    warnings.push(
      "Some advancement choices are not understood. Confirm your profile from the original sheet.",
    );
  if (missing.length)
    warnings.push(
      "Confirm missing attributes in Build before leveling up: " +
        missing.join(", "),
    );
  if (integer(b.xp) !== null && Number(b.xp) >= 0 && Number(b.xp) <= 99999)
    state.xp = Number(b.xp);
  const mapped: string[] = [];
  const extra: Profile = {};
  for (const key of fields) {
    const field =
      key === "size" && typeof b.sizeName === "string"
        ? "sizeName"
        : key === "formulas" && "formula" in b
          ? "formula"
          : key;
    const value = b[field];
    if (value == null) continue;
    const items = Array.isArray(value) ? value : [value];
    const parts = items.flatMap((x) => {
      if (typeof x === "string" && x.trim()) return [x.trim()];
      if (typeof x === "number" && field !== "size" && Number.isFinite(x))
        return [String(x)];
      const name = object(x).name;
      return typeof name === "string" && name.trim() ? [name.trim()] : [];
    });
    const data = profile.safeParse({ [key]: parts.join(", ") });
    if (data.success) {
      extra[key] = data.data[key];
      if (
        parts.length === items.length &&
        items.every(
          (x) => typeof x !== "object" || Object.keys(object(x)).length === 1,
        )
      )
        mapped.push(field);
    }
  }
  if (Object.keys(extra).length) state.profile = extra;
  const known = [
    ...mapped,
    "xp",
    ...(base !== null && rate !== null ? ["attributes"] : []),
    "heritage",
    "background",
    "keyability",
    ...(candidate.success
      ? [
          "abilities",
          "proficiencies",
          "lores",
          ...(feats.length === list(b.feats).length ? ["feats"] : []),
        ]
      : []),
    "name",
    "level",
    "class",
    "ancestry",
    "maxHP",
    "maxHp",
    "currentHP",
    "currentHp",
    "acTotal",
    "ac",
    "fortitudeTotal",
    "reflexTotal",
    "willTotal",
    "perceptionTotal",
    "speed",
    "focusPoints",
    "equipment",
    "armor",
    "weapons",
    "money",
    "spellCasters",
    "familiars",
    "familiarsData",
    "pets",
    "companions",
    "animalCompanions",
  ];
  if (!state.build.maxHP)
    warnings.push(
      "Enter maximum HP from your sheet. Component values are not totals.",
    );
  const focus = integer(b.focusPoints);
  if (focus && focus > 0)
    state.pools.push({
      label: "Focus Points",
      max: focus,
      current: 0,
      recovery: "Refocus",
    });
  const containers = new Map<string, string>();
  for (const [id, value] of Object.entries(object(b.equipmentContainers))) {
    const name = label.safeParse(object(value).containerName);
    if (name.success) containers.set(id, name.data);
  }
  if (containers.size) known.push("equipmentContainers");
  for (const [field, category] of [
    ["equipment", "Other"],
    ["armor", "Armor"],
    ["weapons", "Weapons"],
  ] as const)
    for (const obj of list(b[field])) {
      const item = object(obj),
        parts = list(obj),
        name = text(item.name ?? parts[0], "");
      if (name) {
        const { entry, unknown, details } = gearDetails(item, name);
        if (unknown)
          warnings.push(
            "Check materials, runes and sale value for " + name + ".",
          );
        state.items.push({
          category: (entry?.category ?? category) as Category,
          ...details,
          ...(typeof parts[2] === "string" &&
          parts[2] &&
          parts[2] !== "Invested"
            ? { location: containers.get(parts[2]) ?? parts[2] }
            : {}),
          invested: parts[2] === "Invested" || item.invested === true,
          label: name,
          quantity: integer(item.qty ?? parts[1]) ?? 1,
          equipped:
            item.worn === true ||
            item.equipped === true ||
            item.invested === true ||
            parts[2] === "Invested",
        });
      } else warnings.push("Skipped an unnamed item.");
    }
  const money = object(b.money);
  state.wallet = purse.parse({
    pp: money.pp ?? 0,
    gp: money.gp ?? 0,
    sp: money.sp ?? 0,
    cp: money.cp ?? 0,
  });
  state.copper = amount(state.wallet);
  if (list(b.spellCasters).length) state.importedRepertoires = [];
  for (const [idx, entry] of list(b.spellCasters).entries()) {
    const e = object(entry),
      source = text(e.name, "Caster") + " " + (idx + 1);
    const groups = list(e.spells),
      prepared = list(e.prepared);
    const copies = prepared.some((g) => list(object(g).list).length > 0);
    const isPrepared =
      copies || e.spellcastingType === "prepared" || e.type === "prepared";
    const kind = e.spellcastingType ?? e.type;
    if (!isPrepared && (!kind || kind === "spontaneous"))
      state.importedRepertoires!.push(source);
    const assigned = new Map<number, number>();
    if (isPrepared)
      for (const group of groups) {
        const rank = integer(object(group).spellLevel);
        if (rank === null || rank < 0 || rank > 10) continue;
        for (const label of list(object(group).list))
          if (typeof label === "string" && label.trim())
            rememberSpell(state, { label: label.trim(), source, rank });
      }
    for (const group of isPrepared
      ? [
          ...groups.filter((g) => object(g).spellLevel === 0),
          ...prepared.filter((g) => object(g).spellLevel !== 0),
        ]
      : groups) {
      const rank = integer(object(group).spellLevel);
      if (rank === null || rank < 0 || rank > 10) continue;
      for (const name of list(object(group).list)) {
        if (typeof name !== "string" || !name.trim()) continue;
        let cost: string | null = null;
        if (rank) {
          const cap = isPrepared ? 1 : integer(list(e.perDay)[rank]);
          if (!cap) {
            warnings.push("Missing slot count. Add " + name + " manually.");
            continue;
          }
          cost =
            source +
            " · R" +
            rank +
            (isPrepared ? " #" + (state.spells.length + 1) : "");
          if (!state.pools.some((p) => p.label === cost))
            state.pools.push({
              label: cost,
              max: cap,
              current: 0,
              recovery: "Daily",
            });
        }
        if (rank && isPrepared)
          assigned.set(rank, (assigned.get(rank) ?? 0) + 1);
        state.spells.push({
          label: name,
          source,
          rank,
          cost,
          ...(rank && isPrepared ? { prepared: true } : {}),
        });
      }
    }
    for (let rank = 1; rank <= 10; rank++) {
      const capacity = integer(list(e.perDay)[rank]);
      if (!capacity || capacity < 1) continue;
      const remaining = capacity - (assigned.get(rank) ?? 0);
      const label = source + " · R" + rank;
      if (remaining < 0)
        warnings.push(
          "Review " +
            source +
            " · more prepared copies than exported slots at rank " +
            rank +
            ".",
        );
      if (remaining > 0 && !state.pools.some((x) => x.label === label))
        state.pools.push({
          label,
          max: remaining,
          current: 0,
          recovery: "Daily",
        });
    }
    warnings.push(
      "Check " +
        source +
        " spell ranks and costs. Repertoire, signature and innate eligibility require review.",
    );
  }
  // Focus entries are grouped by tradition and casting attribute, outside the daily spell lists.
  for (const [tradition, group] of Object.entries(object(b.focus))) {
    const source = label.safeParse(tradition + " · Focus");
    if (!source.success) continue;
    for (const [ability, block] of Object.entries(object(group))) {
      const attribute = byAttribute(ability);
      const spells = object(block);
      for (const field of ["focusCantrips", "focusSpells"] as const) {
        if (!Array.isArray(spells[field])) continue;
        if (!known.includes("focus")) known.push("focus");
        const cantrip = field === "focusCantrips";
        for (const value of spells[field]) {
          const name = text(value, "");
          if (!name) continue;
          if (!cantrip && (focus ?? 0) <= 0) {
            warnings.push("Missing Focus Points. Add " + name + " manually.");
            continue;
          }
          state.spells.push({
            label: name,
            source: source.data,
            attribute,
            rank: cantrip ? 0 : Math.min(10, Math.ceil(state.build.level / 2)),
            cost: cantrip ? null : "Focus Points",
          });
        }
      }
    }
  }
  const unknown = Object.keys(b).filter((k) => !known.includes(k));
  if (unknown.length)
    warnings.push(
      "Unmapped fields stay in the original export. Review bonuses, feats and variants manually.",
    );
  const abilitiesText = (p: Record<string, unknown>) =>
    list(p.abilities)
      .map((v) => text(object(v).name ?? list(v)[0] ?? v, ""))
      .filter(Boolean)
      .join(", ");
  const pets = [
    ...list(b.pets),
    ...list(b.companions),
    ...list(b.animalCompanions),
  ].map(object);
  const familiars = [
    ...list(b.familiars ?? b.familiarsData).map(object),
    ...pets.filter((x) => normalize(String(x.type)) === "familiar"),
  ];
  const pet = familiars[0];
  if (pet) {
    const abilities = abilitiesText(pet);
    state.familiar = {
      name: text(pet.name, "Familiar"),
      max:
        integer(pet.maxHP) ??
        (abilitiesOf(abilities).includes("Tough") ? 7 : 5) * state.build.level,
      hp: integer(pet.currentHP) ?? 0,
      abilities,
      notes: "",
    };
    warnings.push("Confirm familiar HP, patron benefits and daily abilities.");
  }
  for (const x of [
    ...pets.filter((x) => normalize(String(x.type)) !== "familiar"),
    ...familiars.slice(1),
  ]) {
    const name = text(x.name, "");
    if (!name) {
      warnings.push("An unnamed companion stays in the original export.");
      continue;
    }
    const kind = normalize(String(x.animalType ?? x.species ?? x.type ?? ""));
    if (kind === "eidolon" && state.build.role === "Summoner") {
      (state.companions ??= []).push({
        ...petDefaults("Eidolon", name),
        notes: abilitiesText(x),
      });
      continue;
    }
    const form =
      animals.find((a) => normalize(a) === kind) ??
      (kind === "construct" ? "Construct" : "Custom");
    const maximum = integer(x.maxHP) ?? integer(x.maxHp);
    const row = petDefaults(form, name);
    const guess = sheet(state, row).max;
    if (maximum !== null && maximum > 0 && maximum !== guess) {
      row.maximum = maximum;
      row.template = "Custom";
    }
    row.notes = [
      text(x.animalType ?? x.species ?? x.type, ""),
      abilitiesText(x),
    ]
      .filter(Boolean)
      .join(" · ");
    const current = integer(x.currentHP) ?? integer(x.hp);
    if (current !== null)
      row.wounds = Math.max(0, sheet(state, row).max - current);
    (state.companions ??= []).push(row);
  }
  if (state.companions?.length)
    warnings.push(
      "Check companion types and HP. Unmatched profiles use custom totals and can be edited in Companions.",
    );
  return {
    state,
    unknown,
    warnings: [...new Set(warnings)],
    adapter: "pathbuilder-2",
    evidence: {
      currentHP: currentHP !== null,
      estimates: [
        ...derived,
        ...(integer(b.maxHP) === null &&
        integer(b.maxHp) === null &&
        state.build.maxHP
          ? ["Maximum HP"]
          : []),
        ...(integer(b.speed) === null && state.build.Speed !== null
          ? ["Speed"]
          : []),
      ],
      skills: Object.keys(skillKey).filter(
        (k) =>
          [0, 2, 4, 6, 8].includes(Number(profs[k.toLowerCase()])) &&
          integer(profs[k.toLowerCase()]) !== null,
      ),
      money: b.money !== null && typeof b.money === "object",
      focus: focus !== null,
      ranks: Array.from({ length: 10 }, (_, i) => i + 1).filter((rank) =>
        list(b.spellCasters).some(
          (c) => integer(list(object(c).perDay)[rank]) !== null,
        ),
      ),
    },
  };
}
export function checkImport(state: State, raw: string) {
  const s = frame.parse(state);
  if (s.progress)
    throw new Error(
      "Use the builder or confirm an advancement profile after importing.",
    );
  if (raw) readBuild(raw);
  return { ...s, sample: false };
}
