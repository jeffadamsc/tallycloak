import { useState } from "react";
import type { Battle, Combatant } from "../../packages/domain/battle.ts";
import {
  changeAir,
  exposed,
  fallResult,
  holdBreath,
  resolveFall,
} from "../../packages/domain/battle-environment.ts";
import { breathRounds } from "../../packages/domain/environment.ts";
import { Num, num } from "./shared.tsx";

type Controls = {
  b: Battle;
  f: Combatant;
  run: (reason: string, change: () => Battle) => void;
};

function Breath({ b, f, run }: Controls) {
  const [con, setCon] = useState(0);
  const [control, setControl] = useState(false);
  const rounds = breathRounds(con, control);
  const a = f.air;
  return (
    <>
      <h4>
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2439">
          Breath and suffocation
        </a>
      </h4>
      {a ? (
        <>
          <div className="wrap">
            {a.rounds ? (
              <>
                <b>
                  {a.rounds} rounds of air{a.exerted && " · exerted"}
                </b>
                <button
                  onClick={() =>
                    run("Speak", () => changeAir(b, f.id, "Speak"))
                  }
                >
                  Speak and lose all air
                </button>
                <button
                  onClick={() =>
                    run("Lose air", () => changeAir(b, f.id, "Lose"))
                  }
                >
                  Lose 1 round of air
                </button>
              </>
            ) : (
              <b>Suffocating · check Fortitude at turn end</b>
            )}
            <button
              onClick={() =>
                run("Restore air", () => changeAir(b, f.id, "Recover"))
              }
            >
              Restore access to air
            </button>
          </div>
          <small>
            Turn end costs 1 round, or 2 after attacking or casting. Each
            critical hit taken or critical failure on a save against damage
            costs 1 more. Speaking spends all air.
          </small>
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run("Hold breath", () => holdBreath(b, f.id, num(data, "rounds")));
          }}
        >
          <small>
            Start when the creature loses access to air. Adjust the remaining
            rounds if it has already held its breath.
          </small>
          <div className="gm-fields">
            <label>
              Constitution modifier
              <input
                type="number"
                min={-5}
                max={100}
                defaultValue={con}
                required
                onChange={(event) => setCon(Number(event.target.value))}
              />
            </label>
            <label className="row">
              <input
                type="checkbox"
                checked={control}
                onChange={(event) => setControl(event.target.checked)}
              />
              Breath Control × 25
            </label>
            <Num
              key={rounds}
              title="Rounds of air"
              name="rounds"
              value={rounds}
            />
            <button>Hold breath</button>
          </div>
        </form>
      )}
    </>
  );
}

function Fall({ b, f, run, targets }: Controls & { targets: Combatant[] }) {
  const [feet, setFeet] = useState("");
  const [depth, setDepth] = useState(0);
  const [dive, setDive] = useState(false);
  const [catRank, setRank] = useState(0);
  const [selected, select] = useState("");
  const struck = targets.find((t) => t !== f && t.id === selected)?.id;
  const input = { feet: Number(feet), depth, dive, catRank, struck };
  const { distance, damage, final } = fallResult(f, input);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        run("Resolve fall", () =>
          resolveFall(b, f.id, {
            ...input,
            reflex: num(data, "reflex") || undefined,
          }),
        );
      }}
    >
      <h4>
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2352">Falling</a>
      </h4>
      <small>
        Resolve Grab an Edge or Arrest a Fall first. Enter the remaining
        distance at landing.
      </small>
      <div className="gm-fields">
        <label>
          Distance fallen in feet
          <input
            type="number"
            min={0}
            max={99999}
            required
            value={feet}
            onChange={(event) => setFeet(event.target.value)}
          />
        </label>
        <label>
          Water or soft landing depth in feet
          <input
            type="number"
            min={0}
            max={99999}
            defaultValue={0}
            onChange={(event) => setDepth(Number(event.target.value))}
          />
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={dive}
            onChange={(event) => setDive(event.target.checked)}
          />
          Intentional dive
        </label>
        <label>
          Cat Fall · Acrobatics
          <select
            value={catRank}
            onChange={(event) => setRank(Number(event.target.value))}
          >
            {["No Cat Fall", "Trained", "Expert", "Master", "Legendary"].map(
              (label, i) => (
                <option key={label} value={i}>
                  {label}
                </option>
              ),
            )}
          </select>
        </label>
        {targets.length > 1 && (
          <label>
            Lands on
            <select
              value={struck ?? ""}
              onChange={(event) => select(event.target.value)}
            >
              <option value="">No creature</option>
              {targets
                .filter((t) => t !== f)
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
            </select>
          </label>
        )}
        {struck && (
          <Num
            key={struck}
            title="Reflex d20 vs DC 15 (blank to roll)"
            name="reflex"
            min={1}
            max={20}
            required={false}
          />
        )}
      </div>
      {feet && (
        <small>
          Effective distance {distance} ft · {damage} bludgeoning · {final}{" "}
          after defenses{final > 0 && " · land prone"}
        </small>
      )}
      <button>Resolve fall</button>
    </form>
  );
}

export function BattleEnvironment({
  battle: b,
  save,
}: {
  battle: Battle;
  save: (next: Battle, reason: string) => void;
}) {
  const [selected, select] = useState("");
  const [error, fail] = useState("");
  const targets = b.fighters.filter((f) => exposed(b, f));
  const f = targets.find((f) => f.id === (selected || b.current)) ?? targets[0];
  if (!f) return null;
  const run: Controls["run"] = (reason, change) => {
    try {
      save(change(), (reason + " · " + f.name).slice(0, 200));
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  };
  return (
    <details className="card">
      <summary>Breath and falls</summary>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <label>
        Affected creature
        <select
          value={f.id}
          onChange={(event) => {
            select(event.target.value);
            fail("");
          }}
        >
          {targets.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <div key={f.id} className="gm-entry">
        <Breath b={b} f={f} run={run} />
        <Fall b={b} f={f} run={run} targets={targets} />
      </div>
    </details>
  );
}
