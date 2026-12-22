import { useState } from "react";
import { ranks } from "../../packages/content/creation.ts";
import { taskDC } from "../../packages/domain/downtime.ts";
import { stats } from "../../packages/domain/engine.ts";
import {
  airCapacity,
  airCheck,
  pathCost,
  hasFeat,
  movement,
  type Move,
} from "../../packages/domain/environment.ts";
import {
  aquaticCombat,
  movementCheck,
  movementEffects,
  specialSpeed,
} from "../../packages/domain/travel.ts";
import {
  incomingCheck,
  resolveSave,
  saveBenefit,
} from "../../packages/domain/play.ts";
import { type Op } from "../../packages/domain/model.ts";
import { active, unavailable } from "../../packages/domain/turn.ts";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";

export function Movement() {
  const [action, change] = useState<Move>("Stride");
  return (
    <>
      <label>
        Move action
        <Select value={action} onChange={(e) => change(e.target.value as Move)}>
          {["Stride", "Step", "Climb", "Swim", "Fly", "Burrow", "Crawl"].map(
            (x) => (
              <option key={x}>{x}</option>
            ),
          )}
        </Select>
      </label>
      <MoveForm key={action} action={action} />
    </>
  );
}

export function MoveForm({ action }: { action: Move }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const swim = action === "Swim";
  const climb = action === "Climb";
  const athletics = swim || climb;
  const fly = action === "Fly";
  const other = fly || action === "Burrow";
  const quick = athletics && hasFeat(s, "Quick " + action);
  const legendary = quick && s.progress?.skills.Athletics === 4;
  const [land, speed] = useState(String(stats(s, "Speed").total ?? ""));
  const [special, override] = useState(String(specialSpeed(s, action) ?? ""));
  const [task, select] = useState("1");
  const [tryRoll, attempt] = useState(false);
  const [ground, start] = useState(!active(s, "Climbing"));
  const [finish, end] = useState(false);
  const blind = s.build.edition === "Remaster" && !!active(s, "Blinded");
  const [terrain, rough] = useState(blind ? 1 : 0);
  const [vertical, rise] = useState(false);
  const [wind, blow] = useState("");
  const [ignore, skip] = useState(
    (action === "Step" && hasFeat(s, "Feather Step")) ||
      (swim && (hasFeat(s, "Fishblooded") || hasFeat(s, "Skilled Swimmer"))),
  );
  const [squares, move] = useState("");
  const [diagonals, diagonal] = useState("0");
  const [part, partial] = useState("");
  const [greaterPart, setGreaterPart] = useState("");
  const [water, enter] = useState(false);
  const waterActive = active(s, "Aquatic combat");
  const rankDC = (n: number) =>
    String(taskDC("simple", n, 0, s.progress?.origin?.withoutLevel));
  const info = movementCheck(s, action, +special);
  const roll = useD20(info.total, rankDC(1), action, "Athletics");
  const rolling = athletics && task !== "auto" && (!+special || tryRoll);
  const assisted =
    climb &&
    hasFeat(s, "Gecko’s Grip") &&
    (s.progress?.origin?.heritage ?? s.progress?.heritage) !==
      "Cliffscale Lizardfolk";
  const grade = rolling
    ? assisted && roll.grade === "Success"
      ? "Critical success"
      : roll.grade
    : task === "auto"
      ? "Critical success"
      : "Success";
  const failed = grade === "Failure" || grade === "Critical failure";
  const critical = grade === "Critical failure";
  const base = grade ? movement(action, +land, grade, +special) : 0;
  const allowance =
    quick && !failed && grade && !+special
      ? Math.min(+land, base + (grade === "Critical success" ? 10 : 5))
      : base;
  const double = fly && (wind === "Down" || wind === "With");
  const worst = Math.max(
    terrain,
    Number(vertical) + Number(wind === "Against"),
  );
  const difficulty = Math.max(0, worst - Number(ignore));
  const straight =
    Math.floor(allowance / (5 * (1 + difficulty))) * (double ? 2 : 1);
  const n = failed ? 0 : squares === "" ? straight : +squares;
  const d = failed ? 0 : +diagonals;
  const difficult =
    !difficulty || failed
      ? 0
      : vertical || wind === "Against" || part === ""
        ? n
        : +part;
  const previous = s.turn?.diagonals ?? 0;
  const greater =
    worst !== 2 || failed
      ? 0
      : vertical || wind === "Against" || greaterPart === ""
        ? difficult
        : +greaterPart;
  const normal = pathCost(n, d, previous, difficult - greater, greater, ignore);
  const cost = double ? Math.ceil(normal / 10) * 5 : normal;
  const effectOps = grade
    ? movementEffects(s, action, grade, +special, ground)
    : [];
  const onTop = climb && finish && grade && !failed;
  const onWall = active(s, "Climbing");
  const blocked =
    unavailable(s, 1, action) ||
    (["Grabbed", "Restrained", "Immobilized", "Paralyzed"].some((x) =>
      active(s, x),
    )
      ? "You cannot move while immobilized."
      : active(s, "Prone") && action !== "Crawl"
        ? "Stand before moving or use Crawl."
        : action === "Crawl" && !active(s, "Prone")
          ? "Crawl requires being prone."
          : action === "Step" && +land < 10
            ? "Step needs at least 10 feet of Speed."
            : action === "Step" && difficulty
              ? "You cannot Step into difficult terrain."
              : other && !(+special > 0)
                ? "Enter your " + action.toLowerCase() + " Speed."
                : !failed && grade && n < 1 && !fly && !swim
                  ? "No full square fits this path."
                  : cost > allowance
                    ? "This path costs more than the available movement."
                    : d > n || difficult > n || greater > difficult
                      ? "Check the number of squares."
                      : "");
  const samples = swim
    ? ["Still water", "River", "Swift current", "Storm waves", "Whirlpool"]
    : ["Ladder", "Rope", "Small footholds", "Rock face", "Smooth wall"];
  return (
    <form
      className="threat"
      onSubmit={(e) => {
        e.preventDefault();
        if (blocked || !grade) return;
        const ops: Op[] = [
          {
            kind: "activity",
            label: action,
            cost: 1,
            diagonals: d || undefined,
            detail: [
              athletics ? grade : "",
              n * 5 + " ft · " + cost + " of " + allowance + " ft spent",
              climb && critical
                ? ground
                  ? "Land prone"
                  : "Fall · resolve height separately"
                : "",
            ]
              .filter(Boolean)
              .join(" · "),
          },
        ];
        if (rolling) ops.push(roll.op(action + " · Athletics"));
        if (onTop) {
          if (onWall)
            ops.push({
              kind: "condition",
              label: "Climbing",
              value: 0,
              seconds: 0,
            });
        } else ops.push(...effectOps);
        if (swim && water && !waterActive)
          ops.push(aquaticCombat(s, !!+special));
        run(ops);
      }}
    >
      <div className="pair">
        {!other && action !== "Crawl" && (
          <label>
            Land Speed
            <input
              type="number"
              required
              min={0}
              max={9999}
              value={land}
              onChange={(e) => speed(e.target.value)}
            />
          </label>
        )}
        {(athletics || other) && (
          <label>
            {action} Speed
            <input
              type="number"
              min={1}
              max={9999}
              required={other}
              placeholder="If any"
              value={special}
              onChange={(e) => override(e.target.value)}
            />
          </label>
        )}
      </div>
      {quick && (
        <small>
          Quick {action} ·{" "}
          {legendary
            ? "Special Speed equal to land Speed."
            : "Extra 5 ft on success or 10 ft on critical success, capped at land Speed."}
        </small>
      )}
      {athletics && (
        <>
          {+special > 0 && (
            <label className="row">
              <input
                type="checkbox"
                checked={tryRoll}
                onChange={(e) => {
                  attempt(e.target.checked);
                  select("1");
                  roll.setDC(rankDC(1));
                }}
              />{" "}
              Roll despite automatic success · +4 circumstance
            </label>
          )}
          {(!+special || tryRoll) && (
            <label>
              {swim ? "Water conditions" : "Climbing surface"}
              <Select
                value={task}
                onChange={(e) => {
                  select(e.target.value);
                  roll.changeFace("");
                  if (e.target.value !== "auto")
                    roll.setDC(rankDC(+e.target.value));
                }}
              >
                <option value="auto">
                  {swim ? "Calm" : "Trivial"} · GM grants critical success
                </option>
                {samples.map((x, i) => (
                  <option key={i} value={i}>
                    {x} · {ranks[i]} DC {rankDC(i)}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {rolling && (
            <D20
              title="Athletics"
              roll={roll}
              dcLabel={action + " DC"}
              explanation={info.explanation}
              report="check"
            />
          )}
        </>
      )}
      {climb && (
        <>
          <small>
            {assisted && "Gecko’s Grip upgrades a successful roll. "}
            {hasFeat(s, "Combat Climber") || assisted
              ? "Combat Climber · keep one hand and both legs free."
              : "Keep both hands free." +
                (!+special ? " You’re off-guard while climbing." : "")}
          </small>
          <label className="row">
            <input
              type="checkbox"
              checked={ground}
              onChange={(e) => start(e.target.checked)}
            />{" "}
            Start on solid ground
          </label>
          {!failed && (
            <label className="row">
              <input
                type="checkbox"
                checked={finish}
                onChange={(e) => end(e.target.checked)}
              />{" "}
              Reach stable ground
            </label>
          )}
        </>
      )}
      {swim && (
        <>
          <small>
            Without a successful Swim this turn, sink 10 ft or drift with the
            current at turn end unless your final action put you in the water.
          </small>
          {!waterActive && (
            <label className="row">
              <input
                type="checkbox"
                checked={water}
                onChange={(e) => enter(e.target.checked)}
              />{" "}
              Apply aquatic combat defenses
            </label>
          )}
        </>
      )}
      {fly && (
        <>
          <label>
            Flight conditions
            <Select
              value={wind}
              onChange={(e) => {
                blow(e.target.value);
                if (e.target.value === "Down") rise(false);
              }}
            >
              <option value="">Still air</option>
              <option value="With">Tailwind · double</option>
              <option value="Against">Headwind · difficult</option>
              <option value="Down">Straight down · double</option>
            </Select>
          </label>
          <small>
            Fly even to hover in place. Ending a turn airborne without flying
            means you fall.
          </small>
        </>
      )}
      {action === "Burrow" && (
        <small>
          Loose material only unless your ability allows more. Check breath and
          how you sense the way ahead.
        </small>
      )}
      {action === "Step" && (
        <small>
          Step avoids reactions triggered by movement. Use land Speed only.
        </small>
      )}
      {!failed && (
        <>
          {(swim || (fly && wind !== "Down")) && (
            <label className="row">
              <input
                type="checkbox"
                checked={vertical}
                onChange={(e) => rise(e.target.checked)}
              />{" "}
              {swim ? "Swimming vertically" : "Flying upward"} · difficult
              terrain
            </label>
          )}
          <label>
            Terrain on this path
            {blind && (
              <small>Blinded · Normal terrain counts as difficult.</small>
            )}
            <Select value={terrain} onChange={(e) => rough(+e.target.value)}>
              <option value={0}>Clear</option>
              <option value={1}>Difficult · +5 ft per square</option>
              <option value={2}>Greater difficult · +10 ft per square</option>
            </Select>
          </label>
          {(!!terrain || vertical || wind === "Against") && (
            <label className="row">
              <input
                type="checkbox"
                checked={ignore}
                onChange={(e) => skip(e.target.checked)}
              />{" "}
              Ability ignores one terrain grade
            </label>
          )}
          <div className="pair">
            <label>
              Squares moved
              <input
                type="number"
                min={fly || swim ? 0 : 1}
                max={9999}
                value={squares}
                placeholder={String(straight)}
                onChange={(e) => move(e.target.value)}
              />
            </label>
            <label>
              Of those, diagonal
              <input
                type="number"
                min={0}
                max={n}
                value={diagonals}
                onChange={(e) => diagonal(e.target.value)}
              />
            </label>
          </div>
          {!!difficulty && !vertical && wind !== "Against" && (
            <label>
              Of those, in difficult terrain
              <input
                type="number"
                min={0}
                max={n}
                value={part}
                placeholder="All"
                onChange={(e) => partial(e.target.value)}
              />
            </label>
          )}
          {worst === 2 && !vertical && wind !== "Against" && (
            <label>
              Of the difficult squares, how many are greater difficult?
              <input
                type="number"
                min={0}
                max={difficult}
                value={greaterPart}
                placeholder="All"
                onChange={(e) => setGreaterPart(e.target.value)}
              />
            </label>
          )}
          <small>
            {previous} diagonals this turn · next costs {previous % 2 ? 10 : 5}{" "}
            ft before terrain. Clear the squares field to use the straight path
            maximum.
          </small>
        </>
      )}
      {grade && (
        <div className="resolution">
          <b>
            {n * 5} ft moved · {cost} of {allowance} ft spent
          </b>
          {critical &&
            swim &&
            s.air?.rounds !== undefined &&
            s.air.rounds > 0 && <small>Lose 1 round of air.</small>}
          {critical && climb && (
            <small>
              {ground
                ? "Fall prone."
                : "Fall. Resolve Grab an Edge and falling damage separately."}
            </small>
          )}
          <small>
            1 action · {s.turn ? "turn " + s.turn.number : "no active turn"}
          </small>
        </div>
      )}
      {blocked && <small role="alert">{blocked}</small>}
      <Footer title="Review" disabled={!!blocked || !grade} />
    </form>
  );
}

export function Water() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [special, swim] = useState(!!specialSpeed(s, "Swim"));
  const inWater = !!active(s, "Aquatic combat");
  const effect = aquaticCombat(s, special);
  const marauder = hasFeat(s, "Underwater Marauder");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(
          inWater
            ? {
                kind: "condition",
                label: "Aquatic combat",
                value: 0,
                seconds: 0,
              }
            : effect,
        );
      }}
    >
      <div className="actionbrief">
        <b>{inWater ? "Leave the water" : "Fight in water"}</b>
        {!inWater && (
          <label className="row">
            <input
              type="checkbox"
              checked={special}
              onChange={(e) => swim(e.target.checked)}
            />{" "}
            I have a swim Speed
          </label>
        )}
        <small>
          Halve range increments when either combatant is underwater. Check the
          −2 circumstance penalty for bludgeoning or slashing attacks through
          water
          {marauder ? " except melee weapons with Underwater Marauder" : ""}.
        </small>
        <small>
          Underwater, fire effects fail. Resolve surviving non-fire parts with
          the GM. A swim Speed alone does not supply air.
        </small>
      </div>
      <div className="resolution">
        {inWater ? (
          "End aquatic defenses. Restore air separately when you can breathe."
        ) : (
          <>
            <b>Resistance 5 to acid and fire</b>
            <small>
              {effect.kind === "condition" && effect.adjustment
                ? "Off-guard in water · −2 circumstance to AC."
                : "No off-guard penalty from water."}
            </small>
          </>
        )}
      </div>
      <Footer title="Review" />
    </form>
  );
}

export function Breathing() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const air = s.air;
  const suffocating = air?.rounds === 0;
  type Event = Extract<Op, { kind: "breath" }>["event"];
  const [event, setEvent] = useState<Event>(
    !air
      ? "Hold"
      : suffocating
        ? s.turn?.breathSave
          ? "Restore"
          : "Save"
        : s.turn
          ? "Lose"
          : "Round",
  );
  const [amount, enter] = useState(String(air ? 1 : (airCapacity(s) ?? "")));
  const info = incomingCheck(s, "Fortitude", "", "");
  const { dc, formula } = airCheck(s);
  const roll = useD20(info.total, String(dc), "Suffocation");
  const benefit = saveBenefit(s, "Fortitude", "");
  const { outcome, factor } = resolveSave(
    "Fortitude",
    false,
    roll.grade,
    benefit,
  );
  const dice = useDice(formula);
  const failure = outcome === "Failure";
  const total = Math.floor((dice.value?.total ?? 0) * factor);
  const ready =
    event === "Save"
      ? outcome && (!failure || (dice.value && total >= 0))
      : event === "Hold" || event === "Lose"
        ? +amount > 0
        : true;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const ops: Op[] = [];
        if (event === "Save") {
          ops.push(roll.op("Suffocation · Fortitude"), {
            kind: "breath",
            event,
            grade: outcome,
          });
          if (failure) {
            ops.push(...dice.ops("Suffocation", factor));
            if (total > 0) ops.push({ kind: "damage", amount: total });
          }
        } else
          ops.push({
            kind: "breath",
            event,
            rounds: event === "Hold" || event === "Lose" ? +amount : undefined,
          });
        run(ops);
      }}
    >
      <div className="actionbrief">
        <b>
          {!air
            ? "Hold your breath"
            : suffocating
              ? "Suffocating · unconscious"
              : "Air remaining · " + air.rounds + " rounds"}
        </b>
        {!air ? (
          <small>
            Start with 5 + Constitution modifier in rounds
            {hasFeat(s, "Breath Control")
              ? ", multiplied by 25 for Breath Control"
              : ""}
            . Confirm a different allowance for special abilities.
          </small>
        ) : suffocating ? (
          <small>
            Resolve Fortitude at each turn end. The DC rises by 5 and failure
            adds another d10 each time. Healing cannot wake you until air
            returns.
          </small>
        ) : (
          <small>
            {s.turn
              ? (s.turn.manualActions ? "Next round" : "Next turn") +
                " spends 1 round, or 2 after recorded attacks or casts."
              : "Spend 1 round per turn, or 2 if you attacked or cast."}{" "}
            Critical damage marked in the sheet spends another round. Record
            other critical hits or critical failures against damaging effects
            here. Speaking, including a spoken spell, uses all air.
          </small>
        )}
      </div>
      {air && (
        <label>
          Breathing event
          <Select
            value={event}
            onChange={(e) => setEvent(e.target.value as Event)}
          >
            {suffocating ? (
              !s.turn?.breathSave && (
                <option value="Save">End-of-turn Fortitude save</option>
              )
            ) : (
              <>
                {!s.turn && (
                  <>
                    <option value="Round">End a quiet turn · −1</option>
                    <option value="Exert">
                      End a turn with attack or silent cast · −2
                    </option>
                  </>
                )}
                <option value="Lose">Extra air loss</option>
                <option value="Speak">
                  Speak or cast aloud · lose all air
                </option>
              </>
            )}
            <option value="Restore">Restore access to air</option>
          </Select>
        </label>
      )}
      {(event === "Hold" || event === "Lose") && (
        <label>
          {event === "Hold" ? "Rounds of air" : "Rounds to lose"}
          <input
            type="number"
            min={1}
            max={air?.rounds ?? 99999}
            required
            value={amount}
            onChange={(e) => enter(e.target.value)}
          />
        </label>
      )}
      {event === "Save" && (
        <>
          <D20
            roll={roll}
            title="Fortitude"
            fixedDC
            explanation={info.explanation}
          />
          {failure && (
            <Dice
              dice={dice}
              factor={factor}
              title="Damage from suffocation"
              preset
            />
          )}
          {outcome && (
            <div className="resolution">
              <b>{outcome}</b>
              <small>
                {outcome === "Critical failure"
                  ? "Immediate death. Check exceptions with the GM."
                  : failure
                    ? formula + " damage."
                    : "No damage this turn."}
              </small>
            </div>
          )}
        </>
      )}
      {event === "Restore" && (
        <small>
          Remove the air counter. Wake from suffocation above 0 HP. You remain
          prone until you stand.
        </small>
      )}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
