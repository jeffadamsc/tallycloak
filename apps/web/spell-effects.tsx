import { useState } from "react";
import {
  applySpell,
  cataclysmParts,
  cataclysmTypes,
  spellBuff,
  spellChoices,
  spellTemp,
} from "../../packages/domain/spell-effects.ts";
import { currentForm } from "../../packages/domain/spell-defense.ts";
import { restHealing } from "../../packages/domain/recovery.ts";
import { rollDice, scaleRoll } from "../../packages/domain/dice.ts";
import type { Op, State } from "../../packages/domain/model.ts";
import { active } from "../../packages/domain/turn.ts";
import { Select } from "./dropdown.tsx";

export function useRecipient(
  s: State,
  name: string,
  rank: number,
  variant?: string,
  canCounteract = true,
  counter?: { outcome?: string; choose: (dc?: number, rank?: number) => void },
  caster = false,
) {
  const key = name.toLowerCase().trim();
  const [choice, choose] = useState("");
  const [replace, setReplace] = useState(false);
  const [pause, setPause] = useState(false);
  const options = spellChoices(s, key, rank, canCounteract || !!counter);
  const suppress = counter
    ? !!counter.outcome?.startsWith("Suppressed")
    : pause;
  const selected = options.some((x) => x.value === choice) ? choice : "";
  const buff = spellBuff(s, name, rank, variant);
  const hp = buff
    ? spellTemp(key === "untamed form" ? buff.label : key, rank, variant)
    : 0;
  const target = options.find((x) => x.value === selected);
  const condition = target?.op.kind === "counteractCondition";
  const ops = applySpell(s, name, rank, variant, selected, replace, caster)
    .filter(
      (x) => canCounteract || (suppress && x.kind === "counteractCondition"),
    )
    .map(
      (x): Op =>
        x.kind === "counteractCondition" && suppress
          ? { ...x, suppress: true }
          : x,
    );
  const receiving = ops.some((x) => x.kind === "temp");
  const current = currentForm(s);
  const note = ops.flatMap((x) =>
    x.kind === "condition" && x.label !== buff?.label
      ? [x.value ? x.label + " " + x.value : "Remove " + x.label]
      : x.kind === "heal"
        ? ["Heal " + x.amount + " HP"]
        : x.kind === "resource"
          ? [x.label + " +" + x.delta]
          : [],
  );
  const controls = (
    <>
      {options.length > 0 && (
        <label>
          {key === "divine inspiration"
            ? "Restore a spell or slot"
            : "Spell target on this sheet"}
          <Select
            value={selected}
            onChange={(e) => {
              choose(e.target.value);
              setPause(false);
              const option = options.find((x) => x.value === e.target.value);
              counter?.choose(option?.dc, option?.rank);
            }}
          >
            <option value="">No selection</option>
            {options.map((x) => (
              <option key={x.value} value={x.value}>
                {counter || x.op.kind === "counteractCondition"
                  ? x.label.replace(" · confirmed counteracted", "")
                  : x.label}
              </option>
            ))}
          </Select>
        </label>
      )}
      {condition && !counter && key !== "symphony of the unfettered heart" && (
        <label className="row">
          <input
            type="checkbox"
            checked={pause}
            onChange={(e) => setPause(e.target.checked)}
          />
          The caster suppressed the effect for one round
        </label>
      )}
      {target && (condition || counter) && (
        <small>
          {counter && !counter.outcome
            ? "Roll to find out whether you can remove this effect."
            : !ops.length
              ? "No effect removed."
              : suppress
                ? "Pause this source and its duration for 1 round."
                : "Remove this source and its linked effects on confirmation."}
        </small>
      )}
      {ops.some((x) => x.kind === "condition" && x.sustain) && (
        <small>Use Sustain on your next turn to keep this spell active.</small>
      )}
      {note.length > 0 && <small>{note.join(" · ")}</small>}
      {hp > 0 && (
        <small>
          {receiving
            ? "Grant " + hp + " temporary HP until the effect ends."
            : "Keep the current temporary HP."}
        </small>
      )}
      {hp > 0 && s.temp >= hp && s.tempSource !== buff?.label && (
        <label className="row">
          <input
            type="checkbox"
            checked={replace}
            onChange={(e) => setReplace(e.target.checked)}
          />
          Replace {s.temp} temporary HP with {hp}
        </label>
      )}
      {current &&
        ops.some(
          (x) =>
            x.kind === "condition" && x.label === current.label && !x.value,
        ) && (
          <small>Confirm that this polymorph replaces the current form.</small>
        )}
      {key === "moment of renewal" &&
        (active(s, "Moment of Renewal immunity") ? (
          <small>Already immune to Moment of Renewal.</small>
        ) : (
          <small>
            Check any other detrimental effects that expire within a day. Spell
            durations stay unchanged.
            {restHealing(s) === undefined
              ? " Constitution unknown. Enter healing separately."
              : ""}
          </small>
        ))}
      {key === "mystic armor" &&
        s.items.some((i) => i.category === "Armor" && i.equipped) && (
          <small>
            Remove equipped armor to use the spell’s unarmored bonuses.
          </small>
        )}
    </>
  );
  return {
    ops,
    buff,
    controls,
    available: ops.length > 0 || options.length > 0,
  };
}

type Entry = { value: string; roll?: ReturnType<typeof rollDice> };
export function useCataclysm(
  position: string | undefined,
  factor: number,
  fiery = false,
) {
  const [entries, change] = useState<Entry[]>([]);
  const formulas = cataclysmTypes.map((type) =>
    type === "bludgeoning" && (!position || position === "Grounded or flying")
      ? "6d10"
      : fiery && type === "fire"
        ? "4d10"
        : "3d10",
  );
  const parts = cataclysmParts(
    position,
    cataclysmTypes.map((_, i) => Number(entries[i]?.value ?? 0)),
  );
  const complete = parts.every((x) => x.amount > 0);
  const ops: Op[] = entries.flatMap((e, i) =>
    e?.roll
      ? [
          {
            kind: "dice",
            label: "Cataclysm · " + cataclysmTypes[i],
            formula: e.roll.formula,
            faces: e.roll.faces,
          },
        ]
      : [],
  );
  const controls = (
    <div className="rollbox">
      <b>Cataclysm · one Reflex save</b>
      <small>
        Enter totals before the save and any swimming multiplier. Resistances
        are 10 lower.
      </small>
      {parts.map(({ type, amount }, i) => (
        <label key={type}>
          {type} · {formulas[i]}{" "}
          {amount > 0 ? " → " + scaleRoll(amount, factor) : ""}
          <input
            type="number"
            aria-label={type + " rolled damage"}
            min={1}
            max={9999}
            value={entries[i]?.value ?? ""}
            onChange={(e) => {
              const next = entries.slice();
              next[i] = { value: e.target.value };
              change(next);
            }}
          />
        </label>
      ))}
      <button
        type="button"
        onClick={() =>
          change(
            formulas.map((formula) => {
              const roll = rollDice(formula);
              return { roll, value: String(roll.total) };
            }),
          )
        }
      >
        Roll all five types
      </button>
      {complete && (
        <b>
          {parts.reduce((sum, p) => sum + scaleRoll(p.amount, factor), 0)}{" "}
          damage before defenses
        </b>
      )}
    </div>
  );
  return { parts, complete, ops, controls };
}
