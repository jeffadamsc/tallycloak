import { z } from "zod";
import { engagementPlan } from "./encounter-plan.ts";
import { raiseSignal, responses } from "./engagement.ts";
import { atPoint, namedPlan, type EncounterSetup } from "./encounter-map.ts";
import type { MapInstance, MapPosition, MapToken, MapPlan } from "./maps.ts";
import { changeEnvironment } from "./map-environment.ts";
import { clearStart } from "./map-play.ts";
import { npcArt } from "./npcs.ts";
import { availableNpc } from "./aftermath.ts";
import type { GmState, PartyMember } from "./gm-session.ts";

export type Occurrence = Pick<GmState, "slots" | "hazards" | "engagement"> & {
  id: string;
  plan: string;
  name: string;
  status: "active" | "suspended" | "completed";
  setup: EncounterSetup;
  reserves: string[];
  leads: string[];
  posts: { participant: string; at: MapPosition }[];
};
const id = z.string().min(1).max(100);
export const transitionSchema = z.object({
  action: z.enum([
    "start",
    "resume",
    "suspend",
    "complete",
    "deploy",
    "withdraw",
    "signal",
  ]),
  plan: id,
  participant: id.optional(),
  signal: id.optional(),
  to: atPoint.optional(),
  restart: z.boolean().optional(),
  replace: z.array(id).max(100).optional(),
  skip: z.array(id).max(500).optional(),
  hold: z.array(id).max(500).optional(),
  move: z.array(id).max(100).optional(),
  govern: z
    .array(z.object({ participant: id, plan: id }))
    .max(500)
    .optional(),
  entries: z
    .array(z.object({ entry: id, seat: id }))
    .max(100)
    .optional(),
  arrive: z.boolean().optional(),
});
export type Transition = z.infer<typeof transitionSchema>;
export type Preview = {
  changes: { id: string; before: string; after: string }[];
  issues: { id: string; message: string; choices: string[] }[];
  next?: MapInstance;
};

function point({ x, y, layer }: MapPosition) {
  return { x, y, layer };
}
function label(at?: MapPosition) {
  return at
    ? "(" + (Math.floor(at.x) + 1) + ", " + (Math.floor(at.y) + 1) + ")"
    : "off map";
}
export function actorKey(t: MapToken) {
  return t.seat ?? t.guest ?? t.npc;
}
function placement(o: Occurrence, key: string) {
  return o.setup.placements.find((p) => p.participant === key);
}
function assignment(o: Occurrence, key: string) {
  const post = placement(o, key);
  return JSON.stringify([
    o.slots.find((s) => s.id === key),
    post?.alias,
    post?.art,
    post?.creature,
    o.reserves.includes(key),
  ]);
}
function appearance(plan: MapPlan, change: EncounterSetup["changes"][number]) {
  const l = plan.layers.find((l) => l.id === change.layer)!;
  if (change.kind === "look")
    return l.name + " · " + l.looks.find((v) => v.id === l.active)?.name;
  const look = l.looks.find((v) => v.id === change.look)!;
  const o = Object.values(look.tiles).find(
    (t) => t.object?.id === change.object,
  )?.object;
  if (!o) throw Error("Choose a current object.");
  return [
    o.name,
    change.locked !== undefined && (o.locked ? "locked" : "unlocked"),
    change.open !== undefined && (o.open ? "open" : "closed"),
    change.armed !== undefined && (o.armed ? "armed" : "disarmed"),
    change.discovery && (o.hidden ? "hidden" : o.skill ? "mystery" : "public"),
  ]
    .filter(Boolean)
    .join(" · ");
}

function assignmentDetails(
  o: Occurrence,
  key: string,
  state: GmState,
  party: PartyMember[],
) {
  const slot = o.slots.find((s) => s.id === key);
  const p = placement(o, key);
  const npc = state.npcs.find((n) => n.id === key);
  const controller = slot?.minion?.controller;
  const owner =
    controller &&
    [...state.npcs, ...state.guests, ...party].find((m) => m.id === controller);
  return [
    o.name,
    slot?.side,
    controller && "controlled by " + (owner ? owner.name : "unavailable"),
    slot && "round " + slot.round,
    slot?.awaitingSignal && "awaiting signal",
    slot?.exclusive && "exclusive " + slot.exclusive,
    p?.alias ?? npc?.name,
    p?.creature ? "creature" : "NPC",
    p?.art ?? (npc && npcArt(npc)),
    o.reserves.includes(key) ? "reserve" : "present",
  ]
    .filter(Boolean)
    .join(" · ");
}

function prepareShift(
  state: GmState,
  setup: EncounterSetup,
  cmd: Transition,
  revision: number,
): Occurrence {
  const { scene, slots, hazards, engagement } = namedPlan(state, cmd.plan);
  const posts: Occurrence["posts"] = [];
  const reserves = slots
    .filter(
      (s) =>
        !s.absent &&
        state.npcs.some((n) => n.id === s.id) &&
        (s.reserve ||
          s.awaitingSignal ||
          s.exclusive.trim() ||
          s.round > 1 ||
          cmd.hold?.includes(s.id)),
    )
    .map((s) => s.id);
  for (const p of setup.placements) {
    const participant =
      p.participant ?? cmd.entries?.find((e) => e.entry === p.id)?.seat;
    if (
      !participant ||
      !p.at ||
      reserves.includes(participant) ||
      cmd.hold?.includes(participant)
    )
      continue;
    if (posts.some((t) => t.participant === participant))
      throw Error("Choose one start per participant.");
    posts.push({ participant, at: p.at });
  }
  return structuredClone({
    id: cmd.plan + "-" + revision,
    plan: cmd.plan,
    name: scene.name,
    slots,
    hazards,
    engagement,
    setup,
    status: "active",
    posts,
    leads: [],
    reserves,
  });
}
export function previewTransition(
  location: MapInstance,
  state: GmState,
  party: PartyMember[],
  setup: EncounterSetup,
  cmd: Transition,
): Preview {
  if (setup.instance !== location.id)
    throw Error("Choose this plan's location.");
  const next = structuredClone(location);
  const { action, plan } = cmd;
  const preview: Preview = { changes: [], issues: [] };
  const problem = (id: string, message: string, choices: string[] = []) =>
    preview.issues.push({ id, message, choices });
  const change = (id: string, before: string, after: string) =>
    preview.changes.push({ id, before, after });
  const old = next.occurrences.find((o) => o.plan === plan);
  const previous = location.occurrences.filter((o) => o.status === "active");
  const fresh = action === "start",
    entering = fresh || action === "resume";
  const departing = new Set(entering ? cmd.replace : []);
  if (action === "suspend" || action === "complete") departing.add(plan);
  if (fresh) {
    if (old?.status === "active")
      throw Error("This encounter is already running.");
    if (old?.status === "suspended" && !cmd.restart)
      problem("restart", "Retire the suspended shift and start again?");
    const changes = setup.changes.filter((c) => !cmd.skip?.includes(c.id));
    next.run = changeEnvironment(next.run, changes);
    for (const c of changes)
      change(
        c.id,
        appearance(location.run.plan, c),
        appearance(next.run.plan, c),
      );
  } else if (
    !old ||
    old.status === "completed" ||
    (action === "resume"
      ? old.status !== "suspended"
      : action !== "complete" && old.status !== "active")
  )
    throw Error("Choose a current shift.");
  const board = next.run.plan;
  for (const key of departing) {
    const o = next.occurrences.find((o) => o.plan === key);
    if (
      !o ||
      o.status === "completed" ||
      (entering && (key === plan || o.status !== "active"))
    )
      throw Error("Choose an active encounter to replace.");
    if (o.status === "active")
      for (const post of o.posts) {
        const figure = board.tokens.find(
          (t) => actorKey(t) === post.participant,
        );
        if (figure) post.at = point(figure);
      }
    o.status = action === "complete" ? "completed" : "suspended";
    change(o.id, o.name, o.status);
  }
  const subject = fresh
    ? prepareShift(state, setup, cmd, location.revision)
    : old!;
  if (fresh) {
    // A saved setup can outlive its roster membership or player selection.
    subject.posts = subject.posts.filter((post) => {
      const key = post.participant;
      const slot = subject.slots.find((s) => s.id === key);
      const kind = placement(subject, key)?.kind;
      if (
        !slot?.absent &&
        (kind === "npc"
          ? !!slot && state.npcs.some((n) => n.id === key)
          : kind === "guest"
            ? state.guests.some((g) => g.id === key)
            : party.some((m) => m.id === key))
      )
        return true;
      problem(
        key,
        "Participant no longer in the roster. Hold back this arrival.",
        ["hold"],
      );
      return false;
    });
  }
  if (fresh)
    next.occurrences = [...next.occurrences.filter((o) => o !== old), subject];
  if (entering) {
    subject.status = "active";
    change(subject.id, action === "resume" ? "Resume" : "Start", subject.name);
  }
  if (action === "signal") {
    const { slots, engagement } = subject;
    const alarm = engagement.signals.find((s) => s.id === cmd.signal);
    if (!alarm) throw Error("Choose this encounter's signal.");
    const { contacts, round } = engagementPlan(
      {
        ...state,
        slots,
        engagement,
        battle:
          state.battleSource?.instance === location.id
            ? state.battle
            : undefined,
      },
      party,
      1,
    );
    subject.engagement = raiseSignal(engagement, contacts, alarm.id, round);
    const arrivals = responses(subject.engagement, contacts, round);
    change(alarm.id, alarm.name, "Raised in round " + round);
    for (const slot of slots) {
      if (!slot.awaitingSignal || slot.absent) continue;
      const arrival = arrivals.find(
        (a) => a.id === slot.id && !a.awaitingSignal,
      );
      if (!arrival) continue;
      Object.assign(slot, { awaitingSignal: false, exclusive: "", ...arrival });
      change(
        slot.id,
        state.npcs.find((n) => n.id === slot.id)?.name ?? "Responder",
        "Eligible in round " + slot.round,
      );
    }
  }
  if (action === "deploy" || action === "withdraw") {
    const key = cmd.participant;
    const slot = subject.slots.find((s) => s.id === key && !s.absent);
    if (!key || !slot || !state.npcs.some((n) => n.id === key))
      throw Error("Choose an encounter NPC.");
    const at = cmd.to ?? placement(subject, key)?.at;
    subject.posts = subject.posts.filter((p) => p.participant !== key);
    subject.reserves = subject.reserves.filter((k) => k !== key);
    if (action === "deploy") {
      if (!at) throw Error("Choose an arrival point.");
      if (slot.awaitingSignal)
        throw Error("Resolve the signal before deploying.");
      subject.posts.push({ participant: key, at });
    } else subject.reserves.push(key);
  }
  if (action === "resume")
    subject.posts = subject.posts.filter((p) => {
      if (!cmd.hold?.includes(p.participant)) return true;
      if (
        state.npcs.some((n) => n.id === p.participant) &&
        !subject.reserves.includes(p.participant)
      )
        subject.reserves.push(p.participant);
      return false;
    });
  const active = next.occurrences.filter((o) => o.status === "active");
  if (state.battleSource?.instance === location.id) {
    for (const source of state.battleSource.participants) {
      const fighter = state.battle?.fighters.find(
        (f) => f.id === source.fighter && !f.out,
      );
      if (!fighter || fighter.kind === "pc") continue;
      const assigned = (o: Occurrence) =>
        fighter.kind === "npc"
          ? o.slots.some((s) => !s.absent && s.id === fighter.id)
          : o.plan === source.plan;
      if (previous.some(assigned) && !active.some(assigned))
        problem(
          fighter.id,
          "Resolve " + fighter.name + "’s departure from combat first.",
        );
    }
  }
  const tokens = board.tokens;
  const managed = new Set(previous.flatMap((o) => o.leads));
  const people = new Set(
    active.flatMap((o) => [
      ...o.slots.filter((s) => !s.absent).map((s) => s.id),
      ...o.posts.map((p) => p.participant),
    ]),
  );
  const touched = new Set<string>();
  for (const o of active) o.leads = [];
  for (const key of people) {
    const npc = state.npcs.find((n) => n.id === key);

    const candidates = active.filter(
      (o) =>
        o.slots.some((s) => s.id === key && !s.absent) ||
        o.posts.some((p) => p.participant === key),
    );
    if (candidates.every((o) => o.hazards.some((h) => h.id === key))) continue;
    const was = previous.find((o) => o.leads.includes(key));
    const prior = candidates.find((o) => o.plan === was?.plan);
    const elected = cmd.govern?.find((g) => g.participant === key)?.plan;
    const selected = candidates.find((o) => o.plan === elected);
    const conflict =
      new Set(candidates.map((o) => assignment(o, key))).size > 1;
    if (
      npc &&
      conflict &&
      !selected &&
      (!prior || (candidates.includes(subject) && entering))
    )
      problem(
        key,
        "Choose an assignment for " +
          npc.name +
          ": " +
          candidates
            .map((o) => assignmentDetails(o, key, state, party))
            .join(" / "),
        candidates.map((o) => o.plan),
      );
    const lead = selected ?? prior ?? candidates[0];
    lead.leads.push(key);
  }
  // Resolve orders first so a companion can check the chosen controller,
  // even when the controller appears later in the roster.
  const byPerson = new Map(
    active.flatMap((o) => o.leads.map((id) => [id, o] as const)),
  );
  const posts = new Map(
    active.flatMap((o) => o.posts.map((p) => [p.participant, p] as const)),
  );
  for (const [key, lead] of byPerson) {
    const npc = state.npcs.find((n) => n.id === key);
    const guest = state.guests.find((g) => g.id === key);
    const seat = party.find((m) => m.id === key);
    const oldToken = tokens.find((t) => actorKey(t) === key);
    const incoming = subject.posts.find((p) => p.participant === key);
    // A manual unassignment lasts until this player actually arrives again.
    if ((seat || guest) && (!entering || !incoming)) continue;
    const moving =
      !!incoming &&
      (npc
        ? (entering && cmd.move?.includes(key)) ||
          (action === "deploy" && cmd.participant === key)
        : entering && cmd.arrive);
    // A post belongs to its shift. The GM can take a new position while
    // keeping existing orders, or withdraw one post while another remains.
    const post =
      moving || (!oldToken && entering && incoming)
        ? incoming
        : (lead.posts.find((p) => p.participant === key) ?? posts.get(key));
    if (!post) continue;
    const slot = lead.slots.find((s) => s.id === key);
    if (slot?.minion) {
      const id = slot.minion.controller;
      const owner = byPerson.get(id);
      const role = (owner ?? lead).slots.find((s) => s.id === id);
      const independent =
        party.some((p) => p.id === id) ||
        state.guests.some((g) => g.id === id) ||
        (owner &&
          role &&
          state.npcs.some((n) => n.id === id) &&
          availableNpc(state.aftermath, id));
      const waiting =
        role?.awaitingSignal ||
        owner?.reserves.includes(id) ||
        (!owner && role && (role.round > 1 || role.reserve || role.exclusive));
      if (!independent || role?.minion || role?.absent || waiting) {
        problem(
          key,
          "The companion needs an available controller.",
          entering && incoming ? ["hold"] : [],
        );
        continue;
      }
    }
    const p = placement(lead, key);
    const person = npc ?? guest ?? seat;
    if (
      !person ||
      (npc && (!slot || !availableNpc(state.aftermath, key))) ||
      (p?.kind === "seat" && !seat) ||
      (!p && !seat && !npc)
    ) {
      if (lead !== subject || (!entering && action !== "deploy")) {
        if (!person || !npc) continue;
        if (oldToken) {
          touched.add(key);
          continue;
        }
      }
      problem(key, "Participant unavailable. Hold back this arrival.", [
        "hold",
      ]);
      continue;
    }
    const move = !!oldToken && moving;
    const at = oldToken && !move ? point(oldToken) : post.at;
    if (!clearStart(board, at) && (!oldToken || move)) {
      problem(key, person.name + " has a blocked start.", ["hold"]);
      continue;
    }
    const token: MapToken = {
      ...point(at),
      id: oldToken?.id ?? "visit-" + location.revision + "-" + tokens.length,
      kind: npc ? (p?.creature ? "creature" : "npc") : "player",
      name: npc ? (p?.alias ?? npc.name) : person.name,
      art: p?.art ?? (npc ? npcArt(npc) : undefined),
      reserve: false,
      ...(npc ? { npc: key } : guest ? { guest: key } : { seat: key }),
    };
    if (oldToken) {
      if (move || oldToken.name !== token.name || oldToken.reserve)
        change(
          key,
          oldToken.name + " " + label(oldToken),
          token.name + " " + label(token),
        );
      if (npc || move) Object.assign(oldToken, token);
    } else {
      change(key, "Arrive", token.name + " " + label(token));
      tokens.push(token);
    }
    touched.add(key);
  }
  board.tokens = tokens.filter((t) => {
    const key = actorKey(t);
    if (!key || t.seat || t.guest || !managed.has(key) || touched.has(key))
      return true;
    const fighter = state.battle?.fighters.find((f) => f.id === key && !f.out);
    if (fighter && !state.battleSource)
      problem(key, "Resolve " + t.name + "’s departure from combat first.");
    change(key, t.name, "Withdraw");
    return false;
  });
  for (const t of board.tokens)
    if (!t.reserve && !clearStart(board, t) && clearStart(location.run.plan, t))
      problem(
        t.id,
        t.name +
          " would be blocked. Skip that change or move the figure first.",
      );
  if (board.tokens.length > 100)
    problem("limit", "Maps hold up to 100 figures.");
  if (!preview.issues.length) preview.next = next;
  return preview;
}
