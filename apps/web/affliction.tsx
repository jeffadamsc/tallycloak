import { useState } from "react";
import { treatment } from "../../packages/domain/downtime.ts";
import { plus } from "../../packages/domain/model.ts";
import { stageChange } from "../../packages/domain/afflictions.ts";
import {
  incomingCheck,
  resolveSave,
  saveBenefit,
} from "../../packages/domain/play.ts";
import { fastRecovery } from "../../packages/domain/recovery.ts";
import type { AfflictionSource, Op } from "../../packages/domain/model.ts";
import { D20, useD20 } from "./rolls.tsx";
import { Select } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";

export function Affliction({ label }: { label?: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const old = s.afflictions?.find((a) => a.label === label);
  const [name, setName] = useState(old?.label ?? "");
  const [type, setType] = useState<AfflictionSource["type"]>(
    old?.type ?? "Poison",
  );
  const [save, setSave] = useState<AfflictionSource["save"]>(
    old?.save ?? "Fortitude",
  );
  const [virulent, virulence] = useState(old?.virulent ?? false);
  const [repeat, expose] = useState(false);
  const [max, setMax] = useState(old ? String(old.maxStage) : "");
  const care = treatment(s, old);
  const check = incomingCheck(care.state, save, type, "");
  const roll = useD20(check.total, old?.dc?.toString() ?? "", save);
  const benefit = saveBenefit(s, save, type);
  const { outcome } = resolveSave(save, false, roll.grade, benefit);
  const duplicate =
    !old &&
    s.afflictions?.some(
      (a) => a.label.toLowerCase() === name.trim().toLowerCase(),
    );
  const op: Extract<Op, { kind: "affliction" }> | undefined =
    outcome && !duplicate && name.trim() && +max > 0
      ? {
          kind: "affliction",
          source: {
            label: name.trim(),
            type,
            save,
            virulent,
            maxStage: +max,
            dc: old ? old.dc : roll.dc === "" ? null : +roll.dc,
          },
          grade: outcome,
          exposure: !old || repeat,
        }
      : undefined;
  const next = op && stageChange(s, op);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (op) run([roll.op(name + " · " + save), op, ...care.clear]);
      }}
    >
      {old ? (
        <div className="actionbrief">
          <b>
            {old.label} · Stage {old.stage} of {old.maxStage}
          </b>
          {type}
          {virulent ? " · Virulent" : ""}
          {!!care.clear.length && (
            <small>
              Treatment · {plus(care.amount)} circumstance on this save. Ends
              after the save.
            </small>
          )}
          {old.success ? " · 1 consecutive success" : ""}
          {type === "Poison" && (
            <label className="row">
              <input
                type="checkbox"
                checked={repeat}
                onChange={(e) => expose(e.target.checked)}
              />
              New exposure to this poison
            </label>
          )}
        </div>
      ) : (
        <>
          <p>
            Use the affliction’s entry or ask the GM for its stages. You can
            leave a private save DC blank.
          </p>
          <label>
            Affliction name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={110}
              required
            />
          </label>
          {duplicate && (
            <small role="alert">
              Already active. Open it under Conditions &amp; effects for another
              save.
            </small>
          )}
          <div className="pair">
            <label>
              Type
              <Select
                value={type}
                onChange={(e) => {
                  const value = e.target.value as typeof type;
                  setType(value);
                  setSave(value === "Curse" ? "Will" : "Fortitude");
                }}
              >
                <option>Poison</option>
                <option>Disease</option>
                <option>Curse</option>
              </Select>
            </label>
            <label>
              Highest stage
              <input
                type="number"
                min={1}
                max={100}
                value={max}
                required
                onChange={(e) => setMax(e.target.value)}
              />
            </label>
          </div>
          <details className="adjust">
            <summary>
              {save} save{virulent ? " · Virulent" : ""} · source exceptions
            </summary>
            <label>
              Listed save
              <Select
                value={save}
                onChange={(e) => setSave(e.target.value as typeof save)}
              >
                <option>Fortitude</option>
                <option>Reflex</option>
                <option>Will</option>
              </Select>
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={virulent}
                onChange={(e) => virulence(e.target.checked)}
              />
              Virulent
            </label>
          </details>
        </>
      )}
      <D20
        roll={roll}
        title={save}
        dcLabel="Save DC"
        report="save"
        explanation={check.explanation}
        fixedDC={!!old && old.dc !== null}
      />
      {next && (
        <div className="resolution">
          <b>
            {outcome} ·{" "}
            {next.stage
              ? "Stage " + next.stage
              : old
                ? "Affliction ends"
                : "Resisted"}
          </b>
          {benefit && outcome !== roll.grade && (
            <small>{benefit} improves the result.</small>
          )}
          {next.success && (
            <small>
              Virulent · another success in a row reduces the stage.
            </small>
          )}
          {old &&
          !repeat &&
          type === "Poison" &&
          s.progress?.heritage === "Strong-Blooded Dwarf" ? (
            <small>Strong-Blooded Dwarf improves poison recovery.</small>
          ) : (
            old &&
            !repeat &&
            type !== "Curse" &&
            save === "Fortitude" &&
            fastRecovery(s) && (
              <small>Fast Recovery applies to successful saves.</small>
            )
          )}
          {!!next.stage && (
            <small>
              Check onset and the next save interval. Record damage and
              conditions from the source separately.
            </small>
          )}
        </div>
      )}
      <Footer title="Review" disabled={!op} />
      {old && (
        <button
          className="link"
          type="button"
          onClick={() =>
            run([{ kind: "endAffliction", label: old.label }, ...care.clear])
          }
        >
          End affliction
        </button>
      )}
    </form>
  );
}
