import { useState } from "react";
import { useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
import {
  alchemyLimit,
  alchemyStock,
  canPrepareAlchemy,
  familiarBrew,
} from "../../packages/domain/alchemy.ts";
import { unavailable } from "../../packages/domain/turn.ts";

export function Alchemy() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [chosen, choose] = useState(""),
    [learn, pick] = useState(""),
    [qty, setQty] = useState(1),
    [ready, confirm] = useState(false);
  const options = alchemyStock(s),
    unknown = alchemyStock(s, true);
  const id = options.some((x) => x.label === chosen)
    ? chosen
    : options[0]?.label;
  const remaining = alchemyLimit(s) - (s.advancedUsed ?? 0);
  const pool = s.pools.find((p) => p.label === "Versatile vials");
  const blocked = !!unavailable(s, 1, "Quick Alchemy");
  return (
    <details className="adjust">
      <summary>Alchemy · {options.length} formulas</summary>
      <label>
        Consumable
        <Select value={id ?? ""} onChange={(e) => choose(e.target.value)}>
          {!options.length && <option value="">Record a formula first</option>}
          {options.map((x) => (
            <option key={x.label}>{x.label}</option>
          ))}
        </Select>
      </label>
      {canPrepareAlchemy(s) && remaining > 0 ? (
        <>
          <label>
            Daily batch · {remaining} remaining
            <input
              type="number"
              min={1}
              max={remaining}
              value={qty || ""}
              onChange={(e) => setQty(+e.target.value)}
            />
          </label>
          <button
            disabled={
              !id || qty < 1 || qty > remaining || !Number.isInteger(qty)
            }
            onClick={() => {
              run({ kind: "alchemy", method: "Advanced", quantity: qty, id });
              setQty(1);
            }}
          >
            Advanced Alchemy
          </button>
          <small>Use before your next preparations or within 24 hours.</small>
        </>
      ) : (
        <small>Advanced Alchemy · next daily preparations</small>
      )}
      {s.build.level === 0 ? (
        <small>
          Apprentice · two daily items. Confirm the use of level 1 formulas with
          the GM.
        </small>
      ) : (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={ready}
              onChange={(e) => confirm(e.target.checked)}
            />
            Toolkit worn or held and one hand free
          </label>
          <button
            disabled={!ready || blocked || !id || !pool?.current}
            onClick={() =>
              run({ kind: "alchemy", method: "Quick", id, toolkit: true })
            }
          >
            Quick Alchemy · 1 action and 1 vial
          </button>
          <button
            disabled={!ready || blocked}
            onClick={() =>
              run({ kind: "alchemy", method: "Quick vial", toolkit: true })
            }
          >
            Quick vial · 1 action
          </button>
          <small>
            Use a quick consumable before your next turn. A quick vial lasts
            this turn only.
          </small>
          {familiarBrew(s, "Extra Vial") && (
            <button
              disabled={
                blocked || !!s.extraVialUsed || pool?.current === pool?.max
              }
              onClick={() => run({ kind: "alchemy", method: "Extra Vial" })}
            >
              Extra Vial · adjacent familiar · 1 action
            </button>
          )}
        </>
      )}
      {s.build.level > 0 && !s.turn && unknown.length > 0 && (
        <>
          <label>
            Other learned formula
            <Select value={learn} onChange={(e) => pick(e.target.value)}>
              <option value="">Choose a formula you have access to</option>
              {unknown.map((x) => (
                <option key={x.label}>{x.label}</option>
              ))}
            </Select>
          </label>
          <button
            disabled={!learn}
            onClick={() => {
              run({ kind: "formula", formula: { id: learn, rarity: 0 } });
              pick("");
            }}
          >
            Record formula
          </button>
          <small>Edit known formulas in Craft.</small>
        </>
      )}
    </details>
  );
}
