import { Select } from "./dropdown.tsx";
import { useState } from "react";
import { timeText } from "../../packages/domain/model.ts";
import { staffOptions, staffSlots } from "../../packages/domain/staves.ts";
import { useApp } from "./shared.tsx";
import { staffEntry } from "../../packages/content/gear.ts";

export function chargeText(amount: number) {
  return amount === 1 ? "1 charge" : amount + " charges";
}

function Preparation({
  index,
  daily = false,
}: {
  index: number;
  daily?: boolean;
}) {
  const { v, run } = useApp(),
    s = v.state;
  const [source, choose] = useState("");
  const slots = staffSlots(s);
  const choices = slots
    .filter((x) => !x.spontaneous && (daily || x.pool.current))
    .flatMap(({ pool, rank }) => {
      const prepared = s.spells.flatMap((x, i) =>
        x.cost === pool.label && x.prepared && (daily || !x.spent)
          ? [{ name: x.label, copy: i }]
          : [],
      );
      const copies: { name: string; copy?: number }[] = prepared;
      if (prepared.length < (daily ? pool.max : pool.current))
        copies.push({ name: "Open slot" });
      return copies.map(({ name, copy }) => ({
        name: pool.label + " · " + name + " (+" + rank + ")",
        slot: pool.label,
        copy,
        rank,
      }));
    });
  const selection = choices[Number(source) - 1];
  const charges =
    Math.max(0, ...slots.map((x) => x.rank)) + (selection?.rank ?? 0);
  if (!staffOptions(s, index).length)
    return (
      <small>
        Requires a ranked slot and a staff spell on your spell list.
      </small>
    );
  if (!daily && (s.staffUntil ?? 0) > s.time)
    return (
      <small>One staff per day. Available at {timeText(s.staffUntil!)}.</small>
    );
  return (
    <>
      {!!choices.length && (
        <label>
          Extra charges
          <Select
            name="chargeChoice"
            value={source}
            onChange={(e) => choose(e.target.value)}
          >
            <option value="">Keep all spell slots</option>
            {choices.map((option, i) => (
              <option key={i} value={i + 1}>
                {option.name}
              </option>
            ))}
          </Select>
        </label>
      )}
      {selection && (
        <>
          <input type="hidden" name="chargeSlot" value={selection.slot} />
          {selection.copy !== undefined && (
            <input type="hidden" name="chargeCopy" value={selection.copy} />
          )}
        </>
      )}
      <small>{chargeText(charges)} · expires after 24 hours</small>
      {!daily && (
        <button
          type="button"
          onClick={() =>
            run({
              kind: "prepareStaff",
              index,
              slot: selection?.slot,
              copy: selection?.copy,
            })
          }
        >
          Prepare staff
        </button>
      )}
    </>
  );
}
export function DailyStaff() {
  const { v } = useApp(),
    s = v.state;
  const [key, choose] = useState("");
  const list = s.items.flatMap((x, i) =>
    staffOptions(s, i).length ? [{ x, i }] : [],
  );
  if (!list.length) return null;
  return (
    <>
      <label>
        Prepare one staff
        <Select
          name="staff"
          value={key}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">No staff</option>
          {list.map(({ x, i }) => (
            <option key={i} value={i}>
              {x.label}
            </option>
          ))}
        </Select>
      </label>
      {key !== "" && <Preparation key={key} index={Number(key)} daily />}
    </>
  );
}
export function Staff({ index }: { index: number }) {
  const { v, run } = useApp(),
    s = v.state,
    item = s.items[index];
  const [spell, choose] = useState(0),
    [source, pay] = useState("");
  const options = staffOptions(s, index),
    selected = options[spell] ?? options[0];
  const slots = selected?.rank
    ? staffSlots(s).filter(
        (x) => x.spontaneous && x.rank >= selected.rank && x.pool.current,
      )
    : [];
  const slot = slots.find((x) => x.pool.label === source)?.pool.label;
  const cost = slot ? 1 : (selected?.rank ?? 0);
  if (!staffEntry(item))
    return (
      <small>
        Track spells and preparation with the GM. In Manage item, choose Track
        item charges to spend charges without consuming the staff.
      </small>
    );
  return (
    <details className="staffactions">
      <summary>
        {item.staff
          ? chargeText(item.staff.charges) + " · Cast"
          : "Daily preparation"}
      </summary>
      <div className="pickgrid">
        {!item.staff ? (
          <Preparation index={index} />
        ) : !item.equipped ? (
          <small>Equip to cast.</small>
        ) : !selected ? (
          <small>Check your spell list and active content packs.</small>
        ) : (
          <>
            <label>
              Staff spell
              <Select
                value={spell}
                onChange={(e) => {
                  choose(Number(e.target.value));
                  pay("");
                }}
              >
                {options.map((x, i) => (
                  <option key={i} value={i}>
                    {x.label} · {x.rank ? "Rank " + x.rank : "Cantrip"}
                  </option>
                ))}
              </Select>
            </label>
            {!!slots.length && (
              <label>
                Payment
                <Select
                  value={slot ?? ""}
                  onChange={(e) => pay(e.target.value)}
                >
                  <option value="">Staff charges only</option>
                  {slots.map((x) => (
                    <option key={x.pool.label} value={x.pool.label}>
                      {x.pool.label} + 1 charge
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <small>
              Expires {timeText(item.staff.until)} · {chargeText(cost)}
              {slot ? " + 1 slot" : ""}
            </small>
            <button
              type="button"
              disabled={item.staff.charges < cost}
              onClick={() =>
                run({ kind: "staffCast", index, slot, ...selected })
              }
            >
              Cast {selected.label}
            </button>
          </>
        )}
      </div>
    </details>
  );
}
