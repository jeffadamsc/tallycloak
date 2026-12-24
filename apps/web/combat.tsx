import { useEffect, useState } from "react";
import { RuleInstead } from "./gm-ruling.tsx";
import {
  castCheck,
  targetingCheck,
} from "../../packages/domain/creature-rules.ts";
import {
  channel,
  channelHeals,
  combatSpell,
  minimumRank,
  spellChoices,
  spellTargetCount,
} from "../../packages/domain/battle-magic.ts";
import {
  adjustCombatant,
  type Battle,
  type Combatant,
  type PendingAction,
} from "../../packages/domain/battle.ts";
import { hazard } from "../../packages/domain/battle-damage.ts";
import {
  blockAttack,
  canAct,
  canBlock,
  cardAction,
  checkModifiers,
  comboOptions,
  combineStrike,
  combatEffect,
  combatKinds,
  declareAction,
  describeRoll,
  disruptsManipulation,
  interrupt,
  isAttack,
  mountOf,
  perception,
  overrideResult,
  present,
  pairedStrike,
  previewResult,
  priorAttacks,
  responders,
  resolveAction,
  specialMovement,
  usesSpent,
  triggerOptions,
  type ActionInput,
  type CombatAction,
  type Target,
} from "../../packages/domain/combat.ts";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { canReact } from "../../packages/domain/initiative.ts";
import { Card, Field, Num, num, str } from "./shared.tsx";
import { StatWarning, healthText, armorText } from "./combat-stats.tsx";

type Mode = Parameters<typeof interrupt>[1]["mode"];
type Controls = {
  b: Battle;
  run: (reason: string, change: () => Battle) => void;
};
type Acting = Controls & {
  f: Combatant;
  mode?: Mode;
  at?: PendingAction["at"];
};
const optional = (v: FormData, k: string) =>
  str(v, k) === "" ? undefined : num(v, k);

function choices(f: Combatant, mode: Mode | undefined, mounted: boolean) {
  const actions = f.abilities
    .map((_, i) => cardAction(f, i))
    .filter((a) => {
      if (mode === "Reaction") return a.cost === "reaction";
      if (mode === "Ready") return a.cost === 1 || (a.cost === 0 && !a.trigger);
      if (mode === "Free action") return a.cost === 0;
      return a.cost !== "reaction" && (a.cost > 0 || !a.trigger);
    });
  const defaults: CombatAction[] = [
    { name: "Strike", kind: "Strike", cost: 1, effect: "", reach: 5 },
    { name: "Stride", kind: "Move", cost: 1, effect: "Move up to your Speed." },
    ...specialMovement.map((name) => ({
      name,
      kind: "Move" as const,
      cost: 1 as const,
      effect:
        "Check the applicable Speed, terrain and any required check. Enter the permitted distance for this action.",
    })),
    { name: "Stand", kind: "Move", cost: 1, effect: "Stand up from prone." },
    {
      name: "Crawl",
      kind: "Move",
      cost: 1,
      effect: "Move 5 feet while prone. Requires Speed 10 feet or more.",
    },
    {
      name: "Step",
      kind: "Move",
      cost: 1,
      effect: "Move 5 feet without triggering reactions to movement.",
    },
    {
      name: "Spell attack",
      kind: "Spell attack",
      cost: 2,
      effect: "",
      range: 30,
    },
    {
      name: "Spell or ability · save",
      kind: "Save",
      cost: 2,
      effect: "",
      save: "Reflex",
      basic: true,
    },
    { name: "Skill check", kind: "Skill", cost: 1, effect: "" },
    { name: "Healing", kind: "Healing", cost: 2, effect: "" },
    { name: "Damage", kind: "Damage", cost: 0, effect: "" },
    { name: "Special ability", kind: "Special", cost: 1, effect: "" },
    ...[...f.skills, { name: "Perception", modifier: f.perception }].map(
      (s) => ({
        kind: "Skill" as const,
        name: s.name,
        skill: s.name,
        cost: 1 as const,
        attack: s.modifier,
        effect: "",
      }),
    ),
  ];
  for (const a of defaults) {
    if (mounted && a.kind === "Move") continue;
    if (f.bond === "Familiar" && isAttack(a)) continue;
    if (mode === "Reaction") a.cost = "reaction";
    else if (mode === "Free action") a.cost = 0;
    else if (mode === "Ready") a.cost = 1;
    actions.push(a);
  }
  if (mounted && !mode)
    actions.push({
      name: "Dismount",
      kind: "Move",
      cost: 1,
      effect: "Move to an adjacent space. Your mount remains your companion.",
    });
  if (f.bond === "Familiar") return actions.filter((a) => !isAttack(a));
  return actions;
}

function Resources({ b, run, f }: Acting) {
  return (
    <details>
      <summary>Ammunition {f.ammo ?? "untracked"} · limited uses</summary>
      <form
        key={JSON.stringify([f.ammo, f.spent])}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const spent = f.abilities.map((a, i) =>
            a.uses ? num(data, "spent" + i) : 0,
          );
          run("Adjust combat resources", () =>
            adjustCombatant(
              b,
              f.id,
              { ammo: optional(data, "ammo"), spent },
              str(data, "reason"),
            ),
          );
        }}
      >
        <div className="gm-fields">
          <Num
            title="Ammunition left (blank to stop tracking)"
            name="ammo"
            value={f.ammo}
            required={false}
          />
          {f.abilities.map(
            (a, i) =>
              a.uses && (
                <Num
                  key={i}
                  title={
                    a.pool
                      ? a.name +
                        " uses spent · " +
                        a.pool +
                        " total " +
                        usesSpent(f, i) +
                        "/" +
                        a.uses
                      : a.name + " uses spent of " + a.uses
                  }
                  name={"spent" + i}
                  max={a.uses}
                  value={f.spent[i] ?? 0}
                />
              ),
          )}
          <Field title="Reason for adjustment" name="reason" />
          <button>Update resources</button>
        </div>
      </form>
    </details>
  );
}

function TargetFields({
  b,
  f,
  t,
  a,
  distance,
  prior,
  mounted,
  prefix,
}: {
  b: Battle;
  f: Combatant;
  t: Combatant;
  a: CombatAction;
  distance: number;
  prior: number;
  mounted: boolean;
  prefix: string;
}) {
  const [feet, setFeet] = useState<number>();
  const [cover, setCover] = useState(0);
  const [flank, setFlank] = useState(false);
  const [adjustment, adjust] = useState(0);
  const [concealed, hide] = useState(false);
  const [throughWater, submerge] = useState(false);
  const { seen, unseen } = perception(b, f, t);
  const flat = a.area ? 0 : targetingCheck(f, t, seen, concealed);
  const check =
    !channelHeals(a, t) &&
    (isAttack(a) || a.kind === "Save" || a.kind === "Skill");
  const ac = a.kind === "Strike" || a.kind === "Spell attack";
  const area = a.kind === "Save" && a.save === "Reflex" && a.area;
  const option: Target = {
    id: t.id,
    distance: feet ?? distance,
    cover: ac || area ? cover : 0,
    flank: a.kind === "Strike" && !a.range && flank,
    adjustment,
    throughWater,
    unseen,
  };
  let hint = "";
  try {
    const m = checkModifiers(f, t, a, option, prior, mounted);
    if (check)
      hint = [
        "d20 " + (m.bonus >= 0 ? "+" : "") + m.bonus + " vs DC " + m.dc,
        m.penalty && "MAP −" + m.penalty,
        m.rangePenalty && "Range −" + m.rangePenalty,
        m.waterPenalty && "Water −2",
        unseen && "Unseen attacker",
        mounted && a.save === "Reflex" && "Mounted −2",
      ]
        .filter(Boolean)
        .join(" · ");
  } catch (error) {
    hint = (error as Error).message;
  }
  return (
    <>
      {!a.area && (spellTargetCount(a) ?? 1) > 1 && (
        <label>
          Distance to {t.name} (ft)
          <input
            name={prefix + "distance"}
            type="number"
            min={0}
            max={99999}
            placeholder={String(distance)}
            onChange={(e) =>
              setFeet(e.target.value ? +e.target.value : undefined)
            }
          />
        </label>
      )}
      {a.spell === "Disintegrate" && (
        <Num
          title="Fortitude d20 on hit (blank to roll)"
          name={prefix + "saveFace"}
          min={1}
          max={20}
          required={false}
        />
      )}
      {channel(a.spell) && (
        <b>
          {channelHeals(a, t)
            ? "Healing" + (a.cost === 2 ? " +" + 8 * a.rank! : "")
            : "Basic Fortitude save"}
        </b>
      )}
      {!a.area && f.id !== t.id && (
        <div className="wrap">
          {flat < 11 && (
            <label className="row">
              <input
                type="checkbox"
                checked={concealed}
                name={prefix + "concealed"}
                onChange={(e) => hide(e.target.checked)}
              />
              Concealed
            </label>
          )}
          {!!flat && (
            <Num
              title={"Targeting d20 · DC " + flat + " (blank to roll)"}
              name={prefix + "flat"}
              min={1}
              max={20}
              required={false}
            />
          )}
          {ac &&
            f.environment !== "underwater" &&
            t.environment !== "underwater" && (
              <label className="row">
                <input
                  type="checkbox"
                  name={prefix + "water"}
                  checked={throughWater}
                  onChange={(e) => submerge(e.target.checked)}
                />
                Attack passes through water
              </label>
            )}
        </div>
      )}
      <small>
        {[
          t.position,
          healthText(t),
          armorText(t),
          (!t.hazardStats || t.hazardStats.includes("fortitude")) &&
            "Fort " + t.fortitude,
          (!t.hazardStats || t.hazardStats.includes("reflex")) &&
            "Ref " + t.reflex,
          (!t.hazardStats || t.hazardStats.includes("will")) &&
            "Will " + t.will,
          t.hazardHardness !== undefined && "Hardness " + t.hazardHardness,
          t.breakThreshold !== undefined && "BT " + t.breakThreshold,
        ]
          .filter(Boolean)
          .join(" · ")}
      </small>
      <StatWarning f={t} />
      {check && (
        <div className="gm-fields">
          <Num
            title="d20 (blank to roll)"
            name={prefix + "face"}
            min={1}
            max={20}
            required={false}
          />
          {(ac || area) && (
            <label>
              Cover
              <select
                name={prefix + "cover"}
                value={cover}
                onChange={(e) => setCover(+e.target.value)}
              >
                <option value="0">None</option>
                {ac && <option value="1">Lesser +1</option>}
                <option value="2">Standard +2</option>
                <option value="4">Greater +4</option>
              </select>
            </label>
          )}
          <label>
            Check adjustment
            <input
              type="number"
              name={prefix + "adjustment"}
              min={-100}
              max={200}
              defaultValue="0"
              onChange={(e) => adjust(+e.target.value)}
            />
          </label>
          {a.kind === "Strike" && !a.range && (
            <label className="row">
              <input
                type="checkbox"
                name={prefix + "flank"}
                checked={flank}
                onChange={(e) => setFlank(e.target.checked)}
              />
              Flanking
            </label>
          )}
        </div>
      )}
      {hint && <small>{hint}</small>}
    </>
  );
}

function ExtraDamage({ attack }: { attack: boolean }) {
  const [count, setCount] = useState(1);
  return (
    <details>
      <summary>Extra damage and traits</summary>
      <Field
        name="traits"
        title="Traits or materials, separated by commas"
        required={false}
      />
      <small>
        For example, enter magical, silver. Leave a type blank to use the main
        damage type. Enter dice or a rolled amount for each part of the same
        hit.
      </small>
      {Array.from({ length: count }, (_, i) => (
        <div className="gm-fields" key={i}>
          <Field
            name="extraType"
            title={"Extra type " + (i + 1)}
            required={false}
          />
          <Field
            name="extraFormula"
            title={"Extra formula or total " + (i + 1)}
            required={false}
          />
          <label>
            Damage category {i + 1}
            <select name="extraKind">
              <option value="normal">Normal</option>
              <option value="precision">Precision</option>
              {attack && <option value="critical">Critical hit only</option>}
            </select>
          </label>
        </div>
      ))}
      <div className="wrap">
        {count < 8 && (
          <button type="button" onClick={() => setCount(count + 1)}>
            Add damage part
          </button>
        )}
        {count > 1 && (
          <button type="button" onClick={() => setCount(count - 1)}>
            Remove last part
          </button>
        )}
      </div>
    </details>
  );
}
function extraDamage(data: FormData): ActionInput["extraDamage"] {
  const types = data.getAll("extraType");
  const kinds = data.getAll("extraKind");
  return data
    .getAll("extraFormula")
    .map((entry, i) => ({
      formula: String(entry).trim(),
      type: String(types[i]).trim(),
      kind: kinds[i] as "normal" | "precision" | "critical",
    }))
    .filter((d) => d.formula || d.type);
}

function activityReminder(a: CombatAction) {
  if (a.name === "Hunt Prey")
    return "Marks one target and replaces your previous mark. Flurry reduces your attack penalty against this prey.";
  if (a.name === "Recharge Spellstrike")
    return "Restores Spellstrike on resolution.";
  if (a.name === "Spellstrike")
    return a.linkedSpell === undefined
      ? "Expends Spellstrike. Resolve the attack, spell and spell cost manually."
      : "One Strike determines both damage rolls. Counts as two attacks and requires a recharge.";
  if (a.name === "Channel Smite" && a.linkedSpell !== undefined)
    return "On a hit, add the spell damage only if it harms this target. The spell use is spent even on a miss.";
  if (a.name === "Ash veil" || a.name === "Nimble Dodge")
    return "Rechecks the interrupted attack with the AC bonus. Confirm the trigger.";
  if (a.spell === "Haste")
    return "Adds a restricted action for a Strike or Stride on later turns.";
  if (a.reloadId)
    return "Reloads the weapon. Handle any movement at the table.";
  if (a.rage)
    return (
      "Grants " +
      a.rage.hp +
      " temporary HP and adds " +
      a.rage.damage +
      " melee damage before agile reduction. Check instinct exceptions."
    );
  if (a.spell === "Glimpse Weakness")
    return "Marks the target for the first allied Strike. Check encounter sides.";
  if (a.spell === "Courageous Anthem")
    return "Choose allies. Attack, damage and fear save bonuses last one round.";
  if (a.kind === "Special" && !a.rider)
    return "GM resolves the effect. This spends the cost and records the action.";
  return (
    "Resolves " +
    a.kind.toLowerCase() +
    ". Check eligibility, movement and any additional effects."
  );
}

function ActionFields({
  f,
  b,
  run,
  mode,
  at,
  base,
}: { base: CombatAction } & Acting) {
  const [draft, setDraft] = useState(base);
  const [distance, setDistance] = useState(base.kind === "Move" ? 5 : 0);
  const [selection, setSelection] = useState<string[]>([]);
  const targets = b.fighters.filter((t) => present(b, t));
  const preferred =
    targets.find((t) => t.id === b.pending?.actor && t.id !== f.id) ??
    targets.find((t) => t.side !== f.side) ??
    targets.find((t) => t.id !== f.id) ??
    f;
  const [id, select] = useState(base.kind === "Healing" ? f.id : preferred.id);
  const active = targets.find((t) => t.id === id) ?? preferred;
  const { kind } = draft;
  const move = kind === "Move",
    stand = move && base.name === "Stand",
    save = kind === "Save",
    skill = kind === "Skill",
    heal = kind === "Healing";
  const area =
    !!draft.area && (save || heal || kind === "Damage" || kind === "Special");
  const targetLimit = spellTargetCount(draft) ?? 1;
  const multiple = area || targetLimit > 1;
  const special = move && specialMovement.includes(base.name);
  const strike = kind === "Strike",
    ranged = strike && draft.range !== undefined;
  const a = {
    ...draft,
    area,
    reach: ranged || move ? undefined : draft.reach,
    weaponNonlethal: strike && !!draft.weaponNonlethal,
  };
  const prior = mode === "Ready" ? f.ready!.attacks : priorAttacks(b, f);
  const selected = multiple
    ? selection.flatMap((id) => targets.filter((t) => t.id === id))
    : move
      ? []
      : [active];
  const prefix = (t: Combatant) => "target" + b.fighters.indexOf(t) + ".";
  const update = (changes: Partial<CombatAction>) =>
    setDraft({ ...draft, ...changes });
  const limited = base.ability !== undefined && base.uses !== undefined;
  const exhausted =
    limited && usesSpent(f, base.ability!, b.round) >= base.uses!;
  const unloaded = strike && f.unloaded?.includes(a.strikeId ?? a.id ?? "");
  const block = mode === "Reaction" && a.name === "Shield Block";
  const invalidBlock = block && (at !== "Damage" || !canBlock(b, f.id));
  const barrage = a.spell === "Force Barrage" && kind === "Damage";
  const castDC = castCheck(
    f,
    !a.impulse && (!!a.spell || !!a.spellDC || kind === "Spell attack"),
    a.traits,
  );
  const unaffordable = !mode && a.cost !== "reaction" && a.cost > f.actions;
  return (
    <form
      className="gm-panel"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const input = {
          action: {
            ...a,
            name: str(data, "name") || base.name,
            damage: str(data, "formula") || undefined,
            damageType: str(data, "type"),
            secondary:
              a.secondary && str(data, "secondary")
                ? { ...a.secondary, formula: str(data, "secondary") }
                : undefined,
            nonlethal: data.has("nonlethal"),
            ammunition: data.has("ammo"),
            trigger: base.trigger || str(data, "trigger") || undefined,
          },
          targets: selected.map((t) => ({
            id: t.id,
            face: optional(data, prefix(t) + "face"),
            saveFace: optional(data, prefix(t) + "saveFace"),
            distance: optional(data, prefix(t) + "distance"),
            shards: optional(data, prefix(t) + "shards"),
            amount: optional(data, prefix(t) + "amount"),
            flat: optional(data, prefix(t) + "flat"),
            throughWater: data.has(prefix(t) + "water"),
            concealed: data.has(prefix(t) + "concealed"),
            flank: data.has(prefix(t) + "flank"),
            cover: num(data, prefix(t) + "cover"),
            adjustment: num(data, prefix(t) + "adjustment"),
          })),
          rolled: optional(data, "amount"),
          recharge: optional(data, "recharge"),
          second: pairedStrike(a)
            ? {
                face: optional(data, "secondFace"),
                rolled: optional(data, "secondDamage"),
              }
            : undefined,
          flat: optional(data, "castFlat"),
          sneakAttack: data.has("sneak"),
          silent: data.has("silent"),
          viciousSwing: data.has("vicious"),
          extraDamage: extraDamage(data),
          traits: str(data, "traits"),
          distance,
          destination: str(data, "destination"),
          movementLimit: special ? num(data, "movementLimit") : undefined,
        };
        if (mode)
          run("Use " + mode, () =>
            interrupt(b, { actor: f.id, mode, input, at }),
          );
        else run("Declare action", () => declareAction(b, input, f.id));
      }}
    >
      {base.trigger && <b>Trigger · {base.trigger}</b>}
      {base.effect && base.effect !== base.trigger && (
        <small>{base.effect}</small>
      )}
      {base.ability !== undefined && (
        <small>
          {block
            ? "Shield Block applies Hardness to incoming physical damage. Confirm the shield is raised."
            : activityReminder(a)}
        </small>
      )}
      {a.rider && (
        <small>
          Applies {a.rider.label} {a.rider.value} on a hit or failed save, or
          directly for an unchecked effect.
        </small>
      )}
      {a.recharge && (
        <Num
          name="recharge"
          title={"Rounds to recharge (blank to roll 1d" + a.recharge + ")"}
          min={1}
          max={a.recharge}
          required={false}
        />
      )}
      {a.spell === "Chain Lightning" && (
        <small>
          Select in jump order. Check the distance between jumps. A critical
          success stops the chain.
        </small>
      )}
      {barrage && (
        <small>
          Assign {targetLimit} shards. Enter damage for each recipient or leave
          blank to roll. A single rolled total is divided in proportion to shard
          counts.
        </small>
      )}
      {pairedStrike(a) && (
        <div className="gm-fields">
          <Num
            name="secondFace"
            title="Second Strike d20 (blank to roll)"
            min={1}
            max={20}
            required={false}
          />
          <Num
            name="secondDamage"
            title="Second Strike damage (blank to roll)"
            required={false}
          />
        </div>
      )}
      {f.troop && (
        <small>
          Troop · {f.troop.segments} segments · keep the formation contiguous
          and review affected segments.
        </small>
      )}
      {f.hasteAction && (
        <small>One action is reserved for a Strike or Stride.</small>
      )}
      {unloaded && <b>Reload this weapon before firing again.</b>}
      {invalidBlock && (
        <b>
          Choose the Damage trigger with a usable shield against a physical hit.
          {!f.shield &&
            canBlock(b, f.id, true) &&
            " Enter the player’s shield under the target’s result first."}
        </b>
      )}
      {a.traits && <small>{a.traits}</small>}
      {!!f.air?.rounds && (a.spell || a.spellDC || kind === "Spell attack") && (
        <label className="row">
          <input type="checkbox" name="silent" />
          Can cast without speaking. Speaking expends all remaining air.
        </label>
      )}
      {a.pool && <small>Shared uses · {a.pool}</small>}
      {!!castDC && (
        <Num
          title={"Action flat check · DC " + castDC + " (blank to roll)"}
          name="castFlat"
          min={1}
          max={20}
          required={false}
        />
      )}
      {channel(a.spell) && (
        <small>
          Enter the dice total before any bonus. Healing adds the two-action
          bonus automatically. Select willing recipients and affected opponents.
        </small>
      )}
      {mode === "Ready" && (
        <small>
          Readied · {f.ready!.action} when {f.ready!.trigger} · {prior} prior
          attacks
        </small>
      )}
      <div className="gm-fields">
        {base.ability === undefined && !move && !a.spell && (
          <Field name="name" title="Action name" value={base.name} />
        )}
        {base.ability !== undefined && base.linkedSpell === undefined && (
          <label>
            Resolve as
            <select
              value={kind}
              onChange={(e) =>
                update({ kind: e.target.value as CombatAction["kind"] })
              }
            >
              {combatKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        )}
        {!mode && base.ability === undefined && !a.spell && (
          <label>
            Action cost
            <select
              value={a.cost}
              onChange={(e) =>
                update({ cost: +e.target.value as CombatAction["cost"] })
              }
            >
              {[0, 1, 2, 3].map((c) => (
                <option key={c} value={c}>
                  {c || "Free"}
                </option>
              ))}
            </select>
          </label>
        )}
        {mode && !base.trigger && mode !== "Ready" && (
          <Field title="Trigger" name="trigger" />
        )}
        {(strike || kind === "Spell attack" || skill) && (
          <label>
            {skill ? "Skill modifier" : "Attack modifier"}
            <input
              type="number"
              min={-100}
              max={100}
              required
              defaultValue={a.attack}
              onChange={(e) => update({ attack: +e.target.value })}
            />
          </label>
        )}
        {save && (
          <label>
            Saving throw
            <select
              value={a.save ?? ""}
              required
              onChange={(e) =>
                update({ save: e.target.value as CombatAction["save"] })
              }
            >
              <option value="" disabled>
                Choose save
              </option>
              {["Fortitude", "Reflex", "Will"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        )}
        {(save || (skill && !a.maneuver)) && (
          <label>
            Check DC
            <input
              type="number"
              min={0}
              max={120}
              required={
                !channel(a.spell) || selected.some((t) => !channelHeals(a, t))
              }
              defaultValue={a.dc}
              onChange={(e) =>
                update({
                  dc: e.target.value === "" ? undefined : +e.target.value,
                })
              }
            />
          </label>
        )}
        {strike && (
          <label>
            Weapon
            <select
              value={ranged ? "ranged" : "melee"}
              onChange={(e) =>
                update(
                  e.target.value === "ranged"
                    ? { range: 60, reach: undefined, ammunition: true }
                    : { range: undefined, reach: 5, ammunition: false },
                )
              }
            >
              <option value="melee">Melee</option>
              <option value="ranged">Ranged</option>
            </select>
          </label>
        )}
        {strike &&
          (combatEffect(f, "clumsy") > 0 ||
            combatEffect(f, "enfeebled") > 0) && (
            <label className="row">
              <input
                type="checkbox"
                checked={a.dexterityAttack ?? ranged}
                onChange={(e) => update({ dexterityAttack: e.target.checked })}
              />
              Dexterity attack
            </label>
          )}
        {strike && combatEffect(f, "enfeebled") > 0 && (
          <label className="row">
            <input
              type="checkbox"
              checked={a.strengthDamage ?? !ranged}
              onChange={(e) => update({ strengthDamage: e.target.checked })}
            />
            Strength damage (subtract {combatEffect(f, "enfeebled")} from
            formula only)
          </label>
        )}
        {save && !a.fixedDC && combatEffect(f, "stupefied") > 0 && (
          <label className="row">
            <input
              type="checkbox"
              checked={!!a.spellDC}
              onChange={(e) => update({ spellDC: e.target.checked })}
            />
            Spell DC (stupefied applies)
          </label>
        )}
        {!move &&
          (strike ||
            a.reach !== undefined ||
            a.range !== undefined ||
            save ||
            kind === "Spell attack" ||
            heal) && (
            <label key={ranged ? "ranged" : "other"}>
              {ranged
                ? "Range increment (ft)"
                : a.reach !== undefined || strike
                  ? "Reach (ft)"
                  : "Maximum range (ft)"}
              <input
                type="number"
                min={ranged ? 1 : 0}
                max={5000}
                required={strike}
                defaultValue={a.range ?? a.reach ?? (strike ? 5 : "")}
                onChange={(e) =>
                  update(
                    !ranged && (strike || a.reach !== undefined)
                      ? { reach: +e.target.value }
                      : {
                          range:
                            e.target.value === "" ? undefined : +e.target.value,
                        },
                  )
                }
              />
            </label>
          )}
        {special && (
          <Num
            title={base.name + " allowance (ft)"}
            min={1}
            max={99999}
            value={
              base.name === "Swim"
                ? f.swimSpeed
                : base.name === "Fly"
                  ? f.flySpeed
                  : base.name === "Climb"
                    ? f.climbSpeed
                    : f.burrowSpeed
            }
            name="movementLimit"
          />
        )}
        {!stand && base.name !== "Dismount" && (
          <label>
            {move
              ? "Move distance (ft)"
              : area
                ? "Distance to origin (ft)"
                : "Target distance (ft)"}
            <input
              type="number"
              min={move && base.name !== "Fly" ? 1 : 0}
              max={move && !special ? f.speed : 99999}
              required
              defaultValue={distance}
              onChange={(e) => setDistance(+e.target.value)}
            />
          </label>
        )}
        {move && !stand && <Field title="Destination" name="destination" />}
        {skill && !a.maneuver && (
          <label className="row">
            <input
              type="checkbox"
              checked={!!a.attackTrait}
              onChange={(e) => update({ attackTrait: e.target.checked })}
            />
            Attack trait
          </label>
        )}
        {isAttack(a) && (
          <label className="row">
            <input
              type="checkbox"
              checked={!!a.agile}
              onChange={(e) => update({ agile: e.target.checked })}
            />
            Agile
          </label>
        )}
        {ranged && (
          <label className="row">
            <input type="checkbox" name="ammo" defaultChecked={a.ammunition} />
            Spend ammunition ({f.ammo ?? "untracked"})
          </label>
        )}
        {save && (
          <label className="row">
            <input
              type="checkbox"
              checked={!!a.basic}
              onChange={(e) => update({ basic: e.target.checked })}
            />
            Basic save
          </label>
        )}
        {!a.spell && (save || heal || kind === "Damage") && (
          <label className="row">
            <input
              type="checkbox"
              checked={area}
              onChange={(e) => update({ area: e.target.checked })}
            />
            Area effect
          </label>
        )}
      </div>
      {move ? (
        <small>
          Land Speed {f.speed} ft · {f.position || "Position unset"}
          {special &&
            " · Include elevation or depth in the destination. For hovering with Fly, enter 0 feet."}
        </small>
      ) : (
        <>
          {multiple ? (
            <div>
              <b>
                {area
                  ? "Choose everyone in the area"
                  : "Choose up to " + targetLimit + " targets"}
              </b>
              {area && (
                <small>Roll once. Judge cover from the point of origin.</small>
              )}
              <div className="wrap">
                {targets.map((t) => (
                  <label key={t.id} className="row">
                    <input
                      type="checkbox"
                      checked={selection.includes(t.id)}
                      onChange={(e) =>
                        setSelection(
                          e.target.checked
                            ? [...selection, t.id]
                            : selection.filter((i) => i !== t.id),
                        )
                      }
                    />
                    {t.name}
                  </label>
                ))}
              </div>
            </div>
          ) : (
            <label>
              Target
              <select
                value={active.id}
                onChange={(e) => select(e.target.value)}
              >
                {targets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected.map((t, i) => (
            <div key={t.id}>
              {multiple && (
                <b>
                  {a.spell === "Chain Lightning" && i + 1 + ". "}
                  {t.name}
                </b>
              )}
              {barrage && (
                <div className="gm-fields" key={selected.length}>
                  <Num
                    title={"Shards for " + t.name}
                    name={prefix(t) + "shards"}
                    min={1}
                    max={targetLimit}
                    value={
                      i ? 1 : Math.max(1, targetLimit - selected.length + 1)
                    }
                  />
                  <Num
                    title={"Shard damage for " + t.name}
                    name={prefix(t) + "amount"}
                    required={false}
                  />
                </div>
              )}
              <TargetFields
                b={b}
                f={f}
                t={t}
                a={a}
                distance={distance}
                prior={prior}
                mounted={!!mountOf(b, t.id)}
                prefix={prefix(t)}
              />
            </div>
          ))}
          {strike && (
            <details>
              <summary>Strike feats and precision</summary>
              <small>
                Confirm the character has the ability and qualifies with this
                weapon. Enter the base damage only.
              </small>
              <label className="row">
                <input name="sneak" type="checkbox" />
                Sneak Attack · eligible weapon against an off-guard target
              </label>
              {!mode && !ranged && !pairedStrike(a) && a.cost === 1 && (
                <label className="row">
                  <input name="vicious" type="checkbox" />
                  Vicious Swing · 2 actions, counts as 2 attacks
                </label>
              )}
            </details>
          )}
          {save && !a.basic && (
            <small>
              Full damage on failure or critical failure. Review special
              outcomes before applying.
            </small>
          )}
          {kind !== "Special" && (
            <div className="gm-fields">
              {!barrage && !channel(a.spell) && (
                <Field
                  name="formula"
                  title={heal ? "Healing formula" : "Damage formula"}
                  value={a.damage}
                  required={false}
                />
              )}
              {a.spell && a.secondary && !heal && (
                <Field
                  name="secondary"
                  title={"Additional " + a.secondary.type + " formula or total"}
                  value={a.secondary.formula}
                  required={false}
                />
              )}
              {channel(a.spell) && (
                <small>
                  Roll {a.rank}d8 once. Apply {a.offensiveBonus ?? 0} adjustment
                  to damage only.
                </small>
              )}
              {!heal && (
                <Field
                  name="type"
                  title="Damage type"
                  value={a.damageType}
                  required={false}
                />
              )}
              <Num
                name="amount"
                title="Rolled amount (optional)"
                required={false}
              />
              {!heal && (
                <label className="row">
                  <input
                    type="checkbox"
                    name="nonlethal"
                    checked={!!a.nonlethal}
                    onChange={(e) => update({ nonlethal: e.target.checked })}
                  />
                  Nonlethal
                </label>
              )}
              {strike && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={a.weaponNonlethal}
                    onChange={(e) =>
                      update({
                        weaponNonlethal: e.target.checked,
                        nonlethal: e.target.checked,
                      })
                    }
                  />
                  Weapon has nonlethal trait
                </label>
              )}
              {strike && a.weaponNonlethal !== !!a.nonlethal && (
                <small>
                  Changing lethality applies a −2 circumstance penalty.
                </small>
              )}
            </div>
          )}
          {!heal && !pairedStrike(a) && kind !== "Special" && (
            <ExtraDamage attack={strike || kind === "Spell attack"} />
          )}
        </>
      )}
      {unaffordable && <small>Not enough actions this turn.</small>}
      <div className="wrap">
        <button
          className="primary"
          disabled={
            invalidBlock ||
            unloaded ||
            exhausted ||
            unaffordable ||
            (multiple && !selected.length)
          }
        >
          {mode ? "Use response" : "Declare action"}
        </button>
        {!mode && <RuleInstead scope="Encounter" />}
        <small>Spend now. Check reactions before applying effects.</small>
      </div>
    </form>
  );
}

function Composer(props: Acting) {
  const { f, mode } = props;
  const actions = choices(f, mode, !!mountOf(props.b, f.id));
  const [index, select] = useState(0);
  const [spell, setSpell] = useState("");
  const [rank, setRank] = useState(
    Math.min(10, Math.max(1, Math.ceil(f.level / 2))),
  );
  const [count, setCount] = useState(2);
  const selected = actions[index] ?? actions[0];
  const [weapon, setWeapon] = useState<number>();
  const [linkedSpell, setLinkedSpell] = useState<number>();
  const options = !mode && !spell ? comboOptions(f, selected) : undefined;
  const strike =
    options?.weapons.find((w) => w.ability === weapon) ?? options?.weapons[0];
  const cast = options?.spells.find((s) => s.ability === linkedSpell);
  const combined =
    strike && cast
      ? combineStrike(f, selected, strike.ability!, cast.ability!)
      : undefined;
  const variable =
    !mode &&
    !spell &&
    !!selected.rank &&
    (channel(selected.spell) || selected.spell === "Force Barrage");
  const base =
    combined ??
    (spell
      ? combatSpell(f, spell, rank, count)
      : variable
        ? {
            ...selected,
            ...(channel(selected.spell)
              ? combatSpell(f, selected.spell!, selected.rank!, count)
              : {}),
            name: selected.name,
            cost: count as 1 | 2 | 3,
            dc: selected.dc,
            effect:
              selected.spell === "Force Barrage"
                ? "Combine shards before applying each recipient’s defenses."
                : selected.effect,
          }
        : selected);
  return (
    <>
      <label>
        {mode ? "Response action" : "Combat action"}
        <select
          value={index}
          disabled={!!spell}
          onChange={(e) => {
            select(+e.target.value);
            setWeapon(undefined);
            setLinkedSpell(undefined);
            setCount(2);
          }}
        >
          {actions.map((a, i) => {
            const left =
              a.uses === undefined
                ? undefined
                : Math.max(0, a.uses - usesSpent(f, a.ability!, props.b.round));
            return (
              <option key={i} value={i} disabled={left === 0}>
                {a.name}
                {a.reload && f.unloaded?.includes(a.strikeId ?? a.id ?? "")
                  ? " · unloaded"
                  : ""}
                {left === 0 &&
                  a.recharge &&
                  " · round " +
                    f.recharges?.find((c) => c.ability === a.ability)?.round}
                {a.ability !== undefined && a.cost !== "reaction"
                  ? " · " + a.cost + (a.cost === 1 ? " action" : " actions")
                  : ""}
                {left !== undefined ? " · " + left + " left" : ""}
              </option>
            );
          })}
        </select>
      </label>
      {!mode && (
        <details>
          <summary>
            {spell ? spell + " · Rank " + rank : "Spell helper"}
          </summary>
          <p>
            Use for an unlisted cast. Track its slot separately. Select a spell
            on the combat card to spend a listed use.
          </p>
          <div className="gm-fields">
            <label>
              Unlisted spell
              <select
                value={spell}
                onChange={(e) => {
                  setSpell(e.target.value);
                  setRank(
                    Math.max(
                      minimumRank(e.target.value),
                      Math.min(10, Math.ceil(f.level / 2)),
                    ),
                  );
                  setCount(2);
                }}
              >
                <option value="">Use combat action</option>
                {spellChoices.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            {spell && (
              <label>
                Casting rank
                <select value={rank} onChange={(e) => setRank(+e.target.value)}>
                  {Array.from(
                    { length: 11 - minimumRank(spell) },
                    (_, i) => i + minimumRank(spell),
                  ).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
            {channel(spell) && (
              <label>
                Casting actions
                <select
                  value={count}
                  onChange={(e) => setCount(+e.target.value)}
                >
                  {[1, 2, 3].map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          {spell && (
            <button type="button" onClick={() => setSpell("")}>
              Return to combat action
            </button>
          )}
        </details>
      )}
      {options && strike && options.spells.length > 0 && (
        <>
          <div className="gm-fields">
            <label>
              Activity weapon
              <select
                value={strike.ability}
                onChange={(e) => setWeapon(+e.target.value)}
              >
                {options.weapons.map((w) => (
                  <option key={w.ability} value={w.ability}>
                    {w.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Spell to expend
              <select
                value={cast?.ability ?? ""}
                onChange={(e) =>
                  setLinkedSpell(
                    e.target.value === "" ? undefined : +e.target.value,
                  )
                }
              >
                <option value="">Resolve manually</option>
                {options.spells.map((s) => (
                  <option
                    key={s.ability}
                    value={s.ability}
                    disabled={
                      s.uses !== undefined &&
                      usesSpent(f, s.ability!, props.b.round) >= s.uses
                    }
                  >
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <small>
            Check weapon and spell eligibility. A linked spell uses the Strike
            result and spends its listed use on declaration. Resolve separate
            saves and other effects manually.
          </small>
        </>
      )}
      {variable && (
        <label>
          Casting actions
          <select value={count} onChange={(e) => setCount(+e.target.value)}>
            {[1, 2, 3].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
      <ActionFields
        {...props}
        base={base}
        key={
          spell
            ? [spell, rank, count].join("/")
            : [index, count, combined?.weapon, combined?.linkedSpell].join("/")
        }
      />
    </>
  );
}

function Responses({ b, run }: Controls) {
  const p = b.pending!;
  const options = triggerOptions(p).filter((at) => responders(b, at).length);
  const [selected, choose] = useState<PendingAction["at"]>();
  if (!options.length) return null;
  const at = selected && options.includes(selected) ? selected : options[0];
  return (
    <details className="gm-entry">
      <summary>Interrupts · reactions and free actions</summary>
      <small>
        Confirm the trigger and reach at the table. A later trigger closes
        earlier ones.{" "}
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2338">Trigger rules</a>
      </small>
      <label>
        Trigger timing
        <select
          value={at}
          onChange={(e) => choose(e.target.value as PendingAction["at"])}
        >
          {options.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <Responder key={at} b={b} run={run} at={at} />
    </details>
  );
}
function Responder({ b, run, at }: Controls & { at: PendingAction["at"] }) {
  const p = b.pending!;
  const eligible = responders(b, at);
  const [id, select] = useState("");
  const [mode, choose] = useState<Mode>();
  const f =
    eligible.find((f) => f.id === id) ??
    eligible.find((f) => f.ready && canReact(f)) ??
    eligible.find(
      (f) => canReact(f) && p.results.some((r) => r.target === f.id),
    ) ??
    eligible.find(canReact) ??
    eligible[0];
  const options: Mode[] = [];
  if (canReact(f)) {
    if (f.ready && f.id !== b.current) options.push("Ready");
    options.push("Reaction");
  }
  options.push("Free action");
  const current = mode && options.includes(mode) ? mode : options[0];
  return (
    <>
      <div className="gm-fields">
        <label>
          Responding participant
          <select
            value={f.id}
            onChange={(e) => {
              select(e.target.value);
              choose(undefined);
            }}
          >
            {eligible.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} · {canReact(t) ? "reaction ready" : "free only"}
              </option>
            ))}
          </select>
        </label>
        <label>
          Response
          <select
            value={current}
            onChange={(e) => choose(e.target.value as Mode)}
          >
            {options.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>
      <Composer
        key={f.id + current}
        b={b}
        run={run}
        f={f}
        mode={current}
        at={at}
      />
    </>
  );
}

function Result({
  b,
  run,
  r,
  after,
}: Controls & { r: PendingAction["results"][number]; after?: Battle }) {
  const f = b.fighters.find((f) => f.id === r.target)!;
  const next = after?.fighters.find((t) => t.id === r.target);
  const { lines, final, choices } = previewResult(f, b.pending!, r);
  const replace = (amount: number | null, note: string) =>
    run("GM ruling for " + f.name, () =>
      overrideResult(b, f.id, { final: amount }, note),
    );
  const spared = f.hp + f.tempHp - 1;
  return (
    <div className="gm-entry">
      <b>
        {f.name}
        {r.degree && " · " + r.degree}
      </b>
      <small>{describeRoll(r)}</small>
      {r.final !== undefined && (
        <b className="gm-verdict">
          GM ruling ·{" "}
          {r.final
            ? r.final + (r.healing ? " healing" : " final damage")
            : "No effect"}
        </b>
      )}
      <StatWarning f={f} />
      {r.follow && (
        <small>
          {r.follow.kind === "Strike" ? "Second Strike" : "Fortitude on hit"} ·
          d20 {r.follow.face} + {r.follow.bonus} vs DC {r.follow.dc} ·{" "}
          {r.follow.degree} · roll {r.follow.rolled}
        </small>
      )}
      {f.immunities && <small>Immunities · {f.immunities}</small>}
      {r.prevented && r.final === undefined ? null : r.healing ? (
        <small>Healing {r.final ?? r.damage}</small>
      ) : (
        <>
          {lines.map((line) => (
            <small key={line.type}>
              {line.scaled} {line.type}
              {line.immune && " · immune"}
              {line.weakness > 0 && " · weakness +" + line.weakness}
              {line.resistance > 0 && " · resistance −" + line.resistance}
              {lines.length > 1 && " → " + line.amount}
            </small>
          ))}
          {choices.map((c) => (
            <small key={c.name}>
              Resistance to {c.name} assigned to {c.assigned}
            </small>
          ))}
          <small>
            {final} damage
            {r.nonlethal && " · nonlethal"}
            {r.shieldBlock &&
              r.final === undefined &&
              " · Shield Block " + r.block}
            {r.final === undefined &&
              hazard(f) &&
              !!f.hazardHardness &&
              " · Hardness " + f.hazardHardness}
          </small>
        </>
      )}
      {next && (
        <>
          <small>
            HP {f.hp} → {next.hp}
            {f.tempHp > 0 && " · temporary " + f.tempHp + " → " + next.tempHp}
            {f.shield > 0 && " · shield " + f.shield + " → " + next.shield}
            {next.out && " · " + (next.hazardResult || "out of combat")}
          </small>
          {next.effects.length > 0 && (
            <small>
              After ·{" "}
              {next.effects
                .map((e) => e.label + " " + (e.damage ?? e.value))
                .join(", ")}
            </small>
          )}
          {f.hp > 0 &&
            !next.hp &&
            !next.out &&
            !f.controller &&
            f.id !== b.current && <small>Moves before the current turn.</small>}
        </>
      )}
      {canBlock(b, f.id, true) && (
        <form
          className="wrap"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run("Shield Block", () =>
              blockAttack(
                b,
                f.id,
                f.shield
                  ? undefined
                  : {
                      hp: num(data, "shield"),
                      hardness: num(data, "hardness"),
                    },
              ),
            );
          }}
        >
          {!f.shield && (
            <>
              <small>
                For Shield Block, ask {f.name} for current shield HP and
                Hardness. Check that the raised AC bonus was counted once.
              </small>
              <Num title="Current shield HP" name="shield" min={1} />
              <Num title="Shield Hardness" name="hardness" />
            </>
          )}
          <label className="row">
            <input type="checkbox" required />
            Shield raised and usable{!!f.shield && " · Hardness " + f.hardness}
          </label>
          <button>Shield Block</button>
          <a href="https://2e.aonprd.com/Feats.aspx?ID=5212">Check trigger</a>
        </form>
      )}
      {f.kind === "pc" && r.shieldBlock && (
        <small>
          Encounter only. Have {f.name} apply the block once on their sheet.
          Skip a separate damage offer for this hit.
        </small>
      )}
      <div className="wrap">
        <button
          type="button"
          disabled={r.final === 0}
          onClick={() => replace(0, "Ignore this result")}
        >
          No effect
        </button>
        {r.final !== undefined && (
          <button
            type="button"
            onClick={() => replace(null, "Remove final ruling")}
          >
            Restore result
          </button>
        )}
        {!r.healing &&
          !hazard(f) &&
          f.hp > 0 &&
          next?.hp === 0 &&
          final > spared && (
            <button
              type="button"
              onClick={() => replace(spared, "Leave at 1 HP")}
            >
              Leave at 1 HP
            </button>
          )}
      </div>
      <details>
        <summary>Override result for {f.name}</summary>
        <form
          key={JSON.stringify(r)}
          className="gm-fields"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            run("Override combat result", () =>
              overrideResult(
                b,
                f.id,
                {
                  bonus: optional(data, "bonus"),
                  dc: optional(data, "dc"),
                  degree: (str(data, "degree") || undefined) as
                    | Degree
                    | undefined,
                  damage: optional(data, "amount"),
                  final: optional(data, "final"),
                },
                str(data, "reason") || "GM decision",
              ),
            );
          }}
        >
          <Num
            title={r.healing ? "Final healing" : "Final damage"}
            name="final"
            required={false}
          />
          <small>
            Final amount replaces this target’s effects, including immunities,
            defenses and secondary effects. Zero cancels the result. Leave blank
            to use the normal rules below.
          </small>
          {!r.prevented && (
            <>
              {r.degree && (
                <label>
                  Change degree
                  <select name="degree" defaultValue="">
                    <option value="">Keep {r.degree}</option>
                    {degrees.map((d) => (
                      <option key={d}>{d}</option>
                    ))}
                  </select>
                </label>
              )}
              {r.check && (
                <>
                  <Num
                    title="Revised check modifier"
                    min={-1000}
                    max={1000}
                    name="bonus"
                    required={false}
                  />
                  <Num
                    title="Revised DC"
                    min={-1000}
                    max={1000}
                    name="dc"
                    required={false}
                  />
                </>
              )}
              <Num
                title={
                  r.healing
                    ? "Replace healing"
                    : b.pending?.extraDamage
                      ? "Replace all damage with one " +
                        r.type +
                        " amount before defenses"
                      : "Replace damage before defenses"
                }
                name="amount"
                required={false}
              />
            </>
          )}
          <Field title="Reason for override" name="reason" required={false} />
          <button>Apply override</button>
        </form>
      </details>
    </div>
  );
}

function Review({ b, run }: Controls) {
  const p = b.pending!;
  const f = b.fighters.find((f) => f.id === p.actor)!;
  let after: Battle | undefined,
    problem = "";
  // Preview the very same transition used by Resume, including dying,
  // changing initiative, temporary HP and shield damage. Never roll here.
  try {
    after = resolveAction(b);
  } catch (error) {
    problem = (error as Error).message;
  }
  return (
    <>
      {b.suspended?.length && (
        <small>Waiting · {b.suspended.map((a) => a.action).join(" → ")}</small>
      )}
      <b>
        {f.name} · {p.action} · {p.trigger}
      </b>
      {p.destination && <small>Destination · {p.destination}</small>}
      {p.effect && p.trigger !== p.effect && <small>{p.effect}</small>}
      {p.recharge && <small>Recharge in {p.recharge} rounds</small>}
      {p.blockResponse && <b>Apply Shield Block to the suspended hit</b>}
      {p.failedCheck && <b>{p.failedCheck}</b>}
      {p.rolled !== undefined && (
        <small>
          {p.formula} = {p.rolled} · before degree adjustments
        </small>
      )}
      {p.traits && <small>Traits · {p.traits}</small>}
      {p.extraDamage?.map((d, i) => (
        <small key={i}>
          {d.formula} = {d.amount} {d.type}{" "}
          {d.kind === "critical"
            ? "· critical hit only"
            : d.kind === "precision"
              ? "· precision"
              : ""}
        </small>
      ))}
      {p.results.map((r) => (
        <Result key={r.target} b={b} run={run} r={r} after={after} />
      ))}
      {b.fighters
        .filter((f) => p.eligible.includes(f.id) && canAct(b, f))
        .map((t) => (
          <div key={t.id}>
            {canReact(t) && t.ready && (
              <small>
                {t.name} readied {t.ready.action} when {t.ready.trigger}
              </small>
            )}
            {t.abilities.map(
              (a, i) =>
                (a.trigger || (a.cost === "reaction" && a.effect)) &&
                (a.cost === 0 || (canReact(t) && a.cost === "reaction")) &&
                usesSpent(t, i) < (a.uses ?? Infinity) && (
                  <small key={i}>
                    {t.name} · {a.name} · {a.trigger || a.effect}
                  </small>
                ),
            )}
          </div>
        ))}
      {!p.failedCheck && <Responses b={b} run={run} />}
      <RuleInstead scope="Encounter" />
      {problem && (
        <p className="error" role="alert">
          {problem}
        </p>
      )}
      <div className="wrap">
        <button
          className="primary"
          disabled={!after}
          onClick={() => run("Resolve action", () => after!)}
        >
          Resolve action
        </button>
        <small>
          {disruptsManipulation(b)
            ? "Critical Reactive Strike disrupts " +
              b.suspended!.at(-1)!.action +
              "."
            : b.suspended?.length
              ? "Resume " + b.suspended.at(-1)!.action + " after this response."
              : "Apply the preview above."}
        </small>
      </div>
      <form
        className="wrap"
        onSubmit={(e) => {
          e.preventDefault();
          const reason = str(new FormData(e.currentTarget), "reason");
          run("Disrupt action", () => resolveAction(b, reason));
        }}
      >
        <Field title="Reason for disruption" name="reason" />
        <button>Disrupt action</button>
      </form>
      <small>
        Disruption cancels the effects. Spent actions and resources stay spent.
      </small>
    </>
  );
}

export function CombatPanel({
  battle: b,
  acting,
  save,
}: {
  battle: Battle;
  acting?: string;
  save: (battle: Battle, reason: string) => void;
}) {
  const [error, fail] = useState("");
  useEffect(() => fail(""), [b]);
  const f = b.fighters.find((f) => f.id === (acting ?? b.current));
  if (b.paused || (!b.pending && (b.phase !== "act" || !f || !canAct(b, f))))
    return null;
  const run: Controls["run"] = (reason, change) => {
    try {
      save(change(), reason);
      fail("");
    } catch (error) {
      fail((error as Error).message);
    }
  };
  return (
    <Card
      title={b.pending ? "Check triggers and effects" : "Choose an action"}
      icon="sword"
    >
      {b.pending ? (
        <Review key={b.suspended?.length ?? 0} b={b} run={run} />
      ) : (
        f && (
          <>
            <small>
              {f.name} · {healthText(f)} · {armorText(f)} · {f.position} ·{" "}
              {priorAttacks(b, f)} prior attacks
            </small>
            <Resources b={b} run={run} f={f} />
            <Composer key={f.id} b={b} run={run} f={f} />
            <small>
              <a href="https://2e.aonprd.com/Rules.aspx?ID=2289">
                Multiple attacks
              </a>{" "}
              ·{" "}
              <a href="https://2e.aonprd.com/Rules.aspx?ID=2379">
                Range and reach
              </a>{" "}
              · <a href="https://2e.aonprd.com/Rules.aspx?ID=2372">Cover</a> ·{" "}
              <a href="https://2e.aonprd.com/Rules.aspx?ID=2375">Flanking</a>
            </small>
          </>
        )
      )}
      {error && (
        <>
          <p role="alert" className="error">
            {error}
          </p>
        </>
      )}
    </Card>
  );
}
