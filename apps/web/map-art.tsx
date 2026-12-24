import type {
  MapFloor,
  MapKind,
  MapTheme,
} from "../../packages/domain/maps.ts";
import { mapFloors, mapKinds } from "../../packages/domain/maps.ts";

// Paper, ink and the repeating surface. These are deliberately independent of
// the movement rules. Painting a water texture needn't make it impassable.
export const themes: Record<MapTheme, [string, string, MapFloor]> = {
  Dungeon: ["#565754", "#242934", "stone"],
  Forest: ["#487059", "#153d31", "grass"],
  Tavern: ["#995e39", "#4c2822", "wood"],
  Coast: ["#358899", "#185473", "water"],
  Desert: ["#deb172", "#975531", "sand"],
  Tundra: ["#b8d7d9", "#637c93", "ice"],
  Volcano: ["#8d453c", "#3b2230", "lava"],
  Marsh: ["#68704a", "#283c33", "mud"],
  Crypt: ["#494556", "#1d2031", "stone"],
  Palace: ["#969497", "#595363", "marble"],
  Underdark: ["#533f74", "#221f44", "dirt"],
  Meadow: ["#98a45d", "#4f6a35", "grass"],
};
const floors: Record<MapFloor, string> = {
  stone: "#777a7d",
  wood: "#b0794e",
  grass: "#69884d",
  sand: "#d6b782",
  water: "#337495",
  ice: "#99cbd6",
  lava: "#c34c26",
  mud: "#806048",
  marble: "#bbb49e",
  dirt: "#9b795b",
  void: "#11141d",
};
const surfaces: Record<MapFloor, string> = {
  stone: "M0 1H32M0 17H32M8 1V17M24 17V33M10 3l3 2h6",
  marble: "M0 11L9 8l5-6 7-2M10 8l5 3 2-1M18 32l2-7 8-4 4-7",
  wood: "M0 0V32M10 0V32M21 0V32M0 6h10M10 25h11M21 14h11M4 11v7l3 4M15 5v8M26 18v9",
  grass: "M4 9l3 5 2-8M18 22l4 5 1-8M23 26l4-4M21 6l1 3 2-2M7 26l2 2",
  sand: "M-1 10Q7 4 17 9T35 10M4 20q5-3 12-1M18 28q4 2 9 1",
  water:
    "M-1 5Q4 1 8 5T16 5T24 5T33 5M-1 21Q4 17 8 21T16 21T24 21T33 21M8 12q4 3 8 0M21 28q3 2 7-1",
  lava: "M0 4l12 5 3 9 12 5 5-1M15 18l-9 7-2 7M12 9l9-2 3-7",
  mud: "M4 7q-3 6 7 5t7-5q-4-3-14 0M14 26q5-7 13-2M1 20l4 1",
  dirt: "M4 5l3 1M9 18l-3 4M16 9l5-3M24 17l3 2M19 30l5-2",
  ice: "M4 0L8 9 2 22 18 27 21 32M8 9l9 5 15-9M2 22l-2 1M18 27l-1-13",
  void: "",
};
function Surface({
  color,
  ink,
  floor,
}: {
  color: string;
  ink: string;
  floor: MapFloor;
}) {
  return (
    <>
      <rect width="32" height="32" fill={color} />
      <path
        d={surfaces[floor]}
        stroke={ink}
        opacity=".5"
        strokeWidth="1.25"
        fill="none"
      />
      <path
        d={surfaces[floor]}
        transform="translate(0 1.3)"
        stroke={floor === "lava" ? "#ffc343" : "#fff5df"}
        opacity={floor === "lava" ? 0.85 : 0.23}
        fill="none"
      />
      <path d="M1 31V1H31" fill="none" stroke="#fdf0d5" opacity=".14" />
      <path
        d="M0 32H32V0"
        fill="none"
        stroke="#191824"
        strokeWidth="1.6"
        opacity=".45"
      />
    </>
  );
}

// Top-down silhouettes share a 32-unit tile, so doors remain readable at fit zoom.
function SymbolArt({ kind }: { kind: MapKind }) {
  switch (kind) {
    case "wall":
      return (
        <>
          <rect width="32" height="32" fill="#262530" />
          <path
            d="M1 1H31V16H1ZM1 17H13V30H1ZM14 17H31V30H14Z"
            fill="#6f7178"
          />
          <path
            d="M2 14V3H30M2 28V19H12M15 28V19H30"
            stroke="#bdb5a5"
            fill="none"
          />
        </>
      );
    case "door":
      return (
        <>
          <path
            d="M5 28V13a11 11 0 0 1 22 0v15Z"
            fill="#a36534"
            stroke="#362420"
            strokeWidth="3"
          />
          <path d="M12 6V28M19 6V28M6 11H26M6 24H26" stroke="#4f3529" />
          <circle cx="22" cy="18" r="2.5" fill="#ffdd84" />
        </>
      );
    case "chest":
      return (
        <>
          <rect x="3" y="6" width="26" height="21" rx="4" fill="#9e5129" />
          <path d="M8 6V27M24 6V27M3 15H29" strokeWidth="3" stroke="#ffc760" />
          <rect x="13" y="13" width="6" height="7" fill="#ffdc83" />
        </>
      );
    case "crate":
      return (
        <>
          <rect x="3" y="3" width="26" height="26" fill="#884e30" />
          <path
            d="M6 6H26V26H6ZM6 6L26 26M6 26L26 6"
            fill="none"
            stroke="#d19c5e"
            strokeWidth="3"
          />
        </>
      );
    case "boulder":
      return (
        <>
          <path d="M2 19L7 6 18 3 28 10 30 22 21 29 8 26Z" fill="#73717a" />
          <path d="M3 18L10 7 18 5 24 11 12 13Z" fill="#a9a5a0" stroke="none" />
        </>
      );
    case "tree":
      return (
        <>
          <path
            d="M4 18Q-1 7 9 7Q14-3 22 6Q32 5 29 16Q34 26 23 26Q16 34 10 27Q0 27 4 18Z"
            fill="#254e38"
          />
          <path
            d="M6 15Q6 7 12 9Q16 2 22 9Q29 7 26 17Q19 14 17 22L13 15Z"
            fill="#6c9b51"
            stroke="#356039"
          />
        </>
      );
    case "pillar":
      return (
        <>
          <circle cx="16" cy="16" r="13" fill="#77716e" />
          <circle cx="16" cy="15" r="10" fill="#d3c4a8" />
          <circle cx="16" cy="15" r="7" fill="#97918b" />
        </>
      );
    case "fence":
      return (
        <path
          d="M6 4V28M16 4V28M26 4V28M2 10H30M2 22H30"
          stroke="#d3a16a"
          strokeWidth="4"
        />
      );
    case "pit":
      return (
        <path
          d="M3 5L11 2 18 6 26 3 30 12 27 27 22 25 15 31 5 25Z"
          fill="#161620"
          stroke="#b08260"
          strokeWidth="3"
        />
      );
    case "rubble":
      return (
        <path
          d="M3 20L9 12 16 18 13 26 5 26ZM15 13L18 4 26 6 27 13 21 17ZM18 26L23 19 31 22 27 28Z"
          fill="#999497"
        />
      );
    case "table":
      return (
        <>
          <rect x="2" y="7" width="28" height="18" rx="4" fill="#9d5736" />
          <path d="M5 11H27M5 20H27" stroke="#613727" />
          <circle cx="21" cy="15" r="4" fill="#eddaba" />
        </>
      );
    case "statue":
      return (
        <path
          d="M5 28H27L24 23 22 15 28 11 21 9 20 3H12L11 9 4 11 10 15 8 23Z"
          fill="#e3d5b1"
        />
      );
    case "rune":
      return (
        <path
          d="M16 2L28 16 16 30 4 16ZM16 9V23M10 14L22 18"
          stroke="#b5fffa"
          strokeWidth="2.5"
          fill="#384875"
        />
      );
    case "lever":
      return (
        <>
          <ellipse cx="13" cy="24" rx="10" ry="5" fill="#625449" />
          <path d="M13 23L23 7" stroke="#e4d5ba" strokeWidth="4" />
          <circle cx="23" cy="7" r="5" fill="#e35343" />
        </>
      );
    case "trap":
      return (
        <path
          d="M16 2L31 28H1Z M16 10V19M16 21V24"
          fill="#ffbd60"
          strokeWidth="2.5"
        />
      );
    case "stairs":
      return (
        <path
          d="M2 28H30V4H22V10H15V16H9V22H2ZM9 22H30M15 16H30M22 10H30"
          fill="#f1dab5"
        />
      );
    case "ladder":
      return (
        <path
          d="M8 2V30M24 2V30M8 6H24M8 13H24M8 20H24M8 27H24"
          stroke="#ffcc89"
          strokeWidth="3"
        />
      );
    case "rope":
      return (
        <path
          d="M3 20C3 0 29 0 29 16S9 32 9 17 28 11 22 18 15 16 16 29"
          fill="none"
          stroke="#ffd589"
          strokeWidth="3"
        />
      );
    case "portal":
      return (
        <>
          <ellipse
            cx="16"
            cy="16"
            rx="11"
            ry="14"
            fill="#423475"
            stroke="#d5adff"
            strokeWidth="3"
          />
          <ellipse
            cx="16"
            cy="16"
            rx="5"
            ry="9"
            fill="#9358c0"
            stroke="#83f3ef"
          />
        </>
      );
  }
}

export function MapArt({ prefix, theme }: { prefix: string; theme: MapTheme }) {
  const [color, ink, floor] = themes[theme];
  return (
    <defs>
      <pattern
        id={prefix + "base"}
        patternUnits="userSpaceOnUse"
        width="32"
        height="32"
      >
        <Surface color={color} ink={ink} floor={floor} />
      </pattern>
      {mapFloors.map((f) => (
        <g id={prefix + f} key={f}>
          <Surface color={floors[f]} ink="#1c1728" floor={f} />
        </g>
      ))}
      {mapKinds.map((k) => (
        <g
          id={prefix + k}
          key={k}
          stroke="#282128"
          strokeWidth="1.75"
          strokeLinejoin="round"
        >
          <SymbolArt kind={k} />
        </g>
      ))}
      <filter
        id={prefix + "mist"}
        x="0"
        y="0"
        width="100%"
        height="100%"
        colorInterpolationFilters="sRGB"
      >
        <feTurbulence
          type="fractalNoise"
          baseFrequency=".017 .027"
          numOctaves="5"
          stitchTiles="stitch"
        />
        <feColorMatrix values="0 0 0 0 .87 0 0 0 0 .91 0 0 0 0 1 1.1 0 0 0 -.22" />
      </filter>
      <pattern
        id={prefix + "fog"}
        width="216"
        height="216"
        patternUnits="userSpaceOnUse"
      >
        <rect width="216" height="216" fill="#313949" />
        <rect width="216" height="216" filter={"url(#" + prefix + "mist)"} />
      </pattern>
    </defs>
  );
}
