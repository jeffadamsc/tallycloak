import { useId, useRef, useState, type PointerEvent } from "react";
import type { MapTheme, Point } from "../../packages/domain/maps.ts";
import { Icon } from "./icons.tsx";
import { MapArt } from "./map-art.tsx";
import { depth, useMapCamera } from "./map-camera.ts";
import {
  center,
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
  tiles: BoardTiles;
  tokens: Figure[];
  fog?: boolean;
  editor?: boolean;
  selecting?: boolean;
  shape?: Stroke;
  selection?: MapPick[];
  selected?: Point;
  origin?: Point;
  onPoint: (p: Point, additive?: boolean) => void;
  onDrag?: (from: Point, to: Point, additive?: boolean) => void;
};
type Gesture = {
  id: number;
  start: Point;
  shift: boolean;
  lift: number;
  pan?: Point;
};
const limit = (n: number, max: number) =>
  Math.max(0, Math.min(n, max - 0.00001));
const label = (p: Point) =>
  [Math.floor(p.x) + 1, Math.floor(p.y) + 1].join(", ");
function aim(e: PointerEvent<SVGSVGElement>, width: number, height: number) {
  const box = e.currentTarget.getBoundingClientRect();
  return {
    x: limit(((e.clientX - box.left) * width) / box.width, width),
    y: limit(((e.clientY - box.top) * height) / box.height, height),
  };
}
// The top of a miniature or tall prop can extend over the row above.
// Keep that same finger offset throughout the gesture, including release.
function hit(e: PointerEvent<SVGSVGElement>, board: BoardProps, lift?: number) {
  const point = aim(e, board.width, board.height);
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

function describe(p: Point, { tiles, tokens, fog }: BoardProps) {
  const key = tileKey(p),
    tile = tiles[key],
    o = tile?.object;
  return [
    label(p),
    !tile && fog && "Fog",
    tile?.floor,
    o?.name,
    o?.open && "open",
    o?.locked && "locked",
    o && "hidden" in o && o.hidden && "hidden",
    tile && "shadow" in tile && tile.shadow && "memory",
    ...tokens.filter((t) => tileKey(t) === key).map((t) => t.name),
  ]
    .filter(Boolean)
    .join(" · ");
}

function Preview({
  board,
  start,
  end,
  prefix,
  additive,
}: {
  board: BoardProps;
  start: Point;
  end: Point;
  prefix: string;
  additive: boolean;
}) {
  const { selecting, selection = [], tokens, tiles, shape } = board;
  const at = tileKey(start);
  const top = tokens.findLast((t) => tileKey(t) === at);
  if (selecting && (top || tiles[at]?.object)) {
    const picks = selection.some((p) => tileKey(p) === at)
      ? selection
      : [
          ...(additive ? selection : []),
          {
            ...center(start),
            tokenId: top && "id" in top ? top.id : undefined,
          },
        ];
    const dx = Math.floor(end.x) - Math.floor(start.x),
      dy = Math.floor(end.y) - Math.floor(start.y);
    return (
      <g transform={`translate(${dx * 32} ${dy * 32})`} opacity=".85">
        {picks.map((p, i) => {
          const token =
            p.tokenId && tokens.find((t) => "id" in t && t.id === p.tokenId);
          return (
            <g key={i}>
              {token ? (
                <Token token={token} prefix={prefix} />
              ) : (
                <use
                  x={Math.floor(p.x) * 32}
                  y={Math.floor(p.y) * 32}
                  href={"#" + prefix + tiles[tileKey(p)]?.object?.kind}
                />
              )}
              <Outline point={p} />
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
function Outline({ point }: { point: Point }) {
  return (
    <rect
      x={Math.floor(point.x) * 32 + 0.8}
      y={Math.floor(point.y) * 32 + 0.8}
      width="30.4"
      height="30.4"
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
    editor = false,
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
    editor,
    editor ? tokens[0] : origin,
  );
  const { scroll, canvas, tile, fit, change, hand, expanded, grid, names } =
    camera;
  const [cursor, hover] = useState<Point>();
  const [holding, hold] = useState(false);
  const gesture = useRef<Gesture>();
  const target = cursor ?? selected ?? selection[0];
  const start = gesture.current?.start;
  const from = start ?? origin;
  const panning = holding || hand || !!gesture.current?.pan;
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
          onClick={() => camera.pan(!hand)}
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
        <small>
          {width} × {height} · {feet} ft / tile
        </small>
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
            title="Toggle full workspace"
            onClick={() => camera.expand(!expanded)}
          >
            <Icon name={expanded ? "contract" : "expand"} size={16} />
          </button>
        )}
      </div>
      <div
        ref={scroll}
        className="map-scroll"
        style={editor ? undefined : { aspectRatio: width / (height * depth) }}
      >
        <div className="map-paper">
          <svg
            ref={canvas}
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
                stop();
                hold(false);
                camera.pan(false);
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
                  next.x * tile - frame.clientWidth / 2,
                  next.y * tile * depth - frame.clientHeight / 2,
                );
            }}
            onKeyUp={(e) => {
              if (e.key === " ") hold(false);
            }}
            onBlur={() => {
              hold(false);
              stop();
            }}
            onPointerDown={(e) => {
              if (!e.isPrimary || e.button > 1) return;
              e.preventDefault();
              e.currentTarget.focus({ preventScroll: true });
              e.currentTarget.setPointerCapture(e.pointerId);
              const frame = scroll.current!;
              const { point: start, lift } = hit(e, board);
              gesture.current = {
                id: e.pointerId,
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
              hover(start);
            }}
            onPointerMove={(e) => {
              if (!e.isPrimary) return;
              const pan = gesture.current?.pan;
              if (pan)
                scroll.current!.scrollTo(pan.x - e.clientX, pan.y - e.clientY);
              else hover(hit(e, board, gesture.current?.lift).point);
            }}
            onPointerLeave={() => {
              if (!gesture.current) hover(undefined);
            }}
            onPointerCancel={stop}
            onLostPointerCapture={() => {
              if (gesture.current) stop();
            }}
            onPointerUp={(e) => {
              const g = gesture.current;
              if (!g || g.id !== e.pointerId) return;
              stop();
              if (g.pan) return;
              const { point } = hit(e, board, g.lift);
              if (onDrag && tileKey(g.start) !== tileKey(point))
                onDrag(g.start, point, g.shift);
              else onPoint(g.start, g.shift);
            }}
          >
            <MapArt prefix={prefix} theme={theme} />
            <Terrain prefix={prefix} tiles={tiles} fog={fog} grid={grid} />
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
                <Outline key={i} point={p} />
              ))}
              {!panning &&
              start &&
              cursor &&
              onDrag &&
              tileKey(start) !== tileKey(cursor) ? (
                <Preview
                  board={board}
                  start={start}
                  end={cursor}
                  prefix={prefix}
                  additive={!!gesture.current?.shift}
                />
              ) : (
                !panning &&
                from &&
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
              {target && !panning && (
                <rect
                  x={Math.floor(target.x) * 32 + 1}
                  y={Math.floor(target.y) * 32 + 1}
                  width="30"
                  height="30"
                  fill="#ffe19812"
                  stroke="#ffe198"
                  strokeWidth="1.4"
                />
              )}
            </g>
          </svg>
        </div>
      </div>
      <small aria-live="polite" className="map-hint">
        {hand
          ? "Drag to pan. Turn Pan off to select or paint."
          : target
            ? describe(target, board)
            : editor
              ? "Space + drag to pan · Ctrl or ⌘ + scroll to zoom"
              : "Point to a tile or use the arrow keys and Enter."}
      </small>
    </div>
  );
}
