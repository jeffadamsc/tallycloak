import { useState } from "react";
import {
  isDoor,
  layerTiles,
  mapPassages,
  lightLevels,
  type MapLight,
  passageDirection,
  type LayerOrder,
  type MapCheck,
  type MapMove,
  type MapOrder,
  type MapPassage,
  type MapRun,
  type MapToken,
  type MapView,
  type Point,
  type SeenObject,
  type SeenTile,
} from "../../packages/domain/maps.ts";
import { objectLabel } from "../../packages/domain/map-props.ts";
import { passage } from "../../packages/domain/map-play.ts";
import { Icon } from "./icons.tsx";
import { MapBoard } from "./map-board.tsx";
import {
  center,
  groundFloor,
  highestFirst,
  tileKey,
} from "./map-editor-tools.ts";
import { Miniature, miniatureArt } from "./map-miniature.tsx";
import { MiniaturePicker } from "./miniature-picker.tsx";
import {
  PlayerCheck,
  RequestCheck,
  GmCheck,
  PlaceNpc,
  VisionControls,
} from "./map-play-controls.tsx";
import "./map-play.css";

function distance(from: Point, to: Point, feet: number) {
  return Math.hypot(from.x - to.x, from.y - to.y) * feet;
}

function lengthLabel(feet: number) {
  return Number(feet.toFixed(2)) + " ft";
}

function tileAt(p: Point) {
  return { x: Math.floor(p.x), y: Math.floor(p.y) };
}

function tileLabel(p: Point) {
  const { x, y } = tileAt(p);
  return `Tile ${x + 1}, ${y + 1}`;
}

function switchAction(o: SeenObject) {
  if (o.kind === "lever") return o.open ? "Reset" : "Pull";
  if (isDoor(o.kind) || o.kind === "chest") return o.open ? "Close" : "Open";
}

function TileInfo({
  point,
  tile,
  level,
}: {
  point: Point;
  tile?: SeenTile;
  level?: LayerOrder;
}) {
  const o = tile?.object;
  const direction = o && passageDirection(o, level);
  const openDoor = o?.open && isDoor(o.kind);
  const passage = o && isDoor(o.kind) ? "blocked" : o?.passage;
  return (
    <div className="map-tile-info">
      <small>
        {tileLabel(point)} ·{" "}
        {tile
          ? tile.solid
            ? "solid wall"
            : (tile.floor ?? "ground")
          : "unseen"}
      </small>
      {tile?.shadow && (
        <small className="map-memory">Last seen · may have changed</small>
      )}
      {tile?.dim && (
        <small className="map-memory">
          Dim light · check concealment with the GM
        </small>
      )}
      {o && (
        <>
          <b>{o.name}</b>
          <small>
            {objectLabel(o.kind)}
            {direction && " " + direction}
            {o.locked
              ? " · locked"
              : o.kind === "lever"
                ? o.open
                  ? " · pulled"
                  : " · ready"
                : switchAction(o) && (o.open ? " · open" : " · closed")}
            {!openDoor &&
              passage !== "free" &&
              (passage === "blocked"
                ? " · blocks movement"
                : " · " + passage + " to cross")}
            {!openDoor && o.opaque && " · blocks sight"}
          </small>
          {o.skill && (
            <small>
              {o.skill} within {o.range} ft
            </small>
          )}
          {o.clue && <p className="lines">{o.clue}</p>}
        </>
      )}
    </div>
  );
}

function Snap({
  snap,
  setSnap,
}: {
  snap: boolean;
  setSnap: (value: boolean) => void;
}) {
  return (
    <label className="row">
      <input
        type="checkbox"
        checked={snap}
        onChange={(e) => setSnap(e.target.checked)}
      />
      Center on tile
    </label>
  );
}

function DestinationWarning({
  tile,
  occupants,
  gm = false,
}: {
  tile?: SeenTile;
  occupants: string[];
  gm?: boolean;
}) {
  if (tile?.shadow) return null;
  const blocked = passage(tile) === "blocked";
  if (!blocked && !occupants.length) return null;
  const obstruction = tile?.solid
    ? "a solid wall"
    : tile?.floor === "void"
      ? "a void"
      : tile?.object?.name;
  return (
    <div role="status" className="notice">
      {blocked && <b>Blocked by {obstruction}. </b>}
      {!!occupants.length && <b>Occupied by {occupants.join(", ")}. </b>}
      <small>
        {gm
          ? "GM placement can override this. Check the destination first."
          : blocked
            ? "Choose a clear tile or ask the GM for help."
            : "Check with the GM before sharing this tile."}
      </small>
    </div>
  );
}

const movement: Record<Exclude<MapPassage, "blocked">, string> = {
  free: "Walk",
  climb: "Climb",
  fly: "Fly",
  leap: "Leap",
  squeeze: "Squeeze",
  swim: "Swim",
};

export function PlayerMapPlay({
  view,
  busy,
  onMove,
}: {
  view: MapView;
  busy: boolean;
  onMove: (move: MapMove) => void;
}) {
  const [pick, select] = useState<{ point: Point; layer: string }>();
  const [snap, setSnap] = useState(false);
  const [passage, setPassage] = useState<MapPassage>("free");
  const self = view.tokens.find((t) => t.self)!;
  const point = pick?.layer === view.layer ? pick.point : undefined;
  const target = point && snap ? center(point) : point;
  const range = target ? distance(self, target, view.feet) : 0;
  const at = target ?? self;
  const tile = view.tiles[tileKey(at)];
  const occupants = view.tokens.filter(
    (t) => !t.self && tileKey(t) === tileKey(at),
  );
  const o = tile?.object;
  const reach = distance(self, center(at), view.feet);
  const limit = Math.min(view.sight, view.feet);
  const travel = o && ["stairs", "portal", "rope", "ladder"].includes(o.kind);
  const interact = o && (travel ? "Use" : switchAction(o));
  return (
    <>
      <div className="map-tools map-play-heading">
        <Icon name="layers" />
        <b>
          {view.name} · {view.layer}
        </b>
        <small>
          {self.name} · {view.sight} ft sight · {view.feet} ft per tile
          {" · "}
          {view.light} · {view.vision}{" "}
          {view.vision !== "darkvision" && "vision"}
          {view.carriedLight > 0 && " · Light " + view.carriedLight + " ft"}
        </small>
      </div>
      {view.check && (
        <PlayerCheck
          key={view.check.id}
          check={view.check}
          name={self.name}
          busy={busy}
          onMove={onMove}
        />
      )}
      <div className="map-layout">
        <div>
          <MapBoard
            key={view.layer}
            width={view.width}
            height={view.height}
            feet={view.feet}
            theme={view.theme}
            tiles={view.tiles}
            tokens={view.tokens}
            fog
            selected={target}
            origin={self}
            onPoint={(point) => {
              select({ point, layer: view.layer });
            }}
          />
          <small className="map-play-hint">
            Choose a point to inspect it or measure a move. Fog covers
            unexplored tiles. Shadows show your last view.
          </small>
        </div>
        <div className="map-panel">
          <div className="map-play-section">
            <div aria-live="polite">
              <TileInfo point={at} tile={tile} />
              {occupants.map((t, i) => (
                <small key={i}>
                  {t.name} · {lengthLabel(distance(self, t, view.feet))} away
                </small>
              ))}
              {o && <small>{lengthLabel(reach)} to object</small>}
              {o?.skill &&
                o.range &&
                !tile.shadow &&
                reach > Math.min(o.range, view.sight) && (
                  <small className="map-memory">
                    Move closer to include this object in a search.
                  </small>
                )}
            </div>
            {o && interact && !tile.shadow && (
              <>
                <button
                  aria-description={o.direction && "Leads " + o.direction}
                  disabled={busy || !!o.locked || reach > limit}
                  onClick={() => {
                    if (travel) select(undefined);
                    onMove({
                      action: travel ? "travel" : "interact",
                      ...tileAt(at),
                    });
                  }}
                >
                  {interact} {o.name}
                </button>
                {reach > limit && (
                  <small>Move within {limit} ft of its center.</small>
                )}
              </>
            )}
          </div>
          <div className="map-play-section">
            <label>
              Movement
              <select
                value={passage}
                onChange={(e) => setPassage(e.target.value as MapPassage)}
              >
                {mapPassages.map(
                  (p) =>
                    p !== "blocked" && (
                      <option key={p} value={p}>
                        {movement[p]}
                      </option>
                    ),
                )}
              </select>
            </label>
            <Snap snap={snap} setSnap={setSnap} />
            {range > 0 && (
              <DestinationWarning
                tile={tile}
                occupants={occupants.map((t) => t.name)}
              />
            )}
            <div className="map-tools">
              <button
                className="primary"
                disabled={busy || !range || range > view.sight}
                onClick={() =>
                  target &&
                  onMove({ action: "move", x: target.x, y: target.y, passage })
                }
              >
                Move here
              </button>
              <output>{target && lengthLabel(range)}</output>
            </div>
            <small>
              {range > view.sight
                ? "Beyond your sight. Choose a closer point."
                : "Move in a straight line within sight. The GM decides special movement and costs."}
            </small>
          </div>
          {!view.check && (
            <small>
              Tell the GM where you want to search. Check requests appear above
              the map.
            </small>
          )}
          <fieldset className="map-play-section" disabled={busy}>
            <MiniaturePicker
              label="My miniature"
              suggestion={view.suggestedArt}
              art={miniatureArt(self)}
              choose={(art) =>
                onMove({ action: "miniature", art: art ?? view.suggestedArt })
              }
            />
          </fieldset>
        </div>
      </div>
    </>
  );
}

import { TransitionPanel } from "./map-transition.tsx";
import type { MapInstance } from "../../packages/domain/maps.ts";
import type { GmSession } from "../api/gm-session.ts";
import { api } from "./shared.tsx";
type GmProps = {
  id: string;
  location: MapInstance;
  onConfirmed: () => void;
  run: MapRun;
  party: { id: string; name: string }[];
  busy: boolean;
  onOrder: (order: MapOrder) => void;
};

function CheckHistory({
  run: { plan, checks },
  busy,
  onOrder,
  locate,
}: Pick<GmProps, "run" | "busy" | "onOrder"> & {
  locate: (layer: string, point: Point) => void;
}) {
  const [id, choose] = useState("");
  const check = checks.find((c) => c.id === id) ?? checks[0];
  if (!check)
    return (
      <small>
        Search rolls appear here. After a success, choose which discoveries to
        reveal.
      </small>
    );
  function summary(c: MapCheck) {
    const name = c.name ?? plan.tokens.find((t) => t.id === c.token)?.name;
    return `${name} · ${c.skill} · ${c.total}`;
  }
  // Every match on one roll belongs to the same layer and look.
  const first = check.matches[0];
  const layer = plan.layers.find((l) => l.id === first?.layer);
  const look = layer?.looks.find((l) => l.id === first.look);
  const objects = new Map(
    Object.entries(look?.tiles ?? {}).map(([key, t]) => [
      t.object?.id,
      { key, object: t.object },
    ]),
  );
  return (
    <div className="map-play-section map-history">
      <div className="map-tools">
        <b>Search rolls</b>
        {checks.length > 1 && (
          <label>
            Review check
            <select
              value={check === checks[0] ? "" : check.id}
              onChange={(e) => choose(e.target.value)}
            >
              {checks.map((c, i) => (
                <option key={c.id} value={i ? c.id : ""}>
                  {i ? i + 1 + " · " : "Latest · "}
                  {summary(c)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div>
        <b>{summary(check)}</b>
        <small>
          d20 {check.die}
          {check.entered && " · Physical die"}
          {check.secret && " · Secret"}
          {layer && look
            ? ` · ${layer.name} · ${look.name}`
            : " · No matching objects in reach"}
        </small>
      </div>
      {check.matches.map((m) => {
        const entry = objects.get(m.object);
        if (!entry?.object || !layer || !look) return null;
        const { object: o, key } = entry;
        const active = layer.active === look.id;
        const [x, y] = key.split(",").map(Number);
        return (
          <div className="map-tools map-finding" key={m.object}>
            <div className="grow">
              <b>{o.name}</b>
              <small>
                {m.success ? "Success" : "Failure"}
                {o.dc && " · DC " + o.dc}
                {!o.skill ? " · Revealed" : !active && " · Inactive look"}
              </small>
              {o.clue && <small className="lines">{o.clue}</small>}
            </div>
            {active && (
              <button onClick={() => locate(layer.id, center({ x, y }))}>
                Locate {o.name}
              </button>
            )}
            {active && m.success && o.skill && (
              <button
                disabled={busy}
                className="primary"
                onClick={() =>
                  onOrder({
                    action: "reveal",
                    check: check.id,
                    object: m.object,
                  })
                }
              >
                Reveal {o.name}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function GmMapPlay({
  run,
  party,
  busy,
  onOrder,
  id,
  location,
  onConfirmed,
}: GmProps) {
  const [manager, manage] = useState<{ plan: string; session: GmSession }>();
  const [issue, fail] = useState("");
  const cast = location.occurrences.filter((o) => o.status !== "completed");
  const shift = cast.find((o) => o.plan === manager?.plan);
  async function load(plan: string) {
    try {
      fail("");
      manage({
        plan,
        session: await api<GmSession>("gm-session", { id, action: "read" }),
      });
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const { plan } = run;
  const [tokenId, chooseToken] = useState(plan.tokens[0]?.id);
  const token = plan.tokens.find((t) => t.id === tokenId) ?? plan.tokens[0];
  const [layerId, chooseLayer] = useState(token?.layer ?? groundFloor(plan).id);
  const layer = plan.layers.find((l) => l.id === layerId) ?? groundFloor(plan);
  const level = { layers: plan.layers, current: layer.id };
  const look = layer.looks.find((l) => l.id === layer.active)!;
  const [next, chooseLook] = useState(look.id);
  const [point, select] = useState<Point>();
  const [snap, setSnap] = useState(false);
  const target = point && snap ? center(point) : point;
  const tiles = layerTiles(plan, layer, look);
  const tile = target ? tiles[tileKey(target)] : undefined;
  const o = tile?.object;
  const origin = token?.layer === layer.id ? token : undefined;
  const here = plan.tokens.filter((t) => t.layer === layer.id);
  const unplaced = party.filter(
    (p) => !plan.tokens.some((t) => t.seat === p.id),
  );
  const layerName = (id: string) => plan.layers.find((l) => l.id === id)?.name;
  function browse(id: string, at?: Point) {
    chooseLayer(id);
    chooseLook(plan.layers.find((l) => l.id === id)!.active);
    select(at);
  }
  function focus(t: MapToken) {
    chooseToken(t.id);
    browse(t.layer, { x: t.x, y: t.y });
  }
  return (
    <>
      <div className="map-tools map-play-heading">
        <label>
          View layer
          <select value={layer.id} onChange={(e) => browse(e.target.value)}>
            {highestFirst(plan.layers).map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Room look
          <select value={next} onChange={(e) => chooseLook(e.target.value)}>
            {layer.looks.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <button
          disabled={busy || next === look.id}
          onClick={() =>
            onOrder({ action: "look", layer: layer.id, look: next })
          }
        >
          Change look
        </button>
        <small>Active · {look.name}</small>
        <label>
          Layer lighting
          <select
            value={layer.light ?? "bright"}
            disabled={busy}
            onChange={(e) =>
              onOrder({
                action: "lighting",
                layer: layer.id,
                light: e.target.value as MapLight,
              })
            }
          >
            {lightLevels.map((light) => (
              <option key={light}>{light}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="map-layout">
        <div>
          <MapBoard
            key={layer.id}
            width={plan.width}
            height={plan.height}
            feet={plan.feet}
            theme={layer.theme}
            level={level}
            tiles={tiles}
            tokens={here}
            selected={target}
            origin={origin}
            onPoint={(p) => {
              const figure = here.findLast((t) => tileKey(t) === tileKey(p));
              if (figure) focus(figure);
              else select(p);
            }}
          />
          <small className="map-play-hint">
            GM view includes hidden objects, reserves and unassigned tokens.
            Click a figure to select it, then choose a destination and Place
            here.
          </small>
        </div>
        <div className="map-panel">
          {cast.length > 0 && (
            <div className="map-play-section">
              <h3>Encounters here</h3>
              {cast.map((o) => (
                <button
                  key={o.id}
                  aria-pressed={shift === o}
                  onClick={() =>
                    shift === o ? manage(undefined) : void load(o.plan)
                  }
                >
                  Manage {o.name}
                </button>
              ))}
              {issue && <small role="alert">{issue}</small>}
              {shift && manager && (
                <TransitionPanel
                  key={shift.id}
                  id={id}
                  instance={location.id}
                  plan={shift.plan}
                  session={manager.session}
                  location={location}
                  setup={shift.setup}
                  target={target && { ...target, layer: layer.id }}
                  onConfirmed={() => {
                    onConfirmed();
                    void load(shift.plan);
                  }}
                />
              )}
            </div>
          )}
          {target && (
            <DestinationWarning
              gm
              tile={tile}
              occupants={here
                .filter(
                  (t) =>
                    !t.reserve &&
                    (t !== token || unplaced.length > 0) &&
                    tileKey(t) === tileKey(target),
                )
                .map((t) => t.name)}
            />
          )}
          {unplaced.map((p) => (
            <button
              key={p.id}
              disabled={!target || busy}
              onClick={() =>
                target &&
                onOrder({
                  action: "placePlayer",
                  seat: p.id,
                  to: { x: target.x, y: target.y, layer: layer.id },
                })
              }
            >
              Place {p.name} here
            </button>
          ))}
          <RequestCheck
            key={layer.id}
            layer={layer.id}
            target={target}
            token={token}
            run={run}
            onOrder={onOrder}
            busy={busy}
          />
          <PlaceNpc
            target={target && { ...target, layer: layer.id }}
            onOrder={onOrder}
            busy={busy}
          />
          {token ? (
            <div className="map-play-section">
              <label>
                Map token
                <select
                  value={token.id}
                  onChange={(e) =>
                    focus(plan.tokens.find((t) => t.id === e.target.value)!)
                  }
                >
                  {plan.tokens.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.reserve
                        ? " · reserve"
                        : t.kind === "player" && !t.seat && !t.guest
                          ? " · unassigned"
                          : ""}{" "}
                      · {layerName(t.layer)}
                    </option>
                  ))}
                </select>
              </label>
              <div className="map-tools">
                <Miniature art={miniatureArt(token)} />
                <small>
                  {token.kind === "npc" ? "NPC" : token.kind} ·{" "}
                  {layerName(token.layer)} · {tileLabel(token)}
                </small>
                <button className="link" onClick={() => focus(token)}>
                  Locate token
                </button>
              </div>
              {token.guest ||
              cast.some(
                (o) =>
                  o.status === "active" &&
                  token.npc &&
                  o.leads.includes(token.npc),
              ) ? (
                <small>
                  {token.guest
                    ? "Guest"
                    : "Manage this figure through its encounter."}
                </small>
              ) : token.kind === "player" ? (
                <label>
                  Assigned player
                  <select
                    disabled={busy}
                    value={token.seat ?? ""}
                    onChange={(e) =>
                      onOrder({
                        action: "assign",
                        token: token.id,
                        seat: e.target.value,
                      })
                    }
                  >
                    <option value="">Unassigned</option>
                    {party.map((p) => {
                      const taken = plan.tokens.some(
                        (t) => t !== token && t.seat === p.id,
                      );
                      return (
                        <option value={p.id} key={p.id} disabled={taken}>
                          {p.name}
                          {taken && " · assigned"}
                        </option>
                      );
                    })}
                  </select>
                </label>
              ) : (
                <button
                  disabled={busy}
                  onClick={() =>
                    onOrder({
                      action: token.reserve ? "spawn" : "withdraw",
                      token: token.id,
                    })
                  }
                >
                  {token.reserve ? "Spawn" : "Withdraw"}
                </button>
              )}
              <Snap snap={snap} setSnap={setSnap} />
              <div className="map-tools">
                <button
                  className="primary"
                  disabled={
                    busy ||
                    !target ||
                    (origin && origin.x === target.x && origin.y === target.y)
                  }
                  onClick={() =>
                    target &&
                    onOrder({
                      action: "place",
                      token: token.id,
                      to: { x: target.x, y: target.y, layer: layer.id },
                    })
                  }
                >
                  Place here
                </button>
                <output>
                  {target &&
                    (origin
                      ? lengthLabel(distance(origin, target, plan.feet))
                      : "Across layers")}
                </output>
              </div>
              <small>Placement bypasses walls and movement limits.</small>
              <VisionControls token={token} busy={busy} onOrder={onOrder} />
            </div>
          ) : (
            <small>No tokens on this map.</small>
          )}
          {target && (
            <div className="map-play-section">
              <TileInfo point={target} tile={tile ?? {}} level={level} />
              {o && (
                <>
                  {o.skill && (
                    <small className="map-memory">
                      {o.hidden ? "Hidden" : "Mystery"} · DC {o.dc}
                    </small>
                  )}
                  {o.destination && (
                    <small>
                      Leads to {layerName(o.destination.layer)} ·{" "}
                      {tileLabel(o.destination)}
                    </small>
                  )}
                  {o.locked ? (
                    <button
                      disabled={busy}
                      onClick={() =>
                        onOrder({
                          action: "unlock",
                          layer: layer.id,
                          ...tileAt(target),
                        })
                      }
                    >
                      Unlock {o.name}
                    </button>
                  ) : (
                    !o.hidden &&
                    switchAction(o) && (
                      <button
                        disabled={busy}
                        onClick={() =>
                          onOrder({
                            action: "toggle",
                            layer: layer.id,
                            ...tileAt(target),
                          })
                        }
                      >
                        {switchAction(o)} {o.name}
                      </button>
                    )
                  )}
                </>
              )}
              {here
                .filter((t) => t !== token && tileKey(t) === tileKey(target))
                .map((t) => (
                  <button key={t.id} onClick={() => focus(t)}>
                    Select {t.name}
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>
      {run.requests?.map((request) => {
        const player = plan.tokens.find(
          (t) => t.id === request.token && t.seat === request.seat,
        );
        return (
          player && (
            <GmCheck
              key={request.id}
              request={request}
              token={player}
              busy={busy}
              onOrder={onOrder}
            />
          )
        );
      })}
      <CheckHistory run={run} busy={busy} onOrder={onOrder} locate={browse} />
    </>
  );
}
