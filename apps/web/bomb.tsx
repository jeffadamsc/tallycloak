import { Select } from "./dropdown.tsx";
import { useState } from "react";
import {
  bombAttack,
  bombOutcome,
  throwBomb,
  type Bomb,
} from "../../packages/domain/bombs.ts";
import { plus } from "../../packages/domain/model.ts";
import { explain } from "../../packages/domain/play.ts";
import { costText } from "../../packages/domain/turn.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

export function BombStrike({ index, bomb }: { index: number; bomb: Bomb }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const holy = bomb.type === "spirit";
  const [draw, setDraw] = useState(!s.items[index].equipped);
  const attack = bombAttack(s, bomb, draw);
  const roll = useD20(
    attack.modifier,
    "",
    bomb.label,
    undefined,
    attack.mods.applied.find((m) => m.type === "circumstance" && m.value < 0)
      ?.value ?? 0,
  );
  const dice = useDice(attack.direct);
  const [mode, choose] = useState(0);
  const splash = attack.splashOptions[mode];
  const outcome = roll.grade && bombOutcome(bomb, roll.grade, false, splash);
  const hit = !!outcome?.factor;
  const ready =
    outcome &&
    !attack.blocked &&
    (!hit || (!!dice.value && dice.value.total >= 0));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || !roll.grade || !outcome) return;
        run([
          roll.op(bomb.label + " Strike"),
          ...(hit ? dice.ops(bomb.type + " damage", outcome.factor) : []),
          ...throwBomb(s, index, roll.grade, draw, mode),
        ]);
      }}
    >
      <b>
        {attack.quick
          ? "Quick Bomber"
          : draw
            ? "Draw and throw"
            : holy
              ? "Throw held vial"
              : "Throw held bomb"}{" "}
        · {costText(attack.cost)}
      </b>
      <small>
        One hand · {attack.range} ft range increment · Consumes one even on a
        miss.
      </small>
      {holy && (
        <small>
          Only creatures with the{" "}
          {bomb.label === "Unholy Water" ? "holy" : "unholy"} trait take damage,
          including splash.
        </small>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={!draw}
          onChange={(e) => setDraw(!e.target.checked)}
        />
        Already in hand
      </label>
      {attack.splashOptions.length > 1 && (
        <label>
          Splash on a hit
          <Select value={mode} onChange={(e) => choose(+e.target.value)}>
            {attack.splashOptions.map((x, i) => (
              <option key={i} value={i}>
                {x.amount} {bomb.type} ·{" "}
                {x.radius ? "within " + x.radius + " feet" : "target only"}
              </option>
            ))}
          </Select>
        </label>
      )}
      <D20
        title={holy ? bomb.label + " Strike" : "Bomb Strike"}
        roll={roll}
        report="attack"
        dcLabel="Target AC (optional)"
        explanation={
          s.progress
            ? explain(
                "Dex " +
                  plus(s.progress.attributes.Dex) +
                  " · Proficiency " +
                  plus(attack.trained) +
                  " · Attack bonus " +
                  plus(attack.item) +
                  " · Multiple attack " +
                  plus(attack.map),
                attack.mods.applied,
                attack.mods.suppressed,
              )
            : "Enter your ranged attack modifier, including the multiple attack penalty."
        }
      >
        <small>
          {explain(
            attack.direct +
              " " +
              bomb.type +
              " on a hit · Splash " +
              splash.amount +
              " · No Strength bonus" +
              (attack.spec ? " · Specialization " + plus(attack.spec) : ""),
            attack.dmg.applied,
            attack.dmg.suppressed,
          )}
        </small>
      </D20>
      {outcome && (
        <>
          {hit && (
            <Dice
              title={"Damage before splash · " + bomb.type}
              preset
              factor={outcome.factor}
              dice={dice}
            />
          )}
          <div className="resolution">
            {!outcome.splash ? (
              <b>Critical miss · no damage</b>
            ) : !hit ? (
              <b>
                Target only · {outcome.splash} {bomb.type} splash
              </b>
            ) : (
              <>
                {dice.value && (
                  <b>
                    Target ·{" "}
                    {Math.max(0, dice.value.total) * outcome.factor +
                      outcome.splash}{" "}
                    {bomb.type} including splash
                  </b>
                )}
                <small>
                  {outcome.nearby
                    ? "Other creatures within " +
                      splash.radius +
                      " feet take " +
                      outcome.nearby +
                      " " +
                      bomb.type +
                      " splash. Apply defenses separately to each creature."
                    : "Only the target takes splash."}
                </small>
              </>
            )}
            {!holy && outcome.note && <small>{outcome.note}</small>}
          </div>
        </>
      )}
      {attack.blocked && <small role="alert">{attack.blocked}</small>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
