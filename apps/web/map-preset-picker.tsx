import { memo, useId, useState } from "react";
import {
  presetGroups,
  type MapPreset,
} from "../../packages/domain/map-presets.ts";
import type { MapTheme } from "../../packages/domain/maps.ts";
import { Icon } from "./icons.tsx";
import { MapArt } from "./map-art.tsx";
import { depth } from "./map-camera.ts";
import { Terrain } from "./map-scene.tsx";
import type { BuiltPreset, PresetSite } from "./map-preset-tools.ts";

const groups = Object.entries(presetGroups).sort(([a], [b]) =>
  a.localeCompare(b),
);

export const PresetDrawing = memo(function PresetDrawing({
  preset: { plan, cover },
  index,
  theme,
}: {
  preset: BuiltPreset;
  index: number;
  theme: MapTheme;
}) {
  const prefix = "preset" + useId().replaceAll(":", "") + "-";
  const layer = plan.layers[index] ?? cover!,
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
  cover,
  rotate,
  choose,
  replaceFloors,
  replace,
}: {
  site: PresetSite;
  selected: MapPreset;
  cover: (include: boolean) => void;
  rotate: (step: -1 | 1) => void;
  choose: (preset: MapPreset) => void;
  replaceFloors: boolean;
  replace: (allow: boolean) => void;
}) {
  const [group, variations] = groups.find(([, options]) =>
    options.includes(selected),
  )!;
  const [preview, show] = useState(preset.base);
  const { width, height, layers } = preset.plan;
  const aspect = width / (height * depth);
  // A constant frame keeps the board still when rotating mid-drag.
  const frame = 1.25;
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
        className="map-preset-rotation"
        role="group"
        aria-label="Rotate preset"
      >
        <button
          title="Rotate left 90° (Shift + R)"
          aria-keyshortcuts="Shift+R"
          onClick={() => rotate(-1)}
        >
          <Icon name="rotateLeft" size={16} /> Rotate left
        </button>
        <b aria-live="polite">{preset.angle}°</b>
        <button
          title="Rotate right 90° (R)"
          aria-keyshortcuts="R"
          onClick={() => rotate(1)}
        >
          Rotate right <Icon name="rotateRight" size={16} />
        </button>
      </div>
      <div className="map-preset-art" style={{ aspectRatio: frame }}>
        <div
          style={{
            aspectRatio: aspect,
            width: Math.min(1, aspect / frame) * 100 + "%",
          }}
        >
          <PresetDrawing preset={preset} index={preview} theme={theme} />
        </div>
      </div>
      <div
        className="map-preset-levels"
        role="group"
        aria-label="Preview floors"
      >
        <b>
          {width} × {height} tiles ·{" "}
          {layers.length === 1 ? "1 floor" : layers.length + " floors"}
          {preset.cover &&
            (selected.cover?.material === "roof" ? " + roof" : " + ground")}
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
      {selected.cover && (
        <label className="row">
          <input
            type="checkbox"
            checked={!!preset.cover}
            onChange={(e) => {
              if (preview === layers.length) show(preset.base);
              cover(e.target.checked);
            }}
          />
          {selected.cover.material === "roof"
            ? "Include roof"
            : "Include solid ground above"}
        </label>
      )}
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
