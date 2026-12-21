import { useState } from "react";
import { talismans } from "../../packages/content/talismans.ts";
import {
  affixCost,
  accepts,
  attached,
  talismanBlocked,
  talismanEffect,
  talismanGrade,
  talismanResult,
  type Attached,
} from "../../packages/domain/talismans.ts";
import { skillCheck, stats, initiative } from "../../packages/domain/engine.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { counteractResult } from "../../packages/domain/counteract.ts";
import { type Op, plus } from "../../packages/domain/model.ts";
import { costText } from "../../packages/domain/turn.ts";
import { useStrike } from "./strike.tsx";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
export function Attach({
  label,
  from,
  remove,
}: {
  label: string;
  from?: number;
  remove?: number;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const rule = talismans.get(label)!;
  const options = s.items.flatMap((item, index) =>
    accepts(s, item, label) ? [{ item, index }] : [],
  );
  const [pick, set] = useState("");
  const [verified, verify] = useState(false);
  const index =
    remove ??
    (pick ? +pick : options.length === 1 ? options[0].index : undefined);
  const { cost, seconds, quick, blocked } = affixCost(s);
  const ready = verified && !blocked && index !== undefined;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready)
          run({
            kind: "affix",
            index,
            from,
            remove: remove === undefined ? undefined : label,
          });
      }}
    >
      <div className="actionbrief">
        <b>
          {cost ? costText(cost) : seconds / 60 + " min"} ·{" "}
          {remove === undefined
            ? "Affix now, spend on activation"
            : "Return to inventory"}
        </b>
        {rule.trigger && <span>Trigger · {rule.trigger}</span>}
        <span>{rule.hint}</span>
      </div>
      {remove !== undefined ? (
        <b>
          Remove {label} from {s.items[remove].label}
        </b>
      ) : options.length ? (
        <label>
          Attach to
          <Select value={index ?? ""} onChange={(e) => set(e.target.value)}>
            {options.length > 1 && <option value="">Choose equipment…</option>}
            {options.map(({ item, index }) => (
              <option key={index} value={index}>
                {item.label}
                {item.equipped ? " · equipped" : ""}
              </option>
            ))}
          </Select>
        </label>
      ) : (
        <p>
          Carry one compatible item with an open slot ({rule.slots.join(" or ")}
          ). Split stacked gear first.
        </p>
      )}
      {index !== undefined && (
        <label className="row">
          <input
            type="checkbox"
            checked={verified}
            onChange={(e) => verify(e.target.checked)}
          />
          {quick
            ? "I have glue and string."
            : "I have a repair toolkit, a stable surface and both hands free."}
        </label>
      )}
      {blocked && <p>{blocked}</p>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
export function TalismanAction({ name }: { name: string }) {
  const {
    v: { state: s },
    open,
  } = useApp();
  const x = attached(s).find((t) => t.name === name || t.remove === name)!;
  if (x.remove === name) return <Attach label={x.label} remove={x.index} />;
  const blocked = talismanBlocked(s, x);
  if (blocked) return <p>{blocked}</p>;
  if (x.label === "Swift Block Cabochon")
    return (
      <>
        <p>{x.rule.hint}</p>
        <button onClick={() => open("Incoming effect", "Weapon attack")}>
          Resolve incoming Strike
        </button>
      </>
    );
  const attacks = strikes(s);
  const idx = attacks.findIndex((a) => a.itemIndex === x.index && !a.ranged);
  if (x.rule.melee && idx >= 0)
    return <WeaponActivation x={x} index={idx} attack={attacks[idx]} />;
  return <Activate x={x} />;
}
function WeaponActivation({
  x,
  index,
  attack,
}: {
  x: Attached;
  index: number;
  attack: ReturnType<typeof strikes>[number];
}) {
  const {
    v: { state: s },
  } = useApp();
  const strike = useStrike(
    attack,
    x.cost <= 0 ? 0 : Math.min(2, s.turn?.attacks ?? 0),
    false,
    false,
    false,
    x.label === "Iron Equalizer",
  );
  return <Activate x={x} weapon={{ strike, index }} />;
}
function Activate({
  x,
  weapon,
}: {
  x: Attached;
  weapon?: { strike: ReturnType<typeof useStrike>; index: number };
}) {
  const {
      v: { state: s },
      run,
    } = useApp(),
    { rule, label, cost } = x;
  const [confirmed, confirm] = useState(false);
  const [material, pick] = useState("");
  const [grade, choose] = useState<Degree>();
  const [rank, setRank] = useState("");
  const [other, second] = useState("");
  const type = rule.check;
  const eye = label === "Eye of Apprehension";
  const ability = eye
    ? initiative(s, "Perception")
    : type === "Reflex"
      ? stats(s, type)
      : type
        ? skillCheck(s, type)
        : null;
  const bonus =
    rule.itemBonus &&
    !ability?.applied.some((m) => m.type === "item" && m.value > 0)
      ? 1
      : 0;
  const penalty = ["Bronze Bull Pendant", "Shark Tooth Charm"].includes(label)
    ? 5 * Math.min(2, s.turn?.attacks ?? 0)
    : 0;
  const check = useD20(
    rule.counter?.[1] ??
      (ability?.total != null ? ability.total + bonus - penalty : null),
    "",
    type ?? "Counteract",
    type === "Reflex" || eye ? undefined : type,
  );
  const result = talismanGrade(label, check.grade);
  const counter =
    rule.counter && result
      ? counteractResult(rule.counter[0], result, rank ? +rank : undefined)
      : undefined;
  const damage = useDice(rule.dice);
  const attack = weapon?.strike;
  const hit =
    !attack || (!!attack.grade?.endsWith("uccess") && !attack.missedTarget);
  const alloy = label.includes("Alloy Orb");
  const ready =
    (!rule.trigger || confirmed) &&
    (!(type || rule.counter) || check.ready) &&
    (!rule.counter || !!counter) &&
    (!eye || !!other) &&
    (!alloy || !!material) &&
    (!attack || attack.ready);
  const rider = grade && hit ? talismanResult(rule, grade) : undefined;
  const best =
    eye && check.ready && other
      ? Math.max(+check.face, +other) + Number(check.modifier)
      : undefined;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const ops: Op[] = [{ kind: "discharge", index: x.index, label }];
        if (type || rule.counter)
          ops.push(check.op(label + " · " + (type ?? "Counteract")));
        if (attack) ops.push(...attack.ops(weapon!.index, ""));
        if (rule.dice && hit && (!rule.save || grade?.endsWith("ailure")))
          ops.push(...damage.ops(label + " damage"));
        const detail = [
          counter,
          rider,
          result && type ? result : "",
          best !== undefined ? "Initiative " + best : "",
        ]
          .filter(Boolean)
          .join(" · ");
        if (detail)
          ops.push({
            kind: "activity",
            label: label + " result",
            timing: "Automatic",
            cost: 0,
            detail,
          });
        run([...ops, ...talismanEffect(x, material)]);
      }}
    >
      <div className="actionbrief">
        <b>
          {costText(cost)} · spend {label}
        </b>
        <span>{rule.hint}</span>
        {rule.seconds && (
          <span>
            Lasts{" "}
            {rule.seconds < 60
              ? rule.seconds / 6 + " round(s)"
              : rule.seconds / 60 + " min"}
          </span>
        )}
      </div>
      {rule.trigger && (
        <label className="row">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => confirm(e.target.checked)}
          />
          {rule.trigger}
        </label>
      )}
      {alloy && (
        <label>
          Material
          <Select value={material} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose…</option>
            {(label.startsWith("Exquisite")
              ? ["Adamantine", "Cold iron", "Dawnsilver"]
              : ["Cold iron", "Silver"]
            ).map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </label>
      )}
      {label === "Wolf Fang" && s.progress && (
        <b>{s.progress.attributes.Str} bludgeoning damage</b>
      )}
      {attack?.fields}
      {rule.counter && (
        <label>
          Target rank (optional)
          <input
            type="number"
            value={rank}
            min={1}
            max={20}
            onChange={(e) => setRank(e.target.value)}
          />
        </label>
      )}
      {(type || rule.counter) && (
        <D20
          roll={check}
          title={type ?? "Counteract"}
          result={result}
          dcLabel={rule.counter ? "Effect DC (if known)" : undefined}
          report="check"
          explanation={[
            bonus ? "+1 item" : "",
            penalty ? "Multiple attack penalty " + plus(-penalty) : "",
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      )}
      {eye && (
        <label>
          Second d20
          <input
            type="number"
            min={1}
            max={20}
            value={other}
            onChange={(e) => second(e.target.value)}
          />
        </label>
      )}
      {best !== undefined && <b>Initiative {best}</b>}
      {counter && <b>{counter}</b>}
      {rule.save && hit && (
        <label>
          Target’s {rule.save} save · DC {rule.dc}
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
      {rider && <b>{rider}</b>}
      {rule.dice && hit && (!rule.save || grade?.endsWith("ailure")) && (
        <Dice dice={damage} title="Additional damage" preset />
      )}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
