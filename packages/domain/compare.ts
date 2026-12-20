import { attributes, attrName, ranks } from "../content/creation.ts";
import { selectors, plus, type State } from "./model.ts";
import { coinsText } from "./economy.ts";
import { wallet } from "./market.ts";
import type { readBuild } from "../importers/pathbuilder.ts";
type Row = {
  field: string;
  current: string;
  incoming: string;
  estimated: boolean;
  changed: boolean;
};
const key = (s: string) =>
  s.normalize("NFKC").trim().toLowerCase().replace(/[’']/g, "");
function group(entries: [string, number][]) {
  const grouped = new Map<string, { label: string; count: number }>();
  for (const [label, amount] of entries) {
    const k = key(label);
    const row = grouped.get(k) ?? { label, count: 0 };
    row.count += amount;
    grouped.set(k, row);
  }
  return grouped;
}
function slots(s: State, rank: number) {
  return s.pools.reduce((n, x) => {
    const match = x.label.match(/ · (?:Rank |R)(\d+)(?: #\d+)?$/);
    return (
      n +
      (match && Number(match[1]) === rank && x.recovery === "Daily" ? x.max : 0)
    );
  }, 0);
}
export function compareBuild(
  current: State,
  report: Pick<ReturnType<typeof readBuild>, "state" | "evidence">,
) {
  const rows: Row[] = [];
  const { state: incoming, evidence } = report;
  const left = current.progress ?? current.candidate,
    right = incoming.candidate;
  function add(field: string, a: unknown, b: unknown) {
    if (b == null || b === "") return;
    rows.push({
      field,
      current: String(a ?? "—"),
      incoming: String(b),
      estimated: evidence.estimates.includes(field),
      changed: key(String(a ?? "")) !== key(String(b)),
    });
  }
  for (const [field, title] of [
    ["level", "Level"],
    ["role", "Class"],
    ["ancestry", "Ancestry"],
    ["maxHP", "Maximum HP"],
  ] as const)
    if (incoming.build[field])
      add(title, current.build[field] || null, incoming.build[field]);
  for (const k of selectors) add(k, current.build[k], incoming.build[k]);
  if (right) {
    for (const k of ["background", "heritage", "path"] as const)
      add(
        k === "path"
          ? "Class path"
          : k === "heritage"
            ? "Heritage"
            : "Background",
        left?.[k],
        right[k],
      );
    for (const k of attributes) {
      if (incoming.missingAttributes?.includes(k)) continue;
      const format = (p: typeof left) =>
        p
          ? plus(p.attributes[k]) + (p.partial.includes(k) ? " · partial" : "")
          : null;
      add(
        attrName[k],
        current.missingAttributes?.includes(k) ? null : format(left),
        format(right),
      );
    }
    for (const skill of new Set([
      ...evidence.skills,
      ...Object.keys(right.skills),
    ]))
      add(
        skill,
        left ? ranks[left.skills[skill] ?? 0] : null,
        ranks[right.skills[skill] ?? 0],
      );
    for (const feat of right.feats)
      add(
        "Feat · " + feat.label,
        left?.feats.find((x) => key(x.label) === key(feat.label))?.level,
        feat.level,
      );
  }
  if (evidence.money)
    add("Wallet", coinsText(wallet(current)), coinsText(wallet(incoming)));
  if (evidence.focus)
    add(
      "Focus capacity",
      current.pools.find((x) => x.label === "Focus Points")?.max ?? 0,
      incoming.pools.find((x) => x.label === "Focus Points")?.max ?? 0,
    );
  function counts(prefix: string, entries: (s: State) => [string, number][]) {
    const a = group(entries(current)),
      b = group(entries(incoming));
    for (const [k, v] of b)
      add(prefix + " · " + v.label, a.get(k)?.count ?? 0, v.count);
  }
  counts("Gear", (s) => s.items.map((x) => [x.stockId ?? x.label, x.quantity]));
  counts("Spell", (s) =>
    s.spells.map((x) => [x.label + " (" + (x.rank || "cantrip") + ")", 1]),
  );
  for (const rank of evidence.ranks)
    add("Rank " + rank + " slots", slots(current, rank), slots(incoming, rank));
  return rows.sort((a, b) => Number(b.changed) - Number(a.changed));
}
