import { useState } from "react";
import type { GmSession } from "../api/gm-session.ts";
import type { MapLibrary } from "../api/maps.ts";
import type { Review } from "../api/map-transitions.ts";
import type { MapInstance, MapPosition } from "../../packages/domain/maps.ts";
import type { EncounterSetup } from "../../packages/domain/encounter-map.ts";
import type { Transition } from "../../packages/domain/map-transition.ts";
import { api } from "./shared.tsx";

type Props = {
  id: string;
  instance: string;
  plan: string;
  session: GmSession;
  location: MapInstance;
  setup: EncounterSetup;
  target?: MapPosition;
  onConfirmed: () => void;
  onConflict?: (fresh: GmSession) => void;
};
type Request = {
  command: Transition;
  id: string;
  instance: string;
  requestId: string;
  instanceRevision: number;
  gmRevision: number;
  visit: number;
};
function toggle(ids: string[] = [], key: string) {
  return ids.includes(key) ? ids.filter((k) => k !== key) : [...ids, key];
}
export function TransitionPanel({
  id,
  instance,
  plan,
  session,
  location,
  setup,
  target,
  onConfirmed,
  onConflict,
}: Props) {
  const [command, edit] = useState<Transition>();
  const [review, show] = useState<{ request: Request; result: Review }>();
  const [busy, wait] = useState(false);
  const [message, report] = useState("");
  const [error, fail] = useState("");
  const occurrence = location.occurrences.find((o) => o.plan === plan);
  const active = location.occurrences.filter((o) => o.status === "active");
  const present = occurrence?.status === "active";
  const people = session.state.npcs;
  function change(next?: Transition) {
    edit(next);
    show(undefined);
    report("");
    fail("");
  }
  async function submit(confirm: boolean) {
    if (!command || busy) return;
    wait(true);
    fail("");
    try {
      if (confirm && review) {
        await api("maps", {
          ...review.request,
          action: "confirmTransition",
          review: review.result.review,
        });
        change();
        report("Changes applied");
        onConfirmed();
      } else {
        const { visit, locations } = await api<MapLibrary>("maps", {
          action: "library",
          id,
        });
        const version = locations.find((l) => l.id === instance)?.revision;
        if (version === undefined) throw Error("Refresh this location.");
        const request = {
          id,
          instance,
          visit,
          command,
          instanceRevision: version,
          gmRevision: session.revision,
          requestId: crypto.randomUUID(),
        };
        const result = await api<Review>("maps", {
          ...request,
          action: "previewTransition",
        });
        show({ request, result });
      }
    } catch (e) {
      if ((e as { status?: number }).status === 409) {
        show(undefined);
        if (onConflict) {
          try {
            onConflict(
              await api<GmSession>("gm-session", { id, action: "read" }),
            );
          } catch (error) {
            fail((error as Error).message);
            return;
          }
        }
        onConfirmed();
      }
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const start = command?.action === "start";
  const replace = command?.replace;
  const entering = start || command?.action === "resume";
  const current =
    command?.action === "resume" && occurrence ? occurrence.setup : setup;
  const arrival = command?.action === "deploy";
  const name = (key: string) =>
    people.find((n) => n.id === key)?.name ??
    session.party.find((s) => s.id === key)?.name ??
    session.state.guests.find((g) => g.id === key)?.name ??
    "Former participant";
  return (
    <fieldset className="shift-panel" disabled={busy}>
      <div className="wrap">
        <b className="grow">
          {occurrence?.status === "active"
            ? "Active"
            : occurrence?.status === "suspended"
              ? "Suspended"
              : occurrence?.status === "completed"
                ? "Completed"
                : "Prepared"}
        </b>
        {!command && (
          <>
            {!present && (
              <button
                className="primary"
                onClick={() =>
                  change({
                    action: "start",
                    plan,
                    restart: occurrence?.status === "suspended",
                  })
                }
              >
                {occurrence?.status === "suspended"
                  ? "Start again"
                  : "Activate"}
              </button>
            )}
            {occurrence?.status === "suspended" && (
              <button onClick={() => change({ action: "resume", plan })}>
                Resume
              </button>
            )}
            {present && (
              <button onClick={() => change({ action: "suspend", plan })}>
                Suspend
              </button>
            )}
            {(present || occurrence?.status === "suspended") && (
              <button onClick={() => change({ action: "complete", plan })}>
                Complete
              </button>
            )}
          </>
        )}
      </div>
      {present && !command && (
        <div className="shift-cast">
          {occurrence.engagement.signals
            .filter((s) => !s.cut && !s.sent)
            .map((s) => (
              <button
                key={s.id}
                onClick={() => change({ action: "signal", plan, signal: s.id })}
              >
                Raise {s.name}
              </button>
            ))}
          {occurrence.slots
            .filter((s) => !s.absent && people.some((n) => n.id === s.id))
            .map((s) => {
              const placed = occurrence.posts.some(
                (p) => p.participant === s.id,
              );
              const action = placed ? "withdraw" : "deploy";
              return (
                <button
                  key={s.id}
                  disabled={!placed && s.awaitingSignal}
                  onClick={() => change({ action, plan, participant: s.id })}
                >
                  {placed ? "Withdraw " : "Deploy "}
                  {name(s.id)}
                </button>
              );
            })}
        </div>
      )}
      {command && (
        <>
          <strong>
            {command.action === "start"
              ? "Start encounter"
              : command.action[0].toUpperCase() + command.action.slice(1)}{" "}
            {command.participant
              ? name(command.participant)
              : (occurrence?.name ?? session.state.scene.name)}
          </strong>
          {command.restart && (
            <small>
              Starting again retires the saved shift and runs its setup again.
            </small>
          )}
          {entering && (
            <>
              {active.length > 0 && (
                <small>
                  Leave encounters unchecked to keep them active alongside this
                  one.
                </small>
              )}
              {active.map((o) => (
                <label key={o.id} className="row">
                  <input
                    type="checkbox"
                    checked={!!replace?.includes(o.plan)}
                    onChange={() =>
                      change({ ...command, replace: toggle(replace, o.plan) })
                    }
                  />
                  Replace {o.name}
                </label>
              ))}
              <label className="row">
                <input
                  type="checkbox"
                  checked={!!command.arrive}
                  onChange={(e) =>
                    change({ ...command, arrive: e.target.checked })
                  }
                />
                Use entry points for returning players
              </label>
              {start &&
                current.placements
                  .filter((p) => p.kind === "entry")
                  .map((p, i) => (
                    <label key={p.id}>
                      Entry {i + 1}
                      <select
                        value={
                          command.entries?.find((x) => x.entry === p.id)
                            ?.seat ?? ""
                        }
                        onChange={(e) =>
                          change({
                            ...command,
                            entries: [
                              ...(command.entries?.filter(
                                (x) => x.entry !== p.id,
                              ) ?? []),
                              ...(e.target.value
                                ? [{ entry: p.id, seat: e.target.value }]
                                : []),
                            ],
                          })
                        }
                      >
                        <option value="">Leave empty</option>
                        {session.party.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
              {current.placements.map((p) => {
                const key = p.participant;
                if (!key || !p.at || p.kind !== "npc") return null;
                const already = location.run.plan.tokens.some(
                  (t) => t.npc === key,
                );
                return (
                  <div key={key} className="wrap">
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={!!command.hold?.includes(key)}
                        onChange={() =>
                          change({
                            ...command,
                            hold: toggle(command.hold, key),
                          })
                        }
                      />
                      Hold back {name(key)}
                    </label>
                    {already && (
                      <label className="row">
                        <input
                          type="checkbox"
                          checked={!!command.move?.includes(key)}
                          onChange={() =>
                            change({
                              ...command,
                              move: toggle(command.move, key),
                            })
                          }
                        />
                        Move to new post
                      </label>
                    )}
                  </div>
                );
              })}
            </>
          )}
          {arrival && (
            <div className="wrap">
              <small>
                {command.to
                  ? "Selected point · " +
                    (Math.floor(command.to.x) + 1) +
                    ", " +
                    (Math.floor(command.to.y) + 1)
                  : "Use the saved arrival point or select a destination on the board."}
              </small>
              <button
                disabled={!target}
                onClick={() => change({ ...command, to: target })}
              >
                Use selected point
              </button>
            </div>
          )}
          {review?.result.issues.map((issue, i) => (
            <div key={i} className="notice">
              {issue.message}
              {issue.choices.map((choice) => (
                <button
                  key={choice}
                  onClick={() =>
                    change(
                      choice === "hold"
                        ? { ...command, hold: toggle(command.hold, issue.id) }
                        : {
                            ...command,
                            govern: [
                              ...(command.govern?.filter(
                                (g) => g.participant !== issue.id,
                              ) ?? []),
                              { participant: issue.id, plan: choice },
                            ],
                          },
                    )
                  }
                >
                  {choice === "hold"
                    ? "Hold back"
                    : (location.occurrences.find((o) => o.plan === choice)
                        ?.name ?? session.state.scene.name)}
                </button>
              ))}
            </div>
          ))}
          {review && (
            <div className="shift-diff">
              {review.result.changes.map((row, i) => (
                <div key={i}>
                  <span>{row.before}</span>
                  <b>→ {row.after}</b>
                  {start && setup.changes.some((c) => c.id === row.id) && (
                    <button
                      className="link"
                      onClick={() =>
                        change({
                          ...command,
                          skip: toggle(command.skip, row.id),
                        })
                      }
                    >
                      Skip change
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
          {command.skip?.map((key) => (
            <button
              key={key}
              className="link"
              onClick={() =>
                change({ ...command, skip: toggle(command.skip, key) })
              }
            >
              Restore skipped change
            </button>
          ))}
          <div className="wrap">
            <button onClick={() => change()}>Cancel</button>
            {!review || review.result.issues.length ? (
              <button className="primary" onClick={() => void submit(false)}>
                Preview changes
              </button>
            ) : (
              <button className="primary" onClick={() => void submit(true)}>
                Confirm changes
              </button>
            )}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {message && <small role="status">{message}</small>}
    </fieldset>
  );
}
