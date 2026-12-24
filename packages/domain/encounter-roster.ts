import { z } from "zod";
import { applyHistory, availableNpc } from "./aftermath.ts";
import { combatant } from "./battle.ts";
import { statusPenalty } from "./combat.ts";
import { degree, rollDice } from "./dice.ts";
import { makeRuling } from "./gm-rulings.ts";
import type { GmState, Slot } from "./gm-session.ts";
import { initiativePenalty } from "./initiative.ts";
import type { Npc } from "./npcs.ts";

// The library can change after deployment. Check the live card when there is
// one, and include wounds and conditions carried over from previous encounters.
export function rosterStats(state: GmState, npc: Npc, slot: Slot) {
  const live = state.battle?.fighters.find(
    (f) => f.kind === "npc" && f.id === npc.id,
  );
  const card = live ?? npc;
  const condition =
    live ??
    applyHistory(
      state.aftermath,
      combatant({
        id: npc.id,
        name: npc.name,
        kind: "npc",
        level: npc.level,
        bond: slot.minion?.bond,
        maxHp: npc.hp,
        hp: npc.hp,
      }),
    );
  function skill(name: string, modifier: number) {
    const penalty = initiativePenalty(condition, name, false);
    return { name, modifier: modifier - penalty, penalty };
  }
  function save(name: "Fortitude" | "Reflex" | "Will", modifier: number) {
    const penalty = statusPenalty(condition, name);
    return { name, modifier: modifier - penalty, penalty };
  }
  const checks = [
    skill("Perception", card.perception),
    save("Fortitude", card.fortitude),
    save("Reflex", card.reflex),
    save("Will", card.will),
    ...card.skills.map((s) => skill(s.name, s.modifier)),
  ];
  return {
    live,
    level: card.level,
    ac: card.ac - statusPenalty(condition, "AC"),
    speed: card.speed,
    hp: condition.hp,
    maxHp: condition.maxHp,
    tempHp: condition.tempHp,
    effects: condition.effects,
    checks,
  };
}

const modifier = z.number().int().min(-200).max(200);
export type RosterCheck = {
  check: number | { name: string; modifier: number };
  adjustment?: number;
  dc?: number;
  face?: number;
};

const sign = (n: number) => (n < 0 ? "− " + -n : "+ " + n);

export function rollRosterCheck(
  state: GmState,
  id: string,
  input: RosterCheck,
): GmState {
  const npc = state.npcs.find((n) => n.id === id);
  const slot = state.slots.find((s) => s.id === id);
  if (!npc || !slot || slot.absent || !availableNpc(state.aftermath, id))
    throw Error("Choose an NPC in this encounter.");
  const { check, face, dc } = input;
  const stat =
    typeof check === "number"
      ? rosterStats(state, npc, slot).checks[check]
      : z
          .object({ name: z.string().trim().min(1).max(100), modifier })
          .parse(check);
  if (!stat) throw Error("Choose a listed check or enter a modifier.");
  if (dc !== undefined) z.number().int().min(0).max(300).parse(dc);
  const adjustment = modifier.parse(input.adjustment ?? 0);
  const bonus = stat.modifier + adjustment;
  const die = rollDice("d20", face === undefined ? undefined : [face]).total;
  const note = [
    "NPC check",
    npc.name,
    stat.name,
    "d20 " +
      die +
      " " +
      sign(stat.modifier) +
      (adjustment ? " " + sign(adjustment) : "") +
      " = " +
      (die + bonus),
    dc !== undefined && "DC " + dc,
    dc !== undefined && degree(die, bonus, dc),
  ]
    .filter(Boolean)
    .join(" · ");
  return { ...makeRuling(state, { note }), latestRosterCheck: note };
}

// Change deployment only. Minions follow their controllers, and a guest,
// player or hazard may use the same shared initiative name.
export function updateRosterGroup(
  state: GmState,
  ids: string[],
  changes: Pick<Partial<Slot>, "batch" | "reserve">,
): GmState {
  const selected = new Set(ids);
  const members = new Set(
    state.npcs
      .filter((n) => selected.has(n.id) && availableNpc(state.aftermath, n.id))
      .map((n) => n.id),
  );
  return {
    ...state,
    slots: state.slots.map((s) =>
      members.has(s.id) && !s.absent && !s.minion ? { ...s, ...changes } : s,
    ),
  };
}
