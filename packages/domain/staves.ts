import { carried } from "./economy.ts";
import { staffEntry } from "../content/gear.ts";
import { bySpellName } from "../content/spells.ts";
import { optionsFor } from "../content/options.ts";
import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { spontaneous } from "./spells.ts";

export function staffSlots(s: State) {
  const second = s.progress?.origin?.dual;
  return s.pools.flatMap((pool) => {
    const m = pool.label.match(/^(.+) · (?:Rank |R)([1-9]|10)(?: #\d+)?$/);
    if (!m || pool.recovery !== "Daily" || m[1] === "Curriculum") return [];
    const source = m[1].replace(/ \d+$/, ""),
      path =
        source === second?.role
          ? second.path
          : (s.progress?.path ?? s.candidate?.path ?? "");
    const tradition = optionsFor(source, path).tradition;
    if (!tradition) return [];
    return [
      { pool, rank: Number(m[2]), spontaneous: spontaneous(source), tradition },
    ];
  });
}
export function staffOptions(s: State, index: number) {
  const item = s.items[index];
  if (!item || item.charges || item.quantity !== 1 || !carried(item)) return [];
  const list = staffEntry(item)?.staff ?? [];
  const slots = staffSlots(s);
  return list.filter(({ label, rank }) => {
    const spell = bySpellName.get(label.toLowerCase());
    return (
      spell &&
      (rank === 0 ? spell.rank === 0 : spell.rank > 0 && spell.rank <= rank) &&
      slots.some(
        (x) =>
          x.tradition &&
          spell.traditions.includes(x.tradition) &&
          x.rank >= rank,
      )
    );
  });
}
type Charge = Extract<Op, { kind: "prepareStaff" }>;
export function prepareStaff(s: State, o: Omit<Charge, "kind">, diff: Diff) {
  if ((s.staffUntil ?? 0) > s.time)
    throw Error("Prepare only one staff per day.");
  const slots = staffSlots(s),
    base = Math.max(0, ...slots.map((x) => x.rank));
  if (!base) throw Error("A staff requires ranked spell slots.");
  const item = s.items[o.index];
  if (!staffOptions(s, o.index).length)
    throw Error("Choose a carried staff with a spell on your spell list.");
  let charges = base;
  if (o.slot) {
    const slot = slots.find((x) => x.pool.label === o.slot);
    if (!slot || slot.spontaneous || slot.pool.current < 1)
      throw Error("Choose an available prepared spell slot.");
    const copies = s.spells.filter(
      (x) => x.cost === o.slot && x.prepared && !x.spent,
    );
    const copy = o.copy === undefined ? copies[0] : s.spells[o.copy];
    if (o.copy !== undefined && !copies.includes(copy))
      throw Error("Choose an available prepared spell.");
    if (copy) {
      copy.spent = true;
      diff(copy.label, "Prepared", "Expended for staff");
    }
    diff(o.slot, slot.pool.current, slot.pool.current - 1);
    slot.pool.current--;
    charges += slot.rank;
  } else if (o.copy !== undefined)
    throw Error("Choose a slot for the prepared spell.");
  s.staffUntil = s.time + 86400;
  if (item.category !== "Staves") {
    diff(item.label + " category", item.category ?? "Other", "Staves");
    item.stockId = staffEntry(item)!.label;
    item.category = "Staves";
  }
  item.staff = { charges, until: s.staffUntil };
  diff(item.label + " charges", 0, charges);
  return "Prepared " + item.label;
}
export function staffCast(
  s: State,
  o: Extract<Op, { kind: "staffCast" }>,
  diff: Diff,
) {
  const item = s.items[o.index];
  if (!item?.staff || item.staff.until <= s.time)
    throw Error("Prepare this staff before casting.");
  if (!item.equipped) throw Error("Equip the staff before casting.");
  if (
    !staffOptions(s, o.index).some(
      (x) => x.label === o.label && x.rank === o.rank,
    )
  )
    throw Error(
      "Select a staff spell on your spell list at an available rank.",
    );
  const cost = o.slot ? 1 : o.rank;
  if (cost > item.staff.charges) throw Error("Not enough staff charges.");
  if (o.slot) {
    const slot = staffSlots(s).find((x) => x.pool.label === o.slot);
    if (
      !slot?.spontaneous ||
      !slot.pool.current ||
      slot.rank < o.rank ||
      !o.rank
    )
      throw Error("Choose a spontaneous slot of the spell’s rank or higher.");
    diff(o.slot, slot.pool.current, slot.pool.current - 1);
    slot.pool.current--;
  }
  diff(item.label + " charges", item.staff.charges, item.staff.charges - cost);
  item.staff.charges -= cost;
  const title = o.label + " · rank " + (o.rank || Math.ceil(s.build.level / 2));
  diff(item.label, "Ready", "Cast " + title);
  return "Cast " + title + " from " + item.label;
}
