import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  makeRuling,
  progressFields,
  type Ruling,
} from "../../packages/domain/gm-rulings.ts";
import type { GmState } from "../../packages/domain/gm-session.ts";
import { Num, Field, str, num } from "./shared.tsx";

type Scope = "Story" | "Encounter" | "Challenge";
export const RulingContext = createContext<((scope: Scope) => void) | null>(
  null,
);
export function RuleInstead({ scope }: { scope: Scope }) {
  const open = useContext(RulingContext);
  return (
    open && (
      <button type="button" onClick={() => open(scope)}>
        Make a GM ruling
      </button>
    )
  );
}

const labels: Record<string, string> = {
  points: "Points",
  goal: "Goal",
  awareness: "Awareness",
  alarm: "Alarm",
  edge: "Edge",
  followers: "Followers",
  score: "Reputation",
  hp: "Vehicle HP",
  motion: "Motion (ft)",
  day: "Day",
  left: "Activities left",
};

export function GmRuling({
  state,
  initial,
  selected,
  close,
  save,
  busy,
  problem,
}: {
  state: GmState;
  initial: Scope;
  selected: string;
  close: () => void;
  save: (state: GmState, reason: string) => void;
  busy: boolean;
  problem: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, fail] = useState("");
  const [scope, choose] = useState(initial);
  const [target, pick] = useState("");
  const [replace, substitute] = useState(false);
  const [track, select] = useState(selected);
  const [revive, recover] = useState(false);
  const b = state.battle;
  const f =
    b?.fighters.find(
      (t) => t.id === (target || b.pending?.results[0]?.target || b.current),
    ) ?? b?.fighters[0];
  const challenge =
    state.challenges.find((c) => c.name === track) ?? state.challenges[0];
  const progress = challenge && progressFields(challenge.data);
  const blocked = b?.paused || b?.fighters.some((t) => t.heroicRecovery);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="gm-ruling"
      ref={ref}
      aria-labelledby="ruling-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
    >
      <div className="modalhead wrap">
        <h2 className="grow" id="ruling-title">
          GM ruling
        </h2>
        <button
          type="button"
          aria-label="Close ruling"
          disabled={busy}
          onClick={close}
        >
          Close
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const input: Ruling = { note: str(data, "note") };
          if (scope === "Challenge") {
            input.challenge = challenge.name;
            input.changes = Object.fromEntries(
              Object.keys(progress).map((k) => [k, num(data, k)]),
            );
            input.advance = data.has("advance");
          }
          if (scope === "Encounter" && f) {
            input.target = f.id;
            input.replace = data.has("replace");
            input.revive = data.has("revive");
            for (const k of ["hp", "actions", "attacks", "rounds"] as const)
              if (str(data, k)) input[k] = num(data, k);
            if (str(data, "position")) input.position = str(data, "position");
            const order = str(data, "order");
            if (order.startsWith("before:")) input.before = order.slice(7);
            if (order.startsWith("swap:")) input.swap = order.slice(5);
            if (str(data, "reaction"))
              input.reaction = str(data, "reaction") === "ready";
            input.condition = str(data, "condition");
          }
          try {
            save(makeRuling(state, input), "GM ruling");
            fail("");
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        <fieldset disabled={busy}>
          <small>
            GM only · Undo available · Player sheets stay unchanged.
          </small>
          <div className="wrap" role="group" aria-label="Ruling applies to">
            {(["Story", "Encounter", "Challenge"] as const)
              .filter(
                (s) => s === "Story" || (s === "Encounter" ? b : challenge),
              )
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={s === scope}
                  onClick={() => {
                    choose(s);
                    fail("");
                  }}
                >
                  {s}
                </button>
              ))}
          </div>
          <label>
            Private ruling
            <textarea
              name="note"
              autoFocus={scope === "Story"}
              maxLength={400}
              placeholder="What changes this time? Optional with a change."
            />
          </label>
          {scope === "Encounter" && b && f && (
            <>
              {blocked ? (
                <p>
                  Resume play and resolve Heroic Recovery before editing the
                  encounter. You can still record a story ruling.
                </p>
              ) : (
                <>
                  {b.pending && (
                    <label className="row">
                      <input
                        type="checkbox"
                        name="replace"
                        checked={replace}
                        onChange={(e) => substitute(e.target.checked)}
                      />
                      Replace {b.pending.action} entirely. Skip its automatic
                      effects and keep spent costs.
                    </label>
                  )}
                  {(!b.pending || replace) && (
                    <>
                      <label>
                        Participant
                        <select
                          value={f.id}
                          onChange={(e) => {
                            pick(e.target.value);
                            recover(false);
                          }}
                        >
                          {b.fighters.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <div className="gm-fields" key={f.id}>
                        <Num
                          title={"Set HP · " + f.hp + "/" + f.maxHp}
                          name="hp"
                          max={f.maxHp}
                          required={false}
                        />
                        <Num
                          title="Actions left"
                          name="actions"
                          max={10}
                          value={f.actions}
                        />
                        <Num
                          title="Attacks made"
                          name="attacks"
                          max={100}
                          value={f.attacks}
                        />
                        <label>
                          Reaction
                          <select name="reaction" defaultValue="">
                            <option value="">
                              Keep {f.reaction ? "ready" : "spent"}
                            </option>
                            <option value="ready">Restore</option>
                            <option value="spent">Spend</option>
                          </select>
                        </label>
                        <Field
                          title="Move to"
                          name="position"
                          required={false}
                        />
                        <Field
                          title="Add private condition"
                          name="condition"
                          required={false}
                        />
                        <Num
                          title="Public countdown (rounds)"
                          name="rounds"
                          required={false}
                          value={b.countdown}
                        />
                        {b.order.length > 1 && b.order.includes(f.id) && (
                          <label>
                            Initiative order
                            <select name="order" defaultValue="">
                              <option value="">Keep order</option>
                              {b.order
                                .filter((id) => id !== f.id)
                                .flatMap((id) => {
                                  const name = b.fighters.find(
                                    (t) => t.id === id,
                                  )!.name;
                                  return [
                                    <option
                                      key={"before:" + id}
                                      value={"before:" + id}
                                    >
                                      Move before {name}
                                    </option>,
                                    <option
                                      key={"swap:" + id}
                                      value={"swap:" + id}
                                    >
                                      Swap with {name}
                                    </option>,
                                  ];
                                })}
                            </select>
                          </label>
                        )}
                      </div>
                      {(f.kind === "npc" || f.kind === "pc") &&
                        (!f.hp ||
                          f.out ||
                          f.effects.some((e) =>
                            /^(dead|dying|unconscious)$/i.test(e.label.trim()),
                          )) && (
                          <label className="row">
                            <input
                              type="checkbox"
                              name="revive"
                              checked={revive}
                              onChange={(e) => recover(e.target.checked)}
                            />
                            Return to play and clear Dead, Dying and
                            Unconscious. Minimum 1 HP.
                          </label>
                        )}
                      <small>
                        Conditions ignore immunity. Track costs here or in the
                        action tracker.
                      </small>
                    </>
                  )}
                </>
              )}
            </>
          )}
          {scope === "Challenge" && challenge && (
            <>
              <label>
                Challenge to adjust
                <select
                  value={challenge.name}
                  onChange={(e) => select(e.target.value)}
                >
                  {state.challenges.map((c) => (
                    <option key={c.name}>{c.name}</option>
                  ))}
                </select>
              </label>
              <div className="gm-fields" key={challenge.name}>
                {Object.entries(progress).map(([k, v]) => (
                  <label key={k}>
                    {labels[k]}
                    <input
                      name={k}
                      type="number"
                      step={k === "left" ? 0.5 : 1}
                      defaultValue={v}
                      required
                    />
                  </label>
                ))}
                {"obstacle" in challenge.data && (
                  <label className="row">
                    <input name="advance" type="checkbox" />
                    Pass obstacle {challenge.data.obstacle} and reset points
                    even if short or alarmed
                  </label>
                )}
                {challenge.data.type === "Duel" && (
                  <small>
                    Record the decision here. Choose Finish in Challenges to end
                    the duel.
                  </small>
                )}
              </div>
            </>
          )}
        </fieldset>
        <div className="ruling-save">
          {(error || problem) && (
            <p role="alert" className="error">
              {error || problem}
            </p>
          )}
          <button
            className="primary"
            disabled={
              busy ||
              (scope === "Encounter" && !!(blocked || (b?.pending && !replace)))
            }
          >
            Save ruling
          </button>
        </div>
      </form>
      {!!state.rulings?.length && (
        <section>
          <h3>Recent rulings</h3>
          {state.rulings.slice(0, 5).map((r, i) => (
            <p key={i}>{r}</p>
          ))}
        </section>
      )}
    </dialog>
  );
}
