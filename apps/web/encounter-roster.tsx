import { useId, useState } from "react";
import { availableNpc } from "../../packages/domain/aftermath.ts";
import { editSlot } from "../../packages/domain/encounter-plan.ts";
import {
  rollRosterCheck,
  rosterStats,
  updateRosterGroup,
  type RosterCheck,
} from "../../packages/domain/encounter-roster.ts";
import type { Slot } from "../../packages/domain/gm-session.ts";
import type { Npc } from "../../packages/domain/npcs.ts";
import type { PlannerProps } from "./encounter-plan.tsx";
import { Icon } from "./icons.tsx";
import { NpcCard } from "./npcs.tsx";
import { Num, num, str } from "./shared.tsx";
import "./encounter-roster.css";

const signed = (n: number) => (n >= 0 ? "+" + n : String(n));

function CheckOptions({
  name,
  checks,
  roll,
}: {
  name: string;
  checks: ReturnType<typeof rosterStats>["checks"];
  roll: (input: RosterCheck) => void;
}) {
  const [choice, choose] = useState("0");
  const custom = choice === "custom";
  return (
    <details>
      <summary>More checks for {name}</summary>
      <form
        className="roster-options"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          roll({
            check: custom
              ? { name: str(f, "skill"), modifier: num(f, "modifier") }
              : Number(choice),
            adjustment: num(f, "adjustment"),
            dc: str(f, "dc") ? num(f, "dc") : undefined,
            face: str(f, "face") ? num(f, "face") : undefined,
          });
          const face = e.currentTarget.elements.namedItem("face");
          if (face instanceof HTMLInputElement) face.value = "";
        }}
      >
        <label>
          Check
          <select value={choice} onChange={(e) => choose(e.target.value)}>
            {checks.map((s, i) => (
              <option key={i} value={i}>
                {s.name} {signed(s.modifier)}
              </option>
            ))}
            <option value="custom">Custom check</option>
          </select>
        </label>
        {custom && (
          <>
            <label>
              Check name
              <input name="skill" required pattern=".*\S.*" maxLength={100} />
            </label>
            <Num name="modifier" title="GM modifier" min={-200} max={200} />
          </>
        )}
        <Num
          name="adjustment"
          title="Adjustment"
          value={0}
          min={-200}
          max={200}
          required={false}
        />
        <Num name="dc" title="DC (optional)" max={300} required={false} />
        <Num
          name="face"
          title="d20 (blank to roll)"
          min={1}
          max={20}
          required={false}
        />
        <button className="primary">Roll check</button>
      </form>
    </details>
  );
}

function RosterCard({
  state,
  save,
  npc,
  slot,
  ready,
  selected,
  toggle,
}: Pick<PlannerProps, "state" | "save"> & {
  npc: Npc;
  slot: Slot;
  ready: boolean;
  selected: boolean;
  toggle: () => void;
}) {
  const { name, id } = npc;
  const [expanded, expand] = useState(false);
  const stats = rosterStats(state, npc, slot);
  const roll = (input: RosterCheck) =>
    save(rollRosterCheck(state, id, input), "NPC check · " + name);
  const side = { party: "Ally", opposition: "Opponent", neutral: "Neutral" }[
    slot.side
  ];
  const arrival = !ready
    ? "Waiting for controller"
    : slot.awaitingSignal
      ? "Awaiting signal"
      : slot.reserve || slot.exclusive.trim()
        ? "Reserve"
        : "Round " + slot.round;
  return (
    <article
      aria-label={name}
      className="roster-card"
      draggable={!state.battle && ready && !slot.awaitingSignal}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "copy";
        e.dataTransfer.setData("application/x-tallycloak-fighter", id);
      }}
    >
      <div className="wrap">
        <h4 className="grow">
          {!slot.minion && (
            <input
              type="checkbox"
              aria-label={"Select " + name}
              checked={selected}
              onChange={toggle}
            />
          )}
          {name}
        </h4>
        <button
          className="link"
          aria-label={"Remove " + name + " from encounter"}
          onClick={() =>
            save(
              editSlot(state, id, { absent: true }),
              "Remove " + name + " from plan",
            )
          }
        >
          Remove
        </button>
      </div>
      <small>
        {[side, slot.minion?.bond, arrival, slot.position || npc.location]
          .filter(Boolean)
          .join(" · ")}
      </small>
      <div className="roster-stats wrap">
        <span>Level {stats.level}</span>
        <b>AC {stats.ac}</b>
        <b>
          HP {stats.hp}/{stats.maxHp}
          {stats.tempHp ? " + " + stats.tempHp + " temp" : ""}
        </b>
        <span>Speed {stats.speed} ft</span>
      </div>
      {(stats.live || stats.effects.length > 0) && (
        <small>
          {[
            stats.live && (stats.live.out ? "Out of combat" : "Combat stats"),
            ...stats.effects.map(
              (e) => e.label + (e.value > 1 ? " " + e.value : ""),
            ),
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
      )}
      <div className="roster-rolls wrap">
        {stats.checks.map((s, i) => (
          <button
            key={i}
            aria-label={"Roll " + name + " · " + s.name}
            title={
              "Roll " +
              s.name +
              " " +
              signed(s.modifier) +
              (s.penalty
                ? " (includes −" + s.penalty + " from conditions)"
                : "")
            }
            onClick={() => roll({ check: i })}
          >
            {s.name} <b>{signed(s.modifier)}</b>
          </button>
        ))}
      </div>
      <CheckOptions name={name} checks={stats.checks} roll={roll} />
      <details onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>Library card for {name}</summary>
        {expanded && <NpcCard npc={npc} />}
      </details>
    </article>
  );
}

export function EncounterRoster({
  state,
  plan,
  save,
  openNpcs,
  openGroups,
}: PlannerProps & { openNpcs: () => void; openGroups: () => void }) {
  const [selected, select] = useState<string[]>([]);
  const list = useId();
  const library: Npc[] = [];
  const groups = new Map<string, { npc: Npc; slot: Slot; ready: boolean }[]>();
  const deployed = new Map(plan.opposition.map((n) => [n.id, n.slot]));
  const picked: string[] = [];
  let count = 0;
  for (const npc of state.npcs) {
    if (!availableNpc(state.aftermath, npc.id)) continue;
    const actual = deployed.get(npc.id);
    const slot = actual ?? plan.slots.get(npc.id);
    if (!slot || slot.absent) {
      library.push(npc);
      continue;
    }
    count++;
    if (!slot.minion && selected.includes(npc.id)) picked.push(npc.id);
    const batch = slot.minion ? "" : slot.batch;
    const group = groups.get(batch) ?? [];
    group.push({ npc, slot, ready: !!actual });
    groups.set(batch, group);
  }
  const latest = state.latestRosterCheck;
  return (
    <section className="card encounter-roster" aria-label="NPCs and creatures">
      <div className="cardhead wrap">
        <h2>
          <Icon name="users" size={22} />
          NPCs and creatures · {count}
        </h2>
        <div className="wrap">
          <button onClick={openNpcs}>
            <Icon name="plus" />
            Create or edit NPCs
          </button>
          <button onClick={openGroups}>Groups and alerts</button>
        </div>
      </div>
      {!!library.length && (
        <form
          className="wrap roster-form"
          onSubmit={(e) => {
            e.preventDefault();
            const id = str(new FormData(e.currentTarget), "npc");
            save(editSlot(state, id, { absent: false }), "Add to encounter");
          }}
        >
          <label>
            From NPC library
            <select name="npc" required>
              {library.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.name} · Level {n.level} {n.role}
                </option>
              ))}
            </select>
          </label>
          <button>Add to encounter</button>
        </form>
      )}
      {!count ? (
        <p>Choose a saved NPC or create one for this encounter.</p>
      ) : (
        <>
          <small>
            Roll privately with a listed modifier, including known condition
            penalties. Use More checks for a DC or custom modifier. History
            keeps the results.
          </small>
          {state.battle && (
            <small>
              Roster changes apply to the plan. Current turns stay in Combat.
            </small>
          )}
          <form
            className="wrap roster-form"
            onSubmit={(e) => {
              e.preventDefault();
              const batch = str(new FormData(e.currentTarget), "batch");
              save(
                updateRosterGroup(state, picked, { batch }),
                "Group selected NPCs",
              );
              select([]);
              e.currentTarget.reset();
            }}
          >
            <label>
              Group name
              <input
                name="batch"
                list={list}
                required
                pattern=".*\S.*"
                maxLength={100}
                placeholder="New or existing group"
              />
              <datalist id={list}>
                {[...groups.keys()].filter(Boolean).map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </label>
            <button disabled={!picked.length}>Group selected</button>
            <small>
              {picked.length} selected · Each group shares one initiative die
              and keeps separate turns.
            </small>
          </form>
          {latest && (
            <div className="roster-result" role="status">
              {latest}
            </div>
          )}
          {[...groups].map(([batch, members]) => {
            const ids = members.map((m) => m.npc.id);
            const reserved = members.every((m) => m.slot.reserve);
            return (
              <div key={batch}>
                {(batch || groups.size > 1) && (
                  <div className="wrap roster-group">
                    <h3 className="grow">
                      {batch || "Ungrouped"} · {members.length}
                    </h3>
                    {batch && (
                      <>
                        {members.every(
                          (m) =>
                            !m.slot.awaitingSignal && !m.slot.exclusive.trim(),
                        ) && (
                          <button
                            onClick={() =>
                              save(
                                updateRosterGroup(state, ids, {
                                  reserve: !reserved,
                                }),
                                "Update group reserves",
                              )
                            }
                          >
                            {reserved
                              ? "Release group from reserve"
                              : "Hold group in reserve"}
                          </button>
                        )}
                        <button
                          aria-label={"Ungroup " + batch}
                          onClick={() =>
                            save(
                              updateRosterGroup(state, ids, { batch: "" }),
                              "Ungroup NPCs",
                            )
                          }
                        >
                          Ungroup
                        </button>
                      </>
                    )}
                  </div>
                )}
                <div className="roster-grid">
                  {members.map((member) => {
                    const id = member.npc.id;
                    const marked = picked.includes(id);
                    return (
                      <RosterCard
                        key={id}
                        {...member}
                        state={state}
                        save={save}
                        selected={marked}
                        toggle={() =>
                          select(
                            marked
                              ? picked.filter((p) => p !== id)
                              : [...picked, id],
                          )
                        }
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
