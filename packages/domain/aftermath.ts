import { z } from "zod";
import { hazardSource, hazardCredited } from "./encounter-map.ts";
import { combatantSchema, type Combatant } from "./battle.ts";
import { budget, cost, partyProfile, threats } from "./encounters.ts";
import { resetEngagement } from "./engagement.ts";
import type { GmState } from "./gm-session.ts";
import { npcSchema, type Npc } from "./npcs.ts";

const count = z.number().int().min(0).max(99999);
const line = z.string().trim().max(100);
const id = line.min(1);
const note = z.string().max(500);
const status = z.enum(["Available", "Surrendered", "Missing", "Dead"]);
const outcome = z.enum([
  "Victory",
  "Surrender",
  "Escape",
  "Negotiation",
  "Party defeat",
]);
const disposition = z.enum([
  "Hostile",
  "Unfriendly",
  "Indifferent",
  "Friendly",
  "Helpful",
]);
export const statuses = status.options;
export const outcomes = outcome.options;
export const dispositions = disposition.options;

const faction = z.object({ name: id, disposition, response: note });
const decision = z.object({
  id,
  status: status.optional(),
  morale: note.optional(),
  location: line.optional(),
  allegiance: line.optional(),
});
const review = z.object({
  beforeInitiative: z.boolean().optional(),
  outcome,
  overcome: z.array(id).max(500),
  specialties: z.array(id).max(500).default([]),
  xp: count.optional(),
  recovery: count.default(0),
  exploration: count.default(0),
  treasure: note.default(""),
  consequences: z.string().max(2000).default(""),
  changes: z.array(decision).max(500).default([]),
});
const condition = combatantSchema.pick({
  hp: true,
  tempHp: true,
  effects: true,
  spent: true,
  ammo: true,
  unloaded: true,
  recharges: true,
  troop: true,
  regenerationSuppressed: true,
  significant: true,
  shield: true,
  hardness: true,
  regeneration: true,
  fastHealing: true,
  deactivatedBy: true,
});
const record = condition.extend({
  id,
  status,
  morale: note,
  abilityPools: z.array(z.string().max(100)).max(100).optional(),
  abilityKeys: z.array(z.string().max(105)).max(100).optional(),
});
const arrival = combatantSchema
  .pick({
    id: true,
    name: true,
    level: true,
    kind: true,
    side: true,
    arrival: true,
    hp: true,
    hpSource: true,
    unverified: true,
    hazardResult: true,
    noncombatLevel: true,
    specialty: true,
  })
  .extend({
    overcome: z.boolean(),
    award: z.number().int().min(0).max(199998).optional(),
    cost: count.optional(),
    status: status.optional(),
    location: line.optional(),
    allegiance: line.optional(),
    morale: note.optional(),
    effects: note.optional(),
  });
const history = review.omit({ changes: true, overcome: true }).extend({
  id,
  name: note,
  level: z.number().int().min(-1).max(20),
  pwl: z.boolean(),
  corrections: z
    .array(z.object({ previous: count, reason: note.trim().min(1) }))
    .max(20)
    .optional(),
  seconds: count,
  xp: count,
  cost: count.optional(),
  arrivals: z.array(arrival).max(500),
  alerts: z.array(note).max(100),
  log: z.array(note).max(60),
});
export const aftermathSchema = z.object({
  elapsedSeconds: z
    .number()
    .int()
    .min(0)
    .max(Number.MAX_SAFE_INTEGER)
    .default(0),
  roster: z
    .array(record)
    .max(500)
    .refine((rows) => new Set(rows.map((r) => r.id)).size === rows.length)
    .default([]),
  factions: z
    .array(faction)
    .max(100)
    .refine((rows) => new Set(rows.map((r) => r.name)).size === rows.length)
    .default([]),
  history: z.array(history).max(40).default([]),
});
export type Aftermath = z.infer<typeof aftermathSchema>;
export type Resolution = z.input<typeof review>;

export function availableNpc(value: Aftermath, id: string): boolean {
  const status = value.roster.find((r) => r.id === id)?.status;
  return status !== "Dead" && status !== "Missing";
}

// Combat indexes uses by the live card. Stable per-card IDs survive a
// rename, reorder or deletion. For unkeyed actions fall back to occurrence.
function actionKey(a: Combatant["abilities"][number]) {
  return a.id ? "id:" + a.id : "name:" + a.name;
}
export function recordedUses(
  prior: Aftermath["roster"][number],
  abilities: Combatant["abilities"],
): number[] {
  // Older records only have indices. Keep those until the next save.
  if (!prior.abilityKeys?.length) return prior.spent.slice();
  const pools = new Map<string, number[]>();
  prior.abilityKeys.forEach((key, index) => {
    const queue = pools.get(key) ?? [];
    queue.push(prior.spent[index] ?? 0);
    pools.set(key, queue);
  });
  const spent = abilities.map((a) => pools.get(actionKey(a))?.shift() ?? 0);
  // If a contributor was removed, move its spent uses onto a remaining
  // member of the same pool. Never restore uses just because a card changed.
  if (prior.abilityPools) {
    const totals = new Map<string, number>();
    prior.abilityPools.forEach((pool, i) => {
      if (pool)
        totals.set(pool, (totals.get(pool) ?? 0) + (prior.spent[i] ?? 0));
    });
    for (const [pool, total] of totals) {
      const first = abilities.findIndex((a) => a.pool === pool);
      if (first < 0) continue;
      const used = spent.reduce(
        (sum, n, i) => sum + (abilities[i].pool === pool ? n : 0),
        0,
      );
      spent[first] = Math.min(1000, spent[first] + Math.max(0, total - used));
    }
  }
  return spent.slice(0, spent.findLastIndex(Boolean) + 1);
}

// Between battles, deadlines are relative to round 1. A card edit may
// reorder the entries while a weapon or breath is still recharging.
function rechargeState(
  prior: z.infer<typeof record>,
  abilities: Combatant["abilities"],
) {
  return prior.recharges?.flatMap(({ ability, round }) => {
    const key = prior.abilityKeys?.[ability];
    const index = key
      ? abilities.findIndex((a) => actionKey(a) === key)
      : ability;
    return abilities[index]?.recharge ? [{ ability: index, round }] : [];
  });
}
export function applyHistory(value: Aftermath, fighter: Combatant): Combatant {
  const prior = value.roster.find((r) => r.id === fighter.id);
  if (!prior || fighter.kind !== "npc" || fighter.bond === "Summon")
    return fighter;
  const maxHp =
    prior.troop && prior.troop.segments < 4
      ? Math.max(
          1,
          Math.floor((prior.troop.full * (prior.troop.segments - 1)) / 3),
        )
      : fighter.maxHp;
  // Keep deployment, visibility and initiative on the new combat card.
  return {
    ...fighter,
    ...condition.parse(prior),
    maxHp,
    hp: Math.min(prior.hp, maxHp),
    spent: recordedUses(prior, fighter.abilities),
    ...(prior.recharges && {
      recharges: rechargeState(prior, fighter.abilities),
    }),
  };
}

function activeBattle(state: GmState) {
  const b = state.battle;
  if (!b) throw Error("There is no encounter in progress.");
  if (
    b.paused ||
    b.pending ||
    b.suspended?.length ||
    b.fighters.some((f) => f.heroicRecovery)
  )
    throw Error("Resume combat and resolve any interrupts first.");
  return b;
}

export function cancelEncounter(state: GmState): GmState {
  if (activeBattle(state).phase !== "initiative")
    throw Error("Combat has started. Review the outcome instead.");
  return {
    ...state,
    battle: undefined,
    battleSource: undefined,
    original: undefined,
    encounterAnnouncements: [],
  };
}

// GM Core pp. 56, 75–76. Return the four-PC award for an exact
// adjusted budget. Ambiguous and in-between budgets need a GM ruling.
function award(amount: number | undefined, size: number) {
  if (amount === 0) return 0;
  if (amount === undefined || size === 0) return;
  const limits = budget(size);
  const matches = threats.filter((t) => limits[t] === amount);
  if (matches.length > 1) return;
  if (amount <= limits.Trivial) return 0;
  if (size === 4) return amount;
  if (matches.length === 1) return budget(4)[matches[0]];
}

export function characterAward(
  level: number,
  partyLevel: number,
  base: number,
) {
  return level < partyLevel ? 2 * base : base;
}

// Only change the GM record. Existing offers and private histories stay intact.
export function correctAward(
  state: GmState,
  encounter: string,
  xp: number,
  reason: string,
): GmState {
  const { aftermath } = state;
  const index = aftermath.history.findIndex((e) => e.id === encounter);
  if (index < 0) throw Error("Choose a recorded encounter.");
  const entry = aftermath.history[index];
  const corrected = history.parse({
    ...entry,
    xp,
    corrections: [
      ...(entry.corrections ?? []),
      { previous: entry.xp, reason },
    ].slice(-20),
    arrivals: entry.arrivals.map((a) =>
      a.kind === "pc"
        ? { ...a, award: characterAward(a.level, entry.level, xp) }
        : a,
    ),
  });
  return {
    ...state,
    aftermath: {
      ...aftermath,
      history: aftermath.history.with(index, corrected),
    },
  };
}

export function reviewEncounter(
  state: GmState,
  overcome: string[],
  specialties: string[] = [],
  beforeInitiative = false,
) {
  const b = activeBattle(state);
  if ((b.phase === "initiative") !== beforeInitiative)
    throw Error("Confirm initiative or cancel the encounter.");
  const order = new Set(b.order);
  const arrivals = b.fighters.filter(
    (f) =>
      !f.reserve &&
      f.arrival <= b.round &&
      (f.kind === "simple"
        ? f.acted > 0 && f.out
        : beforeInitiative ||
          order.has(f.id) ||
          f.delayed ||
          f.acted > 0 ||
          (!!f.controller && f.bond !== "Summon" && order.has(f.controller))),
  );
  const pcs = arrivals.filter((f) => f.kind === "pc");
  const profile = partyProfile(pcs.map((f) => f.level));
  const level = state.original?.level ?? state.partyLevel ?? profile.level;
  const pwl = state.original?.pwl ?? state.pwl;
  const extra = level === profile.level ? profile.extra : 0;
  const skilled = new Set(specialties);
  for (const id of skilled) {
    if (
      !arrivals.some(
        (f) =>
          f.id === id &&
          f.kind === "npc" &&
          f.side === "opposition" &&
          f.noncombatLevel !== undefined,
      )
    )
      throw Error("Choose a participating opponent with a specialty level.");
  }
  const challenges = new Map(
    arrivals
      .filter((f) => f.side === "opposition" && f.kind !== "pc")
      .map((f) => [
        f.id,
        f.kind !== "npc" && hazardCredited(state, f.id)
          ? 0
          : cost(
              skilled.has(f.id) ? f.noncombatLevel! : f.level,
              level,
              f.kind === "npc"
                ? "creature"
                : f.kind === "simple"
                  ? "simple"
                  : "complex",
              pwl,
            ),
      ]),
  );
  const selected = new Set(overcome);
  let total: number | undefined = 0;
  for (const id of selected) {
    if (!challenges.has(id))
      throw Error("Choose opponents or hazards that joined the encounter.");
    const xp = challenges.get(id);
    if (xp === undefined) total = undefined;
    else if (total !== undefined) total += xp;
  }
  const size = pcs.length + extra;
  return {
    arrivals,
    level,
    pwl,
    count: pcs.length,
    extra,
    challenges,
    cost: total,
    suggested: award(total, size),
  };
}

export function npcDecision(state: GmState, fighter: Combatant) {
  const npc = state.npcs.find((n) => n.id === fighter.id);
  const prior = state.aftermath.roster.find((r) => r.id === fighter.id);
  const dead = fighter.effects.some(
    (e) => e.label.toLowerCase() === "dead" && e.value > 0,
  );
  return {
    id: fighter.id,
    status: dead ? ("Dead" as const) : (prior?.status ?? "Available"),
    morale: prior?.morale ?? "",
    location: (fighter.position || npc?.location || "").slice(0, 100),
    allegiance: npc?.allegiance ?? "",
  };
}

function capture(
  fighter: Combatant,
  status: Aftermath["roster"][number]["status"],
  morale: string,
) {
  const row = record.parse({
    ...fighter,
    status,
    morale,
    abilityKeys: fighter.abilities.map(actionKey),
    abilityPools: fighter.abilities.map((a) => a.pool ?? ""),
  });
  // Review state belongs to one turn. Carry durations, values and sources.
  row.effects = row.effects.filter((e) => e.label.toLowerCase() !== "dead");
  for (const effect of row.effects) {
    delete effect.reviewed;
    delete effect.damageRoll;
    delete effect.damageDone;
  }
  return row;
}

export function finishEncounter(
  state: GmState,
  resolution: Resolution,
): GmState {
  const input = review.parse(resolution);
  const result = reviewEncounter(
    state,
    input.overcome,
    input.specialties,
    input.beforeInitiative,
  );
  const xp = input.xp ?? result.suggested;
  if (xp === undefined) throw Error("Enter a reviewed XP award per character.");
  const b = state.battle!;
  const roster = new Map(state.aftermath.roster.map((r) => [r.id, r]));
  const cards = new Map(state.npcs.map((n) => [n.id, n]));
  const changes = new Map(input.changes.map((c) => [c.id, c]));
  const selected = new Set(input.overcome);
  const arrivals = result.arrivals.map((f) => {
    const details = {
      ...f,
      overcome: selected.has(f.id),
      ...(f.kind === "pc" && {
        award: characterAward(f.level, result.level, xp),
      }),
      cost: result.challenges.get(f.id),
      effects: f.effects
        .map((e) => e.label + " " + e.value)
        .join(", ")
        .slice(0, 500),
    };
    if (f.kind !== "npc") return details;
    const choice = { ...npcDecision(state, f), ...changes.get(f.id) };
    changes.delete(f.id);
    const card = cards.get(f.id);
    if (card && f.bond !== "Summon") {
      const { location, allegiance, status, morale } = choice;
      cards.set(f.id, { ...card, location, allegiance });
      const saved = capture(f, status, morale);
      const elapsed = 10 * (input.exploration + input.recovery);
      if (elapsed) delete saved.regenerationSuppressed;
      if (saved.recharges)
        saved.recharges = saved.recharges.flatMap(({ ability, round }) => {
          const remaining = round - b.round - elapsed;
          if (remaining > 0) return [{ ability, round: 1 + remaining }];
          saved.spent[ability] = 0;
          return [];
        });
      roster.set(f.id, saved);
    }
    return { ...details, ...choice };
  });
  if (changes.size) throw Error("Only change NPCs who arrived.");
  const names = new Map(
    [...state.npcs, ...b.fighters].map((person) => [person.id, person.name]),
  );
  const alerts = state.engagement.signals.flatMap(({ name, sent, cut }) => {
    if (!sent) return cut ? [name + " silenced"] : [];
    const listeners = sent.heard
      .map((id) => names.get(id))
      .filter(Boolean)
      .join(", ");
    const message =
      "R" + sent.round + " · " + name + " heard by " + sent.heard.length;
    return [[message, listeners].filter(Boolean).join(" · ").slice(0, 500)];
  });
  const entry = history.parse({
    ...input,
    id: b.id,
    name: state.scene.name,
    level: result.level,
    pwl: result.pwl,
    seconds: b.seconds,
    cost: result.cost,
    xp,
    arrivals,
    alerts,
    log: b.log.slice(-60).map((line) => line.slice(0, 500)),
  });
  const awards = new Map<string | undefined, Set<string>>();
  for (const f of result.arrivals) {
    if (!selected.has(f.id) || (f.kind !== "simple" && f.kind !== "complex"))
      continue;
    const ref = hazardSource(state, f.id);
    const key = ref?.plan ?? state.activeEncounter;
    const credited = awards.get(key) ?? new Set<string>();
    credited.add(ref?.hazard ?? f.id);
    awards.set(key, credited);
  }
  const credit = (hazards: GmState["hazards"], plan?: string) =>
    hazards.map((h) =>
      awards.get(plan)?.has(h.id) ? { ...h, credited: true } : h,
    );
  const reset = resetEngagement(state.engagement);
  const assigned = new Set([
    ...cards.keys(),
    ...state.hazards.map((h) => h.id),
  ]);
  return {
    ...state,
    battle: undefined,
    battleSource: undefined,
    encounterAnnouncements: [],
    original: undefined,
    latestRosterCheck: undefined,
    // A named plan can be run again. Keep its scene and assignment choices,
    // and clear combat-only alerts after recording them in history.
    scene: state.activeEncounter
      ? state.scene
      : {
          name: "",
          formation: "",
          activities: "",
          terrain: "",
          effects: "",
          objective: "",
          secret: "",
        },
    slots: state.activeEncounter
      ? state.slots
      : state.slots
          .filter(
            (s) =>
              !assigned.has(s.id) ||
              (s.minion && s.minion.bond !== "Summon" && cards.has(s.id)),
          )
          .map(({ awaitingSignal: _signal, ...slot }) => ({
            ...slot,
            round: 1,
            reserve: false,
            exclusive: "",
            reason: "",
          })),
    hazards: credit(state.hazards, state.activeEncounter),
    ...(state.savedEncounters && {
      savedEncounters: state.savedEncounters.map((p) =>
        awards.has(p.id) ? { ...p, hazards: credit(p.hazards, p.id) } : p,
      ),
    }),
    npcs: [...cards.values()],
    engagement: state.activeEncounter
      ? { ...state.engagement, routes: reset.routes, signals: reset.signals }
      : reset,
    aftermath: {
      ...state.aftermath,
      elapsedSeconds:
        state.aftermath.elapsedSeconds +
        b.seconds +
        60 * (input.recovery + input.exploration),
      history: [entry, ...state.aftermath.history].slice(0, 40),
      roster: [...roster.values()].filter((r) => cards.has(r.id)),
    },
  };
}

type RecordChange = Partial<
  Pick<Npc, "name" | "location" | "allegiance" | "notes"> &
    Omit<z.infer<typeof record>, "id" | "abilityKeys">
>;

export function saveNpcRecord(
  state: GmState,
  id: string,
  changes: RecordChange,
): GmState {
  const card = state.npcs.find((n) => n.id === id);
  if (!card) throw Error("Choose an existing NPC.");
  if (state.battle?.fighters.some((f) => f.id === id))
    throw Error(
      "Finish this NPC’s encounter before editing the campaign record.",
    );
  const prior = state.aftermath.roster.find((r) => r.id === id);
  // The library card stores maximum HP. Current HP belongs only to the record.
  const changed = npcSchema.parse({
    ...card,
    name: changes.name ?? card.name,
    location: changes.location ?? card.location,
    allegiance: changes.allegiance ?? card.allegiance,
    notes: changes.notes ?? card.notes,
  });
  const saved = record.parse({
    status: "Available",
    morale: "",
    hp: card.hp,
    ...prior,
    ...(prior?.recharges && { recharges: rechargeState(prior, card.actions) }),
    ...changes,
    spent: changes.spent ?? (prior ? recordedUses(prior, card.actions) : []),
    abilityKeys: card.actions.map(actionKey),
    abilityPools: card.actions.map((a) => a.pool ?? ""),
    id,
  });
  if (saved.hp > card.hp) throw Error("Current HP exceeds maximum HP.");
  const ids = new Set(state.npcs.map((n) => n.id));
  const roster = state.aftermath.roster.filter(
    (r) => r.id !== id && ids.has(r.id),
  );
  return {
    ...state,
    npcs: state.npcs.map((n) => (n === card ? changed : n)),
    aftermath: { ...state.aftermath, roster: [saved, ...roster] },
  };
}

export function restoreNpc(state: GmState, id: string): GmState {
  const card = state.npcs.find((n) => n.id === id);
  return saveNpcRecord(state, id, {
    status: "Available",
    hp: card?.hp,
    tempHp: 0,
    effects: [],
    spent: [],
    ammo: undefined,
    unloaded: undefined,
    recharges: undefined,
    troop: undefined,
    regenerationSuppressed: undefined,
  });
}

export function saveFaction(
  state: GmState,
  update: z.infer<typeof faction>,
): GmState {
  const entry = faction.parse(update);
  const factions = state.aftermath.factions.filter(
    (f) => f.name !== entry.name,
  );
  if (factions.length >= 100)
    throw Error("The campaign already tracks 100 factions.");
  return {
    ...state,
    aftermath: { ...state.aftermath, factions: [entry, ...factions] },
  };
}
