import { hazardCredited } from "../../packages/domain/encounter-map.ts";
import { healthText } from "./combat-stats.tsx";
import { useState } from "react";
import {
  cancelEncounter,
  characterAward,
  correctAward,
  dispositions,
  finishEncounter,
  npcDecision,
  outcomes,
  recordedUses,
  restoreNpc,
  reviewEncounter,
  saveFaction,
  saveNpcRecord,
  statuses,
  type Resolution,
} from "../../packages/domain/aftermath.ts";
import {
  budget,
  describeThreat,
  threats,
} from "../../packages/domain/encounters.ts";
import type { GmState } from "../../packages/domain/gm-session.ts";
import { Card, Num, num, str } from "./shared.tsx";

type Props = { state: GmState; save: (state: GmState, reason: string) => void };

function Select({
  title,
  name,
  choices,
  value,
}: {
  title: string;
  name: string;
  choices: readonly string[];
  value?: string;
}) {
  return (
    <label>
      {title}
      <select name={name} defaultValue={value}>
        {choices.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

function Outcome({ state, save }: Props) {
  const [overcome, select] = useState<string[]>([]);
  const [specialties, setSpecialties] = useState<string[]>([]);
  const [award, setAward] = useState<{ key: string; xp: number | undefined }>();
  const key = JSON.stringify([overcome, specialties]);
  const battle = state.battle!;
  const [early, setEarly] = useState(false);
  const beforeInitiative = battle.phase === "initiative";
  if (
    battle.paused ||
    battle.pending ||
    battle.suspended?.length ||
    battle.fighters.some((f) => f.heroicRecovery)
  )
    return (
      <p>
        Resume combat and resolve any interrupts or Heroic Recovery before
        finishing this encounter.
      </p>
    );
  if (beforeInitiative && !early)
    return (
      <>
        <p>
          Already resolved a hazard or reached an agreement? Record first
          contact and awards without rolling turns.
        </p>
        <button
          type="button"
          className="primary"
          onClick={() => setEarly(true)}
        >
          Finish without initiative
        </button>
        <p>
          Return to the encounter plan and discard initiative rolls. Keep the
          planned participants and scene.
        </p>
        <button
          type="button"
          onClick={() => save(cancelEncounter(state), "Cancel initiative")}
        >
          Cancel initiative
        </button>
      </>
    );
  const review = reviewEncounter(
    state,
    overcome,
    specialties,
    beforeInitiative,
  );
  const onlyHazards =
    overcome.length > 0 &&
    review.arrivals.every(
      (f) =>
        !overcome.includes(f.id) || f.kind === "simple" || f.kind === "complex",
    );
  const base = award?.key === key ? award.xp : review.suggested;
  const awardChoices = [...threats].filter(
    (t) =>
      review.cost !== 0 &&
      budget(review.count + review.extra)[t] === review.cost,
  );
  const limits = budget(review.count + review.extra);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        save(
          finishEncounter(state, {
            ...(beforeInitiative && { beforeInitiative: true }),
            outcome: str(data, "outcome") as Resolution["outcome"],
            overcome,
            specialties: specialties.filter((id) => overcome.includes(id)),
            xp: num(data, "xp"),
            treasure: str(data, "treasure"),
            consequences: str(data, "consequences"),
            recovery: num(data, "recovery"),
            exploration: num(data, "exploration"),
            changes: review.arrivals
              .filter((f) => f.kind === "npc" && f.bond !== "Summon")
              .map(({ id }) => ({
                id,
                status: str(data, "status" + id) as (typeof statuses)[number],
                location: str(data, "post" + id),
                morale: str(data, "morale" + id),
                allegiance: str(data, "allegiance" + id),
              })),
          }),
          "Finish encounter",
        );
      }}
    >
      <div className="wrap">
        <Select title="Outcome" name="outcome" choices={outcomes} />
        <span className="grow">
          Level {review.level}
          {review.pwl && " · Proficiency without Level"} · {review.count}{" "}
          {review.count === 1 ? "PC" : "PCs"} · {battle.seconds}s elapsed
          {battle.seconds === 0 && " · No full round completed"}
        </span>
      </div>
      {beforeInitiative && (
        <p>
          Before initiative · Only first contact and resolved simple hazards
          count.{" "}
          <button type="button" onClick={() => setEarly(false)}>
            Back to options
          </button>
        </p>
      )}
      <h3>Actual arrivals</h3>
      <small>
        Mark the challenges the party overcame, including those resolved through
        negotiation.
      </small>
      {review.arrivals.map((f) => {
        const prior = npcDecision(state, f);
        const amount = review.challenges.get(f.id);
        return (
          <div className="gm-entry" key={f.id}>
            <div className="wrap">
              <b className="grow">
                {f.name} · Round {f.arrival}
              </b>
              {(f.kind === "npc" || f.kind === "pc") && (
                <span>{healthText(f)}</span>
              )}
              {f.hazardResult && <span>{f.hazardResult}</span>}
              {hazardCredited(state, f.id) && <small>Already credited</small>}
              {review.challenges.has(f.id) && (
                <>
                  <span>
                    {amount === undefined ? "Outside XP table" : amount + " XP"}
                  </span>
                  <label className="row">
                    <input
                      type="checkbox"
                      checked={overcome.includes(f.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked
                            ? [...overcome, f.id]
                            : overcome.filter((id) => id !== f.id),
                        )
                      }
                    />
                    Overcome · {f.name}
                  </label>
                  {f.kind === "npc" && f.noncombatLevel !== undefined && (
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={specialties.includes(f.id)}
                        onChange={(e) =>
                          setSpecialties(
                            e.target.checked
                              ? [...specialties, f.id]
                              : specialties.filter((id) => id !== f.id),
                          )
                        }
                      />
                      Award for {f.specialty || "specialty"} · Level{" "}
                      {f.noncombatLevel}
                    </label>
                  )}
                </>
              )}
            </div>
            {f.effects.length > 0 && (
              <small>
                {f.effects.map((e) => e.label + " " + e.value).join(", ")}
              </small>
            )}
            {f.kind === "npc" && f.bond !== "Summon" && (
              <div className="gm-fields">
                <Select
                  title={"Status · " + f.name}
                  name={"status" + f.id}
                  choices={statuses}
                  value={prior.status}
                />
                <label>
                  Post · {f.name}
                  <input
                    name={"post" + f.id}
                    maxLength={100}
                    defaultValue={prior.location}
                  />
                </label>
                <label>
                  Allegiance · {f.name}
                  <input
                    name={"allegiance" + f.id}
                    maxLength={100}
                    defaultValue={prior.allegiance}
                  />
                </label>
                <label>
                  Morale · {f.name}
                  <input
                    name={"morale" + f.id}
                    maxLength={500}
                    defaultValue={prior.morale}
                  />
                </label>
              </div>
            )}
          </div>
        );
      })}
      <div className="gm-overview">
        <b>
          Challenges overcome ·{" "}
          {review.cost === undefined
            ? "Review level range"
            : review.cost +
              " XP" +
              (review.cost ? " · " + describeThreat(review.cost, limits) : "")}
        </b>
        <p>
          {review.suggested === undefined
            ? "Enter a ruling for the challenges overcome. Use the four-PC award for the threat you judge appropriate."
            : review.suggested === 0 && overcome.length
              ? "Trivial encounters usually earn no XP. Adjust for story accomplishments if appropriate."
              : "Suggested award · " + review.suggested + " XP per character"}
        </p>
        {onlyHazards &&
          !!review.cost &&
          review.cost !== review.suggested &&
          review.cost <= 99999 && (
            <div className="notice">
              <small>
                The encounter estimate uses the party budget. For standalone
                hazards, review the{" "}
                <a href="https://2e.aonprd.com/Rules.aspx?ID=2857">
                  hazard XP table
                </a>
                . Choose one award to avoid double counting.
              </small>
              <button
                type="button"
                onClick={() => setAward({ key, xp: review.cost })}
              >
                Use {review.cost} XP from the hazard table
              </button>
            </div>
          )}
        {awardChoices.length > 1 && (
          <>
            <p>
              {awardChoices.join(" and ")} share the same budget for this party.
              Choose the threat based on how dangerous the encounter was.
              Trivial normally awards 0 XP.
            </p>
            <div className="wrap">
              {awardChoices.map((t) => {
                const xp = t === "Trivial" ? 0 : budget(4)[t];
                return (
                  <button
                    type="button"
                    key={t}
                    onClick={() => setAward({ key, xp })}
                  >
                    {t} · {xp} XP
                  </button>
                );
              })}
            </div>
          </>
        )}
        {review.suggested === undefined && (
          <table>
            <thead>
              <tr>
                <th>Threat</th>
                <th>Party budget</th>
                <th>XP each</th>
              </tr>
            </thead>
            <tbody>
              {threats.map((t) => (
                <tr key={t}>
                  <td>{t}</td>
                  <td>{limits[t]}</td>
                  <td>{t === "Trivial" ? 0 : budget(4)[t]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <small>
          <a
            href="https://2e.aonprd.com/Rules.aspx?ID=2652"
            target="_blank"
            rel="noreferrer"
          >
            Party size
          </a>{" "}
          adjusts the encounter budget. Each character receives the
          <a
            href="https://2e.aonprd.com/Rules.aspx?ID=2649"
            target="_blank"
            rel="noreferrer"
          >
            {" "}
            four-PC award
          </a>
          .
          {review.extra > 0 &&
            " The higher-level PC counts as " +
              review.extra +
              " additional PCs for the budget."}{" "}
          A budget measures difficulty. For a story accomplishment, consider{" "}
          <a
            href="https://2e.aonprd.com/Rules.aspx?ID=2648"
            target="_blank"
            rel="noreferrer"
          >
            10, 30 or 80 XP
          </a>{" "}
          for minor, moderate or major progress. Send offers separately in
          Table.
        </small>
      </div>
      {review.arrivals
        .filter((f) => f.kind === "pc" && f.level < review.level)
        .map((f) => (
          <p key={f.id}>
            {f.name} · Level {f.level} ·{" "}
            <a href="https://2e.aonprd.com/Rules.aspx?ID=2653">Double XP</a>{" "}
            until level {review.level}
            {base !== undefined &&
              " · " + characterAward(f.level, review.level, base) + " XP"}
          </p>
        ))}
      <div className="gm-fields">
        <label>
          XP per character
          <input
            name="xp"
            type="number"
            min={0}
            max={99999}
            required
            key={key}
            value={base ?? ""}
            onChange={(e) =>
              setAward({
                key,
                xp: e.target.value === "" ? undefined : Number(e.target.value),
              })
            }
          />
        </label>
        <Num title="Recovery minutes" name="recovery" value={0} />
        <Num title="Exploration minutes" name="exploration" value={0} />
      </div>
      <label>
        Treasure
        <input name="treasure" maxLength={500} />
      </label>
      <label>
        Consequences
        <textarea name="consequences" maxLength={2000} />
      </label>
      <p>
        Finishing saves NPC conditions and resources, then clears encounter-only
        announcements and active alerts.{" "}
        {state.activeEncounter
          ? "The saved encounter keeps its scene and roster."
          : "The scene and NPC and hazard assignments will be cleared."}
      </p>
      <button className="primary">Finish encounter</button>
    </form>
  );
}

function Recurring({ state, save }: Props) {
  const [chosen, choose] = useState("");
  const npc = state.npcs.find((n) => n.id === chosen) ?? state.npcs[0];
  if (!npc)
    return (
      <p>Create an NPC to track their condition and post between encounters.</p>
    );
  const row = state.aftermath.roster.find((r) => r.id === npc.id);
  const spent = row ? recordedUses(row, npc.actions) : [];
  const faction = state.aftermath.factions.find(
    (f) => f.name === npc.allegiance,
  );
  return (
    <>
      <label>
        Recurring NPC
        <select value={npc.id} onChange={(e) => choose(e.target.value)}>
          {state.npcs.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </select>
      </label>
      {faction && (
        <p>
          {faction.name} · {faction.disposition} · {faction.response}
        </p>
      )}
      {state.battle?.fighters.some((f) => f.id === npc.id) ? (
        <p>Finish this NPC’s encounter before changing the campaign record.</p>
      ) : (
        <form
          key={JSON.stringify([
            npc.id,
            npc.name,
            npc.location,
            npc.allegiance,
            row,
          ])}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            save(
              saveNpcRecord(state, npc.id, {
                name: str(data, "name"),
                location: str(data, "location"),
                allegiance: str(data, "allegiance"),
                notes: str(data, "notes"),
                morale: str(data, "morale"),
                status: str(data, "status") as (typeof statuses)[number],
                hp: num(data, "hp"),
                tempHp: num(data, "tempHp"),
                ammo: str(data, "ammo") !== "" ? num(data, "ammo") : undefined,
                effects:
                  row?.effects.filter((_, i) => !data.has("clear" + i)) ?? [],
                spent: data.has("refresh") ? [] : spent,
              }),
              "Save NPC record",
            );
          }}
        >
          <div className="gm-fields">
            <label>
              Campaign name
              <input
                name="name"
                required
                pattern=".*\S.*"
                maxLength={100}
                defaultValue={npc.name}
              />
            </label>
            <Select
              title="Campaign status"
              name="status"
              choices={statuses}
              value={row?.status}
            />
            <label>
              Campaign post
              <input
                name="location"
                maxLength={100}
                defaultValue={npc.location}
              />
            </label>
            <label>
              Campaign allegiance
              <input
                name="allegiance"
                maxLength={100}
                defaultValue={npc.allegiance}
              />
            </label>
            <label>
              Campaign morale
              <input name="morale" maxLength={500} defaultValue={row?.morale} />
            </label>
            <Num
              title={"Campaign HP of " + npc.hp}
              name="hp"
              max={npc.hp}
              value={Math.min(npc.hp, row?.hp ?? npc.hp)}
            />
            <Num
              title="Campaign temporary HP"
              name="tempHp"
              value={row?.tempHp ?? 0}
            />
            <Num
              title="Remaining ammunition"
              name="ammo"
              value={row?.ammo}
              required={false}
            />
          </div>
          <small>
            Dead and missing members stay out of future encounters. Leave
            ammunition blank to track it separately.
          </small>
          {row?.effects.map((effect, i) => (
            <label className="row" key={i}>
              <input type="checkbox" name={"clear" + i} />
              End {effect.label} {effect.value}
            </label>
          ))}
          {spent.some(Boolean) && (
            <label className="row">
              <input type="checkbox" name="refresh" />
              Refresh spent uses ·{" "}
              {spent
                .map(
                  (n, i) =>
                    n &&
                    (npc.actions[i]?.name ?? "Ability " + (i + 1)) + " × " + n,
                )
                .filter(Boolean)
                .join(", ")}
            </label>
          )}
          <label>
            Campaign notes
            <textarea name="notes" defaultValue={npc.notes} maxLength={4000} />
          </label>
          <div className="wrap">
            <button className="primary">Save NPC record</button>
            <button
              type="button"
              onClick={() => save(restoreNpc(state, npc.id), "Restore NPC")}
            >
              Restore NPC
            </button>
          </div>
          <small>
            Restore makes the saved NPC available at full HP, clears effects and
            temporary HP, refreshes uses and clears ammunition tracking.
          </small>
        </form>
      )}
    </>
  );
}

function Factions({ state, save }: Props) {
  const [name, choose] = useState("");
  const { factions } = state.aftermath;
  const prior = factions.find((f) => f.name === name);
  const full = factions.length >= 100;
  const names = new Set([
    ...factions.map((f) => f.name),
    ...state.npcs.map((n) => n.allegiance.trim()).filter(Boolean),
  ]);
  return (
    <>
      <label>
        Faction
        <select value={name} onChange={(e) => choose(e.target.value)}>
          <option value="">New faction</option>
          {[...names].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <form
        key={JSON.stringify([name, prior])}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const chosen = name || str(data, "name");
          save(
            saveFaction(state, {
              name: chosen,
              disposition: str(
                data,
                "disposition",
              ) as (typeof dispositions)[number],
              response: str(data, "response"),
            }),
            "Save faction response",
          );
          choose(chosen);
        }}
      >
        <div className="gm-fields">
          {!name && (
            <label>
              Faction name
              <input name="name" maxLength={100} pattern=".*\S.*" required />
            </label>
          )}
          <Select
            name="disposition"
            title="Disposition"
            choices={dispositions}
            value={prior?.disposition ?? "Indifferent"}
          />
        </div>
        <label>
          Faction response
          <textarea
            name="response"
            maxLength={500}
            defaultValue={prior?.response}
          />
        </label>
        {full && !prior && (
          <p>
            All 100 faction records are in use. Choose an existing faction to
            update its response.
          </p>
        )}
        <button disabled={full && !prior}>Save faction response</button>
      </form>
    </>
  );
}

function History({ state, save }: Props) {
  const { history, elapsedSeconds } = state.aftermath;
  return (
    <>
      <small>
        Recorded time · {Math.floor(elapsedSeconds / 60)} min{" "}
        {elapsedSeconds % 60}s including recovery and exploration. Keeps the
        latest 40 encounters.
      </small>
      {!history.length && <p>Finished encounters will appear here.</p>}
      {history.map((entry, index) => (
        <details key={entry.id} className="gm-entry" open={index === 0}>
          <summary>
            {entry.name || "Encounter"} · {entry.outcome} · {entry.xp}{" "}
            {entry.arrivals.some((f) => f.award && f.award > entry.xp)
              ? "base XP"
              : "XP per character"}
          </summary>
          <p>
            Level {entry.level}
            {entry.pwl && " · Proficiency without Level"} · Combat{" "}
            {entry.seconds}s · Recovery {entry.recovery} min · Exploration{" "}
            {entry.exploration} min
          </p>
          {entry.beforeInitiative ? (
            <small>Before initiative · No turns taken.</small>
          ) : (
            entry.seconds === 0 && (
              <small>
                No full round completed. Encounter time advances in six-second
                rounds.
              </small>
            )
          )}
          {entry.corrections?.map((correction, i) => (
            <p key={i}>
              Previous award · {correction.previous} XP · {correction.reason}
            </p>
          ))}
          <details key={entry.xp}>
            <summary>Correct award</summary>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const data = new FormData(e.currentTarget);
                save(
                  correctAward(
                    state,
                    entry.id,
                    num(data, "xp"),
                    str(data, "reason"),
                  ),
                  "Correct XP award",
                );
              }}
            >
              <p>
                Updates this record and its offer shortcut. Check pending offers
                separately. Confirmed changes stay on each player’s sheet.
              </p>
              <Num
                title="Revised base XP"
                name="xp"
                value={entry.xp}
                min={0}
                max={99999}
              />
              <label>
                Reason for correction
                <input
                  name="reason"
                  required
                  maxLength={500}
                  pattern=".*\S.*"
                />
              </label>
              <button>Save correction</button>
            </form>
          </details>
          {entry.treasure && <p>Treasure · {entry.treasure}</p>}
          {entry.consequences && <p>{entry.consequences}</p>}
          {entry.alerts.map((alert, i) => (
            <p key={i}>{alert}</p>
          ))}
          <h3>Arrivals · {entry.cost ?? "Unknown"} XP overcome</h3>
          {entry.arrivals.map((f) => (
            <p key={f.id}>
              {[
                "R" + f.arrival,
                f.name,
                f.award !== undefined && f.award + " XP",
                f.overcome && "Overcome",
                entry.specialties.includes(f.id) &&
                  (f.specialty || "Specialty") + " level " + f.noncombatLevel,
                f.status,
                f.hazardResult,
                f.location,
                f.allegiance,
                f.morale,
                (f.kind === "npc" || f.kind === "pc") && healthText(f),
                f.effects,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ))}
          {entry.log.length > 0 && (
            <details>
              <summary>Combat log · Last {entry.log.length} entries</summary>
              {entry.log.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
            </details>
          )}
          <button
            type="button"
            onClick={() =>
              save(
                {
                  ...state,
                  aftermath: {
                    ...state.aftermath,
                    history: history.filter((h) => h !== entry),
                  },
                },
                "Remove history entry",
              )
            }
          >
            Remove history entry
          </button>
        </details>
      ))}
    </>
  );
}

export function AftermathPanel(props: Props) {
  const battle = props.state.battle;
  return (
    <>
      {battle && (
        <Card title="Review outcome" icon="scroll">
          <Outcome {...props} key={battle.id} />
        </Card>
      )}
      <Card title="Encounter history" icon="history">
        <History {...props} />
      </Card>
      {!!props.state.rulings?.length && (
        <Card title="GM rulings" icon="scroll">
          <small>Private · Latest 100 decisions</small>
          {props.state.rulings.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
        </Card>
      )}
      <Card title="Recurring NPCs" icon="users">
        <Recurring {...props} />
      </Card>
      <Card title="Faction reputation" icon="fort">
        <Factions {...props} />
      </Card>
    </>
  );
}
