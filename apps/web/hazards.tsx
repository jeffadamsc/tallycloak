import { useState } from "react";
import {
  hazardSchema,
  resolveHazard,
  type Hazard,
} from "../../packages/domain/hazards.ts";
import { planSlot } from "../../packages/domain/gm-session.ts";
import type { Battle } from "../../packages/domain/battle.ts";
import type { PlannerProps } from "./encounter-plan.tsx";
import { Num, str, num } from "./shared.tsx";

const statistics = {
  detection: "Detection DC",
  stealth: "Stealth modifier",
  ac: "Hazard AC",
  hp: "Hazard HP",
  hazardHardness: "Object Hardness",
  breakThreshold: "Broken Threshold",
  fortitude: "Hazard Fortitude",
  reflex: "Hazard Reflex",
  will: "Hazard Will",
} as const;
const keys = Object.keys(statistics) as (keyof typeof statistics)[];
function Routine({ value = "" }: { value?: string }) {
  const [length, setLength] = useState(value.length);
  return (
    <div>
      <label>
        Trigger or routine
        <textarea
          name="routine"
          rows={4}
          maxLength={500}
          defaultValue={value}
          onChange={(e) => setLength(e.target.value.length)}
        />
      </label>
      <small>{500 - length} characters left</small>
    </div>
  );
}
export function HazardEditor({
  state,
  plan,
  save,
  hazard: h,
}: PlannerProps & { hazard?: Hazard }) {
  const [error, fail] = useState("");
  const [created, resetRoutine] = useState(0);
  const [kind, choose] = useState(h?.kind ?? "simple");
  return (
    <details>
      <summary>{h ? "Edit hazard · " + h.name : "Add a hazard"}</summary>
      <form
        key={JSON.stringify(h)}
        onSubmit={(e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          const id = h?.id ?? crypto.randomUUID();
          const parsed = hazardSchema.safeParse({
            ...h,
            id,
            kind,
            name: str(form, "name"),
            level: num(form, "level"),
            routine: str(form, "routine"),
            ...Object.fromEntries(
              keys.map((k) => [k, str(form, k) ? num(form, k) : undefined]),
            ),
            routineActions:
              kind === "complex" ? num(form, "actions") : undefined,
            disable: str(form, "disable"),
            reset: str(form, "resetConditions"),
            immunities: str(form, "immunities"),
          });
          if (!parsed.success) return fail(parsed.error.issues[0].message);
          fail("");
          save(
            {
              ...state,
              hazards: h
                ? state.hazards.map((row) =>
                    row.id === id ? parsed.data : row,
                  )
                : [...state.hazards, parsed.data],
              slots: h ? state.slots : [...state.slots, planSlot({ id })],
            },
            h ? "Update hazard" : "Add hazard",
          );
          if (!h) {
            e.currentTarget.reset();
            choose("simple");
            resetRoutine((n) => n + 1);
          }
        }}
      >
        {error && <p role="alert">{error}</p>}
        <div className="gm-fields">
          <label>
            Hazard name
            <input
              name="name"
              required
              defaultValue={h?.name}
              maxLength={100}
            />
          </label>
          <Num
            title="Hazard level"
            name="level"
            value={h?.level ?? plan.level}
            min={-1}
            max={24}
          />
          <label>
            Hazard type
            <select
              value={kind}
              onChange={(e) => choose(e.target.value as Hazard["kind"])}
            >
              <option value="simple">Simple</option>
              <option value="complex">Complex</option>
            </select>
          </label>
          <Routine key={created} value={h?.routine} />
          {kind === "complex" && (
            <Num
              title="Actions per routine"
              name="actions"
              min={1}
              max={10}
              value={h?.routineActions ?? 3}
            />
          )}
        </div>
        <small>
          Resolve the trigger first. A complex hazard rolls Stealth for
          initiative. Leave absent defenses blank. A hazard without a listed
          statistic cannot be targeted through it.
        </small>
        <div className="gm-fields">
          {keys
            .filter((key) => kind === "complex" || key !== "stealth")
            .map((key) => {
              const mod = ["fortitude", "reflex", "will", "stealth"].includes(
                key,
              );
              return (
                <Num
                  title={statistics[key]}
                  name={key}
                  key={key}
                  value={h?.[key]}
                  min={mod ? -100 : key === "hp" ? 1 : 0}
                  max={mod ? 100 : key === "ac" ? 200 : 99999}
                  required={false}
                />
              );
            })}
          {(["disable", "reset", "immunities"] as const).map((k) => (
            <label key={k}>
              {k === "disable"
                ? "Disable method and DC"
                : k === "reset"
                  ? "Reset conditions"
                  : "Object immunities"}
              <input
                name={k === "reset" ? "resetConditions" : k}
                maxLength={500}
                defaultValue={h?.[k]}
              />
            </label>
          ))}
        </div>
        {h?.credited && (
          <small>
            Already credited. Reusing this hazard grants no further hazard XP.
          </small>
        )}
        {h && state.battle?.fighters.some((f) => f.id === h.id) && (
          <small>
            Edits affect future encounters. The deployed hazard keeps its
            existing statistics.
          </small>
        )}
        <button disabled={!h && state.hazards.length >= 100}>
          {h ? "Save hazard" : "Add hazard"}
        </button>
      </form>
    </details>
  );
}

export function HazardResolution({
  battle,
  save,
}: {
  battle: Battle;
  save: (next: Battle, reason: string) => void;
}) {
  const [error, fail] = useState("");
  const hazards = battle.fighters.filter(
    (f) =>
      (f.kind === "simple" || f.kind === "complex") &&
      !f.out &&
      f.arrival <= battle.round,
  );
  if (!hazards.length || battle.pending || battle.paused) return null;
  return (
    <details className="notice">
      <summary>Detect, avoid or disable hazards</summary>
      <small>
        Use the listed detection and disable methods. Resolve any checks,
        actions and trigger effects before marking the result. These buttons end
        the hazard without a free attack.
      </small>
      {error && <p role="alert">{error}</p>}
      {hazards.map((f) => (
        <div className="gm-entry" key={f.id}>
          <b>
            {f.name} · {f.kind}
          </b>
          <p>{f.notes}</p>
          <small>
            {f.hazardStats?.includes("hp") && f.hp + "/" + f.maxHp + " HP · "}
            {f.hazardHardness !== undefined &&
              "Hardness " + f.hazardHardness + " · "}
            {f.breakThreshold !== undefined && "BT " + f.breakThreshold + " · "}
            {f.kind === "complex" &&
              (f.routineActions ?? 3) + " routine actions"}
          </small>
          <div className="wrap">
            {(["Avoided", "Disabled"] as const).map((result) => (
              <button
                key={result}
                onClick={() => {
                  try {
                    save(
                      resolveHazard(battle, f.id, result),
                      result + " " + f.name,
                    );
                    fail("");
                  } catch (e) {
                    fail((e as Error).message);
                  }
                }}
              >
                {result} · {f.name}
              </button>
            ))}
          </div>
        </div>
      ))}
    </details>
  );
}
