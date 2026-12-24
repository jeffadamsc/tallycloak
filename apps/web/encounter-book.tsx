import { useState } from "react";
import type { GmState } from "../../packages/domain/gm-session.ts";
import type { Plan } from "../../packages/domain/encounter-plan.ts";
import {
  copyEncounter,
  createEncounter,
  listEncounters,
  removeEncounter,
  renameEncounter,
  selectEncounter,
} from "../../packages/domain/encounter-book.ts";
import { Icon } from "./icons.tsx";

type Edit = "Create" | "Rename" | "Duplicate" | "Delete";

export function EncounterBook({
  state,
  plan,
  save,
}: {
  state: GmState;
  plan: Plan;
  save: (next: GmState, reason: string) => void;
}) {
  const [action, edit] = useState<Edit>();
  const [problem, fail] = useState("");
  const entries = listEncounters(state);
  const current = entries.find((e) => e.active);
  const locked = !!state.battle;
  const library = new Map(state.npcs.map((n) => [n.id, n.name]));
  function change(next: () => GmState, reason: string) {
    try {
      fail("");
      save(next(), reason);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  return (
    <section className="encounter-book" aria-label="Campaign encounters">
      <div className="wrap">
        <h2 className="grow">
          {entries.length} encounter{entries.length !== 1 && "s"}
        </h2>
        <button
          className="primary"
          disabled={locked}
          onClick={() => edit("Create")}
        >
          <Icon name="plus" size={17} />
          Create encounter
        </button>
      </div>
      {locked && <p>Finish or cancel combat before changing encounters.</p>}
      {action && (
        <form
          className="notice"
          key={action}
          onSubmit={(e) => {
            e.preventDefault();
            const name = String(
              new FormData(e.currentTarget).get("name") ?? "",
            );
            change(() => {
              switch (action) {
                case "Create":
                  return createEncounter(state, name);
                case "Duplicate":
                  return copyEncounter(state, name);
                case "Rename":
                  return renameEncounter(state, name);
                case "Delete":
                  return removeEncounter(state, current!.id);
              }
            }, action + " encounter");
          }}
        >
          {action === "Delete" ? (
            <p>
              Delete “{current?.name}” and its lineup? Campaign NPCs and history
              stay available.
            </p>
          ) : (
            <label>
              Encounter name
              <input
                name="name"
                autoFocus
                required
                maxLength={500}
                pattern=".*\S.*"
                placeholder="e.g. Ambush at the ford"
                defaultValue={
                  action === "Rename"
                    ? current?.name
                    : action === "Duplicate"
                      ? ("Copy of " + current?.name).slice(0, 500)
                      : ""
                }
              />
            </label>
          )}
          <footer>
            <button
              type="button"
              onClick={() => {
                edit(undefined);
                fail("");
              }}
            >
              Cancel
            </button>
            <button className="primary">
              {action === "Delete" ? "Confirm deletion" : "Save encounter"}
            </button>
          </footer>
        </form>
      )}
      {problem && <p role="alert">{problem}</p>}
      {!entries.length ? (
        <p>
          Give a scene a name, then add NPCs and creatures. You can run the
          scene without a map or combat.
        </p>
      ) : (
        <ul>
          {entries.map((entry) => {
            const slots = new Map(entry.slots.map((s) => [s.id, s]));
            const pcs = plan.people
              .filter((p) => !slots.get(p.id)?.absent)
              .map((p) => p.name);
            const names = new Map(library);
            for (const h of entry.hazards) names.set(h.id, h.name);
            const roster = entry.slots.flatMap((s) => {
              const name = names.get(s.id);
              if (!name || s.absent) return [];
              const details = [
                s.batch,
                s.reserve ? "reserve" : "",
                s.awaitingSignal ? "awaiting signal" : "",
              ].filter(Boolean);
              return [
                name + (details.length ? " (" + details.join(", ") + ")" : ""),
              ];
            });
            return (
              <li
                key={entry.id}
                aria-current={entry.active ? "true" : undefined}
              >
                <div className="grow">
                  <b>{entry.name}</b>
                  <p>
                    {roster.length
                      ? roster.join(" · ")
                      : "No NPCs, creatures or hazards yet"}
                  </p>
                  {pcs.length > 0 && <small>Party · {pcs.join(" · ")}</small>}
                </div>
                {entry.active ? (
                  <span>{locked ? "In combat" : "Selected"}</span>
                ) : (
                  <button
                    aria-label={"Open " + entry.name}
                    disabled={locked}
                    onClick={() =>
                      change(
                        () => selectEncounter(state, entry.id),
                        "Switch encounter",
                      )
                    }
                  >
                    Open
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {current && !locked && !action && (
        <div className="wrap">
          {(["Rename", "Duplicate", "Delete"] as const).map((label) => (
            <button key={label} className="link" onClick={() => edit(label)}>
              {label} encounter
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
