import type { Part, damageParts } from "../../packages/domain/damage.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
export const damageTypes = [
  "acid",
  "bleed",
  "bludgeoning",
  "cold",
  "electricity",
  "fire",
  "force",
  "mental",
  "piercing",
  "poison",
  "slashing",
  "sonic",
  "spirit",
  "vitality",
  "void",
];
export function MoreDamage({
  parts,
  change,
  type,
  factor,
}: {
  parts: Part[];
  change: (rows: Part[]) => void;
  type: string;
  factor: number;
}) {
  function update(index: number, fields: Partial<Part>) {
    change(parts.map((p, i) => (i === index ? { ...p, ...fields } : p)));
  }
  return (
    <>
      {parts.map((p, i) => (
        <div className="rollbox" key={i}>
          <div className="pair">
            <label>
              Additional type
              <SuggestInput
                value={p.type}
                onValue={(type) => update(i, { type })}
                choices={damageTypes}
                required
                maxLength={40}
              />
            </label>
            <label>
              Additional damage
              <input
                type="number"
                min={1}
                max={49999}
                required
                value={p.amount || ""}
                onChange={(e) => update(i, { amount: +e.target.value })}
              />
            </label>
          </div>
          <div className="row">
            <label className="grow">
              Damage rule
              <Select
                value={p.kind ?? "normal"}
                onChange={(e) =>
                  update(i, { kind: e.target.value as Part["kind"] })
                }
              >
                <option value="normal">Same multiplier</option>
                <option value="precision">Precision</option>
                <option value="splash">Splash · once</option>
                {(factor === 2 || p.kind === "critical") && (
                  <option value="critical">
                    {factor === 2
                      ? "Critical only · once"
                      : "Critical only · excluded"}
                  </option>
                )}
              </Select>
            </label>
            <button
              type="button"
              className="link"
              onClick={() => change(parts.filter((_, index) => i !== index))}
            >
              Remove part
            </button>
          </div>
        </div>
      ))}
      {parts.length < 8 && (
        <button
          type="button"
          className="link"
          onClick={() => change([...parts, { type, amount: 0 }])}
        >
          Add damage type or dice total
        </button>
      )}
    </>
  );
}
export function DamageBreakdown({
  damage,
  choose,
}: {
  damage: ReturnType<typeof damageParts>;
  choose: (name: string, value: string) => void;
}) {
  return (
    <>
      {damage.choices.map((c) => (
        <label key={c.name}>
          Apply {c.name} resistance {c.value} to
          <Select
            value={c.assigned}
            onChange={(e) => choose(c.name, e.target.value)}
          >
            {c.types.map((t) => (
              <option key={t} value={t}>
                {t || "First damage type"}
              </option>
            ))}
          </Select>
        </label>
      ))}
      {damage.lines.map((l) => (
        <small key={l.type}>
          {l.type || "First damage type"} ·{" "}
          {l.immune
            ? "Immune"
            : l.scaled +
              (l.weakness ? " + " + l.weakness + " weakness" : "") +
              (l.resistance ? " − " + l.resistance + " resistance" : "") +
              " → " +
              l.amount}
        </small>
      ))}
    </>
  );
}
