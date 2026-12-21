import { Select } from "./dropdown.tsx";
import { useState } from "react";
import { plus, type Op } from "../../packages/domain/model.ts";
import { explain } from "../../packages/domain/play.ts";
import { active, costText, unavailable } from "../../packages/domain/turn.ts";
import { strikes, ammoOptions } from "../../packages/domain/strikes.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

type Attack = ReturnType<typeof strikes>[number];
export function useStrike(
  attack: Attack,
  number: number,
  aim: boolean,
  requireAC = false,
) {
  const add = aim
    ? Math.max(
        0,
        2 -
          (attack.attackMods.applied.find(
            (x) => x.type === "circumstance" && x.value > 0,
          )?.value ?? 0),
      )
    : 0;
  const roll = useD20(attack.attacks[number] + add);
  const [precision, select] = useState(false);

  const {
    v: { state: s },
  } = useApp();
  const [boost, toggle] = useState(
    !!s.turn && s.turn.attacks === 0 && number === 0,
  );
  const gravity = !!(attack.weapon && active(s, "Gravity Weapon"));
  const bonusDamage =
    gravity && boost
      ? Math.max(
          0,
          attack.dice * 2 -
            (attack.damageMods.applied.find(
              (x) => x.type === "status" && x.value > 0,
            )?.value ?? 0),
        )
      : 0;
  const dice = useDice(
    attack.formula +
      (bonusDamage ? " + " + bonusDamage : "") +
      (precision
        ? " + " + (s.build.level >= 19 ? 3 : s.build.level >= 11 ? 2 : 1) + "d8"
        : ""),
  );
  const missed = roll.grade === "Failure" || roll.grade === "Critical failure";
  const factor = roll.grade === "Critical success" ? 2 : 1;
  const extra = useDice(attack.deadly);
  const deadly = factor === 2 && attack.deadly ? extra : undefined;
  function ops(index: number, ammo: string): Op[] {
    const check = roll.op(attack.name.slice(0, 129) + " Strike");
    if (ammo !== "") check.ammo = { strike: index, index: +ammo };
    return [
      check,
      ...(missed ? [] : dice.ops(attack.name + " damage", factor)),
      ...(dice.value && deadly ? deadly.ops(attack.name + " · Deadly") : []),
    ];
  }
  const fields = (
    <>
      <D20
        roll={roll}
        title={attack.name + " · Attack " + (number + 1)}
        required={requireAC}
        report={requireAC ? undefined : "attack"}
        dcLabel={requireAC ? "Target AC" : "Target AC (optional)"}
        explanation={explain(
          attack.attr +
            " " +
            plus(s.progress!.attributes[attack.attr]) +
            " · Proficiency " +
            plus(attack.trained) +
            " · Potency " +
            plus(attack.potency) +
            " · Multiple attack " +
            plus(attack.attacks[number] - attack.attacks[0]) +
            (aim ? " · Hunter’s Aim " + plus(add) : ""),
          attack.attackMods.applied,
          attack.attackMods.suppressed,
        )}
      >
        <small>
          Damage · {attack.damage} ·{" "}
          {explain(
            "Base modifier " + plus(attack.damageBase),
            attack.damageMods.applied,
            attack.damageMods.suppressed,
          )}
        </small>
      </D20>
      {missed && <b>Miss · no damage</b>}
      {roll.grade && !missed && (
        <>
          {gravity && (
            <label className="row">
              <input
                type="checkbox"
                checked={boost}
                onChange={(e) => toggle(e.target.checked)}
              />
              Gravity Weapon · first weapon Strike this round
            </label>
          )}
          {(s.progress?.path === "Precision" ||
            s.progress?.origin?.dual?.path === "Precision") && (
            <label className="row">
              <input
                type="checkbox"
                checked={precision}
                onChange={(e) => select(e.target.checked)}
              />
              Precision · first hit on hunted prey this round
            </label>
          )}
          <Dice
            dice={dice}
            deadly={deadly}
            title={"Damage · " + attack.damageTypes}
            factor={factor}
            preset
          />
        </>
      )}
    </>
  );
  return {
    ops,
    fields,
    grade: roll.grade,
    ready: roll.ready && !(dice.value && deadly && !deadly.value),
  };
}

export function StrikeRoll({ label }: { label: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [, weapon, position, mode] = label.split("/");
  const index = +weapon;
  const charge = mode === "charge",
    aim = mode === "aim",
    readied = mode === "ready",
    reaction = mode === "reaction" || readied,
    twice = mode === "pair";
  const attack = strikes(s, mode === "prey" || aim || twice)[index];
  const cost = reaction ? -1 : aim || charge ? 2 : 1;
  const count = twice ? 2 : 1;
  const ammo = ammoOptions(s, attack.ammo).filter(
    (x) => x.item.quantity >= count,
  );
  const [source, setSource] = useState(
    ammo.length ? String(ammo[0].index) : "",
  );
  const first = useStrike(attack, +position, aim);
  const second = useStrike(attack, Math.min(+position + 1, 2), false);
  const name = charge
    ? "Sudden Charge"
    : readied
      ? "Readied Strike"
      : reaction
        ? "Reactive Strike"
        : aim
          ? "Hunter’s Aim"
          : twice
            ? attack.ranged
              ? "Hunted Shot"
              : "Flurry of Blows"
            : "Strike";
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [];
        if (s.turn || name !== "Strike")
          ops.push({
            kind: "activity",
            label: name,
            cost,
            attacks: reaction || cost === -1 ? 0 : count,
          });
        ops.push(...first.ops(index, source));
        if (twice) ops.push(...second.ops(index, source));
        run(ops);
      }}
    >
      <div className="actionbrief">
        <b>
          {name} · {costText(cost)}
        </b>
        <small>
          {twice
            ? "Make two attacks. Combine hits against the same target. "
            : ""}
          {attack.ammo && source !== ""
            ? "Spend " +
              count +
              " " +
              (count === 1
                ? attack.ammo.toLowerCase().replace(/s$/, "")
                : attack.ammo.toLowerCase()) +
              " even on a miss · " +
              (s.items[+source].quantity - count) +
              " left"
            : attack.ammo
              ? "Track ammunition separately"
              : attack.damage}
        </small>
      </div>
      {active(s, "Restrained") && (
        <small role="alert">Restrained · escape before making a Strike.</small>
      )}
      {readied && (
        <small>
          Triggered by {s.turn?.ready?.trigger} · uses the attack penalty from
          Ready.
        </small>
      )}
      {first.fields}
      {twice && second.fields}
      {attack.ammo && ammo.length > 0 && (
        <details className="adjust">
          <summary>Change ammunition</summary>
          <div>
            <label>
              Ammunition
              <Select
                name="ammo"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                {ammo.map(({ item, index }) => (
                  <option key={index} value={index}>
                    Spend {count} · {item.label} ({item.quantity} left)
                    {item.location ? " · " + item.location : ""}
                  </option>
                ))}
                <option value="">Track separately</option>
              </Select>
            </label>
          </div>
        </details>
      )}
      {attack.ammo && !ammo.length && (
        <small>
          No matching ammunition in inventory. Check supply before attacking.
        </small>
      )}
      {unavailable(s, cost, name) && (
        <small role="alert">{unavailable(s, cost, name)}</small>
      )}
      <Footer
        title="Review"
        disabled={
          !first.ready ||
          (twice && !second.ready) ||
          !!unavailable(s, cost, name) ||
          !!active(s, "Restrained")
        }
      />
    </form>
  );
}
