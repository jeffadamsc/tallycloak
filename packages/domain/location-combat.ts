import type { GmState, Slot, PartyMember } from "./gm-session.ts";
import type { MapInstance } from "./maps.ts";
import { prepare, beginEncounter } from "./encounter-plan.ts";
import {
  beginStagedCombat,
  combatRoster,
  combatPlan,
} from "./combat-staging.ts";
import { namedPlan } from "./encounter-map.ts";
export { hazardSource } from "./encounter-map.ts";

type Origin = NonNullable<GmState["battleSource"]>["participants"][number];

// Keep frozen assignments separate from the editable book. Only the initiative
// result and its source identifiers go into the GM snapshot.
export function locationLineup(
  state: GmState,
  location: MapInstance,
  party: PartyMember[],
  level: number,
) {
  const initiating = state.activeEncounter;
  const active = location.occurrences.filter((o) => o.status === "active");
  const previous = state.battleSource;
  const primary = active.find((o) => o.plan === initiating);
  if (
    !initiating ||
    (state.battle
      ? previous?.instance !== location.id || previous.plan !== initiating
      : !primary)
  )
    throw Error("Choose an active encounter at the original location.");
  const existing = new Set(state.battle?.fighters.map((f) => f.id));
  const sources = new Map<string, Origin>();
  const slots: Slot[] = [],
    hazards: GmState["hazards"] = [],
    groups: GmState["engagement"]["groups"] = [];
  const occupied = new Set([
    ...existing,
    ...party.map((p) => p.id),
    ...state.guests.map((p) => p.id),
    ...state.npcs.map((n) => n.id),
  ]);
  const leaders = new Map(
    active.flatMap((o) => o.leads.map((key) => [key, o] as const)),
  );
  for (const p of [...party, ...state.guests]) {
    const from = leaders.get(p.id) ?? primary;
    if (!from) continue;
    sources.set(p.id, { fighter: p.id, participant: p.id, plan: from.plan });
  }
  // The book cannot be renamed or reordered while a fight is in progress.
  const book = [initiating, ...(state.savedEncounters ?? []).map((p) => p.id)];
  for (const o of active) {
    const plan = namedPlan(state, o.plan);
    // A bank may have two groups called "Sentries". Give each roll and
    // alternative its own stable key, including long or identical names.
    const names = [...new Set(o.slots.flatMap((s) => [s.batch, s.exclusive]))];
    const scope = (name: string) =>
      name.trim()
        ? o.name.slice(0, 50) +
          " · " +
          name.slice(0, 420) +
          " (" +
          (book.indexOf(o.plan) + 1) +
          "." +
          (names.indexOf(name) + 1) +
          ")"
        : "";
    const local = new Map<string, string>();
    for (const s of o.slots) {
      const hazard = o.hazards.findIndex((h) => h.id === s.id);
      let id = s.id;
      if (hazard !== -1) {
        const item = o.hazards[hazard];
        if (!plan.hazards.some((h) => h.id === item.id)) continue;
        const retained = previous?.participants.find(
          (p) => p.plan === o.plan && p.participant === s.id,
        );
        if (retained) continue;
        const stem = "hazard-" + o.plan.slice(0, 76) + "-" + hazard;
        id = stem;
        for (let i = 1; occupied.has(id); i++) id = stem + "-" + i;
        occupied.add(id);
        hazards.push({ ...item, id });
      } else if ((leaders.get(id) ?? primary) !== o) continue;
      local.set(s.id, id);
      sources.set(id, { fighter: id, plan: o.plan, participant: s.id });
      slots.push({
        ...s,
        id,
        batch: scope(s.batch),
        exclusive: scope(s.exclusive),
      });
    }
    for (const g of o.engagement.groups) {
      const members = g.members.flatMap((k) =>
        local.has(k) ? [local.get(k)!] : [],
      );
      groups.push({
        ...g,
        id: JSON.stringify([o.plan, g.id]),
        name: o.name + " · " + g.name,
        members,
      });
    }
  }
  const include = (p: { id: string }) =>
    sources.has(p.id) && !existing.has(p.id);
  const players = party.filter(include);
  const view: GmState = {
    ...state,
    slots,
    hazards,
    npcs: state.npcs.filter(include),
    guests: state.guests.filter(include),
    engagement: { ...state.engagement, groups },
  };
  const plan = prepare(view, players, level);
  return { state: view, players, plan, sources, initiating };
}

export function locationRoster(
  state: GmState,
  location: MapInstance,
  party: PartyMember[],
  level: number,
) {
  const view = locationLineup(state, location, party, level);
  return combatRoster(view.state, view.plan);
}
export function stageLocation(
  state: GmState,
  location: MapInstance,
  party: PartyMember[],
  level: number,
  selected: string[],
): GmState {
  if (state.battle?.paused || state.battle?.pending)
    throw Error("Resume combat and resolve pending actions first.");
  const view = locationLineup(state, location, party, level);
  const { byId } = combatRoster(view.state, view.plan);
  const chosen = [...new Set(selected)].map((id) => {
    const entry = byId.get(id);
    if (!entry || entry.id !== id)
      throw Error("Choose available combatants at this location.");
    return entry;
  });
  if (!chosen.length) throw Error("Choose at least one combatant.");
  const plan = combatPlan(view.state, view.players, level, chosen);
  const next = state.battle
    ? beginEncounter(state, plan)
    : beginStagedCombat(state, plan);
  const origins = new Map(
    state.battleSource?.participants.map((p) => [p.fighter, p]),
  );
  const participants = next.battle!.fighters.map(
    (f) => origins.get(f.id) ?? view.sources.get(f.id)!,
  );
  for (const f of next.battle!.fighters) {
    if (f.kind !== "npc" || origins.has(f.id)) continue;
    const assignment = location.occurrences.find(
      (o) => o.plan === view.sources.get(f.id)?.plan && o.status === "active",
    );
    const alias = assignment?.setup.placements.find(
      (p) => p.kind === "npc" && p.participant === f.id,
    )?.alias;
    if (alias) f.alias = alias;
  }
  if (participants.length > 500) throw Error("Choose at most 500 combatants.");
  return {
    ...next,
    battleSource: {
      plan: view.initiating,
      instance: location.id,
      participants,
    },
  };
}
