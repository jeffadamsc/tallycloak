import {
  engagementPlan,
  applyResponses,
} from "../../packages/domain/encounter-plan.ts";
import { describeThreat } from "../../packages/domain/encounters.ts";
import type { GmState, PartyMember } from "../../packages/domain/gm-session.ts";
import { EngagementPanel } from "./engagement.tsx";

export function GmGroups({
  state,
  players,
  startingLevel,
  save,
  review,
}: {
  state: GmState;
  players: PartyMember[];
  startingLevel: number;
  save: (state: GmState, reason: string) => void;
  review: (state: GmState) => void;
}) {
  const { preview, round, contacts } = engagementPlan(
    state,
    players,
    startingLevel,
  );
  return (
    <>
      <div className="notice">
        <b>Engagement preview</b>
        {preview.waves.map((w) => (
          <p key={w.round}>
            Round {w.round} · {w.pcs} PCs ·{" "}
            {w.expected === undefined
              ? "Review levels"
              : w.expected +
                " XP (" +
                describeThreat(w.expected, w.limits) +
                ")"}{" "}
            · With reserves {w.worst ?? "unknown"} XP
          </p>
        ))}
        <small>
          Changes to signals and routes are saved. Apply participants to replace
          the planned NPCs, then confirm the lineup in Deployment. Existing
          turns stay in place.{" "}
          {state.mapSetupId &&
            "Raise signals for a running shift from its map controls. Group edits apply on the next activation."}
        </small>
      </div>
      <EngagementPanel
        value={state.engagement}
        people={contacts}
        round={round}
        npcs={state.npcs}
        save={(engagement, npcs = state.npcs) =>
          save({ ...state, engagement, npcs }, "Update groups and alerts")
        }
        apply={(participants) => review(applyResponses(state, participants))}
      />
    </>
  );
}
