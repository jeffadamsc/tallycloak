import { MiniaturePicker } from "./miniature-picker.tsx";
import { useId, useRef } from "react";
import { MapNpcFields, type MapNpcs } from "./map-npcs.tsx";
import { useMapPointer } from "./map-pointer.ts";
import { MapArt } from "./map-art.tsx";
import {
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

export function ObjectFields({
  object: o,
  change,
}: {
  object: MapObject;
  change: (value: MapObject) => void;
}) {
  const patch = (data: Partial<MapObject>) => change({ ...o, ...data });
  return (
    <>
      <NameField
        label="Object name"
        value={o.name}
        fallback={o.kind}
        change={(name) => patch({ name })}
      />
      {o.kind !== "door" && (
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
        {o.kind === "door" ? "Blocks sight when closed" : "Blocks sight"}
      </label>
      {["door", "lever", "chest"].includes(o.kind) && (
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

export function Palette<T extends MapFloor | MapKind>({
  theme,
  options,
  value,
  choose,
  drag,
}: {
  theme: MapTheme;
  options: readonly T[];
  value: T;
  choose: (item: T) => void;
  drag?: (item: T, event?: PointerEvent, drop?: boolean) => void;
}) {
  const track = useMapPointer();
  const dragged = useRef(false);
  const prefix = "palette" + useId().replaceAll(":", "") + "-";
  return (
    <div
      className="map-editor-palette"
      role="group"
      aria-label="Brush previews"
    >
      <svg aria-hidden="true" width="0" height="0">
        <MapArt theme={theme} prefix={prefix} />
      </svg>
      {options.map((item) => (
        <button
          key={item}
          aria-label={"Paint " + item}
          title={drag ? item + " · Click to paint or drag onto a tile" : item}
          aria-pressed={item === value}
          style={drag ? { touchAction: "none" } : undefined}
          onPointerDown={
            drag
              ? (e) => {
                  if (!e.isPrimary || e.button !== 0) return;
                  dragged.current = false;
                  const { clientX, clientY } = e;
                  track(
                    e,
                    (event) => {
                      if (
                        !dragged.current &&
                        Math.hypot(
                          event.clientX - clientX,
                          event.clientY - clientY,
                        ) < 5
                      )
                        return;
                      dragged.current = true;
                      drag(item, event);
                    },
                    (event) => {
                      if (dragged.current) drag(item, event, true);
                    },
                    () => {
                      dragged.current = true;
                      drag(item);
                    },
                  );
                }
              : undefined
          }
          onClick={(e) => {
            if (e.detail && dragged.current) return;
            if (item !== value) choose(item);
          }}
        >
          <svg aria-hidden="true" viewBox="0 0 32 32" width="30" height="30">
            <rect width="32" height="32" fill={"url(#" + prefix + "base)"} />
            <use href={"#" + prefix + item} />
          </svg>
        </button>
      ))}
    </div>
  );
}
