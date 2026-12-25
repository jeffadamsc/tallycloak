import { encounterLimit, encounterSchema, type GmState } from "./gm-session.ts";

type SavedEncounter = NonNullable<GmState["savedEncounters"]>[number];

function editable(state: GmState) {
  if (state.battle)
    throw Error("Finish or cancel the current encounter first.");
}

function title(name: string) {
  const value = name.trim();
  if (!value || value.length > 500)
    throw Error("Enter an encounter name of 1 to 500 characters.");
  return value;
}

// A pre-upgrade session can have a working plan without an ID. A campaign
// containing only library cards, guests or history has no encounter yet.
function current(state: GmState) {
  const e = state.engagement;
  if (
    !state.activeEncounter &&
    !state.battle &&
    !state.slots.length &&
    !state.hazards.length &&
    !Object.values(state.scene).some(Boolean) &&
    state.partyLevel === null &&
    state.target === "Moderate" &&
    !state.pwl &&
    !e.initiator &&
    !e.target &&
    !e.group &&
    e.linked &&
    e.start === 1 &&
    !e.groups.length &&
    !e.routes.length &&
    !e.signals.length &&
    !e.overrides.length &&
    !e.templates.length
  )
    return;
  return {
    id: state.activeEncounter ?? "draft",
    name: state.scene.name.trim() || "Untitled encounter",
    active: true,
    slots: state.slots,
    hazards: state.hazards,
  };
}

export function listEncounters(state: GmState) {
  const active = current(state);
  const others = (state.savedEncounters ?? []).map(
    ({ id, scene, slots, hazards }) => ({
      id,
      name: scene.name,
      active: false,
      slots,
      hazards,
    }),
  );
  return active ? [active, ...others] : others;
}

function storeCurrent(state: GmState, others: SavedEncounter[]) {
  const active = current(state);
  if (!active) return others;
  if (others.length >= encounterLimit - 1)
    throw Error(
      "The campaign can hold up to " + encounterLimit + " encounters.",
    );
  const plan = encounterSchema.parse(state);
  plan.scene.name = active.name;
  return [{ ...plan, id: active.id }, ...others];
}

function activate(
  state: GmState,
  plan: SavedEncounter | undefined,
  others: SavedEncounter[],
): GmState {
  return {
    ...state,
    ...encounterSchema.parse(plan ?? {}),
    activeEncounter: plan?.id,
    mapSetupId: plan?.mapSetupId,
    latestRosterCheck: plan?.latestRosterCheck,
    savedEncounters: others.length ? others : undefined,
    original: undefined,
    encounterAnnouncements: [],
  };
}

function add(state: GmState, name: string, copy: boolean) {
  editable(state);
  if (copy && !current(state)) throw Error("Choose an encounter to copy.");
  const plan = encounterSchema.parse(copy ? state : {});
  plan.scene.name = title(name);
  delete plan.latestRosterCheck;
  return activate(
    state,
    { ...plan, id: crypto.randomUUID() },
    storeCurrent(state, state.savedEncounters ?? []),
  );
}

export function createEncounter(state: GmState, name: string) {
  return add(state, name, false);
}

export function copyEncounter(state: GmState, name: string) {
  return add(state, name, true);
}

export function renameEncounter(state: GmState, name: string): GmState {
  editable(state);
  return {
    ...state,
    activeEncounter: current(state)?.id ?? crypto.randomUUID(),
    scene: { ...state.scene, name: title(name) },
  };
}

export function selectEncounter(state: GmState, id: string): GmState {
  editable(state);
  if (current(state)?.id === id) return state;
  const others = state.savedEncounters ?? [];
  const selected = others.find((plan) => plan.id === id);
  if (!selected) throw Error("Choose an existing encounter.");
  return activate(
    state,
    selected,
    storeCurrent(
      state,
      others.filter((plan) => plan.id !== id),
    ),
  );
}

export function removeEncounter(state: GmState, id: string): GmState {
  editable(state);
  const others = state.savedEncounters ?? [];
  if (current(state)?.id === id)
    return activate(state, others[0], others.slice(1));
  const remaining = others.filter((plan) => plan.id !== id);
  if (remaining.length === others.length)
    throw Error("Choose an existing encounter.");
  return {
    ...state,
    savedEncounters: remaining.length ? remaining : undefined,
  };
}

// Reconcile planning references only. A departed player's combat card and
// historical appearances stay bound to their original, now retired seat.
export function retainParticipants(
  state: GmState,
  keep: (id: string) => boolean,
): GmState {
  function filter(plan: Pick<GmState, "slots" | "hazards" | "engagement">) {
    const e = plan.engagement;
    const hazards = new Set(plan.hazards.map((h) => h.id));
    const slots = plan.slots
      .filter((slot) => keep(slot.id) || hazards.has(slot.id))
      .map((slot) =>
        slot.minion && !keep(slot.minion.controller)
          ? { ...slot, absent: true, minion: undefined }
          : slot,
      );
    function order(rule: (typeof e.groups)[number]["order"]) {
      return rule.kind === "ally" && !keep(rule.ref)
        ? { ...rule, kind: "none" as const, ref: "" }
        : rule;
    }
    const engagement = {
      ...e,
      initiator: keep(e.initiator) ? e.initiator : "",
      target: keep(e.target) ? e.target : "",
      groups: e.groups.map((g) => ({
        ...g,
        members: g.members.filter(keep),
        order: order(g.order),
      })),
      overrides: e.overrides
        .filter((o) => keep(o.id))
        .map((o) => ({ ...o, order: order(o.order) })),
      signals: e.signals.map((signal) => ({
        ...signal,
        ...(signal.sender && !keep(signal.sender) && { sender: "", cut: true }),
        ...(signal.sent && {
          sent: { ...signal.sent, heard: signal.sent.heard.filter(keep) },
        }),
      })),
    };
    return { slots, engagement };
  }
  return {
    ...state,
    ...filter(state),
    savedEncounters: state.savedEncounters?.map((plan) => ({
      ...plan,
      ...filter(plan),
    })),
  };
}

export function removeParticipants(state: GmState, ids: Set<string>): GmState {
  if (!ids.size) return state;
  if (state.battle?.fighters.some((f) => ids.has(f.id)))
    throw Error("Finish this encounter before removing an active participant.");
  for (const plan of [state, ...(state.savedEncounters ?? [])]) {
    const e = plan.engagement;
    const name = plan.scene.name || "this encounter";
    if (plan.slots.some((s) => s.minion && ids.has(s.minion.controller)))
      throw Error("Choose another minion controller in " + name + " first.");
    if (
      e.groups.some(
        (g) => g.members.some((id) => ids.has(id)) || ids.has(g.order.ref),
      ) ||
      ids.has(e.initiator) ||
      ids.has(e.target) ||
      e.signals.some(
        (s) => ids.has(s.sender) || s.sent?.heard.some((id) => ids.has(id)),
      ) ||
      e.overrides.some((o) => !ids.has(o.id) && ids.has(o.order.ref))
    )
      throw Error(
        "Remove this participant from Groups and signals in " +
          name +
          " first.",
      );
  }
  return retainParticipants(state, (id) => !ids.has(id));
}

export function removeGuest(state: GmState, id: string): GmState {
  if (!state.guests.some((guest) => guest.id === id))
    throw Error("Choose an existing guest.");
  return {
    ...removeParticipants(state, new Set([id])),
    guests: state.guests.filter((guest) => guest.id !== id),
  };
}
