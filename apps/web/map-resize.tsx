import { useEffect, useId, useRef, useState } from "react";
import type { MapPlan } from "../../packages/domain/maps.ts";
import { Icon } from "./icons.tsx";
import {
  mapCrop,
  mapSizes,
  minimumMapSize,
  validMapSize,
} from "./map-editor-tools.ts";

function Dimension({
  axis,
  value,
  change,
}: {
  axis: "column" | "row";
  value: string;
  change: (value: string) => void;
}) {
  const id = useId();
  const n = Number(value);
  return (
    <div>
      <label htmlFor={id}>{axis === "column" ? "Columns" : "Rows"}</label>
      <div className="map-stepper">
        <button
          type="button"
          aria-label={"Remove " + axis}
          disabled={n <= 4}
          onClick={() => change(String(Math.min(48, n - 1)))}
        >
          −
        </button>
        <input
          id={id}
          type="number"
          min={4}
          max={48}
          required
          value={value}
          onChange={(e) => change(e.target.value)}
        />
        <button
          type="button"
          aria-label={"Add " + axis}
          disabled={n >= 48}
          onClick={() => change(String(Math.max(4, n + 1)))}
        >
          +
        </button>
      </div>
    </div>
  );
}

export function MapResize({
  plan,
  apply,
  cancel,
}: {
  plan: MapPlan;
  apply: (width: number, height: number, crop: boolean) => void;
  cancel: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const grid = useId();
  const [size, edit] = useState({
    width: String(plan.width),
    height: String(plan.height),
  });
  const [confirmed, confirm] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const width = Number(size.width),
    height = Number(size.height);
  const valid = validMapSize(width, height);
  const changed = width !== plan.width || height !== plan.height;
  const preset = Object.entries(mapSizes).find(
    ([, s]) => s.width === width && s.height === height,
  )?.[0];
  const min = minimumMapSize(plan);
  const cropping = valid && (width < min.width || height < min.height);
  const loss = cropping ? mapCrop(plan, width, height) : undefined;
  const ready = valid && changed && (!cropping || confirmed);
  function update(next: typeof size) {
    confirm(false);
    edit(next);
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="resize-heading"
      className="map-resize"
      onCancel={cancel}
    >
      <div className="modalhead">
        <h2 className="grow" id="resize-heading">
          Resize map
        </h2>
        <button
          type="button"
          className="icon"
          aria-label="Close resize"
          onClick={cancel}
        >
          <Icon name="close" />
        </button>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) apply(width, height, cropping);
        }}
      >
        <div className="map-resize-preview">
          <svg aria-hidden="true" viewBox="0 0 50 50">
            <defs>
              <pattern
                id={grid}
                width="1"
                height="1"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M1 0H0V1"
                  stroke="#09101c"
                  strokeWidth=".23"
                  fill="none"
                />
              </pattern>
            </defs>
            <rect
              x="1"
              y="1"
              width={plan.width}
              height={plan.height}
              fill={cropping ? "#c98752" : "#536478"}
            />
            {valid && (
              <>
                <rect
                  x="1"
                  y="1"
                  width={width}
                  height={height}
                  fill="#82d3ce"
                />
                <rect
                  x="1"
                  y="1"
                  width={width}
                  height={height}
                  fill={"url(#" + grid + ")"}
                />
              </>
            )}
            <rect
              x="1"
              y="1"
              width={plan.width}
              height={plan.height}
              stroke="#fff2ce"
              fill="none"
              strokeWidth=".45"
              strokeDasharray="1 1"
            />
          </svg>
          <div aria-live="polite">
            <small>
              Current map · {plan.width} × {plan.height} tiles
            </small>
            {valid ? (
              <>
                <strong>
                  {width} × {height} tiles
                </strong>
                <small>
                  {width * plan.feet} × {height * plan.feet} ft · {plan.feet} ft
                  per tile
                </small>
              </>
            ) : (
              <p role="alert">
                Enter a whole number from 4 to 48 for each dimension.
              </p>
            )}
          </div>
        </div>
        <label>
          Map size
          <select
            value={preset ?? "Custom"}
            onChange={(e) => {
              const next = mapSizes[e.target.value as keyof typeof mapSizes];
              update({
                width: String(next.width),
                height: String(next.height),
              });
            }}
          >
            {Object.entries(mapSizes).map(([name, s]) => (
              <option key={name} value={name}>
                {name} · {s.width} × {s.height}
              </option>
            ))}
            {!preset && (
              <option disabled value="Custom">
                Custom
              </option>
            )}
          </select>
        </label>
        <div className="map-editor-pair">
          <Dimension
            axis="column"
            value={size.width}
            change={(width) => update({ ...size, width })}
          />
          <Dimension
            axis="row"
            value={size.height}
            change={(height) => update({ ...size, height })}
          />
        </div>
        <small>
          Choose 4–48 columns and rows. The right and bottom edges change on
          every layer and look. Zoom only changes your view.
        </small>
        {loss && (
          <div className="map-crop">
            <b>
              Use at least {min.width} × {min.height} to keep everything.
            </b>
            <p>
              This crop removes{" "}
              {Object.entries(loss)
                .filter(([, count]) => count)
                .map(
                  ([key, count]) =>
                    count + " " + (count === 1 ? key.slice(0, -1) : key),
                )
                .join(", ")}
              . Links to removed tiles also count. NPC cards stay in the
              library.
            </p>
            <label className="row">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              Remove these items from the map
            </label>
          </div>
        )}
        <div className="map-resize-actions">
          <button type="button" onClick={cancel}>
            Cancel
          </button>
          <button className="primary" type="submit" disabled={!ready}>
            {cropping ? "Crop and resize" : "Apply size"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
