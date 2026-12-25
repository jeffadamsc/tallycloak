import {
  linkDirection,
  type LinkDirection as Direction,
  type MapLayer,
} from "../../packages/domain/maps.ts";
import { adjacentFloor, highestFirst } from "./map-editor-tools.ts";
import { Icon } from "./icons.tsx";

export type { Direction };
const directions = ["up", "down"] as const;
const labels = { up: "Up", down: "Down" };
const arrows = { up: "↑", down: "↓" };

export function LayerStack({
  layers,
  ground,
  current,
  change,
  add,
}: {
  layers: MapLayer[];
  ground: MapLayer;
  current: MapLayer;
  change: (layer: MapLayer) => void;
  add: (direction: Direction) => void;
}) {
  const zero = layers.indexOf(ground);
  const available =
    layers.length === 8
      ? []
      : directions.filter((dir) => !adjacentFloor(layers, current, dir));
  return (
    <div className="map-stack">
      <div className="map-stack-heading">
        <Icon name="layers" size={16} />
        Layers <small>{layers.length} / 8 · Highest first</small>
      </div>
      <div className="map-stack-list" role="group" aria-label="Map layers">
        {highestFirst(layers).map((l) => {
          const height = layers.indexOf(l) - zero;
          const label =
            height === 0 ? "G" : (height > 0 ? "+" : "−") + Math.abs(height);
          return (
            <button
              key={l.id}
              aria-pressed={l === current}
              onClick={() => change(l)}
              title={
                l.name +
                (height === 0 ? " · Ground level" : " · Level " + label)
              }
            >
              <span aria-hidden="true">{label}</span>
              <b>{l.name || "Layer"}</b>
            </button>
          );
        })}
      </div>
      <div className="map-stack-add">
        {!available.length && (
          <small>
            {layers.length === 8
              ? "All 8 layers in use"
              : "Select the top or bottom floor to add a layer."}
          </small>
        )}
        {available.map((direction) => (
          <button
            key={direction}
            className={"map-add-" + direction}
            onClick={() => add(direction)}
            title={
              "Add a layer " +
              (direction === "up" ? "above " : "below ") +
              current.name
            }
          >
            <span aria-hidden="true">{arrows[direction]}</span>
            {direction === "up" ? "Add above" : "Add below"}
          </button>
        ))}
      </div>
    </div>
  );
}

// A missing neighbour can be created as part of the same undo step as the stairs.
export type Landing = MapLayer | Direction;

export function neighbour(
  layers: MapLayer[],
  layer: MapLayer,
  direction: Direction,
): Landing {
  return adjacentFloor(layers, layer, direction) ?? direction;
}

export function Destination({
  layers,
  layer,
  landing,
  change,
  portal,
  paired,
  pair,
}: {
  layers: MapLayer[];
  layer: MapLayer;
  landing: Landing;
  change: (to: Landing) => void;
  portal: boolean;
  paired: boolean;
  pair: (enabled: boolean) => void;
}) {
  const index = layers.indexOf(layer);
  const creating = typeof landing === "string";
  const direction = creating
    ? landing
    : linkDirection(layers, layer.id, landing.id);
  const choices = highestFirst(layers).filter(
    (l) => portal || l !== layer || l === landing,
  );
  return (
    <div className="map-link-target">
      {!portal && (
        <div role="group" aria-label="Direction" className="map-editor-pair">
          {directions.map((dir) => {
            const to = neighbour(layers, layer, dir);
            const create = typeof to === "string";
            return (
              <button
                key={dir}
                className={"map-link-" + dir}
                aria-pressed={dir === direction}
                disabled={create && layers.length >= 8}
                title={
                  create
                    ? layers.length >= 8
                      ? "This map has all 8 layers"
                      : "Create a new layer"
                    : to.name
                }
                onClick={() => {
                  if (dir !== direction) change(to);
                }}
              >
                <span aria-hidden="true">{arrows[dir]}</span>
                {labels[dir]}
                {create && layers.length < 8 && (
                  <small aria-hidden="true">+ New</small>
                )}
              </button>
            );
          })}
        </div>
      )}
      <label>
        Destination layer
        <select
          value={creating ? "" : landing.id}
          onChange={(e) => change(layers.find((l) => l.id === e.target.value)!)}
        >
          {landing === "up" && (
            <option value="" disabled>
              New layer above
            </option>
          )}
          {choices.map((l) => (
            <option key={l.id} value={l.id}>
              {l === layer
                ? "Here"
                : layers.indexOf(l) > index
                  ? "↑ Up"
                  : "↓ Down"}{" "}
              · {l.name}
            </option>
          ))}
          {landing === "down" && (
            <option value="" disabled>
              New layer below
            </option>
          )}
        </select>
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={paired}
          onChange={(e) => pair(e.target.checked)}
        />
        Two-way link
      </label>
    </div>
  );
}
