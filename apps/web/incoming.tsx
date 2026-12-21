import { Select, SuggestInput } from "./dropdown.tsx";
import { useState } from "react";
import { conditions } from "../../packages/content/play.ts";
import { bySpellName, spellList } from "../../packages/content/spells.ts";
import {
  saves,
  spellGuide,
  type Defense,
  type SpellGuide,
} from "../../packages/content/guidance.ts";
import { degreeFromTotal, type Degree } from "../../packages/domain/dice.ts";
import { effectInfo, stats } from "../../packages/domain/engine.ts";
import {
  actionList,
  shieldHardness,
  incomingCheck,
  incomingDamage,
  mitigation,
  resolveSave,
  saveBenefit,
  selfEffect,
} from "../../packages/domain/play.ts";
import { sheetProfile } from "../../packages/domain/profile.ts";
import { active, unavailable } from "../../packages/domain/turn.ts";
import { type Op } from "../../packages/domain/model.ts";
import { D20, ResultChoice, SpellVariant, useD20, useDice } from "./rolls.tsx";
import { Footer, Num, str, num, useApp } from "./shared.tsx";

export function Incoming({ initial = "" }: { initial?: string }) {
  const [name, setName] = useState(initial);
  const spell = bySpellName.get(name.trim().toLowerCase());
  const min = spell?.rank || 1;
  const [rank, setRank] = useState(min);
  const [actions, setActions] = useState(2);
  const [custom, setCustom] = useState(false);
  const [variant, setVariant] = useState<string>();
  const guide = custom ? undefined : spellGuide(name, rank, actions, variant);
  const weapon = name.trim().toLowerCase() === "weapon attack";
  function select(value: string) {
    setName(value);
    setVariant(undefined);
    setRank(bySpellName.get(value.trim().toLowerCase())?.rank || 1);
    if (
      !value.trim() ||
      spellGuide(value, 1) ||
      value.trim().toLowerCase() === "weapon attack"
    )
      setCustom(false);
    setActions(2);
  }
  return (
    <>
      <div className="incomingsearch">
        <label className="grow">
          Spell or effect
          <SuggestInput
            choices={spellList.map((x) => x.label)}
            value={name}
            placeholder="Type the name your GM gave you"
            maxLength={120}
            onValue={select}
          />
        </label>
        {spell && !custom && min < 10 && (
          <label>
            Rank
            <Select value={rank} onChange={(e) => setRank(+e.target.value)}>
              {Array.from({ length: 11 - min }, (_, i) => (
                <option key={i}>{i + min}</option>
              ))}
            </Select>
          </label>
        )}
        {guide?.variable && (
          <label>
            Actions
            <Select
              value={actions}
              onChange={(e) => setActions(+e.target.value)}
            >
              {guide.variable.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </Select>
          </label>
        )}
      </div>
      {guide && (
        <SpellVariant name={name} value={variant} change={setVariant} />
      )}
      {guide || weapon || custom ? (
        <Resolve
          key={custom ? "custom" : [name, rank, actions, variant].join("/")}
          name={spell?.label || name.trim() || "Custom effect"}
          variant={variant}
          guide={guide}
          weapon={weapon}
          rank={rank}
        />
      ) : (
        <>
          <small>
            {name.trim()
              ? "Choose a matching spell above, or use the GM’s instructions for a custom effect."
              : "Choose a spell to see your defense and what to roll. For a weapon attack, compare the attacker’s roll with your AC."}
          </small>
          <div className="wrap">
            <button type="button" onClick={() => select("Weapon attack")}>
              Weapon attack
            </button>
            <button type="button" onClick={() => setCustom(true)}>
              Custom effect
            </button>
          </div>
        </>
      )}
    </>
  );
}

function Resolve({
  name,
  variant,
  guide,
  weapon,
  rank,
}: {
  name: string;
  variant?: string;
  guide?: SpellGuide;
  weapon: boolean;
  rank: number;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const p = sheetProfile(s);
  const [manualDefense, choose] = useState<Defense>("None");
  const defense = guide?.defense ?? (weapon ? "AC" : manualDefense);
  const [isBasic, toggle] = useState(false);
  const basic = guide ? guide.basic : isBasic;
  const [traits, setTraits] = useState(guide?.traits ?? "");
  const [type, setType] = useState(guide?.type ?? "");
  const [reaction, react] = useState("");
  const [applyBenefit, allow] = useState(true);
  const [attack, setAttack] = useState<Degree>();
  const [total, setTotal] = useState("");
  const [natural, setNatural] = useState(0);
  const [amount, setAmount] = useState("");
  const [block, setBlock] = useState("");
  const [ignore, setIgnore] = useState(false);
  const [manual, setManual] = useState(false);
  const [scaledFor, setScaledFor] = useState<Degree>();
  const [extraDamage, addDamage] = useState(false);
  const healing = !!guide?.healing;
  const dice = useDice(guide?.damage ?? guide?.healing ?? "");
  const info = incomingCheck(s, defense, traits, reaction);
  const roll = useD20(info.total, "", defense);
  const save = defense !== "AC" && defense !== "None";
  const bonus = saveBenefit(s, defense, traits);
  const incapacitation =
    !!guide && /\bincapacitation\b/i.test(traits) && s.build.level > rank * 2;
  const suggested = mitigation(s, type, traits);
  const [resist, setResist] = useState<string>();
  const [weak, setWeak] = useState<string>();
  const [immuneChoice, setImmune] = useState<boolean>();
  const [effectChoice, setEffect] = useState<boolean>();
  const immune =
    immuneChoice ??
    (!!suggested.immune && suggested.immune === type.trim().toLowerCase());
  const skip =
    effectChoice ??
    (!!suggested.immune && suggested.immune !== type.trim().toLowerCase());
  const resistance = resist ?? String(suggested.resistance);
  const weakness = weak ?? String(suggested.weakness);
  const ac = stats(s, "AC");
  const dodge =
    reaction === "Nimble Dodge"
      ? Math.max(
          0,
          2 -
            (ac.applied.find((x) => x.type === "circumstance" && x.value > 0)
              ?.value ?? 0),
        )
      : 0;
  const armor = ac.total === null ? null : ac.total + dodge;
  const grade = save
    ? roll.grade
    : defense === "AC"
      ? total !== "" && armor !== null
        ? degreeFromTotal(+total, armor, natural)
        : attack
      : undefined;
  const { outcome, factor } = resolveSave(
    defense,
    !!basic,
    grade,
    applyBenefit ? bonus : undefined,
    applyBenefit && incapacitation,
    guide,
  );
  const ready = defense === "None" || !!grade;
  const effects = (outcome ? (guide?.effects?.(outcome) ?? []) : [])
    .map((x) => ({
      ...x,
      value:
        x.value -
        Number(x.label === "Frightened" && bonus === "Bravery" && applyBenefit),
    }))
    .filter((x) => x.value > 0);
  const buff =
    guide?.defense === "None" ? selfEffect(s, name, rank) : undefined;
  const showDamage =
    !skip &&
    ready &&
    !!factor &&
    !healing &&
    (!!guide?.damage || !guide || extraDamage);
  const needsAmount =
    (showDamage && (!!guide?.damage || weapon || extraDamage)) ||
    (healing && !skip);
  const raw = amount !== "" ? Number(amount) : dice.value?.total;
  const resolved = !!grade && scaledFor === grade && amount !== "";
  const actualFactor = resolved ? 1 : factor;
  const magic = active(s, "Shield spell");
  const raised = active(s, "Raised shield");
  const reactions = actionList(s).filter((a) => a.cost === -1);
  const canReact = !unavailable(s, -1);
  const has = (label: string) =>
    canReact && reactions.some((a) => a.name === label);
  const before =
    save && guide && has("Call on Ancient Blood")
      ? "Call on Ancient Blood"
      : defense === "AC" && has("Nimble Dodge")
        ? "Nimble Dodge"
        : undefined;
  const after =
    showDamage &&
    !immune &&
    canReact &&
    (!reaction || reaction !== before) &&
    (magic || (has("Shield Block") && raised && weapon));
  const magicBlock = after && reaction === "Shield spell";
  const physicalBlock = after && reaction === "Shield Block";
  const spending =
    !skip &&
    (magicBlock ||
      physicalBlock ||
      reaction === before ||
      reaction === "Other") &&
    reaction;
  const shieldValue = shieldHardness(s);
  const hardness =
    magicBlock && magic
      ? magic.value
      : physicalBlock
        ? (shieldValue ?? Number(block))
        : spending === "Other"
          ? Number(block)
          : 0;
  const damage = incomingDamage(
    showDamage ? (raw ?? 0) : 0,
    actualFactor,
    immune,
    +weakness,
    +resistance,
    hardness,
  );
  const pending =
    !skip &&
    (!ready ||
      (needsAmount && (raw === undefined || raw < 0) && !immune) ||
      ((magicBlock || physicalBlock) && !damage.mitigated) ||
      (!guide && defense === "None" && !raw && !manual && !spending));
  const factorLabel =
    factor === 2
      ? "Double damage"
      : factor === 0.5
        ? "Half damage"
        : factor === 0
          ? "No damage"
          : "Full damage";
  const attackHit =
    grade === "Critical success"
      ? "Critical hit"
      : grade === "Success"
        ? "Hit"
        : "Miss";

  const consequence = (showDamage || guide?.damage || weapon) && !immune;
  const result =
    (grade !== outcome ? "Adjusted to " : "") +
    (defense === "AC" ? attackHit : outcome) +
    (consequence ? " · " + factorLabel : "");
  const hasAmount = raw !== undefined && raw >= 0;
  const hpAfter = Math.max(0, s.hp - Math.max(0, damage.final - s.temp));
  const heal = healing && raw && raw > 0 && !skip ? raw : 0;
  const tags = [
    p.resistances && "Resistance " + p.resistances,
    p.weaknesses && "Weakness " + p.weaknesses,
    p.immunities && "Immunity " + p.immunities,
  ]
    .filter(Boolean)
    .join(" · ");
  function submit(form: HTMLFormElement) {
    if (pending) return;
    const f = new FormData(form);
    const ops: Op[] = [];
    if (save && !skip) ops.push(roll.op(name + " · " + defense));
    if (!skip && amount === "" && (showDamage || healing))
      ops.push(...dice.ops(healing ? "Healing" : "Incoming damage"));
    const detail = [
      guide && "Rank " + rank,
      variant,
      skip ? "Immune to effect" : outcome,
      !skip && total !== "" && defense === "AC" && total + " vs AC " + armor,
      !skip && save && applyBenefit && bonus,
      !skip && incapacitation && applyBenefit && "Incapacitation",
      showDamage &&
        hasAmount &&
        raw +
          " " +
          type +
          " × " +
          actualFactor +
          " → " +
          damage.scaled +
          (immune
            ? " · Immune"
            : " · Weakness " +
              weakness +
              " · Resistance " +
              resistance +
              " · Block " +
              hardness) +
          " → " +
          damage.final +
          " damage",
      spending,
    ]
      .filter(Boolean)
      .join(" · ");
    ops.push({
      kind: "activity",
      cost: spending ? -1 : 0,
      timing: spending ? undefined : "Automatic",
      label: ("Incoming · " + name).slice(0, 140),
      detail,
    });
    if (magicBlock)
      ops.push(
        { kind: "condition", label: "Shield spell", value: 0, seconds: 0 },
        { kind: "condition", label: "Shield cooldown", value: 1, seconds: 600 },
      );
    if (damage.final) ops.push({ kind: "damage", amount: damage.final });
    if (heal && s.hp < s.build.maxHP) ops.push({ kind: "heal", amount: heal });
    if (!skip && !ignore)
      for (const x of [...effects, ...(buff ? [buff] : [])]) {
        const current = active(s, x.label);
        if (
          !current ||
          current.value < x.value ||
          (current.value === x.value &&
            current.until !== null &&
            (!x.seconds || current.until < s.time + x.seconds))
        )
          ops.push({ kind: "condition", ...x });
      }
    if (manual && !skip) {
      const label = str(f, "condition"),
        value = num(f, "value"),
        seconds = num(f, "seconds");
      const duplicate = ops.findIndex(
        (x) =>
          x.kind === "condition" &&
          x.label.toLowerCase() === label.toLowerCase(),
      );
      if (duplicate !== -1) ops.splice(duplicate, 1);
      const old = active(s, label);
      if (
        !old ||
        old.value !== value ||
        old.until !== (seconds ? s.time + seconds : null)
      )
        ops.push({ kind: "condition", label, value, seconds });
    }
    run(ops);
  }
  return (
    <form
      className="threat"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      {!guide && !weapon && (
        <>
          <label>
            What did the GM call for?
            <Select
              value={defense}
              onChange={(e) => {
                choose(e.target.value as Defense);
                roll.changeFace("");
                roll.setDC("");
                toggle(false);
                react("");
                setAttack(undefined);
                setTotal("");
              }}
            >
              <option value="None">Damage or condition only</option>
              {saves.map((x) => (
                <option key={x} value={x}>
                  {x} save
                </option>
              ))}
              <option value="AC">Attack against my AC</option>
            </Select>
          </label>
          {save && (
            <label className="row">
              <input
                type="checkbox"
                checked={isBasic}
                onChange={(e) => toggle(e.target.checked)}
              />
              Basic save for damage
            </label>
          )}
        </>
      )}
      {guide && (
        <div className="rulehint">
          {guide.damage && (
            <b>
              {guide.damage} {type} damage.{" "}
            </b>
          )}
          {save
            ? "Enter the caster’s DC if known. Roll here or type the number on your die."
            : defense === "AC"
              ? "Use the attacker’s total or the outcome from your GM."
              : guide.hint}
        </div>
      )}
      {suggested.immune && (
        <small>
          Immunity to {suggested.immune} from your sheet. Check its scope in
          Adjustments.
        </small>
      )}
      {before && !skip && (
        <label className="row">
          <input
            type="checkbox"
            checked={reaction === before}
            onChange={(e) => {
              react(e.target.checked ? before : "");
              roll.changeFace("");
            }}
          />
          {before} · spend your reaction for{" "}
          {save
            ? "+1 to saves against magic"
            : "+2 AC against a visible attacker"}
        </label>
      )}
      {!skip && save && (
        <>
          {incapacitation && applyBenefit && (
            <small>
              Incapacitation · your level exceeds twice the spell rank. Improve
              the save one degree.
            </small>
          )}
          {bonus && applyBenefit && (
            <small>
              {bonus} improves a successful save to a critical success
              {bonus === "Bravery" ? " and reduces frightened by 1" : ""}.
            </small>
          )}
          <D20
            title={(basic ? "Basic " : "") + defense + " save"}
            explanation={info.explanation}
            roll={roll}
            dcLabel="Save DC"
            report="save"
            result={result}
          />
        </>
      )}
      {!skip && defense === "AC" && (
        <div className="rollbox">
          <b>
            Your AC {armor ?? "unknown"}
            {dodge > 0 && " · Nimble Dodge +" + dodge}
          </b>
          {armor !== null && (
            <label>
              Attacker’s total
              <input
                type="number"
                value={total}
                placeholder="Including their bonus"
                onChange={(e) => {
                  setTotal(e.target.value);
                  setAttack(undefined);
                  setNatural(0);
                }}
              />
            </label>
          )}
          {!total ? (
            <ResultChoice kind="attack" value={attack} change={setAttack} />
          ) : (
            <details className="adjust">
              <summary>Natural 1 or 20</summary>
              <div>
                <label>
                  Attacker’s die
                  <Select
                    value={natural}
                    onChange={(e) => setNatural(+e.target.value)}
                  >
                    <option value="0">Neither</option>
                    <option value="1">Natural 1</option>
                    <option value="20">Natural 20</option>
                  </Select>
                </label>
              </div>
            </details>
          )}
        </div>
      )}
      {skip ? (
        <b>Immune to this effect</b>
      ) : (
        ready && (
          <>
            {defense === "AC" && <b className="outcome">{result}</b>}
            {guide &&
              (guide.reminder ||
                guide.atTable ||
                (!guide.effects && !guide.damage)) &&
              defense !== "None" && <small>{guide.hint}</small>}
            {showDamage && !guide && (
              <label>
                Damage type
                <input
                  maxLength={50}
                  value={type}
                  placeholder="If known"
                  onChange={(e) => {
                    setType(e.target.value);
                    setResist(undefined);
                    setWeak(undefined);
                    setImmune(undefined);
                  }}
                />
              </label>
            )}
            {(showDamage || healing) && !immune && (
              <div className="rollbox">
                <div className="row">
                  <label className="grow">
                    {healing
                      ? "Healing from the GM"
                      : actualFactor === 2
                        ? "Damage before doubling"
                        : actualFactor === 0.5
                          ? "Damage before halving"
                          : "Damage from the GM"}
                    <input
                      type="number"
                      name="incomingDamage"
                      min={0}
                      max={49999}
                      value={amount}
                      placeholder={
                        dice.value ? String(dice.value.total) : "Enter total"
                      }
                      onChange={(e) => setAmount(e.target.value)}
                    />
                  </label>
                  {dice.formula && (
                    <button
                      type="button"
                      onClick={() => {
                        setAmount("");
                        setScaledFor(undefined);
                        dice.generate();
                      }}
                    >
                      Roll {dice.formula}
                    </button>
                  )}
                </div>
                {dice.value && amount === "" && (
                  <small>
                    {dice.value.formula}{" "}
                    {dice.value.faces.length > 0 &&
                      "· [" + dice.value.faces.join(", ") + "]"}{" "}
                    · total {dice.value.total}
                  </small>
                )}
                {dice.error && <small role="alert">{dice.error}</small>}
                {showDamage && amount !== "" && factor !== 1 && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={resolved}
                      onChange={(e) =>
                        setScaledFor(e.target.checked ? grade : undefined)
                      }
                    />
                    GM already {factor === 2 ? "doubled" : "halved"} the damage
                  </label>
                )}
              </div>
            )}
            {after && (damage.mitigated > 0 || magicBlock || physicalBlock) && (
              <>
                {magic && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!magicBlock}
                      onChange={(e) =>
                        react(e.target.checked ? "Shield spell" : "")
                      }
                    />
                    Block up to {magic.value} with Shield · spends your reaction
                    and starts a 10-minute cooldown
                  </label>
                )}
                {raised && weapon && has("Shield Block") && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={!!physicalBlock}
                      onChange={(e) =>
                        react(e.target.checked ? "Shield Block" : "")
                      }
                    />
                    Shield Block
                    {shieldValue ? " · Hardness " + shieldValue : ""} · spend
                    your reaction against a physical attack
                  </label>
                )}
              </>
            )}
            {physicalBlock && shieldValue && (
              <small>
                Record {damage.final} damage to the shield separately.
              </small>
            )}
            {((physicalBlock && !shieldValue) || spending === "Other") && (
              <label>
                {physicalBlock ? "Shield Hardness" : "Damage prevented"}
                <input
                  type="number"
                  min={0}
                  max={9999}
                  required={!!physicalBlock}
                  value={block}
                  onChange={(e) => setBlock(e.target.value)}
                />
                {physicalBlock && (
                  <small>Record damage to the shield separately.</small>
                )}
              </label>
            )}
            {showDamage && (hasAmount || immune) && (
              <div className="resolution" aria-live="polite">
                <b>
                  {damage.final} damage · HP {s.hp} → {hpAfter}
                </b>
                <small>
                  {immune
                    ? "Immune to " + type
                    : [
                        actualFactor !== 1 &&
                          raw + " × " + actualFactor + " = " + damage.scaled,
                        +weakness > 0 && "Weakness +" + weakness,
                        +resistance > 0 && "Resistance −" + resistance,
                        hardness > 0 &&
                          "Blocked " + (damage.mitigated - damage.final),
                        s.temp > 0 &&
                          "Temp HP absorbs " + Math.min(s.temp, damage.final),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                </small>
              </div>
            )}
            {healing && hasAmount && (
              <b>
                HP {s.hp} → {Math.min(s.build.maxHP, s.hp + heal)}
              </b>
            )}
            {!ignore &&
              [...effects, ...(buff ? [buff] : [])].map((x) => (
                <div key={x.label} className="resolution">
                  <b>
                    Apply {x.label} {x.value}
                    {x.seconds > 0
                      ? " · " +
                        (x.seconds === 6
                          ? "1 round"
                          : x.seconds % 60
                            ? x.seconds + " seconds"
                            : x.seconds / 60 + " min")
                      : ""}
                  </b>
                  <small>
                    {effectInfo(x.label, x.value, s.build.edition)}
                    {active(s, x.label) && " Keep the stronger effect."}
                  </small>
                </div>
              ))}
            {guide?.effects &&
              !guide.reminder &&
              !effects.length &&
              !guide.damage && <small>No condition applies.</small>}
            {guide?.atTable && !guide.damage && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={extraDamage}
                  onChange={(e) => addDamage(e.target.checked)}
                />
                Include damage from the GM
              </label>
            )}
            {(!guide || guide.atTable) && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={manual}
                  onChange={(e) => setManual(e.target.checked)}
                />
                Add a condition
              </label>
            )}
          </>
        )
      )}
      <details className="adjust">
        <summary>Adjustments & rules</summary>
        <div>
          {guide && (
            <a
              className="rulesource"
              target="_blank"
              rel="noreferrer"
              href={
                guide.source ??
                "https://2e.aonprd.com/Search.aspx?q=" +
                  encodeURIComponent(name)
              }
            >
              Read {name} on Archives of Nethys ↗
            </a>
          )}
          {guide && defense !== "None" && <small>{guide.hint}</small>}
          {tags && <small>{tags}</small>}
          <label>
            Effect traits
            <input
              value={traits}
              maxLength={120}
              placeholder="fear, mental"
              onChange={(e) => setTraits(e.target.value)}
            />
          </label>
          {(bonus || incapacitation) && (
            <label className="row">
              <input
                type="checkbox"
                checked={applyBenefit}
                onChange={(e) => allow(e.target.checked)}
              />
              Use automatic save benefits
            </label>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={skip}
              onChange={(e) => {
                setEffect(e.target.checked);
                react("");
              }}
            />
            Immune to entire effect
          </label>
          {showDamage && (
            <>
              {guide && (
                <label>
                  Damage type
                  <input
                    value={type}
                    maxLength={50}
                    onChange={(e) => {
                      setType(e.target.value);
                      setResist(undefined);
                      setWeak(undefined);
                      setImmune(undefined);
                    }}
                  />
                </label>
              )}
              <div className="pair">
                <label>
                  Weakness
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={weakness}
                    onChange={(e) => setWeak(e.target.value)}
                  />
                </label>
                <label>
                  Resistance
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={resistance}
                    onChange={(e) => setResist(e.target.value)}
                  />
                </label>
              </div>
              <label className="row">
                <input
                  type="checkbox"
                  checked={immune}
                  onChange={(e) => setImmune(e.target.checked)}
                />
                Immune to this damage
              </label>
            </>
          )}
          {(showDamage || healing) && (
            <label>
              {healing ? "Healing dice" : "Damage dice"}
              <input
                value={dice.formula}
                maxLength={140}
                onChange={(e) => dice.change(e.target.value)}
              />
            </label>
          )}
          {canReact && !skip && (
            <label className="row">
              <input
                type="checkbox"
                checked={reaction === "Other"}
                onChange={(e) => react(e.target.checked ? "Other" : "")}
              />
              Spend my reaction for another effect
            </label>
          )}
          {(effects.length > 0 || buff) && (
            <label className="row">
              <input
                type="checkbox"
                checked={ignore}
                onChange={(e) => setIgnore(e.target.checked)}
              />
              Skip suggested conditions
            </label>
          )}
          {guide && !guide.atTable && !skip && (
            <label className="row">
              <input
                type="checkbox"
                checked={manual}
                onChange={(e) => setManual(e.target.checked)}
              />
              Add a condition manually
            </label>
          )}
        </div>
      </details>
      {!skip && manual && (
        <>
          <label>
            Condition
            <SuggestInput
              name="condition"
              required
              choices={Array.from(conditions.keys())}
              maxLength={140}
            />
          </label>
          <div className="pair">
            <Num title="Value" name="value" value={1} min={1} />
            <Num title="Seconds · 0 until removed" name="seconds" value={0} />
          </div>
        </>
      )}
      <Footer title="Review" disabled={pending} />
    </form>
  );
}
