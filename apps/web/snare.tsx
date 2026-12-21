import { useState } from "react";
import {
  snareSetup,
  setSnare,
  setSnares,
} from "../../packages/domain/snares.ts";
import { snareBleed } from "../../packages/content/snares.ts";
import { spellFactor } from "../../packages/domain/play.ts";
import { persistentText } from "../../packages/domain/persistent.ts";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { modifierText, type Op } from "../../packages/domain/model.ts";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
import { Dice, useDice } from "./rolls.tsx";
export function PlaceSnare({ index, label }: { index: number; label: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [location, place] = useState(""),
    [verified, verify] = useState(false);
  const { cost, dc, detection, trained, blocked, search, rule } = snareSetup(
    s,
    label,
  )!;
  const duplicate = s.effects.some(
    (e) => e.label === "Set · " + label && e.origin === location.trim(),
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(setSnare(s, index, location.trim()));
      }}
    >
      <div className="actionbrief">
        <b>
          {cost
            ? cost + " Interact " + (cost === 1 ? "action" : "actions")
            : "1 minute"}{" "}
          · spend materials for 1 snare
        </b>
        <span>
          {dc && rule.defense + " DC " + dc + " · "}
          {rule.hint}
        </span>
        {detection && (
          <small>
            Detection and Disable DC {detection}
            {search ? " · active search required" : ""}
          </small>
        )}
      </div>
      <label>
        Location
        <input
          maxLength={60}
          required
          value={location}
          onChange={(e) => place(e.target.value)}
        />
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={verified}
          onChange={(e) => verify(e.target.checked)}
        />
        {!trained
          ? "I have Snare Crafting, a snare toolkit and any special materials."
          : "I have a snare toolkit and any special materials."}
      </label>
      {(blocked || duplicate) && (
        <p>{blocked || "Already set at this location."}</p>
      )}
      <Footer
        title="Review"
        disabled={!verified || !!blocked || duplicate || !location.trim()}
      />
    </form>
  );
}
export function TriggerSnare({
  trap,
}: {
  trap: ReturnType<typeof setSnares>[number];
}) {
  const { run } = useApp();
  const [grade, choose] = useState<Degree>();
  const { rule, dc, name, label } = trap;
  const dice = useDice(
    rule.damage ?? (label === "Hampering Snare" ? "1d4" : ""),
  );
  const bleed = snareBleed(label, grade),
    factor = spellFactor(rule, grade);
  const effects = grade ? (rule.effects?.(grade) ?? []) : [];
  const result = effects
    .map((e) =>
      e.adjustment
        ? modifierText(e.adjustment)
        : e.label + (e.value > 1 ? " " + e.value : ""),
    )
    .join(", ");
  const [disarm, disable] = useState(false);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [
          {
            kind: "activity",
            label: disarm ? "Disarm " + label : name,
            cost: disarm ? 1 : 0,
            timing: disarm ? undefined : "Automatic",
            detail: disarm
              ? trap.remove.origin
              : [grade, result, bleed && persistentText(bleed) + " bleed"]
                  .filter(Boolean)
                  .join(" · "),
          },
          trap.remove,
        ];
        if (!disarm && factor) ops.push(...dice.ops(label, factor));
        run(ops);
      }}
    >
      <div className="actionbrief">{rule.hint}</div>
      <label className="row">
        <input
          type="checkbox"
          checked={disarm}
          onChange={(e) => disable(e.target.checked)}
        />
        Disarm while adjacent · 1 Interact action
      </label>
      {!disarm && (
        <>
          {rule.defense !== "None" && (
            <label>
              {dc
                ? "Target’s " + rule.defense + " save · DC " + dc
                : "Wheel attack result (+35)"}
              <Select
                value={grade ?? ""}
                onChange={(e) => choose(e.target.value as Degree)}
              >
                <option value="">Resolve at table</option>
                {degrees.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </Select>
            </label>
          )}
          {result && <b>{result}</b>}
          {bleed && <b>Persistent bleed · {persistentText(bleed)}</b>}
          {factor !== 0 && (dice.formula || label === "Bomb Snare") && (
            <Dice
              dice={dice}
              factor={factor}
              title={
                rule.type ?? (label === "Bomb Snare" ? "Damage dice" : "Rounds")
              }
              preset={!!rule.damage}
            />
          )}
        </>
      )}
      <Footer title="Review" />
    </form>
  );
}
