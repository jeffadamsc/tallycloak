import { useState } from "react";
import {
  unverifiedStats,
  type Battle,
  type Combatant,
} from "../../packages/domain/battle.ts";
import {
  reviewStats,
  statLabels,
  type StatValues,
} from "../../packages/domain/combat-stats.ts";
import type { PartyMember } from "../../packages/domain/gm-session.ts";

export function StatWarning({ f }: { f: Combatant }) {
  const unverified = unverifiedStats(f);
  if (!unverified.length) return null;
  return (
    <small className="gm-unverified">
      Unverified ·{" "}
      {unverified
        .map((key) => (key === "ac" ? "AC" : statLabels[key]))
        .join(", ")}
    </small>
  );
}

export type StatControls = {
  players: PartyMember[];
  refreshStats: () => void;
  importStats: (seat: string, values: StatValues) => void;
};

function Review({
  f,
  rows,
  importStats,
}: {
  f: Combatant;
  rows: ReturnType<typeof reviewStats>;
  importStats: StatControls["importStats"];
}) {
  const [values, choose] = useState<StatValues>(() =>
    Object.fromEntries(
      rows.filter((r) => r.selected).map((r) => [r.key, r.value]),
    ),
  );
  const invalid = (values.hp ?? f.hp) > (values.maxHp ?? f.maxHp);
  return (
    <details>
      <summary>Review shared stats for {f.name}</summary>
      <small>
        Only checked values replace this encounter’s card. The character sheet
        stays private. Check any ruling you intend to replace.
      </small>
      {rows.some((r) => r.protectedHp) && (
        <small>Injury preserved. Use a GM ruling to change current HP.</small>
      )}
      <table>
        <thead>
          <tr>
            <th>Stat</th>
            <th>Card</th>
            <th>Shared</th>
            <th>Import</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, value, unknown, protectedHp }) => (
            <tr key={key}>
              <th scope="row">
                {statLabels[key]}
                {unknown && <small className="gm-unverified">Unverified</small>}
              </th>
              <td>{f[key]}</td>
              <td>{value}</td>
              <td>
                <input
                  aria-label={"Import " + statLabels[key]}
                  type="checkbox"
                  checked={values[key] !== undefined}
                  disabled={protectedHp}
                  onChange={(e) => {
                    const next = { ...values };
                    if (e.target.checked) next[key] = value;
                    else delete next[key];
                    choose(next);
                  }}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {invalid && (
        <small role="alert">
          Current HP would exceed maximum HP. Review both values.
        </small>
      )}
      <button
        disabled={invalid || !Object.keys(values).length}
        onClick={() => importStats(f.id, values)}
      >
        Import selected stats for {f.name}
      </button>
    </details>
  );
}

export function SharedStats({
  battle,
  players,
  refreshStats,
  importStats,
}: StatControls & { battle: Battle }) {
  const cards = battle.fighters.filter((f) => f.kind === "pc");
  const unverified = cards.filter((f) => unverifiedStats(f).length);
  const members = new Map(players.map((p) => [p.id, p]));
  const connected = cards.filter((f) => members.has(f.id));
  if (!unverified.length && !connected.length) return null;
  const sharing = connected.filter((f) => members.get(f.id)?.stats);
  return (
    <>
      {!!unverified.length && (
        <div className="gm-unverified">
          <strong>Check defenses before rolling</strong>
          <small>
            {unverified.map((f) => f.name).join(", ")} · Unverified stats may
            use placeholders. Review shared values or edit the combat cards
            below.
          </small>
        </div>
      )}
      {!!connected.length && (
        <div className="wrap">
          <small className="grow">
            {sharing.length
              ? "Sharing combat stats · " +
                sharing.map((f) => f.name).join(", ")
              : "No combat stats shared"}
            . Existing cards only change when you approve an import or ruling.
          </small>
          <button onClick={refreshStats}>Refresh shared stats</button>
        </div>
      )}
      {sharing.map((f) => {
        const rows = reviewStats(f, members.get(f.id));
        return (
          rows.length > 0 && (
            <Review
              key={JSON.stringify([f.id, rows, rows.map((r) => f[r.key])])}
              f={f}
              rows={rows}
              importStats={importStats}
            />
          )
        );
      })}
    </>
  );
}
