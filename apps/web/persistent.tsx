import { hpAfterDamage } from "../../packages/domain/health.ts";
import { useState } from "react";
import type { Op, State } from "../../packages/domain/model.ts";
import {
  die,
  rollDice,
  rollRange,
  scaleRoll,
} from "../../packages/domain/dice.ts";
import {
  persistentText,
  persistentRecoveryDC,
  lastingEffect,
  persistentRange,
  persistentChoice,
  resolveTick,
  type Tick,
} from "../../packages/domain/persistent.ts";
import { unavailable } from "../../packages/domain/turn.ts";
import { damageTypes } from "./damage-parts.tsx";
import { Select, SuggestInput } from "./dropdown.tsx";
import { Footer, str, useApp } from "./shared.tsx";

export function readPersistent(f: FormData): Op {
  return {
    kind: "persistent",
    label: str(f, "damageType"),
    formula: str(f, "damageFormula"),
    replace: f.has("replace"),
  };
}
export function PersistentFields() {
  const {
    v: { state: s },
  } = useApp();
  const [type, setType] = useState("");
  const [formula, setFormula] = useState("");
  const old = s.persistent?.find((x) => x.label === type.toLowerCase().trim());
  let choice;
  let invalid = false;
  try {
    if (formula) {
      const { min, max } = rollRange(formula);
      invalid = min < 1 || max > 99999;
      if (old) choice = persistentChoice(old.formula, formula, old.multiplier);
    }
  } catch {
    invalid = true;
  }
  return (
    <>
      <div className="pair">
        <label>
          Damage type
          <SuggestInput
            required
            name="damageType"
            choices={damageTypes}
            value={type}
            onValue={setType}
            placeholder="Fire"
            maxLength={40}
          />
        </label>
        <label>
          Damage each turn
          <input
            required
            maxLength={140}
            name="damageFormula"
            value={formula}
            onChange={(e) => setFormula(e.target.value)}
            placeholder="1d6 or 3"
          />
        </label>
      </div>
      {invalid ? (
        <small role="alert">
          Use positive dice or a number, such as 1d6 + 1 or 3.
        </small>
      ) : (
        old && (
          <small>
            Already taking {persistentText(old)} {old.label}. Only the higher
            amount applies.
          </small>
        )
      )}
      {choice === "choose" && (
        <label className="row">
          <input type="checkbox" name="replace" required />
          The GM chose the new amount
        </label>
      )}
      <small>
        At turn end, take damage and attempt a DC{" "}
        {persistentRecoveryDC(s, type)} flat check to end it. Use the total or
        dice from the effect.
      </small>
    </>
  );
}
type Effect = NonNullable<State["persistent"]>[number];
function initial(s: State, x: Effect): Tick {
  const range = persistentRange(x);
  return {
    label: x.label,
    dc: persistentRecoveryDC(s, x.label),
    face: 0,
    ...(range.min === range.max ? { amount: range.max } : {}),
  };
}
function rolled(x: Effect, t: Tick): Tick {
  const { faces } = rollDice(x.formula);
  return { label: x.label, dc: t.dc, face: die(20), faces };
}
export function Persistent({ label }: { label?: string }) {
  const {
    run,
    v: { state: s },
  } = useApp();
  const list = s.persistent ?? [];
  const assisted = label?.startsWith("assist/");
  const target = list.find((x) => "assist/" + x.label === label);
  const [rolls, setRolls] = useState(() => list.map((x) => initial(s, x)));
  const [self, setSelf] = useState(true);
  const blocked = self ? unavailable(s, 2) : "";
  function update(label: string, patch: Partial<Tick>) {
    setRolls(rolls.map((r) => (r.label === label ? { ...r, ...patch } : r)));
  }
  const ready = rolls.every((x) => x.face && x.dc && (x.amount || x.faces));
  let preview: ReturnType<typeof resolveTick> | undefined, error;
  if (ready && !assisted) {
    try {
      preview = resolveTick(s, rolls);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const assist = rolls.find((t) => t.label === target?.label);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (assist)
          run({
            kind: "assistPersistent",
            label: assist.label,
            self,
            face: assist.face,
            dc: assist.dc,
          });
        else if (preview)
          run({ kind: s.turn ? "nextTurn" : "persistentTick", rolls });
      }}
    >
      {assisted ? (
        <>
          <b>Assisted recovery · {target?.label}</b>
          <small>
            Describe how you or an ally helps. If the GM agrees, make one extra
            flat check this round without taking damage.
          </small>
          <label>
            Who helps?
            <Select
              value={self ? "self" : "ally"}
              onChange={(e) => setSelf(e.target.value === "self")}
            >
              <option value="self">I do · 2 actions</option>
              <option value="ally">An ally</option>
            </Select>
          </label>
          {blocked && <small>{blocked}</small>}
        </>
      ) : (
        <>
          <small>
            {s.turn ? "End this turn" : "One round"} · Take the damage together.
            Each type ends on its own successful flat check.
          </small>
          <button
            type="button"
            onClick={() => setRolls(list.map((x, i) => rolled(x, rolls[i])))}
          >
            Roll damage and checks
          </button>
        </>
      )}
      {list.map((x, i) => {
        if (assisted && x !== target) return null;
        const t = rolls[i];
        const range = persistentRange(x);
        const result = preview?.rows[i];
        return (
          <div key={x.label} className="rollbox">
            <b>
              {persistentText(x)} persistent {x.label}
            </b>
            <small>{lastingEffect(x, s.time)}</small>
            {persistentRecoveryDC(s, x.label) === 10 && (
              <small>Scar-Thick Skin · DC 10 for bleed</small>
            )}
            {assisted && (
              <label className="row">
                <input
                  type="checkbox"
                  onChange={(e) =>
                    update(x.label, {
                      dc: persistentRecoveryDC(s, x.label, e.target.checked),
                    })
                  }
                />
                Especially effective help · DC{" "}
                {persistentRecoveryDC(s, x.label, true)}
              </label>
            )}
            {!assisted && range.min !== range.max && (
              <label>
                {x.label} damage
                <input
                  type="number"
                  required
                  min={range.min}
                  max={range.max}
                  value={
                    t.faces
                      ? scaleRoll(
                          rollDice(x.formula, t.faces).total,
                          x.multiplier ?? 1,
                        )
                      : t.amount || ""
                  }
                  onChange={(e) =>
                    update(x.label, {
                      amount: +e.target.value,
                      faces: undefined,
                    })
                  }
                />
              </label>
            )}
            {t.faces?.length ? (
              <small>Rolled {t.faces.join(", ")}</small>
            ) : null}
            <div className="pair">
              <label>
                {x.label} flat check
                <input
                  required
                  type="number"
                  min={1}
                  max={20}
                  placeholder="d20"
                  value={t.face || ""}
                  onChange={(e) => update(x.label, { face: +e.target.value })}
                />
              </label>
              <label>
                Recovery DC
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={t.dc || ""}
                  onChange={(e) => update(x.label, { dc: +e.target.value })}
                />
              </label>
            </div>
            {assisted && (
              <button
                type="button"
                onClick={() => update(x.label, { face: die(20) })}
              >
                Roll flat check
              </button>
            )}
            {!!t.face && (
              <small>
                {result &&
                  (result.immune
                    ? "Immune · "
                    : result.damage +
                      " damage" +
                      (result.weakness
                        ? " · Weakness " + result.weakness
                        : "") +
                      (result.resistance
                        ? " · Resistance " + result.resistance
                        : "") +
                      " · ")}
                {t.face >= t.dc ? "Ends" : "Continues"}
              </small>
            )}
          </div>
        );
      })}
      <small>
        The default DC includes your feats. Adjust it if the effect or GM
        specifies another DC.
      </small>
      {error && <small role="alert">{error}</small>}
      {preview && (
        <div className="resolution">
          <b>
            {preview.amount} damage · HP {s.hp} →{" "}
            {hpAfterDamage(s, preview.amount)}
          </b>
          {s.temp > 0 && (
            <small>
              Temporary HP absorbs {Math.min(preview.amount, s.temp)}
            </small>
          )}
        </div>
      )}
      <Footer
        title={
          assist
            ? "Review assisted recovery"
            : s.turn?.manualActions
              ? "Review next round"
              : s.turn
                ? "Review next turn"
                : "Review damage"
        }
        disabled={assist ? !!blocked || !assist.face : !preview}
      />
    </form>
  );
}
