import { useState, type DragEvent } from "react";
import {
  beginStagedCombat,
  combatPlan,
  combatRoster,
  type CombatChoice,
} from "../../packages/domain/combat-staging.ts";
import { describeThreat } from "../../packages/domain/encounters.ts";
import type { PartyMember } from "../../packages/domain/gm-session.ts";
import type { PlannerProps } from "./encounter-plan.tsx";
import { Card } from "./shared.tsx";
import { Icon } from "./icons.tsx";
import "./combat-staging.css";

const fighterType = "application/x-tallycloak-fighter";
const groupType = "application/x-tallycloak-group";
type Props = PlannerProps & {
  players: PartyMember[];
  startingLevel: number;
  location?: string;
  stage?: (selected: string[]) => void;
  reinforcing?: boolean;
  openCombat: () => void;
};

function details({ kind, level, slot, minions }: CombatChoice) {
  const label = {
    pc: "Character",
    npc:
      slot?.side === "party"
        ? "Ally"
        : slot?.side === "neutral"
          ? "Neutral NPC"
          : "NPC",
    simple: "Simple hazard",
    complex: "Complex hazard",
  }[kind];
  return [
    label,
    "Level " + level,
    slot && (slot.reserve || slot.exclusive.trim()) && "Reserve",
    slot && slot.round > 1 && "Round " + slot.round,
    minions.length > 0 && "With " + minions.map((m) => m.name).join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function CombatStaging(props: Props) {
  const battle = props.state.battle;
  if (battle && !props.reinforcing)
    return (
      <div className="gm-overview wrap">
        <div className="grow">
          <b>
            {battle.phase === "initiative"
              ? "Collecting initiative"
              : "Round " + battle.round}
          </b>
          <small>
            Review the full roster in Deployment before confirming
            reinforcements.
          </small>
        </div>
        <button className="primary" onClick={props.openCombat}>
          Resume combat
        </button>
      </div>
    );
  return <Lineup key={props.state.activeEncounter} {...props} />;
}

function Lineup({
  state,
  plan,
  players,
  startingLevel,
  save,
  stage,
  location,
  reinforcing,
}: Props) {
  const [ids, select] = useState(new Set<string>());
  const [over, highlight] = useState(false);
  const [error, fail] = useState("");
  const { entries, byId, groups } = combatRoster(state, plan);
  const chosen = entries.filter((entry) => ids.has(entry.id));
  const staged = combatPlan(state, players, startingLevel, chosen);
  const count = staged.deployable.length + staged.opposition.length;
  const { last } = staged;

  // Forget a choice if the GM removes the participant from the encounter.
  if (chosen.length !== ids.size) setLineup(chosen);

  function setLineup(lineup: CombatChoice[]) {
    select(new Set(lineup.map((entry) => entry.id)));
    fail("");
  }
  function start() {
    try {
      if (stage) return stage(chosen.map((c) => c.id));
      save(beginStagedCombat(state, staged), "Start initiative");
    } catch (e) {
      fail((e as Error).message);
    }
  }
  function drop(event: DragEvent) {
    event.preventDefault();
    highlight(false);
    const member = byId.get(event.dataTransfer.getData(fighterType));
    const groupId = event.dataTransfer.getData(groupType);
    const group = groups.find((g) => g.id === groupId);
    if (member) setLineup([...chosen, member]);
    else if (group) setLineup([...chosen, ...group.members]);
  }

  function source(item: CombatChoice | (typeof groups)[number]) {
    const group = "members" in item;
    const members = group ? item.members : [item];
    const added = members.every((m) => ids.has(m.id));
    return (
      <button
        key={(group ? "group" : "entry") + item.id}
        type="button"
        className="stage-entry"
        aria-label={"Add " + item.name + (group ? " group" : "") + " to combat"}
        disabled={added}
        draggable={!added}
        onDragStart={(event) => {
          event.dataTransfer.setData(group ? groupType : fighterType, item.id);
          event.dataTransfer.effectAllowed = "copy";
        }}
        onClick={() => setLineup([...chosen, ...members])}
      >
        <Icon
          name={
            group
              ? "users"
              : item.kind === "pc"
                ? "shield"
                : item.kind === "npc"
                  ? "sword"
                  : "bolt"
          }
          size={17}
        />
        <span>
          {item.name}
          <small>
            {group
              ? "Group · " + members.map((m) => m.name).join(", ")
              : details(item)}
          </small>
        </span>
        <Icon name={added ? "check" : "plus"} size={17} />
      </button>
    );
  }

  return (
    <Card title="Turn-based combat" icon="sword" className="combat-staging">
      {location && (
        <p>
          Combat location · {location}. Select participants from the active
          encounters here.
        </p>
      )}
      {entries.length === 0 ? (
        <p>
          {reinforcing
            ? "No further combatants are available."
            : "Include a character, NPC or hazard in this encounter to start combat."}
        </p>
      ) : (
        <div className="stage-columns">
          <div>
            <div className="wrap">
              <h3 className="grow">
                {location ? "At this location" : "In this encounter"}
              </h3>
              <button
                className="link"
                disabled={chosen.length === entries.length}
                onClick={() => setLineup(entries)}
              >
                Add all
              </button>
            </div>
            <div className="stage-list">
              {groups.map(source)}
              {entries.map(source)}
            </div>
          </div>
          <section
            aria-label="Combatants"
            className="stage-target"
            data-over={over}
            onDragOver={(event) => {
              if (
                event.dataTransfer.types.some(
                  (type) => type === fighterType || type === groupType,
                )
              ) {
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
                highlight(true);
              }
            }}
            onDragLeave={(event) => {
              if (
                !event.currentTarget.contains(
                  event.relatedTarget as Node | null,
                )
              )
                highlight(false);
            }}
            onDrop={drop}
          >
            <div className="wrap">
              <h3 className="grow" aria-live="polite">
                Combatants · {count}
              </h3>
              <button
                className="link"
                disabled={!count}
                onClick={() => setLineup([])}
              >
                Clear
              </button>
            </div>
            <div className="stage-list">
              {!count && <p>Drag combatants here or tap a name to add them.</p>}
              {chosen.map((entry) => (
                <button
                  type="button"
                  key={entry.id}
                  className="stage-entry"
                  aria-label={"Remove " + entry.name + " from combat"}
                  onClick={() => setLineup(chosen.filter((c) => c !== entry))}
                >
                  <span>
                    {entry.name}
                    <small>{details(entry)}</small>
                  </span>
                  <Icon name="close" size={17} />
                </button>
              ))}
            </div>
            <small>
              {count
                ? last.expected === undefined
                  ? "Review levels"
                  : last.expected +
                    " XP · " +
                    describeThreat(last.expected, last.limits)
                : "Only selected combatants join the fight."}
              {count > 0 &&
                last.expected !== last.worst &&
                " · With reserves " + (last.worst ?? "unknown") + " XP"}
            </small>
            {error && <p role="alert">{error}</p>}
            <button
              className="primary"
              disabled={
                !count || !!state.battle?.pending || state.battle?.paused
              }
              onClick={start}
            >
              {reinforcing ? "Confirm reinforcements" : "Start initiative"}
            </button>
          </section>
        </div>
      )}
    </Card>
  );
}
