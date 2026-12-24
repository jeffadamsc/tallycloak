import { beginEncounter, prepare, type Plan } from "./encounter-plan.ts";
import {
  encounterBytes,
  maxEncounterBytes,
  type GmState,
  type PartyMember,
  type Slot,
} from "./gm-session.ts";

type Member = { id: string; name: string };
export type CombatChoice = Member & {
  level: number;
  kind: "pc" | "npc" | "simple" | "complex";
  slot?: Slot;
  minions: Member[];
};

export function combatRoster(state: GmState, plan: Plan) {
  const entries: CombatChoice[] = plan.deployable.map(
    ({ id, name, level }) => ({
      id,
      name,
      level,
      kind: "pc",
      slot: plan.slots.get(id),
      minions: [],
    }),
  );
  for (const n of plan.opposition) {
    if (n.slot.awaitingSignal || n.slot.minion) continue;
    entries.push({
      id: n.id,
      name: n.name,
      level: n.level,
      kind: "actions" in n ? "npc" : n.kind,
      slot: n.slot,
      minions: [],
    });
  }

  // Dragging a companion from the roster picks its controller's turn.
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  for (const { id, name, slot } of plan.opposition) {
    if (!slot.minion) continue;
    const leader = byId.get(slot.minion.controller);
    if (leader) {
      leader.minions.push({ id, name });
      byId.set(id, leader);
    }
  }

  const batches = new Map<string, string[]>();
  for (const { id, kind, slot } of entries) {
    if (kind !== "npc" || !slot?.batch) continue;
    const members = batches.get(slot.batch) ?? [];
    members.push(id);
    batches.set(slot.batch, members);
  }
  // Both engagement groups and shared initiative rolls are shortcuts.
  // Never change the GM's roll assignments by selecting a group.
  const groups: (Member & { members: CombatChoice[] })[] = [];
  function addGroup(id: string, name: string, ids: string[]) {
    const members = new Set<CombatChoice>();
    for (const key of ids) {
      const entry = byId.get(key);
      if (entry) members.add(entry);
    }
    if (
      members.size < 2 ||
      groups.some(
        (g) =>
          g.name === name &&
          g.members.length === members.size &&
          g.members.every((m) => members.has(m)),
      )
    )
      return;
    groups.push({ id, name, members: [...members] });
  }
  for (const group of state.engagement.groups)
    addGroup("group-" + group.id, group.name, group.members);
  for (const [name, ids] of batches) addGroup("roll-" + name, name, ids);
  return { entries, groups, byId };
}

export function combatPlan(
  state: GmState,
  players: PartyMember[],
  startingLevel: number,
  selected: CombatChoice[],
) {
  const ids = new Set(
    selected.flatMap(({ id, minions }) => [id, ...minions.map((m) => m.id)]),
  );
  const included = (member: Member) => ids.has(member.id);
  // Recalculate the party level and wave budgets for this fight only.
  // PCs can attend by default even without explicit slots.
  return prepare(
    {
      ...state,
      guests: state.guests.filter(included),
      npcs: state.npcs.filter(included),
      hazards: state.hazards.filter(included),
    },
    players.filter((p) => included(p) && !p.alreadyFighting),
    startingLevel,
  );
}

export function beginStagedCombat(state: GmState, plan: Plan) {
  if (state.battle) throw Error("Resume combat to continue this encounter.");
  const count = plan.deployable.length + plan.opposition.length;
  if (!count) throw Error("Choose at least one combatant.");
  if (count > 500) throw Error("Choose at most 500 combatants.");
  const next = beginEncounter(state, plan);
  if (encounterBytes(next) > maxEncounterBytes)
    throw Error(
      "This fight exceeds 3 MiB. Choose fewer combatants or remove unused cards.",
    );
  return next;
}
