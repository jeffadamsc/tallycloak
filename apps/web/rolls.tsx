import { Select } from "./dropdown.tsx";
import { spellVariants } from "../../packages/content/guidance.ts";
import type { Timing } from "../../packages/content/action-rules.ts";
import { useState, type ReactNode } from "react";
import {
  degree,
  degrees,
  type Degree,
  die,
  rollDice,
  scaleRoll,
} from "../../packages/domain/dice.ts";
import { plus, type Op } from "../../packages/domain/model.ts";
import { checkInfo, checks, type Factor } from "../../packages/domain/play.ts";
import { costText, unavailable } from "../../packages/domain/turn.ts";
import { Field, Footer, str, useApp } from "./shared.tsx";
import { Icon } from "./icons.tsx";

export function SpellVariant({
  name,
  value,
  change,
}: {
  name: string;
  value?: string;
  change: (variant: string) => void;
}) {
  const options = spellVariants.get(name.trim().toLowerCase());
  if (!options) return null;
  return (
    <label>
      Spell use
      <Select
        value={value ?? options[0]}
        onChange={(e) => change(e.target.value)}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </Select>
    </label>
  );
}

export function useDice(initial = "") {
  const [input, setInput] = useState({ initial, value: initial });
  const [roll, setRoll] = useState<ReturnType<typeof rollDice>>();
  const [error, fail] = useState("");
  const formula = input.initial === initial ? input.value : initial;
  const value = roll?.formula === formula ? roll : undefined;
  const change = (value: string) => {
    setInput({ initial, value });
    setRoll(undefined);
    fail("");
  };
  function generate() {
    try {
      setRoll(rollDice(formula));
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  const ops = (label: string, multiplier: Factor = 1): Op[] =>
    value
      ? [
          {
            kind: "dice",
            label: label.slice(0, 140),
            formula: value.formula,
            faces: value.faces,
            multiplier,
          },
        ]
      : [];
  return { formula, change, generate, error, value, ops };
}
export function Dice({
  dice,
  deadly,
  title = "Dice",
  factor = 1,
  preset = false,
}: {
  dice: ReturnType<typeof useDice>;
  deadly?: ReturnType<typeof useDice>;
  title?: string;
  factor?: Factor;
  preset?: boolean;
}) {
  const { value } = dice;
  const entry = (
    <input
      value={dice.formula}
      maxLength={140}
      placeholder="2d6 + 1d4 + 3"
      onChange={(e) => dice.change(e.target.value)}
    />
  );
  return (
    <div className="rollbox">
      <div className="row">
        {preset ? (
          <div className="grow">
            <small>{title}</small>
            <b>
              {dice.formula}
              {factor === 2 ? " × 2" : factor === 0.5 ? " ÷ 2" : ""}
              {deadly && " + " + deadly.formula + " deadly"}
            </b>
          </div>
        ) : (
          <label className="grow">
            {title}
            {entry}
          </label>
        )}
        <button
          type="button"
          onClick={() => {
            dice.generate();
            deadly?.generate();
          }}
          disabled={!dice.formula.trim()}
        >
          <Icon name="logo" />
          {value ? "Reroll" : "Roll"}
        </button>
      </div>
      {preset && (
        <details className="adjust">
          <summary>Enter a physical total or change dice</summary>
          <div>
            <label>
              {title.startsWith("Damage") ? "Damage dice" : title}
              {entry}
            </label>
            <small>
              Enter the unscaled total, then press Roll to include it.
            </small>
            {deadly && (
              <label>
                Deadly dice or total · added after doubling
                <input
                  value={deadly.formula}
                  maxLength={140}
                  onChange={(e) => deadly.change(e.target.value)}
                />
              </label>
            )}
          </div>
        </details>
      )}
      {dice.error && <small role="alert">{dice.error}</small>}
      {deadly?.error && <small role="alert">{deadly.error}</small>}
      {value ? (
        <div className="rollresult" aria-live="polite">
          <span className="grow">
            {value.formula}{" "}
            {value.faces.length > 0 && " · [" + value.faces.join(", ") + "]"}
          </span>
          <b>
            {value.total}
            {factor !== 1 &&
              " × " + factor + " = " + scaleRoll(value.total, factor)}
          </b>
        </div>
      ) : (
        !preset && (
          <small>
            Enter dice or a physical total. Only rolled results are recorded.
          </small>
        )
      )}
      {value && deadly?.value && (
        <div className="rollresult" aria-live="polite">
          <span>Deadly +{deadly.value.total}</span>
          <b>{scaleRoll(value.total, factor) + deadly.value.total} damage</b>
        </div>
      )}
    </div>
  );
}
export function DicePanel() {
  const { run } = useApp(),
    dice = useDice("1d6");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dice.value)
          run(dice.ops(str(new FormData(e.currentTarget), "label")));
      }}
    >
      <Field name="label" title="Roll name" value="Dice" />
      <div className="wrap diebuttons">
        {[4, 6, 8, 10, 12, 20, 100].map((n) => (
          <button key={n} type="button" onClick={() => dice.change("1d" + n)}>
            d{n}
          </button>
        ))}
      </div>
      <Dice dice={dice} />
      <Footer title="Review" disabled={!dice.value} />
    </form>
  );
}
export function useD20(base: number | null, initialDC = "", key = "") {
  const [face, setFace] = useState(""),
    [dc, changeDC] = useState(initialDC);
  const [reported, report] = useState<Degree>();
  const changeFace = (value: string) => {
    setFace(value);
    report(undefined);
  };
  const setDC = (value: string) => {
    changeDC(value);
    report(undefined);
  };
  const [entry, set] = useState<{ key: string; value: string }>();
  const id = key + "/" + base;
  const modifier =
    entry?.key === id ? entry.value : base === null ? "" : String(base);
  const setModifier = (value: string) => {
    set({ key: id, value });
    report(undefined);
  };
  const ready =
    Number.isInteger(+face) &&
    Number.isInteger(+modifier) &&
    face !== "" &&
    +face >= 1 &&
    +face <= 20 &&
    modifier !== "";
  const grade = ready
    ? dc !== ""
      ? degree(+face, +modifier, +dc)
      : reported
    : undefined;
  function op(label: string): Extract<Op, { kind: "check" }> {
    return {
      kind: "check",
      label: (reported ? label + " · " + reported : label).slice(0, 140),
      face: +face,
      modifier: +modifier,
      dc: dc === "" ? null : +dc,
    };
  }
  return {
    face,
    changeFace,
    dc,
    setDC,
    modifier,
    setModifier,
    ready,
    missing: base === null,
    adjusted: base !== null && Number(modifier) !== base,
    grade,
    reported,
    report,
    op,
  };
}
export function D20({
  roll,
  dcLabel = "DC (optional)",
  required = false,
  flat = false,
  title = "Check",
  explanation,
  fixedDC = false,
  report,
  result,
  children,
}: {
  roll: ReturnType<typeof useD20>;
  dcLabel?: string;
  required?: boolean;
  flat?: boolean;
  title?: string;
  explanation?: string;
  fixedDC?: boolean;
  report?: "save" | "attack" | "check";
  result?: string;
  children?: ReactNode;
}) {
  const modifier = !flat && (
    <label>
      Total modifier
      <input
        type="number"
        name="modifier"
        min={-9999}
        max={9999}
        required
        value={roll.modifier}
        onChange={(e) => roll.setModifier(e.target.value)}
      />
    </label>
  );
  const dc = (
    <label>
      {dcLabel}
      <input
        type="number"
        name="dc"
        min={0}
        max={99999}
        required={required}
        placeholder={report === "save" ? "Ask the GM" : "If known"}
        value={roll.dc}
        onChange={(e) => roll.setDC(e.target.value)}
      />
    </label>
  );
  const caption =
    title +
    (flat || roll.modifier === "" ? "" : " " + plus(+roll.modifier)) +
    (fixedDC && roll.dc !== "" ? " · DC " + roll.dc : "");
  return (
    <div className="rollbox guidedroll">
      <div className="rollheading">
        <b>{caption}</b>
        {roll.adjusted ? (
          <small>Adjusted</small>
        ) : (
          !flat && !roll.missing && <small>From your sheet</small>
        )}
      </div>
      {roll.missing && modifier}
      <div className="rollinputs">
        {!fixedDC && dc}
        <label>
          d20 face
          <input
            name="face"
            type="number"
            inputMode="numeric"
            placeholder="1–20"
            min={1}
            max={20}
            value={roll.face}
            required
            onChange={(e) => roll.changeFace(e.target.value)}
          />
        </label>
        <button type="button" onClick={() => roll.changeFace(String(die(20)))}>
          <Icon name="logo" />
          Roll d20
        </button>
      </div>
      {roll.ready && (
        <div className="rollresult" aria-live="polite">
          <span>
            {roll.face} {plus(+roll.modifier)} ={" "}
            <b>{+roll.face + +roll.modifier}</b>
          </span>
          {roll.grade && <strong>{result ?? roll.grade}</strong>}
        </div>
      )}
      {roll.ready && !roll.dc && report && (
        <ResultChoice
          kind={report}
          value={roll.reported}
          change={roll.report}
        />
      )}
      {(explanation || (!roll.missing && modifier) || fixedDC || children) && (
        <details className="adjust">
          <summary>Roll details{!flat && " & adjustments"}</summary>
          <div>
            {explanation && <small>{explanation}</small>}
            {children}
            {!roll.missing && modifier}
            {fixedDC && dc}
          </div>
        </details>
      )}
    </div>
  );
}

export function ResultChoice({
  kind,
  value,
  change,
}: {
  kind: "attack" | "save" | "check";
  value?: Degree;
  change: (v: Degree) => void;
}) {
  return (
    <div className="adjudicate">
      <small>
        {kind === "attack"
          ? "Or choose the result the GM announced."
          : "Tell the GM your total and choose the result if the DC is private."}
      </small>
      <div className="wrap">
        {degrees.map((grade, i) => (
          <button
            type="button"
            key={grade}
            aria-pressed={value === grade}
            onClick={() => change(grade)}
          >
            {kind === "attack"
              ? ["Critical miss", "Miss", "Hit", "Critical hit"][i]
              : grade}
          </button>
        ))}
      </div>
    </div>
  );
}
export function ChooseCheck({
  value,
  change,
  optional = false,
  magic = false,
}: {
  value: string;
  change: (v: string) => void;
  optional?: boolean;
  magic?: boolean;
}) {
  const { v } = useApp(),
    s = v.state;
  return (
    <label>
      Roll type
      <Select value={value} onChange={(e) => change(e.target.value)}>
        {optional && <option value="">No check</option>}
        <option>Custom</option>
        {magic && <option>Spell attack</option>}
        {checks(s).map((name) => {
          const total = checkInfo(s, name).total;
          return (
            <option key={name} value={name}>
              {name}
              {total !== null ? " " + plus(total) : ""}
            </option>
          );
        })}
      </Select>
    </label>
  );
}
export function Cost({
  cost,
  change,
  label = "",
  timing,
  setTiming,
  choose = false,
  locked = false,
}: {
  cost: number;
  change: (n: number) => void;
  label?: string;
  timing?: Timing;
  setTiming?: (t: Timing | undefined) => void;
  choose?: boolean;
  locked?: boolean;
}) {
  const {
    v: { state: s },
  } = useApp();
  const choices: Timing[] = ["Triggered free", "Exploration", "Downtime"];
  const issue = unavailable(s, cost, label, timing);
  return (
    <label>
      Action cost
      <Select
        disabled={locked}
        value={choose ? "" : (timing ?? cost)}
        onChange={(e) => {
          const value = e.target.value;
          const timing = choices.find((x) => x === value);
          setTiming?.(timing);
          change(timing ? 0 : +value);
        }}
      >
        {choose && (
          <option value="" disabled>
            Choose cost
          </option>
        )}
        {[0, 1, 2, 3, -1].map((n) => (
          <option key={n} value={n}>
            {costText(n)}
          </option>
        ))}
        {setTiming && choices.map((t) => <option key={t}>{t}</option>)}
        {timing === "Automatic" && <option>Automatic</option>}
      </Select>
      <small>
        {choose
          ? "Check the source for activation time."
          : issue ||
            (timing === "Automatic"
              ? "No action required."
              : timing === "Triggered free"
                ? "Keeps your reaction."
                : timing
                  ? "Use game time."
                  : s.turn
                    ? cost === -1
                      ? "Uses your reaction this turn."
                      : label === "Ready"
                        ? "Ends this turn."
                        : s.turn.actions - cost + " left after use."
                    : "Turn tracking is off.")}
      </small>
    </label>
  );
}
