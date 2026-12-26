import { categories } from "../../packages/domain/economy.ts";
import { gearGroups } from "../../packages/domain/gear-browser.ts";
import { Select } from "./dropdown.tsx";

type Picker = {
  name: string;
  value: string;
  set: (value: string) => void;
};

export function GearCategory({
  name,
  value,
  set,
  available = categories,
}: Picker & { available?: readonly string[] }) {
  return (
    <Select
      aria-label={name}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">All categories</option>
      <optgroup label="Browse together">
        {gearGroups
          .filter(
            (group) =>
              group === "Magic & spell gear" ||
              group === "Invested items" ||
              available.includes("Consumables"),
          )
          .map((group) => (
            <option key={group}>{group}</option>
          ))}
      </optgroup>
      <optgroup label="Item categories">
        {available.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </optgroup>
    </Select>
  );
}
export function Potency({ name, value, set }: Picker) {
  return (
    <Select
      aria-label={name}
      value={value}
      onChange={(e) => set(e.target.value)}
    >
      <option value="">Any potency</option>
      {[0, 1, 2, 3].map((n) => (
        <option key={n} value={n}>
          Potency {n ? "+" + n : "0"}
        </option>
      ))}
    </Select>
  );
}
export function GearShortcuts({ value, set }: Omit<Picker, "name">) {
  return (
    <div className="wrap gear-shortcuts" aria-label="Quick categories">
      {["Magic & spell gear", "Runes", "Potions & oils", "Tools"].map(
        (group) => (
          <button
            key={group}
            type="button"
            aria-pressed={value === group}
            onClick={() => set(value === group ? "" : group)}
          >
            {group}
          </button>
        ),
      )}
    </div>
  );
}
