import { vehicles } from "../../packages/content/gm-core.ts";
import { useState } from "react";
import {
  alarmBonus,
  describe,
  duelReaction,
  duelSkills,
  vehicleStats,
  sources,
  counterSlots,
  type Track,
  type Project,
  type Step,
  type Setup,
  projectSetup,
  stepSchema,
} from "../../packages/domain/campaign.ts";
import type { Degree } from "../../packages/domain/dice.ts";
import {
  stats,
  initiative as initiativeCheck,
} from "../../packages/domain/engine.ts";
import { checks, checkInfo, castingInfo } from "../../packages/domain/play.ts";
import { counteractResult } from "../../packages/domain/counteract.ts";
import type { Op, State } from "../../packages/domain/model.ts";
import { Select } from "./dropdown.tsx";
import { D20, ResultChoice, useD20 } from "./rolls.tsx";
import { Field, Footer, Num, num, str, useApp } from "./shared.tsx";

const prompt: Record<Project["type"], string> = {
  Victory: "Track a shared goal. Use the threshold the GM gives you.",
  Influence:
    "Track one NPC. Discover is secret. Use a skill the GM allows to Influence them.",
  Research: "Keep a separate limit for each book, location or research check.",
  Chase:
    "Track the party’s current obstacle. Extra points cannot carry to the next one.",
  Infiltration:
    "Use your own total for individual obstacles, or the party total for group obstacles. Awareness and Edge carry over.",
  Reputation:
    "Record a favor or disservice for one faction. Your current standing determines which changes count.",
  Leadership:
    "Track an organization by follower count. Lieutenants are separate.",
  Hexploration:
    "Enter the slowest traveler’s Speed. A new expedition day resets the activity budget. Rest and advance the clock separately.",
  Vehicle:
    "Use the undamaged numbers from the vehicle’s stat block. Choose your piloting skill. Turn tracking spends actions when active.",
  Duel: "Start an encounter for the duel. A trained initiative skill unlocks a reaction. Each round of a combat duel needs new initiative.",
};
const abilityOptions = ["Arcana", "Nature", "Occultism", "Religion"];
const combat = ["Perception", "Intimidation", "Deception"];
function source(type: Project["type"]) {
  return (
    <small>
      {prompt[type]}{" "}
      <a
        href={"https://2e.aonprd.com/Rules.aspx?ID=" + sources[type]}
        target="_blank"
        rel="noreferrer"
      >
        GM Core ↗
      </a>
    </small>
  );
}
function NewProject() {
  const {
    run,
    v: { state: s },
  } = useApp();
  return (
    <ProjectSetup
      speed={stats(s, "Speed").total}
      start={(name, setup) => run({ kind: "startProject", name, setup })}
    />
  );
}
export function ProjectSetup({
  speed,
  start,
  gm = false,
}: {
  speed: number | null;
  start: (name: string, setup: Setup) => void;
  gm?: boolean;
}) {
  const [error, setError] = useState("");
  const [type, pick] = useState<Setup["type"]>("Influence");
  const [model, setModel] = useState("");
  const [skill, setSkill] = useState("");
  const transport = type === "Vehicle" ? vehicles.get(model) : undefined;
  const pilotSkill = transport
    ? skill || Object.keys(transport.piloting)[0]
    : "";
  const points = [
    "Victory",
    "Chase",
    "Influence",
    "Research",
    "Infiltration",
  ].includes(type);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const setup = projectSetup.safeParse({
          type,
          ...(transport ? { model, piloting: pilotSkill } : {}),
          ...Object.fromEntries(
            [...form.keys()]
              .filter((k) => k !== "name")
              .map((k) => [
                k,
                ["magic", "defend"].includes(k)
                  ? str(form, k) === "yes"
                  : num(form, k),
              ]),
          ),
        });
        const name = str(form, "name");
        if (!name || name.length > 80 || /[<>]/.test(name))
          return setError(
            "Enter a name of 1 to 80 characters without angle brackets.",
          );
        if (!setup.success)
          return setError(
            "Check the value for " + setup.error.issues[0].path.join(" ") + ".",
          );
        start(name, setup.data);
      }}
    >
      <label>
        Activity
        <Select
          value={type}
          onChange={(e) => pick(e.target.value as Setup["type"])}
        >
          {Object.keys(sources).map((key) => (
            <option key={key}>{key}</option>
          ))}
        </Select>
      </label>
      {gm ? (
        <a
          href={"https://2e.aonprd.com/Rules.aspx?ID=" + sources[type]}
          target="_blank"
          rel="noreferrer"
        >
          GM Core · {type} ↗
        </a>
      ) : (
        source(type)
      )}
      {error && <small role="alert">{error}</small>}
      {type === "Vehicle" && (
        <label>
          Vehicle model
          <Select
            value={model}
            onChange={(e) => {
              setModel(e.target.value);
              setSkill("");
            }}
          >
            <option value="">Custom vehicle</option>
            {[...vehicles.keys()].map((name) => (
              <option key={name}>{name}</option>
            ))}
          </Select>
        </label>
      )}
      {transport && (
        <>
          <label>
            Piloting skill
            <Select
              value={pilotSkill}
              onChange={(e) => setSkill(e.target.value)}
            >
              {Object.entries(transport.piloting).map(([name, dc]) => (
                <option key={name} value={name}>
                  {name} · DC {dc}
                </option>
              ))}
            </Select>
          </label>
          <small>
            Collision {transport.damage} ·{" "}
            <a
              target="_blank"
              rel="noreferrer"
              href={"https://2e.aonprd.com/Vehicles.aspx?ID=" + transport.id}
            >
              Vehicle rules ↗
            </a>
            {!transport.speed &&
              (model === "Velocipede"
                ? " · Enter the pilot’s Speed."
                : " · Enter the slowest pulling creature’s Speed.")}
            {transport.natureMax &&
              pilotSkill === "Nature" &&
              " Adjust Nature DC up to " +
                transport.natureMax +
                " for the pulling creature."}
          </small>
        </>
      )}
      <Field
        key={"name-" + type + model}
        value={transport ? model : undefined}
        name="name"
        title={
          type === "Influence"
            ? "NPC name"
            : type === "Reputation"
              ? "Faction name"
              : "Name"
        }
      />
      <div key={type + model} className="pair">
        {points && (
          <Num
            title={
              type === "Chase" || type === "Infiltration"
                ? "Points for this obstacle"
                : "Goal in points"
            }
            name="goal"
            min={1}
          />
        )}
        {type === "Victory" && (
          <label>
            Goal
            <Select name="defend">
              <option value="no">Gain points</option>
              <option value="yes">Defend points</option>
            </Select>
          </label>
        )}
        {type === "Duel" && (
          <label>
            Format
            <Select name="magic">
              <option value="no">Combat</option>
              <option value="yes">Spellcasting</option>
            </Select>
          </label>
        )}
        {type === "Reputation" && (
          <Num
            title="Starting reputation"
            name="score"
            value={0}
            min={-50}
            max={50}
          />
        )}
        {type === "Leadership" && (
          <Num title="Followers" name="followers" value={0} max={2400} />
        )}
        {type === "Hexploration" && (
          <Num
            title="Party Speed"
            name="speed"
            min={1}
            max={1000}
            value={speed}
          />
        )}
        {type === "Infiltration" && (
          <>
            <Num title="Alarm at" name="alarm" min={1} value={20} />
            <Num title="Edge Points" name="edge" value={0} />
          </>
        )}
        {type === "Vehicle" && (
          <>
            <Num
              title="Speed"
              name="speed"
              max={1000}
              min={1}
              value={transport?.speed}
            />
            <Num title="Armor Class" name="ac" min={1} value={transport?.ac} />
            <Num title="Full HP" name="hp" min={1} value={transport?.hp} />
            <Num
              title="Hardness"
              name="hardness"
              value={transport?.hardness ?? 0}
            />
            <Num
              key={pilotSkill}
              title="Piloting DC"
              name="dc"
              min={1}
              value={transport?.piloting[pilotSkill]}
            />
            <Num
              title="Collision DC"
              name="collision"
              min={1}
              value={transport?.collision}
            />
          </>
        )}
      </div>
      {gm ? (
        <button className="primary">Start challenge</button>
      ) : (
        <Footer title="Review" />
      )}
    </form>
  );
}
type Action = Step["action"];
export function moves(d: Project): Action[] {
  switch (d.type) {
    case "Victory":
    case "Research":
      return [d.type, "Adjust points"];
    case "Influence":
      return ["Influence", "Discover", "Adjust points"];
    case "Chase":
      return [d.points >= d.goal ? "Next obstacle" : "Chase", "Adjust points"];
    case "Infiltration":
      return d.awareness >= d.alarm
        ? []
        : [
            d.points >= d.goal ? "Next obstacle" : "Infiltrate",
            "End round",
            "Complication",
            "Gain Edge",
            "Noise",
            "Adjust points",
          ];
    case "Reputation":
      return ["Favor", "Disservice"];
    case "Leadership":
      return ["Followers"];
    case "Hexploration":
      return [
        ...(!d.left
          ? []
          : d.pending
            ? [d.pending.action]
            : [
                "Travel",
                "Reconnoiter",
                ...(d.survey ? ["Map the Area"] : []),
                "Fortify Camp",
                "Individual activity",
              ]),
        "New day",
      ] as Action[];
    case "Duel":
      return [
        ...(d.trained ? ["Duel reaction" as const] : []),
        "Duel initiative",
        ...(d.magic ? ["Change Tradition Focus" as const] : []),
      ];
    case "Vehicle": {
      const list: Action[] = [];
      if (!d.hp) return list;
      if (!d.aboard) list.push("Board");
      else if (!d.pilot) list.push("Take Control", "Board");
      else
        list.push(
          "Drive",
          "Run Over",
          ...(d.motion ? ["Stop" as const] : []),
          "Board",
        );
      if (d.motion) list.push("Coast");
      list.push("Vehicle damage");
      if (d.hp < d.maximum) list.push("Repair vehicle");
      return list;
    }
  }
}
const labels: Partial<Record<Action, string>> = {
  Board: "Board",
  Drive: "Drive",
  Victory: "Attempt a check",
  Chase: "Overcome obstacle",
  Infiltrate: "Overcome obstacle",
  Discover: "Discover · secret",
  Complication: "Resolve a complication",
  Followers: "Recruit or lose followers",
  Noise: "Add Awareness",
  Coast: "Lose control and coast",
  Finish: "Finish tracking",
};
function choices(s: State, d: Project, action: Action) {
  if (action === "Duel initiative" && d.type === "Duel")
    return d.magic ? [...abilityOptions, "Perception"] : combat;
  if (action === "Change Tradition Focus") return abilityOptions;
  if (action === "Board") return ["Athletics", "Acrobatics"];
  if (action === "Map the Area") return ["Survival"];
  if (action === "Fortify Camp") return ["Crafting"];
  if (d.type === "Vehicle" && d.model && d.piloting && vehicles.has(d.model))
    return [
      ...new Set([d.piloting, ...Object.keys(vehicles.get(d.model)!.piloting)]),
    ];
  const first =
    d.type === "Vehicle"
      ? (["Driving Lore", "Piloting Lore"].find((k) => s.progress?.skills[k]) ??
        "Driving Lore")
      : action === "Influence"
        ? "Diplomacy"
        : action === "Infiltrate"
          ? "Stealth"
          : action === "Chase"
            ? "Athletics"
            : action === "Research"
              ? "Arcana"
              : "Perception";
  return [
    ...new Set([
      first,
      ...checks(s).filter(
        (x) => !["Flat check", "Fortitude", "Reflex", "Will"].includes(x),
      ),
      ...(d.type === "Vehicle" ? ["Driving Lore", "Piloting Lore"] : []),
    ]),
  ];
}
function Play({ track, action }: { track: Track; action: Action }) {
  const {
      v: { state: s },
      run,
    } = useApp(),
    d = track.data;
  const skills = choices(s, d, action);
  const [skill, select] = useState(skills[0]),
    [cost, setCost] = useState(1),
    [reported, setReported] = useState(false),
    [result, setResult] = useState<Degree>(),
    [edge, spend] = useState(false),
    [other, oppose] = useState(""),
    [slot, pay] = useState(0),
    [rank, setRank] = useState(""),
    [book, record] = useState("");
  const check =
    [
      "Influence",
      "Research",
      "Chase",
      "Infiltrate",
      "Complication",
      "Victory",
      "Fortify Camp",
      "Map the Area",
      "Duel initiative",
      "Drive",
      "Run Over",
      "Take Control",
    ].includes(action) ||
    (d.type === "Vehicle" && action === "Board" && !!d.motion);
  const counter = d.type === "Duel" && d.magic && action === "Duel reaction";
  const slots = counterSlots(s),
    payment = slots[slot];
  const pilot = d.type === "Vehicle" ? vehicleStats(d) : null;
  const profile =
    d.type === "Vehicle" && d.model ? vehicles.get(d.model) : undefined;
  const dcFor = (check: string) =>
    profile &&
    pilot &&
    d.type === "Vehicle" &&
    check !== d.piloting &&
    Object.hasOwn(profile.piloting, check)
      ? profile.piloting[check] + (pilot.broken ? 5 : 0)
      : pilot?.dc;
  const initial = pilot
    ? String(action === "Board" ? pilot.ac : dcFor(skill))
    : "";
  const magic =
    counter && payment
      ? castingInfo(
          s,
          payment.copy !== undefined
            ? s.spells[payment.copy]
            : s.spells.find((x) => x.cost === payment.slot),
        )
      : undefined;
  const adjustment = action === "Drive" && cost === 3 ? -5 : 0;
  const [error, setError] = useState("");
  const initiative = action === "Duel initiative";
  const info = checkInfo(s, skill);
  const bonus = counter
    ? (magic?.counteract ?? null)
    : initiative
      ? (initiativeCheck(s, skill)?.total ?? info.total)
      : info.total === null
        ? null
        : info.total + adjustment;
  const roll = useD20(
    bonus,
    initial,
    skill + cost + slot,
    counter || initiative ? undefined : skill,
    undefined,
    false,
    initiative && skill !== "Perception",
  );
  const grade = reported ? result : roll.grade;
  const failed = grade === "Failure" || grade === "Critical failure";
  const canEdge =
    failed &&
    d.type === "Infiltration" &&
    d.edge > 0 &&
    (action === "Infiltrate" || action === "Complication");
  const known =
    d.type === "Research" &&
    d.sources.find((x) => x.source.toLowerCase() === book.trim().toLowerCase());
  const needsCheck = check || counter;
  const blocked =
    needsCheck &&
    ((!grade && !(initiative && roll.ready)) ||
      (counter && (!payment || !rank)));
  const costLabel =
    action === "Drive"
      ? cost
      : action === "Run Over"
        ? 3
        : ["Board", "Stop", "Take Control", "Change Tradition Focus"].includes(
              action,
            )
          ? 1
          : 0;
  const pressure =
    d.type === "Infiltration" && action === "Infiltrate"
      ? alarmBonus(d.awareness)
      : 0;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const input: Record<string, unknown> = { action };
        for (const k of [
          "size",
          "amount",
          "goal",
          "speed",
          "terrain",
          "limit",
          "distance",
        ])
          if (str(f, k)) input[k] = num(f, k);
        if (action === "Travel") input.road = f.has("road");
        if (action === "Drive") input.cost = cost;
        if (action === "Research") input.source = book;
        if (
          action === "Duel initiative" ||
          action === "Change Tradition Focus"
        ) {
          input.skill = skill;
          if (!s.progress) input.trained = f.has("trained");
        }
        if (action === "Duel reaction" && other) input.opponent = other;
        if (counter && payment)
          input.spell = {
            target: +rank,
            grade,
            slot: payment.slot,
            copy: payment.copy,
          };
        if (check && !initiative) input.grade = grade;
        if (canEdge && edge) input.edge = true;
        const ops: Op[] = [];
        if (needsCheck && !reported)
          ops.push(
            roll.op(counter ? "Dueling Counter" : skill + " · " + action),
          );
        if (initiative && s.effects.some((e) => e.label === "Scouting"))
          ops.push({
            kind: "condition",
            label: "Scouting",
            value: 0,
            seconds: 0,
          });
        const step = stepSchema.safeParse(input);
        if (!step.success)
          return setError(
            "Check the value for " + step.error.issues[0].path.join(" ") + ".",
          );
        run([...ops, { kind: "project", name: track.name, step: step.data }]);
      }}
    >
      {error && <small role="alert">{error}</small>}
      {costLabel > 0 && (
        <b>
          {costLabel} action{costLabel === 1 ? "" : "s"}
          {s.turn?.manualActions
            ? " · Count actions manually"
            : s.turn
              ? " · " + s.turn.actions + " available"
              : " · Turn tracking off"}
        </b>
      )}
      {action === "Next obstacle" && (
        <Num title="Points for next obstacle" name="goal" min={1} />
      )}
      {action === "Discover" && (
        <p>
          Ask the GM for a secret Perception or appropriate skill check. On
          success learn one skill, resistance or weakness, or two on a critical
          success. Critical failure can give false information.
        </p>
      )}
      {action === "Research" && (
        <>
          {d.type === "Research" &&
            d.sources.map((x) => (
              <button
                key={x.source}
                className="link"
                type="button"
                onClick={() => record(x.source)}
              >
                {x.source} · {x.used}/{x.limit}
              </button>
            ))}
          <label>
            Source or check
            <input
              maxLength={80}
              required
              value={book}
              onChange={(e) => record(e.target.value)}
            />
          </label>
          {known ? (
            <>
              <input type="hidden" name="limit" value={known.limit} />
              <small>{known.limit - known.used} points left here</small>
            </>
          ) : (
            <Num title="Maximum points from this source" name="limit" min={1} />
          )}
        </>
      )}
      {[
        "Adjust points",
        "Noise",
        "Gain Edge",
        "Followers",
        "Vehicle damage",
        "Repair vehicle",
      ].includes(action) && (
        <Num
          name="amount"
          title={
            action === "Vehicle damage"
              ? "Damage before Hardness"
              : action === "Repair vehicle"
                ? "HP repaired"
                : action === "Followers" || action === "Adjust points"
                  ? "Change (negative to subtract)"
                  : "Amount"
          }
          min={action === "Followers" || action === "Adjust points" ? -9999 : 1}
        />
      )}
      {(action === "Favor" || action === "Disservice") && (
        <label>
          Importance
          <Select name="size">
            <option value="1">Minor · 1 point</option>
            <option value="2">Moderate · 2 points</option>
            <option value="5">Major · 5 points</option>
          </Select>
        </label>
      )}
      {d.type === "Hexploration" && (
        <>
          {action === "New day" && (
            <Num
              name="speed"
              title="Slowest Speed"
              value={d.speed}
              min={1}
              max={1000}
            />
          )}
          {(action === "Travel" || action === "Reconnoiter") &&
            (d.pending ? (
              <input type="hidden" name="terrain" value="1" />
            ) : (
              <>
                <label>
                  Terrain
                  <Select name="terrain">
                    <option value="1">Open · 1 activity</option>
                    <option value="2">Difficult · 2 activities</option>
                    <option value="3">Greater difficult · 3 activities</option>
                  </Select>
                </label>
                {action === "Travel" && (
                  <label className="row">
                    <input type="checkbox" name="road" />
                    Road · one step easier
                  </label>
                )}
              </>
            ))}
          {d.camp && (
            <small>
              While defending camp, add a +2 circumstance bonus to initiative
              and Perception to Seek approaching creatures.
            </small>
          )}
        </>
      )}
      {d.type === "Duel" && action === "Duel reaction" && d.skill && (
        <>
          <b>{counter ? "Dueling Counter" : duelSkills[d.skill]} · Reaction</b>
          {!counter && (
            <label>
              Opponent’s initiative
              <Select value={other} onChange={(e) => oppose(e.target.value)}>
                <option value="">Unknown</option>
                {combat.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </Select>
            </label>
          )}
          <p>{duelReaction(d.skill, other as keyof typeof duelSkills)}</p>
          {counter &&
            (!payment ? (
              <small role="alert">
                No available spell slots or prepared spells.
              </small>
            ) : (
              <>
                <label>
                  Expend
                  <Select
                    value={slot}
                    onChange={(e) => {
                      pay(+e.target.value);
                      roll.changeFace("");
                    }}
                  >
                    {slots.map((x, i) => (
                      <option key={i} value={i}>
                        {x.label}
                      </option>
                    ))}
                  </Select>
                </label>
                <label>
                  Opposing spell rank
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={rank}
                    onChange={(e) => setRank(e.target.value)}
                    required
                  />
                </label>
                {grade && rank && (
                  <b>{counteractResult(payment.rank, grade, +rank)}</b>
                )}
              </>
            ))}
        </>
      )}
      {action === "Drive" && (
        <label>
          Actions to spend
          <Select
            value={cost}
            onChange={(e) => {
              setCost(+e.target.value);
              roll.changeFace("");
            }}
          >
            <option value="1">1 · Normal turns</option>
            <option value="2">2 · Straight, reckless</option>
            <option value="3">3 · Straight, reckless, −5 check</option>
          </Select>
        </label>
      )}
      {pilot && (
        <small>
          Speed {pilot.speed} ft · AC {pilot.ac} · Collision DC{" "}
          {pilot.collision} {profile && "(" + profile.damage + ")"} · Piloting
          DC {dcFor(skill)}
          {pilot.broken ? " · Broken, −2 saves" : ""}
        </small>
      )}
      {pilot && ["Drive", "Run Over"].includes(action) && (
        <Num
          name="distance"
          title="Distance in feet (blank for full Speed)"
          max={pilot.speed * (action === "Drive" ? cost : 2)}
          required={false}
        />
      )}
      {action === "Run Over" && (
        <small>
          Reckless. Targets roll basic Reflex against collision DC. If a ram
          damages its target, stop and apply collision damage to you and the
          vehicle without a save.
        </small>
      )}
      {pressure > 0 && (
        <small>
          Awareness adds {pressure} to the obstacle DC. Use the adjusted DC from
          the GM.
        </small>
      )}
      {check && !initiative && !pilot && (
        <label className="row">
          <input
            type="checkbox"
            checked={reported}
            onChange={(e) => {
              setReported(e.target.checked);
              setResult(undefined);
              spend(false);
            }}
          />
          Use a result from the GM or party
        </label>
      )}
      {!reported && (check || action === "Change Tradition Focus") && (
        <label>
          Skill
          <Select
            value={skill}
            onChange={(e) => {
              select(e.target.value);
              if (profile && action !== "Board")
                roll.setDC(String(dcFor(e.target.value)));
              roll.changeFace("");
            }}
          >
            {skills.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </label>
      )}
      {!s.progress && (initiative || action === "Change Tradition Focus") && (
        <label className="row">
          <input type="checkbox" name="trained" />
          At least trained
        </label>
      )}
      {needsCheck &&
        (reported ? (
          <ResultChoice kind="check" value={result} change={setResult} />
        ) : (
          <D20
            roll={roll}
            title={counter ? "Counteract" : initiative ? "Initiative" : skill}
            explanation={
              counter
                ? magic?.attackText
                : info.explanation + (adjustment ? " · −5 reckless drive" : "")
            }
            report={initiative ? undefined : "check"}
            dcLabel={counter ? "Opponent’s spell DC" : "DC (optional)"}
          />
        ))}
      {canEdge && (
        <label className="row">
          <input
            type="checkbox"
            checked={edge}
            onChange={(e) => spend(e.target.checked)}
          />
          Spend 1 eligible Edge to succeed instead
        </label>
      )}
      {action === "Finish" && (
        <p>Remove this entry from Overview. Past results remain in History.</p>
      )}
      <Footer
        title="Review"
        disabled={
          blocked ||
          (!!known && known.used === known.limit) ||
          (action === "Research" && !book.trim())
        }
      />
    </form>
  );
}
function Active({ track }: { track: Track }) {
  const d = track.data,
    list: Action[] = [...moves(d), "Finish"];
  const [action, pick] = useState<Action>(list[0]);
  return (
    <>
      <div className="actionbrief">
        <b>
          {track.name} · {d.type}
        </b>
        {describe(d)}
        {source(d.type)}
      </div>
      <label>
        Activity
        <Select value={action} onChange={(e) => pick(e.target.value as Action)}>
          {list.map((x) => (
            <option key={x} value={x}>
              {x === "Board" && d.type === "Vehicle" && d.aboard
                ? "Disembark"
                : (labels[x] ?? x)}
            </option>
          ))}
        </Select>
      </label>
      <Play key={action} track={track} action={action} />
    </>
  );
}
export function Campaign({ label }: { label?: string }) {
  const {
    v: { state: s },
  } = useApp();
  const [name, select] = useState(label ?? "");
  const track = s.projects?.find((t) => t.name === name);
  return (
    <>
      {!!s.projects?.length && (
        <label>
          Campaign entry
          <Select value={name} onChange={(e) => select(e.target.value)}>
            <option value="">New entry</option>
            {s.projects.map((x) => (
              <option key={x.name}>{x.name}</option>
            ))}
          </Select>
        </label>
      )}
      {track ? <Active key={name} track={track} /> : <NewProject />}
    </>
  );
}
