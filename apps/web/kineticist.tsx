import { useState } from "react";
import { impulses } from "../../packages/content/impulses.ts";
import { kineticGate } from "../../packages/domain/gates.ts";
import {
  effortlessChoices,
  reflowMethods,
  reflowOptions,
  auraMax,
  damageTypes,
  impulseStats,
  kineticChoices,
  kineticPlan,
} from "../../packages/domain/kineticist.ts";
import { plus, type Op } from "../../packages/domain/model.ts";
import { costText } from "../../packages/domain/turn.ts";
import { Select } from "./dropdown.tsx";
import { useApp } from "./shared.tsx";

export function Kineticist() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [picked, choose] = useState("");
  const [bundle, combine] = useState("");
  const [source, setSource] = useState("");
  const [damage, setDamage] = useState("");
  const [melee, setMelee] = useState(false);
  const [two, setTwo] = useState(false);
  const [junction, setJunction] = useState(true);
  const [targets, setTargets] = useState(1);
  const [radius, setRadius] = useState(0);
  const [old, replace] = useState("");
  const [learned, learn] = useState("");
  const [metal, retaliate] = useState<"acid" | "electricity" | "piercing">(
    "piercing",
  );
  const gate = kineticGate(s);
  if (!gate) return null;
  const methods = reflowMethods(s);
  const options = methods.length ? reflowOptions(s) : [];
  const from = options.find((x) => x.name === old) ?? options[0];
  const to = from?.choices.includes(learned) ? learned : from?.choices[0];
  const stats = impulseStats(s);
  const finalGate = s.turn?.finalGate && !s.turn.begun;
  const opening = !s.kineticAura || finalGate;
  const choices = kineticChoices(s).filter(
    (x) => !opening || x === "Elemental Blast" || impulses.get(x)?.stance,
  );
  if (opening) choices.unshift("Channel Elements");
  const chosen = opening ? bundle : picked;
  const label = choices.includes(chosen) ? chosen : choices[0];
  const rule = impulses.get(label);
  const elements = gate.elements.filter(
    (e) => !rule || rule.elements.includes(e),
  );
  const element = elements.includes(source) ? source : elements[0];
  const blast = label === "Elemental Blast";
  const types = damageTypes(s, element);
  const damageType = types.includes(damage) ? damage : types[0];
  const max = auraMax(s);
  const reshape = (opening || rule?.stance) && max > 10;
  const op: Extract<Op, { kind: "kinetic" }> = {
    kind: "kinetic",
    label,
    element,
    junction,
    retaliation: metal,
    ...(reshape
      ? { radius: radius && radius <= max ? radius : (s.kineticAura ?? 10) }
      : {}),
    ...(opening ? { channel: true } : {}),
    ...(blast ? { melee, damageType } : {}),
    ...(label === "Magnetic Pinions" ? { targets } : {}),
    ...(!opening && two && (blast || label === "Body of Air")
      ? { cost: 2 }
      : {}),
  };
  let plan, reason;
  try {
    plan = kineticPlan(s, op);
  } catch (e) {
    reason = (e as Error).message;
  }
  return (
    <div className="resolution">
      <b>Kinetic aura · {s.kineticAura ? s.kineticAura + " ft" : "Inactive"}</b>
      <small>
        {gate.elements.join(" / ")} · Impulse DC {stats.dc} · Attack{" "}
        {plus(stats.attack)}
        {stats.map ? " (MAP " + stats.map + ")" : ""}
      </small>
      {gate.benefits.length > 0 && (
        <small>
          <a
            href="https://2e.aonprd.com/Elements.aspx"
            target="_blank"
            rel="noreferrer"
          >
            Gate junctions ↗
          </a>{" "}
          · {gate.benefits.join(", ")}
        </small>
      )}
      {s.turn?.overflow && <small>Overflow used this round.</small>}
      {s.turn?.pinnacle && (
        <small>
          Kinetic Pinnacle · one extra action for Channel Elements, a blast or a
          stance.
        </small>
      )}
      {finalGate && (
        <small>Final Gate · channel for free at the start of this turn.</small>
      )}
      <label>
        {opening ? "Channel with" : "Impulse"}
        <Select
          name="impulse"
          value={label}
          onChange={(e) => (opening ? combine : choose)(e.target.value)}
        >
          {choices.map((x) => (
            <option key={x} value={x}>
              {x === "Channel Elements" ? "Aura only" : x}
            </option>
          ))}
        </Select>
      </label>
      {elements.length > 1 && label !== "Channel Elements" && (
        <label>
          Element
          <Select value={element} onChange={(e) => setSource(e.target.value)}>
            {elements.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {reshape && (
        <label>
          Aura radius
          <Select
            value={op.radius}
            onChange={(e) => setRadius(+e.target.value)}
          >
            {Array.from({ length: max / 5 }, (_, i) => (
              <option key={i} value={5 * (i + 1)}>
                {5 * (i + 1)} ft
              </option>
            ))}
          </Select>
        </label>
      )}
      {blast && (
        <>
          {types.length > 1 && (
            <label>
              Damage type
              <Select
                value={damageType}
                onChange={(e) => setDamage(e.target.value)}
              >
                {types.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          )}
          <label className="check">
            <input
              type="checkbox"
              checked={melee}
              onChange={(e) => setMelee(e.target.checked)}
            />
            Melee
          </label>
        </>
      )}
      {!opening && (blast || label === "Body of Air") && (
        <label className="check">
          <input
            type="checkbox"
            checked={two}
            onChange={(e) => setTwo(e.target.checked)}
          />
          Use two actions
        </label>
      )}
      {label === "Magnetic Pinions" && (
        <label>
          Targets
          <Select value={targets} onChange={(e) => setTargets(+e.target.value)}>
            {[1, 2, 3].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {plan?.eligible && (
        <label className="check">
          <input
            type="checkbox"
            checked={junction}
            onChange={(e) => setJunction(e.target.checked)}
          />
          Use {element} impulse junction
        </label>
      )}
      {plan?.bonus && element === "Metal" && (
        <label>
          Retaliation damage
          <Select
            value={metal}
            onChange={(e) => retaliate(e.target.value as typeof metal)}
          >
            {["acid", "electricity", "piercing"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {rule && (
        <small>
          <a
            href={"https://2e.aonprd.com/Feats.aspx?ID=" + rule.id}
            target="_blank"
            rel="noreferrer"
          >
            {label} ↗
          </a>{" "}
          · {costText(op.cost ?? rule.cost)}
          {rule.overflow
            ? " · Overflow ends your aura"
            : rule.stance
              ? " · Stance"
              : ""}
        </small>
      )}
      {plan?.detail && <small>{plan.detail}</small>}
      {reason && <small>{reason}</small>}
      <button type="button" disabled={!!reason} onClick={() => run(op)}>
        {opening ? "Channel Elements" : "Use " + label}
        {plan ? " · " + costText(plan.charged) : ""}
      </button>
      {s.kineticAura && (
        <button
          type="button"
          onClick={() =>
            run({
              kind: "kinetic",
              label: finalGate ? "Suppress Final Gate" : "Dismiss kinetic aura",
            })
          }
        >
          {finalGate
            ? "Suppress Final Gate"
            : "Dismiss kinetic aura · 1 action"}
        </button>
      )}
      {effortlessChoices(s).map((detail) => (
        <button
          type="button"
          key={detail}
          onClick={() =>
            run({
              kind: "activity",
              cost: 0,
              label: "Effortless Impulse",
              detail,
            })
          }
        >
          Sustain {detail} · free
        </button>
      ))}
      {from && to && (
        <details>
          <summary>Reflow Elements</summary>
          <label>
            Replace
            <Select value={from.name} onChange={(e) => replace(e.target.value)}>
              {options.map((x) => (
                <option key={x.name}>{x.name}</option>
              ))}
            </Select>
          </label>
          <label>
            Learn
            <Select value={to} onChange={(e) => learn(e.target.value)}>
              {from.choices.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </label>
          {methods.map((method) => (
            <button
              type="button"
              key={method}
              onClick={() =>
                run({ kind: "reflow", method, from: from.name, to })
              }
            >
              {method}
              {method === "Rapid Reattunement"
                ? " · 10 min"
                : method === "Omnikinesis"
                  ? " · 1 action"
                  : ""}
            </button>
          ))}
        </details>
      )}
    </div>
  );
}
