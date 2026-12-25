import { MiniaturePicker } from "./miniature-picker.tsx";
import {
  objectLabel,
  propGroups,
  propsByKind,
  propFacings,
  propViewIndex,
} from "../../packages/domain/map-props.ts";
import { useId, useState } from "react";
import { MapNpcFields, type MapNpcs } from "./map-npcs.tsx";
import { useBrushButton } from "./map-pointer.ts";
import { MapArt } from "./map-art.tsx";
import {
  canResizeObject,
  isDoor,
  mapPassages,
  mapSkills,
  type MapFloor,
  type MapKind,
  type MapObject,
  type MapTheme,
  type MapToken,
} from "../../packages/domain/maps.ts";
import type { Seat, Spawn } from "./map-editor-tools.ts";

export function Choice<T extends string>({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: T;
  options: readonly T[];
  change: (value: T) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value as T)}>
        {options.map((item) => (
          <option key={item} value={item}>
            {item[0].toUpperCase() + item.slice(1)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NumberField({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  change: (value: number) => void;
}) {
  return (
    <label>
      {label}
      <input
        type="number"
        key={value}
        min={min}
        max={max}
        required
        defaultValue={value}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const n = e.target.valueAsNumber;
          const valid = e.target.validity.valid;
          e.target.value = String(value);
          if (valid && n !== value) change(n);
        }}
      />
    </label>
  );
}

export function NameField({
  label,
  value,
  fallback,
  change,
}: {
  label: string;
  value: string;
  fallback: string;
  change: (name: string) => void;
}) {
  return (
    <label>
      {label}
      <input
        value={value}
        maxLength={80}
        placeholder={fallback}
        onChange={(e) => change(e.target.value)}
        onBlur={() => {
          if (!value.trim()) change(fallback);
        }}
      />
    </label>
  );
}

type ObjectControls = { object: MapObject; change: (value: MapObject) => void };

export function ObjectSize({ object, change }: ObjectControls) {
  if (!canResizeObject(object.kind)) return null;
  return (
    <>
      <div className="map-editor-pair">
        {(["width", "height"] as const).map((dimension) => (
          <NumberField
            key={dimension}
            label={dimension === "width" ? "Width (tiles)" : "Height (tiles)"}
            min={1}
            max={48}
            value={object[dimension] ?? 1}
            change={(size) =>
              change({ ...object, [dimension]: size === 1 ? undefined : size })
            }
          />
        ))}
      </div>
      {propViewIndex.has(object.kind) && (
        <Choice
          label="Artwork view"
          options={["auto", ...propFacings] as const}
          value={object.facing ?? "auto"}
          change={(facing) =>
            change({
              ...object,
              facing: facing === "auto" ? undefined : facing,
            })
          }
        />
      )}
    </>
  );
}
export function ObjectFields({
  object: o,
  change,
  size = false,
}: ObjectControls & { size?: boolean }) {
  const patch = (data: Partial<MapObject>) => change({ ...o, ...data });
  return (
    <>
      {size && <ObjectSize object={o} change={change} />}
      <NameField
        label="Object name"
        value={o.name}
        fallback={objectLabel(o.kind)}
        change={(name) => patch({ name })}
      />
      {!isDoor(o.kind) && (
        <Choice
          label="Passage"
          value={o.passage}
          options={mapPassages}
          change={(passage) => patch({ passage })}
        />
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={o.opaque}
          onChange={(e) => patch({ opaque: e.target.checked })}
        />
        {isDoor(o.kind) ? "Blocks sight when closed" : "Blocks sight"}
      </label>
      {(isDoor(o.kind) || o.kind === "lever" || o.kind === "chest") && (
        <div className="map-tools">
          <label className="row">
            <input
              type="checkbox"
              checked={!!o.open}
              onChange={(e) => patch({ open: e.target.checked, locked: false })}
            />
            {o.kind === "lever" ? "Pulled" : "Open"}
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={!!o.locked}
              onChange={(e) => patch({ locked: e.target.checked, open: false })}
            />
            Locked
          </label>
        </div>
      )}
      <Choice
        label="Discovery"
        value={o.hidden ? "Hidden" : o.skill ? "Mystery" : "Public"}
        options={["Public", "Mystery", "Hidden"] as const}
        change={(mode) =>
          patch(
            mode === "Public"
              ? {
                  hidden: false,
                  skill: undefined,
                  dc: undefined,
                  range: undefined,
                }
              : {
                  hidden: mode === "Hidden",
                  skill: o.skill ?? "Perception",
                  dc: o.dc ?? 15,
                  range: o.range ?? 15,
                },
          )
        }
      />
      {o.skill && (
        <>
          <small>
            {o.hidden
              ? "The object stays hidden and inactive"
              : "Only the clue stays hidden"}{" "}
            until a successful check and GM reveal.
          </small>
          <Choice
            label="Skill"
            value={o.skill}
            options={mapSkills}
            change={(skill) => patch({ skill })}
          />
          <div className="map-editor-pair">
            <NumberField
              label="DC"
              value={o.dc!}
              min={1}
              max={60}
              change={(dc) => patch({ dc })}
            />
            <NumberField
              label="Range (ft)"
              value={o.range!}
              min={1}
              max={120}
              change={(range) => patch({ range })}
            />
          </div>
        </>
      )}
      <label>
        {o.skill ? "Clue after reveal" : "Public description"}
        <textarea
          rows={2}
          maxLength={400}
          value={o.clue ?? ""}
          onChange={(e) => patch({ clue: e.target.value || undefined })}
        />
      </label>
    </>
  );
}

export function SpawnFields({
  party,
  npcs,
  tokens,
  spawn,
  change,
}: {
  party: Seat[];
  npcs: MapNpcs;
  tokens: MapToken[];
  spawn: Spawn;
  change: (spawn: Spawn) => void;
}) {
  return (
    <>
      {spawn.kind === "player" && (
        <label>
          Assign player
          <select
            value={spawn.seat ?? ""}
            onChange={(e) => {
              const seat = party.find((p) => p.id === e.target.value);
              change({
                ...spawn,
                seat: seat?.id,
                name: seat?.name.slice(0, 80) || "Player start",
              });
            }}
          >
            <option value="">Assign during play</option>
            {spawn.seat && !party.some((p) => p.id === spawn.seat) && (
              <option value={spawn.seat}>Former selection</option>
            )}
            {party.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {spawn.kind === "player" ? (
        <MiniaturePicker
          label="Player token art"
          art={spawn.art ?? "adventurer"}
          suggestion="adventurer"
          choose={(art) => change({ ...spawn, art })}
        />
      ) : (
        <MapNpcFields
          npcs={npcs}
          tokens={tokens}
          spawn={spawn}
          change={change}
        />
      )}
      <label>
        Token name
        <input
          maxLength={80}
          value={spawn.name}
          onBlur={() => {
            if (!spawn.name.trim()) change({ ...spawn, name: spawn.kind });
          }}
          onChange={(e) => change({ ...spawn, name: e.target.value })}
        />
      </label>
      {spawn.kind !== "player" && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={spawn.reserve}
              onChange={(e) => change({ ...spawn, reserve: e.target.checked })}
            />
            Reserve until GM spawns
          </label>
        </>
      )}
    </>
  );
}

const groups = propGroups.map(({ name, props }) => ({
  name,
  kinds: props
    .map(([kind]) => kind)
    .filter((kind) => kind !== "ladder" && kind !== "portal"),
}));
const pageSize = 16;
export function ObjectPalette({
  theme,
  value,
  choose,
  drag,
}: {
  theme: MapTheme;
  value: MapKind;
  choose: (kind: MapKind) => void;
  drag: (kind: MapKind, event?: PointerEvent, drop?: boolean) => void;
}) {
  const [group, browse] = useState(
    () => groups.find((g) => g.kinds.some((k) => k === value)) ?? groups[0],
  );
  const [search, filter] = useState("");
  const [page, go] = useState(0);
  const query = search
    .toLowerCase()
    .trim()
    .replaceAll(/['’]/g, "")
    .replaceAll("-", " ");
  const words = query.split(/\s+/);
  const options: MapKind[] = query
    ? groups
        .flatMap((g) => g.kinds)
        .filter((kind) =>
          words.every((word) => propsByKind.get(kind)!.search.includes(word)),
        )
    : group === groups[0]
      ? ["wall", ...group.kinds]
      : group.kinds;
  if (query && "wall".includes(query)) options.unshift("wall");
  function selectGroup(next: typeof group) {
    browse(next);
    filter("");
    go(0);
  }
  return (
    <div className="map-object-picker">
      <div className="map-editor-pair">
        <select
          aria-label="Object category"
          value={query ? "" : group.name}
          onChange={(e) =>
            selectGroup(groups.find((g) => g.name === e.target.value)!)
          }
        >
          {query && (
            <option value="" disabled>
              All settings
            </option>
          )}
          {groups.map((g) => (
            <option key={g.name}>{g.name}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search objects"
          placeholder="Search all"
          value={search}
          onChange={(e) => {
            filter(e.target.value);
            go(0);
          }}
        />
      </div>
      {options.length ? (
        <Palette
          theme={theme}
          options={options.slice(page * pageSize, (page + 1) * pageSize)}
          drag={drag}
          value={value}
          choose={choose}
          labels={!!query || group !== groups[0]}
        />
      ) : (
        <small role="status">No matching objects.</small>
      )}
      {options.length > pageSize && (
        <div className="map-tools">
          <button type="button" disabled={!page} onClick={() => go(page - 1)}>
            Previous
          </button>
          <small>
            {page + 1} / {Math.ceil(options.length / pageSize)}
          </small>
          <button
            type="button"
            disabled={(page + 1) * pageSize >= options.length}
            onClick={() => go(page + 1)}
          >
            Next
          </button>
        </div>
      )}
      {value !== "wall" && (
        <label>
          Object type
          <select
            value={value}
            onChange={(e) => {
              const kind = e.target.value as MapKind;
              selectGroup(groups.find((g) => g.kinds.some((k) => k === kind))!);
              choose(kind);
            }}
          >
            {groups.map((g) => (
              <optgroup key={g.name} label={g.name}>
                {g.kinds.map((k) => (
                  <option value={k} key={k}>
                    {objectLabel(k)[0].toUpperCase() + objectLabel(k).slice(1)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}

export function Palette<T extends MapFloor | MapKind>({
  theme,
  options,
  value,
  choose,
  drag,
  labels = false,
}: {
  labels?: boolean;
  theme: MapTheme;
  options: readonly T[];
  value: T;
  choose: (item: T) => void;
  drag?: (item: T, event?: PointerEvent, drop?: boolean) => void;
}) {
  const brush = useBrushButton(drag);
  const prefix = "palette" + useId().replaceAll(":", "") + "-";
  return (
    <div
      className={"map-editor-palette" + (labels ? " map-prop-labels" : "")}
      role="group"
      aria-label="Brush previews"
    >
      <svg aria-hidden="true" width="0" height="0">
        <MapArt theme={theme} prefix={prefix} kinds={options} />
      </svg>
      {options.map((item) => (
        <button
          key={item}
          aria-label={"Paint " + objectLabel(item)}
          title={
            drag
              ? objectLabel(item) + " · Click to paint or drag onto a tile"
              : item
          }
          aria-pressed={item === value}
          {...brush(item, () => {
            if (item !== value) choose(item);
          })}
        >
          <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30">
            <rect width="32" height="32" fill={"url(#" + prefix + "base)"} />
            <use href={"#" + prefix + item} />
          </svg>
          {labels && <span>{objectLabel(item)}</span>}
        </button>
      ))}
    </div>
  );
}
