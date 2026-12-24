import { isFinisher } from "../../packages/domain/panache.ts";
import {
  animalAttacks,
  rangerPrecision,
  type StrikeOptions,
} from "../../packages/domain/weapon-traits.ts";
import {
  proficiencyChange,
  strikeResult,
} from "../../packages/domain/strike-feats.ts";
import { featFact } from "../../packages/content/feat-facts.ts";
import { featReminder } from "../../packages/domain/feat-rules.ts";
import { hasClass } from "../../packages/domain/dual.ts";
import { injurySources, poisonSpent } from "../../packages/domain/supplies.ts";
import { keenResult } from "../../packages/domain/oils.ts";
import { die } from "../../packages/domain/dice.ts";
import { useVisibility } from "./visibility.tsx";
import { Select } from "./dropdown.tsx";
import { useState } from "react";
import { plus, type Op } from "../../packages/domain/model.ts";
import { explain } from "../../packages/domain/play.ts";
import {
  active,
  costText,
  unavailable,
  extraReactions,
} from "../../packages/domain/turn.ts";
import { strikes, ammoOptions } from "../../packages/domain/strikes.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

type Attack = ReturnType<typeof strikes>[number];
export function useStrike(
  attack: Attack,
  number: number,
  aim: boolean,
  requireAC = false,
  suppressPrecision = false,
  exacting = false,
  adjustment = 0,
  allowSureStrike = true,
  harmless = false,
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
  const roll = useD20(
    attack.attacks[number] + add + adjustment,
    "",
    attack.name + (attack.stratagem ? " · Stratagem" : ""),
    undefined,
    !attack.stratagem
      ? (attack.attackMods.applied.find(
          (x) => x.type === "circumstance" && x.value < 0,
        )?.value ?? 0)
      : undefined,
    !allowSureStrike,
  );
  const visibility = useVisibility(true, roll.sure, aim);
  const [hit, select] = useState(0);
  const [offGuard, setOffGuard] = useState(false);
  const [immune, setImmune] = useState(false);
  const [decline, setDecline] = useState(false);

  const {
    v: { state: s },
  } = useApp();
  const [boost, toggle] = useState(
    !!s.turn && s.turn.attacks === 0 && number === 0,
  );
  const poisons = injurySources(s, attack.name);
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
  const precisionEdge =
    s.progress?.path === "Precision" ||
    s.progress?.origin?.dual?.path === "Precision";
  const precision = precisionEdge ? rangerPrecision(s.build.level, hit) : 0;
  const hasPrecision =
    attack.components.some((x) => x.type === "precision") ||
    attack.offGuard.length > 0 ||
    precisionEdge;
  const noPrecision = suppressPrecision || immune;
  const grade = keenResult(roll.grade, +roll.face, attack.keen);
  const success = grade === "Success" || grade === "Critical success";
  const pressFailure =
    !visibility.failed &&
    exacting &&
    (roll.grade === "Failure" || (success && decline));
  const missed =
    visibility.failed ||
    pressFailure ||
    roll.grade === "Failure" ||
    roll.grade === "Critical failure";
  const glancing =
    !noPrecision &&
    !visibility.failed &&
    grade === "Failure" &&
    attack.finisher === "Confident Finisher";
  const failure = useDice(2 + Math.floor((s.build.level - 1) / 4) + "d6");
  const fraction = s.progress?.feats.some((x) => x.label === "Precise Finisher")
    ? 1
    : 0.5;
  const factor = grade === "Critical success" ? 2 : 1;
  const critical = factor === 2 && !!attack.fatal;
  const components = [
    ...(critical ? attack.criticalComponents : attack.components).filter(
      (x) => !noPrecision || x.type !== "precision",
    ),
    ...(!noPrecision && offGuard ? attack.offGuard : []),
  ];
  const base = components.map((x) => x.amount).join(" + ");
  const dice = useDice(
    base +
      (bonusDamage ? " + " + bonusDamage : "") +
      (!noPrecision && precision ? " + " + precision + "d8" : ""),
  );
  const extra = useDice(attack.criticalDice);
  const deadly = factor === 2 && attack.criticalDice ? extra : undefined;
  const extraLabel = attack.criticalLabel;
  function ops(index: number, ammo: string, shot?: 1 | 2): Op[] {
    const check = visibility.failed
      ? visibility.check!
      : roll.op(attack.name.slice(0, 129) + " Strike");
    if (attack.thrown) check.thrown = index;
    else if (ammo !== "" || attack.reload || attack.capacity)
      check.ammo = {
        strike: index,
        index: ammo !== "" ? +ammo : undefined,
        both: attack.both ? true : undefined,
      };
    return [
      ...(!visibility.failed && visibility.check ? [visibility.check] : []),
      check,
      ...poisonSpent(s, attack.name, visibility.failed ? undefined : grade),
      ...(glancing
        ? failure.ops("Confident Finisher · precision", fraction)
        : []),
      ...(!success || missed || harmless
        ? []
        : dice.ops(attack.name + " damage", factor, shot)),
      ...(!harmless && !missed && dice.value && deadly
        ? deadly.ops(attack.name + " · " + extraLabel, 1, shot)
        : []),
      ...(!harmless && !missed && roll.grade && attack.scatter
        ? [
            {
              kind: "dice",
              label: "Scatter splash · 10 ft.",
              formula: String(attack.scatter),
              faces: [],
            } satisfies Op,
          ]
        : []),
    ];
  }
  const fields = (
    <>
      {poisons.map((e) => (
        <div key={e.label} className="actionbrief">
          {e.label} ·{" "}
          {grade === "Failure"
            ? "Miss. Poison remains."
            : grade === "Critical failure"
              ? "Lost on critical failure."
              : "On piercing or slashing damage, target rolls Fortitude DC " +
                e.sourceDC +
                ". A hit spends the dose."}
        </div>
      ))}
      {visibility.fields}
      {!visibility.waiting && !visibility.failed && (
        <>
          <D20
            roll={roll}
            result={grade}
            previousRoll={attack.stratagem}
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
                (aim ? " · Hunter’s Aim " + plus(add) : "") +
                (adjustment ? " · Activity " + plus(adjustment) : ""),
              attack.attackMods.applied,
              attack.attackMods.suppressed,
            )}
          >
            <small>
              Damage ·{" "}
              {components.map((x) => x.amount + " " + x.type).join(" + ")} ·{" "}
              {explain(
                "Base modifier " + plus(attack.damageBase),
                attack.damageMods.applied,
                attack.damageMods.suppressed,
              )}
            </small>
          </D20>
          {exacting && success && (
            <label className="row">
              <input
                type="checkbox"
                checked={decline}
                onChange={(e) => setDecline(e.target.checked)}
              />
              Apply the failure effect instead of the hit
            </label>
          )}
          {pressFailure ? (
            <b>Exacting Strike · no damage or increase to the attack penalty</b>
          ) : glancing ? (
            <Dice
              dice={failure}
              title={"Precise Strike · " + attack.damageType}
              factor={fraction}
              preset
            />
          ) : (
            missed && <b>Miss · no damage</b>
          )}
          {!harmless && roll.grade && !missed && (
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
              {hasPrecision && !suppressPrecision && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={immune}
                    onChange={(e) => setImmune(e.target.checked)}
                  />
                  Target immune to precision damage
                </label>
              )}
              {!noPrecision && !!attack.offGuard.length && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={offGuard}
                    onChange={(e) => setOffGuard(e.target.checked)}
                  />
                  Off-guard · {attack.sneak ? "Sneak Attack" : ""}
                  {attack.sneak && attack.traits.backstabber ? " and " : ""}
                  {attack.traits.backstabber ? "Backstabber" : ""} +
                  {attack.offGuard.map((x) => x.amount).join(" + ")} precision
                </label>
              )}
              {!noPrecision &&
                precisionEdge &&
                (s.build.level < 17 ? (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={hit === 1}
                      onChange={(e) => select(e.target.checked ? 1 : 0)}
                    />
                    Precision · first hit on hunted prey this round
                  </label>
                ) : (
                  <label>
                    Precision · hit on hunted prey this round
                    <Select
                      value={hit}
                      onChange={(e) => select(+e.target.value)}
                    >
                      <option value={0}>No precision bonus</option>
                      {[1, 2, 3]
                        .filter((i) => rangerPrecision(s.build.level, i))
                        .map((i) => (
                          <option key={i} value={i}>
                            Hit {i} · +{rangerPrecision(s.build.level, i)}d8
                          </option>
                        ))}
                    </Select>
                  </label>
                ))}
              {critical && (
                <small>
                  Fatal · increase the weapon dice before doubling, then add one
                  extra die.
                </small>
              )}
              {factor === 2 && attack.bleed && (
                <small>
                  If the hit deals damage, apply {attack.bleed} persistent bleed
                  separately.
                </small>
              )}
              {factor === 2 && attack.arcaneFists && s.build.level >= 5 && (
                <small>
                  Arcane Fists · use your spell DC for brawling critical
                  specialization.
                </small>
              )}
              {!!attack.venom && (
                <small>
                  Venomous · apply {factor * attack.venom} persistent poison
                  separately.
                </small>
              )}
              {!!attack.scatter && (
                <small>
                  Scatter · {attack.scatter} piercing splash to the target and
                  everyone within 10 ft. Apply once, even on a critical hit.
                </small>
              )}
              {factor === 2 && attack.key === "Seedpod" && (
                <small>
                  Seedpod · target takes a –10 ft. circumstance penalty to Speed
                  until your next turn.
                </small>
              )}
              <Dice
                dice={dice}
                deadly={deadly}
                extraLabel={extraLabel}
                title={"Damage · " + components.map((x) => x.type).join(" + ")}
                factor={factor}
                preset
              />
            </>
          )}
        </>
      )}
    </>
  );
  return {
    ops,
    fields,
    grade: visibility.failed || visibility.waiting ? undefined : grade,
    missedTarget: visibility.failed,
    pressFailure,
    ready:
      visibility.failed ||
      (!visibility.waiting &&
        roll.ready &&
        !(attack.stratagem && roll.first) &&
        (!exacting || !!roll.grade) &&
        (missed || !(dice.value && deadly && !deadly.value))),
  };
}

function Reload({ attack, index }: { attack: Attack; index: number }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [split, chooseSplit] = useState(false);
  const [face, changeFace] = useState("");
  const [rotate, chooseRotate] = useState(attack.rotate);
  const left = attack.reloadLeft ?? (attack.capacity ? 1 : attack.reload!);
  const cost = split || attack.repeating ? 1 : left;
  const remaster = s.build.edition === "Remaster";
  const grabbed = remaster && active(s, "Grabbed");
  const blocked =
    remaster && active(s, "Restrained")
      ? "Restrained prevents reloading."
      : unavailable(s, cost, "Reload");
  const failed = grabbed && face && +face < 5;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run([
          {
            kind: "reload",
            strike: index,
            split,
            rotate: rotate ? true : undefined,
            face: face ? +face : undefined,
          },
        ]);
      }}
    >
      <div className="actionbrief">
        <b>
          Reload {attack.name} · {costText(cost)}
        </b>
        <small>
          {rotate
            ? "Interact · rotate to a loaded barrel without a free hand."
            : attack.repeating
              ? "Interact · " +
                [
                  "Insert the six-shot magazine.",
                  "Retrieve a fresh magazine.",
                  "Remove the spent magazine.",
                ][left - 1] +
                " Requires a free hand. Track spare magazines separately."
              : s.progress?.feats.some((f) => f.label === "Dual-Weapon Reload")
                ? "Interact · Dual-Weapon Reload waives the free hand while holding two one-handed weapons and reloading one."
                : "Interact · Requires a free hand. Check your ammunition. The next Strike spends the round."}
        </small>
      </div>
      {attack.rotate && (
        <label className="row">
          <input
            type="checkbox"
            checked={rotate}
            onChange={(e) => chooseRotate(e.target.checked)}
          />
          Rotate instead of reloading · {attack.shots} loaded
        </label>
      )}
      {left === 2 && !attack.repeating && (
        <label className="row">
          <input
            type="checkbox"
            checked={split}
            onChange={(e) => chooseSplit(e.target.checked)}
          />
          Spend 1 action now and finish later with GM approval
        </label>
      )}
      {blocked ? (
        <small role="alert">{blocked}</small>
      ) : (
        grabbed && (
          <div className="row">
            <label className="grow">
              Grabbed · DC 5 flat check
              <input
                type="number"
                min={1}
                max={20}
                required
                value={face}
                onChange={(e) => changeFace(e.target.value)}
              />
            </label>
            <button type="button" onClick={() => changeFace(String(die(20)))}>
              Roll d20
            </button>
          </div>
        )
      )}
      {!blocked &&
        (failed ? (
          <b>Disrupted. Spend the cost without loading.</b>
        ) : (
          <small>
            {left > cost
              ? (left - cost === 1 ? "1 action" : "2 actions") +
                " will remain to finish reloading."
              : "On success the weapon is ready to fire."}
          </small>
        ))}
      <Footer title="Review" disabled={!!blocked || (!!grabbed && !face)} />
    </form>
  );
}

export function StrikeRoll({ label }: { label: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [, weapon, position, mode] = label.split("/");
  const index = +weapon;
  const feat = mode?.startsWith("feat:") ? mode.slice(5) : undefined;
  const featCost = feat && featFact(feat)?.cost;
  const charge = mode === "charge",
    aim = mode === "aim",
    readied = mode === "ready",
    reaction = mode === "reaction" || readied || featCost === -1,
    vicious = mode === "vicious" || mode === "mauler",
    exacting = mode === "exacting",
    huntedShot = mode === "pair",
    twice = huntedShot || mode === "flurry";
  const [options, setOptions] = useState<StrikeOptions>({
    thrown: aim,
    finisher: feat && isFinisher(feat) ? feat : undefined,
    offGuard: feat === "Parting Shot",
    distance: mode === "reaction" ? 5 : undefined,
    vicious,
  });
  const [hunted, setHunted] = useState(
    mode === "prey" || aim || huntedShot || feat === "Disrupt Prey",
  );
  const attack = strikes(s, hunted, options)[index];
  const cost =
    typeof featCost === "number"
      ? featCost
      : reaction
        ? -1
        : aim || charge || vicious
          ? 2
          : 1;
  const count = twice || attack.both ? 2 : 1;
  const ammo = ammoOptions(s, attack.ammo).filter(
    (x) => x.item.quantity >= count,
  );
  const [selected, setSource] = useState<string>();
  const source =
    selected === "" || ammo.some((x) => String(x.index) === selected)
      ? selected!
      : ammo.length
        ? String(ammo[0].index)
        : "";
  const [loadFirst, chooseLoad] = useState(false);
  const first = useStrike(
    attack,
    +position,
    aim,
    false,
    false,
    exacting,
    proficiencyChange(s, attack, feat ?? ""),
  );
  const outcome = feat ? strikeResult(feat, first.grade) : undefined;
  const secondAttack =
    twice && (attack.stratagem || options.mightyRage)
      ? strikes(s, hunted, { ...options, stratagem: false, mightyRage: false })[
          index
        ]
      : attack;
  const second = useStrike(
    secondAttack,
    Math.min(+position + 1, 2),
    false,
    false,
    false,
    false,
    0,
    first.missedTarget,
  );
  if (attack.reloadLeft || loadFirst || mode === "reload")
    return <Reload attack={attack} index={index} />;
  const name =
    attack.finisher ??
    (feat
      ? feat
      : vicious
        ? mode === "mauler"
          ? "Vicious Swing (Mauler)"
          : "Vicious Swing"
        : exacting
          ? "Exacting Strike"
          : charge
            ? "Sudden Charge"
            : readied
              ? "Readied Strike"
              : reaction
                ? "Reactive Strike"
                : aim
                  ? "Hunter’s Aim"
                  : twice
                    ? huntedShot
                      ? "Hunted Shot"
                      : "Flurry of Blows"
                    : "Strike");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [];
        if (s.turn || name !== "Strike")
          ops.push({
            kind: "activity",
            label: name,
            detail: outcome,
            cost,
            attacks:
              reaction || first.pressFailure ? 0 : twice ? 2 : attack.mapCost,
          });
        ops.push(...first.ops(index, source, huntedShot ? 1 : undefined));
        if (twice)
          ops.push(...second.ops(index, source, huntedShot ? 2 : undefined));
        run(ops);
      }}
    >
      <div className="actionbrief">
        <b>
          {name} ·{" "}
          {extraReactions(s).some((x) => x === name)
            ? "Extra reaction"
            : costText(cost)}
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
      {feat && (
        <p>
          {featReminder(feat)}{" "}
          {feat === "Parting Shot" &&
            "Use off-guard AC, normally 2 lower. Eligible precision damage is included."}
        </p>
      )}
      {!!attack.reload && (
        <small>
          Loaded · Reload for {costText(attack.reload)} after firing.{" "}
          {!reaction && (
            <button type="button" onClick={() => chooseLoad(true)}>
              Load before firing
            </button>
          )}
        </small>
      )}
      {!!attack.capacity && (
        <small>
          {attack.shots} of {attack.capacity} loaded · {attack.shots - count}{" "}
          left after firing{" "}
          {!reaction && !attack.repeating && attack.shots < attack.capacity && (
            <button type="button" onClick={() => chooseLoad(true)}>
              Reload one barrel
            </button>
          )}
        </small>
      )}
      {vicious && (
        <small>
          {attack.mapCost === 1
            ? "Furious Focus · this flourish counts as one attack."
            : "Flourish · counts as two attacks for your next attack penalty."}
        </small>
      )}
      {exacting && (
        <small>
          Press · enter AC or report the result. A failure keeps your current
          attack penalty. A critical failure increases it.
        </small>
      )}
      {attack.ranged &&
        !aim &&
        !huntedShot &&
        (hasClass(s, "Ranger") ||
          s.progress?.feats.some((f) => f.label === "Ranger Dedication")) && (
          <label className="row">
            <input
              type="checkbox"
              checked={hunted}
              onChange={(e) => setHunted(e.target.checked)}
            />
            Attacking hunted prey
          </label>
        )}
      <WeaponOptions
        attack={attack}
        options={options}
        change={(patch) => setOptions({ ...options, ...patch })}
        allowThrow={
          !feat &&
          !aim &&
          !twice &&
          !charge &&
          !vicious &&
          (!reaction || readied)
        }
      />
      {active(s, "Restrained") && (
        <small role="alert">Restrained · escape before making a Strike.</small>
      )}
      {mode === "reaction" && attack.ranged && (
        <small>
          Snap Shot · only against an adjacent target within 5 feet.
        </small>
      )}
      {readied && (
        <small>
          Triggered by {s.turn?.ready?.trigger} · uses the attack penalty from
          Ready.
        </small>
      )}
      {first.fields}
      {outcome && <b className="outcome">{outcome}</b>}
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
      {attack.precise && s.panache && (!mode || mode === "prey") && (
        <label className="row">
          <input
            type="checkbox"
            checked={!!options.finisher}
            onChange={(e) =>
              setOptions({
                ...options,
                finisher: e.target.checked ? "Confident Finisher" : undefined,
              })
            }
          />
          Confident Finisher · spend panache
        </label>
      )}
      {unavailable(s, cost, name) && (
        <small role="alert">{unavailable(s, cost, name)}</small>
      )}
      <Footer
        title="Review"
        disabled={
          (!!options.finisher && !attack.precise) ||
          attack.outOfRange ||
          (mode === "reaction" &&
            attack.ranged &&
            (options.distance ?? 0) > 5) ||
          !first.ready ||
          (twice && !second.ready) ||
          !!unavailable(s, cost, name) ||
          !!active(s, "Restrained")
        }
      />
    </form>
  );
}

function WeaponOptions({
  attack,
  options,
  change,
  allowThrow,
}: {
  attack: Attack;
  options: StrikeOptions;
  change: (patch: StrikeOptions) => void;
  allowThrow: boolean;
}) {
  const {
    v: { state: s },
  } = useApp();
  const t = attack.traits;
  const toggle = (key: keyof StrikeOptions, text: string) => (
    <label className="row">
      <input
        type="checkbox"
        checked={!!options[key]}
        onChange={(e) => change({ [key]: e.target.checked })}
      />
      {text}
    </label>
  );
  return (
    <>
      {attack.canChooseAnimal && (
        <label>
          Animal instinct · use your chosen animal’s attack
          <Select
            value={options.animal ?? ""}
            onChange={(e) => change({ animal: e.target.value })}
          >
            <option value="">Ordinary fist</option>
            {[...animalAttacks.keys()].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </label>
      )}
      {attack.dragonRage && (
        <label>
          Dragon breath damage
          <Select
            value={options.breath ?? ""}
            onChange={(e) => change({ breath: e.target.value })}
          >
            <option value="">Use your dragon’s type</option>
            {["bludgeoning", "poison", "fire", "spirit", "force", "mental"].map(
              (type) => (
                <option key={type}>{type}</option>
              ),
            )}
          </Select>
        </label>
      )}
      {attack.rageType === "spirit" && (
        <small>Spirit Rage · this attack gains ghost touch.</small>
      )}
      {attack.canStrategize &&
        toggle(
          "stratagem",
          "Attack stratagem · use Intelligence and strategic strike",
        )}
      {attack.stratagem && (
        <small>
          Enter the d20 from Devise a Stratagem for your first Strike against
          that target. This fortune roll cannot be rerolled.
        </small>
      )}
      {attack.rageBonus > 0 && (
        <small>
          Rage · +{attack.rageBonus} damage{" "}
          {attack.agile ? "after halving for agile" : ""}
        </small>
      )}
      {attack.againstCaster &&
        toggle(
          "witnessedSpell",
          "I saw this target Cast a Spell in the last hour",
        )}
      {attack.mightyRage &&
        toggle(
          "mightyRage",
          "Quick-Tempered · first Strike on your first turn",
        )}
      {attack.aquatic &&
        toggle(
          "surface",
          "Above the surface · no part of this attack passes through water",
        )}
      {attack.underwater && (
        <small>
          Underwater · half range increments, no fire damage. Check whether your
          weapon can fire.
        </small>
      )}
      {attack.key === "Hybrid jaws" && (
        <small>Beastkin · only available in hybrid form.</small>
      )}
      {attack.arcaneFists && !attack.weapon && (
        <small>Arcane Fists · this unarmed attack is magical.</small>
      )}
      {attack.canThrow &&
        allowThrow &&
        !["Javelin", "Dart"].includes(attack.key) &&
        toggle("thrown", "Throw weapon · " + t.range + " ft.")}
      {attack.thrown && (
        <small>
          Unequip on release, even on a miss. Retrieve and equip it before
          throwing again.
        </small>
      )}
      {attack.doubleBarrel &&
        attack.shots === 2 &&
        toggle("both", "Fire both barrels · one Strike, two rounds")}
      {t.twoHand && toggle("twoHands", "Wielding in two hands · d" + t.twoHand)}
      {t.fatalAim &&
        toggle("twoHands", "Wielding in two hands · fatal d" + t.fatalAim)}
      {t.fatalAim && (
        <small>
          Interact to change grip. When firing underarm, keep the other hand
          clear.
        </small>
      )}
      {t.jousting &&
        toggle("mountedGrip", "Mounted and wielding in one hand · d6")}
      {t.jousting &&
        toggle(
          "joust",
          "Mounted · moved at least 10 ft. on the preceding action",
        )}
      {t.reach && <small>Reach · extend melee reach by 5 ft.</small>}
      {t.kickback &&
        s.progress!.attributes.Str < 2 &&
        toggle("supported", "Stabilized · ignore kickback penalty")}
      {t.concussive && (
        <small>
          Concussive · use the weaker resistance or immunity to piercing or
          bludgeoning.
        </small>
      )}
      {attack.range && (
        <>
          <label>
            Target distance (ft.)
            <input
              type="number"
              min={0}
              inputMode="numeric"
              placeholder="Optional"
              value={options.distance ?? ""}
              onChange={(e) =>
                change({
                  distance: e.target.value === "" ? undefined : +e.target.value,
                })
              }
            />
          </label>
          <small>
            {attack.range} ft. per increment · {attack.range * 6} ft. maximum
            {attack.increment &&
              !attack.outOfRange &&
              " · Increment " + attack.increment}
            {t.volley &&
              !active(s, "Point Blank Stance") &&
              " · Volley −2 within " + t.volley + " ft."}
            {active(s, "Point Blank Stance") &&
              attack.weapon &&
              (t.volley
                ? " · Point Blank Stance cancels volley"
                : " · Enter distance for Point Blank Stance")}
          </small>
          {attack.outOfRange && (
            <small role="alert">
              Out of range · choose a target within six increments.
            </small>
          )}
        </>
      )}
      {t.sweep &&
        toggle(
          "sweep",
          "Sweep · attacked another target with this weapon this turn",
        )}
      {t.backswing &&
        toggle(
          "backswing",
          "Backswing · first attack with this weapon after missing with it this turn",
        )}
      {t.forceful && (
        <label>
          Forceful · prior attacks this turn with this weapon
          <Select
            value={options.priorAttacks ?? 0}
            onChange={(e) => change({ priorAttacks: +e.target.value })}
          >
            <option value={0}>None</option>
            <option value={1}>One</option>
            <option value={2}>Two or more</option>
          </Select>
        </label>
      )}
      <details className="adjust">
        <summary>Damage type and lethality</summary>
        <div>
          {t.versatile && (
            <label>
              {attack.key === "Hand cannon"
                ? "Modular · configured damage"
                : "Versatile · damage type"}
              <Select
                value={options.alternate ?? attack.damageType}
                onChange={(e) => change({ alternate: e.target.value })}
              >
                {[attack.damageType, ...t.versatile].map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </Select>
            </label>
          )}
          {toggle(
            "switchLethality",
            attack.nonlethal
              ? "Make a lethal attack"
              : "Make a nonlethal attack",
          )}
        </div>
      </details>
    </>
  );
}
