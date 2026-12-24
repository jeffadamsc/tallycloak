import { adjustCombatant, record, type Combatant } from "./battle.ts";
import { resolveAction } from "./combat.ts";
import { resolveImmediateCondition } from "./initiative.ts";
import type { GmState } from "./gm-session.ts";
import { describe, projects, type Project } from "./campaign.ts";

// Only mutable progress fields. The project's normal schema still validates the result.
export function progressFields(d: Project) {
  switch (d.type) {
    case "Victory":
    case "Research":
    case "Influence":
    case "Chase":
      return { points: d.points, goal: d.goal };
    case "Infiltration":
      return {
        points: d.points,
        goal: d.goal,
        awareness: d.awareness,
        alarm: d.alarm,
        edge: d.edge,
      };
    case "Leadership":
      return { followers: d.followers };
    case "Reputation":
      return { score: d.score };
    case "Vehicle":
      return { hp: d.hp, motion: d.motion };
    case "Hexploration":
      return { left: d.left, day: d.day };
    case "Duel":
      return {};
  }
}
export type Ruling = {
  note?: string;
  challenge?: string;
  changes?: Record<string, number>;
  advance?: boolean;
  replace?: boolean;
  rounds?: number;
  target?: string;
  hp?: number;
  actions?: number;
  attacks?: number;
  reaction?: boolean;
  revive?: boolean;
  before?: string;
  swap?: string;
  position?: string;
  condition?: string;
};

// A single undoable decision. Does not run an invalid declaration or mutate a sheet.
export function makeRuling(state: GmState, input: Ruling): GmState {
  const next = { ...state };
  const note = input.note?.trim();
  const edits: string[] = [];
  const change = (key: string, from: unknown, to: unknown) => {
    if (from !== to) edits.push(key + " " + (from ?? "—") + " → " + to);
  };
  let b = state.battle;
  let logged = false;
  if (input.challenge) {
    const tracks = structuredClone(state.challenges);
    const track = tracks.find((t) => t.name === input.challenge);
    if (!track) throw Error("Choose an active challenge.");
    const d = track.data;
    const fields = progressFields(d);
    for (const [key, value] of Object.entries(input.changes ?? {})) {
      if (!Object.hasOwn(fields, key)) throw Error("Choose a progress field.");
      change(key, Reflect.get(fields, key), value);
      Object.assign(d, { [key]: value });
    }
    if (input.advance) {
      if (!("obstacle" in d)) throw Error("Choose a chase or infiltration.");
      edits.push(
        "Passed obstacle " + d.obstacle + " at " + d.points + "/" + d.goal,
      );
      d.obstacle++;
      d.points = 0;
    }
    const result = projects.safeParse(tracks);
    if (!result.success)
      throw Error(
        "Check the challenge values. " + result.error.issues[0].message,
      );
    next.challenges = result.data;
    if (edits.length) edits.push(describe(d));
  }
  if (input.target || input.replace || input.rounds !== undefined) {
    if (!b || b.paused || b.fighters.some((f) => f.heroicRecovery))
      throw Error("Resume play and resolve Heroic Recovery first.");
    if (input.replace) {
      if (!b.pending) throw Error("This action is no longer pending.");
      edits.push("Replaced " + b.pending.action + " · costs retained");
      b = resolveAction(b, note || "GM ruling");
    } else if (b.pending)
      throw Error("Resolve or replace the pending action first.");
    if (input.rounds !== undefined) {
      if (
        !Number.isInteger(input.rounds) ||
        input.rounds < 0 ||
        input.rounds > 99999
      )
        throw Error("Enter a valid countdown.");
      change("Countdown", b.countdown, input.rounds);
      b = { ...b, log: [...b.log], countdown: input.rounds };
    }
    if (input.target) {
      const f = b.fighters.find((c) => c.id === input.target);
      if (!f) throw Error("Choose an encounter participant.");
      if (input.before || input.swap) {
        if (input.before && input.swap) throw Error("Choose one order change.");
        const other = b.fighters.find(
          (t) => t.id === (input.swap ?? input.before),
        );
        const order = [...b.order];
        const from = order.indexOf(f.id);
        const to = other ? order.indexOf(other.id) : -1;
        if (!other || from < 0 || to < 0 || from === to)
          throw Error("Choose two participants in initiative.");
        if (input.swap) {
          [order[from], order[to]] = [order[to], order[from]];
          edits.push(f.name + " swapped with " + other.name);
        } else {
          order.splice(from, 1);
          order.splice(order.indexOf(other.id), 0, f.id);
          edits.push(f.name + " before " + other.name);
        }
        // Keep current turn, acted flags, rolls and delayed slots intact.
        b = { ...b, order, log: [...b.log] };
        if (b.phase === "initiative") b.manualOrder = true;
      }
      const patch: Partial<Combatant> = {};
      for (const key of [
        "actions",
        "hp",
        "attacks",
        "reaction",
        "position",
      ] as const) {
        const v = input[key];
        if (v === undefined || v === f[key]) continue;
        change(key, f[key], v);
        Object.assign(patch, { [key]: v });
      }
      if (input.revive) {
        if (f.kind !== "npc" && f.kind !== "pc")
          throw Error("Recovery requires a creature.");
        patch.hp = input.hp ?? Math.max(1, f.hp);
        if (!patch.hp) throw Error("Restore at least 1 HP.");
        patch.out = false;
        patch.effects = f.effects.filter(
          (e) =>
            !["dead", "dying", "unconscious"].includes(
              e.label.trim().toLowerCase(),
            ),
        );
        edits.push("Back in play at " + patch.hp + " HP");
      }
      const label = input.condition?.trim();
      if (label) {
        if (label.length > 100)
          throw Error("Keep the condition to 100 characters.");
        patch.effects = [
          ...(patch.effects ?? f.effects),
          { label, timing: "manual", value: 1, public: false },
        ];
        edits.push("Added " + label);
      }
      if (patch.reaction === false) patch.ready = undefined;
      if (Object.keys(patch).length) {
        logged = true;
        edits.unshift(f.name);
        b = adjustCombatant(
          b,
          f.id,
          patch,
          ["GM ruling", ...edits.slice(1), note].filter(Boolean).join(" · "),
        );
        if (label) resolveImmediateCondition(b, f.id, label);
      }
    }
    if (b === state.battle) b = structuredClone(b);
    next.battle = b;
  }
  if (!note && !edits.length)
    throw Error("Describe the ruling or change a value.");
  const summary = ["GM ruling", input.challenge, ...edits, note]
    .filter(Boolean)
    .join(" · ");
  if (input.challenge)
    next.challengeLog = [summary.slice(0, 1200), ...state.challengeLog].slice(
      0,
      150,
    );
  if (
    next.battle &&
    !logged &&
    (input.target || input.replace || input.rounds !== undefined)
  )
    record(next.battle, summary);
  const line = [state.scene.name, b && "R" + b.round, summary]
    .filter(Boolean)
    .join(" · ");
  next.rulings = [line.slice(0, 1800), ...(state.rulings ?? [])].slice(0, 100);
  return next;
}
