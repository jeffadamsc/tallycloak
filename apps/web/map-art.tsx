import { memo } from "react";
import {
  mapFloors,
  isLarge,
  type MapObject,
  type Point,
  type LinkDirection,
  type MapTheme,
  type MapFloor,
  type MapKind,
} from "../../packages/domain/maps.ts";
import { propsByKind, propViewIndex } from "../../packages/domain/map-props.ts";
import { AtlasCell } from "./map-miniature.tsx";

const backgrounds: Record<MapTheme, number> = {
  Dungeon: 0,
  Forest: 1,
  Tavern: 2,
  Coast: 3,
  Desert: 4,
  Tundra: 5,
  Volcano: 6,
  Marsh: 7,
  Crypt: 8,
  Palace: 9,
  Underdark: 10,
  Meadow: 11,
};
const materials: Record<Exclude<MapFloor, "roof">, number> = {
  stone: 12,
  wood: 2,
  grass: 11,
  sand: 4,
  water: 3,
  ice: 5,
  lava: 6,
  mud: 7,
  marble: 9,
  dirt: 13,
  void: -1,
};
// Staggered terracotta tiles repeat across the shared map coordinates.
function Roof({ prefix }: { prefix: string }) {
  const id = prefix + "fill-roof";
  return (
    <>
      <linearGradient id={id + "-clay"} x2="0" y2="1">
        <stop stopColor="#743929" />
        <stop offset=".45" stopColor="#b25f3d" />
        <stop offset=".9" stopColor="#ca7448" />
        <stop offset="1" stopColor="#8a3e28" />
      </linearGradient>
      <pattern id={id} patternUnits="userSpaceOnUse" width="32" height="16">
        <rect width="32" height="16" fill="#4a241f" />
        {[0, 1].map((row) => (
          <g key={row} transform={`translate(${row * -5} ${row * 8})`}>
            {[0, 1, 2, 3].map((col) => (
              <g key={col} transform={`translate(${(col * 32) / 3} 0)`}>
                <path
                  d="M0 0h10.3v5Q10 7.6 5 7.6T0 5Z"
                  fill={`url(#${id}-clay)`}
                />
                <path
                  d="M1 1v4q0 1 2 1"
                  fill="none"
                  stroke="#ffbf77"
                  strokeOpacity=".38"
                />
                <path
                  d="M5 7.5Q10.4 7.5 10.4 5V0"
                  stroke="#411e18"
                  strokeWidth="1.1"
                  fill="none"
                />
                {(col + row) % 3 === 1 && (
                  <path d="M0 0h10v6Q4 9 0 5Z" fill="#4c211c" opacity=".16" />
                )}
              </g>
            ))}
          </g>
        ))}
      </pattern>
      <g id={prefix + "roof"}>
        <rect width="32" height="32" fill={`url(#${id})`} />
      </g>
    </>
  );
}

// Mirror each edge so the four-tile swatches repeat continuously. All
// painted paths use the same world origin, even across separate strokes.
function Texture({
  id,
  index,
  size = 128,
}: {
  id: string;
  index: number;
  size?: number;
}) {
  if (index < 0)
    return (
      <pattern id={id} width="32" height="32" patternUnits="userSpaceOnUse">
        <rect width="32" height="32" fill="#090b11" />
      </pattern>
    );
  return (
    <>
      <g id={id + "-cell"}>
        <AtlasCell sheet="map-terrain" index={index} size={size} inset={1.3} />
      </g>
      <pattern
        id={id}
        width={size * 2}
        height={size * 2}
        patternUnits="userSpaceOnUse"
      >
        <rect width={size * 2} height={size * 2} fill="#424149" />
        {[1, -1].flatMap((x) =>
          [1, -1].map((y) => (
            <use
              key={x + "," + y}
              href={"#" + id + "-cell"}
              transform={`translate(${x < 0 ? size * 2 : 0} ${y < 0 ? size * 2 : 0}) scale(${x} ${y})`}
            />
          )),
        )}
        <rect
          width={size * 2}
          height={size * 2}
          fill="#131828"
          opacity={index === 15 ? 0.19 : 0.14}
        />
      </pattern>
    </>
  );
}

function Arrow({ direction }: { direction: LinkDirection }) {
  return (
    <path
      d="M16 4 25 15H19V28H13V15H7Z"
      transform={direction === "down" ? "rotate(180 16 16)" : undefined}
      fill={direction === "up" ? "#ffe590" : "#a4edff"}
      stroke="#14131e"
      strokeLinejoin="round"
      strokeWidth="2.2"
    />
  );
}

function Stairs({
  prefix,
  direction,
}: {
  prefix: string;
  direction?: LinkDirection;
}) {
  const down = direction === "down";
  // Raised steps flare out towards the viewer. A descending flight recedes
  // into a recessed stone opening and loses light with each step.
  return (
    <>
      {down && (
        <>
          <rect
            x="1"
            y="1"
            width="30"
            height="30"
            rx="3"
            fill="#0b101e"
            stroke="#b2bfd0"
            strokeWidth="1.5"
          />
          <path d="M2 3 9 24V29H2ZM30 3 23 24V29H30Z" fill="#293548" />
          <path d="M3 29H29" stroke="#53627a" strokeWidth="1.5" />
        </>
      )}
      <g transform={down ? "translate(0 26) scale(1 -.8)" : undefined}>
        {[0, 1, 2, 3, 4].map((i) => {
          const x = direction ? 2 + (4 - i) * 1.5 : 3;
          const width = 32 - x * 2;
          return (
            <g key={i} transform={`translate(${x} ${1 + i * 6})`}>
              <rect
                x="-1"
                width={width + 2}
                height="6.5"
                rx=".8"
                fill="#201d24"
              />
              <rect
                width={width}
                height="4"
                fill={"url(#" + prefix + "masonry)"}
              />
              <rect
                width={width}
                height="4"
                fill={down ? "#658299" : "#efbf7f"}
                opacity=".45"
              />
              <path
                d={`M0 .6h${width}`}
                stroke={down ? "#d0eaff" : "#fff0c9"}
                strokeWidth="1.2"
              />
              {down && (
                <rect
                  x="-1"
                  width={width + 2}
                  height="6.5"
                  fill="#080e1e"
                  opacity={(4 - i) * 0.21}
                />
              )}
            </g>
          );
        })}
      </g>
      {direction && <Arrow direction={direction} />}
    </>
  );
}

export function propHref(
  prefix: string,
  kind: MapKind,
  direction?: LinkDirection,
) {
  return "#" + prefix + kind + (direction ? "-" + direction : "");
}

const tallProps = new Set<MapKind>([
  "tree",
  "pillar",
  "door",
  "statue",
  "portal",
]);

function Prop({
  kind,
  prefix,
  view,
}: {
  kind: MapKind;
  prefix: string;
  view?: "left" | "back";
}) {
  if (kind === "wall") return <Wall prefix={prefix} />;
  if (kind === "stairs") return <Stairs prefix={prefix} />;
  if (kind === "rope")
    return (
      <g>
        {["#382218", "#d89a50", "#ffe498"].map((color, i) => (
          <path
            key={i}
            d="M4 27C0 17 17 4 26 9S19 32 9 26 17 7 21 14 9 22 16 14L25 2"
            fill="none"
            stroke={color}
            strokeLinecap="round"
            strokeDasharray={i === 2 ? "1 2" : undefined}
            strokeWidth={5 - i * 1.6}
          />
        ))}
      </g>
    );
  const alternate = propViewIndex.get(kind);
  const { sheet, index } =
    view && alternate
      ? { sheet: alternate[view], index: alternate.index }
      : propsByKind.get(kind)!;
  const flat = kind === "pit" || kind === "rune" || kind === "trap";
  const tall = tallProps.has(kind);
  return (
    <>
      <ellipse
        cx="17"
        cy={flat ? 19 : 25}
        rx="16"
        ry={flat ? 12 : 8}
        fill={"url(#" + prefix + "shade)"}
      />
      <g
        transform={
          flat
            ? "translate(0 2) scale(1 .87)"
            : tall
              ? "translate(0 -5) scale(1 1.15)"
              : "translate(1 0) scale(.94)"
        }
      >
        <AtlasCell sheet={sheet} index={index} />
      </g>
    </>
  );
}

export type PropStamp = Pick<MapObject, "kind" | "width" | "height" | "facing">;

// End-on sprites have different amounts of transparent space at the
// sides. Compensate within a large footprint before flipping the image.
const endViewScale: Partial<Record<MapKind, number>> = {
  "bar-counter": 1.85,
  "shop-counter": 1.6,
  bench: 2.25,
  "ritual-table": 1.8,
  "chart-table": 1.16,
  "leatherworking-table": 1.2,
  "smiths-workbench": 1.27,
  "carpentry-bench": 1.2,
  "war-table": 1.25,
  altar: 1.7,
};

// A GM sees one sprite. In fog, each observed tile draws only its own
// slice, using that tile's remembered size and offset even after a change.
export function PlacedProp({
  prefix,
  object,
  direction,
  top = false,
  clip = false,
  offset,
}: {
  prefix: string;
  object: PropStamp;
  direction?: LinkDirection;
  top?: boolean;
  clip?: boolean;
  offset?: Point;
}) {
  const { kind, width = 1, height = 1 } = object;
  const large = isLarge(object);
  const tall = tallProps.has(kind);
  // Older placements only have a footprint. A long north-south table
  // needs its end view even when it has no saved facing.
  const long =
    kind === "table" ||
    kind.endsWith("-table") ||
    kind.endsWith("-counter") ||
    kind.endsWith("bench");
  const facing = propViewIndex.has(kind)
    ? (object.facing ?? (long && height > width ? "left" : "front"))
    : "front";
  const side = facing === "left" || facing === "right";
  const view = side ? "left-" : facing === "back" ? "back-" : "";
  const widen = large && side ? (endViewScale[kind] ?? (long ? 1.45 : 1)) : 1;
  const transforms = [
    large && `scale(${width} ${height})`,
    (widen !== 1 || facing === "right") &&
      `translate(16 0) scale(${facing === "right" ? -widen : widen} 1) translate(-16 0)`,
    tall && (large || top) && "translate(2.5 5) scale(.84)",
  ].filter(Boolean);
  const art = (
    <use
      href={propHref(prefix + view, kind, direction)}
      transform={transforms.join(" ") || undefined}
    />
  );
  if (!large) return art;
  const w = clip ? 32 : width * 32,
    h = clip ? 32 : height * 32;
  return (
    <svg
      width={w}
      height={h}
      overflow="hidden"
      viewBox={`${(offset?.x ?? 0) * 32} ${(offset?.y ?? 0) * 32} ${w} ${h}`}
    >
      {art}
    </svg>
  );
}

type JoinedProp = {
  prefix: string;
  south?: boolean;
  north?: boolean;
  east?: boolean;
  west?: boolean;
};

// Each exposed south edge has a vertical face. Neighbours share the cap
// and outer bevel so a row of wall tiles reads as one solid structure.
export function Wall({
  prefix,
  south = false,
  north = false,
  east = false,
  west = false,
}: JoinedProp) {
  const bottom = south ? 32 : 21;
  return (
    <g>
      {!south && (
        <>
          <rect
            width="32"
            y="21"
            height="11"
            fill={"url(#" + prefix + "masonry)"}
          />
          <rect
            width="32"
            y="21"
            height="11"
            fill={"url(#" + prefix + "face)"}
          />
          <path
            d="M0 26h32m-11-5v5M9 26v6M0 31h32"
            stroke="#14121a"
            strokeWidth="1"
            opacity=".8"
          />
          <path d="M0 32h32v3H0z" fill="#141421" opacity=".38" />
        </>
      )}
      <rect width="32" height={bottom} fill={"url(#" + prefix + "masonry)"} />
      <rect width="32" height={bottom} fill="#17141e" opacity=".26" />
      <path
        d={`M0 .6 H32 M.6 0V${bottom}`}
        fill="none"
        stroke="#fff1ce"
        opacity=".24"
      />
      {!north && (
        <path d="M0 1h32" stroke="#f0dbc1" strokeWidth="1.7" opacity=".7" />
      )}
      {!west && (
        <path d={`M1 0V${bottom}`} stroke="#b4aca1" strokeWidth="1.8" />
      )}
      {!east && <path d={`M31 0V${bottom}`} stroke="#201e26" strokeWidth="2" />}
      {!south && <path d="M0 20h32" stroke="#e1d6ba" strokeOpacity=".85" />}
    </g>
  );
}

export function Fence({ prefix, west, east, north, south }: JoinedProp) {
  const href = propHref(prefix, "fence");
  if (!west && !east && !north && !south) return <use href={href} />;
  return (
    <>
      {north && <use href={href + "-north"} />}
      {west && <use href={href + "-west"} />}
      {east && <use href={href + "-east"} />}
      <use href={href + "-post"} />
      {south && <use href={href + "-south"} />}
    </>
  );
}

// Reuse the rope-bound post and the timber between the posts in the fence
// swatch. The half rails overlap just past each tile edge to avoid hairline
// gaps at fractional zoom. Looking down a run, the top rail hides the lower.
function FenceParts({ prefix }: { prefix: string }) {
  const id = prefix + "fence-";
  return (
    <>
      <g id={id + "wood"}>
        <AtlasCell
          sheet="map-props"
          index={propsByKind.get("fence")!.index}
          size={100}
          inset={0}
        />
      </g>
      <g id={id + "post"}>
        <ellipse
          cx="17"
          cy="26"
          rx="8"
          ry="5"
          fill={"url(#" + prefix + "shade)"}
        />
        <svg
          x="12.75"
          y="4"
          width="6.5"
          height="23"
          viewBox="10 16 16.5 70"
          preserveAspectRatio="none"
          overflow="hidden"
        >
          <use href={"#" + id + "wood"} />
        </svg>
      </g>
      <g id={id + "east"}>
        <path d="M16 26H32.5" stroke="#100d15" strokeWidth="4" opacity=".35" />
        <svg
          x="16"
          y="8"
          width="16.5"
          height="16"
          viewBox="28 30 24 47"
          preserveAspectRatio="none"
          overflow="hidden"
        >
          <use href={"#" + id + "wood"} />
        </svg>
      </g>
      <g id={id + "west"}>
        <use href={"#" + id + "east"} transform="translate(32 0) scale(-1 1)" />
      </g>
      <g id={id + "south"}>
        <path d="M18 12V32.5" stroke="#100d15" strokeWidth="6" opacity=".42" />
        <svg
          transform="translate(13 11) rotate(90) scale(1 -1)"
          width="21.5"
          height="6"
          viewBox="29 31 40 20"
          preserveAspectRatio="none"
          overflow="hidden"
        >
          <use href={"#" + id + "wood"} />
        </svg>
      </g>
      <g id={id + "north"}>
        <use
          href={"#" + id + "south"}
          transform="translate(0 32) scale(1 -1)"
        />
      </g>
    </>
  );
}

export const MapArt = memo(function MapArt({
  prefix,
  theme,
  kinds,
}: {
  prefix: string;
  theme: MapTheme;
  kinds: readonly (MapFloor | MapKind)[];
}) {
  return (
    <defs>
      <Texture id={prefix + "base"} index={backgrounds[theme]} />
      <Texture id={prefix + "masonry"} index={14} size={44} />
      <Texture id={prefix + "fog"} index={15} size={180} />
      <FenceParts prefix={prefix} />
      <linearGradient id={prefix + "face"} x2="0" y2="1">
        <stop stopColor="#191a24" stopOpacity=".64" />
        <stop offset=".32" stopColor="#21181b" stopOpacity=".47" />
        <stop offset="1" stopColor="#100f19" stopOpacity=".88" />
      </linearGradient>
      <radialGradient id={prefix + "shade"}>
        <stop stopColor="#080910" stopOpacity=".9" />
        <stop offset=".65" stopColor="#090810" stopOpacity=".6" />
        <stop offset="1" stopColor="#080910" stopOpacity="0" />
      </radialGradient>
      <pattern
        id={prefix + "grid"}
        patternUnits="userSpaceOnUse"
        width="32"
        height="32"
      >
        <path
          d="M0 32V0H32"
          fill="none"
          stroke="#0c0e15"
          strokeOpacity=".7"
          strokeWidth="1.3"
        />
        <path
          d="M.7 32V.7H32"
          fill="none"
          stroke="#fff3cb"
          strokeOpacity=".27"
          strokeWidth=".6"
        />
      </pattern>
      {mapFloors.map((f) =>
        f === "roof" ? (
          <Roof key={f} prefix={prefix} />
        ) : (
          <g key={f}>
            <Texture id={prefix + "fill-" + f} index={materials[f]} />
            <g id={prefix + f}>
              {f === "void" ? (
                <rect width="32" height="32" fill="#090b11" />
              ) : (
                <AtlasCell sheet="map-terrain" index={materials[f]} />
              )}
            </g>
          </g>
        ),
      )}
      {kinds
        .filter(
          (kind): kind is MapKind => !mapFloors.some((floor) => floor === kind),
        )
        .map((kind) => (
          <g key={kind}>
            <g id={prefix + kind}>
              <Prop kind={kind} prefix={prefix} />
            </g>
            {propViewIndex.has(kind) &&
              (["left", "back"] as const).map((view) => (
                <g key={view} id={prefix + view + "-" + kind}>
                  <Prop kind={kind} prefix={prefix} view={view} />
                </g>
              ))}
          </g>
        ))}
      {(["up", "down"] as const).map((direction) => (
        <g key={direction}>
          <g id={prefix + "stairs-" + direction}>
            <Stairs prefix={prefix} direction={direction} />
          </g>
          {(["ladder", "rope"] as const).map((kind) => (
            <g key={kind} id={prefix + kind + "-" + direction}>
              <use href={propHref(prefix, kind)} />
              <g transform="translate(16 -1) scale(.54)">
                <Arrow direction={direction} />
              </g>
            </g>
          ))}
        </g>
      ))}
    </defs>
  );
});
