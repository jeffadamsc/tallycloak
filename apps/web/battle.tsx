import { commandMinion } from "../../packages/domain/initiative.ts";
import { CombatPanel } from "./combat.tsx";
import { HazardResolution } from "./hazards.tsx";
import { BattleEnvironment } from "./battle-environment.tsx";
import { InitiativePanel } from "./initiative.tsx";
import {
  SharedStats,
  StatWarning,
  healthText,
  armorText,
  type StatControls,
} from "./combat-stats.tsx";
import { statLabels } from "../../packages/domain/combat-stats.ts";
import { useState } from "react";
import {
  adjustCombatant,
  record,
  unverifiedStats,
  type Battle,
  type Combatant,
} from "../../packages/domain/battle.ts";
import {
  trackDetection,
  currentThreat,
} from "../../packages/domain/encounter-plan.ts";
import { describeThreat } from "../../packages/domain/encounters.ts";
import { Card, Num, Field, str, num } from "./shared.tsx";
import type { PlannerProps } from "./encounter-plan.tsx";

type BattleProps = {
  battle: Battle;
  save: (next: Battle, reason: string) => void;
};

function Detection({ battle, save }: BattleProps) {
  const [observer, setObserver] = useState("");
  const first =
    battle.fighters.find((f) => f.id === observer) ?? battle.fighters[0];
  return (
    <details>
      <summary>Detection by observer</summary>
      <label>
        Observer
        <select value={first.id} onChange={(e) => setObserver(e.target.value)}>
          {battle.fighters.map((f) => (
            <option value={f.id} key={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <small>
        Use the observer’s Perception DC and Stealth results. An alert can
        reveal danger while a creature’s position stays unknown.
      </small>
      {battle.fighters
        .filter((f) => f.id !== first.id)
        .map((f) => {
          const seen = battle.detection.find(
            (d) => d.observer === first.id && d.target === f.id,
          )?.state;
          return (
            <label key={f.id}>
              {f.name} relative to {first.name}
              <select
                value={seen ?? ""}
                onChange={(e) =>
                  save(
                    trackDetection(
                      battle,
                      first.id,
                      f.id,
                      e.target.value as NonNullable<typeof seen>,
                    ),
                    "Change detection",
                  )
                }
              >
                <option disabled value="">
                  Unresolved
                </option>
                {["observed", "hidden", "undetected", "unnoticed"].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </label>
          );
        })}
    </details>
  );
}

const stats = {
  ...statLabels,
  shield: "Shield HP",
  hardness: "Shield Hardness",
  regeneration: "Regeneration",
} as const;
const optionalStats = {
  fastHealing: "Fast healing",
  flySpeed: "Fly Speed",
  swimSpeed: "Swim Speed",
  climbSpeed: "Climb Speed",
  burrowSpeed: "Burrow Speed",
  spellDC: "Spell DC",
  spellAttack: "Spell attack modifier",
  heroPoints: "Hero Points",
} as const;
const toggles = {
  diehard: "Diehard",
  toughness: "Toughness",
  underwaterMarauder: "Underwater Marauder",
} as const;
function Rulings({ battle, save }: BattleProps) {
  const [selected, select] = useState("");
  const [error, fail] = useState("");
  const active =
    battle.fighters.find((f) => f.id === (selected || battle.current)) ??
    battle.fighters[0];
  return (
    <details>
      <summary>Combat cards and GM rulings</summary>
      <label>
        Inspect participant
        <select
          value={active.id}
          onChange={(e) => {
            select(e.target.value);
            fail("");
          }}
        >
          {battle.fighters.map((f) => (
            <option value={f.id} key={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        Override the current card without changing a private character or saved
        template. Missing stats start with placeholders such as 1 HP, AC 10 and
        +0 saves.
      </p>
      <StatWarning f={active} />
      <form
        key={JSON.stringify(active)}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const changes: Partial<Combatant> = {
            name: str(f, "name"),
            significant: f.has("significant"),
            position: str(f, "position"),
            notes: str(f, "notes"),
            immunities: str(f, "immunities"),
            resistances: str(f, "resistances"),
            weaknesses: str(f, "weaknesses"),
            traits: str(f, "traits"),
            deactivatedBy: str(f, "deactivatedBy"),
            environment: str(f, "environment") as Combatant["environment"],
          };
          for (const key of Object.keys(
            optionalStats,
          ) as (keyof typeof optionalStats)[])
            changes[key] = str(f, key) ? num(f, key) : undefined;
          for (const key of Object.keys(toggles) as (keyof typeof toggles)[])
            changes[key] = f.has(key);
          if (!num(f, "regeneration"))
            changes.regenerationSuppressed = undefined;
          for (const k of Object.keys(stats) as (keyof typeof stats)[])
            if (f.has(k)) changes[k] = num(f, k);
          if (f.has("verified")) changes.unverified = [];
          try {
            const next = adjustCombatant(
              battle,
              active.id,
              changes,
              str(f, "reason"),
            );
            save(next, "GM ruling for " + active.name);
            fail("");
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        <div className="gm-fields">
          <label>
            Combat name
            <input
              name="name"
              defaultValue={active.name}
              required
              pattern=".*\S.*"
              maxLength={100}
            />
          </label>
          <Field
            title="Position"
            name="position"
            value={active.position}
            required={false}
          />
          {(Object.keys(stats) as (keyof typeof stats)[]).map((key) => {
            if (active.hazardStats) {
              const defense = key === "maxHp" || key === "tempHp" ? "hp" : key;
              if (
                ["hp", "ac", "fortitude", "reflex", "will"].includes(defense) &&
                !active.hazardStats.some((stat) => stat === defense)
              )
                return null;
            }
            const mod = ["fortitude", "reflex", "will", "perception"].includes(
              key,
            );
            return (
              <Num
                key={key}
                title={stats[key]}
                name={key}
                min={mod ? -100 : key === "maxHp" ? 1 : 0}
                max={mod || key === "ac" ? 200 : 99999}
                value={active[key]}
              />
            );
          })}
          {(["traits", "immunities", "resistances", "weaknesses"] as const).map(
            (key) => (
              <label key={key}>
                {key[0].toUpperCase() + key.slice(1)}
                <input name={key} maxLength={500} defaultValue={active[key]} />
              </label>
            ),
          )}
          <label>
            Regeneration disabled by
            <input
              name="deactivatedBy"
              maxLength={500}
              defaultValue={active.deactivatedBy}
              placeholder="acid, fire"
            />
          </label>
          <label>
            Combat environment
            <select
              name="environment"
              defaultValue={active.environment ?? "land"}
            >
              <option value="land">On land or in the air</option>
              <option value="water">In water at the surface</option>
              <option value="underwater">Underwater</option>
            </select>
          </label>
          {(Object.keys(optionalStats) as (keyof typeof optionalStats)[]).map(
            (key) =>
              key === "heroPoints" && active.kind !== "pc" ? null : (
                <Num
                  key={key}
                  title={optionalStats[key]}
                  name={key}
                  min={key === "spellAttack" ? -100 : 0}
                  max={
                    key === "heroPoints"
                      ? 3
                      : key === "spellDC" || key === "spellAttack"
                        ? 100
                        : 99999
                  }
                  value={active[key]}
                  required={false}
                />
              ),
          )}
          {(Object.keys(toggles) as (keyof typeof toggles)[]).map((key) => (
            <label className="row" key={key}>
              <input type="checkbox" name={key} defaultChecked={active[key]} />
              {toggles[key]}
            </label>
          ))}
          <label className="row">
            <input
              type="checkbox"
              name="significant"
              defaultChecked={active.significant}
            />
            Use dying rules
          </label>
        </div>
        <small>
          Separate traits and damage types with commas. Undead, construct,
          mindless and void healing affect resolution. Hero Points are tracked
          on this encounter card only.
        </small>
        <label>
          Private tactics
          <textarea name="notes" maxLength={5000} defaultValue={active.notes} />
        </label>
        <Field title="Reason for ruling" name="reason" />
        {!!unverifiedStats(active).length && (
          <label className="row">
            <input type="checkbox" name="verified" />I verified all remaining
            stats, including unchanged values
          </label>
        )}
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <button>Apply ruling</button>
      </form>
    </details>
  );
}
function TurnActions({ battle: b, save }: BattleProps) {
  const [acting, select] = useState("");
  const [error, fail] = useState("");
  const minions = b.fighters.filter(
    (f) =>
      f.controller &&
      f.controller === b.current &&
      !f.out &&
      !f.reserve &&
      f.arrival <= b.round,
  );
  const actor = minions.find(
    (f) => f.id === acting && f.acted === b.round && f.actions > 0,
  );
  function grant(f: Combatant, mode: Parameters<typeof commandMinion>[2]) {
    try {
      const next = commandMinion(b, f.id, mode);
      save(next, "Activate " + f.name);
      select(f.id);
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <>
      {!!minions.length && !b.pending && !b.paused && (
        <div className="gm-entry">
          <b>
            Minions · {actor ? actor.name + " acting" : "Controller acting"}
          </b>
          {minions.map((f) => {
            const summon = f.bond === "Summon";
            return (
              <div className="wrap" key={f.id}>
                <span className="grow">
                  {f.name} · {f.bond} · {f.hp}/{f.maxHp} HP
                </span>
                {f.acted === b.round ? (
                  <>
                    <span>{f.actions} actions left</span>
                    {f.actions > 0 && (
                      <button onClick={() => select(actor === f ? "" : f.id)}>
                        {actor === f
                          ? "Return to controller"
                          : "Act as " + f.name}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {summon && !f.acted ? (
                      <button onClick={() => grant(f, "summoned")}>
                        After casting · {f.name}
                      </button>
                    ) : (
                      <button onClick={() => grant(f, "command")}>
                        {summon ? "Sustain " : "Command "}
                        {f.name} · 1 action
                      </button>
                    )}
                    {!summon && (
                      <button onClick={() => grant(f, "independent")}>
                        Independent · {f.name}
                      </button>
                    )}
                  </>
                )}
              </div>
            );
          })}
          <small>
            Use Independent only with a qualifying ability. Pay the spell cost
            before activating a summon. Review minion conditions and recovery on
            the controller’s turn.
          </small>
          {minions.some((f) => f.bond === "Mounted companion") && (
            <small>
              Rider and mount share attack penalties. Check lesser cover and
              reach for each target.
            </small>
          )}
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
        </div>
      )}
      <CombatPanel
        key={actor?.id ?? b.current}
        battle={b}
        save={save}
        acting={actor?.id}
      />
    </>
  );
}

export function BattlePanel({
  state,
  plan,
  save,
  ...stats
}: PlannerProps & StatControls) {
  const { battle: b, scene } = state;
  if (!b)
    return (
      <Card title="No active encounter" icon="compass">
        <p>
          Choose opponents in Deployment and set initiative to begin. Declaring
          an attack gives no free Strike.
        </p>
      </Card>
    );
  const current = b.fighters.find((f) => f.id === b.current);
  const story =
    current?.kind === "npc" &&
    state.npcs.find((n) => n.id === current.id)?.story;
  const openingPCs = b.fighters.filter(
    (f) => f.kind === "pc" && !f.reserve && f.arrival <= b.round && !f.out,
  ).length;
  const threat = currentThreat(
    b,
    plan.level,
    state.pwl,
    state.partyLevel === null,
  );
  const reserves = b.fighters
    .filter(
      (f) => !f.controller && !b.order.includes(f.id) && !f.delayed && !f.out,
    )
    .sort((a, b) => a.arrival - b.arrival);
  const saveBattle = (battle: Battle, reason: string) => {
    const npcs = state.npcs.map((n) => {
      const actor = battle.fighters.find((f) => f.id === n.id);
      const before = b.fighters.find((f) => f.id === n.id);
      return actor && before && actor.name !== before.name
        ? { ...n, name: actor.name }
        : n;
    });
    save({ ...state, battle, npcs }, reason);
  };
  const toggle = () => {
    const next = structuredClone(b);
    next.paused = !b.paused;
    const reason = b.paused ? "Resume encounter" : "Pause encounter";
    record(next, reason);
    saveBattle(next, reason);
  };
  const common = { battle: b, save: saveBattle };
  const deciding = b.fighters.some((f) => f.heroicRecovery);
  return (
    <>
      <div className="gm-overview wrap">
        <div className="grow">
          {b.phase === "initiative" ? (
            <>
              <b>Collecting initiative</b>
              <small>
                {b.paused && "Paused · "}
                {openingPCs} {openingPCs === 1 ? "PC" : "PCs"} at first contact
                {state.original?.expected !== undefined &&
                  " · Planned opposition · " + state.original.expected + " XP"}
              </small>
            </>
          ) : (
            <>
              <b>
                {b.paused ? "Paused" : (current?.name ?? "First contact")} ·
                Round {b.round} · {b.seconds}s
              </b>
              <small>
                Active opposition ·{" "}
                {threat.expected === undefined
                  ? "Check level range"
                  : threat.expected +
                    " XP · " +
                    describeThreat(threat.expected, threat.limits)}
              </small>
            </>
          )}
          {story && (
            <details key={current?.id}>
              <summary>GM story notes · {current?.name}</summary>
              <p className="lines">{story}</p>
            </details>
          )}
          {b.objective && <small>{b.objective}</small>}
          {b.countdown !== undefined && (
            <small>Countdown · {b.countdown} rounds</small>
          )}
        </div>
        <button onClick={toggle}>
          {b.paused ? "Resume encounter" : "Pause encounter"}
        </button>
      </div>
      {!b.paused && !b.pending && !deciding && (
        <div className="notice">
          <SharedStats battle={b} {...stats} />
          <Rulings {...common} />
        </div>
      )}
      {!deciding && <HazardResolution {...common} />}
      {!b.paused && !b.pending && !deciding && (
        <BattleEnvironment {...common} />
      )}
      <InitiativePanel {...common} mapped={!!state.battleSource}>
        {!deciding && (b.phase === "act" || b.pending) && (
          <TurnActions key={b.round + "-" + b.current} {...common} />
        )}
      </InitiativePanel>
      <Card title="GM notes" icon="scroll">
        <details>
          <summary>Flight and underwater rulings</summary>
          <p>
            For flight, track height in Position and use Fly each round,
            including to hover. Check falls, maneuvers, upward movement and
            three-dimensional reach.
          </p>
          <p>
            Set Combat environment on each card. The tracker applies water
            defenses, checks swim Speed and Underwater Marauder, halves ranged
            increments for underwater shots and suppresses fire effects
            underwater.
          </p>
          <small>
            Confirm whether attacks at the surface pass through water.{" "}
            <a
              href="https://2e.aonprd.com/Rules.aspx?ID=2421"
              target="_blank"
              rel="noreferrer"
            >
              Player Core combat rules ↗
            </a>
          </small>
        </details>
        {state.original && (
          <details>
            <summary>
              Original plan · {state.original.expected ?? "unknown"} XP expected
              · {state.original.worst ?? "unknown"} XP with reserves
            </summary>
            {state.original.participants.map((p) => (
              <small key={p.id}>
                {p.name} · Level {p.level} · {p.reserve ? "possible " : ""}round{" "}
                {p.round}
              </small>
            ))}
          </details>
        )}
        {current && (
          <div>
            <b>{current.name}</b> · {healthText(current)} · {armorText(current)}{" "}
            · {current.position}
            <StatWarning f={current} />
            <small>{current.notes}</small>
          </div>
        )}
        {reserves.length > 0 && (
          <small>
            Waiting ·{" "}
            {reserves
              .map(
                (f) =>
                  f.name +
                  " (" +
                  (f.reserve ? "reserve, " : "") +
                  "R" +
                  f.arrival +
                  ")",
              )
              .join(" · ")}
          </small>
        )}
        {[
          b.secret,
          scene.formation,
          scene.activities,
          scene.terrain,
          scene.effects,
        ]
          .filter(Boolean)
          .map((v, i) => (
            <small key={i}>{v}</small>
          ))}
        {!b.paused && <Detection {...common} />}
      </Card>
      {b.paused && <p>Saved mid-turn. Resume when the table is ready.</p>}
      <details className="card">
        <summary>GM log · {b.log.length} entries</summary>
        {b.log.toReversed().map((entry, i) => (
          <small key={i}>{entry}</small>
        ))}
      </details>
    </>
  );
}
