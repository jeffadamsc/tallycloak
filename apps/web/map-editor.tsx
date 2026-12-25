import { useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  mapFloors,
  isLarge,
  objectOrigin,
  layerTiles,
  mapThemes,
  type MapFloor,
  type MapKind,
  type MapLayer,
  type MapLook,
  type MapPlan,
  type Point,
} from "../../packages/domain/maps.ts";
import {
  presetGroups,
  type MapPreset,
} from "../../packages/domain/map-presets.ts";
import { PresetPicker } from "./map-preset-picker.tsx";
import {
  buildPreset,
  placePreset,
  presetAngles,
  presetSite,
} from "./map-preset-tools.ts";
import { objectLabel } from "../../packages/domain/map-props.ts";
import { Icon, type IconName } from "./icons.tsx";
import {
  LayerStack,
  Destination,
  neighbour,
  type Direction,
  type Landing,
} from "./map-layers.tsx";
import { useMapAutosave, type EditorDraft } from "./map-autosave.ts";
import { useBrushButton } from "./map-pointer.ts";
import { MapResize } from "./map-resize.tsx";
import { aim, MapBoard } from "./map-board.tsx";
import type { MapNpcs } from "./map-npcs.tsx";
import {
  Choice,
  NameField,
  NumberField,
  ObjectFields,
  ObjectPalette,
  ObjectSize,
  Palette,
  SpawnFields,
} from "./map-editor-fields.tsx";
import {
  addFloor,
  archiveExample,
  groundFloor,
  growMap,
  blankMap,
  center,
  deleteSelection,
  resizeMap,
  setObjectSize,
  itemsIn,
  moveSelection,
  retargetLink,
  removeLook as removeLayerLook,
  isPairedLink,
  objectPreset,
  paint,
  pickKey,
  placeLink,
  placeSpawn,
  tileKey,
  type MapPick,
  type Seat,
  type Spawn,
  type Stroke,
} from "./map-editor-tools.ts";
import "./map-editor.css";

const toolIcons = {
  Select: "pointer",
  Floor: "grid",
  Wall: "fort",
  Object: "gem",
  Presets: "book",
  Link: "layers",
  Spawn: "users",
  Erase: "minus",
} satisfies Record<string, IconName>;
type Tool = keyof typeof toolIcons;
const links = ["stairs", "ladder", "rope", "portal"] as const;
const erasers = ["Object", "Floor", "Tokens", "Everything"] as const;
const paintTools: Tool[] = ["Floor", "Wall", "Object", "Erase"];

function startingLook(layer: MapLayer) {
  return layer.looks.find((v) => v.id === layer.active)!;
}
function coordinates(p: Point) {
  return Math.floor(p.x) + 1 + ", " + (Math.floor(p.y) + 1);
}

type Draft = { plan: MapPlan; layer: MapLayer; look: MapLook };
function draft(
  plan: MapPlan,
  layer = plan.layers.find(
    (l) => l.id === plan.tokens.find((t) => t.kind === "player")?.layer,
  ) ?? groundFloor(plan),
  look = startingLook(layer),
): Draft {
  if (!plan.groundLayer) plan = { ...plan, groundLayer: groundFloor(plan).id };
  return { plan, layer, look };
}

export function MapEditor({
  source,
  campaign,
  player,
  party,
  npcs,
  onClose,
}: {
  source: EditorDraft;
  campaign: string;
  player: string;
  party: Seat[];
  npcs: MapNpcs;
  onClose: () => void;
}) {
  const initial = source.plan;
  const autosave = useMapAutosave(player, campaign, source, onClose);
  const { label, error, conflict, closing: busy } = autosave.status;
  const [view, setView] = useState(() => draft(initial ?? blankMap())),
    { plan, layer, look } = view,
    history = useRef<{ past: Draft[]; future: Draft[]; group?: string }>({
      past: [],
      future: [],
    }).current,
    [tool, setTool] = useState<Tool>("Select"),
    [expanded, expand] = useState(false),
    [options, showOptions] = useState(false),
    [resizing, showResize] = useState(false),
    [hand, pan] = useState(false),
    [preset, setPreset] = useState<MapPreset>(presetGroups.Inn[0]),
    [quarterTurns, setQuarterTurns] = useState(0),
    [includeCover, setIncludeCover] = useState(true),
    [replaceFloors, allowReplacement] = useState(false),
    [shape, setShape] = useState<Stroke>("Line"),
    [floor, setFloor] = useState<MapFloor>("stone"),
    [wall, setWall] = useState(() => objectPreset("wall")),
    [object, setObject] = useState(() => objectPreset("door")),
    [link, setLink] = useState(() => objectPreset("stairs")),
    [target, setTarget] = useState<Landing>(),
    [paired, setPaired] = useState(true),
    [custom, setCustom] = useState(false),
    [pending, setPending] = useState<{
      at: Point;
      layer: string;
      paired: boolean;
    }>(),
    [erase, setErase] = useState<(typeof erasers)[number]>("Object"),
    [spawn, setSpawn] = useState<Spawn>({
      kind: "player",
      name: "Player start",
      reserve: false,
    }),
    [stamp, setStamp] = useState<Point & { kind: MapKind }>(),
    [marked, setMarked] = useState<Point>(),
    [selection, setSelection] = useState<MapPick[]>([]),
    [notice, setNotice] = useState("");
  const linkKind = links.find((k) => k === link.kind)!,
    portal = linkKind === "portal",
    destination =
      typeof target === "string"
        ? target
        : (plan.layers.find(
            (l) => l.id === target?.id && (portal || l !== layer),
          ) ??
          (portal
            ? layer
            : neighbour(
                plan.layers,
                layer,
                plan.layers.at(-1) === layer && plan.layers.length > 1
                  ? "down"
                  : "up",
              ))),
    shown = plan.layers.find((l) => l.id === pending?.layer) ?? layer,
    shownLook = shown === layer ? look : startingLook(shown),
    built = useMemo(
      () =>
        tool === "Presets"
          ? buildPreset(preset, presetAngles[quarterTurns], includeCover)
          : undefined,
      [tool, preset, quarterTurns, includeCover],
    ),
    site = useMemo(
      () => built && presetSite(plan, layer, look, built, replaceFloors),
      [plan, layer, look, built, replaceFloors],
    ),
    tiles = useMemo(
      () => layerTiles(plan, shown, shownLook),
      [plan, shown, shownLook],
    ),
    tokens = plan.tokens.filter((t) => t.layer === shown.id),
    selecting = tool === "Select" && !pending,
    single = selection.length === 1 ? selection[0] : undefined,
    selected = single ?? marked,
    key = selected ? tileKey(selected) : "",
    stack = single ? itemsIn(look, tokens, single) : [],
    item = single && !single.tokenId ? look.tiles[key]?.object : undefined,
    landing = plan.layers.find((l) => l.id === item?.destination?.layer),
    hasReturn =
      !!single && !!landing && isPairedLink(plan, layer, look, single),
    token = tokens.find((t) => t.id === single?.tokenId),
    canPaint = paintTools.includes(tool);

  function clearSelection() {
    setMarked(undefined);
    setStamp(undefined);
    setSelection([]);
    setPending(undefined);
    setTarget(undefined);
    setCustom(false);
    setNotice("");
    history.group = undefined;
  }

  function record(next: Draft, group?: string) {
    if (!group || history.group !== group) {
      history.past.push(view);
      if (history.past.length > 20) history.past.shift();
    }
    history.future = [];
    history.group = group;
    autosave.change(next.plan);
    setView(next);
    setNotice("");
  }

  // Cloning the whole draft preserves layer and look references within the plan.
  function edit(apply: (next: Draft) => void, group?: string) {
    const next = structuredClone(view);
    try {
      apply(next);
    } catch (error) {
      setNotice((error as Error).message);
      return false;
    }
    const serialized = JSON.stringify(next.plan);
    // An empty eraser stroke should neither use an undo nor discard redo.
    if (serialized === JSON.stringify(plan)) return false;
    if (new Blob([serialized]).size > 1024 * 1024) {
      setNotice(
        "This change would exceed the 1 MiB map limit. Remove an unused look or simplify the design first.",
      );
      return false;
    }
    record(next, group);
    return true;
  }

  function back(from: Draft[], to: Draft[]) {
    const next = from.pop();
    if (!next) return;
    to.push(view);
    clearSelection();
    autosave.change(next.plan);
    setView(next);
  }

  function resize(width: number, height: number, crop: boolean) {
    clearSelection();
    showResize(false);
    edit((d) => resizeMap(d.plan, width, height, crop));
  }

  function switchLayer(next: MapLayer, nextLook = startingLook(next)) {
    clearSelection();
    pan(false);
    setView(draft(plan, next, nextLook));
  }

  function addLayer(direction: Direction) {
    clearSelection();
    pan(false);
    edit((d) => {
      d.layer = addFloor(d.plan, d.layer, direction);
      d.look = startingLook(d.layer);
    });
  }

  function reorder(direction: Direction) {
    clearSelection();
    edit((d) => {
      const layers = d.plan.layers,
        at = layers.indexOf(d.layer);
      layers.splice(at, 1);
      layers.splice(at + (direction === "up" ? 1 : -1), 0, d.layer);
    });
  }

  function removeLayer() {
    clearSelection();
    edit((d) => {
      d.plan.layers = d.plan.layers.filter((l) => l !== d.layer);
      for (const l of d.plan.layers)
        for (const v of l.looks)
          for (const [coord, tile] of Object.entries(v.tiles))
            if (tile.object?.destination?.layer === d.layer.id) {
              const [x, y] = coord.split(",").map(Number);
              throw Error(
                "Remove the link from " +
                  l.name +
                  " · " +
                  v.name +
                  " (" +
                  coordinates({ x, y }) +
                  ") first.",
              );
            }
      d.plan.tokens = d.plan.tokens.filter((t) => t.layer !== layer.id);
      d.layer = d.plan.layers[Math.max(0, plan.layers.indexOf(layer) - 1)];
      if (d.plan.groundLayer === layer.id) d.plan.groundLayer = d.layer.id;
      d.look = startingLook(d.layer);
    });
  }

  function copyLook() {
    clearSelection();
    edit((d) => {
      d.look = {
        ...structuredClone(d.look),
        id: crypto.randomUUID(),
        name: "Look " + (d.layer.looks.length + 1),
      };
      d.layer.looks.push(d.look);
    });
  }

  function removeLook() {
    clearSelection();
    edit((d) => {
      d.look = removeLayerLook(d.plan, d.layer, d.look);
    });
  }

  function chooseTool(next: Tool) {
    pan(false);
    clearSelection();
    if (spawn.npc && next !== "Spawn") resetNpc();
    if (next === "Link") setPaired(true);
    if (next !== "Presets") allowReplacement(false);
    if (expanded) showOptions(!["Select", "Wall"].includes(next));
    setTool(next);
    setShape(next === "Floor" ? "Area" : "Line");
  }

  function resetNpc() {
    setSpawn({
      kind: spawn.kind,
      name: spawn.kind === "npc" ? "NPC" : "Creature",
      reserve: spawn.reserve,
    });
  }

  function select(from: Point, to: Point, additive: boolean) {
    history.group = undefined;
    const hit = itemsIn(look, tokens, from)[0];
    const current = new Map(selection.map((p) => [pickKey(p), p]));
    if (tileKey(from) === tileKey(to)) {
      if (!additive) setSelection(hit ? [hit] : []);
      else if (hit) {
        if (!current.delete(pickKey(hit))) current.set(pickKey(hit), hit);
        setSelection([...current.values()]);
      }
      return;
    }
    if (!hit) {
      if (!additive) current.clear();
      for (const p of itemsIn(look, tokens, from, to))
        current.set(pickKey(p), p);
      setSelection([...current.values()]);
      return;
    }
    // A drag on a selected tile keeps the whole group, even when a token
    // overlaps an object the GM explicitly selected in the side panel.
    const anchor = objectOrigin(from, tiles[tileKey(from)]);
    const moving = selection.some(
      (p) => tileKey(p) === tileKey(p.tokenId ? from : anchor),
    )
      ? selection
      : additive
        ? [...selection, hit]
        : [hit];
    let moved = moving;
    const ok = edit((d) => {
      moved = moveSelection(d.plan, d.layer, d.look, moving, from, to);
    });
    setSelection(ok ? moved : moving);
  }

  function removeSelection() {
    if (
      selection.length &&
      edit((d) => deleteSelection(d.plan, d.look, selection))
    )
      clearSelection();
  }

  function rotatePreset(step: -1 | 1) {
    setNotice("");
    setQuarterTurns(
      (i) => (i + step + presetAngles.length) % presetAngles.length,
    );
  }

  function shortcut(e: KeyboardEvent) {
    if (
      busy ||
      e.defaultPrevented ||
      e.altKey ||
      (e.target instanceof Element &&
        (e.target.closest("input,textarea,select,[contenteditable]") ||
          e.target.closest("dialog") !== e.currentTarget.closest("dialog")))
    )
      return;
    const key = e.key.toLowerCase();
    if (e.metaKey || e.ctrlKey) {
      if (key !== "z" && key !== "y") return;
      if (key === "y" || e.shiftKey) back(history.future, history.past);
      else back(history.past, history.future);
    } else if (key === "r" && site && !hand) {
      if (!e.repeat) rotatePreset(e.shiftKey ? -1 : 1);
    } else if (key === "escape" && expanded) {
      if (options) showOptions(false);
      else expand(false);
    } else if (key === "escape" || key === "v") chooseTool("Select");
    else if (
      !pending &&
      (key === "backspace" || key === "delete") &&
      selection.length
    )
      removeSelection();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  function connect(at: Point, to: Landing, end: Point, twoWay: boolean) {
    const editing = tool === "Select";
    const ok = edit((d) => {
      const target =
        typeof to === "string" ? addFloor(d.plan, d.layer, to) : to;
      const dest = { layer: target.id, ...center(end) };
      if (editing) retargetLink(d.plan, d.layer, d.look, at, dest, twoWay);
      else placeLink(d.plan, d.layer, d.look, at, link, dest, twoWay);
    });
    if (ok) {
      chooseTool("Select");
      setSelection([center(at)]);
    }
  }

  function visitLanding() {
    if (!landing || !item?.destination) return;
    const at = center(item.destination),
      coord = tileKey(at);
    // A copied look can have the return even if the starting look does not.
    const matches = (v: MapLook) => {
      const obj = v.tiles[coord]?.object;
      if (obj?.kind !== item.kind) return false;
      const back = obj.destination;
      return back?.layer === layer.id && tileKey(back) === key;
    };
    const start = landing === layer ? look : startingLook(landing);
    const other =
      hasReturn && !matches(start)
        ? (landing.looks.find(matches) ?? start)
        : start;
    switchLayer(landing, other);
    if (other.tiles[coord]?.object) setSelection([at]);
    else setMarked(at);
  }

  function chooseLink(kind: (typeof links)[number]) {
    setLink(objectPreset(kind));
    setTarget(undefined);
    setCustom(false);
    setPaired(true);
  }

  const brush = useBrushButton(objectSwatch);
  function objectSwatch(kind: MapKind, event?: PointerEvent, drop = false) {
    const surface =
      event &&
      document
        .elementFromPoint(event.clientX, event.clientY)
        ?.closest<SVGSVGElement>('svg[role="application"]');
    if (!surface || !event) {
      setStamp(undefined);
      return;
    }
    const at = center(aim(surface, event, plan.width, plan.height));
    if (!drop) {
      setStamp({ ...at, kind });
      return;
    }
    const value =
      kind === "wall"
        ? wall
        : kind === object.kind
          ? object
          : objectPreset(kind);
    chooseTool(kind === "wall" ? "Wall" : "Object");
    if (kind !== "wall") setObject(value);
    if (
      edit((d) =>
        paint(d.plan, d.layer, d.look, { object: value }, at, at, "Line"),
      )
    )
      setMarked(at);
  }

  function mark(from: Point, to = from, additive = false) {
    if (busy) return;
    setNotice("");
    if (selecting) {
      setMarked(undefined);
      select(from, to, additive);
      return;
    }
    const at = center(to);
    if (pending) {
      connect(pending.at, shown, at, pending.paired);
      return;
    }
    if (site) {
      if (
        edit((d) =>
          placePreset(d.plan, d.layer, d.look, site.preset, at, replaceFloors),
        )
      ) {
        chooseTool("Select");
        setNotice(
          `Placed ${preset.name}. Select any piece to edit it, or undo the whole layout.`,
        );
      }
      return;
    }
    if (tool === "Link") {
      if (typeof destination !== "string" && (custom || portal)) {
        setPending({ at, layer: destination.id, paired });
      } else connect(at, destination, at, paired);
      return;
    }
    setMarked(at);
    if (tool === "Spawn") {
      if (
        edit((d) => placeSpawn(d.plan, { layer: layer.id, ...at }, spawn)) &&
        spawn.npc
      )
        resetNpc();
      return;
    }
    edit((d) =>
      paint(
        d.plan,
        d.layer,
        d.look,
        tool === "Floor"
          ? { floor }
          : tool === "Erase"
            ? { erase }
            : { object: tool === "Wall" ? wall : object },
        from,
        to,
        shape,
      ),
    );
  }

  return (
    <fieldset
      disabled={busy}
      className={
        "map-editor" +
        (expanded ? " map-expanded" : "") +
        (expanded && options ? " map-options-open" : "")
      }
      onKeyDown={shortcut}
    >
      <div className="map-tools map-editor-head">
        <NameField
          label="Map name"
          value={plan.name}
          fallback="New map"
          change={(name) => edit((d) => (d.plan.name = name), "map")}
        />
        {!initial && (
          <>
            <button
              onClick={() => {
                chooseTool("Select");
                record(draft(archiveExample(party)));
              }}
            >
              Use example
            </button>
            <button
              onClick={() => {
                chooseTool("Select");
                record(draft(blankMap()));
              }}
            >
              Blank map
            </button>
          </>
        )}
        <div className="map-save-status">
          {label ? (
            <small role="status">{label}</small>
          ) : (
            <button onClick={onClose}>Cancel</button>
          )}
        </div>
        <button
          className="primary"
          disabled={!!pending}
          onClick={() => autosave.finish(plan)}
          title="Save and return to the map library"
        >
          Save map
        </button>
      </div>
      {error && (
        <div role="alert" className="map-tools error map-save-error">
          <span className="grow">{error}</span>
          <button onClick={() => void autosave.flush()}>Retry save</button>
          {conflict && <button onClick={autosave.copy}>Save as copy</button>}
        </div>
      )}
      {resizing && (
        <MapResize
          plan={plan}
          apply={resize}
          cancel={() => showResize(false)}
        />
      )}
      <fieldset className="map-layer-head" disabled={!!pending}>
        <LayerStack
          layers={plan.layers}
          ground={groundFloor(plan)}
          current={shown}
          add={addLayer}
          change={switchLayer}
        />
        <div className="map-tools map-editor-head">
          <NameField
            label="Layer name"
            value={shown.name}
            fallback="Layer"
            change={(name) => edit((d) => (d.layer.name = name), "layer")}
          />
          <Choice
            label="Background"
            value={shown.theme}
            options={mapThemes}
            change={(theme) => edit((d) => (d.layer.theme = theme))}
          />
          <label>
            Look
            <select
              value={shownLook.id}
              onChange={(e) => {
                clearSelection();
                setView(
                  draft(
                    plan,
                    layer,
                    layer.looks.find((v) => v.id === e.target.value)!,
                  ),
                );
              }}
            >
              {shown.looks.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                  {v.id === shown.active ? " · start" : ""}
                </option>
              ))}
            </select>
          </label>
          <button disabled={layer.looks.length >= 8} onClick={copyLook}>
            <Icon name="layers" size={15} />
            Copy look
          </button>
        </div>
      </fieldset>
      <details className="map-editor-settings">
        <summary>
          Map settings · {plan.feet} ft per tile · {plan.sight} ft sight
        </summary>
        <div className="map-tools map-editor-head">
          <NumberField
            label="Tile size (ft)"
            min={1}
            max={50}
            value={plan.feet}
            change={(n) => edit((d) => (d.plan.feet = n))}
          />
          <NumberField
            label="Sight (ft)"
            min={5}
            max={500}
            value={plan.sight}
            change={(n) => edit((d) => (d.plan.sight = n))}
          />
        </div>
        <small>
          Unpainted space outside rooms uses the background at ground level,
          solid walls below and void above. Paint a floor to extend a room or
          connect buildings.
        </small>
        <fieldset
          className="map-tools map-editor-head map-layer-settings"
          disabled={!!pending}
        >
          <button
            disabled={layer === plan.layers.at(-1)}
            onClick={() => reorder("up")}
          >
            Move layer up
          </button>
          <button
            disabled={layer === plan.layers[0]}
            onClick={() => reorder("down")}
          >
            Move layer down
          </button>
          {layer.id !== plan.groundLayer && (
            <button
              onClick={() =>
                edit((d) => {
                  d.plan.groundLayer = d.layer.id;
                })
              }
            >
              Set as ground
            </button>
          )}
          <button disabled={plan.layers.length === 1} onClick={removeLayer}>
            Remove layer
          </button>
          <NameField
            label="Look name"
            value={look.name}
            fallback="Look"
            change={(name) => edit((d) => (d.look.name = name), "look")}
          />
          <button
            disabled={look.id === layer.active}
            onClick={() => edit((d) => (d.layer.active = look.id))}
          >
            Start with this look
          </button>
          <button disabled={layer.looks.length === 1} onClick={removeLook}>
            Remove look
          </button>
        </fieldset>
        <small>
          Moving a layer keeps its links and updates their arrows. Copy a look
          to paint an illusion or alternate layout. All looks on a layer share
          tokens. Removing a layer also removes its tokens.
        </small>
      </details>
      <div className="map-tools map-editor-bar">
        {expanded && (
          <button aria-pressed={options} onClick={() => showOptions(!options)}>
            <Icon name="settings" size={16} />
            Tool options
          </button>
        )}
        {expanded && plan.layers.length > 1 && (
          <select
            value={shown.id}
            aria-label="View layer"
            disabled={!!pending}
            onChange={(e) =>
              switchLayer(plan.layers.find((l) => l.id === e.target.value)!)
            }
          >
            {plan.layers
              .slice()
              .reverse()
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
          </select>
        )}
        {(Object.keys(toolIcons) as Tool[]).map((t) => (
          <button
            key={t}
            title={
              t === "Select"
                ? "Select (V)"
                : t === "Wall" || t === "Object"
                  ? "Click to paint or drag onto a tile"
                  : undefined
            }
            aria-pressed={!hand && tool === t}
            {...brush(
              t === "Wall" ? "wall" : t === "Object" ? object.kind : undefined,
              () => chooseTool(t),
            )}
          >
            <Icon name={toolIcons[t]} size={16} />
            {t === "Link" ? "Stairs & links" : t}
          </button>
        ))}
        <button
          aria-label="Undo"
          title="Undo (Ctrl or ⌘ + Z)"
          disabled={!history.past.length}
          onClick={() => back(history.past, history.future)}
        >
          <Icon name="undo" size={17} /> Undo
        </button>
        <button
          aria-label="Redo"
          title="Redo (Ctrl or ⌘ + Shift + Z)"
          disabled={!history.future.length}
          onClick={() => back(history.future, history.past)}
        >
          <Icon name="redo" size={17} /> Redo
        </button>
      </div>
      {notice && (
        <small role="status" className="map-editor-message">
          {notice}
        </small>
      )}
      {pending && (
        <div className="map-tools map-editor-message">
          <b>
            Choose a landing on {shown.name} · {shownLook.name}
          </b>
          <button
            onClick={() => {
              setPending(undefined);
              setNotice("");
            }}
          >
            Cancel link
          </button>
        </div>
      )}
      <div className="map-layout">
        <div className="map-editor-board">
          <MapBoard
            editor={{
              hand,
              pan,
              site,
              expanded,
              focus: () => {
                expand(!expanded);
                showOptions(false);
              },
              grow: pending
                ? undefined
                : (edge, count) => {
                    const changed = edit((d) => growMap(d.plan, edge, count));
                    if (changed) clearSelection();
                    return changed;
                  },
              resize: () => showResize(true),
              floor: tool === "Floor" ? floor : undefined,
              object:
                tool === "Wall" ? wall : tool === "Object" ? object : undefined,
              stamp:
                stamp && stamp.kind === object.kind
                  ? {
                      ...stamp,
                      width: object.width,
                      height: object.height,
                      facing: object.facing,
                    }
                  : stamp,
            }}
            width={plan.width}
            height={plan.height}
            feet={plan.feet}
            level={{ layers: plan.layers, current: shown.id }}
            theme={shown.theme}
            tiles={tiles}
            tokens={tokens}
            selected={pending ? pending.at : marked}
            selection={pending ? [] : selection}
            selecting={selecting}
            shape={canPaint ? shape : undefined}
            onPoint={(point, additive) => mark(point, point, additive)}
            onDrag={canPaint || selecting ? mark : undefined}
          />
        </div>
        <div
          className="map-panel"
          onClickCapture={() => pan(false)}
          onChangeCapture={() => pan(false)}
        >
          <b>
            {pending
              ? "Choose a landing"
              : hand
                ? "Pan"
                : selection.length > 1
                  ? selection.length + " selected"
                  : tool === "Floor"
                    ? "Floor · " + floor
                    : tool}
            {selected ? " · " + coordinates(selected) : ""}
          </b>
          {site && (
            <PresetPicker
              key={preset.name}
              site={site}
              selected={preset}
              rotate={rotatePreset}
              cover={(value) => {
                setIncludeCover(value);
                setNotice("");
              }}
              choose={(value) => {
                setPreset(value);
                setQuarterTurns(0);
                setIncludeCover(true);
                setNotice("");
              }}
              replaceFloors={replaceFloors}
              replace={(value) => {
                allowReplacement(value);
                setNotice("");
              }}
            />
          )}
          {tool === "Floor" && (
            <Palette
              theme={layer.theme}
              options={mapFloors}
              value={floor}
              choose={setFloor}
            />
          )}
          {(tool === "Wall" || tool === "Object") && (
            <ObjectPalette
              theme={layer.theme}
              drag={objectSwatch}
              value={tool === "Wall" ? "wall" : object.kind}
              choose={(kind) => {
                if (kind === "wall") chooseTool("Wall");
                else {
                  if (tool === "Wall") chooseTool("Object");
                  setObject(objectPreset(kind));
                }
              }}
            />
          )}
          {tool === "Link" && !pending && (
            <Palette
              theme={layer.theme}
              options={links}
              value={linkKind}
              choose={chooseLink}
            />
          )}
          {tool === "Object" && (
            <ObjectSize object={object} change={setObject} />
          )}
          {tool === "Object" && isLarge(object) ? (
            <small>
              Tap the upper-left tile, or drag to position one object. Leave the
              full rectangle clear.
            </small>
          ) : (
            canPaint && (
              <>
                <Choice
                  label="Drag shape"
                  value={shape}
                  options={["Line", "Area", "Outline"] as const}
                  change={setShape}
                />
                <small>
                  {(tool === "Wall" || tool === "Object") &&
                    "Drag a swatch onto a tile, or select a brush. "}
                  Tap one tile or drag{" "}
                  {shape === "Outline"
                    ? "between room corners."
                    : shape === "Area"
                      ? "to fill a rectangle."
                      : "to draw a straight line."}
                </small>
              </>
            )
          )}
          {tool === "Floor" && (
            <>
              <Choice
                label="Floor material"
                value={floor}
                options={mapFloors}
                change={setFloor}
              />
              <small>
                Void blocks movement. Add an object to require a special
                crossing on other floors.
              </small>
            </>
          )}
          {tool === "Object" && (
            <ObjectFields object={object} change={setObject} />
          )}
          {tool === "Wall" && <ObjectFields object={wall} change={setWall} />}
          {tool === "Erase" && (
            <Choice
              label="Erase"
              value={erase}
              options={erasers}
              change={setErase}
            />
          )}
          {tool === "Link" && !pending && (
            <>
              <div className="map-link-paint">
                <Choice
                  label="Link type"
                  value={linkKind}
                  options={links}
                  change={chooseLink}
                />
                <Destination
                  layers={plan.layers}
                  layer={layer}
                  landing={destination}
                  change={(to) => {
                    setTarget(to);
                    setCustom(false);
                  }}
                  portal={portal}
                  paired={paired}
                  pair={setPaired}
                />
                {!portal && typeof destination !== "string" && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={custom}
                      onChange={(e) => setCustom(e.target.checked)}
                    />
                    Pick a different landing tile
                  </label>
                )}
                <small>
                  {portal || custom ? (
                    "Tap the start, then tap the landing tile."
                  ) : (
                    <>
                      Tap once to place {link.kind}.{" "}
                      {typeof destination === "string" &&
                        "A new layer will be created. "}
                      {paired
                        ? "A return appears on the same tile on the other floor."
                        : "The landing is on the same tile on the other floor."}
                    </>
                  )}
                </small>
              </div>
              <ObjectFields object={link} change={setLink} />
            </>
          )}
          {tool === "Spawn" && (
            <>
              <Choice
                label="Token type"
                options={["Player start", "NPC", "Creature"] as const}
                value={
                  spawn.kind === "player"
                    ? "Player start"
                    : spawn.kind === "npc"
                      ? "NPC"
                      : "Creature"
                }
                change={(name) =>
                  setSpawn({
                    kind:
                      name === "Player start"
                        ? "player"
                        : name === "NPC"
                          ? "npc"
                          : "creature",
                    name,
                    reserve: false,
                  })
                }
              />
              <SpawnFields
                party={party}
                npcs={npcs}
                tokens={plan.tokens}
                spawn={spawn}
                change={setSpawn}
              />
              <small>
                {spawn.seat
                  ? "Tap to place or move this player’s start."
                  : "Tap to add a token. Use Select to move or edit it."}{" "}
                {plan.tokens.length}/100 placed.
              </small>
            </>
          )}
          {selecting && (
            <>
              {!selection.length && (
                <>
                  <small>
                    Click an object or token to edit it. Drag it to move it.
                  </small>
                  <small>
                    Drag from open ground to select a group. Shift-click to add
                    or remove an item.
                  </small>
                  <small>
                    Use Pan, hold Space and drag, or drag with the middle mouse
                    button. Ctrl + scroll zooms.
                  </small>
                </>
              )}
              {selection.length > 1 && (
                <small>
                  Drag any selected item to move the group. Shift-click to
                  change the selection.
                </small>
              )}
              {single && (
                <small>
                  Floor ·{" "}
                  {tiles[key]?.solid
                    ? "solid wall"
                    : (tiles[key]?.floor ?? layer.theme + " default")}
                </small>
              )}
              {single && stack.length > 1 && (
                <label>
                  On this tile
                  <select
                    value={pickKey(single)}
                    onChange={(e) => {
                      setSelection([
                        stack.find((p) => pickKey(p) === e.target.value)!,
                      ]);
                      history.group = undefined;
                    }}
                  >
                    {stack.map((p) => (
                      <option key={pickKey(p)} value={pickKey(p)}>
                        {p.tokenId
                          ? "Token · " +
                            tokens.find((t) => t.id === p.tokenId)!.name
                          : "Object · " + look.tiles[tileKey(p)].object!.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {token && (
                <div className="map-editor-detail" key={token.id}>
                  <b>
                    {token.kind === "npc"
                      ? "NPC"
                      : token.kind === "player"
                        ? "Player start"
                        : "Creature"}
                  </b>
                  <SpawnFields
                    npcs={npcs}
                    tokens={plan.tokens}
                    party={party.filter(
                      (p) =>
                        !plan.tokens.some(
                          (t) => t.id !== token.id && t.seat === p.id,
                        ),
                    )}
                    spawn={token}
                    change={(value) =>
                      edit(
                        (d) =>
                          Object.assign(
                            d.plan.tokens.find((t) => t.id === token.id)!,
                            value,
                          ),
                        token.id,
                      )
                    }
                  />
                </div>
              )}
              {item && (
                <div className="map-editor-detail" key={item.id}>
                  <b>{objectLabel(item.kind)}</b>
                  {single && item.destination && landing && (
                    <>
                      <Destination
                        layers={plan.layers}
                        layer={layer}
                        landing={landing}
                        portal={item.kind === "portal"}
                        change={(to) => {
                          if (item.kind === "portal") {
                            if (typeof to !== "string")
                              setPending({
                                at: single,
                                layer: to.id,
                                paired: hasReturn,
                              });
                          } else connect(single, to, single, hasReturn);
                        }}
                        paired={hasReturn}
                        pair={(twoWay) =>
                          connect(single, landing, item.destination!, twoWay)
                        }
                      />
                      <small>
                        {landing.name} · Tile {coordinates(item.destination)}.
                        {hasReturn &&
                          item.kind !== "portal" &&
                          landing !== layer &&
                          key === tileKey(item.destination) &&
                          " Drag or remove this link to change both ends together."}
                      </small>
                      <div className="map-editor-pair">
                        <button onClick={visitLanding}>View landing</button>
                        <button
                          onClick={() =>
                            setPending({
                              at: single,
                              layer: landing.id,
                              paired: hasReturn,
                            })
                          }
                        >
                          Change landing
                        </button>
                      </div>
                    </>
                  )}
                  <ObjectFields
                    size
                    object={item}
                    change={(next) =>
                      edit(
                        (d) => setObjectSize(d.plan, d.look, single!, next),
                        item.id,
                      )
                    }
                  />
                </div>
              )}
              {selection.length > 0 && (
                <>
                  <button onClick={removeSelection} title="Delete or Backspace">
                    {item
                      ? "Remove object"
                      : token
                        ? "Remove token"
                        : "Delete selection"}
                  </button>
                  <button onClick={clearSelection}>Clear selection</button>
                </>
              )}
              <small className="map-editor-keys">
                <kbd>V</kbd> Select <kbd>Esc</kbd> Clear <kbd>Del</kbd> Remove
              </small>
              <small className="map-editor-keys">
                <kbd>Ctrl / ⌘ + Z</kbd> Undo <kbd>+ Shift</kbd> Redo
              </small>
            </>
          )}
        </div>
      </div>
    </fieldset>
  );
}
