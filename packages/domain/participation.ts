import type { GmState } from "./gm-session.ts";

// Build a player projection by inclusion. Never send raw logs, IDs of actors,
// or a field from a private combat card just because a target is visible.
export function playerDisplay(state: GmState) {
  const events = state.announcements;
  const b = state.battle;
  if (!b) return { events };
  const cards = new Map(b.fighters.map((f) => [f.id, f]));
  return {
    events,
    battle: {
      id: b.id,
      round: b.round,
      paused: b.paused,
      objective: b.objective,
      ...(b.countdown !== undefined ? { countdown: b.countdown } : {}),
      order: b.order.flatMap((id) => {
        const f = cards.get(id)!;
        if (
          f.visibility === "hidden" ||
          f.reserve ||
          f.arrival > b.round ||
          f.out
        )
          return [];
        return [
          {
            name:
              f.visibility === "named"
                ? f.name
                : f.alias.trim() || "Unknown creature",
            current: b.current === id,
            effects: f.effects
              .filter((e) => e.public)
              .map(({ label, value }) => ({ label, value })),
          },
        ];
      }),
    },
  };
}
export type PlayerDisplay = ReturnType<typeof playerDisplay>;
