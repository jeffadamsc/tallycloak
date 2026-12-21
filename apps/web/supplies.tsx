import { useState } from "react";
import { type ItemRule } from "../../packages/content/consumable-effects.ts";
import { durationText } from "../../packages/content/play.ts";
import { spellList } from "../../packages/content/spells.ts";
import {
  ammunitionSpells,
  ammunitionWeapons,
  applySupply,
  deliveryAttack,
  glueResult,
  injurySources,
  itemCost,
  supplyResult,
} from "../../packages/domain/supplies.ts";
import {
  castingInfo,
  checkInfo,
  spellFactor,
} from "../../packages/domain/play.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { type Op } from "../../packages/domain/model.ts";
import { counteractResult } from "../../packages/domain/counteract.ts";
import { costText, unavailable } from "../../packages/domain/turn.ts";
import { Select } from "./dropdown.tsx";
import { useStrike } from "./strike.tsx";
import { useApp, Footer } from "./shared.tsx";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";

type SupplyProps = { index: number; rule: ItemRule };
type Shot = ReturnType<typeof ammunitionWeapons>[number];
type Payload = ReturnType<typeof ammunitionSpells>[number];
export function StoredSpell({
  rule,
  cast,
}: {
  rule: ItemRule;
  cast: (name: string) => React.ReactNode;
}) {
  const [choice, pick] = useState("");
  const bulb = rule.name.startsWith("Spirit Bulb");
  const available = bulb
    ? ["Plant Form", "Summon Plant or Fungus"]
    : spellList
        .filter((x) => !x.focus && x.rank >= 1 && x.rank <= rule.spellRank!)
        .map((x) => x.label)
        .sort();
  return (
    <>
      <p>{rule.hint}</p>
      <label>
        {bulb ? "Spirit Bulb use" : "Spell on this scroll"}
        <Select value={choice} onChange={(e) => pick(e.target.value)}>
          <option value="">Choose…</option>
          {available.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
      {choice && cast(choice)}
    </>
  );
}
export function Supply(props: SupplyProps) {
  const {
      v: { state: s },
    } = useApp(),
    { rule } = props;
  const [selected, pick] = useState(0);
  const [spell, setSpell] = useState("");
  if (!rule.ammo) return <UseSupply {...props} />;
  const choices = ammunitionWeapons(s, rule);
  const payloads = ammunitionSpells(s, rule);
  const shot = choices[selected];
  if (!shot)
    return (
      <p>
        Equip a loaded ranged weapon for{" "}
        {rule.ammo === "Any" ? "this ammunition" : rule.ammo.toLowerCase()}{" "}
        first.
      </p>
    );
  const payload = payloads.find((p) => String(p.index) === spell);
  return (
    <>
      <label>
        Fire with
        <Select value={selected} onChange={(e) => pick(+e.target.value)}>
          {choices.map(({ attack }, i) => (
            <option key={i} value={i}>
              {attack.name}
            </option>
          ))}
        </Select>
      </label>
      {!!rule.spellRank && (
        <>
          <label>
            Spell to load
            <Select value={spell} onChange={(e) => setSpell(e.target.value)}>
              <option value="">Choose a spell…</option>
              {payloads.map((p) => (
                <option key={p.index} value={p.index} disabled={p.spell.spent}>
                  {p.spell.label} · rank {p.rank}
                </option>
              ))}
            </Select>
          </label>
          <small>
            {rule.hint} Confirm the target is eligible. The spell is spent even
            on a miss.
          </small>
        </>
      )}
      {(!rule.spellRank || payload) && (
        <Shoot
          key={selected + "/" + spell}
          {...props}
          shot={shot}
          payload={payload}
        />
      )}
    </>
  );
}
function Shoot(props: SupplyProps & { shot: Shot; payload?: Payload }) {
  const {
    v: { state: s },
  } = useApp();
  const strike = useStrike(
    props.shot.attack,
    Math.min(2, s.turn?.attacks ?? 0),
    false,
    false,
    false,
    false,
    0,
    true,
    props.rule.name === "Slumber Arrow",
  );
  return <UseSupply {...props} strike={strike} />;
}
function UseSupply({
  index,
  rule,
  shot,
  payload,
  strike,
}: SupplyProps & {
  shot?: Shot;
  payload?: Payload;
  strike?: ReturnType<typeof useStrike>;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [target, pick] = useState<Degree>();
  const [weapon, chooseWeapon] = useState("");
  const [track, setTrack] = useState(!!rule.duration && !shot);
  const [mode, chooseMode] = useState("");
  const [rank, setRank] = useState("");
  const name = rule.name;
  const delivery = deliveryAttack(s, rule);
  const aid = name === "Skinstitch Salve";
  const oil = name === "Oil";
  const seek = name === "Marvelous Miniature (Swift Sparrow)";
  const counter = !!rule.counter && mode === "other";
  const skill = aid ? "Medicine" : seek ? "Perception" : undefined;
  const info =
    skill &&
    checkInfo(s, skill, aid ? [{ source: name, type: "item", value: 2 }] : []);
  const base = delivery
    ? delivery.modifier
    : counter
      ? rule.counter![1]
      : aid && mode === "fixed"
        ? 13
        : info
          ? info.total
          : null;
  const roll = useD20(base, "", skill ?? name, skill, delivery ? 0 : undefined);
  const flame = useD20(0, "10", "Flat check");
  const cost = aid && mode === "free" ? 0 : itemCost(s, rule);
  const blocked = unavailable(
    s,
    cost,
    name,
    rule.minutes ? "Exploration" : aid && !cost ? "Triggered free" : undefined,
  );
  const hit = strike?.grade ?? (delivery ? roll.grade : undefined);
  const contact = (!strike && !delivery) || !!hit?.endsWith("uccess");
  const guide = payload?.guide;
  const defense = guide?.defense ?? rule.save;
  const save =
    defense && defense !== "AC" && defense !== "None" ? defense : undefined;
  const dc = payload
    ? castingInfo(s, payload.spell)?.dc
    : (shot?.dc ?? rule.dc);
  const outcome = supplyResult(rule, target, hit);
  const spellGrade = guide?.defense === "AC" ? hit : target;
  const factor = guide ? spellFactor(guide, spellGrade) : (outcome.factor ?? 1);
  const trigger = contact && (!oil || flame.grade?.endsWith("uccess"));
  const formula = guide?.damage ?? rule.dice;
  const dice = useDice(formula);
  const toxins = outcome.stage?.damage ?? [];
  const first = useDice(toxins[0]?.formula),
    second = useDice(toxins[1]?.formula);
  const effect =
    guide && spellGrade
      ? guide
          .effects?.(spellGrade)
          .map((e) => e.label + (e.value > 1 ? " " + e.value : ""))
          .join(", ")
      : outcome.result;
  const injury = rule.poison?.traits.includes("injury");
  const eligible = injury
    ? strikes(s).filter(
        (a) =>
          a.weapon &&
          a.damageType !== "bludgeoning" &&
          !injurySources(s, a.name).length,
      )
    : [];
  const result =
    counter && roll.grade
      ? counteractResult(rule.counter![0], roll.grade, rank ? +rank : undefined)
      : undefined;
  const glue = hit && glueResult(rule, hit);
  const rolled = !!(counter || delivery || skill);
  const ready =
    !blocked &&
    (!strike || (strike.ready && (hit || strike.missedTarget))) &&
    (!rolled || roll.ready) &&
    (!delivery || !!hit) &&
    (!counter || result) &&
    (!oil || !contact || flame.ready);
  const grade =
    aid && mode === "free" && roll.grade === "Success"
      ? "Critical success"
      : roll.grade;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const detail = [
          payload?.spell.label,
          weapon,
          hit,
          contact && save && target,
          contact && effect,
          result,
          glue,
          skill && grade,
        ]
          .filter(Boolean)
          .join(" · ");
        const ops: Op[] = [
          {
            kind: "activity",
            label: name,
            cost,
            timing: rule.minutes
              ? "Exploration"
              : aid && !cost
                ? "Triggered free"
                : undefined,
            attacks: delivery || strike ? 1 : undefined,
            detail,
          },
        ];
        if (payload)
          ops.push({
            kind: "cast",
            index: payload.index,
            rank: payload.spell.rank,
          });
        if (strike && shot) ops.push(...strike.ops(shot.index, ""));
        if (rolled) ops.push(roll.op(skill ?? name));
        if (oil && contact) ops.push(flame.op("Ignite oil"));
        if (formula && trigger && factor)
          ops.push(
            ...dice.ops(name + " · " + (guide?.type ?? rule.type), factor),
          );
        if (trigger && toxins.length && !weapon)
          for (const [i, d] of [first, second].entries())
            if (toxins[i]) ops.push(...d.ops(name + " · " + toxins[i].type));
        if (rule.minutes)
          ops.push({ kind: "advance", seconds: 60 * rule.minutes });
        if (weapon || (track && contact))
          ops.push(...applySupply(s, rule, weapon));
        ops.push({ kind: "use", index });
        run(ops);
      }}
    >
      <div className="actionbrief">
        <b>
          {rule.minutes ? rule.minutes + " min" : costText(cost)}
          {shot ? " including Strike" : ""} · spend one
        </b>
        <span>{rule.hint}</span>
        {guide && <span>{guide.hint}</span>}
      </div>
      {injury && (
        <label>
          Apply poison to
          <Select
            value={weapon}
            onChange={(e) => {
              chooseWeapon(e.target.value);
              pick(undefined);
            }}
          >
            <option value="">Another target</option>
            {eligible.map((a) => (
              <option key={a.itemIndex}>{a.name}</option>
            ))}
          </Select>
        </label>
      )}
      {aid && (
        <label>
          Use salve
          <Select value={mode} onChange={(e) => chooseMode(e.target.value)}>
            <option value="">First Aid · +2 item</option>
            <option value="fixed">First Aid · fixed +13</option>
            <option value="free">Treat Wounds or Battle Medicine · free</option>
          </Select>
        </label>
      )}
      {rule.counter && (
        <label>
          Adhesive
          <Select value={mode} onChange={(e) => chooseMode(e.target.value)}>
            <option value="">Everlasting Adhesive · automatic</option>
            <option value="other">Other · counteract</option>
          </Select>
        </label>
      )}
      {counter && (
        <label>
          Target rank (optional)
          <input
            type="number"
            min={1}
            max={20}
            value={rank}
            onChange={(e) => setRank(e.target.value)}
          />
        </label>
      )}
      {rolled && (
        <D20
          roll={roll}
          title={skill ?? (counter ? "Counteract" : "Ranged attack")}
          result={grade}
          report={delivery ? "attack" : "check"}
          dcLabel={
            delivery ? "Target AC" : counter ? "Effect DC (if known)" : "DC"
          }
          explanation={info ? info.explanation : undefined}
        />
      )}
      {oil && contact && (
        <D20 title="Ignite oil" roll={flame} lockedDC fixedDC flat />
      )}
      {result && <b>{result}</b>}
      {glue && <b>{glue}</b>}
      {strike?.fields}
      {trigger && !weapon && save && (
        <label>
          Target’s {save} save{dc ? " · DC " + dc : ""}
          <Select
            value={target ?? ""}
            onChange={(e) => pick(e.target.value as Degree)}
          >
            <option value="">Resolve at table</option>
            {degrees.map((d) => (
              <option key={d}>{d}</option>
            ))}
          </Select>
        </label>
      )}
      {trigger && effect && <b>{effect}</b>}
      {trigger && outcome.details.length > 0 && (
        <span>{outcome.details.join(" · ")}</span>
      )}
      {trigger && formula && !!factor && (
        <Dice
          dice={dice}
          title={guide?.type ?? rule.type ?? "Damage"}
          preset
          factor={factor}
        />
      )}
      {trigger &&
        !weapon &&
        toxins
          .slice(0, 2)
          .map((part, i) => (
            <Dice key={i} dice={i ? second : first} title={part.type} preset />
          ))}
      {!!rule.duration && contact && (
        <label className="row">
          <input
            type="checkbox"
            checked={track}
            onChange={(e) => setTrack(e.target.checked)}
          />
          Track for {durationText(rule.duration)}
        </label>
      )}
      {blocked && <p>{blocked}</p>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
