import { removeGuest } from "../../packages/domain/encounter-book.ts";
import { HazardEditor } from "./hazards.tsx";
import { bondSchema } from "../../packages/domain/battle.ts";
import { availableNpc } from "../../packages/domain/aftermath.ts";
import { useState } from "react";
import {
  createNpc,
  npcRoles,
  type NpcRole,
} from "../../packages/domain/npcs.ts";
import {
  planSlot,
  type GmState,
  type Slot,
} from "../../packages/domain/gm-session.ts";
import {
  editSlot,
  initiativeGroups,
  type Plan,
} from "../../packages/domain/encounter-plan.ts";
import { Card, Field, Num, str, num } from "./shared.tsx";
import { EncounterBudget } from "./encounters.tsx";

export type PlannerProps = {
  state: GmState;
  plan: Plan;
  save: (state: GmState, reason: string) => void;
};

function Entry({
  state,
  plan,
  save,
  entry,
  pc = false,
  removable = false,
}: PlannerProps & {
  entry: { id: string; name: string; level: number; backstory?: string };
  pc?: boolean;
  removable?: boolean;
}) {
  const { id, name, level } = entry;
  const [error, fail] = useState("");
  const slot = plan.slots.get(id) ?? planSlot({ id, absent: !pc });
  const npc = state.npcs.some((n) => n.id === id);
  const leaders = plan.opposition.flatMap((n) =>
    "actions" in n && n.id !== id && !n.slot.minion && !n.slot.awaitingSignal
      ? [{ name: n.name, id: n.id, round: n.slot.round }]
      : [],
  );
  const controller = [...plan.deployable, ...leaders].find(
    (p) => p.id === slot.minion?.controller,
  );
  const change = (value: Partial<Slot>) =>
    save(editSlot(state, id, value), "Update " + name);
  return (
    <div className="gm-entry">
      <div className="wrap">
        <div className="grow">
          <b>{name}</b> · Level {level}
          {pc && entry.backstory && (
            <details>
              <summary>Backstory from {name}</summary>
              <p className="lines">{entry.backstory}</p>
            </details>
          )}
          {plan.people.find((p) => p.id === id)?.stats && (
            <small>Sharing combat stats</small>
          )}
          {pc && state.battle?.fighters.some((f) => f.id === id) && (
            <small>
              Review shared changes and edit the active card in Combat.
            </small>
          )}
          <small>
            {slot.absent
              ? pc
                ? "Absent"
                : "Available"
              : slot.minion
                ? controller
                  ? slot.minion.bond +
                    " · with " +
                    controller.name +
                    " · Round " +
                    controller.round
                  : "Waiting for controller"
                : [
                    slot.reserve || slot.exclusive.trim()
                      ? "Reserve"
                      : "Round " + slot.round,
                    slot.position,
                    slot.batch,
                    slot.reason,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
          </small>
        </div>
        <button
          aria-label={(slot.absent ? "Include " : "Exclude ") + name}
          onClick={() => change({ absent: !slot.absent })}
        >
          {slot.absent ? "Include" : "Exclude"}
        </button>
        {removable && (
          <button
            aria-label={"Remove " + name}
            onClick={() => {
              try {
                save(
                  pc
                    ? removeGuest(state, id)
                    : {
                        ...state,
                        slots: state.slots.filter((s) => s.id !== id),
                        hazards: state.hazards.filter((s) => s.id !== id),
                      },
                  "Remove " + name,
                );
              } catch (e) {
                fail((e as Error).message);
              }
            }}
          >
            Remove
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {!slot.absent && (
        <details>
          <summary>Deployment for {name}</summary>
          <form
            key={JSON.stringify(slot)}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              change({
                round: num(f, "round"),
                position: str(f, "position"),
                batch: str(f, "batch"),
                ...(pc
                  ? {
                      ac: str(f, "ac") ? num(f, "ac") : undefined,
                      hp: num(f, "hp") || undefined,
                    }
                  : {
                      minion:
                        npc && str(f, "controller")
                          ? {
                              controller: str(f, "controller"),
                              bond: bondSchema.parse(str(f, "bond")),
                            }
                          : undefined,
                      side: str(f, "side") as Slot["side"],
                      exclusive: str(f, "exclusive"),
                      reserve: f.has("reserve"),
                    }),
              });
            }}
          >
            <div className="gm-fields">
              <Num
                title="Earliest round"
                name="round"
                value={slot.round}
                min={1}
                max={9999}
              />
              <Field
                title="Starting position"
                name="position"
                value={slot.position}
                required={false}
              />
              <Field
                title="Shared initiative roll"
                name="batch"
                value={slot.batch}
                required={false}
              />
              {pc ? (
                <>
                  <Num
                    title="Armor Class"
                    name="ac"
                    value={slot.ac}
                    max={100}
                    required={false}
                  />
                  <Num
                    title="Starting HP"
                    name="hp"
                    min={1}
                    value={slot.hp}
                    required={false}
                  />
                </>
              ) : (
                <>
                  <label>
                    Side
                    <select name="side" defaultValue={slot.side}>
                      <option value="opposition">Opposition</option>
                      <option value="party">Ally</option>
                      <option value="neutral">Neutral</option>
                    </select>
                  </label>
                  <Field
                    title="Alternative group"
                    name="exclusive"
                    value={slot.exclusive}
                    required={false}
                  />
                  <label className="row">
                    <input
                      type="checkbox"
                      name="reserve"
                      defaultChecked={slot.reserve}
                    />
                    Hold in reserve
                  </label>
                  {npc && (
                    <>
                      <label>
                        Minion controller
                        <select
                          name="controller"
                          defaultValue={slot.minion?.controller ?? ""}
                        >
                          <option value="">Independent participant</option>
                          {leaders.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} · NPC
                            </option>
                          ))}
                          {plan.people
                            .filter((p) => !p.alreadyFighting)
                            .map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                        </select>
                      </label>
                      <label>
                        Minion type
                        <select name="bond" defaultValue={slot.minion?.bond}>
                          {bondSchema.options.map((b) => (
                            <option key={b}>{b}</option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                </>
              )}
            </div>
            <small>
              Use the same roll name to share initiative while keeping separate
              turns.{" "}
              {pc
                ? "Entered values override shared defenses on deployment. Missing HP and AC default to unverified 1 HP and AC 10."
                : "Only one member of an alternative group should enter. Choose who joins in combat."}
            </small>
            {npc && (
              <small>
                A minion joins its controller’s side, arrival and turn. This
                overrides the round, reserve, alternative group and shared roll.
                Enter its statistics and abilities on the NPC card.
              </small>
            )}
            <button>Save deployment</button>
          </form>
        </details>
      )}
    </div>
  );
}
const fields = {
  name: "Scene name",
  formation: "Marching order",
  activities: "Exploration activities",
  terrain: "Light, distance and cover",
  effects: "Active effects and resources",
  objective: "Public objective",
  secret: "Secret objective",
} as const;
export function PartyPanel(props: PlannerProps) {
  const { state, plan, save } = props;
  const seats = new Map<string, string[]>();
  plan.people.forEach((p, i) => {
    const key = p.name.trim().toLowerCase();
    const list = seats.get(key) ?? [];
    list.push("Seat " + (i + 1) + " (" + p.name + ")");
    seats.set(key, list);
  });
  return (
    <>
      <Card title="Attending characters" icon="users">
        <p>
          Include characters selected by players, add paper characters or run
          one hero solo. Companions act with their controller.
        </p>
        {[...seats.values()]
          .filter((group) => group.length > 1)
          .map((group) => (
            <p className="notice" role="status" key={group[0]}>
              Duplicate character name · {group.join(" · ")}. Confirm who is
              playing each character before starting.
            </p>
          ))}
        {plan.people.map((p) =>
          p.alreadyFighting ? (
            <small key={p.id}>
              {p.name} is already in this encounter under the previous
              selection.
            </small>
          ) : (
            <Entry
              key={p.id}
              {...props}
              pc
              entry={p}
              removable={state.guests.some((g) => g.id === p.id)}
            />
          ),
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save(
              {
                ...state,
                guests: [
                  ...state.guests,
                  {
                    id: crypto.randomUUID(),
                    name: str(f, "name"),
                    level: num(f, "level"),
                  },
                ],
              },
              "Add guest",
            );
            e.currentTarget.reset();
          }}
        >
          <div className="gm-fields">
            <label>
              Guest name
              <input name="name" maxLength={100} required pattern=".*\S.*" />
            </label>
            <Num
              title="Guest level"
              name="level"
              min={0}
              max={20}
              value={Math.max(0, plan.level)}
            />
            <button>Add guest</button>
          </div>
        </form>
        <form
          key={JSON.stringify([state.partyLevel, state.pwl])}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            save(
              {
                ...state,
                pwl: f.has("pwl"),
                partyLevel: str(f, "level") ? num(f, "level") : null,
              },
              "Set party level",
            );
          }}
        >
          <div className="gm-fields">
            <Num
              title="Party level override"
              name="level"
              min={-1}
              max={20}
              value={state.partyLevel}
              required={false}
            />
            <label className="row">
              <input type="checkbox" name="pwl" defaultChecked={state.pwl} />
              Proficiency without Level
            </label>
            <button>Set party level</button>
          </div>
          <small>
            Leave blank to use the suggested level ({plan.suggested}).{" "}
            {state.pwl &&
              "The alternate XP table applies to creatures. Review and adjust proficiency modifiers on their cards."}
          </small>
        </form>
      </Card>
      <Card title="Before first contact" icon="compass">
        <form
          key={JSON.stringify(state.scene)}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const scene = {
              ...state.scene,
              countdown: num(f, "countdown") || undefined,
            };
            for (const k of Object.keys(fields) as (keyof typeof fields)[])
              scene[k] = str(f, k);
            save({ ...state, scene }, "Set the scene");
          }}
        >
          <div className="gm-fields">
            {(Object.keys(fields) as (keyof typeof fields)[]).map((k) => (
              <label key={k}>
                {fields[k]}
                <input
                  name={k}
                  maxLength={500}
                  defaultValue={state.scene[k]}
                  required={k === "name" && !!state.activeEncounter}
                  pattern={
                    k === "name" && state.activeEncounter
                      ? ".*\\S.*"
                      : undefined
                  }
                  readOnly={
                    k === "name" && !!state.activeEncounter && !!state.battle
                  }
                />
              </label>
            ))}
            <Num
              title="Public countdown in rounds"
              name="countdown"
              min={1}
              max={9999}
              value={state.scene.countdown}
              required={false}
            />
          </div>
          <button>Save scene</button>
        </form>
      </Card>
    </>
  );
}

export function OppositionPanel(props: PlannerProps) {
  const { state, plan, save } = props;
  const [role, select] = useState<NpcRole>("guard");
  const groups = initiativeGroups(state, plan);
  return (
    <>
      <Card title="Opposition and allies" icon="fort">
        <p>
          Include individual NPCs or use Groups to preview who responds. Edit
          deployment to postpone arrivals or set reserves.
        </p>
        {groups.length > 0 && (
          <>
            <b>Group initiative</b>
            <small>
              Share one d20. Each NPC keeps its modifier and turn. This replaces
              the listed members’ roll names. Edit deployment to split them up.
            </small>
            {groups.map((g) => (
              <div className="wrap" key={g.id}>
                <button
                  disabled={g.shared}
                  onClick={() =>
                    save(g.assign(), "Share initiative · " + g.name)
                  }
                >
                  {g.shared ? "Sharing initiative" : "Share initiative"} ·{" "}
                  {g.name}
                </button>
                <small>
                  Roll “{g.batch}” · {g.members.map((n) => n.name).join(", ")}
                </small>
              </div>
            ))}
          </>
        )}
        {state.npcs
          .filter((n) => availableNpc(state.aftermath, n.id))
          .map((n) => (
            <Entry {...props} key={n.id} entry={n} />
          ))}
        {state.hazards.map((h) => (
          <div key={h.id}>
            <Entry
              {...props}
              entry={h}
              removable={!state.battle?.fighters.some((f) => f.id === h.id)}
            />
            <HazardEditor {...props} hazard={h} />
          </div>
        ))}
        <HazardEditor {...props} />
        <label>
          Role for suggested foes
          <select
            value={role}
            onChange={(e) => select(e.target.value as NpcRole)}
          >
            {npcRoles.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </Card>
      <EncounterBudget
        autoLevel={state.partyLevel === null}
        partyLevel={plan.level}
        pwl={state.pwl}
        party={plan.party}
        foes={plan.foes}
        target={state.target}
        onTarget={(target) => save({ ...state, target }, "Set target threat")}
        add={(levels) => {
          const added = levels.map((level, i) =>
            createNpc(
              role,
              level,
              crypto.randomUUID(),
              role[0].toUpperCase() +
                role.slice(1) +
                " " +
                (state.npcs.length + i + 1),
            ),
          );
          const round =
            plan.waves.findLast(
              (w) =>
                w.expected !== undefined &&
                (plan.foes.some((f) => f.round === w.round && !f.reserve) ||
                  plan.party.some((p) => p.round === w.round)),
            )?.round ?? 1;
          save(
            {
              ...state,
              npcs: [...state.npcs, ...added],
              slots: [
                ...state.slots,
                ...added.map((n) => planSlot({ id: n.id, round })),
              ],
            },
            "Add suggested foes",
          );
        }}
      />
    </>
  );
}
