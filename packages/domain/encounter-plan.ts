import { applyHistory, availableNpc } from "./aftermath.ts";
import { hazardCard } from "./hazards.ts";
import { responses, type Contact, type Response } from "./engagement.ts";
import { sortInitiative } from "./initiative.ts";
import {
  combatant,
  combatStat,
  newBattle,
  record,
  type Battle,
  type Combatant,
} from "./battle.ts";
import {
  compositions,
  encounterWaves,
  suggestedPartyLevel,
  type BudgetFoe,
} from "./encounters.ts";
import {
  planSlot,
  type GmState,
  type PartyMember,
  type Slot,
} from "./gm-session.ts";

export function editSlot(state: GmState, id: string, change: Partial<Slot>) {
  const slots = state.slots.filter((s) => s.id !== id);
  slots.push(
    planSlot({ ...state.slots.find((s) => s.id === id), ...change, id }),
  );
  return { ...state, slots };
}

export function removeNpc(state: GmState, id: string) {
  const e = state.engagement;
  if (state.battle?.fighters.some((f) => f.id === id))
    throw Error("Finish this encounter before removing an active NPC.");
  if (state.slots.some((s) => s.minion?.controller === id))
    throw Error("Choose another controller for this NPC’s minions first.");
  if (
    e.groups.some((g) => g.members.includes(id) || g.order.ref === id) ||
    [e.initiator, e.target].includes(id) ||
    e.signals.some((s) => s.sender === id || s.sent?.heard.includes(id)) ||
    e.overrides.some((o) => o.id !== id && o.order.ref === id)
  )
    throw Error("Remove this NPC from Groups and signals first.");
  const next = updateLibrary(
    state,
    state.npcs.filter((n) => n.id !== id),
    state.templates,
    false,
  );
  next.engagement = { ...e, overrides: e.overrides.filter((o) => o.id !== id) };
  next.aftermath = {
    ...next.aftermath,
    roster: next.aftermath.roster.filter((r) => r.id !== id),
  };
  return next;
}

export function updateLibrary(
  state: GmState,
  npcs: GmState["npcs"],
  templates: GmState["templates"],
  includeNew: boolean,
): GmState {
  const prior = new Map(state.npcs.map((n) => [n.id, n.name]));
  const names = new Map(npcs.map((n) => [n.id, n.name]));
  const slots = state.slots.filter((s) => !prior.has(s.id) || names.has(s.id));
  if (includeNew)
    for (const n of npcs)
      if (!prior.has(n.id)) slots.push(planSlot({ id: n.id }));
  // Only an explicit rename follows the individual into an existing fight.
  // The combat card and the original plan are independent snapshots.
  const battle = state.battle && {
    ...state.battle,
    fighters: state.battle.fighters.map((f) => {
      const name = names.get(f.id);
      return f.kind === "npc" && name && prior.get(f.id) !== name
        ? { ...f, name }
        : f;
    }),
  };
  return { ...state, npcs, templates, slots, battle };
}

export function applyResponses(
  state: GmState,
  participants: Response[],
): GmState {
  // A fresh preview replaces linked NPC waves. Attendance and hazards are independent.
  const npcIds = new Set(state.npcs.map((n) => n.id));
  const chosen = new Map(participants.map((p) => [p.id, p]));
  const slots = state.slots.filter(
    (s) => (!npcIds.has(s.id) || s.minion) && !chosen.has(s.id),
  );
  for (const participant of chosen.values()) {
    const previous = state.slots.find((s) => s.id === participant.id);
    slots.push(
      planSlot({
        ...previous,
        exclusive: "",
        awaitingSignal: undefined,
        ...participant,
        absent: false,
      }),
    );
  }
  return { ...state, slots };
}

function conditional(slot?: Slot) {
  return !!(slot?.reserve || slot?.exclusive.trim());
}

export function prepare(
  state: GmState,
  players: PartyMember[],
  startingLevel: number,
) {
  const people: PartyMember[] = [
    ...new Map([...players, ...state.guests].map((p) => [p.id, p])).values(),
  ];
  const slots = new Map(state.slots.map((s) => [s.id, s]));
  const deployable = people.flatMap((p) => {
    const s = slots.get(p.id);
    return s?.absent || s?.awaitingSignal
      ? []
      : [{ ...p, ac: s?.ac ?? p.stats?.ac, round: s?.round ?? 1 }];
  });
  // A possible responder needs a combat card, but cannot provide aid or
  // raise the budget until the GM admits them.
  const battle = state.battle;
  const admitted = new Map(
    battle && battle.phase !== "initiative"
      ? battle.fighters
          .filter((f) => !f.out && (battle.order.includes(f.id) || f.delayed))
          .map((f) => [f.id, f.arrival])
      : [],
  );
  const party = deployable.flatMap((p) => {
    const arrival = admitted.get(p.id);
    if (arrival !== undefined) return [{ ...p, round: arrival }];
    return conditional(slots.get(p.id)) ? [] : [p];
  });
  const suggested = party.length
    ? suggestedPartyLevel(party.map((p) => p.level))
    : startingLevel;
  const level = state.partyLevel ?? suggested;
  const opposition = [
    ...state.npcs.filter((n) => availableNpc(state.aftermath, n.id)),
    ...state.hazards,
  ].flatMap((n) => {
    const s = slots.get(n.id);
    if (s?.minion && "actions" in n) {
      const controller = slots.get(s.minion.controller);
      const leader =
        controller &&
        !controller.minion &&
        !controller.absent &&
        !controller.awaitingSignal &&
        availableNpc(state.aftermath, controller.id) &&
        state.npcs.some((n) => n.id === controller.id)
          ? controller
          : undefined;
      const owner =
        leader ??
        deployable.find(
          (p) => p.id === s.minion!.controller && !p.alreadyFighting,
        );
      if (!owner || s.absent) return [];
      return [
        {
          ...n,
          slot: planSlot({
            ...s,
            side: leader?.side ?? "party",
            round: owner.round,
            awaitingSignal: false,
            reserve: false,
            exclusive: "",
            batch: "",
          }),
        },
      ];
    }
    return s && !s.absent ? [{ ...n, slot: s }] : [];
  });
  const foes: BudgetFoe[] = opposition
    .filter((n) => n.slot.side === "opposition")
    .map((n) => ({
      id: n.id,
      name: n.name,
      level: n.level,
      round: n.slot.round,
      exclusive: n.slot.exclusive,
      reserve: n.slot.reserve,
      kind: "kind" in n ? n.kind : "creature",
      attack: "actions" in n ? n.actions[0]?.attack : undefined,
    }));
  const waves = encounterWaves(
    level,
    party,
    foes,
    state.pwl,
    state.partyLevel === null,
  );
  const last = waves.at(-1)!;
  const remaining =
    last.expected === undefined ? 0 : last.limits[state.target] - last.expected;
  return {
    people,
    deployable: deployable.filter((p) => !p.alreadyFighting),
    party,
    level,
    suggested,
    foes,
    opposition,
    slots,
    waves,
    last,
    suggestedLevel: compositions(level, remaining, state.pwl)[0]?.levels[0],
  };
}
export type Plan = ReturnType<typeof prepare>;

// Share a die only for included NPCs with independent turns. A group name
// can also be in use by an unrelated deployment or another group.
export function initiativeGroups(state: GmState, plan: Plan) {
  if (state.battle) return [];
  const eligible = plan.opposition.filter(
    (n) => "actions" in n && !n.slot.minion,
  );
  return state.engagement.groups.flatMap((group) => {
    const ids = new Set(group.members);
    const members = eligible.filter((n) => ids.has(n.id));
    if (members.length < 2) return [];
    const included = new Set(members.map((n) => n.id));
    const taken = new Set(
      state.slots.filter((s) => !included.has(s.id)).map((s) => s.batch),
    );
    let batch = group.name;
    for (let i = 2; taken.has(batch); i++) batch = group.name + " " + i;
    const current = members[0].slot.batch;
    const shared =
      !!current &&
      !taken.has(current) &&
      members.every((n) => n.slot.batch === current);
    return [
      {
        id: group.id,
        name: group.name,
        members,
        shared,
        batch: shared ? current : batch,
        assign: () => ({
          ...state,
          slots: state.slots.map((s) =>
            included.has(s.id) ? { ...s, batch } : s,
          ),
        }),
      },
    ];
  });
}

function deployment(s: Slot) {
  return {
    position: s.position,
    arrival: s.round,
    reserve: conditional(s),
    exclusive: s.exclusive.trim(),
    batch: s.batch,
  };
}
export function buildBattle(state: GmState, plan: Plan) {
  const fighters: Combatant[] = plan.deployable.map((p) => {
    const s = plan.slots.get(p.id) ?? planSlot({ id: p.id });
    const values = {
      ...p.stats,
      hp: s.hp ?? p.stats?.hp,
      maxHp: s.hp ?? p.stats?.maxHp,
      ac: p.ac,
    };
    return combatant({
      id: p.id,
      level: p.level,
      name: p.name,
      kind: "pc",
      ...deployment(s),
      ...values,
      ...(values.hp !== undefined && {
        hpSource:
          s.hp !== undefined ? ("ruling" as const) : ("shared" as const),
      }),
      unverified: combatStat.options.filter((key) => values[key] === undefined),
    });
  });
  for (const n of plan.opposition) {
    const s = n.slot;
    if (s.awaitingSignal) continue;
    const details =
      "actions" in n
        ? {
            kind: "npc" as const,
            ...s.minion,
            significant: !!s.minion && s.minion.bond !== "Summon",
            traits: n.traits,
            flySpeed: n.flySpeed,
            swimSpeed: n.swimSpeed,
            climbSpeed: n.climbSpeed,
            burrowSpeed: n.burrowSpeed,
            underwaterMarauder: n.underwaterMarauder,
            diehard: n.diehard,
            toughness: n.toughness,
            spellDC: n.spellDC,
            spellAttack: n.spellAttack,
            ammo: n.ammo,
            fastHealing: n.fastHealing,
            shield: n.shield,
            hardness: n.hardness,
            regeneration: n.regeneration,
            deactivatedBy: n.deactivatedBy,
            noncombatLevel: n.noncombatLevel,
            specialty: n.specialty,
            ac: n.ac,
            perception: n.perception,
            speed: n.speed,
            fortitude: n.fortitude,
            reflex: n.reflex,
            will: n.will,
            immunities: n.immunities,
            resistances: n.resistances,
            weaknesses: n.weaknesses,
            skills: n.skills,
            abilities: n.actions,
            maxHp: n.hp,
            ...(/(?:^|[,;\n])\s*troop\s*(?:$|[,;\n])/i.test(n.traits) && {
              troop: { full: n.hp, segments: 4 },
            }),
            hp: n.hp,
            notes: [
              n.alignment && "Alignment · " + n.alignment,
              n.motive && "Motive · " + n.motive,
              n.traits,
              n.size,
              n.senses,
              n.goal,
              n.opening,
              n.orders,
              n.surrender,
              s.reason,
              n.notes,
            ]
              .filter(Boolean)
              .join(" · ")
              .slice(0, 5000),
            position: s.position || n.location,
          }
        : hazardCard(n);
    fighters.push(
      applyHistory(
        state.aftermath,
        combatant({
          id: n.id,
          name: n.name,
          level: n.level,
          side: s.side,
          ...deployment(s),
          ...details,
        }),
      ),
    );
  }
  // If the caster did not return, keep a duration review on the
  // recipient's turn. A departed source cannot Sustain across encounters.
  const ids = new Set(fighters.map((f) => f.id));
  for (const f of fighters)
    f.effects = f.effects.filter((e) => {
      if (!e.source || ids.has(e.source)) return true;
      if (e.timing === "sustain") return false;
      delete e.source;
      return true;
    });
  if (!state.battle) {
    const battle = newBattle(fighters);
    const { objective, secret, countdown } = state.scene;
    return { ...battle, objective, secret, countdown };
  }
  const next = structuredClone(state.battle);
  const previous = new Map(next.fighters.map((f) => [f.id, f]));
  // Update deployment settings for uncommitted cards while keeping their
  // visibility, rulings, effects, and any initiative already rolled.
  function replan(f: Combatant) {
    const old = previous.get(f.id);
    if (!old) return f;
    if (old.hazardResult) return old;
    if (old.controller !== f.controller || old.bond !== f.bond)
      return { ...f, visibility: old.visibility, alias: old.alias };
    old.arrival = f.arrival;
    old.side = f.side;
    old.batch = f.batch;
    old.reserve = f.reserve;
    old.exclusive = f.exclusive;
    delete old.scheduled;
    return old;
  }
  if (next.phase === "initiative") {
    next.fighters = fighters.map(replan);
    return sortInitiative(next);
  }
  // Keep the original objects, including delayed turns and any turn already taken.
  const committed = new Set(next.order);
  for (const f of next.fighters)
    if (f.acted || f.delayed || f.out) committed.add(f.id);
  for (const f of next.fighters)
    if (f.controller && committed.has(f.id)) committed.add(f.controller);
  for (const f of next.fighters)
    if (f.controller && committed.has(f.controller)) committed.add(f.id);
  next.fighters = next.fighters.filter((f) => committed.has(f.id));
  for (const planned of fighters)
    if (!committed.has(planned.id)) {
      const f = replan(planned);
      f.arrival = Math.max(next.round, f.arrival);
      if (f.controller) {
        next.fighters.push(f);
        continue;
      }
      if (!f.reserve) f.scheduled = true;
      f.reserve = true;
      next.fighters.push(f);
    }
  record(next, "Rechecked reinforcements and routes");
  return next;
}

export function currentThreat(
  b: Battle,
  level: number,
  pwl: boolean,
  autoLevel = false,
) {
  const present = b.fighters
    .filter(
      (f) =>
        !f.out &&
        (b.order.includes(f.id) ||
          f.delayed ||
          (f.controller &&
            f.side === "opposition" &&
            (f.bond !== "Summon" || f.acted) &&
            b.order.includes(f.controller))),
    )
    .map((f) => ({ ...f, round: 1 }));
  const pcs = present.filter((f) => f.kind === "pc");
  const foes = present
    .filter((f) => f.side === "opposition")
    .map((f) => ({
      ...f,
      kind:
        f.kind === "simple" || f.kind === "complex"
          ? f.kind
          : ("creature" as const),
      exclusive: "",
      reserve: false,
    }));
  return encounterWaves(level, pcs, foes, pwl, autoLevel)[0];
}

export function trackDetection(
  battle: Battle,
  observer: string,
  target: string,
  state: Battle["detection"][number]["state"],
): Battle {
  const detection = battle.detection.filter(
    (d) => d.observer !== observer || d.target !== target,
  );
  detection.push({ observer, target, state });
  return { ...battle, detection };
}

export function engagementPlan(
  state: GmState,
  players: PartyMember[],
  startingLevel: number,
) {
  const plan = prepare(state, players, startingLevel);
  const candidates: Contact[] = [
    ...plan.people.map((p) => ({
      id: p.id,
      name: p.name,
      location: plan.slots.get(p.id)?.position ?? "",
      pc: true,
    })),
    ...state.npcs
      .filter(
        (n) =>
          availableNpc(state.aftermath, n.id) && !plan.slots.get(n.id)?.minion,
      )
      .map((n) => ({
        id: n.id,
        name: n.name,
        location: n.location,
        pc: false,
      })),
  ];
  const battle = state.battle;
  const contacts: Contact[] = candidates.flatMap((person) => {
    const active = battle?.fighters.find((f) => f.id === person.id);
    if (active?.out) return [];
    if (
      active &&
      battle &&
      battle.phase !== "initiative" &&
      (battle.order.includes(person.id) || active.delayed)
    ) {
      return [{ ...person, arrived: active.arrival }];
    }
    return [person];
  });
  const round = state.battle?.round ?? 1;
  const projected = applyResponses(
    state,
    responses(state.engagement, contacts, round),
  );
  return {
    contacts,
    round,
    projected,
    preview: prepare(projected, players, startingLevel),
  };
}

export function beginEncounter(state: GmState, plan: Plan): GmState {
  const battle = buildBattle(state, plan);
  const original = state.battle
    ? state.original
    : {
        level: plan.level,
        pwl: state.pwl,
        expected: plan.last.expected,
        worst: plan.last.worst,
        participants: [
          ...plan.deployable.map(({ id, name, level, round }) => ({
            id,
            name,
            level,
            round,
            reserve: conditional(plan.slots.get(id)),
            side: "party" as const,
          })),
          ...plan.opposition.map(({ id, name, level, slot }) => ({
            id,
            name,
            level,
            round: slot.round,
            reserve: conditional(slot),
            side: slot.side,
          })),
        ],
      };
  return { ...state, battle, original };
}

// Before merging a second fight include anyone already taking turns, even
// when they no longer appear on the new deployment list.
export function mergeThreat(state: GmState, plan: Plan) {
  const battle = state.battle;
  if (!battle || battle.phase === "initiative") return;
  const existing = battle.fighters.filter(
    (f) => battle.order.includes(f.id) || f.delayed || f.out,
  );
  const actual = new Set(existing.map((f) => f.id));
  const pcs = plan.party.filter((f) => !actual.has(f.id) && !f.alreadyFighting);
  const foes = plan.foes.filter((f) => !actual.has(f.id));
  for (const f of existing) {
    if (f.out) continue;
    const { name, id, level, ac } = f;
    if (f.kind === "pc") pcs.push({ id, name, level, round: 1, ac });
    else if (f.side === "opposition")
      foes.push({
        id,
        name,
        level,
        round: 1,
        reserve: false,
        kind: f.kind === "npc" ? "creature" : f.kind,
      });
  }
  return encounterWaves(
    plan.level,
    pcs,
    foes,
    state.pwl,
    state.partyLevel === null,
  ).at(-1);
}
