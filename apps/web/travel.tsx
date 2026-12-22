import { useState } from "react";
import { ranks, skillKey } from "../../packages/content/creation.ts";
import { defenses, stats } from "../../packages/domain/engine.ts";
import {
  activities,
  constitution,
  environmentalDice,
  hasFeat,
  hustleLimit,
  journeyInfo,
  temperatures,
  travelPace,
  type Journey,
} from "../../packages/domain/environment.ts";
import {
  directionCheck,
  followExpert,
  travelEffects,
  exposureAmounts,
} from "../../packages/domain/travel.ts";
import { checkInfo, selfEffect } from "../../packages/domain/play.ts";
import { active } from "../../packages/domain/turn.ts";
import { plus, type Op } from "../../packages/domain/model.ts";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
import { D20, useD20, useDice } from "./rolls.tsx";
import { Breathing, Movement, Water } from "./movement.tsx";

export function Travel({ initial }: { initial?: string }) {
  const {
    v: { state: s },
  } = useApp();
  const [section, choose] = useState(
    initial || (s.turn ? "Movement" : "Travel"),
  );
  const [activity, pick] = useState("Travel");
  return (
    <>
      <label>
        Activity group
        <Select value={section} onChange={(e) => choose(e.target.value)}>
          {["Travel", "Movement", "Breath", "Aquatic combat", "Exposure"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </Select>
      </label>
      {section === "Travel" && (
        <label>
          Exploration activity
          <Select value={activity} onChange={(e) => pick(e.target.value)}>
            {activities.slice(0, -1).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {section === "Movement" ? (
        <Movement />
      ) : section === "Breath" ? (
        <Breathing />
      ) : section === "Aquatic combat" ? (
        <Water />
      ) : (
        <JourneyForm
          key={section + activity}
          activity={section === "Exposure" ? "Stationary exposure" : activity}
        />
      )}
    </>
  );
}

function format(n: number) {
  return Number(n.toFixed(2)).toString();
}
export function JourneyForm({ activity }: { activity: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const stationary = activity === "Stationary exposure";
  const armor = s.items.find((x) => x.category === "Armor" && x.equipped);
  const forge = (s.progress ?? s.candidate)?.heritage === "Forge Dwarf";
  const direction = activity === "Sense Direction";
  const moving = !stationary && !direction;
  const follow = activity === "Follow the Expert";
  const track = activity === "Track";
  const haste = activity === "Hustle";
  const search = activity === "Search";
  const scanning = search || activity === "Detect Magic";
  const cover = activity === "Cover Tracks";
  const repeating = activity === "Repeat a Spell";
  const investigating = activity === "Investigate";
  const tracker = track && hasFeat(s, "Experienced Tracker");
  const survival = s.progress?.skills.Survival ?? 0;
  const skillOptions = Object.keys(skillKey).concat(
    Object.keys(s.progress?.skills ?? {}).filter((x) => !(x in skillKey)),
  );
  const [skill, choose] = useState(follow ? "Athletics" : "Nature");
  const [expert, setRank] = useState(2);
  const [full, fast] = useState(tracker && survival >= 3);
  const [compass, carry] = useState(
    s.items.some((x) => /compass/i.test(x.label)),
  );
  const [spell, setSpell] = useState("");
  const [complex, tire] = useState(false);
  const [speed, setSpeed] = useState(String(stats(s, "Speed").total ?? ""));
  const [party, cap] = useState("");
  const [terrain, setTerrain] = useState(0);
  const [care, setCare] = useState(150);
  const [lowest, limit] = useState(String(constitution(s) ?? ""));
  const [time, duration] = useState(
    direction ? "1" : haste || stationary ? "10" : "60",
  );
  const [temperature, temp] = useState(0);
  const [rain, raining] = useState(false);
  const [soaked, wet] = useState(false);
  const [coldGear, protect] = useState(false);
  const [diceCount, count] = useState(0);
  const [manual, enter] = useState("");
  const [frequency, change] = useState(
    track || direction || follow ? "Roll now" : "GM handles checks",
  );
  const rollCheck = frequency === "Roll now";
  const check =
    follow || investigating
      ? skill
      : activity === "Avoid Notice"
        ? "Stealth"
        : activity === "Travel"
          ? "Athletics"
          : "Survival";
  const penalty = tracker && full && survival < 3 ? 5 : 0;
  const info = direction
    ? directionCheck(s, compass)
    : follow
      ? followExpert(s, skill, expert)
      : checkInfo(s, check);
  const roll = useD20(
    info.total === null ? null : info.total - penalty,
    direction ? "15" : "",
    activity + check,
    check,
  );
  const expeditious = search && hasFeat(s, "Expeditious Search");
  const multiplier = expeditious
    ? defenses(s).find((x) => x.name === "Perception")?.rank === 4
      ? 4
      : 2
    : 1;
  const pace = travelPace(
    +speed,
    activity,
    terrain,
    Math.min(
      party ? +party : Infinity,
      scanning && care ? care * multiplier : Infinity,
    ),
    full,
  );
  const minutes = +time;
  const distance =
    format((pace.hour * minutes) / 60) +
    " miles · " +
    format(pace.feet * minutes) +
    " ft at local scale";
  const trip: Journey = {
    kind: "journey",
    activity,
    minutes,
    temperature,
    rain,
    soaked,
    coldGear,
    hustleLimit: haste
      ? hustleLimit(Math.min(+lowest, constitution(s) ?? Infinity))
      : undefined,
    detail: [
      moving ? distance : "",
      repeating ? spell : "",
      follow ? check + " · " + ranks[expert] + " leader" : "",
      investigating ? skill : "",
      cover && info.total !== null ? "Survival DC " + (10 + info.total) : "",
      rollCheck ? roll.grade : "",
    ]
      .filter(Boolean)
      .join(" · "),
  };
  const {
    blocked,
    minutes: total,
    risk,
    hits,
    carried,
    partial,
    fatigue,
    hustle,
  } = journeyInfo(s, trip);
  const [low, high] = environmentalDice[risk.severity];
  const dice = diceCount >= low && diceCount <= high ? diceCount : low;
  const formula = Math.max(1, hits) * dice + "d6";
  const damage = useDice(formula);
  const sums = manual.trim()
    ? manual
        .trim()
        .split(/[\s,]+/)
        .map((x) => (/^\d+$/.test(x) ? Number(x) : NaN))
    : Array.from(
        { length: Math.min(8, hits) },
        (_, i) =>
          damage.value?.faces
            .slice(i * dice, (i + 1) * dice)
            .reduce((a, b) => a + b, 0) ?? NaN,
      );
  const rolled =
    hits > 0 &&
    sums.length === hits &&
    sums.every((x) => Number.isInteger(x) && x >= 0 && x <= 99999);
  const amounts = rolled ? exposureAmounts(s, risk, carried, sums) : [];
  const needsCheck =
    rollCheck && (!roll.ready || ((track || direction) && !roll.grade));
  const failed =
    track && rollCheck && roll.grade?.toLowerCase().includes("failure");
  const reason =
    blocked ||
    (activity === "Defend" && !selfEffect(s, "Raise a Shield")
      ? "Equip an intact shield in Inventory to Defend."
      : (track || cover) && s.progress && !survival
        ? "Train in Survival to use this activity."
        : track && minutes > 60 && !(tracker && survival === 4)
          ? "Track for up to 60 minutes per check."
          : hits > 8
            ? "Split this trip into legs of up to " +
              Math.floor(
                8 * risk.interval + risk.protectedSeconds / 60 - carried,
              ) +
              " minutes to review each hit."
            : "");
  const submit = !!(
    minutes &&
    !needsCheck &&
    !reason &&
    (!hits || rolled || failed)
  );
  const effects = travelEffects(s, activity, minutes);
  const elapsedText = (seconds: number) =>
    Math.floor(seconds / 60) +
    " min" +
    (seconds % 60 ? " " + (seconds % 60) + " sec" : "");
  const weather = (
    <>
      <label>
        Temperature
        <Select
          value={temperature}
          onChange={(e) => {
            temp(+e.target.value);
            enter("");
            count(0);
          }}
        >
          {temperatures.map((x, i) => (
            <option value={i - 4} key={x}>
              {x}
            </option>
          ))}
        </Select>
      </label>
      <small>
        Use the GM’s category. In high humidity, heat may start at 80°F instead
        of 95°F.
      </small>
      {armor && (
        <small>
          Wearing {armor.label} · Confirm any adjustment for clothing or armor
          with the GM before choosing the category.
        </small>
      )}
      {forge && (
        <small>
          Forge Dwarf · Choose heat one step milder than the surroundings. Fire
          resistance applies automatically to each hit. Enter the damage before
          resistance.
        </small>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={rain}
          onChange={(e) => raining(e.target.checked)}
        />{" "}
        Rain or snow heavier than light
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={soaked}
          onChange={(e) => wet(e.target.checked)}
        />{" "}
        Soaked · one category colder
      </label>
      <label className="row">
        <input
          type="checkbox"
          checked={coldGear}
          onChange={(e) => protect(e.target.checked)}
        />{" "}
        Protective clothing against severe or extreme cold
      </label>
      <small>
        {risk.name} · Travel fatigue at {risk.fatigue / 60} hours.{" "}
        {risk.interval
          ? risk.severity +
            " " +
            risk.type +
            " damage every " +
            risk.interval +
            " min."
          : "No temperature damage."}
      </small>
    </>
  );
  return (
    <form
      className="threat"
      onSubmit={(e) => {
        e.preventDefault();
        if (!submit) return;
        const ops: Op[] = [];
        if (rollCheck) ops.push(roll.op(activity + " · " + check));
        if (!failed) {
          ops.push(trip, ...effects);
          if (complex && !fatigue && !active(s, "Fatigued"))
            ops.push({
              kind: "condition",
              label: "Fatigued",
              value: 1,
              seconds: 0,
            });
          if (hits) {
            if (!manual.trim()) ops.push(...damage.ops(risk.name));
            amounts.forEach((amount) => {
              if (amount)
                ops.push({
                  kind: "damage",
                  amount,
                  types: [risk.type],
                  attackTypes: [],
                });
            });
          }
        }
        run(ops);
      }}
    >
      <div className="pair">
        {moving && (
          <label>
            Speed in feet
            <input
              type="number"
              min={1}
              max={9999}
              required
              value={speed}
              onChange={(e) => setSpeed(e.target.value)}
            />
          </label>
        )}
        <label>
          Minutes
          <input
            type="number"
            min={1}
            max={1440}
            required
            value={time}
            onChange={(e) => duration(e.target.value)}
          />
        </label>
      </div>
      {moving && (
        <div className="pair">
          <label>
            Terrain
            <Select
              value={terrain}
              onChange={(e) => setTerrain(+e.target.value)}
            >
              <option value={0}>Clear</option>
              <option value={1}>Difficult · ½</option>
              <option value={2}>Greater difficult · ⅓</option>
            </Select>
          </label>
          <label>
            Party cap in ft/min
            <input
              type="number"
              placeholder="Optional"
              min={1}
              max={99999}
              value={party}
              onChange={(e) => cap(e.target.value)}
            />
          </label>
        </div>
      )}
      {scanning && (
        <>
          <label>
            Detection pace
            <Select value={care} onChange={(e) => setCare(+e.target.value)}>
              <option value={150}>
                Before entry · {150 * multiplier} ft/min
              </option>
              <option value={300}>Thorough · {300 * multiplier} ft/min</option>
              <option value={0}>Half speed · might overlook details</option>
            </Select>
          </label>
          <small>
            {expeditious && "Expeditious Search. "}
            {search
              ? "GM rolls secret Perception to Seek. Stop for a detailed room search."
              : "Cast detect magic repeatedly. Confirm spell access."}
          </small>
        </>
      )}
      {haste && (
        <>
          <label>
            Lowest Constitution modifier
            <input
              type="number"
              min={-5}
              max={constitution(s) ?? 20}
              required
              value={lowest}
              onChange={(e) => limit(e.target.value)}
            />
          </label>
          <small>
            Double pace · {hustle} of {trip.hustleLimit} consecutive minutes.
            Include everyone traveling with you.
          </small>
        </>
      )}
      {activity === "Scout" && (
        <small>
          +1 circumstance to your next initiative. Remind the party to apply it
          too.
        </small>
      )}
      {activity === "Defend" && (
        <small>
          Raise your shield before the first turn. Start the encounter when your
          turn begins.
        </small>
      )}
      {activity === "Avoid Notice" && (
        <small>
          Use Stealth for initiative and compare the same total with the
          opposition’s Perception DCs.
        </small>
      )}
      {repeating && (
        <>
          <label>
            Spell to repeat
            <input
              required
              maxLength={100}
              value={spell}
              onChange={(e) => setSpell(e.target.value)}
            />
          </label>
          <small>
            Usually a cantrip that takes up to two actions. Record any limited
            casts and effects separately.
          </small>
          <label className="row">
            <input
              type="checkbox"
              checked={complex}
              onChange={(e) => tire(e.target.checked)}
            />{" "}
            GM applies fatigue for complex casting
          </label>
        </>
      )}
      {(follow || investigating) && (
        <label>
          {follow ? "Skill to follow" : "Recall Knowledge skill"}
          <Select
            value={skill}
            onChange={(e) => {
              choose(e.target.value);
              roll.changeFace("");
            }}
          >
            {skillOptions.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {investigating && (
        <small>
          GM rolls secret Recall Knowledge with a relevant skill. Give them{" "}
          {skill} {info.total === null ? "from your sheet" : plus(info.total)}.
        </small>
      )}
      {follow && (
        <>
          <label>
            Willing leader’s rank
            <Select value={expert} onChange={(e) => setRank(+e.target.value)}>
              {ranks.slice(2).map((x, i) => (
                <option value={i + 2} key={x}>
                  {x} · +{i + 2}
                </option>
              ))}
            </Select>
          </label>
          <label className="row">
            <input
              type="checkbox"
              checked={full}
              onChange={(e) => fast(e.target.checked)}
            />{" "}
            Their tactic allows full travel speed
          </label>
        </>
      )}
      {track && (
        <small>
          Check at the start, {tracker && survival === 4 ? "" : "every hour, "}
          and when the trail changes.
        </small>
      )}
      {tracker && (
        <label className="row">
          <input
            type="checkbox"
            checked={full}
            onChange={(e) => fast(e.target.checked)}
          />{" "}
          Experienced Tracker · full speed
          {survival < 3 ? " with −5 to Survival" : ""}
        </label>
      )}
      {cover && (
        <small>
          Trackers face the higher of the trail DC and your Survival DC
          {info.total !== null ? " " + (10 + info.total) : ""}.
        </small>
      )}
      {direction && (
        <>
          <label className="row">
            <input
              type="checkbox"
              checked={compass}
              onChange={(e) => carry(e.target.checked)}
            />{" "}
            Compass available
          </label>
          <small>
            Usually once a day. The GM sets time and DC. No compass gives a −2
            item penalty.
          </small>
        </>
      )}
      {[
        "Avoid Notice",
        "Follow the Expert",
        "Track",
        "Travel",
        "Sense Direction",
      ].includes(activity) && (
        <label>
          {activity === "Travel"
            ? "Hourly Athletics for swimming or climbing"
            : check + " check"}
          <Select value={frequency} onChange={(e) => change(e.target.value)}>
            <option>GM handles checks</option>
            <option>Roll now</option>
          </Select>
        </label>
      )}
      {rollCheck && (
        <D20
          roll={roll}
          title={check}
          explanation={
            info.explanation + (penalty ? " · Full-speed tracking −5" : "")
          }
          report="check"
        />
      )}
      {direction && roll.grade && (
        <small>
          {roll.grade === "Critical success"
            ? "Identify directions precisely."
            : roll.grade === "Success"
              ? "Stay oriented."
              : "Ask the GM which way you believe you’re going."}
        </small>
      )}
      {moving && (
        <details className="adjust">
          <summary>Weather and exposure</summary>
          <div>{weather}</div>
        </details>
      )}
      {stationary && weather}
      {!!risk.interval && !failed && (
        <div className="actionbrief">
          <b>
            {hits} {risk.type} damage roll{hits === 1 ? "" : "s"}
          </b>
          <small>
            {risk.protectedSeconds > 0
              ? elapsedText(risk.protectedSeconds) + " protected"
              : elapsedText(Math.round(carried * 60)) + " carried in"}
            {" · "}
            {elapsedText(Math.round(partial * 60))} toward the next hit
          </small>
          {hits > 0 && hits <= 8 && (
            <>
              <div className="row">
                <label className="grow">
                  GM damage per hit
                  <Select value={dice} onChange={(e) => count(+e.target.value)}>
                    {Array.from({ length: high - low + 1 }, (_, i) => (
                      <option key={i} value={low + i}>
                        {low + i}d6
                      </option>
                    ))}
                  </Select>
                </label>
                <button
                  type="button"
                  onClick={() => {
                    enter("");
                    damage.generate();
                  }}
                >
                  {damage.value ? "Reroll" : "Roll"}
                </button>
              </div>
              <label>
                Or enter raw totals in order
                <input
                  value={manual}
                  maxLength={80}
                  placeholder={hits > 1 ? "Example 4, 3" : "Physical total"}
                  onChange={(e) => enter(e.target.value)}
                />
              </label>
              {rolled && (
                <small>
                  {sums.join(", ")} → {amounts.join(", ")} after defenses ·{" "}
                  {amounts.reduce((a, b) => a + b, 0)} damage
                </small>
              )}
            </>
          )}
        </div>
      )}
      {failed ? (
        <div className="resolution">
          Trail lost. Try again after{" "}
          {roll.grade === "Critical failure" ? "24 hours" : "1 hour"}. Record
          only the failed check.
        </div>
      ) : (
        <div className="resolution">
          {moving && (
            <>
              <b>{distance}</b>
              <small>
                {format(pace.feet)} ft/min · {format(pace.hour)} mph
                {!haste && " · " + format(pace.day) + " miles per 8 h"}
              </small>
              <small>
                {total} min of travel since waking · fatigue at {risk.fatigue}{" "}
                min
              </small>
            </>
          )}
          <small>
            Advance {minutes} min{fatigue || complex ? " · Fatigued" : ""}
          </small>
        </div>
      )}
      {reason && <small role="alert">{reason}</small>}
      <Footer title="Review" disabled={!submit} />
    </form>
  );
}
