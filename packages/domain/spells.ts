import { otherState, hasClass } from "./dual.ts";
import { course, curricula } from "../content/curricula.ts";
import { spellList, bySpellName } from "../content/spells.ts";
import { optionsFor } from "../content/options.ts";
import type { State, Spell } from "./model.ts";
import type { Diff } from "./market.ts";

export const focusSpell = (label: string) => {
  const spell = bySpellName.get(
    label.trim().replaceAll("’", "'").toLowerCase(),
  );
  return spell?.focus ? spell : undefined;
};
export function effectiveRank(s: State, x: Spell, rank = x.rank) {
  return !rank || focusSpell(x.label)
    ? Math.max(1, Math.ceil(s.build.level / 2))
    : rank;
}
export function rememberSpell(
  s: State,
  entry: { label: string; source: string; rank: number },
) {
  if (focusSpell(entry.label))
    throw Error("A focus spell cannot go in a spellbook.");
  const book = (s.spellbook ??= []);
  if (
    book.some(
      (x) =>
        x.label.toLowerCase() === entry.label.toLowerCase() &&
        x.rank === entry.rank &&
        x.source.toLowerCase() === entry.source.toLowerCase(),
    )
  )
    return false;
  book.push({ label: entry.label, rank: entry.rank, source: entry.source });
  return true;
}
export const spontaneous = (role: string) =>
  ["Bard", "Oracle", "Sorcerer", "Psychic", "Summoner"].includes(role);
export const slotName = (s: State, rank: number) =>
  s.build.role + " · Rank " + rank;
export function spellChoices(s: State, rank: number) {
  const { role } = s.build,
    p = s.progress;
  const tradition = optionsFor(role, p?.path ?? "").tradition;
  const pool = s.pools.find((x) => x.label === slotName(s, rank));
  const prepared = !spontaneous(role);
  const capacity =
    rank === 0
      ? (role === "Animist" ? 2 : role === "Psychic" ? 3 : 5) +
        (p?.feats.some((x) => x.label === "Cantrip Expansion") ? 2 : 0) +
        Number(s.familiar?.cantripSource === role)
      : pool
        ? rank === 10 && !prepared
          ? 2
          : pool.max -
            Number(!prepared && s.familiar?.batterySlot === pool.label)
        : 0;
  const assigned = s.spells.filter(
    (x) =>
      x.rank === rank &&
      (x.source === role ||
        (x.source === role + " · Repertoire" && role === "Sorcerer") ||
        (rank > 0 && x.cost === pool?.label && !x.grant)),
  );
  const fey =
    role === "Druid" && p?.feats.some((x) => x.label === "Fey Caller");
  const rites =
    role === "Witch" &&
    p?.feats.some((x) => x.label === "Rites of Transfiguration");
  const allowed = spellList.filter(
    (x) =>
      tradition &&
      (x.traditions.includes(tradition) ||
        (fey &&
          ["Illusory Disguise", "Illusory Object", "Illusory Scene"].includes(
            x.label,
          )) ||
        (rites && x.label === "Cursed Metamorphosis")) &&
      (rank ? x.rank > 0 && x.rank <= rank : x.rank === 0),
  );
  if (role === "Wizard")
    for (const entry of course(p?.path ?? "", rank)) {
      if (!allowed.some((x) => x.label === entry.label))
        allowed.push({ ...entry, traditions: ["Arcane"] });
    }
  const lesson = optionsFor(role, p?.path ?? "").lesson;
  if (
    lesson &&
    rank >= 1 &&
    !allowed.some((x) => x.label === lesson) &&
    tradition
  )
    allowed.push({ label: lesson, rank: 1, traditions: [tradition] });
  allowed.sort((a, b) => b.rank - a.rank || a.label.localeCompare(b.label));
  const options = allowed.filter(
    (x) =>
      (rank > 0 && prepared) ||
      !s.spells.some(
        (y) =>
          y.rank === rank && y.label === x.label && y.source.startsWith(role),
      ),
  );
  return {
    prepared,
    tradition,
    capacity,
    assigned,
    options,
    remaining: Math.max(0, capacity - assigned.length),
  };
}
export function planSpells(s: State, rank: number) {
  const { remaining, options } = spellChoices(s, rank);
  const favorites =
    [
      [
        "Electric Arc",
        "Telekinetic Projectile",
        "Divine Lance",
        "Guidance",
        "Shield",
        "Detect Magic",
        "Light",
        "Frostbite",
        "Read Aura",
      ],
      [
        "Heal",
        "Force Barrage",
        "Soothe",
        "Fear",
        "Bless",
        "Runic Weapon",
        "Sure Strike",
      ],
      [
        "Dispel Magic",
        "Invisibility",
        "Calm",
        "Resist Energy",
        "Revealing Light",
      ],
      ["Haste", "Heroism", "Fireball", "Slow", "Holy Light"],
      ["Fly", "Divine Wrath", "Translocate", "Unfettered Movement"],
      ["Wall of Stone", "Sending", "Banishment", "Breath of Life"],
      ["Chain Lightning", "Truesight", "Disintegrate"],
      ["Regenerate", "Energy Aegis", "Warp Mind"],
      ["Moment of Renewal", "Disappearance", "Earthquake"],
      ["Foresight", "Implosion", "Falling Stars"],
      ["Freeze Time", "Avatar", "Cataclysm"],
    ][rank] ?? [];
  // Preserve the full list's order after the short list of first choices.
  const names = options.map((x) => x.label);
  return [
    ...new Set([...favorites.filter((x) => names.includes(x)), ...names]),
  ].slice(0, remaining);
}
export function learn(s: State, rank: number, labels: string[], diff: Diff) {
  const { tradition, prepared, remaining, options } = spellChoices(s, rank);
  if (!tradition || s.progress?.source !== "guided")
    throw new Error(
      "Choose a guided spellcaster or add an individual spell manually.",
    );
  if (labels.length > remaining)
    throw new Error("Insufficient capacity at this rank.");
  for (const label of labels) {
    const x = options.find((x) => x.label === label);
    const known = bySpellName.get(label.toLowerCase());
    if (known && (known.rank > rank || (!known.rank && rank)))
      throw new Error("Check the minimum spell rank.");
    if (!x) throw new Error("Check the tradition, spell rank and duplicates.");
    if ((!rank || !prepared) && labels.filter((l) => l === label).length !== 1)
      throw new Error("Choose distinct spells for this rank.");
    s.spells.push({
      label,
      source: s.build.role,
      rank,
      cost: rank ? slotName(s, rank) : null,
      minimum: x.rank,
      ...(rank && prepared ? { prepared: true } : {}),
    });
    if (prepared && ["Magus", "Wizard", "Witch"].includes(s.build.role))
      rememberSpell(s, { label, rank: x.rank, source: s.build.role });
    diff(rank ? "Rank " + rank : "Cantrip", null, label);
  }
}
export function spellSource(s: State, x: Spell) {
  const secondary = s.progress?.origin?.dual?.role;
  return secondary &&
    (x.cost?.startsWith(secondary + " · Rank ") ||
      (secondary === "Wizard" && x.cost?.startsWith("Curriculum · ")) ||
      x.source === secondary ||
      x.source.startsWith(secondary + " · "))
    ? otherState(s)
    : s;
}
export function canSign(s: State, x: Spell) {
  s = spellSource(s, x);
  return (
    s.build.level >= 3 &&
    spontaneous(s.build.role) &&
    !!x.rank &&
    !x.prepared &&
    x.cost === slotName(s, x.rank)
  );
}
export function toggleSignature(s: State, x: Spell, diff: Diff) {
  if (!canSign(s, x))
    throw new Error(
      "Select a repertoire spell on a spontaneous caster of level 3 or higher.",
    );
  const was = !!x.signature;
  const prior = s.spells.find((y) => y.cost === x.cost && y.signature);
  diff("Rank " + x.rank + " signature", prior?.label, was ? null : x.label);
  if (prior) delete prior.signature;
  if (!was) x.signature = true;
}
export function canAmp(s: State, x: Spell) {
  return (
    hasClass(s, "Psychic") &&
    x.source === "Psychic · Psi" &&
    x.grant === "Class" &&
    x.rank === 0
  );
}
export function validateSpell(s: State, x: Spell) {
  const focus = focusSpell(x.label);
  if (focus) {
    if (Math.ceil(s.build.level / 2) < (focus.minimum || focus.rank || 1))
      throw Error("The spell's minimum rank exceeds your casting rank.");
    if (
      x.prepared ||
      (focus.rank
        ? !s.pools.some((p) => p.label === x.cost && p.recovery === "Refocus")
        : !!x.cost)
    )
      throw Error(
        focus.rank
          ? "Choose a Focus Point pool with Refocus recovery."
          : "Focus cantrips are at will.",
      );
    return;
  }
  s = spellSource(s, x);
  if (s.progress?.source !== "guided") return;
  if (!x.cost) {
    if (
      !x.rank &&
      x.source === s.build.role &&
      optionsFor(s.build.role, s.progress.path).tradition
    ) {
      const { remaining, assigned } = spellChoices(s, 0);
      if (!remaining) throw Error("No remaining capacity for another cantrip.");
      if (assigned.some((y) => y.label.toLowerCase() === x.label.toLowerCase()))
        throw Error("Choose distinct cantrips.");
    }
    return;
  }
  const rank = x.cost.match(/ · Rank (\d+)$/);
  if (!rank) return;
  if (Number(rank[1]) !== x.rank)
    throw new Error("Select the same rank for the spell and pool.");
  if (s.build.role === "Wizard" && x.cost.startsWith("Curriculum · ")) {
    if (
      !x.prepared ||
      !course(s.progress.path, x.rank).some(
        (c) => c.label.toLowerCase() === x.label.toLowerCase(),
      )
    )
      throw new Error("Prepare a spell from the selected school’s curriculum.");
    return;
  }
  if (x.cost !== slotName(s, x.rank)) return;
  const { prepared, remaining, assigned } = spellChoices(s, x.rank);
  if (prepared !== !!x.prepared)
    throw new Error(
      prepared
        ? "Prepare one copy for a daily class slot."
        : "Add the spell to your repertoire without preparing a copy.",
    );
  if (!remaining) throw new Error("No remaining capacity for this rank.");
  if (
    !prepared &&
    assigned.some((y) => y.label.toLowerCase() === x.label.toLowerCase())
  )
    throw new Error("This spell is already known at this rank.");
  const known = bySpellName.get(x.label.toLowerCase());
  if (known && (!known.rank || known.rank > x.rank))
    throw new Error("Check the minimum spell rank.");
}
export function castCost(s: State, x: Spell, rank: number) {
  s = spellSource(s, x);
  if (rank === x.rank) return x.cost;
  if (!x.signature || !canSign(s, x))
    throw new Error("Only a signature spell can change rank here.");
  const minimum =
    x.minimum ?? bySpellName.get(x.label.toLowerCase())?.rank ?? x.rank;
  const cost = slotName(s, rank);
  if (
    rank < minimum ||
    rank > 9 ||
    !s.pools.some((p) => p.label === cost && p.recovery === "Daily")
  )
    throw new Error("Unavailable signature rank.");
  return cost;
}

export type MagicRank = {
  second?: boolean;
  rank: number;
  labels: string[];
  mode?: "study" | "curriculum";
};
const bookOf = (s: State) =>
  s.spellbook?.filter((x) => x.source === s.build.role) ?? [];
function schoolSlot(s: State, rank: number) {
  const cost = rank ? "Curriculum · Rank " + rank : null;
  const assigned = s.spells.filter((x) =>
    rank ? x.cost === cost : x.source === "Curriculum" && !x.rank,
  );
  const capacity = rank
    ? (s.pools.find((p) => p.label === cost)?.max ?? 0)
    : Number(curricula.has(s.progress?.path ?? ""));
  const options = course(s.progress?.path ?? "", rank).filter(
    (o) =>
      rank ||
      !s.spells.some(
        (x) => x.rank === 0 && x.label === o.label && x.source === "Wizard",
      ),
  );
  return { cost, capacity, assigned, options };
}
export function magicChoices(s: State, row: MagicRank) {
  if (row.mode === "curriculum") return schoolSlot(s, row.rank);
  if (row.mode === "study") {
    const known = new Set(bookOf(s).map((x) => x.label));
    const options = spellChoices(s, row.rank).options.filter(
      (x) => !known.has(x.label),
    );
    return { capacity: row.labels.length, assigned: [], options };
  }
  return spellChoices(s, row.rank);
}
export function learnGroup(s: State, g: MagicRank, diff: Diff): void {
  if (g.second) {
    if (!s.progress?.origin?.dual) throw Error("Choose a second class first.");
    const other = otherState(s);
    learnGroup(other, { ...g, second: undefined }, diff);
    s.spellbook = other.spellbook;
    return;
  }
  if (!g.mode) return learn(s, g.rank, g.labels, diff);
  if (
    !["Wizard", "Magus", "Witch"].includes(s.build.role) ||
    (g.mode === "curriculum" && s.build.role !== "Wizard") ||
    s.progress?.source !== "guided" ||
    g.rank > Math.ceil(s.build.level / 2)
  )
    throw new Error("Check class, level and spell rank.");
  const picks = magicChoices(s, g);
  if (g.labels.length + picks.assigned.length > picks.capacity)
    throw new Error("No remaining curriculum slot.");
  for (const label of g.labels) {
    const selected = picks.options.find((x) => x.label === label);
    if (!selected)
      throw new Error("Check the school curriculum, spellbook and rank.");
    if (g.mode === "curriculum") {
      s.spells.push({
        label,
        rank: g.rank,
        minimum: selected.rank,
        cost: schoolSlot(s, g.rank).cost,
        source: "Curriculum",
        ...(g.rank ? { prepared: true } : {}),
      });
      diff(
        g.rank ? "Curriculum rank " + g.rank : "Curriculum cantrip",
        null,
        label,
      );
    }
    const learned = rememberSpell(s, {
      label,
      rank: selected.rank,
      source: s.build.role,
    });
    if (learned) diff("Spellbook", null, label);
    else if (g.mode === "study")
      throw new Error("Already in your spellbook: " + label);
  }
}
function studyPlan(s: State, rows: MagicRank[], previous?: State) {
  const path = s.progress!.path,
    role = s.build.role,
    school = role === "Wizard" ? curricula.get(path) : undefined,
    known = new Set(bookOf(s).map((x) => x.label));
  const cap =
    role === "Magus"
      ? Math.min(9, Math.ceil(s.build.level / 2))
      : Math.ceil(s.build.level / 2);
  // Prefer cantrips the caster already knows when preparation capacity increases.
  const cantrips = rows.find((x) => !x.rank);
  if (cantrips && known.size) {
    const options = spellChoices(s, 0).options.map((x) => x.label);
    const reserved = new Set(
      s.spells
        .filter((x) => x.source === "Curriculum" && !x.rank)
        .map((x) => x.label),
    );
    cantrips.labels = [
      ...new Set([
        ...options.filter((x) => known.has(x)),
        ...cantrips.labels,
        ...options,
      ]),
    ]
      .filter((x) => !reserved.has(x))
      .slice(0, cantrips.labels.length);
  }
  if (school)
    for (let rank = 0; rank <= cap; rank++) {
      const slot = schoolSlot(s, rank);
      if (
        !slot.capacity ||
        slot.assigned.length ||
        (previous && schoolSlot(previous, rank).capacity)
      )
        continue;
      const other = rows.find((x) => x.rank === rank);
      const label =
        slot.options.find((x) => !other?.labels.includes(x.label))?.label ??
        slot.options[0]?.label;
      if (!label) continue;
      if (!rank && other?.labels.includes(label)) {
        const replacement = spellChoices(s, 0).options.find(
          (x) => !other.labels.includes(x.label),
        );
        if (replacement)
          other.labels[other.labels.indexOf(label)] = replacement.label;
      }
      rows.push({ rank, mode: "curriculum", labels: [label] });
    }
  for (const row of rows) for (const label of row.labels) known.add(label);
  const rankOf = new Map(spellList.map((x) => [x.label, x.rank]));
  school?.forEach((labels, rank) => labels.forEach((x) => rankOf.set(x, rank)));
  for (const x of bookOf(s)) rankOf.set(x.label, x.rank);
  // Track total additions so a lower-rank selection still consumes the grant.
  const lesson = optionsFor(role, path).lesson;
  if (lesson) rankOf.set(lesson, 1);
  const start = role === "Magus" ? 5 : school ? 7 : 6;
  const total =
    start + 2 * (s.build.level - 1) + (school ? Math.min(cap, 9) - 1 : 0);
  let allowance = Math.max(
    0,
    total - [...known].filter((label) => rankOf.get(label)).length,
  );
  for (let rank = 0; rank <= cap; rank++) {
    const levels = rank
      ? Math.min(
          role === "Magus" && rank === 9 ? 4 : 2,
          s.build.level - 2 * rank + 2,
        )
      : 0;
    const target =
      rank === 0
        ? role === "Magus"
          ? 8
          : school
            ? 11
            : 10
        : rank === 1
          ? start + 2 * (levels - 1)
          : 2 * levels + Number(!!school?.[rank]);
    let remaining =
      target - [...known].filter((label) => rankOf.get(label) === rank).length;
    if (rank)
      remaining = rank === cap ? allowance : Math.min(allowance, remaining);
    if (previous && rank !== cap) continue;
    if (previous)
      remaining = Math.min(
        remaining,
        2 + Number(!!school?.[rank] && s.build.level % 2 === 1),
      );
    if (remaining <= 0) continue;
    remaining = Math.min(remaining, 12);
    const labels: string[] = [];
    function take(label: string) {
      if (remaining && !known.has(label)) {
        labels.push(label);
        known.add(label);
        if (rank) allowance--;
        remaining--;
      }
    }
    if (rank === 1 && lesson) take(lesson);
    const inSchool = school?.[rank] ?? [];
    let required =
      (rank === 1 ? 2 : 1) - inSchool.filter((x) => known.has(x)).length;
    for (const name of inSchool)
      if (required > 0 && !known.has(name)) {
        take(name);
        required--;
      }
    for (const x of spellChoices(s, rank).options)
      if (x.rank === rank || rank === cap) take(x.label);
    if (labels.length) rows.push({ rank, mode: "study", labels });
  }
  return rows;
}
export function suggestMagic(s: State, previous?: State): MagicRank[] {
  const rows = ownMagic(s, previous);
  if (s.progress?.origin?.dual)
    rows.push(
      ...ownMagic(
        otherState(s),
        previous?.progress?.origin?.dual ? otherState(previous) : undefined,
      ).map((g) => ({ ...g, second: true })),
    );
  return rows;
}
function ownMagic(s: State, previous?: State): MagicRank[] {
  if (
    s.progress?.source !== "guided" ||
    !optionsFor(s.build.role, s.progress.path).tradition
  )
    return [];
  const rows = Array.from(
    { length: Math.ceil(s.build.level / 2) + 1 },
    (_, rank) => {
      let labels = planSpells(s, rank);
      if (previous)
        labels = labels.slice(
          0,
          Math.max(
            0,
            spellChoices(s, rank).capacity -
              spellChoices(previous, rank).capacity,
          ),
        );
      return { rank, labels };
    },
  ).filter((g) => g.labels.length);
  return ["Wizard", "Magus", "Witch"].includes(s.build.role)
    ? studyPlan(s, rows, previous)
    : rows;
}
