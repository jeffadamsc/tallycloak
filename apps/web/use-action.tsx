import { Select, SuggestInput } from "./dropdown.tsx";
import { useState } from "react";
import {
  actionOutcome,
  healingDice,
  spellGuide,
  type Activity,
  type Defense,
} from "../../packages/content/guidance.ts";
import { degrees, die, type Degree } from "../../packages/domain/dice.ts";
import type { Item } from "../../packages/domain/economy.ts";
import { expendable } from "../../packages/domain/market.ts";
import {
  plus,
  type Op,
  type Spell,
  type State,
} from "../../packages/domain/model.ts";
import {
  actionList,
  castingInfo,
  checkInfo,
  damageFactor,
  spellFactor,
  selfEffect,
  outcomeEffect,
  medicineDice,
} from "../../packages/domain/play.ts";
import { canAmp, castCost } from "../../packages/domain/spells.ts";
import { staffOptions, staffSlots } from "../../packages/domain/staves.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { active, actionCost, unavailable } from "../../packages/domain/turn.ts";
import {
  Cost,
  ChooseCheck,
  D20,
  Dice,
  SpellVariant,
  useD20,
  useDice,
} from "./rolls.tsx";
import { Footer, useApp, type DialogState } from "./shared.tsx";
import { useStrike } from "./strike.tsx";
import { Staff } from "./staves.tsx";

export function spellStatus(s: State, sp: Spell, rank = sp.rank, amp = false) {
  const label = amp ? "Focus Points" : castCost(s, sp, rank);
  const pool = s.pools.find((x) => x.label === label);
  const cooldown =
    sp.label.toLowerCase() === "shield" && active(s, "Shield cooldown");
  const reason = cooldown
    ? "Shield on cooldown"
    : sp.spent
      ? "Expended"
      : label && !pool?.current
        ? "No uses left"
        : "";
  const cost = pool
    ? pool.label +
      " · " +
      pool.current +
      "/" +
      pool.max +
      " left · " +
      pool.recovery
    : "No tracked cost";
  return {
    reason,
    text: [reason || (sp.prepared ? "Prepared" : ""), cost]
      .filter(Boolean)
      .join(" · "),
  };
}
export function itemStatus(x: Item) {
  if (x.charges)
    return (
      x.charges.current +
      "/" +
      x.charges.max +
      " charges · " +
      (x.charges.daily ? "Daily refill" : "Manual refill")
    );
  if (x.category === "Wands")
    return x.broken ? "Broken" : x.spent ? "Expended · daily" : "1 daily use";
  if (x.category === "Staves")
    return x.staff ? x.staff.charges + " charges" : "Prepare daily";
  if (expendable(x)) return "Consumes 1 · " + x.quantity + " left";
  return (x.equipped ? "Equipped" : "Carried") + " · Reusable";
}

function Cast({ selection }: { selection: string }) {
  const [i, initial, boost] = selection.split("/");
  const index = Number(i);
  const {
      v: { state: s },
    } = useApp(),
    sp = s.spells[index];
  const [rank, pick] = useState(initial ? Number(initial) : sp.rank),
    [amp, toggle] = useState(boost === "amp");
  const status = spellStatus(s, sp, rank, amp);
  const effective = rank || Math.ceil(s.build.level / 2);
  return (
    <>
      <b>
        {sp.label} · {sp.source} · Rank {effective}
      </b>
      {sp.signature && (
        <label>
          Cast rank
          <Select value={rank} onChange={(e) => pick(+e.target.value)}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((r) => {
              try {
                return (
                  <option key={r} value={r}>
                    Rank {r} · {spellStatus(s, sp, r).text}
                  </option>
                );
              } catch {
                return null;
              }
            })}
          </Select>
        </label>
      )}
      {canAmp(s, sp) && (
        <label className="row">
          <input
            type="checkbox"
            checked={amp}
            onChange={(e) => toggle(e.target.checked)}
          />
          Amp · spend 1 Focus Point
        </label>
      )}
      <small>
        {status.text}
        {sp.prepared && !sp.spent ? " · Expends this copy" : ""}
      </small>
      <Resolve
        key={rank}
        name={sp.label}
        rank={effective}
        spell={sp}
        op={{ kind: "cast", index, rank, amp }}
        disabled={!!status.reason}
      />
    </>
  );
}
function Gear({ index }: { index: number }) {
  const {
      v: { state: s },
      go,
      open,
    } = useApp(),
    x = s.items[index];
  const [amount, change] = useState(1);
  const [choice, setChoice] = useState(0);
  const [slot, pay] = useState("");
  const [face, setFace] = useState("");
  const wand = x.category === "Wands",
    staff = x.category === "Staves",
    scroll = x.category === "Scrolls";
  const options = staff ? staffOptions(s, index) : [],
    selected = options[choice];
  const slots = selected?.rank
    ? staffSlots(s).filter(
        (y) => y.spontaneous && y.rank >= selected.rank && y.pool.current,
      )
    : [];
  const cost = slot ? 1 : (selected?.rank ?? 0);
  const name =
    selected?.label ??
    (wand || scroll ? x.label.split(" · ").at(-1)! : x.label);
  const rank = selected
    ? selected.rank || Math.ceil(s.build.level / 2)
    : wand || scroll
      ? Number(x.stockId?.match(/rank (\d+)/)?.[1]) || 1
      : undefined;
  const op: Op | undefined = x.charges
    ? { kind: "activate", index, amount }
    : wand
      ? { kind: "wand", index, overcharge: x.spent ? +face : undefined }
      : staff && selected
        ? { kind: "staffCast", index, ...selected, slot: slot || undefined }
        : expendable(x)
          ? { kind: "use", index }
          : undefined;
  const weapon = strikes(s).findIndex((y) => y.itemIndex === index);
  const blocked =
    x.broken ||
    (wand && (x.overcharged || x.quantity !== 1)) ||
    (staff && (!x.staff || !selected || !x.equipped));
  return (
    <>
      <b>
        {x.label} · {itemStatus(x)}
      </b>
      {x.notes && <p>{x.notes}</p>}
      {weapon >= 0 && (
        <button
          onClick={() =>
            open(
              "Roll check",
              "strike/" + weapon + "/" + Math.min(2, s.turn?.attacks ?? 0),
            )
          }
        >
          Strike with {x.label}
        </button>
      )}
      {x.category === "Weapons" && weapon < 0 && (
        <small>
          Equip a supported weapon in Inventory for calculated Strikes.
        </small>
      )}
      {x.charges && (
        <label>
          Charges to spend
          <input
            type="number"
            min={1}
            max={x.charges.current}
            required
            value={amount || ""}
            onChange={(e) => change(+e.target.value)}
          />
        </label>
      )}
      {staff && !x.staff && <Staff index={index} />}
      {staff && x.staff && !!selected && (
        <>
          <label>
            Staff spell
            <Select
              value={choice}
              onChange={(e) => {
                setChoice(+e.target.value);
                pay("");
              }}
            >
              {options.map((a, i) => (
                <option value={i} key={i}>
                  {a.label} · {a.rank ? "Rank " + a.rank : "Cantrip"}
                </option>
              ))}
            </Select>
          </label>
          {!!slots.length && (
            <label>
              Payment
              <Select value={slot} onChange={(e) => pay(e.target.value)}>
                <option value="">Staff charges only</option>
                {slots.map((y) => (
                  <option key={y.pool.label} value={y.pool.label}>
                    {y.pool.label} + 1 charge
                  </option>
                ))}
              </Select>
            </label>
          )}
          <small>
            Spend {cost} charges{slot && " and 1 slot"}
          </small>
        </>
      )}
      {wand && x.spent && !blocked && (
        <>
          <p>
            Overcharge only after casting. DC 10 flat check. Success breaks the
            wand, failure destroys it.
          </p>
          <div className="row">
            <label className="grow">
              Overcharge d20
              <input
                type="number"
                min={1}
                max={20}
                value={face}
                onChange={(e) => setFace(e.target.value)}
              />
            </label>
            <button onClick={() => setFace(String(die(20)))}>Roll d20</button>
          </div>
        </>
      )}
      {blocked ? (
        <>
          <small>
            Check preparation, equipped status and repairs in Inventory.
          </small>
          <button onClick={() => go("Inventory")}>Open inventory</button>
        </>
      ) : (
        <Resolve
          key={choice}
          name={name}
          equipment
          rank={rank}
          op={op}
          healing={healingDice(x.stockId ?? x.label)}
          disabled={
            !!(
              (x.charges &&
                (amount < 1 ||
                  amount > x.charges.current ||
                  !Number.isInteger(amount))) ||
              (wand &&
                x.spent &&
                (!Number.isInteger(+face) || +face < 1 || +face > 20)) ||
              (staff && cost > x.staff!.charges)
            )
          }
        />
      )}
      <button
        type="button"
        className="link"
        onClick={() => open("Manage item", String(index))}
      >
        Manage item
      </button>
    </>
  );
}
export function UseAction({ panel }: { panel: DialogState }) {
  const {
    v: { state: s },
    open,
    go,
  } = useApp();
  if (panel.name === "Cast spell") return <Cast selection={panel.label!} />;
  if (panel.name === "Use equipment")
    return <Gear index={Number(panel.label)} />;
  const actions = actionList(s);
  const readied = panel.label === "Readied action" ? s.turn?.ready : undefined;
  const sub =
    readied &&
    actions.find(
      (a) =>
        a.name.toLowerCase() === readied.action.toLowerCase() &&
        (a.cost === 1 || a.cost === 0) &&
        !a.timing,
    );
  const action = readied
    ? {
        ...sub,
        name: sub?.name ?? readied.action,
        cost: -1,
        chooseCost: false,
        hint:
          "Readied · " +
          readied.trigger +
          " · " +
          (sub?.hint ??
            "Confirm that the trigger occurred and the action is still available."),
      }
    : actions.find((a) => a.name === panel.label);
  if (action?.name === "Spellstrike" && !readied)
    return <Spellstrike action={action} />;
  const name = action?.name;
  const mode =
    readied && name?.toLowerCase() === "strike"
      ? "ready"
      : name === "Sudden Charge"
        ? "charge"
        : name === "Reactive Strike"
          ? "reaction"
          : name === "Hunter’s Aim"
            ? "aim"
            : name === "Hunted Shot" || name === "Flurry of Blows"
              ? "pair"
              : undefined;
  const number =
    mode === "reaction"
      ? 0
      : Math.min(2, readied?.attacks ?? s.turn?.attacks ?? 0);
  const options = mode
    ? strikes(s, mode === "pair" || mode === "aim")
        .map((a, i) => ({ a, i }))
        .filter(({ a }) =>
          mode === "ready"
            ? true
            : mode === "reaction" || mode === "charge"
              ? !a.ranged
              : name === "Flurry of Blows"
                ? !a.weapon
                : a.ranged,
        )
    : [];
  return (
    <>
      {action && <b>{action.name}</b>}
      {name === "Retraining" && (
        <button onClick={() => go("Build")}>Open Build to retrain</button>
      )}
      {name === "Shield Block" && (
        <button onClick={() => open("Incoming effect", "Weapon attack")}>
          Resolve incoming attack
        </button>
      )}
      {mode && !!options.length && (
        <>
          <p>{action?.hint}</p>
          {options.map(({ a, i }) => (
            <button
              key={i}
              onClick={() =>
                open("Roll check", "strike/" + i + "/" + number + "/" + mode)
              }
            >
              {a.name} · {plus(a.attacks[number])}
              {mode === "pair"
                ? " / " + plus(a.attacks[Math.min(2, number + 1)])
                : mode === "aim"
                  ? " before aim"
                  : ""}{" "}
              · {a.damage}
            </button>
          ))}
          <small>Choose a weapon to roll and spend the cost together.</small>
        </>
      )}
      {mode === "charge" && (
        <small>
          Use the form below if you finish the movement without making the
          Strike.
        </small>
      )}
      {(!mode || !options.length || mode === "charge") && (
        <Resolve name={action?.name ?? "Custom action"} action={action} />
      )}
    </>
  );
}

function Spellstrike({ action }: { action: Activity }) {
  const {
    v: { state: s },
    go,
    open,
  } = useApp();
  const [weapon, pickWeapon] = useState(0);
  const [choice, pickSpell] = useState(0);
  if (active(s, "Spellstrike expended"))
    return (
      <>
        <b>Spellstrike expended</b>
        <button onClick={() => open("Use action", "Recharge Spellstrike")}>
          Recharge Spellstrike
        </button>
      </>
    );
  const melee = strikes(s).filter((a) => !a.ranged);
  const spells = s.spells.flatMap((spell, index) => {
    const rank = spell.rank || Math.ceil(s.build.level / 2);
    const guide = spellGuide(spell.label, rank);
    if (
      guide &&
      (guide.defense === "None" || guide.actions < 1 || guide.actions > 2)
    )
      return [];
    return [{ spell, index, rank, status: spellStatus(s, spell), guide }];
  });
  const chosen = spells[choice];
  if (!chosen || !melee.length)
    return (
      <>
        <p>
          Add a one or two action attack or save spell and a melee Strike in
          Build.
        </p>
        <button onClick={() => go("Spells")}>Choose spells</button>
      </>
    );
  return (
    <>
      <b>Spellstrike</b>
      <div className="pair">
        <label>
          Melee Strike
          <Select value={weapon} onChange={(e) => pickWeapon(+e.target.value)}>
            {melee.map((w, i) => (
              <option key={i} value={i}>
                {w.name}
              </option>
            ))}
          </Select>
        </label>
        <label>
          Imbued spell
          <Select value={choice} onChange={(e) => pickSpell(+e.target.value)}>
            {spells.map(({ spell, rank, status }, i) => (
              <option key={i} value={i}>
                {spell.label} · Rank {rank} {status.reason}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <small>
        {chosen.status.text} · Uses two attacks for subsequent penalties.
        Combine damage before applying the target’s defenses.
      </small>
      <ImbuedStrike
        key={weapon + "/" + choice}
        weapon={melee[weapon]}
        action={action}
        spell={chosen.spell}
        rank={chosen.rank}
        index={chosen.index}
        disabled={!!chosen.status.reason}
      />
    </>
  );
}
function ImbuedStrike({
  weapon,
  action,
  spell,
  rank,
  index,
  disabled,
}: {
  weapon: ReturnType<typeof strikes>[number];
  action: Activity;
  spell: Spell;
  rank: number;
  index: number;
  disabled: boolean;
}) {
  const {
    v: { state: s },
  } = useApp();
  const strike = useStrike(
    weapon,
    Math.min(2, s.turn?.attacks ?? 0),
    false,
    true,
  );
  return (
    <Resolve
      action={action}
      name="Spellstrike"
      rank={rank}
      spell={spell}
      op={{ kind: "cast", index, rank: spell.rank }}
      disabled={disabled}
      strike={strike}
    />
  );
}

type Props = {
  name: string;
  equipment?: boolean;
  rank?: number;
  spell?: Spell;
  op?: Op;
  disabled?: boolean;
  action?: Activity;
  healing?: string;
  strike?: ReturnType<typeof useStrike>;
};
function Resolve(props: Props) {
  const [variant, setVariant] = useState<string>();
  return (
    <>
      {props.rank &&
        (!props.strike || props.spell?.label.toLowerCase() === "ignition") && (
          <SpellVariant
            name={props.spell?.label ?? props.name}
            value={variant}
            change={setVariant}
          />
        )}
      <ResolveForm {...props} variant={variant} key={variant} />
    </>
  );
}
function ResolveForm({
  name,
  equipment,
  rank,
  spell,
  op,
  disabled,
  action,
  healing,
  strike,
  variant,
}: Props & { variant?: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [label, rename] = useState(name);
  const [cost, changeCost] = useState(
    action?.cost ?? (rank ? (spellGuide(name, rank)?.actions ?? 2) : 1),
  );
  const guide = rank
    ? spellGuide(
        spell?.label ?? name,
        rank,
        strike ? 1 : cost > 0 ? cost : 2,
        variant,
      )
    : undefined;
  const custom = !guide && !healing && (!action || action.chooseCost);
  const [addRoll, setAddRoll] = useState(!equipment || !!rank);
  const [manualDefense, setDefense] = useState<Defense>(strike ? "AC" : "None");
  const [basic, toggleBasic] = useState(false);
  const defense = guide?.defense ?? manualDefense;
  const save = defense !== "None" && defense !== "AC";
  const spellFailed = !!strike && strike.grade === "Critical failure";
  const targetRoll = save && !spellFailed;

  const magic = rank ? castingInfo(s, spell) : undefined;
  const [check, select] = useState(
    action?.check ??
      (!strike && guide?.defense === "AC"
        ? "Spell attack"
        : name === "Strike"
          ? "Custom"
          : ""),
  );
  const [timing, setTiming] = useState(
    action?.timing ?? (guide?.minutes ? ("Exploration" as const) : undefined),
  );
  const [chooseCost, requireChoice] = useState(
    !!(action?.chooseCost || (rank && !guide && !strike)),
  );
  const [minutes, setMinutes] = useState(
    String(action?.minutes || guide?.minutes || ""),
  );
  const timed = timing === "Exploration" || timing === "Downtime";
  const [trigger, setTrigger] = useState("");
  const [readyAction, setReadyAction] = useState("");
  const ready = name === "Ready" && !!action;
  const restraints = ["Grabbed", "Restrained", "Immobilized"].filter((label) =>
    active(s, label),
  );
  const [restraint, chooseRestraint] = useState(restraints[0]);
  const [gm, sendToGM] = useState(!!action?.secret);
  const [manualAttack, setManualAttack] = useState(false);
  const [pool, spend] = useState("");
  const [target, setTarget] = useState<Degree | "">("");
  const [self, apply] = useState(
    !!healing ||
      [
        "shield",
        "gravity weapon",
        "raise a shield",
        "drop prone",
        "stand",
        "avert gaze",
        "recharge spellstrike",
        "scout",
        "retch",
        "escape",
        "recover from persistent damage",
        "recovery check",
        "long-term rest",
      ].includes(name.toLowerCase()),
  );
  const [note, write] = useState("");
  const [flat, setFlat] = useState("");
  const [manipulate, setManipulate] = useState(
    guide
      ? guide.traits.includes("manipulate")
      : !!op ||
          [
            "Interact",
            "Release",
            "Administer First Aid",
            "Battle Medicine",
            "Treat Poison",
            "Treat Wounds",
            "Disable a Device",
            "Pick a Lock",
            "Conceal an Object",
            "Palm an Object",
            "Steal",
          ].includes(name),
  );
  const bound = s.build.edition === "Remaster" && active(s, "Restrained");
  const held = s.build.edition === "Remaster" && !bound && active(s, "Grabbed");
  const gripCheck = held && manipulate;
  const [externallyDisrupted, disrupt] = useState(false);
  const stupefied =
    rank && s.build.edition === "Remaster" && active(s, "Stupefied");
  const flatDC = stupefied ? 5 + stupefied.value : gripCheck ? 5 : 0;
  const flatLabel = [gripCheck && "Grabbed", stupefied && "Stupefied"]
    .filter(Boolean)
    .join(" + ");
  const disrupted =
    externallyDisrupted || flatDC > 20 || !!(flat && +flat < flatDC);
  const [map, setMap] = useState(Math.min(2, s.turn?.attacks ?? 0));
  const isAttack =
    !!strike || check === "Spell attack" || action?.attack || manualAttack;
  const info =
    check === "Spell attack"
      ? {
          total: magic?.attack ?? null,
          explanation: magic?.attackText ?? "Enter your spell attack modifier.",
        }
      : checkInfo(s, check);
  const mod =
    info.total === null ? null : info.total - (isAttack ? map * 5 : 0);
  const roll = useD20(
    mod,
    name === "Recovery check"
      ? String(10 + (active(s, "Dying")?.value ?? 1))
      : action?.dc
        ? String(action.dc)
        : "",
    check,
  );
  const grade = gm
    ? undefined
    : targetRoll
      ? target || undefined
      : (strike?.grade ?? (check ? roll.grade : undefined));
  const outcome =
    action && grade
      ? actionOutcome(name, grade, s.progress?.skills[check])
      : undefined;
  const factor = spellFailed
    ? 0
    : guide
      ? spellFactor(guide, grade)
      : damageFactor(
          check === "Spell attack" ? "AC" : defense,
          save && basic,
          grade,
        );
  const medicine = name === "Battle Medicine" || name === "Treat Wounds";
  const rest =
    name === "Long-Term Rest" && !!s.progress
      ? 2 * s.build.level * Math.max(1, s.progress.attributes.Con)
      : undefined;
  const harm = medicine && grade === "Critical failure";
  const healFormula =
    healing ??
    guide?.healing ??
    (medicine ? medicineDice(grade, +roll.dc) : undefined);
  const preset =
    name === "Devise a Stratagem"
      ? "1d20"
      : harm
        ? "1d8"
        : healFormula ||
          guide?.damage ||
          (name === "Trip" && grade === "Critical success" ? "1d6" : "");
  const dice = useDice(preset);
  const effects = targetRoll && target ? (guide?.effects?.(target) ?? []) : [];
  const canHeal =
    !!rest || (!!healFormula && !!dice.value && dice.value.total > 0);
  const buff =
    (action && outcomeEffect(s, name, grade, restraint)) ||
    (rank || action ? selfEffect(s, name, rank) : undefined);
  const hint =
    action?.hint ??
    guide?.hint ??
    (rank
      ? "Check spell traits, action cost, target and effects. Use the appropriate check or enter dice below."
      : healing
        ? "Drink or administer to another creature. Check whether you need to draw it first."
        : "Review activation requirements and select any rolls.");
  const canBuff = buff && !!(buff.value || active(s, buff.label));
  const canPay = !pool || !!s.pools.find((p) => p.label === pool)?.current;

  const healingAmount = rest ?? (canHeal ? dice.value!.total : 0);
  const sickened = !!(
    s.build.edition === "Remaster" &&
    active(s, "Sickened") &&
    healing
  );
  const restrictedByBonds =
    bound &&
    (manipulate || isAttack) &&
    !["Escape", "Force Open"].includes(name);
  const restriction = unavailable(s, cost, label, timing);
  const usesTrigger = ready || (timing === "Triggered free" && !action?.timing);
  const hiddenCheck = gm && action?.secret && !!check;
  const trained = !!(check && s.progress?.skills[check]);
  const requiredRank = medicine
    ? (({ 20: 2, 30: 3, 40: 4 } as Record<number, number>)[+roll.dc] ?? 1)
    : 1;
  const blockTraining = !!(
    check &&
    action?.trained &&
    s.progress &&
    (!trained || s.progress.skills[check] < requiredRank)
  );
  const [exception, allowException] = useState(false);
  const [eligible, confirmEligibility] = useState(false);
  const confirmSpell = !!strike && !guide;
  const skillChoice = [
    "Aid",
    "Escape",
    "Recall Knowledge",
    "Arrest a Fall",
    "Identify Magic",
    "Recognize Spell",
    "Decipher Writing",
    "Subsist",
    "Earn Income",
    "Learn a Spell",
    "Investigate",
  ].includes(name);
  const difficulty = (
    {
      Trip: "Target Reflex DC",
      Disarm: "Target Reflex DC",
      Grapple: "Target Fortitude DC",
      Reposition: "Target Fortitude DC",
      Shove: "Target Fortitude DC",
      Demoralize: "Target Will DC",
      Feint: "Target Perception DC",
      "Tumble Through": "Target Reflex DC",
      Retch: "Source DC",
      Escape: "Escape DC",
    } as Record<string, string>
  )[name];
  const fixedDc = (!!action?.dc && !medicine) || name === "Recovery check";
  const needsDC = medicine || name === "Retch" || timing === "Automatic";
  const chooseCheck = (
    <ChooseCheck
      value={check}
      change={(x) => {
        select(x);
        roll.changeFace("");
      }}
      optional={!action?.check}
      magic={!!rank}
    />
  );
  const waiting = flatDC > 0 && flatDC <= 20 && !flat && !externallyDisrupted;
  const costPicker = (
    <Cost
      cost={cost}
      change={(n) => {
        changeCost(n);
        requireChoice(false);
      }}
      label={name}
      timing={timing}
      setTiming={setTiming}
      choose={chooseCost}
      locked={
        !!strike ||
        ready ||
        !!action?.timing ||
        !!guide?.minutes ||
        !!(action && action.cost === -1)
      }
    />
  );
  const spending = !op && s.pools.length > 0 && (
    <label>
      Resource
      <Select value={pool} onChange={(e) => spend(e.target.value)}>
        <option value="">No resource</option>
        {s.pools.map((p) => (
          <option key={p.label} value={p.label}>
            {p.label} · spend 1 of {p.current}
          </option>
        ))}
      </Select>
    </label>
  );
  const rollTiming = actionCost(cost, timing, +minutes);
  const canAdjustCost =
    !custom &&
    !guide?.variable &&
    !timed &&
    !action?.timing &&
    !strike &&
    !ready;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [];
        if (op) ops.push(op);
        if (pool) ops.push({ kind: "resource", label: pool, delta: -1 });
        const detail = disrupted
          ? "Disrupted"
          : [
              note,
              variant,
              hiddenCheck ? "GM rolls " + check + " in secret" : "",
              blockTraining && exception ? "Training exception" : "",
              outcome,
              targetRoll && target ? defense + " · " + target : "",
              effects.map((x) => x.label + " " + x.value).join(", "),
            ]
              .filter(Boolean)
              .join(" · ");
        ops.push({
          kind: "activity",
          label: label.trim(),
          cost,
          timing,
          trigger: usesTrigger ? trigger : undefined,
          readyAction: ready ? readyAction : undefined,
          failedEscape:
            name === "Escape" && grade === "Critical failure"
              ? true
              : undefined,
          attacks: !disrupted && isAttack && cost !== -1 ? (strike ? 2 : 1) : 0,
          detail,
        });
        if (flatDC && flatDC <= 20 && !externallyDisrupted)
          ops.push({
            kind: "check",
            label: flatLabel + " flat check",
            modifier: 0,
            face: +flat,
            dc: flatDC,
          });
        if (strike)
          ops.push({
            kind: "condition",
            label: "Spellstrike expended",
            value: 1,
            seconds: 0,
          });
        if (!disrupted) {
          if (strike) ops.push(...strike.ops(0, ""));
          if (check && !hiddenCheck) ops.push(roll.op(check));
          if (timed && +minutes > 0)
            ops.push({ kind: "advance", seconds: 60 * Number(minutes) });
          if (factor && !hiddenCheck)
            ops.push(
              ...dice.ops(
                harm
                  ? "Treatment damage"
                  : healFormula
                    ? "Healing"
                    : guide?.type
                      ? guide.type + " damage"
                      : label + " dice",
                factor,
              ),
            );
          if (self && canBuff && buff) {
            const old = active(s, buff.label);
            if (
              !old ||
              old.value !== buff.value ||
              old.until !== (buff.seconds ? s.time + buff.seconds : null)
            )
              ops.push({ kind: "condition", ...buff });
          }
          if (self && harm && dice.value && dice.value.total > 0)
            ops.push({ kind: "damage", amount: dice.value.total });
          if (
            self &&
            name === "Treat Wounds" &&
            canHeal &&
            active(s, "Wounded")
          )
            ops.push({
              kind: "condition",
              label: "Wounded",
              value: 0,
              seconds: 0,
            });
          if (self && canHeal && s.hp < s.build.maxHP)
            ops.push({ kind: "heal", amount: healingAmount });
        }
        run(ops);
      }}
    >
      {!op && !action && !equipment && (
        <label>
          Action name
          <input
            required
            maxLength={140}
            value={label}
            onChange={(e) => rename(e.target.value)}
          />
        </label>
      )}
      <div className="actionbrief">
        {!custom && (
          <b>
            {rollTiming}
            {s.turn && !timed && cost > 0 && !restriction
              ? " · " + (s.turn.actions - cost) + " left after use"
              : ""}
            {pool && " · Spend 1 " + pool}
          </b>
        )}
        <span>{hint}</span>
      </div>
      {restriction && <small role="alert">{restriction}</small>}
      {guide?.variable && !strike && (
        <label>
          Actions to spend
          <Select value={cost} onChange={(e) => changeCost(+e.target.value)}>
            {guide.variable.map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? "action" : "actions"}
              </option>
            ))}
          </Select>
        </label>
      )}
      {custom && !strike && (
        <div className="pair">
          {costPicker}
          {spending}
        </div>
      )}
      {confirmSpell && (
        <label className="row">
          <input
            type="checkbox"
            checked={eligible}
            onChange={(e) => confirmEligibility(e.target.checked)}
          />
          I verified this spell takes one or two actions and requires an attack
          or save.
        </label>
      )}
      {strike && (
        <small>
          {guide?.hint ??
            "Verify a one or two action spell with an attack or save. Choose its defense below."}
        </small>
      )}
      {name === "Raise a Shield" && !buff && (
        <small>Equip a shield in Inventory to apply its AC bonus.</small>
      )}
      {ready && (
        <>
          <label>
            Action to ready
            <SuggestInput
              value={readyAction}
              name="readyAction"
              required
              maxLength={140}
              choices={[
                "Strike",
                ...actionList(s)
                  .filter(
                    (a) =>
                      !a.timing &&
                      a.cost >= 0 &&
                      a.cost <= 1 &&
                      !a.chooseCost &&
                      a.name !== "Strike",
                  )
                  .map((a) => a.name),
              ]}
              onValue={setReadyAction}
              placeholder="Strike, Step or another single action"
            />
          </label>
          <small>
            {s.turn
              ? "Your turn ends. Keep your current attack penalty."
              : "Start an encounter to track your readied reaction."}
          </small>
        </>
      )}
      {usesTrigger && (
        <label>
          Trigger
          <input
            value={trigger}
            name="trigger"
            required
            maxLength={140}
            onChange={(e) => setTrigger(e.target.value)}
            placeholder="What event lets you act?"
          />
        </label>
      )}
      {timed && (
        <label>
          Minutes to advance
          <input
            type="number"
            min={0}
            max={525600}
            name="minutes"
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            placeholder="0 · track time separately"
          />
          <small>
            Enter the actual elapsed time. Use 0 for overlapping activities.
          </small>
        </label>
      )}
      {name === "Escape" && restraints.length > 0 && (
        <label>
          Restraint to remove on success
          <Select
            value={restraint}
            onChange={(e) => chooseRestraint(e.target.value)}
          >
            {restraints.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {blockTraining && (
        <label className="row">
          <input
            type="checkbox"
            checked={exception}
            onChange={(e) => allowException(e.target.checked)}
          />
          {check} requires more training. Confirm an exception with the GM.
        </label>
      )}
      {medicine && (
        <small>
          Medicine · trained DC 15, expert DC 20 (+10 HP), master DC 30 (+30),
          legendary DC 40 (+50). Check patient immunity. Critical failure deals
          1d8.
        </small>
      )}
      {sickened && (
        <small role="alert">
          Sickened prevents drinking. You can administer this item to someone
          else or Retch first.
        </small>
      )}
      {restrictedByBonds && (
        <small role="alert">
          Restrained · Escape or Force Open your bonds before attacking or
          manipulating.
        </small>
      )}
      {flatDC > 20 && (
        <small>
          {flatLabel} · DC {flatDC} · automatic failure
        </small>
      )}
      {flatDC > 0 && flatDC <= 20 && !externallyDisrupted && (
        <div className="row">
          <label className="grow">
            {flatLabel} · DC {flatDC} flat check
            <input
              type="number"
              required
              name={stupefied ? "stupefied" : "grip"}
              min={1}
              max={20}
              value={flat}
              onChange={(e) => setFlat(e.target.value)}
            />
          </label>
          <button type="button" onClick={() => setFlat(String(die(20)))}>
            Roll d20
          </button>
        </div>
      )}
      {waiting ? (
        <small>Pass this flat check before resolving the action.</small>
      ) : disrupted ? (
        <b>
          {rank ? "Spell" : "Action"} disrupted. Committed costs are still
          spent.
        </b>
      ) : (
        <>
          {strike?.fields}
          {spellFailed && <b>Critical miss · spell disrupted.</b>}
          {custom && !addRoll && (
            <button
              type="button"
              className="link"
              onClick={() => setAddRoll(true)}
            >
              Add a check or target save
            </button>
          )}
          {addRoll &&
            !guide &&
            !healing &&
            !check &&
            (!action || strike || action.chooseCost) && (
              <>
                <label>
                  Target defense
                  <Select
                    value={manualDefense}
                    onChange={(e) => {
                      setDefense(e.target.value as Defense);
                      setTarget("");
                    }}
                  >
                    {strike ? (
                      <option value="AC">Use Strike vs AC</option>
                    ) : (
                      <option value="None">No target save</option>
                    )}
                    <option>Reflex</option>
                    <option>Fortitude</option>
                    <option>Will</option>
                  </Select>
                </label>
                {save && (
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={basic}
                      onChange={(e) => toggleBasic(e.target.checked)}
                    />
                    Basic save · scale damage
                  </label>
                )}
              </>
            )}
          {targetRoll && (!strike || !!strike.grade) && (
            <>
              <label>
                Ask the target for a {(guide?.basic ?? basic) ? "basic " : ""}
                {defense} save {magic ? " · DC " + magic.dc : ""}
                <Select
                  value={target}
                  onChange={(e) => setTarget(e.target.value as Degree | "")}
                >
                  <option value="">Resolve at the table</option>
                  {degrees.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </label>
              {effects.length > 0 && (
                <b className="outcome">
                  {effects
                    .map(
                      (x) =>
                        "Target gains " +
                        x.label +
                        " " +
                        x.value +
                        (x.seconds ? " for " + x.seconds + "s" : ""),
                    )
                    .join(" · ")}
                </b>
              )}
            </>
          )}
          {!guide && magic && (
            <small>
              Spell DC {magic.dc} · Spell attack {plus(magic.attack)} ·{" "}
              {magic.dcText}
            </small>
          )}
          {addRoll && custom && !strike && !save && chooseCheck}
          {skillChoice && !custom && chooseCheck}
          {action?.secret && check && (
            <label className="row">
              <input
                type="checkbox"
                checked={gm}
                onChange={(e) => sendToGM(e.target.checked)}
              />
              Secret check · GM rolls {check}{" "}
              {info.total === null ? "" : plus(info.total)}
            </label>
          )}
          {addRoll &&
            custom &&
            !strike &&
            !action?.attack &&
            !healing &&
            check !== "Spell attack" &&
            !hiddenCheck && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={manualAttack}
                  onChange={(e) => setManualAttack(e.target.checked)}
                />
                Attack trait · apply multiple attack penalty
              </label>
            )}
          {check && !hiddenCheck && (
            <D20
              title={check}
              roll={roll}
              required={needsDC}
              fixedDC={fixedDc}
              explanation={
                info.explanation +
                (isAttack && map
                  ? " · Multiple attack penalty −" + map * 5
                  : "")
              }
              dcLabel={
                needsDC
                  ? (difficulty ?? "DC")
                  : check === "Spell attack"
                    ? "Target AC (optional)"
                    : (difficulty ?? "DC") + " (optional)"
              }
              flat={check === "Flat check"}
              report={
                check === "Spell attack"
                  ? "attack"
                  : difficulty
                    ? "check"
                    : undefined
              }
            >
              {isAttack && (
                <label>
                  Attack number
                  <Select value={map} onChange={(e) => setMap(+e.target.value)}>
                    {["First", "Second · −5", "Third or later · −10"].map(
                      (x, i) => (
                        <option key={i} value={i}>
                          {x}
                        </option>
                      ),
                    )}
                  </Select>
                </label>
              )}
            </D20>
          )}
          {outcome && <b className="outcome">{outcome}</b>}
          {factor === 0 ? (
            <b>No damage.</b>
          ) : preset &&
            (!check || (check === "Spell attack" ? roll.grade : roll.ready)) &&
            (!strike || strike.grade) &&
            !hiddenCheck ? (
            <Dice
              dice={dice}
              preset
              title={
                harm
                  ? "Treatment damage"
                  : healFormula
                    ? "Healing dice"
                    : strike
                      ? "Spell damage dice"
                      : guide?.damage
                        ? "Damage · " + guide.type
                        : name === "Trip"
                          ? "Damage · bludgeoning"
                          : "Dice"
              }
              factor={factor}
            />
          ) : (
            (custom || guide?.atTable) && (
              <details className="adjust">
                <summary>Include a dice roll</summary>
                <div>
                  <Dice dice={dice} title="Optional dice" factor={factor} />
                </div>
              </details>
            )
          )}
          {(healFormula || canBuff || harm || rest) && (
            <label className="row">
              <input
                type="checkbox"
                checked={self}
                onChange={(e) => apply(e.target.checked)}
              />
              Apply to me{" "}
              {canBuff && buff
                ? " · " +
                  (buff.value
                    ? buff.label + " " + buff.value
                    : "Remove " + buff.label)
                : ""}
              {canHeal
                ? " · HP " +
                  s.hp +
                  " → " +
                  Math.min(s.hp + healingAmount, s.build.maxHP)
                : healFormula
                  ? " · Roll to include healing"
                  : ""}
            </label>
          )}
          {healFormula && self && !canHeal && (
            <small>Roll the healing dice or uncheck to record use only.</small>
          )}
        </>
      )}
      <details className="adjust">
        <summary>Notes, rules & adjustments</summary>
        <div>
          {(rank || action) && (
            <a
              className="rulesource"
              target="_blank"
              rel="noreferrer"
              href={
                guide?.source ??
                "https://2e.aonprd.com/Search.aspx?q=" +
                  encodeURIComponent(spell?.label ?? name)
              }
            >
              Read {spell?.label ?? name} on Archives of Nethys ↗
            </a>
          )}
          {guide && <small>{guide.traits}</small>}
          {canAdjustCost && costPicker}
          {!custom && spending}
          {magic && guide && <small>{magic.dcText}</small>}
          {(held || bound) && (
            <label className="row">
              <input
                type="checkbox"
                checked={manipulate}
                onChange={(e) => setManipulate(e.target.checked)}
              />
              Manipulate trait · check the source
            </label>
          )}
          {s.turn && timing !== "Automatic" && !ready && !action?.timing && (
            <label className="row">
              <input
                type="checkbox"
                checked={externallyDisrupted}
                onChange={(e) => disrupt(e.target.checked)}
              />
              Disrupted by another effect · spend costs only
            </label>
          )}
          <label>
            Target or outcome (optional)
            <input
              placeholder="Record damage, conditions or a trigger"
              maxLength={240}
              value={note}
              onChange={(e) => write(e.target.value)}
            />
          </label>
        </div>
      </details>
      <Footer
        title="Review"
        disabled={
          disabled ||
          waiting ||
          (!disrupted && !!check && !hiddenCheck && !roll.ready) ||
          (!disrupted && !!strike && (!strike.ready || !strike.grade)) ||
          !canPay ||
          !!restriction ||
          (confirmSpell && !eligible) ||
          !!restrictedByBonds ||
          chooseCost ||
          (blockTraining && !exception) ||
          (sickened && self) ||
          !!(
            !disrupted &&
            self &&
            harm &&
            (!dice.value || dice.value.total <= 0)
          ) ||
          !!(!disrupted && self && healFormula && !canHeal)
        }
      />
    </form>
  );
}
