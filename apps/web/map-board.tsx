import { memo, useId, useRef, useState, type PointerEvent } from "react";
import type {
  MapTile,
  MapToken,
  MapTheme,
  Point,
  SeenTile,
  SeenToken,
} from "../../packages/domain/maps.ts";
import { MapArt } from "./map-art.tsx";

type BoardProps = {
  width: number;
  height: number;
  feet: number;
  theme: MapTheme;
  tiles: Record<string, MapTile | SeenTile>;
  tokens: (MapToken | SeenToken)[];
  fog?: boolean;
  selected?: Point;
  origin?: Point;
  onPoint: (p: Point) => void;
  onDrag?: (from: Point, to: Point) => void;
};
const tileKey = ({ x, y }: Point) => Math.floor(x) + "," + Math.floor(y);
const label = ({ x, y }: Point) =>
  [Math.floor(x) + 1, Math.floor(y) + 1].join(", ");
const scale = ({ x, y }: Point) => ({ x: x * 32, y: y * 32 });
function tileTitle(tile: MapTile | SeenTile) {
  const o = tile.object;
  return [
    tile.floor,
    o?.name,
    o?.open && "open",
    o?.locked && "locked",
    o && "hidden" in o && o.hidden && "hidden",
    "shadow" in tile && tile.shadow && "memory",
  ]
    .filter(Boolean)
    .join(" · ");
}

const Terrain = memo(function Terrain({
  prefix,
  tiles,
  fog,
}: {
  prefix: string;
  tiles: BoardProps["tiles"];
  fog?: boolean;
}) {
  return (
    <>
      {Object.entries(tiles).map(([key, tile]) => {
        const [x, y] = key.split(",").map(Number);
        const o = tile.object;
        const hidden = o && "hidden" in o && o.hidden;
        const shadow = "shadow" in tile && tile.shadow;
        return (
          <g key={key} transform={"translate(" + x * 32 + " " + y * 32 + ")"}>
            {fog && !tile.floor && (
              <rect
                x={0}
                y={0}
                width="32"
                height="32"
                fill={"url(#" + prefix + "base)"}
              />
            )}
            {tile.floor && <use href={"#" + prefix + tile.floor} />}
            {o && (
              <>
                <use href={"#" + prefix + o.kind} opacity={o.open ? 0.42 : 1} />
                {o.open && (
                  <path
                    d="M17 23l4 4 9-11"
                    fill="none"
                    stroke="#b3ffd0"
                    strokeWidth="3"
                  />
                )}
                {o.locked && (
                  <path
                    d="M21 20v-4a4 4 0 0 1 8 0v4h2v10H19V20Z"
                    stroke="#271831"
                    strokeWidth="2"
                    fill="#ffc465"
                  />
                )}
                {(o.skill || hidden) && (
                  <g>
                    <circle
                      cx="8"
                      cy="8"
                      r="7"
                      fill={hidden ? "#763886" : "#233148"}
                      stroke="#ffedba"
                    />
                    <text
                      x="8"
                      y="12"
                      fontSize="12"
                      fontWeight="bold"
                      textAnchor="middle"
                      fill="white"
                    >
                      {hidden ? "H" : "?"}
                    </text>
                  </g>
                )}
              </>
            )}
            {shadow && (
              <rect width="32" height="32" fill="#050c21" opacity=".62" />
            )}
          </g>
        );
      })}
    </>
  );
});

function Token({ token: t }: { token: MapToken | SeenToken }) {
  const self = "self" in t && t.self;
  const reserve = "reserve" in t && t.reserve;
  const start = "seat" in t ? !t.seat : "id" in t && t.kind === "player";
  const color =
    t.kind === "player" ? "#145265" : t.kind === "npc" ? "#385535" : "#862f33";
  return (
    <g
      transform={"translate(" + t.x * 32 + " " + t.y * 32 + ")"}
      opacity={reserve ? 0.7 : 1}
    >
      <circle r="13" cy="1" fill="#13151ccc" />
      <circle
        r="12"
        fill={color}
        stroke={self ? "#ffdc85" : "#faf1df"}
        strokeWidth={self ? 3 : 1.5}
        strokeDasharray={reserve || start ? "3 2" : undefined}
      />
      <text
        textAnchor="middle"
        y="4"
        fontSize="11"
        fontWeight="700"
        fill="white"
      >
        {t.name
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()}
      </text>
      {(self || reserve) && (
        <path d="M-5 -18H5L0 -12Z" fill={self ? "#ffdc85" : "#f9b998"} />
      )}
    </g>
  );
}

function limit(n: number, max: number) {
  return Math.max(0, Math.min(n, max - 0.00001));
}
function aim(e: PointerEvent<SVGSVGElement>, width: number, height: number) {
  const rect = e.currentTarget.getBoundingClientRect();
  return {
    x: limit(((e.clientX - rect.left) * width) / rect.width, width),
    y: limit(((e.clientY - rect.top) * height) / rect.height, height),
  };
}

export function MapBoard({
  width,
  height,
  feet,
  theme,
  tiles,
  tokens,
  fog,
  selected,
  origin,
  onPoint,
  onDrag,
}: BoardProps) {
  const prefix = "board" + useId().replaceAll(":", "") + "-";
  const [zoom, setZoom] = useState(1);
  const [cursor, hover] = useState<Point>();
  const anchor = useRef<Point>();
  const target = cursor ?? selected;
  const from = anchor.current ?? origin;
  const title =
    target &&
    [
      label(target),
      tiles[tileKey(target)]
        ? tileTitle(tiles[tileKey(target)])
        : fog
          ? "Fog"
          : "",
      ...tokens
        .filter((t) => tileKey(t) === tileKey(target))
        .map((t) => t.name),
    ]
      .filter(Boolean)
      .join(" · ");
  return (
    <div className="map-board">
      <div className="map-tools">
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom === 1}
          onClick={() => setZoom(zoom - 0.5)}
        >
          −
        </button>
        <button type="button" aria-label="Fit map" onClick={() => setZoom(1)}>
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= 4}
          onClick={() => setZoom(zoom + 0.5)}
        >
          +
        </button>
        <small className="grow">
          {feet} ft / tile · {width} × {height}
        </small>
        <b className="map-distance">
          {from && target && (
            <>
              {(
                Math.hypot(from.x - target.x, from.y - target.y) * feet
              ).toFixed(2)}{" "}
              ft
            </>
          )}
        </b>
      </div>
      <div className="map-scroll">
        <svg
          role="application"
          aria-label="Map board"
          aria-description="Use the arrow keys to aim. Press Enter or Space to select a tile."
          tabIndex={0}
          style={{
            width: zoom * 100 + "%",
            touchAction: onDrag && zoom === 1 ? "none" : "pan-x pan-y",
          }}
          viewBox={`0 0 ${width * 32} ${height * 32}`}
          onKeyDown={(e) => {
            const p = cursor ?? selected ?? origin ?? { x: 0.5, y: 0.5 };
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onPoint(p);
              return;
            }
            const direction: Record<string, number[]> = {
              ArrowLeft: [-1, 0],
              ArrowRight: [1, 0],
              ArrowDown: [0, 1],
              ArrowUp: [0, -1],
            };
            const delta = direction[e.key];
            if (!delta) return;
            e.preventDefault();
            hover({
              x: Math.floor(limit(p.x + delta[0], width)) + 0.5,
              y: Math.floor(limit(p.y + delta[1], height)) + 0.5,
            });
          }}
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const point = aim(e, width, height);
            anchor.current = point;
            hover(point);
          }}
          onPointerMove={(e) => {
            if (e.isPrimary) hover(aim(e, width, height));
          }}
          onPointerLeave={() => {
            if (!anchor.current) hover(undefined);
          }}
          onPointerCancel={() => {
            anchor.current = undefined;
            hover(undefined);
          }}
          onPointerUp={(e) => {
            if (!anchor.current || !e.isPrimary) return;
            const start = anchor.current;
            anchor.current = undefined;
            const point = aim(e, width, height);
            if (onDrag && tileKey(start) !== tileKey(point))
              onDrag(start, point);
            else onPoint(start);
            hover(undefined);
          }}
        >
          <MapArt prefix={prefix} theme={theme} />
          <rect
            width="100%"
            height="100%"
            fill={"url(#" + prefix + (fog ? "fog" : "base") + ")"}
          />
          <Terrain prefix={prefix} tiles={tiles} fog={fog} />
          {tokens.map((t, i) => (
            <Token key={i} token={t} />
          ))}
          {from && target && (
            <line
              x1={scale(from).x}
              y1={scale(from).y}
              x2={scale(target).x}
              y2={scale(target).y}
              stroke="#fff1c1"
              strokeWidth="2"
              strokeDasharray="5 3"
            />
          )}
          {selected && (
            <circle
              cx={scale(selected).x}
              cy={scale(selected).y}
              r="5"
              fill="#182434"
              stroke="#ffe5a0"
              strokeWidth="2"
            />
          )}
          {target && (
            <rect
              x={Math.floor(target.x) * 32 + 1}
              y={Math.floor(target.y) * 32 + 1}
              width="30"
              height="30"
              fill="#ffe19819"
              stroke="#ffe198"
              strokeWidth="2"
            />
          )}
        </svg>
      </div>
      <small aria-live="polite">
        {title || "Point to a tile or use arrow keys and Enter."}
      </small>
    </div>
  );
}
