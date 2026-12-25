import { useEffect, useState } from "react";
import type { GmSession } from "../api/gm-session.ts";
import type { MapLibrary } from "../api/maps.ts";
import {
  type MapInstance,
  type MapToken,
  type Point,
  type MapObject,
  layerTiles,
  isDoor,
  mapSkills,
} from "../../packages/domain/maps.ts";
import { npcArt } from "../../packages/domain/npcs.ts";
import type {
  EncounterSetup,
  Placement,
  EnvironmentChange,
} from "../../packages/domain/encounter-map.ts";
import { api } from "./shared.tsx";
import { MapBoard } from "./map-board.tsx";
import { groundFloor, highestFirst, tileKey } from "./map-editor-tools.ts";
import { MiniaturePicker } from "./miniature-picker.tsx";
import { Miniature } from "./map-miniature.tsx";
import { TransitionPanel } from "./map-transition.tsx";
import "./encounter-map.css";

type Props = {
  id: string;
  session: GmSession;
  onSaved: (session: GmSession) => void;
  onTransition: () => void;
};
export function EncounterMap(props: Props) {
  const [open, toggle] = useState(false);
  const attached = !!props.session.state.mapSetupId;
  return (
    <section className="card encounter-location" aria-label="Encounter map">
      <div className="map-tools">
        <h2 className="grow">Encounter map</h2>
        {!attached && !open && <small>No map</small>}
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          {open ? "Close setup" : attached ? "Map setup" : "Attach map"}
        </button>
      </div>
      {open && <Setup {...props} />}
    </section>
  );
}
type ObjectChange = Extract<EnvironmentChange, { kind: "object" }>;
function Scenery({
  object: o,
  base,
  save,
}: {
  object: MapObject;
  base: ObjectChange;
  save: (change?: ObjectChange) => void;
}) {
  const d = base.discovery;
  const lockable = isDoor(o.kind) || o.kind === "chest" || o.kind === "lever";
  const trap = ["trap", "dart-trap", "pit", "trapdoor"].includes(o.kind);
  return (
    <div className="map-play-section">
      <h3>{o.name}</h3>
      {lockable && (
        <label>
          Door or object state
          <select
            value={
              base.open
                ? "open"
                : base.locked
                  ? "lock"
                  : base.open === false
                    ? "close"
                    : base.locked === false
                      ? "unlock"
                      : ""
            }
            onChange={(e) => {
              const value = e.target.value;
              save({
                ...base,
                open:
                  value === "open"
                    ? true
                    : ["close", "lock"].includes(value)
                      ? false
                      : undefined,
                locked:
                  value === "lock"
                    ? true
                    : ["open", "unlock"].includes(value)
                      ? false
                      : undefined,
              });
            }}
          >
            <option value="">Keep current state</option>
            <option value="open">Unlock and open</option>
            <option value="close">Close</option>
            <option value="lock">Close and lock</option>
            <option value="unlock">Unlock</option>
          </select>
        </label>
      )}
      {trap && (
        <label>
          Trap
          <select
            value={base.armed === undefined ? "" : String(base.armed)}
            onChange={(e) =>
              save({
                ...base,
                armed: e.target.value ? e.target.value === "true" : undefined,
              })
            }
          >
            <option value="">Keep current state</option>
            <option value="true">Arm</option>
            <option value="false">Disarm</option>
          </select>
        </label>
      )}
      <label>
        Discovery
        <select
          value={d?.mode ?? ""}
          onChange={(e) => {
            const mode = e.target.value;
            save({
              ...base,
              discovery:
                mode === "hidden" || mode === "mystery"
                  ? {
                      mode,
                      dc: o.dc ?? 15,
                      range: o.range ?? 10,
                      skill: o.skill ?? "Perception",
                    }
                  : mode
                    ? { mode: "public" }
                    : undefined,
            });
          }}
        >
          <option value="">Keep current discovery</option>
          <option value="public">Reveal</option>
          <option value="mystery">Mystery</option>
          <option value="hidden">Hide</option>
        </select>
      </label>
      {d && d.mode !== "public" && (
        <>
          <label>
            Search skill
            <select
              value={d.skill}
              onChange={(e) =>
                save({
                  ...base,
                  discovery: { ...d, skill: e.target.value as typeof d.skill },
                })
              }
            >
              {mapSkills.map((skill) => (
                <option key={skill}>{skill}</option>
              ))}
            </select>
          </label>
          {(["dc", "range"] as const).map((k) => (
            <label key={k}>
              {k === "dc" ? "Search DC" : "Range (ft)"}
              <input
                type="number"
                min={1}
                max={k === "dc" ? 60 : 120}
                value={d[k]}
                onChange={(e) =>
                  save({
                    ...base,
                    discovery: { ...d, [k]: Number(e.target.value) },
                  })
                }
              />
            </label>
          ))}
        </>
      )}
      <button className="link" onClick={() => save()}>
        Clear object changes
      </button>
    </div>
  );
}

function Setup({ id, session, onSaved, onTransition }: Props) {
  const { state } = session;
  const plan = state.activeEncounter!;
  const [library, list] = useState<MapLibrary>();
  const [location, show] = useState<MapInstance>();
  const [draft, set] = useState<EncounterSetup>();
  const [dirty, mark] = useState(false);
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [picking, pick] = useState(true);
  const [selected, select] = useState("");
  const [layerId, floor] = useState("");
  const [point, aim] = useState<Point>();
  const [scenery, mode] = useState(false);
  const [reserves, hold] = useState(new Map<string, boolean>());
  const [recovery, chooseSource] = useState("");
  const [original, review] = useState<MapToken[]>();
  const [links, link] = useState<string[]>([]);
  const [newMap, design] = useState("");
  const [version, refresh] = useState(0);
  const maps = <T,>(action: string, params: object = {}) =>
    api<T>("maps", { action, id, ...params });
  function open(instance: MapInstance, setup?: EncounterSetup) {
    show(instance);
    set(setup ?? { instance: instance.id, placements: [], changes: [] });
    pick(false);
    floor(groundFloor(instance.run.plan).id);
    mark(!setup);
    select("");
    aim(undefined);
    hold(new Map());
  }
  async function task(work: () => Promise<void>) {
    wait(true);
    fail("");
    try {
      await work();
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    let live = true;
    void task(async () => {
      const [data, setup] = await Promise.all([
        maps<MapLibrary>("library"),
        maps<EncounterSetup | null>("readSetup", { plan }),
      ]);
      const value =
        setup &&
        (await maps<MapInstance>("inspectInstance", {
          instance: setup.instance,
        }));
      if (!live) return;
      list(data);
      if (setup && value) open(value, setup);
    });
    return () => {
      live = false;
    };
  }, [id, plan, version]);
  function edit(next: EncounterSetup) {
    set(next);
    mark(true);
  }
  async function save(setup: EncounterSetup | null) {
    const next = await api<GmSession>("gm-session", {
      id,
      action: "saveSetup",
      plan,
      revision: session.revision,
      setup,
      reserveEdits: Array.from(reserves, ([participant, reserve]) => ({
        participant,
        reserve,
      })),
    });
    onSaved(next);
    mark(false);
    hold(new Map());
    if (!setup) {
      show(undefined);
      set(undefined);
      pick(true);
    }
  }
  const source =
    library?.legacy.find((l) => l.id === recovery) ?? library?.legacy[0];
  const designMap =
    library?.maps.find((m) => m.id === newMap) ?? library?.maps[0];
  const board = location?.run.plan;
  const layer =
    board && (board.layers.find((l) => l.id === layerId) ?? groundFloor(board));
  const chosen = draft?.changes.find(
    (c) => c.layer === layer?.id && c.kind === "look",
  );
  const look = layer?.looks.find(
    (v) => v.id === (chosen?.look ?? layer.active),
  );
  const tiles = board && layer && look ? layerTiles(board, layer, look) : {};
  const object = point && tiles[tileKey(point)]?.object;
  const patch = draft?.changes.find(
    (c): c is ObjectChange =>
      c.kind === "object" &&
      c.layer === layer?.id &&
      c.look === look?.id &&
      c.object === object?.id,
  );
  const included = (key: string) =>
    !state.slots.some((s) => s.id === key && s.absent);
  const people = [
    ...session.party
      .filter((p) => included(p.id))
      .map((p) => ({ name: p.name, id: p.id, kind: "seat" as const })),
    ...state.guests
      .filter((p) => included(p.id))
      .map((p) => ({ name: p.name, id: p.id, kind: "guest" as const })),
    ...state.npcs
      .filter((n) => state.slots.some((s) => s.id === n.id && !s.absent))
      .map((n) => ({ name: n.name, id: n.id, kind: "npc" as const })),
    ...(draft?.placements
      .filter((p) => p.kind === "entry")
      .map((p, i) => ({
        name: "Entry " + (i + 1),
        id: p.id,
        kind: "entry" as const,
      })) ?? []),
  ];
  const person = people.find((p) => p.id === selected);
  const card = state.npcs.find((n) => n.id === selected);
  const suggestion = card ? npcArt(card) : "adventurer";
  const slot = state.slots.find((s) => s.id === selected);
  const reserved = (key: string) =>
    reserves.get(key) ??
    state.slots.find((s) => s.id === key)?.reserve ??
    false;
  const posts = draft?.placements ?? [];
  const find = (key: string) =>
    posts.find((p) => (p.participant ?? p.id) === key);
  const post = find(selected);
  function update(key: string, changes: Partial<Placement>) {
    const p = people.find((p) => p.id === key);
    if (!draft || !p) return;
    const prior = find(key);
    const next: Placement = {
      kind: p.kind,
      participant: p.kind === "entry" ? undefined : key,
      id: crypto.randomUUID(),
      ...prior,
      ...changes,
    };
    edit({ ...draft, placements: [...posts.filter((p) => p !== prior), next] });
  }
  function place(key: string, p: Point) {
    if (!layer || !draft) return;
    aim(p);
    if (scenery && !key) return;
    const at = { ...p, layer: layer.id };
    if (key === "new") {
      const id = crypto.randomUUID();
      edit({ ...draft, placements: [...posts, { id, kind: "entry", at }] });
      select(id);
    } else if (key) {
      select(key);
      mode(false);
      update(key, { at });
    }
  }
  const tokens: MapToken[] = posts.flatMap((p) => {
    if (!p.at || p.at.layer !== layer?.id) return [];
    const key = p.participant ?? p.id,
      npc = state.npcs.find((n) => n.id === key);
    return [
      {
        ...p.at,
        id: p.id,
        kind: p.kind === "npc" ? (p.creature ? "creature" : "npc") : "player",
        name:
          p.alias ?? people.find((p) => p.id === key)?.name ?? "Unavailable",
        art: p.art ?? (npc ? npcArt(npc) : undefined),
        reserve: reserved(key),
      },
    ];
  });
  const active =
    location?.occurrences.filter((o) => o.status === "active") ?? [];
  return (
    <fieldset disabled={busy} className="map-workspace">
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {busy && !library && <small>Loading map setup…</small>}
      {picking && library && (
        <>
          {source && (
            <section className="map-play-section">
              <h3>Recovered placements</h3>
              <label>
                Original map
                <select
                  disabled={busy || !!original}
                  value={source.id}
                  onChange={(e) => chooseSource(e.target.value)}
                >
                  {library.legacy.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} · Revision {l.revision} · {l.id.slice(0, 6)}
                    </option>
                  ))}
                </select>
              </label>
              {!original ? (
                <button
                  disabled={busy}
                  onClick={() =>
                    void task(async () => {
                      const {
                        plan: { tokens },
                      } = await maps<{ plan: { tokens: MapToken[] } }>(
                        "inspectLegacy",
                        { source },
                      );
                      review(tokens);
                      link(
                        tokens.map(
                          (t) =>
                            people.find(
                              (p) =>
                                p.id === (t.seat ?? t.npc) &&
                                p.kind ===
                                  (t.kind === "player" ? "seat" : "npc"),
                            )?.id ?? "",
                        ),
                      );
                    })
                  }
                >
                  Import placements
                </button>
              ) : (
                <>
                  <p>
                    Replace this setup with the original layout and its starting
                    positions. Choose a different roster member for each figure
                    or omit it. The original stays available.
                  </p>
                  {original.map((t, i) => (
                    <label key={t.id}>
                      Link {t.name} ·{" "}
                      {t.kind === "player"
                        ? "Player start"
                        : t.reserve
                          ? "Reserve"
                          : "On map"}
                      {t.art && " · " + t.art}
                      <select
                        disabled={busy}
                        value={links[i]}
                        onChange={(e) =>
                          link(
                            links.map((v, j) => (i === j ? e.target.value : v)),
                          )
                        }
                      >
                        <option value="">
                          {t.seat || t.npc
                            ? "Missing link"
                            : "Choose participant"}
                        </option>
                        <option value="omit">Omit</option>
                        {people
                          .filter(
                            (p) =>
                              p.kind === (t.kind === "player" ? "seat" : "npc"),
                          )
                          .map((p) => (
                            <option
                              disabled={
                                links.includes(p.id) && links[i] !== p.id
                              }
                              key={p.id}
                              value={p.id}
                            >
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  ))}
                  <button disabled={busy} onClick={() => review(undefined)}>
                    Cancel import
                  </button>
                  <button
                    disabled={busy || links.some((v) => !v)}
                    onClick={() =>
                      void task(async () => {
                        const result = await api<GmSession>("gm-session", {
                          id,
                          action: "saveSetup",
                          plan,
                          revision: session.revision,
                          setup: null,
                          importFrom: {
                            source,
                            links: links.map((v) => (v === "omit" ? null : v)),
                          },
                        });
                        review(undefined);
                        onSaved(result);
                        refresh((v) => v + 1);
                      })
                    }
                  >
                    Use placements
                  </button>
                </>
              )}
            </section>
          )}
          <label>
            Existing instance
            <select
              value=""
              onChange={(e) => {
                const instance = e.target.value;
                if (instance)
                  void task(async () =>
                    open(
                      await maps<MapInstance>("inspectInstance", { instance }),
                    ),
                  );
              }}
            >
              <option value="">Choose a campaign location</option>
              {library.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          {designMap ? (
            <form
              className="map-tools new-instance"
              onSubmit={(e) => {
                e.preventDefault();
                const name = new FormData(e.currentTarget).get("name");
                void task(async () => {
                  open(
                    await maps<MapInstance>("createInstance", {
                      map: designMap.id,
                      revision: designMap.revision,
                      name,
                    }),
                  );
                  list(await maps<MapLibrary>("library"));
                });
              }}
            >
              <label className="grow">
                New instance
                <select
                  value={designMap.id}
                  onChange={(e) => design(e.target.value)}
                >
                  {library.maps.map((m) => (
                    <option value={m.id} key={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grow">
                Location name
                <input
                  key={designMap.id}
                  name="name"
                  maxLength={80}
                  required
                  defaultValue={designMap.name}
                />
              </label>
              <button>Create instance</button>
            </form>
          ) : (
            <p>Create a design in Maps to start a new location.</p>
          )}
          {location && <button onClick={() => pick(false)}>Cancel</button>}
        </>
      )}
      {board && layer && look && draft && location && !picking && (
        <>
          <div className="map-tools">
            <h3 className="grow">{location.name}</h3>
            <small>
              {library?.current === location.id && !library.paused
                ? "Shown to players"
                : "Private location"}
            </small>
            <button onClick={() => pick(true)}>Change location</button>
            {state.mapSetupId && (
              <button
                className="link"
                onClick={() => void task(() => save(null))}
              >
                Detach map
              </button>
            )}
          </div>
          {!dirty && (
            <>
              <div className="map-tools">
                <small className="grow">
                  {active.length
                    ? "Active here · " + active.map((o) => o.name).join(", ")
                    : "No active encounters here"}
                </small>
                {(library?.current !== location.id || library.paused) && (
                  <button
                    onClick={() =>
                      void task(async () => {
                        list(
                          await maps<MapLibrary>("showInstance", {
                            instance: location.id,
                            revision: location.revision,
                            visit: library?.visit,
                          }),
                        );
                        refresh((n) => n + 1);
                        onTransition();
                      })
                    }
                  >
                    Show location
                  </button>
                )}
              </div>
              <TransitionPanel
                id={id}
                instance={location.id}
                plan={plan}
                location={location}
                session={session}
                setup={draft}
                target={point && { ...point, layer: layer.id }}
                onConflict={onSaved}
                onConfirmed={() => {
                  refresh((v) => v + 1);
                  onTransition();
                }}
              />
            </>
          )}
          <div className="map-tools">
            <select
              className="grow"
              aria-label="Placement floor"
              value={layer.id}
              onChange={(e) => {
                floor(e.target.value);
                aim(undefined);
              }}
            >
              {highestFirst(board.layers).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
            <button aria-pressed={!scenery} onClick={() => mode(false)}>
              Participants
            </button>
            <button
              aria-pressed={scenery}
              onClick={() => {
                mode(true);
                select("");
              }}
            >
              Environment · {draft.changes.length}
            </button>
            <button
              className="primary"
              disabled={!dirty}
              onClick={() => void task(() => save(draft))}
            >
              Save map setup
            </button>
          </div>
          <div className="map-layout">
            <div>
              <MapBoard
                key={layer.id}
                {...{
                  width: board.width,
                  height: board.height,
                  feet: board.feet,
                  theme: layer.theme,
                  tiles,
                  tokens,
                }}
                level={{ current: layer.id, layers: board.layers }}
                selected={point}
                onRosterDrop={place}
                onDrag={(start, end) => {
                  const item = posts.find(
                    (p) =>
                      p.at?.layer === layer.id &&
                      tileKey(p.at) === tileKey(start),
                  );
                  place(item?.participant ?? item?.id ?? selected, end);
                }}
                onPoint={(p) => place(scenery ? "" : selected, p)}
              />
              <small className="map-play-hint">
                These are starting positions. Saving leaves live play unchanged.
              </small>
            </div>
            <div className="map-panel">
              {scenery ? (
                <>
                  <label>
                    Room appearance
                    <select
                      value={chosen?.look ?? ""}
                      onChange={(e) => {
                        const changes = draft.changes.filter(
                          (c) => c !== chosen,
                        );
                        if (e.target.value)
                          changes.push({
                            id: crypto.randomUUID(),
                            kind: "look",
                            layer: layer.id,
                            look: e.target.value,
                          });
                        edit({ ...draft, changes });
                        aim(undefined);
                      }}
                    >
                      <option value="">Keep current look</option>
                      {layer.looks.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {object ? (
                    <Scenery
                      object={object}
                      base={
                        patch ?? {
                          kind: "object",
                          layer: layer.id,
                          look: look.id,
                          id: crypto.randomUUID(),
                          object: object.id,
                        }
                      }
                      save={(change) => {
                        const changes = draft.changes.filter(
                          (c) => c !== patch,
                        );
                        if (
                          change &&
                          [
                            change.discovery,
                            change.armed,
                            change.open,
                            change.locked,
                          ].some((v) => v !== undefined)
                        )
                          changes.push(change);
                        edit({ ...draft, changes });
                      }}
                    />
                  ) : (
                    <small>
                      Select a door, trap or other object to change it when the
                      encounter starts.
                    </small>
                  )}
                  {draft.changes.map((c) => (
                    <button
                      key={c.id}
                      className="link"
                      onClick={() =>
                        edit({
                          ...draft,
                          changes: draft.changes.filter((item) => item !== c),
                        })
                      }
                    >
                      Remove{" "}
                      {c.kind === "look"
                        ? "appearance"
                        : Object.values(
                            board.layers
                              .find((l) => l.id === c.layer)
                              ?.looks.find((v) => v.id === c.look)?.tiles ?? {},
                          ).find((t) => t.object?.id === c.object)?.object
                            ?.name}{" "}
                      change
                    </button>
                  ))}
                </>
              ) : (
                <>
                  <small>
                    Drag a name onto the map or select a name and tap a point.
                  </small>
                  <div className="post-list">
                    {people.map((p) => {
                      const at = find(p.id)?.at;
                      const npc = state.npcs.find((n) => n.id === p.id);
                      return (
                        <button
                          key={p.id}
                          aria-label={"Place " + p.name}
                          aria-pressed={selected === p.id}
                          draggable
                          onDragStart={(e) =>
                            e.dataTransfer.setData(
                              "application/x-tallycloak-fighter",
                              p.id,
                            )
                          }
                          onClick={() => select(p.id)}
                        >
                          <Miniature
                            art={
                              find(p.id)?.art ??
                              (npc ? npcArt(npc) : "adventurer")
                            }
                          />
                          <span>
                            {p.name}
                            <small>
                              {reserved(p.id) ? "Reserve · " : ""}
                              {at
                                ? board.layers.find((l) => l.id === at.layer)
                                    ?.name +
                                  " · " +
                                  (Math.floor(at.x) + 1) +
                                  ", " +
                                  (Math.floor(at.y) + 1)
                                : "Unplaced"}
                            </small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    aria-pressed={selected === "new"}
                    onClick={() => select("new")}
                  >
                    Add party entry
                  </button>
                  {person && (
                    <>
                      {card && (
                        <>
                          <label>
                            Public name
                            <input
                              maxLength={80}
                              value={post?.alias ?? ""}
                              placeholder={person.name}
                              onChange={(e) =>
                                update(selected, {
                                  alias: e.target.value || undefined,
                                })
                              }
                            />
                          </label>
                          <label className="row">
                            <input
                              type="checkbox"
                              checked={!!post?.creature}
                              onChange={(e) =>
                                update(selected, { creature: e.target.checked })
                              }
                            />
                            Creature
                          </label>
                          {!slot?.minion && (
                            <label className="row">
                              <input
                                type="checkbox"
                                checked={reserved(selected)}
                                onChange={(e) => {
                                  hold(
                                    new Map(reserves).set(
                                      selected,
                                      e.target.checked,
                                    ),
                                  );
                                  mark(true);
                                }}
                              />
                              Hold in reserve
                            </label>
                          )}
                        </>
                      )}
                      <MiniaturePicker
                        label="Miniature"
                        art={post?.art ?? suggestion}
                        suggestion={suggestion}
                        choose={(art) => update(selected, { art })}
                      />
                      {post?.at && (
                        <button
                          onClick={() =>
                            person.kind === "entry"
                              ? edit({
                                  ...draft,
                                  placements: posts.filter((p) => p !== post),
                                })
                              : update(selected, { at: undefined })
                          }
                        >
                          Clear placement
                        </button>
                      )}
                    </>
                  )}
                  {posts
                    .filter(
                      (p) =>
                        !people.some((m) => m.id === (p.participant ?? p.id)),
                    )
                    .map((p) => (
                      <button
                        key={p.id}
                        onClick={() =>
                          edit({
                            ...draft,
                            placements: posts.filter((item) => item !== p),
                          })
                        }
                      >
                        Remove unavailable placement
                      </button>
                    ))}
                </>
              )}
            </div>
          </div>
          {dirty && <small>Unsaved setup · Save to preview activation.</small>}
        </>
      )}
    </fieldset>
  );
}
