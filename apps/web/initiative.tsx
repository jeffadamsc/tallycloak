import { useId, useState, type ReactNode } from "react";
import type {
  Battle,
  BattleEffect,
  Combatant,
} from "../../packages/domain/battle.ts";
import { die, rollDice } from "../../packages/domain/dice.ts";
import { canAct } from "../../packages/domain/combat.ts";
import {
  breathSaves,
  saveBreath,
} from "../../packages/domain/battle-environment.ts";
import { suffocationCheck } from "../../packages/domain/environment.ts";
import {
  deathThreshold,
  dyingAtTurnStart,
  heroPointOwner,
  recoverBattle,
  recoveryDC,
  resolveHeroicRecovery,
} from "../../packages/domain/battle-damage.ts";
import {
  addEffect,
  adjustCounters,
  admitReserve,
  advancePhase,
  canDelayOrReady,
  canReact,
  confirmHazard,
  conditions,
  delayTurn,
  effectPrompts,
  initiativeBonus,
  initiativePenalty,
  moveTie,
  nextActor,
  openingActor,
  readyAction,
  recoveryDue,
  regenerate,
  regenerationDue,
  removeEffect,
  resolveEffect,
  returnFromDelay,
  rollInitiative,
  setInitiative,
  suggestArrival,
  sustainEffect,
  sustainOptions,
  turnHealing,
  useReady,
} from "../../packages/domain/initiative.ts";
import { Card, Field, Num, num, str } from "./shared.tsx";
import { StatWarning, healthText } from "./combat-stats.tsx";

type Controls = {
  b: Battle;
  run: (reason: string, change: () => Battle) => void;
};
type Row = Controls & { f: Combatant };

function RollRow({ b, f, run }: Row) {
  const skills = useId();
  const [skill, choose] = useState(f.skill);
  const penalty = initiativePenalty(f, skill);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const roll =
          (event.nativeEvent as SubmitEvent).submitter?.getAttribute(
            "value",
          ) === "roll";
        run((roll ? "Roll " : "Save initiative for ") + f.name, () => {
          const bonus = str(data, "bonus") ? num(data, "bonus") : undefined;
          const next = setInitiative(b, f.id, {
            skill,
            bonus:
              f.initiativeBonus === undefined &&
              bonus === initiativeBonus(f, skill)
                ? undefined
                : bonus,
            total: str(data, "total") ? num(data, "total") : null,
            batch: str(data, "batch"),
            reaction: data.has("early"),
          });
          return roll ? rollInitiative(next, f.id) : next;
        });
      }}
    >
      <div className="wrap">
        <Num
          title={"Initiative total for " + f.name}
          name="total"
          min={-100}
          max={200}
          value={f.initiative}
          required={false}
        />
        <button aria-label={"Save initiative for " + f.name}>Save</button>
        <button value="roll" aria-label={"Roll " + f.name}>
          Roll d20
        </button>
      </div>
      <StatWarning f={f} />
      {f.kind === "complex" && (
        <small>
          Resolve the trigger first. Use the hazard’s Stealth modifier for
          initiative.
        </small>
      )}
      {penalty > 0 && (
        <small>
          Rolling subtracts {penalty} for status penalties. Enter physical
          totals after penalties.
        </small>
      )}
      <details>
        <summary>
          {f.skill}
          {f.batch && " · " + f.batch} ·{" "}
          {f.reaction ? "Early reaction allowed" : "No early reaction"}
        </summary>
        <div className="gm-fields">
          <label>
            Initiative skill for {f.name}
            <input
              list={skills}
              value={skill}
              onChange={(e) => choose(e.target.value)}
              maxLength={100}
              required
            />
            <datalist id={skills}>
              {[
                ...new Set([
                  "Perception",
                  "Stealth",
                  ...f.skills.map((s) => s.name),
                ]),
              ].map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <Num
            key={JSON.stringify([skill, initiativeBonus(f, skill)])}
            title="Initiative modifier"
            name="bonus"
            min={-100}
            max={200}
            value={initiativeBonus(f, skill)}
            required={false}
          />
          <Field
            title="Shared roll name"
            name="batch"
            value={f.batch}
            required={false}
          />
          <label className="row">
            <input type="checkbox" name="early" defaultChecked={f.reaction} />
            Allow reaction before first turn
          </label>
        </div>
      </details>
    </form>
  );
}

function Opening({ b, run, order }: Controls & { order: Combatant[] }) {
  return (
    <Card title="Initiative" icon="clock">
      <p>
        Roll when timing matters. Declaring an attack grants no free Strike. Use
        Perception, Stealth for Avoid Notice, or a skill that fits the
        situation.
      </p>
      <small>
        Save a physical roll as a total. For identical foes, save the same
        shared roll name before rolling. Decide who can react before their first
        turn.
      </small>
      <div className="wrap">
        <button onClick={() => run("Roll NPCs", () => rollInitiative(b))}>
          Roll NPCs
        </button>
        <small>Only unrolled NPCs and complex hazards.</small>
      </div>
      {b.manualOrder && (
        <p className="gm-verdict">
          GM order · The list below sets turn order. Original totals are kept.
        </p>
      )}
      {order.map((f, i) => {
        const previous = order[i - 1];
        return (
          <div key={f.id} className="gm-entry">
            {previous &&
              previous.initiative === f.initiative &&
              f.initiative !== null && (
                <button
                  onClick={() =>
                    run("Resolve initiative tie", () =>
                      moveTie(b, f.id, previous.id),
                    )
                  }
                >
                  Place {f.name} before {previous.name}
                </button>
              )}
            <RollRow key={f.initiative} b={b} f={f} run={run} />
          </div>
        );
      })}
      <small>
        Enemies normally win ties against PCs. Tied PCs choose their order.
      </small>
      <button
        className="primary"
        disabled={order.some((f) => f.initiative === null)}
        onClick={() => run("Begin initiative", () => advancePhase(b))}
      >
        Begin initiative
      </button>
      <small>
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2539">
          Starting an encounter
        </a>{" "}
        · <a href="https://2e.aonprd.com/Rules.aspx?ID=2541">Stealth</a> ·{" "}
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2542">Batch initiative</a>
      </small>
    </Card>
  );
}

function Arrival({ b, run, f }: Row) {
  const suggested = suggestArrival(b, f.id);
  return (
    <div className="gm-entry">
      <b>{f.name}</b> ·{" "}
      {f.scheduled
        ? "Scheduled"
        : f.kind === "simple"
          ? "Simple hazard"
          : "Reserve"}{" "}
      · Round {f.arrival}
      {f.exclusive && <small>Only one from {f.exclusive} can join.</small>}
      {f.notes && <small>{f.notes}</small>}
      {f.kind === "simple" ? (
        <button
          onClick={() => run("Trigger " + f.name, () => confirmHazard(b, f.id))}
        >
          Trigger {f.name}
        </button>
      ) : (
        <>
          <RollRow key={f.initiative} b={b} f={f} run={run} />
          {f.initiative !== null && (
            <form
              key={suggested}
              className="wrap"
              onSubmit={(event) => {
                event.preventDefault();
                const first = num(new FormData(event.currentTarget), "round");
                run("Admit " + f.name, () => admitReserve(b, f.id, first));
              }}
            >
              <label>
                First turn for {f.name}
                <select name="round" defaultValue={suggested}>
                  {[b.round, b.round + 1].map((n) => (
                    <option key={n} value={n}>
                      Round {n}
                      {n === suggested ? " (suggested)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button>Admit {f.name}</button>
            </form>
          )}
        </>
      )}
    </div>
  );
}

const timings = {
  manual: "Manual or Frightened",
  start: "Start of creator’s turn",
  end: "End of target’s turn",
  sustain: "Sustain on creator’s turn",
  persistent: "Persistent damage",
  save: "Affliction save",
};
function EffectEditor({ b, run, f }: Row) {
  const [timing, setTiming] = useState<BattleEffect["timing"]>("manual");
  const list = useId();
  return (
    <>
      {f.effects.map((e, index) => (
        <div key={index} className="wrap">
          <span className="grow">
            {e.label} {e.value} · {timings[e.timing]}
            {e.source &&
              " · from " +
                b.fighters.find((other) => other.id === e.source)?.name}
            {e.rounds && " · " + e.rounds + " rounds"}
            {e.public && " · public"}
          </span>
          <button
            onClick={() =>
              run("End " + e.label, () => removeEffect(b, f.id, index))
            }
          >
            Remove {e.label}
          </button>
        </div>
      ))}
      <form
        key={f.effects.length}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const label = str(data, "effect");
          run("Add " + label, () =>
            addEffect(b, f.id, {
              label,
              timing,
              value: num(data, "value"),
              source: str(data, "source"),
              rounds: num(data, "rounds") || undefined,
              dc: num(data, "dc") || undefined,
              damage: str(data, "damage") || undefined,
              damageType: str(data, "damageType") || undefined,
              public: data.has("public"),
            }),
          );
        }}
      >
        <div className="gm-fields">
          <label>
            Condition or effect
            <input
              name="effect"
              list={list}
              required
              maxLength={100}
              pattern=".*\S.*"
            />
            <datalist id={list}>
              {conditions.map((label) => (
                <option value={label} key={label} />
              ))}
            </datalist>
          </label>
          <Num title="Value" name="value" min={1} value={1} />
          <label>
            Created by
            <select name="source" defaultValue={b.current ?? f.id}>
              {b.fighters.map((other) => (
                <option value={other.id} key={other.id}>
                  {other.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Timing
            <select
              value={timing}
              onChange={(e) =>
                setTiming(e.target.value as BattleEffect["timing"])
              }
            >
              {Object.entries(timings).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {["start", "end", "save"].includes(timing) && (
            <Num
              title={
                timing === "save" ? "Rounds until save" : "Rounds remaining"
              }
              name="rounds"
              min={1}
              value={1}
            />
          )}
          {timing === "persistent" && (
            <>
              <Field
                title="Damage dice or amount"
                name="damage"
                required={false}
              />
              <Field title="Damage type" name="damageType" />
              <Num
                title="Flat check DC"
                name="dc"
                min={1}
                max={20}
                value={15}
              />
            </>
          )}
          {timing === "save" && <Num title="Save DC" name="dc" min={1} />}
          <label className="row">
            <input type="checkbox" name="public" />
            Show on player display
          </label>
        </div>
        <button>Add effect</button>
      </form>
    </>
  );
}

function Counters({ b, run }: Controls) {
  const [selected, select] = useState("");
  const f =
    b.fighters.find((f) => f.id === (selected || b.current)) ?? b.fighters[0];
  const tracksHp = !f.hazardStats || f.hazardStats.includes("hp");
  return (
    <details className="card">
      <summary>HP, actions and conditions</summary>
      <label>
        Update participant
        <select value={f.id} onChange={(e) => select(e.target.value)}>
          {b.fighters.map((f) => (
            <option value={f.id} key={f.id}>
              {f.name}
            </option>
          ))}
        </select>
      </label>
      <StatWarning f={f} />
      {f.kind === "pc" && (
        <small>
          Change maximum HP in the combat card at the top of this tab.
        </small>
      )}
      <form
        key={JSON.stringify([
          f.id,
          f.hp,
          f.actions,
          f.attacks,
          f.reaction,
          f.out,
        ])}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run("Update " + f.name, () =>
            adjustCounters(
              b,
              f.id,
              {
                hp: tracksHp ? num(data, "hp") : f.hp,
                actions: num(data, "actions"),
                attacks: num(data, "attacks"),
                reaction: data.has("reaction"),
                out: data.has("out"),
              },
              str(data, "reason"),
            ),
          );
        }}
      >
        <div className="gm-fields">
          {tracksHp && (
            <Num
              title={"HP out of " + f.maxHp}
              name="hp"
              max={f.maxHp}
              value={f.hp}
            />
          )}
          <Num
            title="Actions remaining"
            name="actions"
            max={10}
            value={f.actions}
          />
          <Num
            title="Attacks made"
            name="attacks"
            max={100}
            value={f.attacks}
          />
          <label className="row">
            <input
              type="checkbox"
              name="reaction"
              defaultChecked={f.reaction}
            />
            Reaction unspent
          </label>
          <label className="row">
            <input type="checkbox" name="out" defaultChecked={f.out} />
            Out of combat
          </label>
          <Field name="reason" title="Reason for adjustment" />
        </div>
        <button>Save counters</button>
      </form>
      <EffectEditor
        key={JSON.stringify([f.id, b.current])}
        b={b}
        run={run}
        f={f}
      />
    </details>
  );
}

function Timing({
  b,
  run,
  options,
}: Controls & { options: ReturnType<typeof effectPrompts> }) {
  const [choice, choose] = useState(0);
  const prompt = options[choice] ?? options[0];
  if (!prompt) return null;
  const { target, effect: e, index } = prompt;
  const decide = (
    decision: Parameters<typeof resolveEffect>[3],
    amount?: number,
    note?: string,
    stage?: number,
  ) =>
    run("Review " + e.label, () =>
      resolveEffect(b, target.id, index, decision, amount, note, stage),
    );
  const flat = e.damageDone;
  const remaining = e.timing === "manual" ? e.value : (e.rounds ?? 1);
  return (
    <div className="gm-entry" key={JSON.stringify([target.id, index, e])}>
      {options.length > 1 && (
        <label>
          Resolve next
          <select
            value={options.indexOf(prompt)}
            onChange={(event) => choose(Number(event.target.value))}
          >
            {options.map((option, i) => (
              <option value={i} key={i}>
                {option.target.name} · {option.effect.label} ·{" "}
                {timings[option.effect.timing]}
              </option>
            ))}
          </select>
        </label>
      )}
      <h4>
        {target.name} · {e.label} {e.value}
      </h4>
      <small>
        {timings[e.timing]}
        {e.source &&
          " · from " + b.fighters.find((f) => f.id === e.source)?.name}
      </small>
      {e.timing === "persistent" ? (
        <>
          <p>
            {flat
              ? "Flat check · DC " + (e.dc ?? 15)
              : [e.damage, e.damageType, "damage before mitigation"].join(" ")}
          </p>
          <form
            className="wrap"
            onSubmit={(event) => {
              event.preventDefault();
              decide(
                flat ? "flat" : "damage",
                num(new FormData(event.currentTarget), "result"),
              );
            }}
          >
            <Num
              title={flat ? "Flat check d20" : "Damage rolled"}
              name="result"
              min={flat ? 1 : 0}
              max={flat ? 20 : 99999}
            />
            <button>{flat ? "Apply flat check" : "Apply damage"}</button>
            {flat ? (
              <button type="button" onClick={() => decide("flat", die(20))}>
                Roll flat check
              </button>
            ) : (
              e.damage && (
                <button
                  type="button"
                  onClick={() =>
                    run("Roll persistent damage", () =>
                      resolveEffect(
                        b,
                        target.id,
                        index,
                        "damage",
                        rollDice(e.damage!).total,
                      ),
                    )
                  }
                >
                  Roll {e.damage}
                </button>
              )
            )}
          </form>
        </>
      ) : e.timing === "save" && remaining === 1 ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            decide(
              data.has("ended") ? "expire" : "keep",
              num(data, "interval"),
              str(data, "result"),
              num(data, "stage"),
            );
          }}
        >
          <div className="gm-fields">
            <Field
              title={"Save result and stage" + (e.dc ? " · DC " + e.dc : "")}
              name="result"
            />
            <Num
              title="New affliction stage"
              name="stage"
              min={1}
              value={e.value}
            />
            <Num
              title="Rounds to next save"
              name="interval"
              min={1}
              value={1}
            />
            <label className="row">
              <input type="checkbox" name="ended" />
              Affliction ended
            </label>
          </div>
          <button>Record save</button>
        </form>
      ) : (
        <div className="wrap">
          {e.timing === "sustain" ? (
            <button onClick={() => decide("expire")}>
              End unsustained effect
            </button>
          ) : (
            <button onClick={() => decide("tick")}>
              {remaining > 1 ? "Reduce to " + (remaining - 1) : "End effect"}
            </button>
          )}
          <button onClick={() => decide("keep")}>Keep unchanged</button>
        </div>
      )}
    </div>
  );
}

function Status({ f }: { f: Combatant }) {
  return (
    <>
      <b>{f.name}</b> · {healthText(f)}{" "}
      {f.tempHp > 0 && " + " + f.tempHp + " temporary"}
      <StatWarning f={f} />
      {f.air && !f.out && (
        <small>
          {f.air.rounds
            ? "Air remaining · " + f.air.rounds + " rounds"
            : "Suffocating"}
        </small>
      )}
      {f.regenerationSuppressed && <small>Regeneration suppressed</small>}
      {f.effects.length > 0 && (
        <small>
          {f.effects.map((e) => e.label + " " + e.value).join(" · ")}
        </small>
      )}
    </>
  );
}

function Order({ b, run, order }: Controls & { order: Combatant[] }) {
  const delayed = b.fighters.filter((f) => f.delayed);
  return (
    <Card title="Turn order" icon="clock" className="gm-order">
      {[...order, ...delayed].map((f) => (
        <div
          className="gm-entry"
          key={f.id}
          aria-current={f.id === b.current ? "step" : undefined}
        >
          <Status f={f} />
          <small>
            {f.out
              ? "Out"
              : f.delayed
                ? "Delayed"
                : f.id === b.current
                  ? "Current"
                  : f.acted === b.round
                    ? "Done"
                    : "Waiting"}{" "}
            · {f.initiative} · {canReact(f) ? "Reaction ready" : "No reaction"}
          </small>
          {f.ready && (
            <>
              <small>
                Ready · {f.ready.action} when {f.ready.trigger} ·{" "}
                {f.ready.attacks} prior attacks
              </small>
              {canReact(f) && f.id !== b.current && !b.pending && (
                <button
                  onClick={() => run("Readied action", () => useReady(b, f.id))}
                >
                  Use {f.name}’s readied action
                </button>
              )}
            </>
          )}
        </div>
      ))}
    </Card>
  );
}

function Act({ b, run, f }: Row) {
  const sustained = sustainOptions(b);
  const available = canAct(b, f) && f.actions > 0;
  return (
    <>
      <div className="wrap">
        <b>
          {f.actions} actions · {f.attacks} attacks
        </b>
        <span>{canReact(f) ? "Reaction ready" : "No reaction"}</span>
        <button
          disabled={!available}
          onClick={() =>
            run("Spend action", () =>
              adjustCounters(
                b,
                f.id,
                { actions: f.actions - 1 },
                "Spent one action",
              ),
            )
          }
        >
          Spend action
        </button>
        <button
          disabled={!canReact(f)}
          onClick={() =>
            run("Spend reaction", () =>
              adjustCounters(b, f.id, { reaction: false }, "Spent reaction"),
            )
          }
        >
          Spend reaction
        </button>
      </div>
      {f.effects.some((e) => /^(quickened|haste)$/i.test(e.label)) && (
        <small>Check which actions the extra action allows.</small>
      )}
      {f.effects.some((e) => /^confused$/i.test(e.label) && e.value > 0) && (
        <small>
          Confused prevents Delay, Ready and reactions. Choose targets at random
          for Strikes and offensive cantrips.{" "}
          <a href="https://2e.aonprd.com/Conditions.aspx?ID=63">
            Confused rules
          </a>
        </small>
      )}
      {sustained.map((o) => (
        <button
          key={o.target.id + ":" + o.index}
          disabled={!canAct(b, o.creator) || !o.creator.actions}
          onClick={() =>
            run("Sustain " + o.effect.label, () =>
              sustainEffect(b, o.target.id, o.index),
            )
          }
        >
          Sustain {o.effect.label} on {o.target.name} · 1 action
          {o.creator.controller && " from " + o.creator.name}
        </button>
      ))}
      {canDelayOrReady(f) && (
        <details>
          <summary>Ready · 2 actions</summary>
          <small>
            Choose one action or an untriggered free action. When the trigger
            occurs, spend a reaction and use the attack penalty saved now.{" "}
            <a href="https://2e.aonprd.com/Actions.aspx?ID=2299">Ready rules</a>
          </small>
          <form
            className="wrap"
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              run("Ready action", () =>
                readyAction(b, str(data, "action"), str(data, "trigger")),
              );
            }}
          >
            <Field name="action" title="Readied action" />
            <Field name="trigger" title="Ready trigger" />
            <button disabled={f.actions < 2}>Ready and end turn</button>
          </form>
        </details>
      )}
    </>
  );
}

function Recovery({ b, run, f }: Row) {
  const due = recoveryDue(b, f.id);
  const proposed = f.heroicRecovery;
  const owner = !f.hp && heroPointOwner(b, f);
  const threshold = deathThreshold(f);
  if (!due && !proposed && !owner) return null;
  return (
    <div className="notice">
      <b>
        {f.name} ·{" "}
        {proposed
          ? "Would reach Dying " + proposed
          : "Dying " + dyingAtTurnStart(b, f)}
        {" · "}Death at {threshold}
      </b>
      {!!due && (
        <form
          key={recoveryDC(f)}
          className="gm-fields"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            run("Resolve recovery for " + f.name, () =>
              recoverBattle(
                b,
                str(data, "face") ? num(data, "face") : undefined,
                num(data, "dc"),
                f.id,
              ),
            );
          }}
        >
          <Num
            title={"Recovery DC for " + f.name}
            min={1}
            max={200}
            name="dc"
            value={recoveryDC(f)}
          />
          <Num
            title={"Recovery d20 for " + f.name + " (blank to roll)"}
            name="face"
            min={1}
            max={20}
            required={false}
          />
          <button>Resolve recovery for {f.name}</button>
        </form>
      )}
      {owner && (
        <>
          <small>
            Confirm the player’s choice. Spend {owner.name}’s remaining{" "}
            {owner.heroPoints} Hero Point{owner.heroPoints === 1 ? "" : "s"} on
            the encounter card to stabilize {f.name} at 0 HP. Wounded stays
            unchanged.
          </small>
          <button
            onClick={() =>
              run("Heroic Recovery for " + f.name, () =>
                resolveHeroicRecovery(b, f.id, true),
              )
            }
          >
            Confirm Heroic Recovery for {f.name}
          </button>
        </>
      )}
      {!!proposed && (
        <button
          onClick={() =>
            run("Apply Dying to " + f.name, () =>
              resolveHeroicRecovery(b, f.id, false),
            )
          }
        >
          Apply Dying {proposed} to {f.name}
          {proposed >= threshold && " · dies"}
        </button>
      )}
    </div>
  );
}

function Suffocation({ b, run, f }: Row) {
  const n = f.air!.saves;
  const { dc, formula } = suffocationCheck(n);
  return (
    <div className="notice">
      <b>
        {f.name} · Suffocation · Fortitude DC {dc}
      </b>
      <small>
        Failure deals {formula} damage. Critical failure causes immediate death.
        Leave dice blank to roll.
      </small>
      <form
        className="gm-fields"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          run("Suffocation save for " + f.name, () =>
            saveBreath(
              b,
              f.id,
              num(data, "face") || undefined,
              num(data, "damage") || undefined,
            ),
          );
        }}
      >
        <Num
          title={"Fortitude d20 for " + f.name}
          name="face"
          min={1}
          max={20}
          required={false}
        />
        <Num
          title={"Suffocation damage for " + f.name}
          name="damage"
          min={n + 1}
          max={(n + 1) * 10}
          required={false}
        />
        <button>Resolve suffocation for {f.name}</button>
      </form>
    </div>
  );
}

function Turn({ b, run, f, mapped }: Row & { mapped: boolean }) {
  const next = nextActor(b);
  const options = effectPrompts(b);
  const phase = b.phase;
  const label =
    phase === "start"
      ? "Take actions"
      : phase === "act"
        ? "End turn"
        : next
          ? "Next turn"
          : "Finish round";
  const dying = b.fighters.filter((target) => dyingAtTurnStart(b, target));
  const breath = breathSaves(b);
  const due =
    breath.length > 0 ||
    options.length > 0 ||
    dying.some((target) => recoveryDue(b, target.id));
  return (
    <Card
      icon="bolt"
      title={
        phase === "start"
          ? "Start of turn"
          : phase === "act"
            ? "Take actions"
            : b.delaying
              ? "Resolve Delay"
              : "End of turn"
      }
    >
      <div>
        <Status f={f} />
        <small>Next · {next?.name ?? "Round " + (b.round + 1)}</small>
        {f.kind === "complex" && (
          <p>
            Hazard routine · {f.routineActions ?? 3} actions · {f.notes}{" "}
            <a href="https://2e.aonprd.com/Rules.aspx?ID=2846">Hazard rules</a>
          </p>
        )}
        {f.kind === "npc" &&
          (f.hp <= f.maxHp / 2 ||
            b.fighters.some((other) => other.out && other.side === f.side)) && (
            <p>Check morale. Review orders, surrender or escape.</p>
          )}
      </div>
      {phase === "start" && (
        <>
          <small>
            Resolve start effects, recovery and healing in any order. Use at
            most one free action or reaction triggered by the start of the turn.
            Regain actions and a reaction last.
            {canDelayOrReady(f) && (
              <>
                {" "}
                Delay brings harmful effects and expiring benefits forward.{" "}
                <a href="https://2e.aonprd.com/Actions.aspx?ID=2294">
                  Delay rules
                </a>
              </>
            )}
          </small>
          {regenerationDue(b).map((target) => {
            const label =
              target.regeneration && !target.regenerationSuppressed
                ? target.fastHealing
                  ? "Regeneration and fast healing"
                  : "Regenerate"
                : "Fast healing";
            return (
              <div key={target.id}>
                <button
                  onClick={() => run(label, () => regenerate(b, target.id))}
                >
                  {label} {turnHealing(target)} HP for {target.name}
                </button>
                <small>
                  Applies automatically when leaving the start of the turn.
                </small>
              </div>
            );
          })}
          {dying.map((target) => (
            <Recovery b={b} run={run} key={target.id} f={target} />
          ))}
        </>
      )}
      {phase === "act" && <Act b={b} run={run} f={f} />}
      {phase === "end" && (
        <small>
          Choose when effects expire. Resolve persistent damage together, then
          flat checks, affliction saves and condition changes. Check for one
          free action or reaction triggered by the end of the turn.
        </small>
      )}
      {breath.map((target) => (
        <Suffocation key={target.id} b={b} run={run} f={target} />
      ))}
      <Timing b={b} run={run} options={options} />
      {mapped && phase === "act" && (
        <small>
          Before ending the turn, confirm who moved the token and updated any
          doors on the live map.
        </small>
      )}
      <div className="wrap">
        <button
          className="primary"
          disabled={due}
          onClick={() => run(label, () => advancePhase(b))}
        >
          {label}
        </button>
        {phase === "start" && canDelayOrReady(f) && (
          <button
            disabled={due}
            onClick={() => run("Delay", () => delayTurn(b))}
          >
            Delay
          </button>
        )}
        {phase === "end" &&
          !b.delaying &&
          f.kind !== "complex" &&
          b.fighters
            .filter((other) => other.delayed && !other.out)
            .map((other) => (
              <button
                key={other.id}
                disabled={due}
                onClick={() =>
                  run("Return from Delay", () => returnFromDelay(b, other.id))
                }
              >
                Return {other.name} from Delay
              </button>
            ))}
        <a href="https://2e.aonprd.com/Rules.aspx?ID=2421">Turn sequence</a>
      </div>
    </Card>
  );
}

export function InitiativePanel({
  battle: b,
  mapped,
  save,
  children,
}: {
  battle: Battle;
  mapped: boolean;
  save: (battle: Battle, reason: string) => void;
  children?: ReactNode;
}) {
  const [error, fail] = useState("");
  const run: Controls["run"] = (reason, change) => {
    try {
      save(change(), reason.slice(0, 200));
      fail("");
    } catch (e) {
      fail((e as Error).message);
    }
  };
  if (b.paused) return null;
  const setup = b.phase === "initiative";
  const byId = new Map(b.fighters.map((f) => [f.id, f]));
  const ordered = b.order.map((id) => byId.get(id)!);
  const order = setup
    ? [
        ...ordered.filter((f) => openingActor(b, f)),
        ...b.fighters.filter(
          (f) => openingActor(b, f) && !b.order.includes(f.id),
        ),
      ]
    : ordered;
  const active = order.filter((f) => !f.out);
  const current = order.find((f) => f.id === b.current);
  const arrivals = b.fighters.filter(
    (f) =>
      !f.controller &&
      (f.reserve || f.kind === "simple") &&
      f.arrival <= b.round &&
      !f.out &&
      !f.acted,
  );
  const controls = { b, run };
  const choices = b.fighters.filter((f) => f.heroicRecovery);
  if (choices.length)
    return (
      <Card title="Heroic Recovery" icon="heart">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {choices.map((f) => (
          <Recovery key={f.id} {...controls} f={f} />
        ))}
      </Card>
    );
  return (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {active.some(
        (f, i) =>
          f.side === "opposition" && active[i - 1]?.side === "opposition",
      ) && (
        <small>
          Consecutive enemy turns can concentrate attacks on one character.
        </small>
      )}
      {mapped && setup && (
        <small>
          Agree who will move tokens and operate doors. Turn actions leave the
          live map unchanged.
        </small>
      )}
      {setup && !b.pending ? (
        <Opening {...controls} order={order} />
      ) : (
        <div className="gm-initiative">
          <Order {...controls} order={order} />
          <div className="gm-turn gm-panel">
            {current && !b.pending && (
              <Turn
                {...controls}
                f={current}
                key={current.id}
                mapped={mapped}
              />
            )}
            {(b.phase === "act" || b.phase === "start" || b.pending) &&
              children}
            {!b.pending && b.phase === "arrivals" && (
              <Card title={"Round " + b.round} icon="clock">
                <p>
                  Check signals, routes, hazard triggers and morale before the
                  first turn.
                </p>
                {b.countdown === 0 && <b>Countdown complete</b>}
              </Card>
            )}
            {!b.pending && arrivals.length > 0 && (
              <Card title="Signals and arrivals" icon="users">
                <small>
                  Confirm the signal and a clear route. Leave others waiting.
                </small>
                {arrivals.map((f) => (
                  <Arrival key={f.id} {...controls} f={f} />
                ))}
              </Card>
            )}
            {!b.pending && b.phase === "arrivals" && (
              <button
                className="primary"
                onClick={() =>
                  run("Start round " + b.round, () => advancePhase(b))
                }
              >
                {nextActor(b)
                  ? "Start round " + b.round
                  : "Advance empty round"}
              </button>
            )}
          </div>
        </div>
      )}
      {!b.pending && <Counters {...controls} />}
    </>
  );
}
