import { memo } from "react";
import {
  mapMiniatures,
  passageDirection,
  type LayerOrder,
  type MapFloor,
  type OccupiedTile,
  type SeenTile,
  type MapToken,
  type SeenToken,
  type Point,
} from "../../packages/domain/maps.ts";
import { Fence, Wall, PlacedProp } from "./map-art.tsx";
import { AtlasCell, miniatureArt } from "./map-miniature.tsx";
import { tileKey } from "./map-editor-tools.ts";

export type BoardTiles = Record<string, OccupiedTile | SeenTile>;
export type Figure = MapToken | SeenToken;

function Details({
  object: o,
}: {
  object: NonNullable<BoardTiles[string]["object"]>;
}) {
  const hidden = "hidden" in o && o.hidden;
  return (
    <>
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
            cx="7"
            cy="7"
            r="6"
            fill={hidden ? "#713672" : "#233148"}
            stroke="#ffedba"
          />
          <text
            x="7"
            y="10.5"
            fontSize="10"
            fontWeight="bold"
            textAnchor="middle"
            fill="white"
          >
            {hidden ? "H" : "?"}
          </text>
        </g>
      )}
    </>
  );
}

export const Terrain = memo(function Terrain({
  prefix,
  tiles,
  level,
  fog,
  grid,
  preview,
  fencePreview,
  material,
}: {
  prefix: string;
  tiles: BoardTiles;
  level?: LayerOrder;
  fog?: boolean;
  grid: boolean;
  preview?: string;
  fencePreview?: ReadonlyMap<string, boolean>;
  material?: MapFloor;
}) {
  const floors = new Map<string, string>();
  let solid = "",
    dim = "",
    shadows = "",
    revealed = "";
  // Only the current board can contribute neighbours, including the seat's
  // own remembered tiles in fog. Preview edits never change those tiles.
  function neighbours(kind: "wall" | "fence", x: number, y: number) {
    function matches(x: number, y: number) {
      const key = x + "," + y;
      const preview = fencePreview?.get(key);
      if (preview !== undefined) return preview && kind === "fence";
      return tiles[key]?.object?.kind === kind;
    }
    return {
      west: matches(x - 1, y),
      east: matches(x + 1, y),
      north: matches(x, y - 1),
      south: matches(x, y + 1),
    };
  }
  const objects = [];
  for (const [key, tile] of Object.entries(tiles)) {
    const [x, y] = key.split(",").map(Number);
    const square = `M${x * 32} ${y * 32}h32v32h-32Z`;
    if (fog) revealed += square;
    if (tile.solid) solid += square;
    if (tile.floor)
      floors.set(tile.floor, (floors.get(tile.floor) ?? "") + square);
    if ("shadow" in tile && tile.shadow) shadows += square;
    if ("dim" in tile && tile.dim) dim += square;
    if (tile.object && (fog || !tile.offset) && !fencePreview?.has(key))
      objects.push({
        key,
        x,
        y,
        o: tile.object,
        direction: passageDirection(tile.object, level),
      });
  }
  for (const [key, added] of fencePreview ?? []) {
    if (!added) continue;
    const [x, y] = key.split(",").map(Number);
    objects.push({
      key,
      x,
      y,
      o: { kind: "fence", preview: true } as const,
      direction: undefined,
    });
  }
  return (
    <>
      <rect
        width="100%"
        height="100%"
        fill={"url(#" + prefix + (fog ? "fog" : "base") + ")"}
      />
      {revealed && <path d={revealed} fill={"url(#" + prefix + "base)"} />}
      {solid && (
        <g data-exterior="wall">
          <path d={solid} fill={"url(#" + prefix + "masonry)"} />
          <path d={solid} fill="#12131e" opacity=".52" />
        </g>
      )}
      {[...floors].map(([material, d]) => (
        <path
          key={material}
          data-floor={material}
          d={d}
          fill={"url(#" + prefix + "fill-" + material + ")"}
        />
      ))}
      {preview && (
        <path
          data-floor-preview={material}
          d={preview}
          fill={"url(#" + prefix + "fill-" + material + ")"}
          stroke="#ffe198"
          strokeWidth=".65"
        />
      )}
      {grid &&
        (fog ? (
          <path d={revealed} fill={"url(#" + prefix + "grid)"} />
        ) : (
          <rect width="100%" height="100%" fill={"url(#" + prefix + "grid)"} />
        ))}
      {objects
        .sort((a, b) => a.y - b.y)
        .map(({ key, x, y, o, direction }) => (
          <g
            key={key}
            data-map-row={y}
            data-direction={direction}
            data-object-preview={"preview" in o ? o.kind : undefined}
            opacity={"preview" in o ? 0.88 : undefined}
            transform={`translate(${x * 32} ${y * 32})`}
          >
            {o.kind === "wall" ? (
              <Wall prefix={prefix} {...neighbours(o.kind, x, y)} />
            ) : o.kind === "fence" ? (
              <Fence prefix={prefix} {...neighbours(o.kind, x, y)} />
            ) : (
              <g opacity={o.open ? 0.45 : 1}>
                <PlacedProp
                  prefix={prefix}
                  object={o}
                  direction={direction}
                  top={y === 0}
                  clip={fog}
                  offset={tiles[key]?.offset}
                />
              </g>
            )}
            {!("preview" in o) && !tiles[key]?.offset && <Details object={o} />}
          </g>
        ))}
      {dim && <path data-dim="" d={dim} fill="#262348" opacity=".36" />}
      {shadows && <path d={shadows} fill="#070e24" opacity=".65" />}
    </>
  );
});

export function Token({
  token: t,
  prefix,
  active = false,
  tile = 32,
  width = Infinity,

  stack = 0,
  index = 0,
}: {
  token: Figure;
  prefix: string;
  active?: boolean;
  tile?: number;
  width?: number;

  stack?: number;
  index?: number;
}) {
  const self = "self" in t && t.self;
  const reserve = "reserve" in t && t.reserve;
  const start = "id" in t && t.kind === "player" && !t.seat;
  const art = miniatureArt(t);
  const color =
    self || active
      ? "#ffdc85"
      : { player: "#75dfff", npc: "#a5f185", creature: "#ff8e72" }[t.kind];

  // Miniatures normally rise into the cell above. On the north edge,
  // fit the art above its base without shifting the token's position.
  const northEdge = t.y < 23 / 32 && stack <= 1;
  const offset = stack > 1 ? (index / (stack - 1) - 0.5) * 13 : 0;
  const scale = stack > 1 ? 0.73 : 1;
  // Keep the self marker readable at Fit on a phone. Leave room for it
  // below the figure instead when the north edge would clip its text.
  const badge = Math.min(5, Math.max(1.1, 48 / tile)) / scale;
  const below = t.y * 32 < 21 + 12 * badge * scale;
  const x = t.x * 32 + offset;
  const margin = 12 * badge * scale;
  const shift =
    (Math.max(margin, Math.min(width * 32 - margin, x)) - x) / scale;
  return (
    <g
      aria-label={self ? t.name + " · You" : t.name}
      role="img"
      data-miniature={art}
      data-self={self || undefined}
      data-map-row={Math.floor(t.y)}
      transform={`translate(${t.x * 32 + offset} ${t.y * 32}) scale(${scale})`}
    >
      <title>
        {t.name}
        {reserve ? " · reserve" : ""}
      </title>
      <ellipse
        cx="1"
        cy="8"
        rx="18"
        ry="9"
        fill={"url(#" + prefix + "shade)"}
      />
      <ellipse
        cy="8"
        rx="13"
        ry="6"
        fill="#151621"
        stroke={color}
        strokeWidth={active || self ? 2.4 : 1.5}
        strokeDasharray={reserve || start ? "3 2" : undefined}
      />
      <g
        transform={
          northEdge
            ? "translate(-12.5 -15) scale(.78 .92)"
            : "translate(-16 -23) scale(1 1.18)"
        }
        opacity={reserve ? 0.64 : 1}
      >
        <AtlasCell sheet="miniatures" index={mapMiniatures.indexOf(art)} />
      </g>
      {self ? (
        <g
          pointerEvents="none"
          transform={`translate(${shift} ${below ? 13 + 7 * badge : -20 - 6 * badge}) scale(${badge})`}
        >
          <path
            transform={below ? "scale(1 -1)" : undefined}
            fill="#10151c"
            stroke="#ffdf92"
            strokeWidth="1.2"
            d="M-11 -6H11V4H3L0 8L-3 4H-11Z"
          />
          <text
            y={below ? 3.75 : 1.8}
            fontSize="7.5"
            fontWeight="bold"
            fill="white"
            textAnchor="middle"
          >
            YOU
          </text>
        </g>
      ) : (
        (reserve || active) && (
          <path
            d="M-4 -23H4L0 -18Z"
            transform={northEdge ? "translate(0 7)" : undefined}
            fill={color}
            stroke="#13151a"
            strokeWidth="1"
          />
        )
      )}
    </g>
  );
}

export const Figures = memo(function Figures({
  tokens,
  origin,
  prefix,
  names,
  tile,
  width,
  height,
}: {
  tokens: Figure[];
  origin?: Point;
  prefix: string;
  names: boolean;
  tile: number;
  width: number;
  height: number;
}) {
  const groups = new Map<string, Figure[]>();
  for (const token of tokens) {
    const key = tileKey(token),
      group = groups.get(key) ?? [];
    group.push(token);
    groups.set(key, group);
  }
  // Keep labels readable as the camera zooms. Put adjacent names on
  // opposite sides of their figures and keep them inside the board.
  const taken: { left: number; right: number; top: number }[] = [];
  const font = Math.min(20, Math.max(5, 400 / tile));
  const line = font * 1.5;
  function caption([key, group]: [string, Figure[]]) {
    const t = group.at(-1)!;
    const letters = Array.from(t.name);
    const label =
      letters.length > 17 ? letters.slice(0, 16).join("") + "…" : t.name;
    const span = Math.min(
      width * 32,
      (Array.from(label).length * 0.57 + 1) * font,
    );
    const left = Math.max(0, Math.min(width * 32 - span, t.x * 32 - span / 2));
    const top = [t.y * 32 + 12, t.y * 32 - 23 - line].find(
      (y) =>
        y >= 0 &&
        y + line <= height * 32 &&
        !taken.some(
          (r) =>
            r.right > left &&
            r.left < left + span &&
            Math.abs(r.top - y) < line + 1,
        ),
    );
    if (top === undefined) return null;
    taken.push({ left, right: left + span, top });
    return (
      <g key={key} pointerEvents="none" transform={`translate(${left} ${top})`}>
        <rect
          width={span}
          height={line}
          rx="2"
          fill="#0d141bf5"
          stroke="#99a9b6"
          strokeWidth=".45"
        />
        <text
          x={span / 2}
          y={font * 1.1}
          fontSize={font}
          fontWeight="600"
          fill="white"
          textAnchor="middle"
          textLength={span - font}
          lengthAdjust="spacingAndGlyphs"
        >
          {label}
        </text>
      </g>
    );
  }
  return (
    <>
      {[...groups].map(([key, group]) => (
        <g key={key}>
          {group
            .map((t, i) => ({ t, i }))
            .sort(
              (a, b) =>
                Number("self" in a.t && !!a.t.self) -
                Number("self" in b.t && !!b.t.self),
            )
            .map(({ t, i }) => (
              <Token
                key={i}
                token={t}
                tile={tile}
                width={width}
                prefix={prefix}
                stack={group.length}
                index={i}
                active={origin === t}
              />
            ))}
        </g>
      ))}
      {names && [...groups].map(caption)}
    </>
  );
});
