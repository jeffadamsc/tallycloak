import {
  currentMaxHP,
  healingLimit,
  activeStage,
} from "../../packages/domain/health.ts";
import { useState } from "react";
import { timeText, type Op } from "../../packages/domain/model.ts";
import {
  fullRefocus,
  fastRecovery,
  restBlocker,
  restHealing,
  restSeconds,
} from "../../packages/domain/recovery.ts";
import { Select } from "./dropdown.tsx";
import { Button, Footer, useApp } from "./shared.tsx";

export function RestButtons() {
  const { open } = useApp();
  return (
    <>
      <Button text="Short Rest" icon="sun" click={() => open("Short Rest")} />
      <Button text="Long Rest" icon="moon" click={() => open("Long Rest")} />
    </>
  );
}

export function Rest({ night }: { night: boolean }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const blocked = restBlocker(s);
  const pools = s.pools.filter(
    (p) =>
      s.build.edition === "Remaster" &&
      p.recovery === "Refocus" &&
      (p.current < p.max || !!s.cursebound),
  );
  const [focus, choose] = useState(pools[0]?.label ?? "");
  const [prepare, setPrepare] = useState(false);
  const [advance, setAdvance] = useState(false);
  const [poorRest, setPoorRest] = useState(false);
  const nightmares = !!(night && activeStage(s, 115));
  const cap = currentMaxHP(
    s,
    night && !nightmares ? (fastRecovery(s) ? 2 : 1) : 0,
  );
  const limit = healingLimit(
    s,
    night && !nightmares ? (fastRecovery(s) ? 2 : 1) : 0,
  );
  const natural = night && !nightmares ? restHealing(s) : 0;
  const [total, setTotal] = useState(
    natural === undefined ? "" : String(natural),
  );
  const healing = Number(total);
  const op: Extract<Op, { kind: "shortRest" | "longRest" }> = night
    ? {
        kind: "longRest",
        prepare,
        poorRest,
        advance,
        healing: healing === natural ? undefined : healing,
      }
    : { kind: "shortRest", advance, healing, focus: focus || undefined };
  const expiring = s.effects.filter(
    (e) => e.until && e.until <= s.time + restSeconds(op, s),
  );
  const spent = s.pools.filter(
    (p) => p.recovery === "Daily" && p.current < p.max,
  );
  const grants = s.gmGrants?.filter((g) => g.spent);
  if (blocked)
    return (
      <>
        <p role="alert">{blocked}</p>
        {s.mode === "Encounter" && (
          <button
            type="button"
            onClick={() => run({ kind: "mode", mode: "Exploration" })}
          >
            End encounter
          </button>
        )}
      </>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(op);
      }}
    >
      <div className="actionbrief">
        <b>GM override · {night ? "Overnight recovery" : "10-minute break"}</b>
        {night
          ? "Record a full night even if the clock shows less than a day since the last rest."
          : "Refocus if eligible. Include healing only if the GM approved it, such as after Treat Wounds."}
      </div>
      {night && !prepare && !!spent.length && (
        <p role="status">
          Daily uses stay spent until you include daily preparations.{" "}
          {spent
            .map((p) => p.label + " " + p.current + "/" + p.max)
            .join(" · ")}
        </p>
      )}
      {!!expiring.length && (
        <div role="status">
          {expiring.map((e, i) => (
            <div key={i}>
              {e.label}{" "}
              {advance
                ? "expires during this rest."
                : "stays active while the clock is paused."}
            </div>
          ))}
          {!advance && (
            <button type="button" onClick={() => setAdvance(true)}>
              Advance time during this rest
            </button>
          )}
        </div>
      )}
      <div className="resolution">
        <b>
          HP {s.hp} → {Math.min(limit, s.hp + Math.max(0, healing))} / {cap}
          {limit < cap && (
            <small>Active affliction limits healing to {limit} HP.</small>
          )}
        </b>
        {night && s.stamina && !nightmares && (
          <small>
            Restore all Stamina{!s.stamina.unlimited && " and Resolve"}.
          </small>
        )}
        {night && !nightmares && !!grants?.length && (
          <small>
            Restore GM-granted uses for {grants.map((g) => g.label).join(", ")}.
          </small>
        )}
        {nightmares ? (
          <small>
            Curse of Nightmares · Rest for 12 hours to avoid fatigue. No HP or
            condition recovery. Daily preparations are still available.
          </small>
        ) : (
          night && (
            <small>
              {natural === undefined
                ? "Constitution is missing. Enter the healing amount from the GM."
                : "Natural healing · level " +
                  s.build.level +
                  " × " +
                  Math.max(1, (s.progress ?? s.candidate)!.attributes.Con) +
                  " (Con, minimum 1)" +
                  (fastRecovery(s) ? " × 2 (Fast Recovery)" : "") +
                  " = " +
                  natural +
                  " HP"}
            </small>
          )
        )}
        {focus && !night && (
          <small>
            {focus}
            {s.cursebound ? " · reduce Cursebound by 1" : " +1"}
          </small>
        )}
      </div>
      {!night &&
        !!pools.length &&
        (pools.length === 1 ? (
          <label className="row">
            <input
              type="checkbox"
              checked={!!focus}
              onChange={(e) => choose(e.target.checked ? pools[0].label : "")}
            />
            Refocus ·{" "}
            {s.cursebound ? "reduce Cursebound and recover up to " : "recover "}
            {fullRefocus(s) ? "all Focus Points" : "1 Focus Point"}
          </label>
        ) : (
          <label>
            Refocus
            <Select value={focus} onChange={(e) => choose(e.target.value)}>
              <option value="">Skip Refocus</option>
              {pools.map((p) => (
                <option key={p.label} value={p.label}>
                  {p.label} · {p.current}/{p.max}
                </option>
              ))}
            </Select>
          </label>
        ))}
      <label>
        {night ? "HP recovered" : "HP recovered · GM total"}
        <input
          type="number"
          required
          min={0}
          max={99999}
          disabled={nightmares}
          value={total}
          onChange={(e) => setTotal(e.target.value)}
        />
      </label>
      {night && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={prepare}
              onChange={(e) => setPrepare(e.target.checked)}
            />
            Include daily preparations
          </label>
          <small>
            {prepare
              ? "Refresh daily pools, prepared spells, eligible Focus Points and daily item uses. Previous staff charges expire."
              : "Prepared spells and daily uses stay as they are. You can prepare separately later."}
          </small>
          {s.build.edition === "Remaster" && (
            <label className="row">
              <input
                type="checkbox"
                checked={poorRest}
                onChange={(e) => setPoorRest(e.target.checked)}
              />
              Slept in armor · wake up fatigued
            </label>
          )}
        </>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={advance}
          onChange={(e) => setAdvance(e.target.checked)}
        />
        Advance game clock by{" "}
        {night ? restSeconds(op, s) / 3600 + " hours" : "10 minutes"}
      </label>
      <small>
        {advance
          ? timeText(s.time) +
            " → " +
            timeText(s.time + restSeconds(op, s)) +
            " · timers run normally"
          : "Clock stays at " +
            timeText(s.time) +
            ". Timers keep their remaining time."}
      </small>
      <Footer title="Review" />
    </form>
  );
}
