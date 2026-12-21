import { useState } from "react";
import {
  rituals,
  profile,
  levelBased,
  recipe,
} from "../../packages/content/rituals.ts";
import { degrees, die, type Degree } from "../../packages/domain/dice.ts";
import { ritualCheck, type Attempt } from "../../packages/domain/rituals.ts";
import { taskDC } from "../../packages/domain/downtime.ts";
import { currentSkillRank } from "../../packages/domain/health.ts";
import { ranks } from "../../packages/content/creation.ts";
import { plus } from "../../packages/domain/model.ts";
import { Select } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";

export function Rituals() {
  const {
    v: { state: s },
  } = useApp();
  const [id, pick] = useState(s.rituals?.[0] ?? 107);
  return (
    <>
      <label>
        Ritual
        <Select value={id} onChange={(e) => pick(+e.target.value)}>
          {rituals.map((x) => (
            <option key={x.id} value={x.id}>
              {x.name} · Rank {x.rank}
              {s.rituals?.includes(x.id) ? " · Known" : ""}
            </option>
          ))}
        </Select>
      </label>
      <Ritual key={id} id={id} />
    </>
  );
}
function Ritual({ id }: { id: number }) {
  const {
      run,
      v: { state: s },
    } = useApp(),
    r = profile(id);
  const known = s.rituals?.includes(id);
  const [rank, choose] = useState(r.rank),
    [role, setRole] = useState(
      !s.hp && id === 123 ? "Receive" : known ? "Primary" : "Learn",
    ),
    [skill, setSkill] = useState(r.skills[0]),
    [critical, setCritical] = useState(false);
  const receive = role === "Receive";
  return (
    <>
      <label>
        Your role
        <Select value={role} onChange={(e) => setRole(e.target.value)}>
          {known ? (
            <option>Primary</option>
          ) : (
            <option value="Learn">Learn this ritual</option>
          )}
          {r.count > 0 && <option>Secondary</option>}
          {id === 123 && !s.hp && (
            <option value="Receive">Return to life</option>
          )}
          {known && <option value="Forget">Remove from known rituals</option>}
        </Select>
      </label>
      <small>
        <a
          href={"https://2e.aonprd.com/Rituals.aspx?ID=" + id}
          target="_blank"
          rel="noreferrer"
        >
          {r.name} · Player Core{id >= 144 ? " 2" : ""} ↗
        </a>{" "}
        · {r.skills.join(" or ")}
        {r.training ? " · " + ranks[r.training] : ""} · {r.count} secondary
        caster{r.count === 1 ? "" : "s"} at base rank
      </small>
      {role === "Learn" || role === "Forget" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            run({ kind: "learnRitual", id, forget: role === "Forget" });
          }}
        >
          <div className="actionbrief">
            {known
              ? "This removes the ritual from this character’s known list."
              : "Confirm access with the GM. Learning a ritual uses no spell slot or repertoire space. You can assist without learning it."}
          </div>
          <Footer title={known ? "Review removal" : "Review learning"} />
        </form>
      ) : (
        <>
          <div className="pair">
            <label>
              Ritual rank
              <Select value={rank} onChange={(e) => choose(+e.target.value)}>
                {Array.from({ length: 11 - r.rank }, (_, i) => (
                  <option key={i}>{r.rank + i}</option>
                ))}
              </Select>
            </label>
            {!receive && (
              <label>
                Primary skill
                <Select
                  value={skill}
                  onChange={(e) => setSkill(e.target.value)}
                >
                  {r.skills.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </Select>
              </label>
            )}
          </div>
          {receive ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run({ kind: "revive", rank, critical });
              }}
            >
              <p>
                Only after the GM confirms death and a successful return. Keep
                any long-term debilities.
              </p>
              <label>
                Ritual outcome
                <Select
                  value={critical ? "Critical success" : "Success"}
                  onChange={(e) =>
                    setCritical(e.target.value === "Critical success")
                  }
                >
                  <option>Success</option>
                  <option>Critical success</option>
                </Select>
              </label>
              <div className="actionbrief">
                {critical
                  ? r.outcomes[3]
                  : "Return at 1 HP. Empty all resource pools and expend prepared spells." +
                    (rank < 9
                      ? " Clumsy, drained and enfeebled 1 last one week."
                      : "")}
              </div>
              <Footer title="Review" />
            </form>
          ) : (
            <Perform
              key={[id, skill, rank, role].join("/")}
              id={id}
              rank={rank}
              skill={skill}
              secondary={role === "Secondary"}
            />
          )}
        </>
      )}
    </>
  );
}
function Perform({
  id,
  rank,
  skill,
  secondary,
}: Pick<Attempt, "id" | "rank" | "skill"> & { secondary: boolean }) {
  const {
    run,
    v: { state: s },
  } = useApp();
  const [target, change] = useState(
      String(id === 149 ? 2 : id === 144 ? s.build.level : 1),
    ),
    [companions, setCompanions] = useState<number[]>([]),
    [face, roll] = useState(""),
    [pay, charge] = useState(false),
    [retry, again] = useState(false),
    [advance, tick] = useState(false),
    [modifier, adjust] = useState(""),
    [proficiency, train] = useState(""),
    [dc, setDC] = useState(""),
    [results, record] = useState<string[]>([]),
    [assist, choose] = useState(""),
    [destination, locate] = useState(""),
    [unwilling, refuse] = useState(false);
  const r = recipe(
    id,
    rank,
    skill,
    id === 149 ? Math.min(20, Math.max(2, Math.trunc(+target))) : 1,
    retry,
  );
  const assistants = r.assists.flatMap((list) =>
    list.flatMap((x) =>
      x === "Lore" || x === "Planar Lore" || x === "Alcohol Lore"
        ? [
            ...new Set([
              ...Object.keys(s.progress?.skills ?? {}).filter((k) =>
                k.endsWith(" Lore"),
              ),
              x,
            ]),
          ]
        : [x],
    ),
  );
  const helper = secondary ? assist || assistants[0] : undefined;
  const check = helper ?? skill;
  const standard = taskDC(
    "level",
    2 * rank,
    secondary ? 0 : 5,
    s.progress?.origin?.withoutLevel,
  );
  const options: Attempt = {
    kind: "ritual",
    id,
    rank,
    skill,
    assist: helper,
    face: +face || 1,
    target: +target,
    companions: id === 144 ? companions : undefined,
    retry,
    advance,
    pay,
    unwilling,
    results: secondary
      ? []
      : r.assists.map((_, i) => (results[i] || "Success") as Degree),
    dc: dc ? +dc : undefined,
    modifier: modifier ? +modifier : undefined,
    proficiency: proficiency ? +proficiency : undefined,
    destination: destination ? +destination : undefined,
  };
  const complete = secondary || r.assists.every((_, i) => results[i]);
  let view: ReturnType<typeof ritualCheck> | undefined,
    error = "";
  try {
    view = ritualCheck(s, options);
  } catch (e) {
    error = (e as Error).message;
  }
  const ready =
    !!view &&
    complete &&
    !!target &&
    !!face &&
    Number.isInteger(+face) &&
    +face >= 1 &&
    +face <= 20;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (ready) run(options);
      }}
    >
      <div className="actionbrief">
        <b>
          {r.hours >= 24
            ? r.hours / 8 + " days · 8 hours each"
            : r.hours + " hour" + (r.hours === 1 ? "" : "s")}{" "}
          · {r.count} secondary caster{r.count === 1 ? "" : "s"}
        </b>
        {r.hint}
        {r.count > 0 && (
          <small>
            Each secondary check needs a different caster. All helpers
            participate throughout.
          </small>
        )}
      </div>
      {secondary && (
        <label>
          Your check
          <Select
            value={helper}
            onChange={(e) => {
              choose(e.target.value);
              roll("");
              adjust("");
            }}
          >
            {assistants.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
      )}
      {!secondary && (levelBased.includes(id) || id === 124) && (
        <label>
          {id === 124 ? "Stored spell rank" : "Target level"}
          <input
            type="number"
            min={id === 124 ? 1 : -1}
            max={id === 124 ? 10 : r.limit}
            value={target}
            onChange={(e) => change(e.target.value)}
            required
          />
        </label>
      )}
      {id === 149 && (
        <label>
          Bonded participants
          <input
            type="number"
            min="2"
            max="20"
            value={target}
            onChange={(e) => change(e.target.value)}
            required
          />
        </label>
      )}
      {id === 144 && !secondary && (
        <>
          {companions.map((level, i) => (
            <label key={i}>
              Traveler {i + 2} level
              <input
                required
                type="number"
                min="-1"
                max="20"
                value={level}
                onChange={(e) =>
                  setCompanions(
                    companions.map((n, j) => (i === j ? +e.target.value : n)),
                  )
                }
              />
            </label>
          ))}
          <div className="pair">
            {companions.length < 5 && (
              <button
                type="button"
                onClick={() => setCompanions([...companions, s.build.level])}
              >
                Add traveler
              </button>
            )}
            {companions.length > 0 && (
              <button
                type="button"
                onClick={() => setCompanions(companions.slice(0, -1))}
              >
                Remove traveler
              </button>
            )}
          </div>
        </>
      )}
      {id === 108 && (
        <label className="row">
          <input
            type="checkbox"
            checked={retry}
            onChange={(e) => again(e.target.checked)}
          />
          Retry after failure for the same offense
        </label>
      )}
      {!secondary && r.count > 0 && (
        <>
          <b>
            Secondary results · DC{" "}
            {taskDC("level", 2 * rank, 0, s.progress?.origin?.withoutLevel)}
          </b>
          {r.assists.map((list, i) => (
            <label key={i}>
              {list.join(" or ")} result
              <Select
                required
                value={results[i] ?? ""}
                onChange={(e) => {
                  const a = results.slice();
                  a[i] = e.target.value;
                  record(a);
                }}
              >
                <option value="">Choose result</option>
                {degrees.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          ))}
          {(id === 119 || id === 155) && (
            <label>
              Helper at destination
              <Select
                value={destination}
                onChange={(e) => locate(e.target.value)}
              >
                <option value="">None</option>
                {r.assists.map((list, i) => (
                  <option value={i} key={i} disabled={id === 155 && i === 0}>
                    {list.join(" or ")}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </>
      )}
      {!s.progress && !secondary && (
        <label>
          Proficiency
          <Select
            required
            value={proficiency}
            onChange={(e) => train(e.target.value)}
          >
            <option value="">Select rank</option>
            {ranks.map((x, i) => (
              <option key={i} value={i}>
                {x}
              </option>
            ))}
          </Select>
        </label>
      )}
      <div className="rollbox">
        <b>
          {check}
          {s.progress ? " · " + ranks[currentSkillRank(s, check)] : ""}
          {view && complete ? " " + plus(view.modifier) : ""} · DC{" "}
          {dc || standard}
        </b>
        <small>
          Only modifiers active throughout casting apply. No fortune or
          misfortune rolls.
        </small>
        {!secondary && complete && view && (
          <small>
            Base {plus(view.base)} · Circumstance {plus(view.bonus)}{" "}
            {view.penalty || ""}
            {view.step ? " · Lower result by " + view.step : ""}
          </small>
        )}
        <div className="pair">
          <label>
            d20 face
            <input
              type="number"
              value={face}
              onChange={(e) => roll(e.target.value)}
              min={1}
              max={20}
              required
            />
          </label>
          <button type="button" onClick={() => roll(String(die(20)))}>
            Roll d20
          </button>
        </div>
        <details className="adjust" open={!s.progress || undefined}>
          <summary>GM adjustments</summary>
          <div>
            <label>
              Adjusted DC
              <input
                type="number"
                min={1}
                max={99999}
                placeholder={String(standard)}
                value={dc}
                onChange={(e) => setDC(e.target.value)}
              />
            </label>
            <label>
              Modifier before ritual bonuses
              <input
                type="number"
                required={!s.progress}
                value={modifier}
                onChange={(e) => adjust(e.target.value)}
              />
            </label>
          </div>
        </details>
      </div>
      {id === 123 &&
        !secondary &&
        ready &&
        view &&
        degrees.indexOf(view.grade) >= 2 && (
          <label className="row">
            <input
              type="checkbox"
              checked={unwilling}
              onChange={(e) => refuse(e.target.checked)}
            />
            Return refused · waive cost
          </label>
        )}
      {error && <small role="alert">{error}</small>}
      {view && !!view.cost && (
        <label className="row">
          <input
            type="checkbox"
            checked={pay}
            onChange={(e) => charge(e.target.checked)}
          />
          Pay {view.cost} gp from wallet · otherwise use supplied components
        </label>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={advance}
          onChange={(e) => tick(e.target.checked)}
        />
        Advance {r.hours} casting hours · rests separate
      </label>
      {ready && view && (
        <div className="resolution">
          <b>
            {view.total} · {view.grade}
          </b>{" "}
          {view.outcome}
          {view.save && <small>Ritual save DC {view.save} if required</small>}
        </div>
      )}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
