import { useState } from "react";
import {
  arrivals,
  compositions,
  cost,
  describeThreat,
  encounterWaves,
  foeArrivals,
  partyProfile,
  quickGroups,
  rollOdds,
  threats,
  type BudgetPC,
  type BudgetFoe,
  type Threat,
} from "../../packages/domain/encounters.ts";

export type EncounterBudgetProps = {
  partyLevel: number;
  autoLevel?: boolean;
  pwl: boolean;
  party: BudgetPC[];
  foes: BudgetFoe[];
  target: Threat;
  onTarget: (target: Threat) => void;
  add: (levels: number[]) => void;
};

type Wave = ReturnType<typeof encounterWaves>[number];

function summary(xp: number | undefined, wave: Wave) {
  return xp === undefined
    ? "Unknown · outside the XP table"
    : `${xp} XP · ${describeThreat(xp, wave.limits)}`;
}

function lineup(levels: number[]) {
  return [...new Set(levels)]
    .map((level) => {
      const count = levels.filter((l) => l === level).length;
      return `${count} × level ${level}`;
    })
    .join(" + ");
}

function PartyAdvice({
  party,
  partyLevel,
  autoLevel,
}: Pick<EncounterBudgetProps, "party" | "partyLevel" | "autoLevel">) {
  const levels = party.map((pc) => pc.level);
  const { level, basis } = partyProfile(levels);
  return (
    <>
      {new Set(levels).size > 1 && (
        <small>
          Suggested party level {level} ·{" "}
          {basis === "average"
            ? "Average level rounded to the nearest whole level."
            : basis === "highest"
              ? "Use the highest level when only one or two PCs lag behind."
              : "Use the lower group’s level. At that level, budget for one extra PC per two levels the strongest PC is ahead."}{" "}
          {autoLevel
            ? "Each wave uses the level of the PCs present. Set a party level to override it."
            : `All waves use the chosen party level of ${partyLevel}.`}
        </small>
      )}
      {levels.includes(0) && (
        <div className="notice">
          Level 0 PCs are especially vulnerable. For a safer estimate, use party
          level −1 for a level 0 group.
        </div>
      )}
    </>
  );
}

function Warnings({ waves }: { waves: Wave[] }) {
  const [flight, setFlight] = useState(false);
  const [noRange, setNoRange] = useState(false);
  return (
    <div className="notice">
      {waves.some((w) => w.pcs === 1) && (
        <p>
          A lone PC risks concentrated attacks and has no one to provide aid if
          incapacitated. The Low adjustment gives 0 XP, below Trivial. Review
          both by hand.
        </p>
      )}
      {waves.some((w) => w.pcs === 2 && !w.extra) && (
        <p>
          With two PCs, Low and Trivial both give 20 XP. Review the threat by
          hand.
        </p>
      )}
      <small>
        Check terrain, surprise, depleted resources and dangerous combinations.
        XP alone cannot predict victory.
      </small>
      <div className="wrap">
        <label className="row">
          <input
            type="checkbox"
            checked={flight}
            onChange={(e) => setFlight(e.target.checked)}
          />{" "}
          Flying archer
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={noRange}
            onChange={(e) => setNoRange(e.target.checked)}
          />{" "}
          Party lacks ranged attacks
        </label>
      </div>
      {flight && noRange && (
        <p role="status">
          The archer can attack from beyond the party’s reach. Offer cover, a
          route to high ground or a way to force a landing.
        </p>
      )}
    </div>
  );
}

export function EncounterBudget({
  partyLevel,
  autoLevel = false,
  pwl,
  party,
  foes,
  target,
  onTarget,
  add,
}: EncounterBudgetProps) {
  const pcs = arrivals(party);
  const { expected, possible } = foeArrivals(foes);
  const waves = encounterWaves(partyLevel, pcs, foes, pwl, autoLevel);
  const last = waves.at(-1)!;
  const remaining =
    last.expected === undefined
      ? undefined
      : last.limits[target] - last.expected;
  const suggestions = compositions(last.level, remaining ?? 0, pwl);
  function pricedFoes(wave: Wave, previous?: Wave) {
    // A confirmed arrival supersedes an earlier reserve. A level change
    // also reprices opponents who have been fighting since earlier rounds.
    const costs = new Map<string, BudgetFoe>();
    for (const foe of [...possible, ...expected])
      if (
        foe.round === wave.round ||
        (foe.round < wave.round && wave.level !== previous?.level)
      )
        costs.set(foe.id, foe);
    return [...costs.values()];
  }
  return (
    <section className="card encounter-budget">
      <div className="wrap">
        <h2>Encounter budget</h2>
        <label>
          Target threat
          <select
            value={target}
            onChange={(e) => onTarget(e.target.value as Threat)}
          >
            {threats.map((t) => (
              <option key={t} value={t}>
                {t} ({last.limits[t]} XP)
              </option>
            ))}
          </select>
        </label>
      </div>
      <PartyAdvice party={pcs} partyLevel={partyLevel} autoLevel={autoLevel} />
      {pwl && (
        <small>
          Proficiency without Level uses the alternate creature XP table.
          Hazards keep their standard costs. Check abilities across large level
          gaps.
        </small>
      )}
      <small>
        Assumes everyone who arrives stays in the fight. Worst overlap includes
        reserves.
        {foes.some((f) => f.exclusive?.trim()) &&
          " Only the costliest available alternative in each group counts."}
      </small>
      {waves.map((w, i) => (
        <div key={w.round} className="notice">
          <div className="wrap">
            <b>
              {w.round === 1 && "Opening · "}Round {w.round} · {w.pcs}{" "}
              {w.pcs === 1 ? "PC" : "PCs"}
            </b>
            <span>Party level {w.level}</span>
            {w.extra > 0 && <span>+{w.extra} for level difference</span>}
            {w.pcs > 0 && (
              <span>
                {target} budget {w.limits[target]} XP
              </span>
            )}
          </div>
          <p>Expected {summary(w.expected, w)}</p>
          <p>Worst overlap {summary(w.worst, w)}</p>
          {pricedFoes(w, waves[i - 1]).map((f) => {
            const xp = cost(f.level, w.level, f.kind, pwl);
            return (
              <small key={f.id}>
                {f.name} ·{" "}
                {xp === undefined ? "Level outside XP table" : `${xp} XP`}
                {f.kind !== "creature" && ` · ${f.kind} hazard`}
                {f.reserve && " · reserve"}
                {f.exclusive?.trim() && ` · alternative in ${f.exclusive}`}
              </small>
            );
          })}
        </div>
      ))}
      {!pcs.length ? (
        <p>Choose participating PCs to set a budget.</p>
      ) : remaining === undefined ? (
        <p>Review the levels outside the XP table before adding a group.</p>
      ) : (
        <div className="notice">
          <b>
            {remaining < 0
              ? `${-remaining} XP over target`
              : `${remaining} XP remaining`}
          </b>
          <small>
            Based on expected overlap with the full party. New opponents join
            together.
          </small>
          {suggestions.length > 0 ? (
            <div className="wrap">
              {suggestions.map(({ name, levels, xp }) => (
                <button key={name} type="button" onClick={() => add(levels)}>
                  Add {name} · {lineup(levels)} · {xp} XP
                </button>
              ))}
            </div>
          ) : (
            remaining > 0 && <small>No creature fits the remaining XP.</small>
          )}
        </div>
      )}
      {!!pcs.length && (
        <details className="notice">
          <summary>Quick adventure groups</summary>
          <small>
            Four-character examples using the selected role. Check the combined
            threat for this party before adding a group.
          </small>
          {quickGroups(last.level, pwl).map(({ name, levels, xp }) => (
            <div key={name} className="wrap">
              <span className="grow">
                {lineup(levels)} · +{xp} XP
                {last.expected !== undefined && (
                  <small>Combined · {summary(last.expected + xp, last)}</small>
                )}
              </span>
              <button type="button" onClick={() => add(levels)}>
                Add {name}
              </button>
            </div>
          ))}
        </details>
      )}
      <Warnings waves={waves} />
      <Matchup party={pcs} foes={possible} />
    </section>
  );
}

type Source = { id: string; name: string; value: number };
function useStat(label: string, options: Source[]) {
  const [id, select] = useState<string>();
  const [manual, edit] = useState<string>();
  const source = options.find((o) => o.id === id) ?? options[0];
  const value = manual ?? String(source?.value ?? "");
  return {
    value: value !== "" && Number.isSafeInteger(+value) ? +value : undefined,
    field: (
      <div className="grow">
        {options.length > 0 && (
          <label>
            {label === "Target AC" ? "Defender" : "Attacker"}
            <select
              value={manual === undefined ? source.id : ""}
              onChange={(e) => {
                select(e.target.value);
                edit(e.target.value ? undefined : value);
              }}
            >
              <option value="">Manual</option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.value})
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          {label}
          <input
            type="number"
            value={value}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
      </div>
    ),
  };
}

type MatchupProps = Pick<EncounterBudgetProps, "party" | "foes">;
function Roll({ save, party, foes }: MatchupProps & { save: boolean }) {
  const modifier = useStat(
    save ? "Save modifier" : "Attack modifier",
    save
      ? []
      : foes.flatMap((f) =>
          f.attack === undefined
            ? []
            : [{ id: f.id, name: f.name, value: f.attack }],
        ),
  );
  const dc = useStat(
    save ? "Save DC" : "Target AC",
    save
      ? []
      : party.flatMap((p) =>
          p.ac === undefined ? [] : [{ id: p.id, name: p.name, value: p.ac }],
        ),
  );
  return (
    <>
      <div className="wrap">
        {modifier.field}
        {dc.field}
      </div>
      <div role="status">
        {modifier.value === undefined || dc.value === undefined ? (
          <p>Enter two whole numbers to see the odds.</p>
        ) : (
          rollOdds(modifier.value, dc.value).map(
            ({ degree, faces, percent }, i) => (
              <p key={degree}>
                {degree}
                {!save &&
                  (i === 2
                    ? " (ordinary hit)"
                    : i === 3
                      ? " (critical hit)"
                      : "")}{" "}
                · {percent}%
                {faces.length > 0 &&
                  ` · d20 ${faces[0]}${faces.length > 1 ? "–" + faces.at(-1) : ""}`}
              </p>
            ),
          )
        )}
      </div>
    </>
  );
}

function Matchup(props: MatchupProps) {
  const [save, setSave] = useState(false);
  return (
    <details className="notice">
      <summary>Inspect a matchup</summary>
      <small>
        One d20 roll, including natural 1 and 20 adjustments. Enter final
        modifiers and defenses. Edits here stay in this preview.
      </small>
      <label>
        Roll type
        <select
          value={save ? "save" : "attack"}
          onChange={(e) => setSave(e.target.value === "save")}
        >
          <option value="attack">Attack against AC</option>
          <option value="save">Saving throw against DC</option>
        </select>
      </label>
      <Roll {...props} save={save} key={save ? "save" : "attack"} />
    </details>
  );
}
