import { memo, useId, useState } from "react";
import {
  presetGroups,
  type MapPreset,
} from "../../packages/domain/map-presets.ts";
import type { MapTheme } from "../../packages/domain/maps.ts";
import { MapArt } from "./map-art.tsx";
import { depth } from "./map-camera.ts";
import { Terrain } from "./map-scene.tsx";
import type { BuiltPreset, PresetSite } from "./map-preset-tools.ts";

const groups = Object.entries(presetGroups).sort(([a], [b]) =>
  a.localeCompare(b),
);

export const PresetDrawing = memo(function PresetDrawing({
  preset: { plan },
  index,
  theme,
}: {
  preset: BuiltPreset;
  index: number;
  theme: MapTheme;
}) {
  const prefix = "preset" + useId().replaceAll(":", "") + "-";
  const layer = plan.layers[index],
    tiles = layer.looks[0].tiles;
  const kinds = [
    ...new Set(
      Object.values(tiles).flatMap((t) => (t.object ? [t.object.kind] : [])),
    ),
  ];
  return (
    <svg
      aria-hidden="true"
      width={plan.width * 32}
      height={plan.height * 32}
      viewBox={`0 0 ${plan.width * 32} ${plan.height * 32}`}
      preserveAspectRatio="none"
    >
      <MapArt prefix={prefix} theme={theme} kinds={kinds} />
      <Terrain
        prefix={prefix}
        tiles={tiles}
        level={{ layers: plan.layers, current: layer.id }}
        grid={false}
      />
    </svg>
  );
});

export function PresetPicker({
  site: { preset, targets },
  selected,
  choose,
  replaceFloors,
  replace,
}: {
  site: PresetSite;
  selected: MapPreset;
  choose: (preset: MapPreset) => void;
  replaceFloors: boolean;
  replace: (allow: boolean) => void;
}) {
  const [group, variations] = groups.find(([, options]) =>
    options.includes(selected),
  )!;
  const [preview, show] = useState(preset.base);
  const { width, height } = preset.plan;
  const theme =
    targets[preview].destination?.theme ??
    targets[preset.base].destination!.theme;
  return (
    <div className="map-preset-picker">
      <div className="map-preset-options">
        <label>
          Building or scene
          <select
            value={group}
            onChange={(e) =>
              choose(
                presetGroups[e.target.value as keyof typeof presetGroups][0],
              )
            }
          >
            {groups.map(([name]) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Variation
          <select
            value={selected.name}
            onChange={(e) =>
              choose(variations.find((v) => v.name === e.target.value)!)
            }
          >
            {variations.map((v) => (
              <option key={v.name}>{v.name}</option>
            ))}
          </select>
        </label>
      </div>
      <div
        className="map-preset-art"
        style={{ aspectRatio: width / (height * depth) }}
      >
        <PresetDrawing preset={preset} index={preview} theme={theme} />
      </div>
      <div
        className="map-preset-levels"
        role="group"
        aria-label="Preview floors"
      >
        <b>
          {width} × {height} tiles ·{" "}
          {targets.length === 1 ? "1 floor" : targets.length + " floors"}
        </b>
        {targets
          .map(({ source, destination }, i) => {
            const offset = i - preset.base;
            return (
              <button
                key={source.id}
                aria-pressed={i === preview}
                onClick={() => show(i)}
              >
                <span>
                  {offset === 0
                    ? "Here"
                    : offset > 0
                      ? "+" + offset
                      : "−" + -offset}
                </span>
                <b>{source.name}</b>
                <small>{destination?.name ?? "New layer"}</small>
              </button>
            );
          })
          .reverse()}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={replaceFloors}
          onChange={(e) => replace(e.target.checked)}
        />
        Replace painted floors
      </label>
      <small>
        Tap the upper-left tile or drag to position. All floors place together.
        Objects, tokens and stair landings stay protected.
      </small>
    </div>
  );
}
