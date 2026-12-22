import { PersistentFields } from "./persistent.tsx";
import { useState } from "react";
import {
  conditionName,
  conditions,
  valueLabel,
} from "../../packages/content/play.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { Num, num, str, useApp } from "./shared.tsx";

const durations = new Map([
  ["0", "Until removed"],
  ["6", "1 round"],
  ["60", "1 minute"],
  ["600", "10 minutes"],
  ["rounds", "Set number of rounds"],
  ["custom", "Set minutes and seconds"],
]);
const suggestions = new Map([
  ["fear", "Frightened"],
  ["afraid", "Frightened"],
  ["scared", "Frightened"],
  ["blind", "Blinded"],
  ["deaf", "Deafened"],
  ["flat-footed", "Off-guard"],
  ["flat footed", "Off-guard"],
]);

export function readCondition(form: FormData, field: "label" | "condition") {
  const input = str(form, field);
  const label = conditionName(input) ?? input;
  const duration = str(form, "duration");
  const seconds =
    duration === "rounds"
      ? num(form, "rounds") * 6
      : duration === "custom"
        ? num(form, "minutes") * 60 + num(form, "seconds")
        : Number(duration);
  return {
    label,
    ...(label === "Stunned" && form.has("offTurn")
      ? { offTurn: true as const }
      : {}),
    ...(str(form, "origin") ? { origin: str(form, "origin") } : {}),
    ...(str(form, "sourceDC") ? { sourceDC: num(form, "sourceDC") } : {}),
    value: form.has("value") ? num(form, "value") : 1,
    seconds,
    ...(form.has("suppressors")
      ? { suppressors: str(form, "suppressors") }
      : {}),
  };
}

export function StunTiming({ incoming = false }: { incoming?: boolean }) {
  const {
    v: { state: s },
  } = useApp();
  if (s.build.edition !== "Remaster" || !s.turn?.actions || s.turn.delayed)
    return null;
  if (s.turn.manualActions)
    return (
      <small>
        Enter the actions still owed. Stunned decreases when the next round
        starts.
      </small>
    );
  return (
    <>
      <label className="row">
        <input type="checkbox" defaultChecked={incoming} name="offTurn" />{" "}
        Stunned on another creature’s turn
      </label>
      <small>
        On your turn, finish your activity and lose remaining actions first. Any
        excess carries over.
      </small>
    </>
  );
}
export function ConditionFields({
  field,
  initial = "",
  value,
  seconds = 0,
  suppressors,
  origin,
  sourceDC,
}: {
  field: "label" | "condition";
  initial?: string;
  value?: number;
  seconds?: number;
  suppressors?: string;
  origin?: string;
  sourceDC?: number;
}) {
  const [label, setLabel] = useState(initial);
  const [duration, setDuration] = useState(
    durations.has(String(seconds)) ? String(seconds) : "custom",
  );
  const [minutes, setMinutes] = useState(Math.floor(seconds / 60));
  const name = conditionName(label);
  const title = valueLabel(label, duration !== "0");
  const suggestion = suggestions.get(label.trim().toLowerCase());
  const stunned = name === "Stunned";
  return (
    <>
      <label>
        {field === "label" ? "Condition or effect" : "Condition"}
        <SuggestInput
          required
          readOnly={value !== undefined}
          name={field}
          value={label}
          onValue={setLabel}
          choices={[...conditions.keys(), "Fast Healing", "Regeneration"]}
          placeholder="Choose or type a name"
          maxLength={140}
        />
      </label>
      {name && <small>{conditions.get(name)}</small>}
      {!name && title === "Value" && value === undefined && (
        <div role="status">
          <small>
            Custom effect · Manual tracking. This name does not apply condition
            penalties or reduce its value each turn.
          </small>
          {suggestion && (
            <button type="button" onClick={() => setLabel(suggestion)}>
              Use {suggestion}
            </button>
          )}
        </div>
      )}
      {origin && (
        <>
          <small>From {origin}</small>
          <input type="hidden" name="origin" value={origin} />
        </>
      )}
      {[
        "Sickened",
        "Grabbed",
        "Restrained",
        "Immobilized",
        "Tangle Vine",
      ].includes(name ?? label) && (
        <label>
          {name === "Sickened" ? "Retch" : "Escape"} DC (optional)
          <input
            type="number"
            name="sourceDC"
            min={1}
            max={99999}
            defaultValue={sourceDC}
            placeholder="If known"
          />
          <small>
            Use the DC of the creature or effect. This will be filled in when
            you attempt recovery.
          </small>
        </label>
      )}
      {name &&
        value === undefined &&
        ![
          "Dying",
          "Wounded",
          "Unconscious",
          "Doomed",
          "Stunned",
          "Persistent Damage",
        ].includes(name) && (
          <details className="adjust">
            <summary>Track a separate source</summary>
            <label>
              Condition source
              <input
                name="origin"
                maxLength={110}
                placeholder="Spell, creature or item"
              />
            </label>
            <small>
              Each source keeps its own duration. Only the strongest applies.
            </small>
          </details>
        )}
      {name === "Persistent Damage" && value === undefined ? (
        <PersistentFields />
      ) : (
        !!label.trim() && (
          <>
            <label>
              {stunned ? "Stunned for" : "Duration"}
              <Select
                name="duration"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
              >
                {Array.from(durations, ([id, text]) => (
                  <option key={id} value={id}>
                    {stunned && id === "0" ? "A number of actions" : text}
                  </option>
                ))}
              </Select>
            </label>
            {stunned && duration === "0" && (
              <StunTiming incoming={field === "condition"} />
            )}
            {duration === "rounds" && (
              <Num title="Rounds" name="rounds" min={1} value={2} />
            )}
            {duration === "custom" && (
              <div className="pair">
                <label>
                  Minutes
                  <input
                    name="minutes"
                    type="number"
                    min={0}
                    max={525600}
                    required
                    defaultValue={minutes}
                    onChange={(e) => setMinutes(+e.target.value)}
                  />
                </label>
                <Num
                  name="seconds"
                  title="Seconds"
                  min={minutes ? 0 : 1}
                  value={seconds % 60}
                  max={minutes === 525600 ? 0 : 59}
                />
              </div>
            )}
            {name === "Blinded" && (
              <small>
                Use the duration given by the spell or effect. Leave it until
                removed if no end time is given.
              </small>
            )}
            {label.toLowerCase() === "regeneration" && (
              <label>
                Suppressed by damage types
                <input
                  name="suppressors"
                  defaultValue={suppressors ?? "acid, fire"}
                  required
                  maxLength={140}
                />
                <small>
                  For Regenerate use acid and fire. For other sources, enter the
                  types separated by commas.
                </small>
              </label>
            )}
            {title && (
              <Num title={title} name="value" min={1} value={value ?? 1} />
            )}
          </>
        )
      )}
    </>
  );
}
