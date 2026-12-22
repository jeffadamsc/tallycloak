import { GripAction } from "./grip.tsx";
import { carried } from "../../packages/domain/economy.ts";
import { pendingSave } from "../../packages/domain/repeat-saves.ts";
import { stockByName } from "../../packages/content/gear.ts";
import { effectiveRank } from "../../packages/domain/spells.ts";
import { limitText, featCosts } from "../../packages/domain/feat-rules.ts";
import { Select } from "./dropdown.tsx";
import { strikes, ammoOptions } from "../../packages/domain/strikes.ts";
import { ranks } from "../../packages/content/creation.ts";
import { useState } from "react";
import { plus } from "../../packages/domain/model.ts";
import {
  actionList,
  actionType,
  checks,
  checkInfo,
  castingInfo,
} from "../../packages/domain/play.ts";
import {
  costText,
  extraReactions,
  actionCost,
  unavailable,
} from "../../packages/domain/turn.ts";
import {
  spellGuide,
  healingDice,
  featureActions,
} from "../../packages/content/guidance.ts";
import { expendable } from "../../packages/domain/market.ts";
import { Card, useApp, Button } from "./shared.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { spellStatus, itemStatus } from "./use-action.tsx";

function Entry({
  icon,
  title,
  detail,
  action,
  cost,
  muted,
  click,
}: {
  icon: IconName;
  title: string;
  detail: string;
  action: string;
  cost?: string;
  muted?: boolean;
  click: () => void;
}) {
  return (
    <button
      className={"playentry" + (muted ? " depleted" : "")}
      aria-label={action + " " + title}
      onClick={click}
    >
      <span className={"tile " + icon}>
        <Icon name={icon} size={18} />
      </span>
      <span className="grow">
        <b>{title}</b>
        <small>{detail}</small>
      </span>
      <span className="entrycost">{cost}</span>
      <Icon name="right" size={15} />
    </button>
  );
}
const groups = [
  "All",
  "Actions",
  "Checks",
  "Spells",
  "Equipment",
  "Reactions",
] as const;

export function ActionLibrary() {
  const {
    v: { state: s },
    run,
    open,
    go,
  } = useApp();
  const [filter, setFilter] = useState<(typeof groups)[number]>("All");
  const [type, pickType] = useState("");
  const [query, search] = useState("");
  const [hunted, setHunted] = useState(false);
  const needle = query.trim().toLowerCase();
  const matches = (term: string) =>
    term.toLowerCase().includes(needle) ||
    (needle === "arcane" && term.includes("Arcana"));
  const include = (group: typeof filter) =>
    filter === "All" || filter === group;
  const weapons = strikes(s, hunted);
  const typeMatches = (kind: string) =>
    filter !== "Actions" || !type || type === kind;
  const actions = actionList(s).filter(
    (a) =>
      include(a.cost === -1 ? "Reactions" : "Actions") &&
      typeMatches(actionType(a)) &&
      matches(a.name + " " + (a.check ?? "") + " " + actionType(a)),
  );
  const spells = s.spells
    .map((x, i) => ({
      x,
      i,
      guide: spellGuide(x.label, effectiveRank(s, x)),
    }))
    .filter(
      ({ x, guide }) =>
        (include("Spells") ||
          (filter === "Reactions" && guide?.actions === -1)) &&
        matches(x.label + " " + x.source + " " + (guide?.traits ?? "")),
    );
  const gear = s.items
    .map((x, i) => ({ x, i }))
    .filter(
      ({ x }) =>
        (include("Equipment") ||
          (filter === "Reactions" &&
            stockByName.get(x.stockId ?? x.label)?.cost === -1)) &&
        x.quantity &&
        carried(x) &&
        matches(x.label + " " + (x.category ?? "")),
    )
    .sort(
      (a, b) =>
        Number(!!b.x.charges || expendable(b.x)) -
        Number(!!a.x.charges || expendable(a.x)),
    );
  const refocus =
    include("Actions") &&
    typeMatches("Exploration") &&
    matches("Refocus") &&
    s.pools.some((x) => x.recovery === "Refocus");
  const skills = include("Checks") ? checks(s).filter((x) => matches(x)) : [];
  const matchWeapon = (x: (typeof weapons)[number]) =>
    matches("Strike " + x.name) ||
    ((!!x.reload || !!x.reloadLeft || (x.shots < x.capacity && !x.repeating)) &&
      matches("Reload " + x.name));
  const canStrike =
    include("Actions") &&
    typeMatches("Single actions") &&
    weapons.some(matchWeapon);
  const turn = s.turn;
  const special = actions.filter(
    (a) => !a.benefit && (featureActions.has(a.name) || !!a.source),
  );
  const benefits = actions.filter((a) => a.benefit);
  const standard = actions.filter(
    (a) => !a.benefit && !a.source && !featureActions.has(a.name),
  );
  function showActions(list: typeof actions) {
    return list.map((a) => {
      const status =
        a.benefit || a.chooseCost
          ? ""
          : unavailable(s, a.cost, a.name, a.timing);
      const cost = a.benefit
        ? "Benefit"
        : a.chooseCost
          ? "Variable"
          : featCosts.has(a.name)
            ? featCosts.get(a.name)!.join(" or ") + " actions"
            : actionCost(a.cost, a.timing, a.minutes);
      const details = [
        a.frequency ? limitText(a.frequency) : "",
        a.trained ? "Trained" : "",
        a.secret ? "Secret" : "",
        a.hint,
      ]
        .filter(Boolean)
        .join(" · ");
      return (
        <Entry
          key={a.name}
          icon={a.cost === -1 ? "undo" : "bolt"}
          title={a.name}
          detail={details}
          action={a.benefit ? "View" : a.cost === -1 ? "React with" : "Use"}
          cost={status || cost}
          muted={!!status}
          click={() => {
            if (a.name === "Cast a Spell" || a.name === "Activate an Item") {
              setFilter(a.name === "Cast a Spell" ? "Spells" : "Equipment");
              search("");
            } else open("Use action", a.name);
          }}
        />
      );
    });
  }
  return (
    <Card
      title="Actions"
      icon="bolt"
      className="actionlibrary"
      action={
        <div className="wrap">
          <Button
            text="Roll check"
            icon="check"
            click={() => open("Roll check")}
          />
          <Button
            text="Roll dice"
            icon="logo"
            click={() => open("Roll dice")}
          />
        </div>
      }
    >
      <div className="turnbar wrap">
        {turn ? (
          <>
            <b>Turn {turn.number}</b>
            <span
              className="turnpips"
              aria-label={
                turn.actions +
                (turn.actions === 1 ? " action left" : " actions left")
              }
            >
              {Array.from({ length: Math.max(turn.actions, 3) }, (_, i) => (
                <i key={i} className={i < turn.actions ? "ready" : ""} />
              ))}
            </span>
            <span>{turn.actions} left</span>
            <span className={turn.reaction ? "ready" : ""}>
              {unavailable(s, -1) || "Reaction ready"}
            </span>
            {extraReactions(s).map((name) => (
              <small key={name}>Extra · {name}</small>
            ))}
            {turn.haste && <small>1 for Strike or Stride</small>}
            {turn.delayed && (
              <button onClick={() => open("Use action", "Return from Delay")}>
                Return from Delay
              </button>
            )}
            {turn.ready && (
              <button
                disabled={!!unavailable(s, -1)}
                onClick={() => open("Use action", "Readied action")}
              >
                Readied · {turn.ready.action}
              </button>
            )}
            <button
              title="Advance six seconds and refresh actions and reaction"
              onClick={() =>
                !s.effects.some((e) => e.label === "Time Shield Potion") &&
                pendingSave(s)
                  ? open("Repeat save")
                  : s.persistent?.length &&
                      !s.effects.some((e) => e.label === "Time Shield Potion")
                    ? open("Persistent damage")
                    : run({ kind: "nextTurn" })
              }
            >
              Next turn
            </button>
            <button
              className="link"
              onClick={() => run({ kind: "mode", mode: "Exploration" })}
            >
              End encounter
            </button>
          </>
        ) : (
          <>
            <small className="grow">Track actions and reactions by turn</small>
            <button
              className="link"
              onClick={() =>
                run(
                  s.mode === "Encounter"
                    ? { kind: "nextTurn" }
                    : { kind: "mode", mode: "Encounter" },
                )
              }
            >
              Start encounter <Icon name="right" size={14} />
            </button>
          </>
        )}
      </div>
      {s.items.map(
        (item, index) =>
          item.grip && (
            <div key={index} className="wrap">
              <small>
                {item.grip === "loose"
                  ? "Weakened grip · −2 with this item"
                  : "On the ground · check reach and free hands"}
              </small>
              <GripAction index={index} />
            </div>
          ),
      )}
      <div className="actionsearch row">
        <Icon name="search" size={18} />
        <input
          type="search"
          aria-label="Search actions"
          placeholder="Search actions, checks, spells or gear"
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      </div>
      <div className="actionfilters" role="group" aria-label="Action filters">
        {groups.map((group) => (
          <button
            key={group}
            aria-label={"Filter " + group.toLowerCase()}
            aria-pressed={filter === group}
            onClick={() => {
              setFilter(group);
              pickType("");
              search("");
            }}
          >
            {group}
          </button>
        ))}
      </div>
      {filter === "Actions" && (
        <div className="row actiontype">
          <Select
            aria-label="Action type"
            value={type}
            onChange={(e) => pickType(e.target.value)}
          >
            <option value="">All action types</option>
            {[
              "Single actions",
              "Activities",
              "Free actions",
              "Exploration",
              "Downtime",
              "Automatic",
              "Benefits",
              "Variable",
            ].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
          <small>
            {actions.length + Number(canStrike) + Number(refocus)} listed
          </small>
        </div>
      )}
      <div className="actionresults" key={filter + query + type}>
        {canStrike && (
          <div className="strikes">
            <div className="grouphead">
              Strikes{" "}
              <span>
                1 action ·{" "}
                {s.turn
                  ? ["First attack", "Second attack", "Third or later attack"][
                      Math.min(2, s.turn.attacks)
                    ]
                  : "First / second / later"}
              </span>
            </div>
            {(s.progress?.path === "Flurry" ||
              s.progress?.origin?.dual?.path === "Flurry") && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={hunted}
                  onChange={(e) => setHunted(e.target.checked)}
                />
                Attacking hunted prey · Flurry
              </label>
            )}
            {weapons.map(
              (strike, i) =>
                matchWeapon(strike) && (
                  <div key={i} className="row strike">
                    <div className="grow">
                      <b>{strike.name}</b>
                      <small>
                        {ranks[strike.rank]} · {strike.attr} · {strike.damage}
                        {strike.range && " · " + strike.range + " ft."}
                        {!!strike.capacity &&
                          " · " +
                            strike.shots +
                            "/" +
                            strike.capacity +
                            " loaded"}
                        {strike.ammo &&
                          " · " +
                            ammoOptions(s, strike.ammo).reduce(
                              (sum, x) => sum + x.item.quantity,
                              0,
                            ) +
                            " " +
                            strike.ammo.toLowerCase()}
                      </small>
                    </div>
                    <div className="row">
                      {strike.reloadLeft ||
                      ((strike.reload ||
                        (strike.shots < strike.capacity &&
                          !strike.repeating)) &&
                        needle.startsWith("reload")) ? (
                        <button
                          aria-label={"Reload " + strike.name}
                          onClick={() =>
                            open("Roll check", "strike/" + i + "/0/reload")
                          }
                        >
                          {strike.rotate ? "Rotate or reload" : "Reload"} ·{" "}
                          {costText(
                            strike.capacity
                              ? 1
                              : (strike.reloadLeft ?? strike.reload!),
                          )}
                        </button>
                      ) : (
                        strike.attacks.map((bonus, j) =>
                          s.turn && Math.min(2, s.turn.attacks) !== j ? null : (
                            <button
                              key={j}
                              className={
                                s.turn && Math.min(2, s.turn.attacks) === j
                                  ? "suggested"
                                  : ""
                              }
                              disabled={!!unavailable(s, 1, "Strike")}
                              aria-label={
                                strike.name +
                                " attack " +
                                (j + 1) +
                                " " +
                                plus(bonus)
                              }
                              onClick={() =>
                                open(
                                  "Roll check",
                                  "strike/" +
                                    i +
                                    "/" +
                                    j +
                                    (hunted ? "/prey" : ""),
                                )
                              }
                            >
                              {plus(bonus)}
                            </button>
                          ),
                        )
                      )}
                    </div>
                  </div>
                ),
            )}
          </div>
        )}
        {special.length > 0 && (
          <>
            <div className="grouphead">Character actions</div>
            {showActions(special)}
          </>
        )}
        {!!spells.length && (
          <>
            <div className="grouphead">
              Spells <span>{spells.length} listed</span>
            </div>
            {spells.map(({ x, i, guide }) => {
              const status = spellStatus(s, x);
              const magic = castingInfo(s, x);
              const defense = guide?.defense;
              const flexible = guide?.variable;
              const blocked =
                guide &&
                unavailable(
                  s,
                  flexible?.[0] ?? guide.actions,
                  x.label,
                  guide.minutes ? "Exploration" : undefined,
                );

              const detail = [
                x.rank ? "Rank " + x.rank : "Cantrip",
                status.text,
                !guide && "Manual resolution",
                defense === "AC"
                  ? "Attack " + (magic ? plus(magic.attack) : "")
                  : defense && defense !== "None"
                    ? defense + " DC " + (magic?.dc ?? "—")
                    : "",
                guide?.damage || guide?.healing,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <Entry
                  key={i}
                  title={x.label}
                  detail={detail}
                  icon="magic"
                  action="Cast"
                  muted={!!status.reason || !!blocked}
                  cost={
                    status.reason ||
                    blocked ||
                    (flexible
                      ? flexible[0] + "–" + flexible.at(-1) + " actions"
                      : guide?.minutes
                        ? guide.minutes + " min"
                        : guide
                          ? costText(guide.actions)
                          : "Choose cost")
                  }
                  click={() => open("Cast spell", String(i))}
                />
              );
            })}
          </>
        )}
        {filter === "Spells" && !s.spells.length && (
          <button className="link" onClick={() => go("Spells")}>
            Choose or add spells
          </button>
        )}
        {!!gear.length && (
          <>
            <div className="grouphead">
              Equipment <span>Carried items</span>
            </div>
            {gear.map(({ x, i }) => (
              <Entry
                key={i}
                title={x.label}
                icon="bag"
                detail={[
                  itemStatus(x),
                  stockByName.get(x.stockId ?? x.label)?.cost !== undefined
                    ? costText(stockByName.get(x.stockId ?? x.label)!.cost!)
                    : undefined,
                  healingDice(x.stockId ?? x.label),
                  x.notes,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                action="Use"
                cost={
                  x.charges
                    ? "Activate"
                    : x.category === "Wands" || x.category === "Scrolls"
                      ? "Cast"
                      : "Use"
                }
                muted={!!x.broken || !!x.spent || x.charges?.current === 0}
                click={() => open("Use equipment", String(i))}
              />
            ))}
          </>
        )}
        {!!skills.length && (
          <>
            <div className="grouphead">
              Checks <span>Current modifiers</span>
            </div>
            <div className="livechecks">
              {skills.map((x) => {
                const info = checkInfo(s, x);
                return (
                  <button
                    key={x}
                    title={info.explanation}
                    aria-label={"Roll " + x}
                    onClick={() => open("Roll check", x)}
                  >
                    <span>{x}</span>
                    <b>{info.total === null ? "—" : plus(info.total)}</b>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {standard.length > 0 && (
          <>
            <div className="grouphead">
              {filter === "Reactions" ? "Reactions" : "General actions & feats"}
            </div>
            {showActions(standard)}
          </>
        )}
        {benefits.length > 0 && (
          <>
            <div className="grouphead">
              Feat benefits <span>Always available or conditional</span>
            </div>
            {showActions(benefits)}
          </>
        )}
        {refocus && (
          <Entry
            title="Refocus"
            action="Use"
            icon="gem"
            detail="Restore 1 Focus Point during recovery."
            cost={s.turn ? "End encounter first" : "10 minutes"}
            muted={!!s.turn}
            click={() => open("Time & recovery", s.turn ? "mode" : "refocus")}
          />
        )}
        {!refocus &&
          !canStrike &&
          !actions.length &&
          !spells.length &&
          !gear.length &&
          !skills.length && (
            <p>
              No matching {filter === "All" ? "actions" : filter.toLowerCase()}.
            </p>
          )}
      </div>
      <div className="libraryfoot wrap">
        <Button
          text="Custom action"
          icon="plus"
          className="link"
          click={() => open("Use action")}
        />
        <button className="link" onClick={() => go("Inventory")}>
          Manage equipment <Icon name="right" size={14} />
        </button>
      </div>
    </Card>
  );
}
