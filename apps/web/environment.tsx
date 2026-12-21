import { hpAfterDamage } from "../../packages/domain/health.ts";
import { useState } from "react";
import {
  environmentalDice,
  fall,
  impactDamage,
  type Hazard,
} from "../../packages/domain/environment.ts";
import {
  incomingCheck,
  incomingDamage,
  mitigation,
  resolveSave,
  saveBenefit,
} from "../../packages/domain/play.ts";
import type { Op } from "../../packages/domain/model.ts";
import { active } from "../../packages/domain/turn.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Select } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";

export function Environment({ name }: { name: Hazard }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const falling = name === "Fall",
    struck = name === "Falling object";
  const [input, amount] = useState("");
  const [depth, soft] = useState(0);
  const [dive, diving] = useState(false);
  const [type, choose] = useState("");
  const [override, setOverride] = useState("");
  const damageType = falling || struck ? "bludgeoning" : type;
  const landing = fall(s, +input, depth, dive);
  const info = incomingCheck(s, "Reflex", "", "");
  const roll = useD20(info.total, "15", "Reflex");
  const benefit = saveBenefit(s, "Reflex", "");
  const { outcome, factor } = resolveSave("Reflex", false, roll.grade, benefit);
  const dice = useDice("");
  const ready = falling
    ? input !== ""
    : struck
      ? !!(input !== "" && outcome)
      : !!dice.value;
  const raw = falling
    ? landing.damage
    : struck
      ? outcome
        ? impactDamage(+input, outcome)
        : 0
      : (dice.value?.total ?? 0);
  const mods = mitigation(s, damageType, "");
  const calculated = incomingDamage(
    raw,
    struck ? factor : 1,
    !!mods.immune,
    mods.weakness,
    mods.resistance,
    0,
  ).final;
  const final = override === "" ? calculated : +override;
  const prone = falling && final > 0 && !active(s, "Prone");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const ops: Op[] = [
          {
            kind: "activity",
            label: name,
            cost: 0,
            timing: "Automatic",
            detail:
              (falling ? input + " ft · " : struck ? outcome + " · " : "") +
              final +
              " " +
              damageType +
              " damage",
          },
        ];
        if (struck) ops.push(roll.op("Falling object · Reflex"));
        if (!falling && !struck) ops.push(...dice.ops(name));
        if (final > 0)
          ops.push({
            kind: "damage",
            amount: final,
            types: damageType ? [damageType] : undefined,
            impact:
              struck && outcome === "Critical failure" ? "critical" : undefined,
          });
        if (prone && hpAfterDamage(s, final) > 0)
          ops.push({ kind: "condition", label: "Prone", value: 1, seconds: 0 });
        run(ops);
      }}
    >
      {falling || struck ? (
        <>
          <label>
            {falling
              ? "Distance fallen in feet"
              : "Damage the object or creature took"}
            <input
              type="number"
              min={0}
              max={99999}
              value={input}
              onChange={(e) => {
                amount(e.target.value);
                setOverride("");
              }}
              required
            />
          </label>
          {falling ? (
            <>
              <small>
                Resolve Grab an Edge or Arrest a Fall first if available. Enter
                the remaining fall distance.
              </small>
              <details className="adjust">
                <summary>Water, snow or another soft landing</summary>
                <label>
                  Depth in feet
                  <input
                    type="number"
                    min={0}
                    max={99999}
                    value={depth}
                    onChange={(e) => soft(+e.target.value)}
                  />
                </label>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={dive}
                    onChange={(e) => diving(e.target.checked)}
                  />
                  Intentional dive
                </label>
              </details>
            </>
          ) : (
            <>
              <small>
                Use this save when something lands on you. Follow a spell or
                named hazard’s own rules if it has them.
              </small>
              <D20
                roll={roll}
                title="Reflex"
                fixedDC
                explanation={info.explanation}
              />
            </>
          )}
        </>
      ) : (
        <>
          <small>
            Use the GM’s dice or enter their total, then press Roll. The range
            depends on the environment.
          </small>
          <label>
            Damage type
            <input
              value={type}
              onChange={(e) => choose(e.target.value)}
              maxLength={60}
              placeholder="Such as cold or fire"
            />
          </label>
          <label>
            GM’s roll
            <Select
              value={dice.formula.match(/^\d+d6$/)?.[0] ?? ""}
              onChange={(e) => dice.change(e.target.value)}
            >
              <option value="">Enter a number or dice</option>
              {Object.entries(environmentalDice).flatMap(
                ([category, [lo, hi]]) =>
                  Array.from({ length: hi - lo + 1 }, (_, i) => (
                    <option value={i + lo + "d6"} key={i + lo}>
                      {category} · {i + lo}d6
                    </option>
                  )),
              )}
            </Select>
          </label>
          <Dice dice={dice} />
        </>
      )}
      {ready && (
        <div className="resolution">
          {falling && (
            <small>
              {landing.legendary
                ? "Legendary Cat Fall · land on your feet"
                : [
                    landing.reduction &&
                      "Cat Fall −" + landing.reduction + " ft",
                    landing.cushion &&
                      "Soft landing −" + landing.cushion + " ft",
                    landing.distance + " ft → " + raw + " bludgeoning",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
            </small>
          )}
          {struck && (
            <small>
              {benefit && outcome !== roll.grade ? benefit + " · " : ""}
              {outcome} · {raw}
              {factor === 0.5 && " × ½ (" + benefit + ")"} before mitigation
            </small>
          )}
          {raw !== calculated && (
            <small>
              {mods.immune
                ? "Immune"
                : (factor === 0.5 ? Math.max(1, Math.floor(raw / 2)) : raw) +
                  " + " +
                  mods.weakness +
                  " weakness − " +
                  mods.resistance +
                  " resistance"}
            </small>
          )}
          <b>
            {final} damage · HP {s.hp} → {hpAfterDamage(s, final)}
            {prone ? " · Prone" : ""}
          </b>
          <details>
            <summary>GM adjustment</summary>
            <label>
              Final damage
              <input
                type="number"
                min={0}
                max={99999}
                value={override}
                placeholder={String(calculated)}
                onChange={(e) => setOverride(e.target.value)}
              />
            </label>
          </details>
        </div>
      )}
      <Footer title="Review" disabled={!ready || raw < 0} />
    </form>
  );
}
