import { useState } from "react";
import {
  active,
  currentSkillRank,
  staminaLimits,
} from "../../packages/domain/health.ts";
import { wordsBonus, wordsDC } from "../../packages/domain/stamina.ts";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { checkInfo } from "../../packages/domain/play.ts";
import type { Op } from "../../packages/domain/model.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Select } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";
type Action =
  | Extract<Op, { kind: "stamina" }>["action"]
  | "Rally"
  | "Encouraging Words";
export function Stamina({ setup }: { setup: boolean }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [unlimited, set] = useState(false),
    [stable, toggle] = useState(false);
  const t = s.stamina,
    caps = staminaLimits(s);
  const has = (label: string) =>
    s.progress?.feats.some((x) => x.label === label);
  const list: Action[] = [];
  if (t?.stabilize && s.turn && active(s, "Dying")) list.push("Stabilize");
  if (!s.turn) list.push("Take a Breather", "Receive Rally", "Rally");
  if (!t?.unlimited && has("Steel Your Resolve"))
    list.push("Steel Your Resolve");
  if (has("Encouraging Words")) list.push("Encouraging Words");
  list.push("Receive Encouraging Words");
  const [action, choose] = useState<Action>(list[0]);
  if (setup || !t) {
    if (
      !s.progress ||
      ![6, 8, 10, 12].includes(s.progress.hpPerLevel) ||
      s.build.maxHP <= caps.max
    )
      return (
        <p>Confirm class HP, key attribute and Constitution in Build first.</p>
      );
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          run({
            kind: "staminaRules",
            enabled: !t,
            unlimited,
            stabilize: stable && !unlimited,
          });
        }}
      >
        <div className="actionbrief">
          <b>{t ? "Disable" : "Enable"} the Stamina variant</b>
          <span>
            {s.build.maxHP} base HP = {s.build.maxHP - caps.max} HP + {caps.max}{" "}
            Stamina
          </span>
          <small>
            Temporary HP absorbs damage first, followed by Stamina and then HP.
            Ordinary healing only restores HP. The existing total is preserved
            when switching.
          </small>
        </div>
        <a
          href="https://2e.aonprd.com/Rules.aspx?ID=1378"
          target="_blank"
          rel="noreferrer"
        >
          Gamemastery Guide · optional rules ↗
        </a>
        {!t && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={unlimited}
                onChange={(e) => set(e.target.checked)}
              />
              No-limit Stamina · no Resolve cost
            </label>
            {!unlimited && (
              <>
                <p>
                  Resolve {caps.resolve} · based on {s.progress.key}. Restore
                  Stamina and Resolve with a full night’s rest.
                </p>
                <label className="row">
                  <input
                    type="checkbox"
                    checked={stable}
                    onChange={(e) => toggle(e.target.checked)}
                  />
                  Allow stabilization with Resolve
                </label>
              </>
            )}
          </>
        )}
        {s.turn && (
          <small role="alert">
            End the encounter before changing variants.
          </small>
        )}
        {t && !t.unlimited && t.resolve < caps.resolve && (
          <small role="alert">Restore Resolve before disabling Stamina.</small>
        )}
        <Footer
          title="Review"
          disabled={
            !!s.turn ||
            !s.hp ||
            (!!t && !t.unlimited && t.resolve < caps.resolve)
          }
        />
      </form>
    );
  }
  return (
    <>
      <div className="actionbrief">
        <b>
          {t.current} / {caps.max} Stamina ·{" "}
          {t.unlimited
            ? "No limit"
            : t.resolve + " / " + caps.resolve + " Resolve"}
        </b>
        {t.immune && (
          <small>
            Immune to Encouraging Words until a breather or a night’s rest.
          </small>
        )}
      </div>
      <label>
        Activity
        <Select
          value={action}
          onChange={(e) => choose(e.target.value as Action)}
        >
          {list.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
      <UseStamina key={action} action={action} />
    </>
  );
}
function UseStamina({ action }: { action: Action }) {
  const {
      v: { state: s },
      run,
    } = useApp(),
    t = s.stamina!;
  const outgoing = action === "Rally" || action === "Encouraging Words";
  const words =
    action === "Encouraging Words" || action === "Receive Encouraging Words";
  const rally = action === "Rally" || action === "Receive Rally";
  const choices = (
    words ? ["Diplomacy"] : ["Diplomacy", "Intimidation", "Performance"]
  ).filter((x) => currentSkillRank(s, x) > 0);
  const [advance, tick] = useState(false),
    [skill, choose] = useState(choices[0] ?? "Diplomacy"),
    [tier, pick] = useState(1),
    [result, report] = useState<Degree>("Success");
  const info = checkInfo(s, skill);
  const roll = useD20(info.total, "15", skill, skill);
  const grade = outgoing ? roll.grade : result;
  const good = grade === "Success" || grade === "Critical success",
    bad = grade === "Critical failure";
  const bonus = wordsBonus[tier];
  const formula = bad
    ? "1d8"
    : words && good
      ? (grade === "Success" ? "1d8" : "2d8") + (bonus ? "+" + bonus : "")
      : "";
  const dice = useDice(formula);
  const cost =
    !outgoing && !t.unlimited && ((!rally && !words) || (rally && good));
  const blocked =
    cost && !t.resolve
      ? "No Resolve Points left."
      : outgoing && !choices.length
        ? "Requires a trained skill."
        : !outgoing && words && t.immune
          ? "Already immune."
          : action === "Take a Breather" &&
              t.current === staminaLimits(s).max &&
              !t.immune
            ? "Stamina is full."
            : "";
  const minutes = rally && grade !== "Success" ? 1 : 10;
  const outcome = bad
    ? "Mental damage reduces Stamina only."
    : grade === "Failure"
      ? "No recovery."
      : words
        ? "Restore Stamina to the target."
        : grade === "Success"
          ? "Continue to 10 minutes for full Stamina."
          : "Restore all Stamina after 1 minute.";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [];
        if (outgoing) {
          ops.push(roll.op(skill + " · " + action), {
            kind: "activity",
            label: action,
            cost: words ? 1 : 0,
            timing: words ? undefined : "Exploration",
            detail: outcome,
          });
          if (rally && advance)
            ops.push({ kind: "advance", seconds: minutes * 60 });
        }
        if (formula)
          ops.push(...dice.ops(bad ? "Stamina damage" : "Stamina recovery"));
        if (!outgoing)
          ops.push({
            kind: "stamina",
            action,
            grade: rally || words ? grade : undefined,
            amount: dice.value?.total,
            advance,
            tier,
          });
        run(ops);
      }}
    >
      {action === "Take a Breather" && (
        <p>
          Rest for 10 minutes to restore all Stamina. Refocus is a separate
          activity.
        </p>
      )}
      {action === "Stabilize" && (
        <p>
          At turn start, end Dying and increase Wounded. Regain 1 HP at the
          start of your next turn if still stable.
        </p>
      )}
      {action === "Steel Your Resolve" && (
        <p>
          Spend 1 action to regain {Math.floor(staminaLimits(s).max / 2)}{" "}
          Stamina.
        </p>
      )}
      {words && (
        <small>
          One action. An ally within 30 feet must have lost Stamina in the past
          round. Immunity applies even on failure.
        </small>
      )}
      {words && (
        <label>
          Diplomacy DC
          <Select
            value={tier}
            onChange={(e) => {
              pick(+e.target.value);
              roll.setDC(String(wordsDC[+e.target.value]));
              roll.changeFace("");
            }}
          >
            {[1, 2, 3, 4]
              .filter((x) => !outgoing || x <= currentSkillRank(s, skill))
              .map((i) => (
                <option key={i} value={i}>
                  {wordsDC[i]} · +{wordsBonus[i]} recovery
                </option>
              ))}
          </Select>
        </label>
      )}
      {outgoing && !!choices.length && (
        <>
          {rally && (
            <label>
              Trained skill
              <Select
                value={skill}
                onChange={(e) => {
                  choose(e.target.value);
                  roll.changeFace("");
                }}
              >
                {choices.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          )}
          <D20
            roll={roll}
            title={skill}
            explanation={info.explanation}
            report="check"
          />
        </>
      )}
      {!outgoing && (words || rally) && (
        <label>
          Ally’s result
          <Select
            value={result}
            onChange={(e) => report(e.target.value as Degree)}
          >
            {degrees.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {(rally || words) && grade && <b>{outcome}</b>}
      {!!formula && (
        <Dice
          dice={dice}
          title={bad ? "Mental damage" : "Stamina restored"}
          preset
        />
      )}
      {cost && <b>Spend 1 Resolve</b>}
      {(action === "Take a Breather" || rally) && (
        <label className="row">
          <input
            type="checkbox"
            checked={advance}
            onChange={(e) => tick(e.target.checked)}
          />
          Advance game clock · {minutes} min
        </label>
      )}
      {!!blocked && <small role="alert">{blocked}</small>}
      <Footer
        title="Review"
        disabled={!!blocked || !grade || (!!formula && !dice.value)}
      />
    </form>
  );
}
