import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  isLarge,
  objectOrigin,
  passageDirection,
  type LayerOrder,
  type MapFloor,
  type MapKind,
  type MapTheme,
  type Point,
} from "../../packages/domain/maps.ts";
import { PresetDrawing } from "./map-preset-picker.tsx";
import type { PresetSite } from "./map-preset-tools.ts";
import { useMapPointer } from "./map-pointer.ts";
import { Icon } from "./icons.tsx";
import { objectLabel } from "../../packages/domain/map-props.ts";
import { MapArt, PlacedProp, type PropStamp } from "./map-art.tsx";
import { depth, useMapCamera } from "./map-camera.ts";
import {
  center,
  mapEdges,
  type MapEdge,
  stroke,
  tileKey,
  type Stroke,
  type MapPick,
} from "./map-editor-tools.ts";
import {
  Figures,
  Terrain,
  Token,
  type BoardTiles,
  type Figure,
} from "./map-scene.tsx";

type BoardProps = {
  width: number;
  height: number;
  feet: number;
  theme: MapTheme;
  level?: LayerOrder;
  tiles: BoardTiles;
  tokens: Figure[];
  fog?: boolean;
  editor?: {
    hand: boolean;
    pan: (panning: boolean) => void;
    resize: () => void;
    expanded: boolean;
    focus: () => void;
    grow?: (edge: MapEdge, count: number) => boolean;
    floor?: MapFloor;
    site?: PresetSite;
    object?: PropStamp;
    stamp?: Point & PropStamp;
  };
  selecting?: boolean;
  shape?: Stroke;
  selection?: MapPick[];
  selected?: Point;
  origin?: Point;
  onPoint: (p: Point, additive?: boolean) => void;
  onRosterDrop?: (id: string, p: Point) => void;
  onDrag?: (from: Point, to: Point, additive?: boolean) => void;
};
type Gesture = {
  start: Point;
  shift: boolean;
  lift: number;
  pan?: Point;
};
const limit = (n: number, max: number) =>
  Math.max(0, Math.min(n, max - 0.00001));
const label = (p: Point) =>
  [Math.floor(p.x) + 1, Math.floor(p.y) + 1].join(", ");
export function aim(
  canvas: SVGSVGElement,
  e: { clientX: number; clientY: number },
  width: number,
  height: number,
) {
  const box = canvas.getBoundingClientRect();
  return {
    x: limit(((e.clientX - box.left) * width) / box.width, width),
    y: limit(((e.clientY - box.top) * height) / box.height, height),
  };
}
// The top of a miniature or tall prop can extend over the row above.
// Keep that same finger offset throughout the gesture, including release.
function hit(
  canvas: SVGSVGElement,
  e: ReactPointerEvent<SVGSVGElement> | PointerEvent,
  board: BoardProps,
  lift?: number,
) {
  const point = aim(canvas, e, board.width, board.height);
  if (
    lift === undefined &&
    (board.selecting || (!board.editor && !board.fog))
  ) {
    const row = (e.target as Element)
      .closest("[data-map-row]")
      ?.getAttribute("data-map-row");
    if (row && Number(row) > point.y)
      lift = Math.max(0.25, Number(row) - point.y + 0.01);
  }
  if (lift) point.y = limit(point.y + lift, board.height);
  return { point, lift: lift ?? 0 };
}

function describe(p: Point, { tiles, tokens, fog, level }: BoardProps) {
  const key = tileKey(p),
    tile = tiles[key],
    o = tile?.object;
  return [
    label(p),
    !tile && fog && "Fog",
    tile?.solid && "Solid wall",
    tile?.floor,
    o?.name,
    o && passageDirection(o, level),
    o?.open && "open",
    o?.locked && "locked",
    o && "hidden" in o && o.hidden && "hidden",
    tile && "shadow" in tile && tile.shadow && "memory",
    ...tokens.filter((t) => tileKey(t) === key).map((t) => t.name),
  ]
    .filter(Boolean)
    .join(" · ");
}

function movingItems(
  { selection = [], tokens, tiles }: BoardProps,
  start: Point,
  end: Point,
  additive: boolean,
) {
  const at = tileKey(start);
  const top = tokens.findLast((t) => tileKey(t) === at);
  if (top || tiles[at]?.object) {
    const anchor = objectOrigin(start, tiles[at]);
    const picks = selection.some(
      (p) => tileKey(p) === (p.tokenId ? at : tileKey(anchor)),
    )
      ? selection
      : [
          ...(additive ? selection : []),
          {
            ...(top ? center(start) : anchor),
            tokenId: top && "id" in top ? top.id : undefined,
          },
        ];
    const dx = Math.floor(end.x) - Math.floor(start.x),
      dy = Math.floor(end.y) - Math.floor(start.y);
    return { picks, dx, dy };
  }
}

function Preview({
  board,
  start,
  end,
  prefix,
  drag,
}: {
  board: BoardProps;
  start: Point;
  end: Point;
  prefix: string;
  drag: ReturnType<typeof movingItems>;
}) {
  const { selecting, tokens, tiles, shape } = board;
  if (drag) {
    const { picks, dx, dy } = drag;
    return (
      <g transform={`translate(${dx * 32} ${dy * 32})`} opacity=".85">
        {picks.map((p, i) => {
          const token =
            p.tokenId && tokens.find((t) => "id" in t && t.id === p.tokenId);
          const object = tiles[tileKey(p)]?.object;
          return (
            <g key={i}>
              {token ? (
                <Token token={token} prefix={prefix} />
              ) : (
                object &&
                object.kind !== "fence" && (
                  <g
                    transform={`translate(${Math.floor(p.x) * 32} ${Math.floor(p.y) * 32})`}
                  >
                    <PlacedProp
                      object={object}
                      prefix={prefix}
                      direction={passageDirection(object, board.level)}
                    />
                  </g>
                )
              )}
              <Outline point={p} size={token ? undefined : object} />
            </g>
          );
        })}
      </g>
    );
  }
  if (selecting || shape === "Area") {
    const a = center(start),
      b = center(end);
    return (
      <rect
        x={Math.floor(Math.min(a.x, b.x)) * 32}
        y={Math.floor(Math.min(a.y, b.y)) * 32}
        width={(Math.abs(a.x - b.x) + 1) * 32}
        height={(Math.abs(a.y - b.y) + 1) * 32}
        stroke="#7bd6ff"
        fill="#7bd6ff"
        fillOpacity=".23"
        strokeWidth="1.25"
        strokeDasharray={selecting ? "4 2" : undefined}
      />
    );
  }
  return shape ? (
    <>
      {Array.from(stroke(start, end, shape)).map((p) => (
        <Outline key={tileKey(p)} point={p} />
      ))}
    </>
  ) : null;
}
function Outline({
  point,
  size,
}: {
  point: Point;
  size?: Pick<PropStamp, "width" | "height">;
}) {
  return (
    <rect
      x={Math.floor(point.x) * 32 + 0.8}
      y={Math.floor(point.y) * 32 + 0.8}
      width={(size?.width ?? 1) * 32 - 1.6}
      height={(size?.height ?? 1) * 32 - 1.6}
      fill="#63cfef22"
      stroke="#78e0ff"
      strokeWidth="1.6"
    />
  );
}

export function MapBoard(board: BoardProps) {
  const {
    width,
    height,
    feet,
    theme,
    tiles,
    tokens,
    fog,
    editor,
    shape,
    selecting,
    selection = [],
    selected,
    origin,
    onPoint,
    onDrag,
  } = board;
  const prefix = "board" + useId().replaceAll(":", "") + "-";
  const camera = useMapCamera(
    width,
    height,
    !!editor,
    editor ? tokens[0] : origin,
    editor && selecting ? (selection[0] ?? selected) : undefined,
  );
  const { hand, pan } = editor ?? camera;
  const { scroll, canvas, tile, fit, change, margin, grid, names } = camera;
  const expanded = editor?.expanded;
  const tracks = `${margin}px max-content ${margin}px`;
  const [cursor, hover] = useState<Point>();
  const [holding, hold] = useState(false);
  const gesture = useRef<Gesture>();
  const track = useMapPointer();
  // The GM can rotate the preview with R while the pointer is held down.
  // Use the current placement on release, or cancel if the tool changed.
  const presetDrop = useRef<BoardProps["onPoint"]>();
  useLayoutEffect(() => {
    presetDrop.current = editor?.site ? onPoint : undefined;
  }, [editor?.site, onPoint]);
  const target = editor?.stamp ?? cursor ?? selected ?? selection[0];
  const start = gesture.current?.start;
  const from = start ?? origin;
  const panning = holding || hand || !!gesture.current?.pan;
  // Preview on pointer down. The editor commits just once, on release,
  // so cancelling a drag never leaves a stray tile in the undo history.
  const site = !panning && cursor ? editor?.site : undefined;
  const issue = cursor && site?.issue(cursor);
  const floorPreview =
    editor?.floor && shape && !panning && start && cursor
      ? Array.from(
          stroke(start, cursor, shape),
          (p) => "M" + p.x * 32 + " " + p.y * 32 + "h32v32h-32Z",
        ).join("")
      : undefined;
  const stamp =
    editor?.stamp ??
    (!panning && start && cursor && shape ? editor?.object : undefined);
  const brush = stamp ?? editor?.object;
  const objectPreview = stamp?.kind;
  const large = stamp && isLarge(stamp);
  const kinds = useMemo(() => {
    const used = new Set<MapKind>();
    for (const { object } of Object.values(tiles))
      if (object) used.add(object.kind);
    if (objectPreview) used.add(objectPreview);
    return [...used];
  }, [tiles, objectPreview]);
  const objectTiles = editor?.stamp
    ? [editor.stamp]
    : large && cursor
      ? [cursor]
      : objectPreview && start && cursor && shape
        ? Array.from(stroke(start, cursor, shape))
        : [];
  const dragging =
    !panning &&
    start &&
    cursor &&
    onDrag &&
    !floorPreview &&
    tileKey(start) !== tileKey(cursor);
  const drag =
    selecting && dragging
      ? movingItems(board, start, cursor, !!gesture.current?.shift)
      : undefined;
  // Project only the changed fence positions. Remove the whole selection
  // first so a run can slide along its own length.
  const fencePreview = new Map<string, boolean>();
  if (drag) {
    const fences = drag.picks.filter(
      (p) => !p.tokenId && tiles[tileKey(p)]?.object?.kind === "fence",
    );
    for (const p of fences) fencePreview.set(tileKey(p), false);
    for (const p of fences)
      fencePreview.set(tileKey({ x: p.x + drag.dx, y: p.y + drag.dy }), true);
  }
  for (const p of objectTiles) {
    const key = tileKey(p);
    if (objectPreview === "fence" || tiles[key]?.object?.kind === "fence")
      fencePreview.set(key, objectPreview === "fence");
  }
  const moving = target && tileKey(target);
  const overItem =
    selecting &&
    moving &&
    (tiles[moving]?.object || tokens.some((t) => tileKey(t) === moving));
  function stop() {
    gesture.current = undefined;
    hover(undefined);
  }
  return (
    <div className={"map-board" + (expanded ? " map-focus" : "")}>
      <div className="map-viewport-tools">
        {editor && (
          <div className="map-size-tools">
            <button
              type="button"
              onClick={editor.resize}
              aria-haspopup="dialog"
            >
              <Icon name="edit" size={15} />
              Resize map
            </button>
            <strong>
              {width} × {height} tiles
            </strong>
          </div>
        )}
        {editor && <span className="map-zoom-title">Zoom</span>}
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          disabled={tile <= fit + 0.001}
          onClick={() => change(tile / 1.25)}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Fit map"
          title="Fit the entire map"
          onClick={() => change("fit")}
        >
          Fit
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          disabled={tile >= camera.max}
          onClick={() => change(tile * 1.25)}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Pan map"
          title="Pan map · Space + drag"
          aria-pressed={hand}
          onClick={() => pan(!hand)}
        >
          <Icon name="pan" size={17} />
        </button>
        <button
          type="button"
          aria-label="Show grid"
          title="Toggle grid"
          aria-pressed={grid}
          onClick={() => camera.showGrid(!grid)}
        >
          <Icon name="grid" size={16} />
        </button>
        <button
          type="button"
          aria-label="Show token names"
          title="Toggle names"
          aria-pressed={names}
          onClick={() => camera.showNames(!names)}
        >
          Aa
        </button>
        {!editor && (
          <small>
            {width} × {height} · {feet} ft / tile
          </small>
        )}
        <b className="map-distance">
          {from &&
            target &&
            !panning &&
            (Math.hypot(from.x - target.x, from.y - target.y) * feet).toFixed(
              2,
            ) + " ft"}
        </b>
        {editor && (
          <button
            type="button"
            aria-pressed={expanded}
            aria-label={expanded ? "Exit focus mode" : "Focus mode"}
            title={
              expanded
                ? "Return to the editor (Esc)"
                : "Expand map to fill the window"
            }
            onClick={editor.focus}
          >
            <Icon name={expanded ? "contract" : "expand"} size={16} />
            <span className="map-focus-label">
              {expanded ? "Exit" : "Expand"}
            </span>
          </button>
        )}
      </div>
      <div
        ref={scroll}
        className="map-scroll"
        style={editor ? undefined : { aspectRatio: width / (height * depth) }}
      >
        <div
          className="map-paper"
          style={{ gridTemplateColumns: tracks, gridTemplateRows: tracks }}
        >
          <svg
            ref={canvas}
            onDragOver={(e) => {
              if (
                board.onRosterDrop &&
                e.dataTransfer.types.includes(
                  "application/x-tallycloak-fighter",
                )
              )
                e.preventDefault();
            }}
            onDrop={(e) => {
              const key = e.dataTransfer.getData(
                "application/x-tallycloak-fighter",
              );
              if (board.onRosterDrop && key) {
                e.preventDefault();
                board.onRosterDrop(key, aim(e.currentTarget, e, width, height));
              }
            }}
            role="application"
            aria-label="Map board"
            aria-description="Use arrow keys to aim. Enter selects a tile. Hold Space and drag to pan."
            tabIndex={0}
            style={{
              width: tile * width,
              height: tile * height * depth,
              touchAction: editor || hand ? "none" : "pan-x pan-y",
              cursor: panning
                ? "grab"
                : overItem
                  ? "move"
                  : selecting
                    ? "default"
                    : "crosshair",
            }}
            viewBox={`0 0 ${width * 32} ${height * 32}`}
            preserveAspectRatio="none"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                if (panning) e.preventDefault();
                stop();
                hold(false);
                pan(false);
                return;
              }
              if (e.key === " ") {
                e.preventDefault();
                hold(true);
                return;
              }
              const p = cursor ??
                selected ??
                selection[0] ??
                origin ?? { x: 0.5, y: 0.5 };
              if (e.key === "Enter") {
                e.preventDefault();
                onPoint(p, e.shiftKey);
                return;
              }
              const delta: Record<string, number[]> = {
                ArrowLeft: [-1, 0],
                ArrowRight: [1, 0],
                ArrowDown: [0, 1],
                ArrowUp: [0, -1],
              };
              const step = delta[e.key];
              if (!step) return;
              e.preventDefault();
              const next = center({
                x: limit(p.x + step[0], width),
                y: limit(p.y + step[1], height),
              });
              hover(next);
              const frame = scroll.current!;
              const rect = frame.getBoundingClientRect(),
                pos = e.currentTarget.getBoundingClientRect();
              const x = pos.left + next.x * tile,
                y = pos.top + next.y * tile * depth;
              if (
                x < rect.left ||
                x > rect.right ||
                y < rect.top ||
                y > rect.bottom
              )
                frame.scrollTo(
                  margin + next.x * tile - frame.clientWidth / 2,
                  margin + next.y * tile * depth - frame.clientHeight / 2,
                );
            }}
            onKeyUp={(e) => {
              if (e.key === " ") hold(false);
            }}
            onBlur={() => hold(false)}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button > 1) return;
              e.preventDefault();
              e.currentTarget.focus({ preventScroll: true });
              const frame = scroll.current!,
                surface = e.currentTarget;
              const { point: start, lift } = hit(surface, e, board);
              const g: Gesture = {
                lift,
                start,
                shift: e.shiftKey,
                pan:
                  holding || hand || e.button === 1
                    ? {
                        x: frame.scrollLeft + e.clientX,
                        y: frame.scrollTop + e.clientY,
                      }
                    : undefined,
              };
              gesture.current = g;
              hover(start);
              track(
                e,
                (event) => {
                  if (g.pan)
                    frame.scrollTo(
                      g.pan.x - event.clientX,
                      g.pan.y - event.clientY,
                    );
                  else hover(hit(surface, event, board, g.lift).point);
                },
                (event) => {
                  stop();
                  if (g.pan) return;
                  const { point } = hit(surface, event, board, g.lift);
                  if (editor?.site) presetDrop.current?.(point);
                  else if (onDrag && tileKey(g.start) !== tileKey(point))
                    onDrag(g.start, point, g.shift);
                  else onPoint(g.start, g.shift);
                },
                () => {
                  stop();
                  hold(false);
                },
              );
            }}
            onPointerMove={(e) => {
              if (e.isPrimary && !gesture.current)
                hover(hit(e.currentTarget, e, board).point);
            }}
            onPointerLeave={() => {
              if (!gesture.current) hover(undefined);
            }}
          >
            <MapArt prefix={prefix} theme={theme} kinds={kinds} />
            <Terrain
              prefix={prefix}
              tiles={tiles}
              level={board.level}
              fog={fog}
              grid={grid}
              material={editor?.floor}
              preview={floorPreview}
              fencePreview={fencePreview.size ? fencePreview : undefined}
            />
            {site && cursor && (
              <g
                data-preset-preview={site.preset.plan.name}
                pointerEvents="none"
                transform={`translate(${Math.floor(cursor.x) * 32} ${Math.floor(cursor.y) * 32})`}
              >
                <g opacity={issue ? 0.4 : 0.87}>
                  <PresetDrawing
                    preset={site.preset}
                    index={site.preset.base}
                    theme={theme}
                  />
                </g>
                <rect
                  x="1"
                  y="1"
                  width={site.preset.plan.width * 32 - 2}
                  height={site.preset.plan.height * 32 - 2}
                  fill={issue ? "#b22b2033" : "none"}
                  stroke={issue ? "#ff775c" : "#ffe198"}
                  strokeWidth="2"
                />
              </g>
            )}
            {stamp && objectPreview !== "fence" && (
              <g
                data-object-preview={objectPreview}
                pointerEvents="none"
                opacity=".88"
              >
                {objectTiles.map((p) => (
                  <g
                    key={tileKey(p)}
                    transform={`translate(${Math.floor(p.x) * 32} ${Math.floor(p.y) * 32})`}
                  >
                    <PlacedProp prefix={prefix} object={stamp} top={p.y < 1} />
                  </g>
                ))}
              </g>
            )}
            <Figures
              prefix={prefix}
              tokens={tokens}
              origin={origin}
              names={names}
              tile={tile}
              width={width}
              height={height}
            />
            <g pointerEvents="none">
              {selection.map((p, i) => (
                <Outline
                  key={i}
                  point={p}
                  size={p.tokenId ? undefined : tiles[tileKey(p)]?.object}
                />
              ))}
              {dragging && !large ? (
                <Preview
                  board={board}
                  start={start}
                  end={cursor}
                  prefix={prefix}
                  drag={drag}
                />
              ) : (
                !panning &&
                !large &&
                !site &&
                from &&
                !floorPreview &&
                target && (
                  <line
                    x1={from.x * 32}
                    y1={from.y * 32}
                    x2={target.x * 32}
                    y2={target.y * 32}
                    stroke="#fff1c1"
                    strokeWidth="1.4"
                    strokeDasharray="4 2"
                  />
                )
              )}
              {selected &&
                !editor &&
                !tokens.some(
                  (t) => t.x === selected.x && t.y === selected.y,
                ) && (
                  <circle
                    cx={selected.x * 32}
                    cy={selected.y * 32}
                    r="4"
                    fill="#182434"
                    stroke="#ffe5a0"
                    strokeWidth="2"
                  />
                )}
              {target && !panning && !site && (
                <rect
                  x={Math.floor(target.x) * 32 + 1}
                  y={Math.floor(target.y) * 32 + 1}
                  width={32 * (brush?.width ?? 1) - 2}
                  height={32 * (brush?.height ?? 1) - 2}
                  fill="#ffe19812"
                  stroke="#ffe198"
                  strokeWidth="1.4"
                />
              )}
            </g>
          </svg>
          {editor?.grow &&
            mapEdges.map((edge) => {
              const row = edge === "top" || edge === "bottom";
              const remaining = 48 - (row ? height : width);
              const action = row
                ? edge === "top"
                  ? "Add row above"
                  : "Add row below"
                : "Add column on the " + edge;
              const middle = (row ? camera.size.x : camera.size.y) / 2 - margin;
              return (
                <div key={edge} className={"map-edge map-edge-" + edge}>
                  <button
                    type="button"
                    aria-label={action}
                    title={
                      remaining
                        ? action + " · Shift-click for up to 5"
                        : "Maximum of 48 " + (row ? "rows" : "columns")
                    }
                    disabled={!remaining}
                    style={
                      row
                        ? { left: middle, right: middle }
                        : { top: middle, bottom: middle }
                    }
                    onClick={(e) => {
                      if (
                        editor.grow?.(
                          edge,
                          e.shiftKey ? Math.min(5, remaining) : 1,
                        )
                      ) {
                        camera.growth.current = edge;
                        hover(undefined);
                      }
                    }}
                  >
                    <Icon name="plus" size={16} />
                  </button>
                </div>
              );
            })}
        </div>
      </div>
      <small aria-live="polite" className="map-hint">
        {hand
          ? editor
            ? "Drag to pan. Select a tool or brush to resume editing."
            : "Drag to pan. Turn Pan off to select a point."
          : site && cursor
            ? (issue ?? site.preset.plan.name + " · " + label(cursor))
            : objectPreview && target
              ? "Placing " + objectLabel(objectPreview) + " · " + label(target)
              : floorPreview && cursor
                ? "Painting " + editor?.floor + " · " + label(cursor)
                : target
                  ? describe(target, board)
                  : editor
                    ? "Space + drag to pan · Ctrl or ⌘ + scroll to zoom"
                    : "Point to a tile or use the arrow keys and Enter."}
      </small>
    </div>
  );
}
