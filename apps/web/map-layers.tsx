import { useLayoutEffect, useRef } from "react";
import {
  linkDirection,
  type LinkDirection as Direction,
  type MapLayer,
  type MapPlan,
} from "../../packages/domain/maps.ts";
import { newLayer } from "./map-editor-tools.ts";
import { Icon } from "./icons.tsx";

export type { Direction };
const directions = ["up", "down"] as const;
const labels = { up: "Up", down: "Down" };
const arrows = { up: "↑", down: "↓" };

export function addFloor(
  plan: MapPlan,
  current: MapLayer,
  direction: Direction,
) {
  const { layers } = plan;
  if (layers.length >= 8) throw Error("A map can have up to 8 layers.");
  const base = direction === "up" ? "Upper floor" : "Lower floor";
  let name = base;
  for (let i = 2; layers.some((l) => l.name === name); i++)
    name = base + " " + i;
  const layer = newLayer(name);
  layer.theme = current.theme;
  layers.splice(
    layers.indexOf(current) + (direction === "up" ? 1 : 0),
    0,
    layer,
  );
  return layer;
}

export function LayerStack({
  layers,
  current,
  change,
  add,
}: {
  layers: MapLayer[];
  current: MapLayer;
  change: (layer: MapLayer) => void;
  add: (direction: Direction) => void;
}) {
  const active = useRef<HTMLButtonElement>(null);
  const index = layers.indexOf(current);
  useLayoutEffect(() => {
    const button = active.current!;
    const list = button.parentElement!;
    list.scrollTop =
      button.offsetTop - (list.clientHeight - button.offsetHeight) / 2;
  }, [current.id, index, layers.length]);
  return (
    <div className="map-stack">
      <div className="map-stack-heading">
        <Icon name="layers" size={16} />
        Layers <small>{layers.length} / 8</small>
      </div>
      <div className="map-stack-list" role="group" aria-label="Map layers">
        {layers
          .slice()
          .reverse()
          .map((l, i) => (
            <button
              key={l.id}
              ref={l === current ? active : undefined}
              aria-pressed={l === current}
              onClick={() => change(l)}
              title={l.name}
            >
              <span aria-hidden="true">{layers.length - i}</span>
              <b>{l.name || "Layer"}</b>
            </button>
          ))}
      </div>
      <div className="map-stack-add">
        {directions.map((direction) => (
          <button
            key={direction}
            disabled={layers.length >= 8}
            onClick={() => add(direction)}
            title={
              layers.length >= 8
                ? "This map has all 8 layers"
                : "Add a layer " +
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
  return (
    layers[layers.indexOf(layer) + (direction === "up" ? 1 : -1)] ?? direction
  );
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
  const choices = layers
    .slice()
    .reverse()
    .filter((l) => portal || l !== layer || l === landing);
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
          {creating && (
            <option value="" disabled>
              New layer {landing === "up" ? "above" : "below"}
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
