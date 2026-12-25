import { useEffect, useState } from "react";
import { PlayerInbox } from "./table.tsx";
import type { Participation } from "../api/participation.ts";
import {
  playerDisplay,
  type PlayerDisplay,
} from "../../packages/domain/participation.ts";
import { api, Card, str, useRoster } from "./shared.tsx";
import type { PlannerProps } from "./encounter-plan.tsx";

function PublicOrder({ display }: { display: PlayerDisplay }) {
  const { battle, events } = display;
  return (
    <div className="notice">
      {battle ? (
        <>
          <b>
            {battle.round === null
              ? "Collecting initiative"
              : "Round " + battle.round}
            {battle.paused ? " · Paused" : ""}
          </b>
          {battle.objective && <p>{battle.objective}</p>}
          {battle.countdown !== undefined && (
            <p>Countdown · {battle.countdown} rounds</p>
          )}
          {battle.order.length > 0 && (
            <ol aria-label="Public initiative order">
              {battle.order.map((actor, i) => (
                <li key={i} aria-current={actor.current ? "step" : undefined}>
                  {actor.current ? (
                    <b>{actor.name} · Current turn</b>
                  ) : (
                    actor.name
                  )}
                  {actor.effects.map((e, j) => (
                    <small key={j}>
                      {e.label} {e.value}
                    </small>
                  ))}
                </li>
              ))}
            </ol>
          )}
        </>
      ) : (
        <small>No encounter running.</small>
      )}
      {display.sharedItems && (
        <div>
          <b>Party items</b>
          <p>{display.sharedItems}</p>
        </div>
      )}
      {events.toReversed().map((event, i) => (
        <p key={i}>{event}</p>
      ))}
    </div>
  );
}

export function PlayerTable({ id, actor }: { id: string; actor: string }) {
  const [open, setOpen] = useState(false);
  const [attempt, refresh] = useState(0);
  const [snapshot, update] = useState<Participation>();
  const own = snapshot?.display.battle?.order.find(
    (row) => row.initiativeRecorded !== undefined,
  );
  const [error, fail] = useState("");
  const { task, busy } = useRoster();
  useEffect(() => {
    if (busy) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const info = await api<Participation>("participation", {
          action: "read",
          id,
          actor,
        });
        if (current) {
          update(info);
          fail("");
        }
      } catch (e) {
        if (current) {
          update(undefined);
          fail((e as Error).message);
        }
      }
      if (current && open) timer = setTimeout(load, 4000);
    }
    void load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [id, actor, open, busy, attempt]);
  return (
    <>
      <button
        onClick={() => {
          setOpen(!open);
          fail("");
        }}
      >
        {open ? "Close table" : "View encounter"}
      </button>
      {error && <small role="alert">{error}</small>}
      {snapshot && (
        <>
          <p>
            Share current, maximum and temporary HP, AC, saves, Perception and
            Speed with the GM. Stopping sharing prevents future updates. Values
            already copied into an encounter can remain in its history.
          </p>
          <button
            disabled={busy}
            onClick={() =>
              task(async () => {
                update(
                  await api<Participation>("participation", {
                    action: "share",
                    id,
                    actor,
                    selection: snapshot.selection,
                    enabled: !snapshot.shared,
                  }),
                );
              })
            }
          >
            {snapshot.shared
              ? "Stop sharing combat stats"
              : "Share combat stats"}
          </button>
          {open && (
            <>
              <PublicOrder display={snapshot.display} />
              <PlayerInbox
                id={id}
                actor={actor}
                stamp={snapshot.stamp}
                refreshOrder={() => refresh((n) => n + 1)}
                before={!snapshot.display.battle}
                recorded={own?.initiativeRecorded}
                accepted={snapshot.accepted}
              />
            </>
          )}
        </>
      )}
    </>
  );
}

export function Publish({ state, save, id }: PlannerProps & { id: string }) {
  const battle = state.battle;
  return (
    <>
      <Card title="Player display" icon="users">
        <small>
          Players see this order, public objectives and announcements. Hidden
          combatants and reserves remain private.{" "}
          {state.battleSource &&
            "Showing a name here leaves the map disguise and line of sight unchanged."}
        </small>
        <PublicOrder display={playerDisplay(state)} />
        <a href={"#display=" + id} rel="noopener noreferrer" target="_blank">
          Open player display in a new tab
        </a>
        <small>
          Project this tab from your signed-in device. Players on other devices
          can use View encounter in Player mode.
        </small>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const event = str(data, "event");
            const scope =
              battle && data.has("temporary")
                ? "encounterAnnouncements"
                : "announcements";
            save(
              {
                ...state,
                [scope]: [...state[scope], event].slice(-100),
              },
              "Announce to table",
            );
            e.currentTarget.reset();
          }}
        >
          <label>
            Public announcement
            <input name="event" required maxLength={500} pattern=".*\S.*" />
          </label>
          <div className="wrap">
            {battle && (
              <label className="row">
                <input name="temporary" type="checkbox" defaultChecked />
                Only this encounter
              </label>
            )}
            <button>Announce to table</button>
            {state.announcements.length + state.encounterAnnouncements.length >
              0 && (
              <button
                type="button"
                onClick={() =>
                  save(
                    { ...state, announcements: [], encounterAnnouncements: [] },
                    "Clear announcements",
                  )
                }
              >
                Clear announcements
              </button>
            )}
          </div>
        </form>
        <details>
          <summary>Shared story items</summary>
          <form
            key={state.sharedItems}
            onSubmit={(e) => {
              e.preventDefault();
              save(
                {
                  ...state,
                  sharedItems: str(new FormData(e.currentTarget), "items"),
                },
                "Update shared story items",
              );
            }}
          >
            <label>
              Items and holders
              <textarea
                name="items"
                maxLength={500}
                defaultValue={state.sharedItems}
                placeholder="Brass key with Edda, ledger page with Tavi"
              />
            </label>
            <small>
              Visible to players across encounters. Clear this field to remove
              the note. Personal inventories stay unchanged.
            </small>
            <button>Save shared items</button>
          </form>
        </details>
      </Card>
      {battle && (
        <Card title="Visibility" icon="settings">
          {battle.fighters.map((f) => (
            <form
              key={f.id + JSON.stringify([f.alias, f.visibility, f.effects])}
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                const next = structuredClone(battle);
                const updated = next.fighters.find((a) => a.id === f.id)!;
                updated.visibility = str(
                  data,
                  "visibility",
                ) as typeof f.visibility;
                updated.alias = str(data, "alias");
                updated.effects.forEach((effect, i) => {
                  effect.public = data.has("effect" + i);
                });
                save(
                  { ...state, battle: next },
                  "Update visibility for " + f.name,
                );
              }}
            >
              <div className="gm-fields">
                <label>
                  {f.name} visibility
                  <select defaultValue={f.visibility} name="visibility">
                    <option value="hidden">Hidden</option>
                    <option value="anonymous">Anonymous</option>
                    <option value="named">Show name</option>
                  </select>
                </label>
                <label>
                  Public alias
                  <input name="alias" defaultValue={f.alias} maxLength={100} />
                </label>
                <button>Update visibility</button>
              </div>
              {f.effects.map((effect, i) => (
                <label className="row" key={i}>
                  <input
                    type="checkbox"
                    name={"effect" + i}
                    defaultChecked={effect.public}
                  />
                  Show {effect.label}
                </label>
              ))}
            </form>
          ))}
        </Card>
      )}
    </>
  );
}

// This tab never mounts the roster, selected character or private GM tools.
export function Projector({ id }: { id: string }) {
  const [display, show] = useState<PlayerDisplay>();
  const [error, fail] = useState("");
  useEffect(() => {
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const data = await api<PlayerDisplay>("participation", {
          action: "project",
          id,
        });
        if (current) {
          show(data);
          fail("");
        }
      } catch (e) {
        if (current) {
          show(undefined);
          fail((e as Error).message);
        }
      }
      if (current) timer = setTimeout(load, 3000);
    }
    void load();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [id]);
  return (
    <main className="container gm-projector">
      <h1>Encounter</h1>
      {display ? (
        <PublicOrder display={display} />
      ) : (
        <p>{error || "Connecting to the table…"}</p>
      )}
    </main>
  );
}
