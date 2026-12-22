import { type State } from "../../packages/domain/model.ts";
import {
  active,
  effectName,
  extraReactions,
  fearDecreases,
  roundNumber,
  unavailable,
} from "../../packages/domain/turn.ts";
import { pendingSave } from "../../packages/domain/repeat-saves.ts";
import { persistentText } from "../../packages/domain/persistent.ts";
import {
  nextDeadline,
  dueAtTurnEnd,
} from "../../packages/domain/afflictions.ts";
import { useApp } from "./shared.tsx";
import { Icon } from "./icons.tsx";

export function useAdvanceTurn() {
  const {
    v: { state: s },
    open,
    run,
  } = useApp();
  return () => {
    if (!active(s, "Time Shield Potion")) {
      if (pendingSave(s)) return open("Repeat save");
      const due = s.afflictions?.find((a) => dueAtTurnEnd(s, a));
      if (due) return open("Affliction", due.label);
      if (s.turn && s.air?.rounds === 0 && !s.turn.breathSave)
        return open("Travel & hazards", "Breath");
      if (s.persistent?.length) return open("Persistent damage");
    }
    run({ kind: "nextTurn" });
  };
}

function roundReminders(s: State) {
  if (active(s, "Time Shield Potion"))
    return ["Time Shield pauses turn effects"];
  const entries: string[] = [];
  if (s.air?.rounds === 0 && !s.turn?.breathSave)
    entries.push("Fortitude save for air");
  for (const e of s.effects) {
    const name = effectName(e);
    if (e.repeat === "Turn end" && !e.repeatDone)
      entries.push((e.origin ?? e.label) + " save");
    if (e.until !== null && e.until <= s.time + 6)
      entries.push(
        name +
          (e.sustainLimit && e.until < e.sustainLimit
            ? " · Sustain or expire"
            : " · Timer ends"),
      );
    else if (fearDecreases(s, e))
      entries.push(name + " " + e.value + " → " + (e.value - 1 || "Removed"));
  }
  for (const p of s.persistent ?? [])
    entries.push(
      persistentText(p) + " persistent " + p.label + " · Flat check",
    );
  for (const a of s.afflictions ?? [])
    if (a.triggers || a.pending || nextDeadline(a) <= s.time + 6)
      entries.push("Review " + a.label);
  return entries;
}

export function RoundTracker() {
  const {
    v: { state: s },
    open,
    run,
  } = useApp();
  const advance = useAdvanceTurn();
  const turn = s.turn;
  if (!turn)
    return (
      <div className="turnbar wrap">
        <b className="grow">Combat</b>
        <button
          title="Track effects and count actions yourself"
          onClick={() =>
            run({ kind: "mode", mode: "Encounter", manualActions: true })
          }
        >
          Track rounds
        </button>
        <button
          className="link"
          title="Track rounds, actions and reactions"
          onClick={() =>
            run(
              s.mode === "Encounter"
                ? { kind: "nextTurn" }
                : { kind: "mode", mode: "Encounter" },
            )
          }
        >
          Start encounter <Icon name="right" size={14} />
        </button>
      </div>
    );
  const reminders = roundReminders(s);
  return (
    <div className="turnbar wrap">
      {turn.manualActions ? (
        <>
          <b>Round {roundNumber(turn)}</b>
          <small>
            {turn.actions} {turn.actions === 1 ? "action" : "actions"} at start
            · Count manually
          </small>
        </>
      ) : (
        <>
          <b>Turn {turn.number}</b>
          <span
            className="turnpips"
            aria-label={
              turn.actions +
              (turn.actions === 1 ? " action left" : " actions left")
            }
          >
            {Array.from({ length: Math.max(turn.actions, 3) }, (_, i) => (
              <i key={i} className={i < turn.actions ? "ready" : ""} />
            ))}
          </span>
          <span>{turn.actions} left</span>
          <span className={turn.reaction ? "ready" : ""}>
            {unavailable(s, -1) || "Reaction ready"}
          </span>
          {extraReactions(s).map((name) => (
            <small key={name}>Extra · {name}</small>
          ))}
        </>
      )}
      {turn.haste && <small>1 for Strike or Stride</small>}
      {turn.delayed && (
        <button onClick={() => open("Use action", "Return from Delay")}>
          Return from Delay
        </button>
      )}
      {turn.ready && (
        <button
          disabled={!!unavailable(s, -1)}
          onClick={() => open("Use action", "Readied action")}
        >
          Readied · {turn.ready.action}
        </button>
      )}

      <button
        className="advance"
        title="Advance six seconds and resolve turn effects"
        onClick={advance}
      >
        {turn.manualActions ? "Next round" : "Next turn"}
      </button>
      <button
        className="link"
        onClick={() => run({ kind: "mode", mode: "Exploration" })}
      >
        End encounter
      </button>
      {reminders.length > 0 && (
        <div className="roundreminders">
          <b>Before round {roundNumber(turn) + 1}</b>
          <ul>
            {reminders.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
