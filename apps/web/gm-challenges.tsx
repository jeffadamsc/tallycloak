import { useState } from "react";
import { RuleInstead } from "./gm-ruling.tsx";
import { ProjectSetup, moves } from "./campaign.tsx";
import { degrees, die } from "../../packages/domain/dice.ts";
import {
  alarmBonus,
  describe,
  duelSkills,
  stepSchema,
  sources,
  type Step,
  type Project,
  type Track,
} from "../../packages/domain/campaign.ts";
import {
  advanceChallenge,
  startChallenge,
  specialty,
  challengeRoll,
} from "../../packages/domain/gm-challenges.ts";
import { availableNpc } from "../../packages/domain/aftermath.ts";
import type { PlannerProps } from "./encounter-plan.tsx";
import { Card, Field, Num, num, str } from "./shared.tsx";

type Action = Step["action"];
const checks: Action[] = [
  "Victory",
  "Influence",
  "Research",
  "Chase",
  "Infiltrate",
  "Complication",
  "Map the Area",
  "Fortify Camp",
  "Take Control",
  "Drive",
  "Run Over",
];
function needsCheck(d: Project, action: Action) {
  return (
    checks.includes(action) ||
    (action === "Board" && d.type === "Vehicle" && !!d.motion)
  );
}
function inputs(d: Project, action: Action, form: FormData) {
  const step: Record<string, unknown> = { action };
  const grade = str(form, "grade");
  let roll = "";
  if (needsCheck(d, action)) {
    if (grade === "Check") {
      const modifier = num(form, "modifier"),
        dc = num(form, "dc"),
        face = num(form, "face") || die(20);
      const result = challengeRoll(face, modifier, dc);
      roll = "d20 " + face + " · Total " + result.total + " vs DC " + dc;
      step.grade = result.grade;
    } else step.grade = grade;
  }
  for (const field of [
    "goal",
    "speed",
    "terrain",
    "amount",
    "size",
    "cost",
    "distance",
    "limit",
  ]) {
    if (str(form, field)) step[field] = num(form, field);
  }
  for (const field of ["source", "skill", "opponent"]) {
    if (str(form, field)) step[field] = str(form, field);
  }
  if (form.has("terrain") && action === "Travel") step.road = form.has("road");
  if (form.has("edge")) step.edge = true;
  if (form.has("trained")) step.trained = true;
  const parsed = stepSchema.safeParse(step);
  if (!parsed.success)
    throw Error("Check " + parsed.error.issues[0].path.join(" ") + ".");
  return { step: parsed.data, roll };
}

function Check() {
  const [rolled, choose] = useState(false);
  return (
    <>
      <label>
        Check result
        <select
          name="grade"
          defaultValue="Success"
          onChange={(e) => choose(e.target.value === "Check")}
        >
          {degrees.map((d) => (
            <option key={d}>{d}</option>
          ))}
          <option value="Check">Resolve with d20</option>
        </select>
      </label>
      {rolled && (
        <>
          <Num
            title="Check modifier"
            name="modifier"
            min={-200}
            max={200}
            value={0}
          />
          <Num title="Check DC" name="dc" max={300} />
          <Num
            title="Physical d20 (blank to roll)"
            name="face"
            min={1}
            max={20}
            required={false}
          />
        </>
      )}
    </>
  );
}

function Parameters({ d, action }: { d: Project; action: Action }) {
  const amount = action === "Adjust points" || action === "Followers";
  const duel = d.type === "Duel";
  const skills =
    duel && d.magic
      ? ["Arcana", "Nature", "Occultism", "Religion"]
      : ["Deception", "Intimidation"];
  return (
    <>
      {needsCheck(d, action) && <Check />}
      {action === "Research" && (
        <>
          <Field title="Research source" name="source" />
          <Num title="Point limit for this source" name="limit" min={1} />
        </>
      )}
      {action === "Next obstacle" && (
        <Num title="Next obstacle goal" name="goal" min={1} />
      )}
      {action === "New day" && d.type === "Hexploration" && (
        <Num
          title="Party Speed"
          name="speed"
          min={1}
          max={1000}
          value={d.speed}
        />
      )}
      {(action === "Travel" || action === "Reconnoiter") && (
        <label>
          Terrain
          <select name="terrain">
            <option value="1">Open</option>
            <option value="2">Difficult</option>
            <option value="3">Greater difficult</option>
          </select>
        </label>
      )}
      {action === "Travel" && (
        <label className="row">
          <input name="road" type="checkbox" />
          Follow a road
        </label>
      )}
      {(action === "Favor" || action === "Disservice") && (
        <label>
          Contribution
          <select name="size">
            <option value="1">Minor</option>
            <option value="2">Moderate</option>
            <option value="5">Major</option>
          </select>
        </label>
      )}
      {(amount ||
        ["Noise", "Gain Edge", "Vehicle damage", "Repair vehicle"].includes(
          action,
        )) && (
        <Num
          title={amount ? "Change (positive or negative)" : "Amount"}
          name="amount"
          min={amount ? -9999 : 1}
        />
      )}
      {d.type === "Infiltration" &&
        d.edge > 0 &&
        (action === "Infiltrate" || action === "Complication") && (
          <label className="row">
            <input type="checkbox" name="edge" />
            Spend Edge on failure
          </label>
        )}
      {action === "Drive" && (
        <Num title="Drive actions" name="cost" min={1} max={3} value={1} />
      )}
      {(action === "Drive" || action === "Run Over") && (
        <Num title="Distance in feet" name="distance" required={false} />
      )}
      {(action === "Duel initiative" ||
        action === "Change Tradition Focus") && (
        <>
          <label>
            Initiative skill
            <select name="skill">
              {[
                ...skills,
                ...(action === "Duel initiative" ? ["Perception"] : []),
              ].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
          <label className="row">
            <input type="checkbox" name="trained" />
            Trained in skill
          </label>
        </>
      )}
      {action === "Duel reaction" && (
        <label>
          Opponent's skill
          <select name="opponent">
            <option value="">Unknown</option>
            {Object.keys(duelSkills).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
      )}
      {action === "Finish" && (
        <Num title="Reviewed XP per character" name="xp" required={false} />
      )}
    </>
  );
}

function Challenge({
  state,
  plan,
  save,
  track,
}: { track: Track } & PlannerProps) {
  const d = track.data;
  const choices: Action[] = [...moves(d), "Finish"];
  const [selection, select] = useState<Action>(choices[0]);
  const action = choices.includes(selection) ? selection : choices[0];
  const [error, fail] = useState("");
  const [target, choose] = useState("");
  const people = state.npcs.filter((n) => availableNpc(state.aftermath, n.id));
  const npc = people.find((n) => n.id === target);
  const advice = npc && specialty(npc, plan.level, state.pwl);
  return (
    <>
      <div className="notice">
        <b>
          {track.name} · {describe(d)}
        </b>
        <small>
          <a
            href={"https://2e.aonprd.com/Rules.aspx?ID=" + sources[d.type]}
            target="_blank"
            rel="noreferrer"
          >
            {d.type} rules ↗
          </a>
        </small>
        {d.type === "Research" &&
          d.sources.map((s) => (
            <small key={s.source}>
              {s.source} · {s.used}/{s.limit} points
            </small>
          ))}
        {d.type === "Infiltration" && (
          <small>
            Obstacle DC adjustment +{alarmBonus(d.awareness)}. When the alarm
            sounds, review the responders under Groups.
          </small>
        )}
        {d.type === "Duel" && (
          <small>
            Use one record per duelist. Record combat duel initiative each round
            and handle the actual roll, reaction cost and spell slot on the
            relevant card or sheet.
          </small>
        )}
        {d.type === "Vehicle" && (
          <small>
            Resolve the driver's actions and any collision damage in Combat.
            Record loss of control and coasting here.
          </small>
        )}
        {d.type === "Influence" && (
          <small>
            Record Discover privately. Set skills, weaknesses, resistances, time
            limits and thresholds for this NPC.
          </small>
        )}
      </div>
      {!!people.length && (
        <label>
          NPC specialty reference
          <select value={target} onChange={(e) => choose(e.target.value)}>
            <option value="">No specialist</option>
            {people.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {npc && advice && (
        <div className="notice">
          <b>
            {npc.name} · {npc.specialty || "Specialty"} level {advice.level}
          </b>
          <p>
            Suggested skill +{advice.skill} · Will DC {advice.willDC} ·
            Perception DC {advice.perceptionDC}
          </p>
          <small>
            {advice.xp === undefined
              ? "Outside the XP table"
              : advice.xp + " XP challenge"}{" "}
            · Use this level only for the relevant specialty. Review party size,
            trivial encounters and variant modifiers separately.
          </small>
        </div>
      )}
      <label>
        Challenge action
        <select
          value={action}
          onChange={(e) => {
            select(e.target.value as Action);
            fail("");
          }}
        >
          {choices.map((a) => (
            <option key={a} value={a}>
              {a === "Board" && d.type === "Vehicle" && d.aboard
                ? "Disembark"
                : a}
            </option>
          ))}
        </select>
      </label>
      <form
        key={JSON.stringify([
          action,
          state.challengeLog.length,
          state.challengeLog[0],
        ])}
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const data = new FormData(e.currentTarget);
            const { step, roll } = inputs(d, action, data);
            const notes = [
              npc &&
                advice &&
                npc.name + " · level " + advice.level + " specialty",
              roll,
              str(data, "notes"),
            ]
              .filter(Boolean)
              .join(" · ");
            const next = advanceChallenge(
              state,
              track.name,
              step,
              str(data, "actor"),
              notes,
              str(data, "xp") ? num(data, "xp") : undefined,
            );
            save(next, action + " · " + track.name);
            fail("");
          } catch (e) {
            fail((e as Error).message);
          }
        }}
      >
        {error && <p role="alert">{error}</p>}
        <div className="gm-fields">
          <Field title="Participant or group" name="actor" required={false} />
          <Parameters d={d} action={action} />
        </div>
        <label>
          Private outcome or ruling
          <textarea name="notes" maxLength={400} />
        </label>
        {action === "Finish" && (
          <small>
            This closes the challenge. Record the reviewed award here and send
            individual offers in Table.
          </small>
        )}
        <RuleInstead scope="Challenge" />
        <button className="primary">
          {action === "Finish" ? "Finish challenge" : "Record result"}
        </button>
      </form>
    </>
  );
}

export function GmChallenges(
  props: PlannerProps & { selected: string; select: (name: string) => void },
) {
  const { state, save, selected, select } = props;
  const [error, fail] = useState("");
  const track =
    state.challenges.find((t) => t.name === selected) ?? state.challenges[0];
  return (
    <>
      <Card title="Campaign challenges" icon="compass">
        <p>
          Run a negotiation, chase or another shared challenge with or without
          combat. Results stay in the GM log. Track time and character costs
          separately.
        </p>
        <details key={state.challenges.length} open={!track}>
          <summary>New challenge</summary>
          <ProjectSetup
            speed={25}
            gm
            start={(name, setup) => {
              try {
                const next = startChallenge(state, name, setup);
                save(next, "Start challenge · " + name);
                select(name);
                fail("");
              } catch (e) {
                fail((e as Error).message);
              }
            }}
          />
          {error && <p role="alert">{error}</p>}
        </details>
        {track && (
          <>
            <label>
              Active challenge
              <select
                value={track.name}
                onChange={(e) => select(e.target.value)}
              >
                {state.challenges.map((t) => (
                  <option key={t.name}>{t.name}</option>
                ))}
              </select>
            </label>
            <Challenge key={track.name} {...props} track={track} />
          </>
        )}
      </Card>
      <Card title="Private challenge log" icon="history">
        <small>
          Latest 150 results. Use Table to announce selected events.
        </small>
        {state.challengeLog.map((entry, i) => (
          <p key={i}>{entry}</p>
        ))}
      </Card>
    </>
  );
}
