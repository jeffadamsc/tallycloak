import { artFromName } from "../../packages/domain/npcs.ts";
import type {
  propSheets,
  propViewSheets,
} from "../../packages/domain/map-props.ts";
import { miniatureSheets } from "../../packages/domain/map-miniatures.ts";
import {
  mapMiniatures,
  type MapMiniature,
  type MapToken,
} from "../../packages/domain/maps.ts";

// The artwork is packed in four rows of four. Inset the view box to avoid
// sampling adjacent cells when the browser scales down the sheet.
export function AtlasCell({
  sheet,
  index,
  size = 32,
  inset = 1,
}: {
  sheet:
    | "miniatures"
    | (typeof propSheets)[number]
    | (typeof propViewSheets)[number]
    | "map-terrain";
  index: number;
  size?: number;
  inset?: number;
}) {
  const source =
    sheet === "miniatures" ? miniatureSheets[Math.floor(index / 16)] : sheet;
  index %= 16;
  const x = (index % 4) * 100 + inset,
    y = Math.floor(index / 4) * 100 + inset;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${x} ${y} ${100 - 2 * inset} ${100 - 2 * inset}`}
      overflow="hidden"
      aria-hidden="true"
    >
      <image href={"/" + source + ".webp"} width="400" height="400" />
    </svg>
  );
}

export function miniatureArt(t: Pick<MapToken, "art" | "kind" | "name">) {
  return (
    t.art ??
    (t.kind !== "player" ? artFromName(t.name) : undefined) ??
    (t.kind === "creature" ? "wolf" : t.kind === "npc" ? "guard" : "adventurer")
  );
}

export function Miniature({ art }: { art: MapMiniature }) {
  return (
    <span className="map-miniature" aria-hidden="true">
      <AtlasCell
        sheet="miniatures"
        index={mapMiniatures.indexOf(art)}
        size={48}
      />
    </span>
  );
}
