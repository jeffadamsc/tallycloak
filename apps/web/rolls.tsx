import {
  assurance,
  hasFeat,
  luckApplies,
} from "../../packages/domain/feat-rules.ts";
import { validSkill } from "../../packages/domain/progression.ts";
import { Select } from "./dropdown.tsx";
import { spellModes } from "../../packages/content/spell-guides.ts";
import type { Timing } from "../../packages/content/action-rules.ts";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
import {
  active,
  costText,
  unavailable,
  extraReactions,
} from "../../packages/domain/turn.ts";
import { Field, Footer, str, useApp } from "./shared.tsx";
import { Icon } from "./icons.tsx";

export function CopyRoll({ text }: { text: string }) {
  const [status, setStatus] = useState<"copied" | "manual">();
  const fallback = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (status === "manual") fallback.current?.select();
  }, [status]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setStatus("copied");
    } catch {
      setStatus("manual");
    }
  }
  return (
    <div>
      <button type="button" className="link" onClick={copy}>
        Copy roll
      </button>
      <small role="status">
        {status === "copied" && "Roll copied."}
        {status === "manual" && "Copy the selected text to share this roll."}
      </small>
      {status === "manual" && (
        <textarea
          aria-label="Roll summary"
          ref={fallback}
          readOnly
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
}

export function RulesLink({ name, source }: { name: string; source?: string }) {
  return (
    <a
      className="rulesource"
      target="_blank"
      rel="noreferrer"
      href={
        source ??
        "https://2e.aonprd.com/Search.aspx?q=" + encodeURIComponent(name)
      }
    >
      Read {name} on{" "}
      {source?.startsWith("https://app.demiplane.com/")
        ? "Demiplane"
        : "Archives of Nethys"}{" "}
      ↗
    </a>
  );
}

export function SpellVariant({
  choices,
  rank,
  name,
  value,
  change,
}: {
  choices?: string[];
  rank?: number;
  name: string;
  value?: string;
  change: (variant: string) => void;
}) {
  const options = choices ?? spellModes(name.trim().toLowerCase(), rank);
  if (
    !options ||
    (name.trim().toLowerCase() === "enlarge" && rank !== undefined && rank < 6)
  )
    return null;
  return (
    <label>
      {name.toLowerCase() === "jealous hex"
        ? "Highest attribute"
        : name.toLowerCase() === "confusing colors"
          ? "Duration rolled"
          : "Spell use"}
      {["creative splash", "confusing colors", "chthonian wrath"].includes(
        name.toLowerCase(),
      ) && (
        <button type="button" onClick={() => change(options[die(4) - 1])}>
          Roll d4
        </button>
      )}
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
  const ops = (label: string, multiplier: Factor = 1, shot?: 1 | 2): Op[] =>
    value
      ? [
          {
            kind: "dice",
            label: label.slice(0, 140),
            formula: value.formula,
            faces: value.faces,
            multiplier,
            shot,
          },
        ]
      : [];
  return { formula, change, generate, error, value, ops };
}
export function Dice({
  dice,
  deadly,
  extraLabel = "Deadly",
  title = "Dice",
  factor = 1,
  preset = false,
  editable = true,
}: {
  dice: ReturnType<typeof useDice>;
  deadly?: ReturnType<typeof useDice>;
  extraLabel?: string;
  title?: string;
  factor?: Factor;
  preset?: boolean;
  editable?: boolean;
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
              {deadly &&
                " + " + deadly.formula + " " + extraLabel.toLowerCase()}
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
      {preset && editable && (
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
                {extraLabel} dice or total · added after doubling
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
          <span>
            {extraLabel} +{deadly.value.total}
          </span>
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
export function useD20(
  base: number | null,
  initialDC = "",
  key = "",
  skill?: string,
  attackPenalty?: number,
  subsequentAttack = false,
  skillRoll = false,
) {
  const {
    v: { state: s },
  } = useApp();
  const rollType =
    attackPenalty !== undefined
      ? "attack"
      : skillRoll || (skill && validSkill(skill))
        ? "skill"
        : undefined;
  const omen = rollType && active(s, "Ill Omen");
  const misfortune = !!omen && (!subsequentAttack || omen.value > 1);
  const fortune =
    rollType === "attack" &&
    !subsequentAttack &&
    !!active(s, "Sure Strike") &&
    !active(s, "Sure Strike immunity");
  const cancelled = fortune && misfortune;
  const sure = fortune && !cancelled;
  const lower = misfortune && !cancelled;
  const twice = sure || lower;
  if (sure && base !== null) base -= Math.min(0, attackPenalty!);
  const [second, changeSecond] = useState("");
  const fixed = !misfortune && !sure && skill && assurance(s, skill);
  const [selected, choose] = useState<string>();
  const assured = typeof fixed === "number" && selected === skill;
  const [rolled, setFace] = useState(""),
    [dc, changeDC] = useState(initialDC);
  const [reported, report] = useState<Degree>();
  type Luck = "Cat’s Luck" | "Halfling Luck";
  const [reroll, setReroll] = useState<{
    key: string;
    first: number;
    luck?: Luck;
  }>();
  const first = reroll?.key === key ? reroll.first : undefined;
  const luck = first ? reroll?.luck : undefined;
  const check = skill ?? key;
  const face = assured
    ? "10"
    : twice
      ? rolled && second
        ? String((lower ? Math.min : Math.max)(+rolled, +second))
        : ""
      : luck === "Cat’s Luck" && rolled
        ? String(Math.max(+rolled, first!))
        : rolled;
  function startReroll(luck?: Luck) {
    setReroll({ key, first: +face, luck });
    changeFace("");
  }
  function cancelReroll() {
    if (first) changeFace(String(first));
    setReroll(undefined);
  }
  const changeFace = (value: string) => {
    setFace(value);
    if (!value) changeSecond("");
    choose(undefined);
    report(undefined);
  };
  const setDC = (value: string) => {
    changeDC(value);
    report(undefined);
  };
  const [entry, set] = useState<{ key: string; value: string }>();
  const id = key + "/" + base;
  const modifier = assured
    ? String(fixed)
    : entry?.key === id
      ? entry.value
      : base === null
        ? ""
        : String(base);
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
      heroReroll: luck ? undefined : first,
      luck: luck ? { feat: luck, check, dice: [first!, +rolled] } : undefined,
      rollType,
      illOmen: lower ? [+rolled, +second] : undefined,
      sureStrike: sure ? [+rolled, +second] : undefined,
      assurance: assured ? skill : undefined,
      modifier: +modifier,
      dc: dc === "" ? null : +dc,
    };
  }
  return {
    face,
    sure,
    twice,
    lower,
    cancelled,
    misfortune,
    rolled,
    second,
    setSecond(value: string) {
      changeSecond(value);
      report(undefined);
    },
    fixed: typeof fixed === "number" ? fixed : undefined,
    assured,
    toggleAssurance() {
      changeFace("");
      setReroll(undefined);
      choose(assured ? undefined : skill);
    },
    first,
    luck,
    choices:
      !first &&
      !misfortune &&
      !sure &&
      !assured &&
      (grade === "Failure" || grade === "Critical failure")
        ? (["Cat’s Luck", "Halfling Luck"] as const).filter(
            (name) =>
              hasFeat(s, name) &&
              luckApplies(name, check) &&
              !unavailable(s, 0, name, "Triggered free"),
          )
        : [],
    startReroll,
    cancelReroll,
    changeFace,
    dc,
    setDC,
    modifier,
    setModifier,
    ready,
    missing: base === null,
    resetModifier() {
      set(undefined);
      report(undefined);
    },
    adjusted: base !== null && Number(modifier) !== base,
    grade,
    reported,
    report,
    op,
  };
}
function PendingDie({ roll }: { roll: ReturnType<typeof useD20> }) {
  const [replace, ask] = useState(false);
  return replace ? (
    <div className="actionbrief">
      <b>Replace this pending roll?</b>
      <small>
        Clear only a mistaken entry. For a reroll, use a Hero Point or an
        eligible ability.
      </small>
      <button type="button" onClick={() => ask(false)}>
        Keep roll
      </button>
      <button type="button" onClick={() => roll.changeFace("")}>
        Clear pending roll
      </button>
    </div>
  ) : (
    <>
      <small role="status">
        Pending {roll.twice ? "dice" : "d20"} · {roll.rolled || "—"}
        {roll.twice && " / " + (roll.second || "—")}
      </small>
      <button type="button" onClick={() => ask(true)}>
        Replace die
      </button>
    </>
  );
}
export function D20({
  roll,
  previousRoll = false,
  dcLabel = "DC (optional)",
  required = false,
  flat = false,
  title = "Check",
  modifierSource = "From your sheet",
  explanation,
  fixedDC = false,
  lockedDC = false,
  report,
  result,
  children,
}: {
  roll: ReturnType<typeof useD20>;
  previousRoll?: boolean;
  dcLabel?: string;
  required?: boolean;
  flat?: boolean;
  title?: string;
  modifierSource?: string;
  explanation?: string;
  fixedDC?: boolean;
  lockedDC?: boolean;
  report?: "save" | "attack" | "check";
  result?: string;
  children?: ReactNode;
}) {
  const {
    v: { state: s },
  } = useApp();
  const canReroll =
    !previousRoll &&
    !roll.sure &&
    !roll.misfortune &&
    !roll.assured &&
    !s.progress?.origin?.mythic &&
    !!s.pools.find((p) => p.label === "Hero Points")?.current;
  const modifier = !roll.assured && !flat && (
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
        {roll.assured ? (
          <small>Assurance</small>
        ) : roll.adjusted ? (
          <small>Adjusted</small>
        ) : (
          !flat && !roll.missing && <small>{modifierSource}</small>
        )}
      </div>
      {roll.fixed !== undefined && !roll.first && (
        <label className="row">
          <input
            type="checkbox"
            checked={roll.assured}
            onChange={roll.toggleAssurance}
          />{" "}
          Use Assurance · {10 + roll.fixed}
        </label>
      )}
      {roll.assured && (
        <small>
          10 + proficiency only. Ignore other bonuses and penalties. This is a
          fortune effect.
        </small>
      )}
      {roll.missing && modifier}
      <div className="rollinputs">
        {!fixedDC && dc}
        {!roll.assured && (
          <>
            <label>
              d20 face
              <input
                name="face"
                type="number"
                inputMode="numeric"
                placeholder="1–20"
                min={1}
                max={20}
                value={roll.twice || roll.luck ? roll.rolled : roll.face}
                required
                onChange={(e) => roll.changeFace(e.target.value)}
              />
            </label>
            {roll.twice && (
              <label>
                Second d20
                <input
                  type="number"
                  min={1}
                  max={20}
                  required
                  value={roll.second}
                  onChange={(e) => roll.setSecond(e.target.value)}
                />
              </label>
            )}
            {!previousRoll &&
              (roll.rolled || (roll.twice && roll.second) ? (
                <PendingDie
                  key={[roll.first, roll.rolled, roll.second].join("/")}
                  roll={roll}
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    roll.changeFace(String(die(20)));
                    if (roll.twice) roll.setSecond(String(die(20)));
                  }}
                >
                  <Icon name="logo" />
                  {roll.twice ? "Roll twice" : "Roll d20"}
                </button>
              ))}
          </>
        )}
      </div>
      {roll.lower && (
        <small>Ill Omen · roll twice and keep the lower die.</small>
      )}
      {roll.cancelled && (
        <small>Sure Strike and Ill Omen cancel · roll one d20 normally.</small>
      )}
      {roll.sure && (
        <small>
          Sure Strike · keep the higher die. Ignore circumstance penalties and
          concealed or hidden flat checks.
        </small>
      )}
      {roll.ready && (
        <div className="rollresult" aria-live="polite">
          <span>
            {roll.face} {plus(+roll.modifier)} ={" "}
            <b>{+roll.face + +roll.modifier}</b>
          </span>
          {roll.grade && <strong>{result ?? roll.grade}</strong>}
        </div>
      )}
      {!previousRoll &&
        roll.choices.map((name) => (
          <button
            type="button"
            key={name}
            onClick={() => roll.startReroll(name)}
          >
            {name} · reroll once per day
          </button>
        ))}
      {(canReroll || roll.luck) &&
        (roll.first ? (
          <div className="actionbrief">
            <b>
              First d20 · {roll.first} · {roll.luck ?? "Spend 1 Hero Point"}
            </b>
            {roll.luck === "Cat’s Luck"
              ? "Roll again and keep the higher die."
              : "Enter or roll the second result and keep it."}{" "}
            Check for other fortune effects.
            <button className="link" type="button" onClick={roll.cancelReroll}>
              Cancel reroll
            </button>
          </div>
        ) : (
          roll.ready && (
            <button
              className="link"
              type="button"
              onClick={() => roll.startReroll()}
            >
              Reroll with 1 Hero Point
            </button>
          )
        ))}
      {roll.ready && !roll.dc && report && (
        <ResultChoice
          kind={report}
          value={roll.reported}
          change={roll.report}
        />
      )}
      {((!roll.assured && explanation) ||
        (!roll.missing && modifier) ||
        fixedDC ||
        children) && (
        <details className="adjust">
          <summary>Roll details{!flat && " & adjustments"}</summary>
          <div>
            {!roll.assured && explanation && <small>{explanation}</small>}
            {children}
            {!roll.missing && modifier}
            {fixedDC && !lockedDC && dc}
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
  selectedTotal,
  modifiers,
  change,
  optional = false,
  magic = false,
  choices,
}: {
  value: string;
  selectedTotal?: number | null;
  modifiers?: Parameters<typeof checkInfo>[2];
  change: (v: string) => void;
  optional?: boolean;
  magic?: boolean;
  choices?: string[];
}) {
  const { v } = useApp(),
    s = v.state;
  return (
    <label>
      Roll type
      <Select value={value} onChange={(e) => change(e.target.value)}>
        {optional && <option value="">No check</option>}
        {!choices && <option>Custom</option>}
        {magic && <option>Spell attack</option>}
        {(choices ?? checks(s)).map((name) => {
          const total =
            name === value && selectedTotal !== undefined
              ? selectedTotal
              : checkInfo(s, name, modifiers).total;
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
                  : s.turn?.manualActions
                    ? "Count actions and reactions manually."
                    : s.turn
                      ? cost === -1
                        ? extraReactions(s).some((x) => x === label)
                          ? "Uses the extra reaction for " + label + "."
                          : "Uses your reaction this turn."
                        : label === "Ready"
                          ? "Ends this turn."
                          : s.turn.actions - cost + " left after use."
                      : "Turn tracking is off.")}
      </small>
    </label>
  );
}
