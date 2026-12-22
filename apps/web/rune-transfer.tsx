import { useState } from "react";
import { degrees, type Degree } from "../../packages/domain/dice.ts";
import { transferPlan } from "../../packages/domain/rune-transfer.ts";
import { moneyText } from "../../packages/domain/economy.ts";
import { useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
export function TransferRune({ from }: { from: number }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const source = s.items[from];
  const options = s.items.flatMap((x, i) =>
    i !== from &&
    x.quantity === 1 &&
    ["Armor", "Shields", "Weapons", "Staves"].includes(x.category ?? "")
      ? [i]
      : [],
  );
  const [rune, pick] = useState(source.runes![0]),
    [to, target] = useState(options[0]),
    [swap, exchange] = useState("");
  const [extra, days] = useState(0),
    [grade, choose] = useState<Degree>("Success"),
    [external, hire] = useState(false);
  if (!options.length) return null;
  const op = {
    kind: "transferRune" as const,
    from,
    to,
    rune,
    swap: swap || undefined,
    grade,
    extra,
    authorized: external ? (true as const) : undefined,
  };
  let plan, error;
  try {
    plan = transferPlan(s, op);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <details className="adjust">
      <summary>Transfer or swap runes</summary>
      <label>
        Source rune
        <Select value={rune} onChange={(e) => pick(e.target.value)}>
          {source.runes!.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
      <label>
        Destination
        <Select
          value={to}
          onChange={(e) => {
            target(+e.target.value);
            exchange("");
          }}
        >
          {options.map((i) => (
            <option key={i} value={i}>
              {s.items[i].label} · {i + 1}
            </option>
          ))}
        </Select>
      </label>
      <label>
        Return rune
        <Select value={swap} onChange={(e) => exchange(e.target.value)}>
          <option value="">Move only</option>
          {s.items[to]?.runes?.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={external}
          onChange={(e) => hire(e.target.checked)}
        />
        An eligible crafter does the work
      </label>
      <label>
        Crafting result
        <Select
          value={grade}
          onChange={(e) => choose(e.target.value as Degree)}
        >
          {degrees.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </Select>
      </label>
      {!external && (
        <label>
          Extra days to reduce the balance
          <input
            type="number"
            min={0}
            max={365}
            value={extra}
            onChange={(e) => days(+e.target.value)}
          />
        </label>
      )}
      {plan ? (
        <>
          <small>
            DC {plan.dc} · {plan.grade} · {plan.days}{" "}
            {plan.days === 1 ? "day" : "days"} · {moneyText(plan.cost)}
          </small>
          <small>
            Excess properties go dormant. Confirm access to tools and both
            items. Record hiring fees separately.
          </small>
          <button
            type="button"
            disabled={
              plan.cost > s.copper ||
              !Number.isInteger(extra) ||
              extra < 0 ||
              extra > 365
            }
            onClick={() => run(op)}
          >
            Review transfer
          </button>
        </>
      ) : (
        <small>{error}</small>
      )}
    </details>
  );
}
