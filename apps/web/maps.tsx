import { useEffect, useRef, useState } from "react";
import type { MapDraft, MapLibrary, PlayerMapState } from "../api/maps.ts";
import type { GmSession } from "../api/gm-session.ts";
import type { Npc } from "../../packages/domain/npcs.ts";
import {
  prepare,
  updateLibrary,
} from "../../packages/domain/encounter-plan.ts";
import { api } from "./shared.tsx";
import { useAccount } from "./accounts.tsx";
import { mapBackups, type EditorDraft } from "./map-autosave.ts";
import { MapEditor } from "./map-editor.tsx";
import { GmMapPlay, PlayerMapPlay } from "./map-play.tsx";
import "./maps.css";

// Poll only while someone is actually looking at a map. Discard a late
// observation if an action has since started, even after the action completes.
function useMapFeed<T>(id: string, actor?: string) {
  const [data, set] = useState<T>();
  const [error, fail] = useState("");
  const [busy, saving] = useState(false);
  const [attempt, refresh] = useState(0);
  const generation = useRef(0);
  const [editing, edit] = useState(false);
  const poll = async () => {
    const ticket = ++generation.current;
    try {
      const next = await api<T>(
        "maps",
        actor ? { id, actor, action: "view" } : { id, action: "library" },
      );
      if (ticket === generation.current) set(next);
    } catch (e) {
      if (ticket === generation.current) {
        set(undefined);
        fail((e as Error).message);
      }
    }
  };
  useEffect(() => {
    if (busy || editing) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    async function read() {
      await poll();
      if (current) timer = setTimeout(read, 2500);
    }
    void read();
    return () => {
      current = false;
      generation.current++;
      clearTimeout(timer);
    };
  }, [id, actor, busy, editing, attempt]);
  async function task(work: () => Promise<void>) {
    if (busy) return;
    generation.current++;
    fail("");
    saving(true);
    try {
      await work();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      saving(false);
    }
  }
  function send(op: object, done?: (next: T) => void) {
    return task(async () => {
      const next = await api<T>("maps", { id, actor, ...op });
      set(next);
      done?.(next);
    });
  }
  const status = error ? (
    <div role="alert" className="error map-tools">
      {error}
      <button
        onClick={() => {
          fail("");
          refresh(attempt + 1);
        }}
      >
        {editing ? "Dismiss" : "Refresh map"}
      </button>
    </div>
  ) : !data ? (
    <small>Loading map…</small>
  ) : null;
  return { data, task, send, status, busy, edit, clear: () => set(undefined) };
}

export function GmMaps({ id, level }: { id: string; level: number }) {
  const { user } = useAccount();
  const { data, task, send, status, busy, edit, clear } =
    useMapFeed<MapLibrary>(id);
  const [draft, setDraft] = useState<EditorDraft>();
  const [cards, list] = useState<Npc[]>([]);
  const [partyLevel, setLevel] = useState(level);
  const [adding, setAdding] = useState("");
  const [selected, pick] = useState("");
  const [confirm, ask] = useState("");
  const backups = !draft && data ? mapBackups(user.id, id) : [];
  function startEditing(map?: string, copy = false) {
    void task(async () => {
      const [session, source] = await Promise.all([
        api<GmSession>("gm-session", { id, action: "read" }),
        map
          ? (!copy && backups.find((b) => b.map === map)) ||
            api<MapDraft>("maps", { id, map, action: "edit" })
          : undefined,
      ]);
      list(session.state.npcs);
      setLevel(prepare(session.state, session.party, level).level);
      setDraft(
        copy && source?.plan
          ? {
              revision: 0,
              plan: {
                ...source.plan,
                name: ("Copy of " + source.plan.name).slice(0, 80),
              },
            }
          : (source ?? { revision: 0 }),
      );
      edit(true);
      ask("");
    });
  }
  async function create(card: Npc) {
    // The encounter may have changed while drawing the map. Append to the
    // latest library without adding the new NPC to any encounter.
    const { state, revision } = await api<GmSession>("gm-session", {
      id,
      action: "read",
    });
    const next = await api<GmSession>("gm-session", {
      id,
      action: "save",
      revision,
      reason: "Create NPC for map",
      state: updateLibrary(
        state,
        [...state.npcs, card],
        state.templates,
        false,
      ),
    });
    list(next.state.npcs);
    return next.state.npcs.find((n) => n.id === card.id)!;
  }
  function close() {
    // Refetch before exposing actions that need the new map revision.
    clear();
    setDraft(undefined);
    list([]);
    edit(false);
  }
  if (!data) return status;
  const { maps, party, run, revision, paused } = data;
  return (
    <section className="map-workspace" aria-label="Campaign maps">
      {status}
      {draft ? (
        <MapEditor
          source={draft}
          campaign={id}
          player={user.id}
          party={party}
          npcs={{ cards, partyLevel, create }}
          onClose={close}
        />
      ) : (
        <>
          {!!data.locations.length && (
            <div className="map-tools">
              <label className="grow">
                Campaign locations
                <select
                  value={selected || data.current || data.locations[0].id}
                  onChange={(e) => pick(e.target.value)}
                >
                  {data.locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.id === data.current
                        ? paused
                          ? " · paused"
                          : " · current"
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button
                disabled={busy}
                onClick={() => {
                  const choice =
                    data.locations.find(
                      (l) => l.id === (selected || data.current),
                    ) ?? data.locations[0];
                  void send(
                    {
                      action: "showInstance",
                      instance: choice.id,
                      revision: choice.revision,
                      visit: data.visit,
                    },
                    () => ask(""),
                  );
                }}
              >
                Show location
              </button>
            </div>
          )}
          {run && (
            <>
              <div className="map-tools">
                <div className="grow">
                  <small>{paused ? "Paused" : "Live map"} · GM view</small>
                  <h2>{run.plan.name}</h2>
                </div>
                <button
                  disabled={busy}
                  onClick={() =>
                    void send({ action: paused ? "resume" : "pause", revision })
                  }
                >
                  {paused ? "Resume map" : "Pause map"}
                </button>
                <button disabled={busy} onClick={() => ask("finish")}>
                  End map
                </button>
              </div>
              {confirm === "finish" && (
                <div className="notice map-tools">
                  <p className="grow">
                    End this session and clear positions, checks and
                    exploration? The saved map stays in your library.
                  </p>
                  <button onClick={() => ask("")}>Cancel</button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void send({ action: "finish", revision }, () => ask(""))
                    }
                  >
                    Confirm end
                  </button>
                </div>
              )}
              {paused ? (
                <p>
                  Players cannot access the map while paused. Positions and
                  exploration are saved.
                </p>
              ) : (
                <GmMapPlay
                  key={data.visit}
                  id={id}
                  location={{
                    id: data.current!,
                    name: run.plan.name,
                    revision,
                    run,
                    paused,
                    occurrences: data.occurrences,
                  }}
                  onConfirmed={() => void send({ action: "library" })}
                  run={run}
                  party={party}
                  busy={busy}
                  onOrder={(order) =>
                    void send({ action: "order", revision, order })
                  }
                />
              )}
            </>
          )}
          <div className="map-tools">
            <div className="grow">
              <h2>Map library</h2>
              <small>
                {run
                  ? "Create a location for a different visit or show a saved location above."
                  : "Maps are optional. Start a saved map to share it with assigned players."}
              </small>
            </div>
            <button
              className="primary"
              disabled={busy}
              onClick={() => startEditing()}
            >
              New map
            </button>
          </div>
          {backups.map((backup) => (
            <div className="map-tools notice" key={backup.map}>
              <span className="grow">
                Unsaved changes in this tab · {backup.plan.name || "New map"}
              </span>
              <button disabled={busy} onClick={() => startEditing(backup.map)}>
                Resume draft
              </button>
            </div>
          ))}
          {!maps.length && !backups.length && (
            <div className="map-empty">
              <h3>Build a scene</h3>
              <p>
                Start with a blank floor or explore the Sunken Archive example.
                Paint walls, add passages between floors and place your party.
              </p>
            </div>
          )}
          {maps.map((m) => (
            <div className="map-tools map-entry" key={m.id}>
              <b className="grow">{m.name}</b>
              {confirm === m.id ? (
                <>
                  <p>Delete this saved map?</p>
                  <button onClick={() => ask("")}>Cancel</button>
                  <button
                    disabled={busy}
                    onClick={() =>
                      void send(
                        { action: "delete", map: m.id, revision: m.revision },
                        () => ask(""),
                      )
                    }
                  >
                    Confirm delete
                  </button>
                </>
              ) : (
                <>
                  <button disabled={busy} onClick={() => startEditing(m.id)}>
                    Edit map
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => startEditing(m.id, true)}
                  >
                    Duplicate
                  </button>
                  <button disabled={busy} onClick={() => ask(m.id)}>
                    Delete map
                  </button>
                  {adding === m.id ? (
                    <form
                      className="map-tools"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = new FormData(e.currentTarget).get("name");
                        void task(async () => {
                          const result = await api<{ id: string }>("maps", {
                            action: "createInstance",
                            id,
                            map: m.id,
                            revision: m.revision,
                            name,
                          });
                          setAdding("");
                          pick(result.id);
                        });
                      }}
                    >
                      <label>
                        Location name
                        <input
                          name="name"
                          maxLength={80}
                          required
                          defaultValue={m.name}
                        />
                      </label>
                      <button disabled={busy}>Create location</button>
                      <button type="button" onClick={() => setAdding("")}>
                        Cancel
                      </button>
                    </form>
                  ) : (
                    <button disabled={busy} onClick={() => setAdding(m.id)}>
                      New location
                    </button>
                  )}
                  {!run && (
                    <button
                      disabled={busy}
                      className="primary"
                      onClick={() =>
                        void send({
                          action: "start",
                          map: m.id,
                          revision: m.revision,
                        })
                      }
                    >
                      Start map
                    </button>
                  )}
                </>
              )}
            </div>
          ))}
        </>
      )}
    </section>
  );
}

function LiveMap({ id, actor }: { id: string; actor: string }) {
  const { data, send, busy, status } = useMapFeed<PlayerMapState>(id, actor);
  const [roll, show] = useState<PlayerMapState["roll"]>();
  return (
    <section className="map-workspace" aria-label="Player map">
      {status}
      {data?.view ? (
        <PlayerMapPlay
          view={data.view}
          busy={busy}
          roll={roll}
          onMove={(move) =>
            void send({ action: "play", stamp: data.stamp, move }, (next) => {
              if (next.roll) show(next.roll);
            })
          }
        />
      ) : (
        data && (
          <p>
            No active map for this character. The GM can start a map and assign
            you a player token.
          </p>
        )
      )}
    </section>
  );
}

export function PlayerMaps({ id, actor }: { id: string; actor: string }) {
  const [open, toggle] = useState(false);
  return (
    <>
      <button onClick={() => toggle(!open)} aria-expanded={open}>
        {open ? "Close map" : "View map"}
      </button>
      {open && <LiveMap key={actor} id={id} actor={actor} />}
    </>
  );
}
