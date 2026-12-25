import { RecallHandoff } from "./campaign-room.tsx";
import { spellLimits } from "../../packages/content/spell-limits.ts";
import { checkOptions } from "../../packages/domain/skill-options.ts";
import { JourneyForm } from "./travel.tsx";
import { MoveForm } from "./movement.tsx";
import { specialSpeed } from "../../packages/domain/travel.ts";
import { EidolonStrike } from "./companions.tsx";
import { useActionResults } from "./action-results.tsx";
import { bravado } from "../../packages/domain/panache.ts";
import { curseValue } from "../../packages/domain/oracle.ts";
import { useSpellResolution } from "./spell-resolutions.tsx";
import { useCastReminders, useSpellTargets } from "./spell-targets.tsx";
import { GrabbedGrip, heldChoices, useFirmGrip } from "./grip.tsx";
import { maneuverNamed } from "../../packages/content/maneuvers.ts";
import { gripPenalty } from "../../packages/domain/grip.ts";
import {
  superstition,
  canHealFromRage,
} from "../../packages/domain/instinct.ts";
import {
  stockByName,
  consumableGuide,
  isStaff,
  staffEntry,
} from "../../packages/content/gear.ts";
import {
  patientTracker,
  temporaryGrant,
  rageOption,
  featDC,
  featCosts,
  featOutcome,
  limitText,
} from "../../packages/domain/feat-rules.ts";
import { useRecipient, useCataclysm } from "./spell-effects.tsx";
import {
  apprenticeWeapons,
  casterGuide,
  outcomeDamage,
} from "../../packages/domain/spell-effects.ts";
import {
  counteractGuide,
  counteractResult,
} from "../../packages/domain/counteract.ts";
import {
  drinkProfile,
  drinkChoices,
  clash,
  doseAction,
  contextualDrink,
  doseSkillGrade,
  type Drink,
} from "../../packages/domain/drinks.ts";
import {
  remedyTargets,
  remedyOutcome,
} from "../../packages/domain/remedies.ts";
import { incomingCheck } from "../../packages/domain/play.ts";
import {
  saveBenefit,
  saveOutcome,
} from "../../packages/domain/save-benefits.ts";
import { elixirProtection } from "../../packages/domain/elixirs.ts";
import { thrownGuide } from "../../packages/domain/bombs.ts";
import { BombStrike } from "./bomb.tsx";
import { currentMaxHP } from "../../packages/domain/health.ts";
import { recoveryInfo } from "../../packages/domain/knockout.ts";
import { restHealing } from "../../packages/domain/recovery.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { setSnares } from "../../packages/domain/snares.ts";
import { snares } from "../../packages/content/snares.ts";
import { talismans } from "../../packages/content/talismans.ts";
import { attached } from "../../packages/domain/talismans.ts";
import { sustained } from "../../packages/content/spell-durations.ts";
import { itemRules } from "../../packages/content/consumable-effects.ts";
import { StoredSpell, Supply } from "./supplies.tsx";
import { oils } from "../../packages/domain/oils.ts";
import { ApplyOil } from "./oils.tsx";
import { Attach, TalismanAction } from "./talismans.tsx";
import { PlaceSnare, TriggerSnare } from "./snare.tsx";
import { spellResult } from "../../packages/content/degree-effects.ts";
import { psiModes } from "../../packages/content/spell-grants.ts";
import { spellPersistent } from "../../packages/content/spell-guides.ts";
import { persistentText } from "../../packages/domain/persistent.ts";
import { splitFormula } from "../../packages/domain/damage.ts";
import { conditionTitle, durationText } from "../../packages/content/play.ts";
import { currentSkillRank } from "../../packages/domain/health.ts";
import { useVisibility } from "./visibility.tsx";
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
import {
  durability,
  durabilityText,
  unusable,
} from "../../packages/domain/durability.ts";
import { expendable } from "../../packages/domain/market.ts";
import {
  modifierText,
  plus,
  type Op,
  type Spell,
  type State,
} from "../../packages/domain/model.ts";
import {
  actionList,
  actionModifiers,
  diverseLore,
  maneuverWeapons,
  castingInfo,
  checkInfo,
  damageFactor,
  spellFactor,
  selfEffect,
  outcomeEffect,
  escapeTargets,
  escapeChecks,
  medicineDice,
} from "../../packages/domain/play.ts";
import {
  canAmp,
  castCost,
  effectiveRank,
} from "../../packages/domain/spells.ts";
import { staffOptions, staffSlots } from "../../packages/domain/staves.ts";
import { validSkill } from "../../packages/domain/progression.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { active, actionCost, unavailable } from "../../packages/domain/turn.ts";
import {
  Cost,
  ChooseCheck,
  D20,
  Dice,
  RulesLink,
  SpellVariant,
  useD20,
  useDice,
} from "./rolls.tsx";
import { Footer, useApp, type DialogState } from "./shared.tsx";
import {
  strikeFeats,
  strikeEligibility,
} from "../../packages/domain/strike-feats.ts";
import { mythicCost } from "../../packages/domain/feat-rules.ts";
import { paired } from "../../packages/domain/paired.ts";
import { PairedActivity } from "./paired.tsx";
import { useStrike } from "./strike.tsx";
import { Staff, chargeText } from "./staves.tsx";
import {
  Craft,
  CreateForgery,
  DCSuggestion,
  EarnIncome,
  Repair,
  Subsist,
  TreatDisease,
} from "./downtime.tsx";

import {
  playSpells,
  grantUses,
  type PlaySpell,
} from "../../packages/domain/gm-grants.ts";
import { GrantNotes } from "./gm-grants.tsx";

export function spellStatus(
  s: State,
  sp: PlaySpell,
  rank = sp.rank,
  amp = false,
) {
  const label = amp ? "Focus Points" : castCost(s, sp, rank);
  const pool = s.pools.find((x) => x.label === label);
  const cooldown =
    sp.label.toLowerCase() === "shield" && active(s, "Shield cooldown");
  const reason = cooldown
    ? "Shield on cooldown"
    : sp.spent && !sp.gm
      ? "Expended"
      : sp.spent || (label && !pool?.current)
        ? "No uses left"
        : "";
  const copies = sp.prepared
    ? s.spells.filter(
        (x) =>
          x.prepared &&
          x.cost === sp.cost &&
          x.label === sp.label &&
          x.rank === sp.rank &&
          x.source === sp.source,
      )
    : [];
  const cost = pool
    ? pool.label +
      " · " +
      (copies.length > 1 && copies.includes(sp)
        ? "Copy " + (copies.indexOf(sp) + 1) + " of " + copies.length
        : pool.current + "/" + pool.max + " left") +
      " · " +
      pool.recovery
    : sp.gm
      ? "GM granted · " + grantUses(sp.gm)
      : "No tracked cost";
  return {
    reason,
    text: [reason || (sp.prepared ? "Prepared" : ""), cost]
      .filter(Boolean)
      .join(" · "),
  };
}
export function itemStatus(x: Item): string {
  if (x.talismans)
    return (
      itemStatus({ ...x, talismans: undefined }) +
      " · " +
      x.talismans.join(", ")
    );
  const hp = durabilityText(x);
  if (hp && (unusable(x) || x.category === "Shields")) return hp;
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
  if (isStaff(x) && !staffEntry(x)) return "Reusable · Track charges manually";
  if (isStaff(x))
    return x.staff ? chargeText(x.staff.charges) : "Prepare daily";
  if (expendable(x)) return "Consumes 1 · " + x.quantity + " left";
  return (x.equipped ? "Equipped" : "Carried") + " · Reusable";
}

function Cast({ selection }: { selection: string }) {
  const [i, initial, boost] = selection.split("/");
  const index = Number(i);
  const {
      v: { state: s },
    } = useApp(),
    sp = playSpells(s)[index];
  const [rank, pick] = useState(initial ? Number(initial) : sp.rank),
    [amp, toggle] = useState(boost === "amp");
  const status = spellStatus(s, sp, rank, amp);
  const effective = effectiveRank(s, sp, rank);
  return (
    <>
      <b>
        {sp.label} · {sp.source} · Rank {effective}
      </b>
      {sp.gm && <GrantNotes grant={sp.gm} />}
      {!s.progress && s.candidate && (
        <small>
          Spell DC and attack await confirmation. Open Build → Review current
          level to use the imported values, or supply them at the table.
        </small>
      )}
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
  const profile = stockByName.get(x.stockId ?? x.label);
  const wand = x.category === "Wands",
    staff = !x.charges && isStaff(x),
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
      ? profile?.wandRank || Number(x.stockId?.match(/rank (\d+)/)?.[1]) || 1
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
  if (unusable(x) || x.broken) {
    return (
      <>
        <b>
          {x.label} · {itemStatus(x)}
        </b>
        {durability(x)?.hp === 0 ? (
          <small>A destroyed item can’t be repaired.</small>
        ) : (
          <button
            type="button"
            onClick={() => open("Use action", "Repair/" + index)}
          >
            Repair with Crafting
          </button>
        )}
        <button
          type="button"
          onClick={() => open("Manage item", String(index))}
        >
          Manage item
        </button>
      </>
    );
  }
  const supply =
    op?.kind === "use" && x.category === "Consumables"
      ? itemRules.get(x.stockId ?? x.label)
      : undefined;
  const dose =
    s.build.edition === "Remaster" && op?.kind === "use"
      ? drinkProfile(x.stockId ?? x.label)
      : undefined;
  const bomb =
    x.category === "Consumables" &&
    op?.kind === "use" &&
    thrownGuide(x.stockId ?? x.label);
  const blocked =
    (wand && (x.overcharged || x.quantity !== 1)) ||
    (staff && (!x.staff || !selected || !x.equipped));
  return (
    <>
      <b>
        {x.label} · {itemStatus(x)}
      </b>
      {profile?.source && (
        <div className="actionbrief">
          {!supply &&
            !bomb &&
            !dose &&
            !oils.has(profile.label) &&
            !talismans.has(profile.label) &&
            !snares.has(profile.label) &&
            consumableGuide(profile.label)?.use}{" "}
          {profile.detail}{" "}
          <a
            href={"https://2e.aonprd.com/" + profile.source}
            target="_blank"
            rel="noreferrer"
          >
            Item rules ↗
          </a>
        </div>
      )}
      {x.notes && <p>{x.notes}</p>}
      {staff && profile?.detail && !profile.source && (
        <small>{profile.detail}</small>
      )}
      {x.category === "Other" && !staff && !x.charges && (
        <small>
          Reusable item. For one-use gear, choose Consumables in Manage item.
        </small>
      )}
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
            Spend {chargeText(cost)}
            {slot && " and 1 slot"}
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
      ) : op?.kind === "use" && oils.has(x.stockId ?? x.label) ? (
        <ApplyOil index={index} label={x.stockId ?? x.label} />
      ) : op?.kind === "use" && talismans.has(x.stockId ?? x.label) ? (
        <Attach label={x.stockId ?? x.label} from={index} />
      ) : op?.kind === "use" && snares.has(x.stockId ?? x.label) ? (
        <PlaceSnare index={index} label={x.stockId ?? x.label} />
      ) : dose ? (
        <DrinkItem index={index} dose={dose} />
      ) : bomb ? (
        <BombStrike index={index} bomb={bomb} />
      ) : supply?.spellRank && !supply.ammo ? (
        <StoredSpell
          rule={supply}
          cast={(label) => (
            <Resolve
              key={label}
              name={label}
              rank={supply.spellRank}
              equipment
              op={op}
            />
          )}
        />
      ) : supply ? (
        <Supply index={index} rule={supply} />
      ) : (
        <Resolve
          key={choice}
          name={name}
          equipment
          itemCost={profile?.cost}
          rank={rank}
          op={op}
          protection={
            op?.kind === "use"
              ? elixirProtection(x.stockId ?? x.label)
              : undefined
          }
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
  if (panel.label === "Defend")
    return (
      <>
        <b>Defend · Half travel speed</b>
        <JourneyForm activity="Defend" />
      </>
    );
  if (panel.label === "Eidolon Strike") return <EidolonStrike />;
  if (panel.label === "Recover from persistent damage" && s.persistent?.length)
    return (
      <button type="button" onClick={() => open("Persistent damage")}>
        Resolve persistent damage
      </button>
    );
  if (s.build.edition === "Remaster") {
    if (panel.label === "Earn Income") return <EarnIncome />;
    if (panel.label === "Craft") return <Craft />;
    if (panel.label === "Create Forgery") return <CreateForgery />;
    if (panel.label === "Subsist") return <Subsist />;
    if (panel.label === "Treat Disease") return <TreatDisease />;
    if (panel.label === "Repair" || panel.label === "Quick Repair")
      return <Repair />;
  }
  if (panel.label === "Swim" && specialSpeed(s, "Swim"))
    return <MoveForm action="Swim" />;
  if (panel.label === "Wake to noise") return <NoiseCheck />;
  if (panel.label?.startsWith("Grip/"))
    return <GrabbedGrip index={Number(panel.label.slice(5))} />;
  if (panel.label?.startsWith("Repair/"))
    return <Repair index={Number(panel.label.slice(7))} />;
  const actions = actionList(s);
  const readied = panel.label === "Readied action" ? s.turn?.ready : undefined;
  const sub =
    readied &&
    actions.find(
      (a) =>
        a.name.toLowerCase() === readied.action.toLowerCase() &&
        (a.cost === 1 || a.cost === 0) &&
        !a.timing &&
        !a.benefit,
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
  if (
    action &&
    !readied &&
    attached(s).some((t) => t.name === action.name || t.remove === action.name)
  )
    return <TalismanAction name={action.name} />;
  const snare = setSnares(s).find((x) => x.name === action?.name);
  if (snare) return <TriggerSnare trap={snare} />;
  const granted = action && !readied && doseAction(s, action.name);
  if (granted) return <DoseAction item={granted} />;
  if (action && !readied && paired.has(action.name))
    return <PairedActivity action={action} />;
  if (action?.benefit) {
    const skill = action.name.match(/^Assurance \((.+)\)$/)?.[1];
    return (
      <>
        <b>{action.name}</b>
        <p>{action.hint}</p>
        <small>Benefit · No separate action cost</small>
        {action.name === "Snaptongue Tripkee" && (
          <button type="button" onClick={() => open("Use action", "Interact")}>
            Use Interact
          </button>
        )}
        {skill && (
          <button type="button" onClick={() => open("Roll check", skill)}>
            Check {skill}
          </button>
        )}
        <a target="_blank" rel="noreferrer" href={action.source}>
          Read the feat rules
        </a>
      </>
    );
  }
  if (action?.name === "Spellstrike" && !readied)
    return <Spellstrike action={action} />;
  const name = action?.name;
  const weaponFeat =
    !readied && name && strikeFeats.has(name) ? name : undefined;
  const mode = weaponFeat
    ? "feat:" + weaponFeat
    : readied && name?.toLowerCase() === "strike"
      ? "ready"
      : !readied && name?.startsWith("Vicious Swing")
        ? name === "Vicious Swing"
          ? "vicious"
          : "mauler"
        : !readied && name === "Exacting Strike"
          ? "exacting"
          : name === "Sudden Charge"
            ? "charge"
            : name === "Reactive Strike"
              ? "reaction"
              : name === "Hunter’s Aim"
                ? "aim"
                : name === "Flurry of Blows"
                  ? "flurry"
                  : name === "Hunted Shot"
                    ? "pair"
                    : undefined;
  const number =
    mode === "reaction" || weaponFeat === "Disrupt Prey"
      ? 0
      : Math.min(2, readied?.attacks ?? s.turn?.attacks ?? 0);
  const snapshot =
    mode === "reaction" &&
    s.progress?.feats.some((f) => f.label === "Snap Shot");
  const options = mode
    ? strikes(
        s,
        mode === "pair" || mode === "aim" || weaponFeat === "Disrupt Prey",
        {
          thrown: mode === "aim",
          distance: snapshot ? 5 : undefined,
          vicious: mode === "vicious" || mode === "mauler",
        },
      )
        .map((a, i) => ({ a, i }))
        .filter(({ a }) =>
          weaponFeat
            ? strikeEligibility(weaponFeat, a)
            : mode === "ready" || mode === "exacting"
              ? true
              : mode === "reaction"
                ? !a.ranged || (snapshot && a.weapon && !a.reloadLeft)
                : mode === "charge" || mode === "vicious" || mode === "mauler"
                  ? !a.ranged
                  : name === "Flurry of Blows"
                    ? !a.weapon
                    : a.ranged &&
                      (name !== "Hunted Shot" ||
                        (a.reload === 0 && (!a.repeating || a.shots >= 2))),
        )
    : [];
  return (
    <>
      {action && (
        <b>{action.name.replace(/^Sustain · Sustaining /, "Sustain · ")}</b>
      )}
      {name === "Retraining" && (
        <button onClick={() => go("Build")}>Open Build to retrain</button>
      )}
      {(name === "Shield Block" || name === "Reactive Shield") && (
        <button onClick={() => open("Incoming effect", "Weapon attack")}>
          Resolve incoming attack
        </button>
      )}
      {mode && !!options.length && (
        <>
          <p>{action?.hint}</p>
          {snapshot && (
            <small>
              Snap Shot permits a ranged weapon against an adjacent target.
            </small>
          )}
          {options.map(({ a, i }) => (
            <button
              key={i}
              onClick={() =>
                open("Roll check", "strike/" + i + "/" + number + "/" + mode)
              }
            >
              {a.name} · {plus(a.attacks[number])}
              {mode === "pair" || mode === "flurry"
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
      {name === "Hunted Shot" && !options.length && (
        <small role="alert">
          Equip a ranged weapon with Reload 0 for Hunted Shot. You need two
          shots.
        </small>
      )}
      {mode === "charge" && (
        <small>
          Use the form below if you finish the movement without making the
          Strike.
        </small>
      )}
      {(!mode ||
        (!options.length && name !== "Hunted Shot") ||
        mode === "charge") && (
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
  const spells = playSpells(s).flatMap((spell, index) => {
    const rank = effectiveRank(s, spell);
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
  itemCost?: number;
  rank?: number;
  spell?: Spell;
  op?: Op;
  disabled?: boolean;
  action?: Activity;
  healing?: string;
  protection?: ReturnType<typeof elixirProtection>;
  strike?: ReturnType<typeof useStrike>;
};
function Resolve(props: Props) {
  const {
    v: { state: s },
  } = useApp();
  const weapons =
    (props.spell?.label ?? props.name).toLowerCase() ===
    "hand of the apprentice"
      ? apprenticeWeapons(s)
      : [];
  const [selected, setVariant] = useState<string>();
  const choices = psiModes(
    (props.spell?.label ?? props.name).trim().toLowerCase(),
    !!props.spell && canAmp(s, props.spell),
    props.op?.kind === "cast" && !!props.op.amp,
  );
  const variant =
    choices && !choices.includes(selected ?? "") ? choices[0] : selected;
  return (
    <>
      {weapons.length > 0 && (
        <label>
          Held weapon
          <Select
            value={variant ?? weapons[0].name}
            onChange={(e) => setVariant(e.target.value)}
          >
            {weapons.map((w) => (
              <option key={w.itemIndex}>{w.name}</option>
            ))}
          </Select>
        </label>
      )}
      {props.rank &&
        (!props.strike || props.spell?.label.toLowerCase() === "ignition") && (
          <SpellVariant
            choices={choices}
            rank={props.rank}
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
  itemCost,
  rank,
  spell,
  op,
  disabled,
  action,
  healing,
  protection,
  strike,
  variant,
}: Props & { variant?: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [label, rename] = useState(name);
  const [cost, changeCost] = useState(
    action?.cost ??
      (rank
        ? (casterGuide(s, spell?.label ?? name, rank, 2, variant)?.actions ?? 2)
        : (itemCost ?? 1)),
  );
  const guide = rank
    ? casterGuide(
        s,
        spell?.label ?? name,
        rank,
        strike ? 1 : cost > 0 ? cost : 2,
        variant,
        op?.kind === "cast" ? spell : undefined,
      )
    : undefined;
  const [triggerDamage, triggerDamageChange] = useState("");
  if (guide && name.toLowerCase() === "retributive pain" && +triggerDamage > 0)
    guide.damage = String(Math.floor(+triggerDamage / 2));
  const custom =
    !guide && !healing && !protection && (!action || action.chooseCost);
  const [addRoll, setAddRoll] = useState(!equipment || !!rank);
  const [manualDefense, setDefense] = useState<Defense>(strike ? "AC" : "None");
  const [basic, toggleBasic] = useState(false);
  const defense = guide?.defense ?? manualDefense;
  const save = defense !== "None" && defense !== "AC";
  const spellFailed =
    !!strike && (strike.missedTarget || strike.grade === "Critical failure");
  const targetRoll = save && !spellFailed;

  const maneuver = guide?.maneuver ?? (action && maneuverNamed(name));
  const [repeatDisarm, repeat] = useState(false);
  const [usingWeapon, selectWeapon] = useState(-1);
  const [drop, chooseDrop] = useState(false);
  const [releaseIndex, selectRelease] = useState(-1);
  const releasable = action?.name === "Release" ? heldChoices(s) : [];
  const release = releasable.find((item) => item.index === releaseIndex);
  const options = maneuver && !guide ? maneuverWeapons(s, maneuver) : [];
  const weapon = options.find((w) => w.index === usingWeapon);
  const mapStep = weapon?.agile ? 4 : 5;
  const repeatMods =
    maneuver === "Disarm" && repeatDisarm
      ? [{ source: "Weakened grip", type: "circumstance", value: 2 }]
      : [];
  const spellName = (spell?.label ?? name).replaceAll("’", "'").toLowerCase();
  const apprentice =
    spellName === "hand of the apprentice" ? apprenticeWeapons(s) : [];
  const hurled = apprentice.find((w) => w.name === variant) ?? apprentice[0];
  const magic = rank
    ? castingInfo(s, spell, [
        ...(hurled?.itemIndex !== undefined
          ? gripPenalty(s.items[hurled.itemIndex])
          : repeatMods),
        ...(curseValue(s, "Tempest") >= 2 &&
        variant !== "Melee attack" &&
        spellLimits(spellName, rank, cost, variant).feet
          ? [{ source: "Cursebound", type: "circumstance", value: -2 }]
          : []),
      ])
    : undefined;
  const counteract =
    rank && !strike ? counteractGuide(spellName, rank) : undefined;
  const [targetRank, setTargetRank] = useState("");
  const escapeOptions = name === "Escape" ? escapeChecks(s) : undefined;
  const symphony =
    spellName === "symphony of the unfettered heart" && !!counteract;
  const [sustain, pickSustain] = useState("");
  const due =
    spellName === "cackle" && op?.kind === "cast"
      ? s.effects.filter(
          (e) =>
            e.sustainLimit &&
            e.until &&
            e.until < e.sustainLimit &&
            e.until <= s.time + 6,
        )
      : [];
  const performance =
    !!guide &&
    ["lingering composition", "fortissimo composition"].includes(spellName);
  const [check, select] = useState(
    performance || symphony || (guide && spellName === "counter performance")
      ? "Performance"
      : escapeOptions
        ? escapeOptions[0]
        : counteract
          ? "Counteract"
          : (action?.check ??
            (!strike && guide?.defense === "AC"
              ? "Spell attack"
              : name === "Strike"
                ? "Custom"
                : "")),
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
  const restraints = name === "Escape" ? escapeTargets(s) : [];
  const [restraint, chooseRestraint] = useState(restraints[0]?.key);
  const escaping = restraints.find((x) => x.key === restraint);
  const [gm, sendToGM] = useState(!!action?.secret);
  const [manualAttack, setManualAttack] = useState(false);
  const [pool, spend] = useState("");
  const [target, setTarget] = useState<Degree | "">("");
  const trackSummon =
    !!guide &&
    sustained.has(name.toLowerCase()) &&
    /^(summon |phantasmal minion|illusory creature)/i.test(name);
  const trackEidolon =
    !!guide &&
    (spellName === "boost eidolon" || spellName === "reinforce eidolon");
  const [self, apply] = useState(
    !!maneuver ||
      trackSummon ||
      trackEidolon ||
      !!healing ||
      !!protection ||
      [
        "kip up",
        "hop up",
        "raise symbol",
        "shed tail",
        "bon mot",
        "delay trap",
        "shake it off",
        "shield",
        "gravity weapon",
        "sure strike",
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
          !!action?.traits?.includes("Manipulate") ||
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
    rank &&
    s.build.edition === "Remaster" &&
    (active(s, "Stupefied") ||
      (curseValue(s, "Lore") >= 4 ? { value: 1 } : undefined));
  const tuberculosis = s.afflictions?.find(
    (a) => a.profile === 29 && !a.onset,
  )?.stage;
  const traits =
    guide?.traits.toLowerCase() ??
    action?.traits?.join(" ").toLowerCase() ??
    "";
  const cough =
    traits.includes("concentrate") && (rank || equipment)
      ? tuberculosis === 3
        ? 15
        : tuberculosis === 2
          ? 5
          : 0
      : 0;
  const deaf = traits.includes("auditory") && !!active(s, "Deafened");
  const dreaming =
    traits.includes("concentrate") && active(s, "Disrupted concentration");
  const curse =
    manipulate && active(s, "Silver weakness")?.origin === "Bestial Curse";
  const flatDC = Math.max(
    dreaming || curse ? 5 : 0,
    stupefied ? 5 + stupefied.value : 0,
    gripCheck || deaf ? 5 : 0,
    cough,
  );
  const flatLabel = [
    dreaming && "Veil of Dreams",
    curse && "Bestial Curse",
    deaf && "Deafened",
    !!cough && "Tuberculosis",
    gripCheck && "Grabbed",
    stupefied && "Stupefied",
  ]
    .filter(Boolean)
    .join(" + ");
  const disrupted =
    externallyDisrupted || flatDC > 20 || !!(flat && +flat < flatDC);
  const [map, setMap] = useState(Math.min(2, s.turn?.attacks ?? 0));
  const isAttack =
    !!strike ||
    check === "Spell attack" ||
    action?.attack ||
    manualAttack ||
    !!guide?.strikes;
  const grip = useFirmGrip(!maneuver && validSkill(check));
  const lore = diverseLore(s, name, check);
  const modifiers = actionModifiers(s, action?.name);
  const [outsideSpecialty, setOutsideSpecialty] = useState(false);
  const diverse = outsideSpecialty && lore;
  const info =
    counteract && !symphony
      ? {
          total: magic?.counteract ?? null,
          explanation:
            "Spellcasting attribute and proficiency plus current check penalties. Include specific counteract modifiers. No multiple attack penalty.",
        }
      : check === "Spell attack"
        ? {
            total: magic?.attack ?? null,
            explanation:
              magic?.attackText ?? "Enter your spell attack modifier.",
          }
        : checkInfo(s, check, [
            ...modifiers,
            ...(diverse ? [diverse] : []),
            ...contextualDrink(s, name, check),
            ...(bravado(s, name)
              ? [
                  {
                    source: "Stylish combatant",
                    type: "circumstance",
                    value: 1,
                  },
                ]
              : []),
            ...repeatMods,
            ...(weapon?.modifiers ?? grip.modifiers),
          ]);
  const mod =
    info.total === null
      ? null
      : info.total -
        (isAttack ? map * mapStep : 0) -
        (name === "Legendary Negotiation" || name === "Legendary Negotiator"
          ? 5
          : 0);
  const nausea =
    name === "Retch" || name === "Shake It Off"
      ? s.effects.filter((e) => e.label === "Sickened")
      : [];
  const [sickeningSource, pickCause] = useState(
    active(s, "Sickened")?.origin ?? "",
  );
  const recoveryDC = (source: string) =>
    nausea.find((e) => (e.origin ?? "") === source)?.sourceDC ??
    s.afflictions?.find((a) => a.label === source)?.dc;
  const sourceDC = nausea.length ? recoveryDC(sickeningSource) : escaping?.dc;
  const roll = useD20(
    mod,
    name === "Recovery check"
      ? String(active(s, "Dying") ? recoveryInfo(s).dc : 11)
      : sourceDC !== null && sourceDC !== undefined
        ? String(sourceDC)
        : action?.dc
          ? String(action.dc)
          : "",
    check,
    gm || strike || rank ? undefined : check,
    !strike &&
      (check === "Spell attack" ||
        (isAttack && !validSkill(check) && name !== "Escape"))
      ? 0
      : undefined,
  );
  const visibility = useVisibility(
    !strike && check === "Spell attack",
    roll.sure,
  );
  const rolledGrade =
    visibility.failed || visibility.waiting || gm
      ? undefined
      : targetRoll
        ? target || undefined
        : (strike?.grade ??
          (check && roll.grade
            ? doseSkillGrade(s, check, roll.grade, name)
            : undefined));
  const canDrop = !!weapon && rolledGrade === "Critical failure";
  const dropping = canDrop && drop;
  const grade = dropping ? "Failure" : rolledGrade;
  const results = useActionResults(s, action?.name, grade);
  const resolution = useSpellResolution(
    s,
    guide && !strike ? spellName : "",
    rank ?? 0,
    variant,
    false,
    guide?.actions ?? 2,
    performance && check === "Performance" ? grade : undefined,
  );
  const outcome =
    counteract && rank && grade
      ? counteractResult(
          rank,
          grade,
          targetRank === "" ? undefined : +targetRank,
          spellName === "sound body" ||
            spellName === "clear mind" ||
            spellName === "sure footing",
        )
      : guide && grade
        ? spellResult(spellName, grade, variant)
        : action && grade
          ? (featOutcome(s, name, grade) ??
            actionOutcome(name, grade, currentSkillRank(s, check)))
          : undefined;
  const conditionSpell =
    spellName === "sound body" ||
    spellName === "clear mind" ||
    spellName === "sure footing" ||
    symphony;
  const recipient = useRecipient(
    s,
    guide && !strike ? spellName : "",
    rank ?? 0,
    variant,
    !counteract ||
      (conditionSpell
        ? !!grade &&
          grade !== "Critical failure" &&
          (!targetRank || !!outcome?.startsWith("Counteracted"))
        : !grade || !targetRank || !!outcome?.startsWith("Counteracted")),
    conditionSpell
      ? {
          outcome,
          choose: (dc, rank) => {
            roll.setDC(String(dc ?? ""));
            setTargetRank(String(rank ?? ""));
            roll.changeFace("");
            apply(true);
          },
        }
      : undefined,
    true,
  );
  const [fortitude, setFortitude] = useState<Degree | "">("");
  const followUp =
    spellName === "disintegrate" &&
    variant !== "Object or force construct" &&
    rank &&
    defense === "AC" &&
    (grade === "Success" || grade === "Critical success")
      ? spellGuide(
          "Disintegrate",
          rank,
          2,
          grade === "Critical success"
            ? "Save after critical hit"
            : "Save after hit",
        )
      : undefined;
  const extended =
    name === "Treat Wounds" &&
    +minutes >= 60 &&
    (grade === "Success" || grade === "Critical success");
  const factor =
    spellName === "electric arc" && resolution.count === 2
      ? 1
      : extended
        ? 2
        : spellFailed
          ? 0
          : followUp && fortitude
            ? spellFactor(followUp, fortitude)
            : guide
              ? spellFactor(guide, grade)
              : damageFactor(
                  check === "Spell attack" ? "AC" : defense,
                  save && basic,
                  grade,
                );
  const medicine = name === "Battle Medicine" || name === "Treat Wounds";
  const [patient, setPatient] = useState("");
  const patientName = medicine ? (self ? "Self" : patient.trim()) : "";
  const tracker = patientTracker(s, name, patientName);
  const nightHealing = name === "Long-Term Rest" ? restHealing(s) : undefined;
  const rest =
    nightHealing !== undefined && timed && +minutes === 1440
      ? nightHealing * 2
      : undefined;
  const dayRest = self && rest !== undefined;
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
          (followUp && fortitude
            ? followUp.damage
            : outcomeDamage(guide, grade)) ||
          (name === "Trip" && grade === "Critical success" ? "1d6" : "");
  const sting = !!guide && spellName === "spider sting" && !spellFailed;
  const piercing = useDice(sting ? "1d4" : "");
  const split = guide && splitFormula(guide.type, guide.damage);
  const secondPart =
    spellName === "live wire" && grade === "Failure" ? undefined : split?.[1];
  const secondDice = useDice(secondPart?.formula);
  const dice = useDice(split?.[0].formula ?? preset);
  const cast = {
    s,
    key: guide && !strike ? spellName : "",
    rank: rank ?? 0,
    spell: op?.kind === "cast" ? spell : undefined,
    grade,
    dc: magic?.dc,
  };
  const targets = useSpellTargets({
    ...cast,
    count: resolution.count,
    actions: guide?.actions ?? 2,
    total: dice.value?.total,
  });
  const reminders = useCastReminders({
    ...cast,
    variant,
    outcome,
    self,
    save: !!rank && targetRoll,
    attack: !!rank && check === "Spell attack",
  });
  const ongoing =
    rank && grade && !spellFailed && !disrupted
      ? spellPersistent(spellName, rank, grade, variant)
      : undefined;
  const ongoingText = ongoing
    ? "Persistent " + ongoing.label + " · " + persistentText(ongoing)
    : "";
  const cataclysm = useCataclysm(variant, factor, !!active(s, "Fiery Body"));
  const cat = !!guide && spellName === "cataclysm" && !!factor;
  const mishap =
    guide?.maneuver && !spellFailed
      ? outcomeEffect(s, guide.maneuver, grade)
      : undefined;
  const effects =
    grade && !spellFailed && !disrupted && (targetRoll || defense === "AC")
      ? (guide?.effects?.(grade) ?? [])
      : [];
  const describeEffect = (x: (typeof effects)[number]) =>
    x.adjustment
      ? x.label + " · " + modifierText(x.adjustment)
      : conditionTitle(x.label, x.value, !!x.seconds);
  const [restoreCaster, setRestoreCaster] = useState(false);
  const personalHealing =
    rank && s.hp < currentMaxHP(s) && !strike
      ? spellName === "harm" &&
        guide?.damage &&
        s.progress?.feats.some((f) => f.label === "Sap Life")
        ? "Sap Life · I am living and damaged a living target"
        : spellName === "heal" &&
            guide?.healing &&
            cost < 3 &&
            !self &&
            s.progress?.feats.some((f) => f.label === "Communal Healing")
          ? "Communal Healing · I am another willing living creature in range"
          : undefined
      : undefined;
  const canHeal =
    !!rest || (!!healFormula && !!dice.value && dice.value.total > 0);
  const buff: ReturnType<typeof selfEffect> =
    protection?.effect ||
    (action &&
      outcomeEffect(
        s,
        name,
        grade,
        restraint,
        nausea.length ? sickeningSource : undefined,
      )) ||
    mishap ||
    (guide
      ? recipient.buff
      : rank || action
        ? selfEffect(s, name, rank)
        : undefined);
  const hint =
    (counteract && guide ? guide.hint : counteract) ??
    protection?.hint ??
    action?.hint ??
    guide?.hint ??
    (rank
      ? "Check spell traits, action cost, target and effects. Use the appropriate check or enter dice below."
      : healing
        ? "Drink or administer to another creature. Check whether you need to draw it first."
        : "Review activation requirements and select any rolls.");
  const canBuff = buff && !!(buff.value || active(s, buff.label));
  const canPay = !pool || !!s.pools.find((p) => p.label === pool)?.current;

  const healingAmount =
    rest ?? (canHeal ? dice.value!.total * (extended ? 2 : 1) : 0);
  const sickened = !!(
    s.build.edition === "Remaster" &&
    active(s, "Sickened") &&
    (healing || protection)
  );
  const restrictedByBonds =
    bound &&
    (manipulate || isAttack) &&
    !["Escape", "Force Open"].includes(name);
  const [replaceTemp, setReplaceTemp] = useState(false);
  const [instinct, useInstinct] = useState(false);
  const rage = action && rageOption(s, name);
  const grant = action && temporaryGrant(s, name);
  const restriction =
    unavailable(s, cost, label, timing) ||
    (guide?.traits.includes("concentrate") &&
    active(s, "Rage") &&
    !active(s, "Moment of Clarity")
      ? "Cannot concentrate during Rage"
      : "");
  const usesTrigger = ready || (timing === "Triggered free" && !action?.timing);
  const hiddenCheck = gm && action?.secret && !!check;
  const secretOmen = hiddenCheck && validSkill(check) && active(s, "Ill Omen");
  const trained = !!(check && currentSkillRank(s, check));
  const requiredRank = medicine
    ? (({ 20: 2, 30: 3, 40: 4 } as Record<number, number>)[+roll.dc] ?? 1)
    : 1;
  const blockTraining = !!(
    check &&
    action?.trained &&
    s.progress &&
    (!trained || currentSkillRank(s, check) < requiredRank)
  );
  const [exception, allowException] = useState(false);
  const [eligible, confirmEligibility] = useState(false);
  const confirmSpell = !!strike && !guide;
  const alternatives = checkOptions(s, name, action?.check);
  const skillChoice =
    [
      "Aid",
      "Escape",
      "Recall Knowledge",
      "Arrest a Fall",
      "Identify Magic",
      "Recognize Spell",
      "Magus’s Analysis",
      "Divine Disharmony",
      "Decipher Writing",
      "Subsist",
      "Earn Income",
      "Learn a Spell",
      "Investigate",
    ].includes(name) || !!alternatives;
  const difficulty = counteract
    ? "Target effect DC"
    : (featDC[name] ??
      (
        {
          Trip: "Target Reflex DC",
          Disarm: "Target Reflex DC",
          Grapple: "Target Fortitude DC",
          Reposition: "Target Fortitude DC",
          Shove: "Target Fortitude DC",
          Demoralize: "Target Will DC",
          Feint: "Target Perception DC",
          Steal: "Target Perception DC",
          "Pick a Lock": "Lock DC",
          "Tumble Through": "Target Reflex DC",
          "Shake It Off": "Source DC",
          Retch: "Source DC",
          Escape: "Escape DC",
        } as Record<string, string>
      )[name]);
  const fixedDc = (!!action?.dc && !medicine) || name === "Recovery check";
  const needsDC =
    medicine ||
    name === "Shake It Off" ||
    name === "Retch" ||
    timing === "Automatic";
  const chooseCheck = (
    <ChooseCheck
      value={check}
      selectedTotal={diverse || modifiers.length ? info.total : undefined}
      modifiers={modifiers}
      change={(x) => {
        select(x);
        roll.changeFace("");
      }}
      choices={alternatives ?? escapeOptions}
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
  const spending = !op && !mythicCost.has(name) && s.pools.length > 0 && (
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
  const allowedCosts =
    guide?.variable ??
    (action && !ready ? featCosts.get(action.name) : undefined);
  const canAdjustCost =
    !custom && !allowedCosts && !timed && !action?.timing && !strike && !ready;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const ops: Op[] = [];
        if (op) {
          let committed: Op =
            op.kind === "cast" && disrupted ? { ...op, disrupted: true } : op;
          if (op.kind === "cast" && !disrupted && !visibility.failed) {
            if (
              performance &&
              check === "Performance" &&
              grade &&
              spell?.cost &&
              s.pools.some(
                (p) => p.label === spell.cost && p.recovery === "Refocus",
              )
            )
              committed = { ...op, performance: grade };
            if (sustain && due.some((e) => e.label === sustain))
              committed = { ...op, sustain };
          }
          ops.push(committed);
        }
        if (pool) ops.push({ kind: "resource", label: pool, delta: -1 });
        const detail = visibility.failed
          ? "Target missed"
          : disrupted
            ? "Disrupted"
            : [
                note,
                variant,
                resolution.detail,
                reminders.detail,
                targets.detail,
                release?.name,
                weapon &&
                  (dropping
                    ? "Drop " + weapon.name + " to take a failure"
                    : weapon.name),
                repeatDisarm && "Target has a weakened grip",
                results.detail,
                diverse && "Diverse Lore −2",
                hiddenCheck
                  ? "GM rolls " +
                    check +
                    (diverse && info.total !== null
                      ? " " + plus(info.total)
                      : "") +
                    " in secret"
                  : "",
                blockTraining && exception ? "Training exception" : "",
                outcome,
                targetRoll && target && !targets.shared
                  ? defense + " · " + target
                  : "",
                followUp && fortitude && "Fortitude · " + fortitude,
                cat &&
                  cataclysm.complete &&
                  cataclysm.parts
                    .map((x) => x.type + " " + x.amount)
                    .join(", "),
                effects.map(describeEffect).join(", "),
                ongoingText,
              ]
                .filter(Boolean)
                .join(" · ");
        ops.push({
          kind: "activity",
          label: label.trim(),
          bravado:
            grade && !disrupted && bravado(s, label.trim()) ? grade : undefined,
          patient: patientName || undefined,
          instinct: rage?.choice && instinct ? true : undefined,
          replaceTemp: grant && replaceTemp ? true : undefined,
          cost,
          timing,
          trigger: usesTrigger ? trigger : undefined,
          readyAction: ready ? readyAction : undefined,
          failedEscape:
            name === "Escape" && grade === "Critical failure"
              ? true
              : undefined,
          attacks:
            !disrupted && isAttack && cost !== -1
              ? strike ||
                spellName === "flurry of claws" ||
                guide?.strikes === 2
                ? 2
                : 1
              : 0,
          detail: detail.slice(0, 600),
        });
        if (flatDC && flatDC <= 20 && !externallyDisrupted)
          ops.push({
            kind: "check",
            flat: true,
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
        if (!disrupted && visibility.check) ops.push(visibility.check);
        if (!disrupted && !visibility.failed) {
          ops.push(...resolution.ops);
          ops.push(...reminders.ops, ...targets.ops);
          ops.push(...results.ops);
          if (strike) ops.push(...strike.ops(0, ""));
          if (check && !hiddenCheck)
            ops.push(
              roll.op(
                name === "Recall Knowledge" ? check + " · " + name : check,
              ),
            );
          if (dropping && weapon)
            ops.push({ kind: "grip", action: "Drop", index: weapon.index });
          if (release)
            ops.push({ kind: "grip", action: "Drop", index: release.index });
          if (secretOmen) ops.push({ kind: "secretSkill", label: check });
          if (dayRest) ops.push({ kind: "longTermRest" });
          else if (timed && +minutes > 0)
            ops.push({ kind: "advance", seconds: 60 * Number(minutes) });
          if (sting) ops.push(...piercing.ops("Spider Sting · piercing"));
          if (factor && !hiddenCheck && !targets.barrage)
            ops.push(
              ...dice.ops(
                harm
                  ? "Treatment damage"
                  : healFormula
                    ? "Healing"
                    : guide?.type
                      ? (split?.[0].type ?? guide.type) + " damage"
                      : label + " dice",
                factor,
              ),
            );
          if (secondPart && factor)
            ops.push(...secondDice.ops(secondPart.type + " damage", factor));
          if (cat && cataclysm.complete) ops.push(...cataclysm.ops);
          if (self && guide && !mishap) ops.push(...recipient.ops);
          else if (self && escaping && canBuff) ops.push(...escaping.removes);
          else if (self && canBuff && buff) {
            const old = s.effects.find(
              (x) => x.label === buff.label && x.origin === buff.origin,
            );
            if (
              !old ||
              old.value !== buff.value ||
              old.until !== (buff.seconds ? s.time + buff.seconds : null)
            )
              ops.push({ kind: "condition", ...buff });
          }
          if (restoreCaster && personalHealing && rank)
            ops.push({ kind: "heal", amount: rank, magical: true });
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
          if (!dayRest && self && canHeal && s.hp < currentMaxHP(s))
            ops.push({
              kind: "heal",
              amount: healingAmount,
              magical: rank || /^healing potion/i.test(name) ? true : undefined,
            });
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
            {s.turn &&
            !s.turn.manualActions &&
            !timed &&
            cost > 0 &&
            !restriction
              ? " · " + (s.turn.actions - cost) + " left after use"
              : ""}
            {mythicCost.has(name) && " · Spend 1 Mythic Point"}
            {pool && " · Spend 1 " + pool}
          </b>
        )}
        <span>{hint}</span>
        {action?.source && (
          <small>
            {action.frequency ? limitText(action.frequency) + " · " : ""}
            {action.traits?.length ? action.traits.join(" · ") + " · " : ""}
            <a href={action.source} target="_blank" rel="noreferrer">
              Feat rules
            </a>
          </small>
        )}
      </div>
      {spellName === "hand of the apprentice" && !!guide && !hurled && (
        <b>Equip a melee weapon you are trained to use.</b>
      )}
      {!disrupted && !visibility.failed && resolution.controls}
      {!disrupted && !visibility.failed && reminders.controls}
      {!disrupted && due.length > 0 && (
        <label>
          Spell to Sustain
          <Select value={sustain} onChange={(e) => pickSustain(e.target.value)}>
            <option value="">Resolve at the table</option>
            {due.map((e) => (
              <option key={e.label}>{e.label}</option>
            ))}
          </Select>
        </label>
      )}
      {releasable.length > 0 && (
        <label>
          Item to drop
          <Select
            value={releaseIndex}
            onChange={(e) => selectRelease(+e.target.value)}
          >
            <option value={-1}>Release without dropping tracked gear</option>
            {releasable.map(({ index, name }) => (
              <option key={index} value={index}>
                {name}
              </option>
            ))}
          </Select>
          <small>
            Release doesn’t trigger reactions to manipulate actions.
          </small>
        </label>
      )}
      {rage && (
        <small>
          Rage · +{rage.choice && !instinct ? 2 : rage.amount} melee damage for
          up to 1 minute. Halve for agile attacks.
        </small>
      )}
      {rage && superstition(s) && (
        <small>
          Superstition · +2 status to saves against magic. Willingly accepting
          magic keeps you frightened 1 or higher while it lasts.{" "}
          {canHealFromRage(s) && grant?.amount && (!s.temp || replaceTemp)
            ? "Also heal " +
              grant.amount +
              " HP, up to your healing limit. This can happen once every 10 minutes."
            : ""}
        </small>
      )}
      {rage?.choice && (
        <label className="row">
          <input
            type="checkbox"
            checked={instinct}
            onChange={(e) => useInstinct(e.target.checked)}
          />
          {rage.choice} · +{rage.amount}
        </label>
      )}
      {!!grant?.amount &&
        (s.temp ? (
          <label className="row">
            <input
              type="checkbox"
              checked={replaceTemp}
              onChange={(e) => setReplaceTemp(e.target.checked)}
            />
            Replace {s.temp} temporary HP with {grant.amount} from{" "}
            {grant.source}
          </label>
        ) : (
          <small>
            Gain {grant.amount} temporary HP from {grant.source}.
          </small>
        ))}
      {rage && !grant?.amount && (
        <small>Rage is available again. Temporary HP cannot refresh yet.</small>
      )}
      {restriction && <small role="alert">{restriction}</small>}
      {allowedCosts && !strike && (
        <label>
          Actions to spend
          <Select value={cost} onChange={(e) => changeCost(+e.target.value)}>
            {allowedCosts.map((n) => (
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
        <small>
          Equip an intact shield in Inventory to apply its AC bonus.
        </small>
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
      {nausea.length > 1 && (
        <label>
          Source of Sickened
          <Select
            value={sickeningSource}
            onChange={(e) => {
              const source = e.target.value;
              pickCause(source);
              roll.setDC(String(recoveryDC(source) ?? ""));
              roll.changeFace("");
            }}
          >
            {nausea.map((x) => (
              <option key={x.origin ?? ""} value={x.origin ?? ""}>
                {x.origin ?? "Unspecified"} · Sickened {x.value}
              </option>
            ))}
          </Select>
        </label>
      )}
      {name === "Escape" && restraints.length > 0 && (
        <label>
          Restraint to remove on success
          <Select
            value={restraint}
            onChange={(e) => {
              chooseRestraint(e.target.value);
              roll.setDC(
                String(
                  restraints.find((x) => x.key === e.target.value)?.dc ?? "",
                ),
              );
              roll.changeFace("");
            }}
          >
            {restraints.map((x) => (
              <option key={x.key} value={x.key}>
                {x.label}
              </option>
            ))}
          </Select>
          {escaping && (
            <small>
              Success ends {escaping.removes.map((x) => x.label).join(" and ")}.
              {escaping.label === "Tangle Vine" &&
                !escaping.dc &&
                " Use the caster’s spell DC."}
            </small>
          )}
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
        <>
          {!self && (
            <label>
              Patient name (optional)
              <input
                value={patient}
                maxLength={80}
                placeholder="Name to track immunity"
                onChange={(e) => setPatient(e.target.value)}
              />
            </label>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={self}
              onChange={(e) => apply(e.target.checked)}
            />
            Treat myself · apply the result and track immunity
          </label>
          {self && canHeal && (
            <small>
              HP {s.hp} → {Math.min(currentMaxHP(s), s.hp + healingAmount)}
              {name === "Treat Wounds" && active(s, "Wounded")
                ? " · Remove Wounded"
                : ""}
            </small>
          )}
          {tracker &&
            (tracker.remaining ? (
              <small role="alert">
                This patient is immune to {name} for{" "}
                {Math.ceil(tracker.remaining / 60)} more minutes.
              </small>
            ) : (
              <small>
                {tracker.label} ·{" "}
                {tracker.seconds === 86400
                  ? "24 hours"
                  : tracker.seconds / 60 +
                    " minutes from the start of treatment"}
              </small>
            ))}
          {name === "Treat Wounds" &&
            (grade === "Success" || grade === "Critical success") && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={extended}
                  onChange={(e) => setMinutes(e.target.checked ? "60" : "10")}
                />
                Continue treatment for an hour · double healing
              </label>
            )}
          <small>
            {check} · trained DC 15, expert DC 20 (+10 HP), master DC 30 (+30),
            legendary DC 40 (+50). Check patient immunity. Critical failure
            deals 1d8.
          </small>
        </>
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
      {!waiting && !disrupted && visibility.fields}
      {waiting ? (
        <small>Pass this flat check before resolving the action.</small>
      ) : disrupted ? (
        <b>
          {rank ? "Spell" : "Action"} disrupted. Committed costs are still
          spent.
        </b>
      ) : visibility.failed || visibility.waiting ? null : (
        <>
          {strike?.fields}
          {spellFailed && !strike?.missedTarget && (
            <b>Critical miss · spell disrupted.</b>
          )}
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
            </>
          )}
          {targets.controls}
          {followUp && (
            <label>
              Target Fortitude save {magic ? " · DC " + magic.dc : ""} before
              hit adjustment
              <Select
                value={fortitude}
                onChange={(e) => setFortitude(e.target.value as Degree | "")}
              >
                <option value="">Resolve at the table</option>
                {degrees.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          )}
          {cat && cataclysm.controls}
          {ongoing && <b className="outcome">{ongoingText} each turn</b>}
          {effects.length > 0 && (
            <b className="outcome">
              {effects
                .map(
                  (x) =>
                    "Target gains " +
                    describeEffect(x) +
                    (x.seconds ? " for " + durationText(x.seconds) : ""),
                )
                .join(" · ")}
            </b>
          )}
          {!guide && magic && (
            <small>
              Spell DC {magic.dc} · Spell attack {plus(magic.attack)} ·{" "}
              {magic.dcText}
            </small>
          )}
          {addRoll && custom && !strike && !save && chooseCheck}
          {skillChoice && !custom && chooseCheck}
          {alternatives &&
            check === "Performance" &&
            name === "Impersonate" && (
              <small>Use an acting performance to Impersonate.</small>
            )}
          {lore && (
            <label className="row">
              <input
                type="checkbox"
                checked={outsideSpecialty}
                onChange={(e) => {
                  setOutsideSpecialty(e.target.checked);
                  roll.report(undefined);
                }}
              />
              Diverse Lore · outside your specialty (−2)
            </label>
          )}
          {name === "Recall Knowledge" && (
            <RecallHandoff
              skill={check}
              die={!gm && !roll.assured && roll.ready ? +roll.face : 0}
              modifier={+roll.modifier}
            />
          )}
          {secretOmen && (
            <small>
              Ill Omen · tell the GM to roll twice and keep the lower die.
            </small>
          )}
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
          {maneuver && !guide && (
            <>
              <small>
                Target at most one size larger unless an exception applies.{" "}
                {weapon
                  ? "Use the weapon’s reach."
                  : maneuver === "Reposition"
                    ? "Free hand required unless you’re grabbing or restraining the target."
                    : "Use a free hand within reach."}
              </small>
              {options.length > 0 && (
                <label>
                  Maneuver weapon
                  <Select
                    value={usingWeapon}
                    onChange={(e) => {
                      selectWeapon(+e.target.value);
                      chooseDrop(false);
                      roll.report(undefined);
                    }}
                  >
                    <option value={-1}>Free hand</option>
                    {options.map((w) => (
                      <option value={w.index} key={w.index}>
                        {w.name}
                      </option>
                    ))}
                  </Select>
                  {weapon && (
                    <small>
                      {weapon.reach ? "Reach · " : ""}
                      {weapon.agile ? "Agile · " : ""}No free hand required.
                    </small>
                  )}
                </label>
              )}
            </>
          )}
          {maneuver === "Disarm" && (
            <label className="row">
              <input
                type="checkbox"
                checked={repeatDisarm}
                onChange={(e) => {
                  repeat(e.target.checked);
                  roll.report(undefined);
                }}
              />
              Target has a weakened grip on this item · +2 circumstance
            </label>
          )}
          {grip.controls}
          {conditionSpell && recipient.controls}
          {check && !hiddenCheck && !!modifiers.length && !roll.assured && (
            <small>
              {roll.missing
                ? "Include Cooperative Nature (+4 circumstance) in your total only if it is your highest circumstance bonus."
                : info.explanation}
            </small>
          )}
          {check && !hiddenCheck && (
            <D20
              title={check}
              roll={roll}
              result={grade}
              required={needsDC}
              fixedDC={fixedDc || !!sourceDC}
              lockedDC={!!sourceDC}
              explanation={
                info.explanation +
                (isAttack && map
                  ? " · Multiple attack penalty −" + map * mapStep
                  : "")
              }
              dcLabel={
                needsDC
                  ? (difficulty ?? "DC")
                  : check === "Spell attack"
                    ? guide?.attackDC
                      ? "Target " + guide.attackDC + " DC (optional)"
                      : "Target AC (optional)"
                    : (difficulty ?? "DC") + " (optional)"
              }
              flat={check === "Flat check"}
              report={
                check === "Spell attack"
                  ? "attack"
                  : difficulty || name === "Learn a Spell"
                    ? "check"
                    : undefined
              }
            >
              {action &&
                !fixedDc &&
                !needsDC &&
                !isAttack &&
                (!difficulty || name === "Steal" || name === "Pick a Lock") &&
                check !== "Flat check" && <DCSuggestion apply={roll.setDC} />}
              {isAttack && (
                <label>
                  Attack number
                  <Select value={map} onChange={(e) => setMap(+e.target.value)}>
                    {[
                      "First",
                      "Second · −" + mapStep,
                      "Third or later · −" + mapStep * 2,
                    ].map((x, i) => (
                      <option key={i} value={i}>
                        {x}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
            </D20>
          )}
          {counteract && (
            <label>
              Target counteract rank (optional)
              <input
                type="number"
                value={targetRank}
                onChange={(e) => setTargetRank(e.target.value)}
                min={0}
                max={99}
              />
              <small>
                Use the target spell’s rank. For other effects, halve their
                level and round up, minimum 0. Leave blank to see the highest
                rank you can counteract.
              </small>
            </label>
          )}
          {spellName === "retributive pain" && (
            <label>
              Triggering damage
              <input
                type="number"
                required
                min={1}
                max={99999}
                value={triggerDamage}
                onChange={(e) => triggerDamageChange(e.target.value)}
              />
            </label>
          )}
          {canDrop && (
            <label className="row">
              <input
                type="checkbox"
                checked={drop}
                onChange={(e) => chooseDrop(e.target.checked)}
              />
              Drop {weapon.name} to take a failure instead of a critical failure
            </label>
          )}
          {outcome && <b className="outcome">{outcome}</b>}
          {results.controls}
          {sting && (
            <Dice
              dice={piercing}
              preset
              title="Sting on touch · piercing"
              factor={1}
            />
          )}
          {targets.barrage ? null : factor === 0 ? (
            <b>{sting ? "No poison damage." : "No damage."}</b>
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
                        ? "Damage · " + (split?.[0].type ?? guide.type)
                        : maneuver === "Trip"
                          ? "Damage · bludgeoning"
                          : "Dice"
              }
              factor={factor}
            />
          ) : (
            (custom || (guide?.atTable && !counteract)) && (
              <details className="adjust">
                <summary>Include a dice roll</summary>
                <div>
                  <Dice dice={dice} title="Optional dice" factor={factor} />
                </div>
              </details>
            )
          )}
          {secondPart && !!factor && (!check || !!grade) && (
            <Dice
              dice={secondDice}
              preset
              title={"Damage · " + secondPart.type}
              factor={factor}
            />
          )}
          {name === "Long-Term Rest" && !rest && (
            <small>
              Record time only. Automatic long-term recovery requires a known
              Constitution and a full day of 1,440 minutes.
            </small>
          )}
          {!medicine &&
            !reminders.replacesSelf &&
            !conditionSpell &&
            (healFormula || canBuff || recipient.available || harm || rest) && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={self}
                  onChange={(e) => apply(e.target.checked)}
                />
                {trackSummon
                  ? "Track summon"
                  : trackEidolon
                    ? "Track on eidolon"
                    : "Apply to me"}
                {buff?.seconds ? " · " + durationText(buff.seconds) : ""}{" "}
                {canBuff && buff
                  ? " · " +
                    (buff.value
                      ? conditionTitle(buff.label, buff.value, !!buff.seconds)
                      : "Remove " +
                        (escaping?.removes.map((x) => x.label).join(" and ") ??
                          buff.label))
                  : ""}
                {canHeal
                  ? " · HP " +
                    s.hp +
                    " → " +
                    Math.min(s.hp + healingAmount, currentMaxHP(s))
                  : healFormula
                    ? " · Roll to include healing"
                    : ""}
              </label>
            )}
          {self && guide && !conditionSpell && recipient.controls}
          {personalHealing && (
            <label className="row">
              <input
                type="checkbox"
                checked={restoreCaster}
                onChange={(e) => setRestoreCaster(e.target.checked)}
              />
              {personalHealing} · regain {rank} HP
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
            <RulesLink name={spell?.label ?? name} source={guide?.source} />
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
          (!disrupted &&
            !visibility.failed &&
            (resolution.pending ||
              reminders.pending ||
              results.pending ||
              (cat &&
                !cataclysm.complete &&
                cataclysm.parts.some((x) => x.amount > 0)) ||
              (spellName === "retributive pain" &&
                !!grade &&
                !!factor &&
                !(+triggerDamage > 0)))) ||
          (spellName === "hand of the apprentice" &&
            !!guide &&
            s.progress?.source === "guided" &&
            !hurled) ||
          waiting ||
          (!disrupted &&
            (visibility.waiting ||
              (!visibility.failed &&
                !!check &&
                !hiddenCheck &&
                !roll.ready))) ||
          (!disrupted &&
            !!strike &&
            (!strike.ready || (!strike.grade && !strike.missedTarget))) ||
          !canPay ||
          !!restriction ||
          (confirmSpell && !eligible) ||
          !!tracker?.remaining ||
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
function DrinkItem({ index, dose }: { index: number; dose: Drink }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [self, apply] = useState(true),
    [choice, choose] = useState(""),
    [face, setFace] = useState(""),
    [replaceTemp, replace] = useState(false);
  const choices = drinkChoices(s, dose);
  const rolled =
    Number.isInteger(+face) && +face >= 1 && +face <= 20 ? +face : undefined;
  const conflict = clash(s, dose, rolled);
  const blocked =
    unavailable(s, 1, dose.label) ||
    (self && active(s, "Sickened")
      ? "Sickened prevents drinking. You can administer the dose to someone else."
      : "");
  const targets = dose.counter ? remedyTargets(s, dose.label) : [];
  const [input, setInput] = useState<Record<string, Record<string, number>>>(
    {},
  );
  const results = targets.map(({ key, rank, dc }) => ({
    key,
    rank: rank ?? input[key]?.rank,
    dc: dc ?? input[key]?.dc,
    face: input[key]?.face,
  }));
  const update = (key: string, k: string, v: number) =>
    setInput((values) => ({ ...values, [key]: { ...values[key], [k]: v } }));
  const truth = dose.label === "Truth Potion";
  const will = incomingCheck(s, "Will", "mental, linguistic", "", false);
  const save = useD20(will.total, "19", "Will");
  const result =
    choice ||
    (save.grade &&
      saveOutcome(
        save.grade,
        saveBenefit(s, "Will", "mental, linguistic"),
        false,
      ));
  const time = dose.label === "Time Shield Potion",
    duration = useDice("2d4"),
    rounds = duration.value?.total;
  const needsChoice = self && choices && !choices.includes(choice);
  const ready =
    !blocked &&
    !needsChoice &&
    (!self ||
      ((!truth || result) &&
        (!conflict || rolled) &&
        (!time || (rounds && rounds >= 2 && rounds <= 8)) &&
        results.every(
          (r) => r.rank > 0 && r.dc > 0 && r.face >= 1 && r.face <= 20,
        )));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready)
          run([
            ...(self && truth && !choice
              ? [save.op("Truth Potion · Will")]
              : []),
            ...(self && time ? duration.ops("Time Shield rounds") : []),
            {
              kind: "activity",
              label: dose.label,
              cost: 1,
              detail: self ? "Drink" : "Administer to another creature",
            },
            {
              kind: "use",
              index,
              drink: self
                ? {
                    choice: (truth ? result : choice) || undefined,
                    face: rolled,
                    replaceTemp,
                    results: dose.counter ? results : undefined,
                    rounds: time ? rounds : undefined,
                  }
                : undefined,
            },
          ]);
      }}
    >
      <div className="actionbrief">
        <b>
          1 action · use 1 dose
          {dose.seconds ? " · " + durationText(dose.seconds) : ""}
        </b>
        <span>{dose.summary}</span>
        {dose.label.startsWith("Quicksilver") && (
          <b>
            {2 * s.build.level} damage at level {s.build.level}
          </b>
        )}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={self}
          onChange={(e) => apply(e.target.checked)}
        />
        Apply to me{!self ? " · spend the dose only" : ""}
      </label>
      {self && time && (
        <Dice title="Time outside play · rounds" dice={duration} preset />
      )}
      {self && truth && (
        <>
          <label>
            Will save
            <Select value={choice} onChange={(e) => choose(e.target.value)}>
              <option value="">Roll against DC 19</option>
              <option value="Failure">Voluntarily fail</option>
              <option value="Critical failure">
                Voluntarily critically fail
              </option>
            </Select>
          </label>
          {!choice && (
            <D20
              title="Will"
              roll={save}
              explanation={will.explanation}
              result={result}
              lockedDC
              fixedDC
            />
          )}
        </>
      )}
      {self && dose.counter && (
        <>
          <b>
            Counteract at rank {dose.counter.rank} · {plus(dose.counter.mod)}
          </b>
          {!targets.length && (
            <small>
              No eligible source found. Confirm only to spend the dose.
            </small>
          )}
          {targets.map((x, i) => {
            const r = results[i];
            return (
              <div key={x.key} className="actionbrief">
                <strong>{x.label}</strong>
                <div className="row">
                  {(["rank", "dc", "face"] as const).map((k) => (
                    <label key={k}>
                      {k === "face" ? "d20 face" : k === "dc" ? "DC" : "Rank"}
                      <input
                        type="number"
                        min={1}
                        max={k === "dc" ? 99999 : 20}
                        required
                        readOnly={k !== "face" && x[k] !== undefined}
                        value={r[k] || ""}
                        onChange={(e) => update(x.key, k, +e.target.value)}
                      />
                    </label>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => update(x.key, "face", die(20))}
                >
                  Roll against {x.label}
                </button>
                {!!r.face && !!r.rank && !!r.dc && (
                  <b>{remedyOutcome(dose, r)}</b>
                )}
              </div>
            );
          })}
        </>
      )}
      {self && choices && (
        <label>
          {dose.prompt}
          <Select value={choice} onChange={(e) => choose(e.target.value)}>
            <option value="">Choose…</option>
            {choices.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {self && conflict && (
        <div className="actionbrief">
          <b>Replace {conflict.old.label}</b>
          <span>
            Counteract {plus(conflict.mod)} against DC {conflict.dc}. Either
            result spends the new dose.
          </span>
          <div className="row">
            <label>
              d20 face
              <input
                type="number"
                min={1}
                max={20}
                required
                value={face}
                onChange={(e) => setFace(e.target.value)}
              />
            </label>
            <button type="button" onClick={() => setFace(String(die(20)))}>
              Roll d20
            </button>
          </div>
          {rolled && (
            <strong>
              {conflict.success
                ? "New mutagen takes effect"
                : "Existing mutagen stays active"}
            </strong>
          )}
        </div>
      )}
      {self &&
        !!dose.temp &&
        !!s.temp &&
        (!conflict || s.tempSource !== conflict.old.label) && (
          <label className="row">
            <input
              type="checkbox"
              checked={replaceTemp}
              onChange={(e) => replace(e.target.checked)}
            />
            Replace {s.temp} temporary HP with {dose.temp}
          </label>
        )}
      {blocked && <p>{blocked}</p>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
function DoseAction({
  item,
}: {
  item: NonNullable<ReturnType<typeof doseAction>>;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const damage = useDice(item.formula),
    recharge = useDice("1d4");
  const breath = item.name === "Energy Breath";
  const blocked = item.cost ? unavailable(s, item.cost, item.name) : "";
  const rounds = recharge.value?.total;
  const ready =
    !blocked &&
    (!breath || (rounds && rounds >= 1 && rounds <= 4)) &&
    (!item.formula || damage.value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const ops: Op[] = [
          {
            kind: "activity",
            label: item.name,
            cost: item.cost,
            timing: item.cost ? undefined : "Automatic",
          },
          ...damage.ops(item.name + " damage"),
        ];
        if (breath && rounds)
          ops.push(...recharge.ops("Recharge"), {
            kind: "condition",
            label: "Breath recharge",
            value: 1,
            seconds: 6 * rounds,
          });
        if (item.name === "Final Surge")
          ops.push({
            kind: "condition",
            label: item.source,
            value: 0,
            seconds: 0,
          });
        run(ops);
      }}
    >
      <div className="actionbrief">
        <b>
          {item.cost ? "1 action" : "Automatic"} · {item.source}
        </b>
        <span>{item.hint}</span>
      </div>
      {item.formula && <Dice dice={damage} title="Damage" preset />}
      {breath && <Dice dice={recharge} title="Recharge in rounds" preset />}
      {blocked && <p>{blocked}</p>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}

function NoiseCheck() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const info = checkInfo(s, "Perception");
  const roll = useD20(info.total, "", "Perception");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (roll.grade)
          run([
            roll.op("Perception · Wake to noise"),
            { kind: "noise", grade: roll.grade },
          ]);
      }}
    >
      <b>Wake to noise · start of turn</b>
      <small>
        Use the lowest DC among audible noises or the Stealth DC of a creature
        trying to stay quiet. On a success you wake up.
      </small>
      <D20
        roll={roll}
        title="Perception"
        explanation={info.explanation}
        report="check"
        dcLabel="Noise DC (optional)"
      />
      <Footer title="Review" disabled={!roll.grade} />
    </form>
  );
}
