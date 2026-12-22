import { useState } from "react";
import {
  pendingSave,
  repeatDefense,
  repeatOutcome,
} from "../../packages/domain/repeat-saves.ts";
import { incomingCheck } from "../../packages/domain/play.ts";
import type { Op } from "../../packages/domain/model.ts";
import { D20, useD20 } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

export function RepeatSave({ origin }: { origin?: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const e = pendingSave(s, origin)!;
  const { defense, traits, incapacitation, benefit, rank } = repeatDefense(
    s,
    e,
  );
  const info = incomingCheck(s, defense, traits, "", true);
  const roll = useD20(info.total, String(e.sourceDC ?? ""), defense);
  const [skip, setSkip] = useState(false);
  const outcome =
    skip || roll.grade
      ? repeatOutcome(s, e, skip ? null : roll.grade!)
      : undefined;
  const atEnd = e.repeat === "Turn end";
  const advance =
    atEnd &&
    !s.persistent?.length &&
    !(s.air?.rounds === 0 && !s.turn?.breathSave) &&
    !s.effects.some((x) => x !== e && x.repeat === "Turn end" && !x.repeatDone);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (!outcome) return;
        const ops: Op[] = [];
        if (!skip) ops.push(roll.op(e.origin + " · " + defense));
        ops.push({
          kind: "repeatSave",
          origin: e.origin!,
          grade: skip ? null : roll.grade!,
        });
        if (advance) ops.push({ kind: "nextTurn" });
        run(ops);
      }}
    >
      <b>
        {e.origin} · {e.label}
        {e.label === "Slowed" ? " " + e.value : ""}
      </b>
      <p>
        {e.label === "Slowed"
          ? "Success reduces Slowed by 1. Failure adds 1 and critical failure adds 2. Losing all your actions to this effect turns you to stone."
          : (atEnd
              ? "At turn end, "
              : "When ordered to act against your nature, ") +
            "a successful Will save ends this effect."}
      </p>
      {!skip && (
        <>
          {incapacitation && (
            <small>
              Incapacitation · your level exceeds twice rank {rank}. Improve the
              result by one degree.
            </small>
          )}
          {benefit && <small>{benefit} applies</small>}
          <D20
            title={defense + " save"}
            explanation={info.explanation}
            roll={roll}
            dcLabel="Save DC"
            report="save"
            fixedDC={e.sourceDC !== undefined}
            lockedDC
            result={
              outcome?.grade
                ? outcome.grade + " · " + outcome.result
                : undefined
            }
          />
        </>
      )}
      {defense === "Will" && atEnd && (
        <label className="row">
          <input
            type="checkbox"
            checked={skip}
            onChange={(ev) => setSkip(ev.target.checked)}
          />{" "}
          Decline this turn’s save
        </label>
      )}
      {atEnd && !advance && (
        <small>
          Choose {s.turn?.manualActions ? "Next round" : "Next turn"} again
          after this save to finish resolving the turn.
        </small>
      )}
      <Footer title="Review" disabled={!outcome} />
    </form>
  );
}
