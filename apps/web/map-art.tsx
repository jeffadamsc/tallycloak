import { memo } from "react";
import {
  mapFloors,
  mapKinds,
  type MapTheme,
  type MapFloor,
  type MapKind,
} from "../../packages/domain/maps.ts";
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
const materials: Record<MapFloor, number> = {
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
const props: Record<Exclude<MapKind, "wall" | "rope" | "stairs">, number> = {
  door: 0,
  chest: 1,
  crate: 2,
  boulder: 3,
  tree: 4,
  pillar: 5,
  fence: 6,
  pit: 7,
  rubble: 8,
  table: 9,
  statue: 10,
  rune: 11,
  lever: 12,
  trap: 13,
  ladder: 14,
  portal: 15,
};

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

function Prop({ kind, prefix }: { kind: MapKind; prefix: string }) {
  if (kind === "wall") return <Wall prefix={prefix} />;
  if (kind === "stairs")
    return (
      <g>
        <rect x="1" width="30" height="32" rx="2" fill="#221f20" />
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i} transform={`translate(0 ${i * 6})`}>
            <rect
              x="3"
              y="1"
              width="26"
              height="4"
              fill={"url(#" + prefix + "masonry)"}
            />
            <path d="M3 1h26" stroke="#f6e1bc" strokeOpacity=".8" />
            <path d="M3 5h26" stroke="#49444a" strokeWidth="2" />
            <rect x="2" width="28" height="6" opacity={(4 - i) * 0.13} />
          </g>
        ))}
        <path
          d="m11 15 5-6 5 6m-5-5v13"
          fill="none"
          stroke="#ffe8b5"
          strokeWidth="2.6"
        />
      </g>
    );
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
  const flat = kind === "pit" || kind === "rune" || kind === "trap";
  const tall =
    kind === "pillar" ||
    kind === "statue" ||
    kind === "portal" ||
    kind === "door" ||
    kind === "tree";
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
        <AtlasCell sheet="map-props" index={props[kind]} />
      </g>
    </>
  );
}

// Each exposed south edge has a vertical face. Neighbours share the cap
// and outer bevel so a row of wall tiles reads as one solid structure.
export function Wall({
  prefix,
  south = false,
  north = false,
  east = false,
  west = false,
}: {
  prefix: string;
  south?: boolean;
  north?: boolean;
  east?: boolean;
  west?: boolean;
}) {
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

export const MapArt = memo(function MapArt({
  prefix,
  theme,
}: {
  prefix: string;
  theme: MapTheme;
}) {
  return (
    <defs>
      <Texture id={prefix + "base"} index={backgrounds[theme]} />
      <Texture id={prefix + "masonry"} index={14} size={44} />
      <Texture id={prefix + "fog"} index={15} size={180} />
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
      {mapFloors.map((f) => (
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
      ))}
      {mapKinds.map((kind) => (
        <g key={kind} id={prefix + kind}>
          <Prop kind={kind} prefix={prefix} />
        </g>
      ))}
    </defs>
  );
});
