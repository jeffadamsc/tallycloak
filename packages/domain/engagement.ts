import { z } from "zod";
import { createNpc, npcSchema, type Npc } from "./npcs.ts";

export type Contact = {
  id: string;
  name: string;
  location: string;
  pc: boolean;
  arrived?: number;
};
export type Response = {
  id: string;
  round: number;
  reason: string;
  reserve: boolean;
  exclusive?: string;
  awaitingSignal?: boolean;
};

const short = z.string().trim().max(100);
const id = short.min(1);
const turn = z.number().int().min(1).max(9999);
const delay = z.number().int().min(0).max(999);
const members = z
  .array(id)
  .max(600)
  .refine((ids) => new Set(ids).size === ids.length, "Repeated member.");
function distinct(items: { id: string }[]) {
  return new Set(items.map((item) => item.id)).size === items.length;
}
export const orderSchema = z.object({
  kind: z
    .enum([
      "none",
      "join",
      "sight",
      "noise",
      "ally",
      "signal",
      "hold",
      "flee",
      "negotiate",
      "neutral",
    ])
    .default("none"),
  ref: short.default(""),
  delay: delay.default(0),
  perception: z.enum(["clear", "check", "missed"]).default("clear"),
  exclusive: short.default(""),
  note: z.string().trim().max(240).default(""),
});
export type Order = z.infer<typeof orderSchema>;
const overrides = z
  .array(z.object({ id, order: orderSchema }))
  .max(600)
  .refine(distinct);
const group = z.object({
  id,
  name: id,
  members,
  order: orderSchema.default({}),
});
const template = group.omit({ members: true }).extend({
  npcs: z.array(npcSchema).min(1).max(500).refine(distinct),
  overrides: overrides.default([]),
});
const route = z.object({
  from: id,
  to: id,
  sound: z.boolean().default(false),
  sight: z.boolean().default(false),
  open: z.boolean().default(true),
  opened: turn.optional(),
  rounds: delay.default(1),
});
const signal = z.object({
  id,
  name: id,
  sender: short.default(""),
  cut: z.boolean().default(false),
  sent: z.object({ round: turn, heard: members }).optional(),
});
export const engagementSchema = z.object({
  initiator: short.default(""),
  target: short.default(""),
  group: short.default(""),
  linked: z.boolean().default(true),
  start: turn.default(1),
  groups: z.array(group).max(100).refine(distinct).default([]),
  templates: z.array(template).max(100).refine(distinct).default([]),
  routes: z.array(route).max(200).default([]),
  signals: z.array(signal).max(100).refine(distinct).default([]),
  overrides: overrides.default([]),
});
export type Engagement = z.infer<typeof engagementSchema>;
type Signal = Engagement["signals"][number];

export function resetEngagement(value: Engagement): Engagement {
  return {
    ...value,
    initiator: "",
    target: "",
    group: "",
    linked: true,
    start: 1,
    routes: value.routes.map(({ opened: _opened, ...route }) => route),
    signals: value.signals.map(({ id, name, sender }) => ({
      id,
      name,
      sender,
      cut: false,
    })),
  };
}

function scene(state: Engagement, people: Contact[]) {
  const ids = state.groups.find((g) => g.id === state.group)?.members ?? [];
  const first =
    people.find((p) => p.id === state.target) ??
    people.find((p) => ids.includes(p.id)) ??
    people.find((p) => p.id === state.initiator);
  const place = first?.location;
  // Sight and sound use a direct connection. Only movement can go around corners.
  const visible = new Set([place]),
    audible = new Set([place]);
  for (const r of state.routes) {
    if (r.from !== place && r.to !== place) continue;
    const other = r.from === place ? r.to : r.from;
    if (r.sight) visible.add(other);
    if (r.sound) audible.add(other);
  }
  // Find the earliest arrival over all open routes. A reopened door can
  // require waiting, so a longer detour can still get there sooner.
  function arrival(location: string, departure: number) {
    if (location === place) return departure;
    const times = new Map([[location, departure]]);
    for (let i = 0; i < state.routes.length; i++) {
      let changed = false;
      for (const r of state.routes) {
        if (!r.open) continue;
        const a = times.get(r.from) ?? Infinity;
        const b = times.get(r.to) ?? Infinity;

        const to = a < b ? r.to : r.from;
        const next = Math.max(Math.min(a, b), r.opened ?? 1) + r.rounds;
        if (next < Math.max(a, b)) {
          times.set(to, next);
          changed = true;
        }
      }
      if (!changed) break;
    }
    return times.get(place!);
  }
  return { first, ids, visible, audible, arrival };
}

export function canRaise(
  signal: Signal,
  participants: Response[],
  round: number,
) {
  return (
    !signal.sent &&
    !signal.cut &&
    participants.some(
      (p) =>
        (!signal.sender || p.id === signal.sender) &&
        !p.reserve &&
        !p.exclusive &&
        p.round <= round,
    )
  );
}

export function raiseSignal(
  state: Engagement,
  people: Contact[],
  id: string,
  round: number,
): Engagement {
  const selected = state.signals.find((s) => s.id === id);
  if (!selected || !canRaise(selected, responses(state, people, round), round))
    throw Error(
      "Wait for the sender to join before raising an available signal.",
    );
  // Preserve who heard this warning even if the source, listeners or doors move.
  const { audible } = scene(state, people);
  const heard = [
    ...new Set(people.filter((p) => audible.has(p.location)).map((p) => p.id)),
  ];
  return {
    ...state,
    signals: state.signals.map((s) =>
      s === selected ? { ...s, sent: { round, heard } } : s,
    ),
  };
}

type Row = {
  person: Contact;
  status:
    | "Fighting now"
    | "Approaching"
    | "Alerted"
    | "Unaware"
    | "Staying out";
  reason: string;
  response?: Response;
};
const staying = {
  hold: "Hold post",
  flee: "Flee",
  negotiate: "Negotiate",
  neutral: "Remain neutral",
};
const priority = (a: Response, b: Response) =>
  Number(a.reserve) - Number(b.reserve) ||
  a.round - b.round ||
  Number(!!a.awaitingSignal) - Number(!!b.awaitingSignal);

export function preview(
  state: Engagement,
  people: Contact[],
  round: number,
): Row[] {
  const { first, ids, visible, audible, arrival } = scene(state, people);
  const roster = new Map(people.map((person) => [person.id, person]));
  const rows: Row[] = [];
  const pending = new Map<string, Response>();
  const resolved = new Map<string, Response>();
  const waiting = new Map<string, ((source: Response) => void)[]>();
  const signals = new Map(state.signals.map((s) => [s.id, s]));

  for (const person of roster.values()) {
    const { id, location } = person;
    const row: Row = {
      person,
      status: "Unaware",
      reason: "No warning reaches this post.",
    };
    rows.push(row);
    if (person.arrived !== undefined) {
      pending.set(id, {
        id,
        round: person.arrived,
        reserve: false,
        reason: "Already in combat",
      });
      continue;
    }
    if (!first) continue;
    if (id === state.initiator || id === state.target || ids.includes(id)) {
      const reason =
        id === state.initiator
          ? "Initiated the conflict"
          : id === state.target
            ? "Targeted directly"
            : "Engaged with the group";
      pending.set(id, { id, round: state.start, reserve: false, reason });
      continue;
    }
    if (!state.linked) {
      row.status = "Staying out";
      row.reason = "Isolated engagement";
      continue;
    }
    const sees = visible.has(location),
      hears = audible.has(location);
    if (sees || hears) {
      row.status = "Alerted";
      row.reason = person.pc
        ? "Ask the player how to respond."
        : sees
          ? "Can see the confrontation."
          : "Hears trouble. The attacker might still be hidden.";
    }
    const individual = state.overrides.find((o) => o.id === id);
    const orders = individual
      ? [individual.order]
      : person.pc
        ? []
        : state.groups
            .filter((g) => g.members.includes(id))
            .map((g) => g.order);
    for (const rule of orders) {
      const { kind, ref, perception, note } = rule;
      if (kind === "none") continue;
      if (kind in staying) {
        row.status = "Staying out";
        row.reason = [staying[kind as keyof typeof staying], note]
          .filter(Boolean)
          .join(" · ");
        continue;
      }
      if (perception === "missed") {
        row.status = "Unaware";
        row.reason = "Missed the warning";
        continue;
      }
      const respond = (
        cause: string,
        when: number,
        condition: { reserve?: boolean; awaitingSignal?: boolean } = {},
      ) => {
        if (resolved.has(id)) return;
        const at = arrival(location, when + rule.delay);
        if (at === undefined || at > 9999) {
          row.status = "Alerted";
          row.reason =
            cause +
            (at === undefined
              ? " · Route blocked, waiting"
              : " · Arrival beyond round 9999");
          return;
        }
        const reason = [
          cause,
          perception === "check" ? "GM perception check" : "",
          note,
        ]
          .filter(Boolean)
          .join(" · ");
        const candidate: Response = {
          id,
          round: at,
          reason,
          reserve:
            !!condition.reserve ||
            !!condition.awaitingSignal ||
            perception === "check" ||
            !!rule.exclusive,
          ...(condition.awaitingSignal && { awaitingSignal: true }),
          ...(rule.exclusive && { exclusive: rule.exclusive }),
        };
        const previous = pending.get(id);
        if (!previous || priority(candidate, previous) < 0)
          pending.set(id, candidate);
      };
      const follow = (source: string, notify: (source: Response) => void) => {
        const list = waiting.get(source) ?? [];
        list.push(notify);
        waiting.set(source, list);
      };
      if (kind === "join") respond("Ordered to join", state.start);
      if (kind === "sight" && sees)
        respond("Can see the confrontation", state.start);
      if (kind === "noise" && hears)
        respond("Investigating noise", state.start);
      if (kind === "ally" && sees)
        follow(ref, (ally) =>
          respond("Defend " + roster.get(ref)!.name, ally.round, ally),
        );
      if (kind === "signal") {
        const alarm = signals.get(ref);
        if (!alarm) {
          row.reason = "Signal missing. Choose another warning.";
          continue;
        }
        if (alarm.sent) {
          if (alarm.sent.heard.includes(id))
            respond(alarm.name + " heard", alarm.sent.round);
          else row.reason = alarm.name + " was not heard at this post.";
        } else if (alarm.cut) {
          row.reason = alarm.name + " was silenced.";
        } else if (hears) {
          const possible = (at: number) =>
            respond("If " + alarm.name + " sounds", Math.max(round, at), {
              awaitingSignal: true,
            });
          if (alarm.sender) {
            const sender = roster.get(alarm.sender);
            row.reason = sender
              ? alarm.name + " needs " + sender.name + " at the scene."
              : "Sender missing.";
            follow(alarm.sender, (sender) => possible(sender.round));
          } else possible(state.start);
        }
      }
    }
  }
  // Resolve firm responses first, then possibilities. Each person can release
  // dependent calls once, so circular chains never invent a starting signal.
  while (pending.size) {
    let next: Response | undefined;
    for (const candidate of pending.values())
      if (!next || priority(candidate, next) < 0) next = candidate;
    const selected = next!;
    pending.delete(selected.id);
    resolved.set(selected.id, selected);
    for (const notify of waiting.get(selected.id) ?? []) notify(selected);
  }
  for (const row of rows) {
    const response = resolved.get(row.person.id);
    if (!response) continue;
    row.response = response;
    row.reason = response.reason;
    row.status = response.reserve
      ? "Alerted"
      : response.round > round
        ? "Approaching"
        : "Fighting now";
  }
  return rows;
}

export function responses(
  state: Engagement,
  people: Contact[],
  round: number,
): Response[] {
  return preview(state, people, round)
    .flatMap((r) => (r.response ? [r.response] : []))
    .sort((a, b) => a.round - b.round);
}

function find<T extends { id: string }>(entries: T[], id: string) {
  const item = entries.find((g) => g.id === id);
  if (!item) throw Error("Choose an existing group.");
  return item;
}
export function moveGroup(
  state: Engagement,
  npcs: Npc[],
  id: string,
  location: string,
  people: Contact[],
): Npc[] {
  const { members } = find(state.groups, id);
  const present = new Set(
    people.filter((p) => !p.pc && members.includes(p.id)).map((p) => p.id),
  );
  return npcs.map((n) => (present.has(n.id) ? { ...n, location } : n));
}

export function snapshotGroup(
  state: Engagement,
  npcs: Npc[],
  id: string,
  name: string,
): Engagement {
  const group = find(state.groups, id);
  const cards = npcs.filter((n) => group.members.includes(n.id));
  if (!cards.length) throw Error("Add NPCs before saving a group template.");
  const snapshot = template.parse({
    id: crypto.randomUUID(),
    name,
    npcs: cards,
    order: group.order,
    overrides: state.overrides.filter((o) => cards.some((n) => n.id === o.id)),
  });
  return { ...state, templates: [...state.templates, snapshot] };
}

function checkCapacity(npcs: Npc[], count: number) {
  if (npcs.length + count > 500)
    throw Error("The NPC library can hold up to 500 people.");
}
export function deployGroup(
  state: Engagement,
  npcs: Npc[],
  id: string,
  location: string,
) {
  const saved = find(state.templates, id);
  checkCapacity(npcs, saved.npcs.length);
  const copies = structuredClone(saved.npcs);
  const ids = new Map<string, string>();
  for (const card of copies) {
    const key = crypto.randomUUID();
    ids.set(card.id, key);
    card.id = key;
    card.location = location;
  }
  const remap = (rule: Order) => ({
    ...rule,
    ref: rule.kind === "ally" ? (ids.get(rule.ref) ?? rule.ref) : rule.ref,
  });
  const group = {
    id: crypto.randomUUID(),
    name: saved.name,
    members: [...ids.values()],
    order: remap(saved.order),
  };
  const orders = saved.overrides.map((o) => ({
    id: ids.get(o.id)!,
    order: remap(o.order),
  }));
  return {
    value: {
      ...state,
      groups: [...state.groups, group],
      overrides: [...state.overrides, ...orders],
    },
    npcs: [...npcs, ...copies],
  };
}

export function northGate(
  state: Engagement,
  npcs: Npc[],
  initiator = "",
  round = 1,
) {
  checkCapacity(npcs, 6);
  const guard = (name: string, location: string, level = 3) => ({
    ...createNpc("guard", level, crypto.randomUUID(), name),
    location,
    allegiance: "City watch",
  });
  const mara = guard("Mara", "Gate"),
    partner = guard("Partner", "Gate"),
    patrol = guard("Patrol 1", "Courtyard"),
    second = guard("Patrol 2", "Courtyard"),
    captain = guard("Captain", "Barracks", 5),
    gaoler = guard("Gaoler", "Cells");
  gaoler.orders = "Barricade the cells";
  const bell = crypto.randomUUID(),
    call = crypto.randomUUID();
  const value = engagementSchema.parse({
    ...state,
    initiator,
    target: mara.id,
    group: "",
    linked: true,
    start: round,
    groups: [
      ...state.groups,
      {
        id: crypto.randomUUID(),
        name: "Gate detail",
        members: [mara.id, partner.id],
        order: { kind: "sight" },
      },
      {
        id: crypto.randomUUID(),
        name: "Courtyard patrol",
        members: [patrol.id, second.id],
        order: { kind: "signal", ref: bell },
      },
    ],
    overrides: [
      ...state.overrides,
      { id: captain.id, order: { kind: "signal", ref: call } },
      { id: gaoler.id, order: { kind: "hold", note: gaoler.orders } },
    ],
    routes: [
      ...state.routes,
      { from: "Gate", to: "Courtyard", sound: true },
      { from: "Gate", to: "Barracks", sound: true },
      { from: "Courtyard", to: "Cells", sound: true, open: false },
    ],
    signals: [
      ...state.signals,
      { id: bell, name: "Bell", sender: mara.id },
      { id: call, name: "Patrol signal", sender: patrol.id },
    ],
  });
  return {
    value,
    npcs: [...npcs, mara, partner, patrol, second, captain, gaoler],
  };
}
