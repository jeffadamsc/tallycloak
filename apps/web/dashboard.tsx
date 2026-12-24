import { AskRules } from "./rules.tsx";
import { ClassResources } from "./class-resources.tsx";
import { useAdvanceTurn } from "./rounds.tsx";
import { active } from "../../packages/domain/turn.ts";
import {
  persistentText,
  persistentRecoveryDC,
  lastingEffect,
} from "../../packages/domain/persistent.ts";
import { airCheck } from "../../packages/domain/environment.ts";
import { specialSpeed } from "../../packages/domain/travel.ts";
import { staminaLimits } from "../../packages/domain/stamina.ts";
import { describe } from "../../packages/domain/campaign.ts";
import { currentMaxHP } from "../../packages/domain/health.ts";
import {
  recoveryInfo,
  canRecover,
  canHearNoise,
} from "../../packages/domain/knockout.ts";
import { RestButtons } from "./rest.tsx";
import { CopyRoll } from "./rolls.tsx";
import { Select } from "./dropdown.tsx";
import { nextDeadline } from "../../packages/domain/afflictions.ts";
import { conditionTitle, durationText } from "../../packages/content/play.ts";
import { sheetProfile } from "../../packages/domain/profile.ts";
import { SpellRanks, CastingStats, PendingProfile } from "./spells.tsx";
import { suggestMagic } from "../../packages/domain/spells.ts";
import { useEffect, useState } from "react";
import { stats, effectInfo } from "../../packages/domain/engine.ts";
import {
  plus,
  selectors,
  modifierText,
  timeText,
  type Selector,
} from "../../packages/domain/model.ts";
import type { Note, Results } from "../../packages/content/catalog.ts";
import { Action, Button, Card, api, useApp, type Page } from "./shared.tsx";
import { Icon, type IconName } from "./icons.tsx";
const statIcon: Record<Selector, IconName> = {
  AC: "shield",
  Fortitude: "fort",
  Reflex: "bolt",
  Will: "will",
  Perception: "eye",
  Speed: "wing",
};
import { ActionLibrary } from "./library.tsx";
import { Modifiers } from "./plan.tsx";
export function Dashboard() {
  const [minutes, setMinutes] = useState("");
  const [expanded, expand] = useState(false);
  const { v, open, run, go } = useApp(),
    s = v.state;
  const profile = sheetProfile(s);
  const advance = useAdvanceTurn();
  const ashore =
    s.outOfWaterSince === undefined ? undefined : s.time - s.outOfWaterSince;
  function timeLeft(until: number) {
    const seconds = until - s.time;
    if (s.turn && seconds >= 60 && seconds % 6 === 0)
      return seconds / 6 + " rounds";
    return durationText(seconds);
  }
  const { dying, dc, points, threshold } = recoveryInfo(s);
  return (
    <div className="dashboard">
      <Card
        title="Hit Points"
        icon="heart"
        className="health"
        action={
          <button className="link temp" onClick={() => open("Temporary HP")}>
            <Icon name="shield" size={16} />
            {s.temp} Temp HP
          </button>
        }
      >
        <div className="life">
          <strong>
            {s.hp}
            <span> / {currentMaxHP(s)}</span>
          </strong>
          <div
            className="meter"
            role="meter"
            aria-label="Hit Points"
            aria-valuenow={s.hp}
            aria-valuemin={0}
            aria-valuemax={currentMaxHP(s)}
          >
            <div
              style={{
                width: (100 * s.hp) / Math.max(1, currentMaxHP(s)) + "%",
              }}
            />
          </div>
        </div>
        {s.stamina && (
          <button
            className="link"
            aria-label="Stamina actions"
            onClick={() => open("Stamina")}
          >
            Stamina {s.stamina.current} / {staminaLimits(s).max}
            {s.stamina.unlimited
              ? " · No limit"
              : " · Resolve " +
                s.stamina.resolve +
                " / " +
                staminaLimits(s).resolve}
            {s.stamina.wake && " · Wake next turn"}
          </button>
        )}
        {canHearNoise(s) && (
          <button onClick={() => open("Use action", "Wake to noise")}>
            Wake to noise
          </button>
        )}
        <div className="trio">
          <Button
            text="Damage"
            icon="sword"
            className="red"
            click={() => open("Damage")}
          />
          <Button
            text="Heal"
            icon="cross"
            className="green"
            click={() => open("Heal")}
          />
          <Button
            text="Temp HP"
            icon="shield"
            click={() => open("Temporary HP")}
          />
        </div>
        {!s.hp && s.build.edition === "Remaster" && (
          <div className="actionbrief">
            {dying ? (
              <>
                <b>
                  Dying {dying} · Death at {threshold}
                </b>
                {dying >= threshold ? (
                  <strong>Resolve death or an exception with the GM.</strong>
                ) : (
                  <button onClick={() => open("Use action", "Recovery check")}>
                    Recovery check · DC {dc}
                  </button>
                )}
                {!!points && (
                  <button onClick={() => run({ kind: "heroicRecovery" })}>
                    Heroic Recovery · spend all {points} Hero Points
                  </button>
                )}
                {!!points && (
                  <small>
                    At turn start or when dying would increase, stabilize
                    without increasing Wounded.
                  </small>
                )}
              </>
            ) : canRecover(s) ? (
              <>
                <b>Stable · Unconscious</b>
                <small>
                  The GM determines when you wake, at least 10 minutes later.
                  Leave time blank if it already passed.
                </small>
                {!s.turn && (
                  <label>
                    Minutes to advance
                    <input
                      type="number"
                      min={10}
                      max={1440}
                      value={minutes}
                      onChange={(e) => setMinutes(e.target.value)}
                      placeholder="Time already passed"
                    />
                  </label>
                )}
                <button
                  disabled={
                    !s.turn &&
                    !!minutes &&
                    (!Number.isInteger(+minutes) ||
                      +minutes < 10 ||
                      +minutes > 1440)
                  }
                  onClick={() =>
                    run({
                      kind: "wake",
                      minutes: s.turn ? undefined : +minutes || undefined,
                    })
                  }
                >
                  Wake at 1 HP
                </button>
              </>
            ) : (
              <small>
                At 0 HP, confirm with the GM when you can wake up. Use Heal to
                record regained HP.
              </small>
            )}
          </div>
        )}
      </Card>
      <Card
        title="Defenses & senses"
        icon="shield"
        className="defense"
        action={
          <Button
            text="Incoming effect"
            icon="shield"
            className="incoming"
            click={() => open("Incoming effect")}
          />
        }
      >
        <div className="statgrid defensegrid">
          {selectors.map((key) => {
            const { total, base } = stats(s, key);
            return (
              <button
                key={key}
                onClick={() =>
                  key === "AC" || key === "Speed" || total === null
                    ? open("Statistic", undefined, key)
                    : open("Roll check", undefined, key)
                }
              >
                <Icon name={statIcon[key]} size={22} />
                <strong className={total !== base ? "adjusted" : ""}>
                  {total === null
                    ? "—"
                    : key === "AC"
                      ? total
                      : key === "Speed"
                        ? total + " ft"
                        : plus(total)}
                </strong>
                <span>{key === "AC" ? "Armor Class" : key}</span>
              </button>
            );
          })}
        </div>
        <div className="wrap senses">
          {(["Swim", "Climb", "Fly", "Burrow"] as const).map((mode) => {
            const speed = specialSpeed(s, mode);
            return (
              speed && (
                <span key={mode}>
                  {mode} {speed} ft
                </span>
              )
            );
          })}
          {s.build.ancestry === "Merfolk" && (
            <>
              <small>
                Hydration ·{" "}
                {ashore === undefined
                  ? "Track time ashore from the moment you leave water."
                  : ashore >= 172800
                    ? "48 hours ashore. Resolve suffocation until you return to water."
                    : ashore >= 86400
                      ? "−1 status to Fortitude. Suffocation in " +
                        durationText(172800 - ashore) +
                        "."
                      : "After 24 hours ashore, −1 status to Fortitude. " +
                        durationText(86400 - ashore) +
                        " remaining."}
              </small>
              <button
                className="link"
                onClick={() =>
                  run({ kind: "hydration", away: ashore === undefined })
                }
              >
                {ashore === undefined ? "Leave water" : "Return to water"}
              </button>
              {ashore !== undefined && ashore >= 172800 && (
                <button
                  className="link"
                  onClick={() => open("Travel & hazards", "Breath")}
                >
                  Resolve suffocation
                </button>
              )}
            </>
          )}
          {s.build.edition === "Remaster" && (
            <button className="link" onClick={() => open("Travel & hazards")}>
              Travel &amp; hazards
            </button>
          )}
          {s.air && (
            <button
              className="link"
              onClick={() => open("Travel & hazards", "Breath")}
            >
              {s.air.rounds
                ? "Air · " + s.air.rounds + " rounds"
                : "Suffocating · DC " + airCheck(s).dc}
            </button>
          )}
          {s.build.Perception !== null && (
            <button
              className="link"
              onClick={() => open("Roll check", "initiative")}
            >
              Roll initiative
            </button>
          )}
          {profile.senses && <small>Senses · {profile.senses}</small>}
        </div>
        {profile.resistances && (
          <small>Resistances · {profile.resistances}</small>
        )}
        {profile.immunities && <small>Immunities · {profile.immunities}</small>}
        {profile.weaknesses && <small>Weaknesses · {profile.weaknesses}</small>}
      </Card>
      <ActionLibrary />
      <aside className="statepanels">
        <Card
          title="Attributes"
          icon="users"
          className="attributescard"
          action={
            <button className="link" onClick={() => go("Build")}>
              {s.progress ? "View build" : "Review build"}{" "}
              <Icon name="right" size={16} />
            </button>
          }
        >
          <Modifiers
            data={s.progress ?? s.candidate}
            missing={s.missingAttributes}
          />
          {!s.progress && (
            <small>
              {s.candidate
                ? "Imported modifiers · verify in Build"
                : "Record your modifiers in Build."}
            </small>
          )}
        </Card>
        <Card
          title="Conditions & effects"
          icon="pulse"
          className="conditions"
          action={
            <Button
              className="link"
              text="Add condition"
              icon="plus"
              click={() => open("Condition")}
            />
          }
        >
          {s.effects.length
            ? s.effects.map((e) => (
                <div
                  className="row effect"
                  key={JSON.stringify([e.label, e.origin])}
                >
                  <div className="tile">
                    <Icon name="ghost" size={22} />
                  </div>
                  <button
                    className="plain grow"
                    disabled={e.ritualLock}
                    onClick={() =>
                      e.stageBound
                        ? open("Affliction", e.origin)
                        : open("Condition", e.label, undefined, e.origin)
                    }
                  >
                    <b>{conditionTitle(e.label, e.value, !!e.until)}</b>
                    {e.origin && (
                      <small>
                        From {e.origin}
                        {e.ritualLock ? " · Cannot end early" : ""}
                      </small>
                    )}
                    {e.repeat === "Turn end" && (
                      <small>
                        {e.repeatDone
                          ? "Save resolved this turn"
                          : "Save at turn end"}
                      </small>
                    )}
                    {e.drinkChoice && <small>{e.drinkChoice}</small>}
                    {!!e.sustainLimit &&
                      e.until &&
                      e.until < e.sustainLimit &&
                      e.until <= s.time + 6 && (
                        <small>Sustain this turn to continue</small>
                      )}
                    {!!e.suppressedUntil && e.suppressedUntil > s.time && (
                      <small>Suppressed through your next turn</small>
                    )}
                    {e.until && (
                      <small>
                        {timeLeft(e.until)} left · Until {timeText(e.until)}
                      </small>
                    )}
                    <small>
                      {[
                        effectInfo(e.label, e.value, s.build.edition),
                        modifierText(e.adjustment),
                      ]
                        .filter(
                          (x) =>
                            x && (!e.adjustment || x !== "Manual tracking"),
                        )
                        .join(" · ")}
                    </small>
                  </button>
                  {e.repeat === "Against nature" && (
                    <button
                      className="link"
                      onClick={() => open("Repeat save", e.origin)}
                    >
                      Order against my nature
                    </button>
                  )}
                  {!e.ritualLock &&
                    !e.stageBound &&
                    !(
                      e.origin === "King's Sleep" &&
                      e.label === "Drained" &&
                      s.afflictions?.some((a) => a.profile === 3338)
                    ) && (
                      <Action
                        label={
                          "Remove " +
                          e.label +
                          (e.origin ? " from " + e.origin : "")
                        }
                        icon="close"
                        click={() =>
                          run({
                            kind: "condition",
                            label: e.label,
                            origin: e.origin,
                            value: 0,
                            seconds: 0,
                          })
                        }
                      />
                    )}
                </div>
              ))
            : !s.persistent?.length &&
              !s.afflictions?.length &&
              !s.suspensions?.length && <p>No active conditions or effects.</p>}
          {s.suspensions?.map((group, i) => (
            <div className="row effect" key={i}>
              <div className="grow">
                <b>
                  {group.effects[0].origin ?? group.effects[0].label} ·
                  Suppressed
                </b>
                <small>
                  {group.effects.map((e) => e.label).join(", ")} · resumes in{" "}
                  {timeLeft(group.until)}. Duration paused.
                </small>
              </div>
            </div>
          ))}
          {s.persistent?.map((x) => (
            <div className="row effect" key={x.label}>
              <div className="grow">
                <b>
                  {persistentText(x)} persistent {x.label}
                </b>
                <small>
                  End of turn · DC {persistentRecoveryDC(s, x.label)} flat check
                </small>
                {x.origin && <small>{lastingEffect(x, s.time)}</small>}
                <button
                  className="link"
                  disabled={x.assisted}
                  onClick={() => open("Persistent damage", "assist/" + x.label)}
                >
                  {x.assisted ? "Assisted this round" : "Assist recovery"}
                </button>
              </div>
              <Action
                label={"End persistent " + x.label}
                icon="close"
                click={() => run({ kind: "endPersistent", label: x.label })}
              />
            </div>
          ))}
          {!!s.persistent?.length && !active(s, "Time Shield Potion") && (
            <button onClick={advance}>
              {s.turn?.manualActions
                ? "Resolve damage & end round"
                : s.turn
                  ? "Resolve damage & end turn"
                  : "Resolve persistent damage"}
            </button>
          )}
          {s.afflictions?.map((a) => (
            <button
              key={a.label}
              className="plain grow"
              onClick={() => open("Affliction", a.label)}
            >
              <b>
                {a.label}
                {a.type === "Curse" && a.profile
                  ? " · Active"
                  : " · Stage " + a.stage}
              </b>
              <small>
                {a.type} · {a.save} save{a.dc !== null ? " DC " + a.dc : ""}
                {a.success ? " · 1 success" : ""}
                {a.triggers
                  ? " · Will save due (" + a.triggers + ")"
                  : a.pending
                    ? " · Roll stage effects"
                    : Number.isFinite(nextDeadline(a))
                      ? nextDeadline(a) <= s.time
                        ? " · Save due now"
                        : " · " +
                          (a.onset
                            ? "Onset"
                            : nextDeadline(a) === a.expires
                              ? "Ends"
                              : "Save") +
                          " in " +
                          timeLeft(nextDeadline(a))
                      : ""}
              </small>
            </button>
          ))}
          <button className="link" onClick={() => open("Affliction")}>
            Track an affliction
          </button>
        </Card>
        <Card
          title="Resources"
          className="resources"
          icon="layers"
          action={
            <Action
              label="Add resource"
              icon="plus"
              click={() => open("New resource")}
            />
          }
        >
          <ClassResources />
          {s.pools.length === 0 && (
            <p>Add a pool to track points and daily uses.</p>
          )}
          {s.pools.length > 3 && (
            <button
              className="link"
              aria-expanded={expanded}
              aria-controls="all-resources"
              onClick={() => expand(!expanded)}
            >
              {expanded
                ? "Collapse resources"
                : "Show all " + s.pools.length + " resources"}
            </button>
          )}
          <div
            id="all-resources"
            className={"poollist" + (expanded ? " expanded" : "")}
          >
            {s.pools.map((p) => (
              <div className="pool row" key={p.label}>
                <button
                  className="plain grow"
                  aria-label={"Edit " + p.label}
                  onClick={() => open("Edit resource", p.label)}
                >
                  {p.label}
                </button>
                <div
                  className={
                    "pips " + (p.recovery === "Refocus" ? "violet" : "")
                  }
                  aria-label={p.current + " of " + p.max}
                >
                  {p.max <= 5
                    ? Array.from({ length: p.max }, (_, i) => (
                        <span key={i} className={i < p.current ? "on" : ""}>
                          <Icon
                            name={p.recovery === "Refocus" ? "gem" : "star"}
                            size={21}
                            fill={i < p.current}
                          />
                        </span>
                      ))
                    : p.current + " / " + p.max}
                </div>
                {([-1, 1] as const).map((delta) => (
                  <Action
                    key={delta}
                    label={(delta > 0 ? "Restore " : "Spend ") + p.label}
                    icon={delta > 0 ? "plus" : "minus"}
                    disabled={delta > 0 ? p.current >= p.max : !p.current}
                    click={() =>
                      run({ kind: "resource", label: p.label, delta })
                    }
                  />
                ))}
              </div>
            ))}
          </div>
        </Card>
      </aside>
      <Card
        title="Session log"
        icon="history"
        className="recent"
        action={
          <button className="link" onClick={() => go("History")}>
            View all <Icon name="right" size={15} />
          </button>
        }
      >
        <History small />
      </Card>
      <Card title="Session tools" icon="bolt" className="quick">
        <div className="wrap">
          {s.projects?.map((t) => (
            <button
              key={t.name}
              className="link"
              aria-label={"Continue " + t.name}
              onClick={() => open("Activities", t.name)}
            >
              {t.name} · {describe(t.data)}
            </button>
          ))}
          <RestButtons />
          <Button text="Rituals" icon="book" click={() => open("Rituals")} />
          <Button
            text="Time & recovery"
            icon="clock"
            click={() => open("Time & recovery")}
          />
          <Button
            text={s.familiar?.name || "Familiar"}
            icon="users"
            click={() => open("Familiar")}
          />
          <Button
            text="Activities"
            icon="scroll"
            click={() => open("Activities")}
          />
          <Button text="Notes" icon="edit" click={() => open("Notes")} />
        </div>
      </Card>
    </div>
  );
}
export function History({ small = false }: { small?: boolean }) {
  const { v } = useApp();
  return (
    <div className="log">
      {v.events
        .slice(small ? -5 : 0)
        .reverse()
        .map((e, i) => {
          const type =
            e.kind === "undo" || e.kind === "redo"
              ? e.kind
              : e.summary.startsWith("Took")
                ? "sword"
                : e.summary.startsWith("Healed")
                  ? "heart"
                  : e.kind === "create"
                    ? "users"
                    : e.summary.includes("Points")
                      ? "gem"
                      : e.summary.startsWith("Cast")
                        ? "magic"
                        : e.summary.startsWith("Frightened")
                          ? "ghost"
                          : "scroll";
          const date = new Date(e.recorded);
          return (
            <div className="row entry" key={v.revision - i}>
              <span className={"tile " + type}>
                <Icon name={type} size={18} />
              </span>
              <div className="grow">
                <b>{e.summary}</b>
                {!small && (
                  <small>
                    #{v.revision - i} · {date.toLocaleDateString()} · {e.origin}
                  </small>
                )}
                {(!small ? e.changes : e.changes.slice(0, 1)).map((c, j) => (
                  <small key={j}>
                    {c.field} {c.before} → {c.after}
                  </small>
                ))}
                {!small && e.rollSummary && <CopyRoll text={e.rollSummary} />}
              </div>
              <time dateTime={e.recorded}>
                {date.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </time>
            </div>
          );
        })}
    </div>
  );
}
export function References({
  notes,
  actions = false,
}: {
  notes: Note[];
  actions?: boolean;
}) {
  const { v, open } = useApp();
  return (
    <>
      {notes.map((n, i) => (
        <article key={n.kind + n.name + i}>
          <b>{n.name}</b> · {n.kind} · {n.status}
          <p>{n.detail}</p>
          {actions && n.kind === "Condition" && (
            <button
              type="button"
              className="link"
              onClick={() => open("Condition", n.name)}
            >
              {v.state.effects.some((x) => x.label === n.name)
                ? "Edit"
                : "Apply"}{" "}
              {n.name}
            </button>
          )}
          {!n.url ? (
            <small>Local · {n.page}</small>
          ) : (
            <a href={n.url} target="_blank" rel="noreferrer">
              {n.page} ↗
            </a>
          )}
        </article>
      ))}
    </>
  );
}
export function Collection({ page }: { page: Page }) {
  const { v, open, run } = useApp(),
    s = v.state,
    [q, query] = useState(""),
    [kind, filter] = useState(""),
    [source, setSource] = useState(""),
    [level, setLevel] = useState(""),
    [position, move] = useState(0),
    [results, setResults] = useState<Results>(),
    [problem, fail] = useState("");
  useEffect(() => {
    if (page !== "Reference") return;
    let active = true;
    fail("");
    api<Results>(
      "catalog?" +
        new URLSearchParams({ q, kind, level, source, page: String(position) }),
    )
      .then((r) => {
        if (active) setResults(r);
      })
      .catch(() => {
        if (active) {
          setResults(undefined);
          fail("Unable to load references.");
        }
      });
    return () => {
      active = false;
    };
  }, [q, kind, page, level, position, source]);
  const refs = results?.items ?? [];
  const at = results?.page ?? 0;
  const total = results?.total ?? 0;
  if (page === "History")
    return (
      <Card title="History" icon="history">
        <History />
      </Card>
    );
  const ref = page === "Reference";
  const spellbook = (s.spellbook ?? [])
    .map((x, i) => ({ x, i }))
    .filter(({ x }) =>
      (x.label + " " + x.source).toLowerCase().includes(q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        a.x.source.localeCompare(b.x.source) ||
        a.x.rank - b.x.rank ||
        a.x.label.localeCompare(b.x.label),
    );
  return (
    <Card
      title={page}
      icon={ref ? "scroll" : "book"}
      action={
        ref ? undefined : (
          <div className="wrap">
            <Button text="Rituals" icon="book" click={() => open("Rituals")} />
            <Button
              text="Add GM grant"
              icon="magic"
              click={() => open("GM grant")}
            />
            {suggestMagic(s).length > 0 && (
              <button className="primary" onClick={() => open("Choose spells")}>
                Choose spells
              </button>
            )}
            <Button
              icon="plus"
              text="Add spell"
              click={() => open("Add spell")}
            />
          </div>
        )
      }
    >
      {ref && <AskRules />}
      <div className="row search indexsearch">
        <input
          aria-label={"Search " + page}
          placeholder={"Search " + page.toLowerCase()}
          value={q}
          onChange={(e) => {
            move(0);
            query(e.target.value);
          }}
        />
        {ref && results && results.sources.length > 1 && (
          <Select
            aria-label="Filter by source"
            value={source}
            onChange={(e) => {
              move(0);
              setSource(e.target.value);
            }}
          >
            <option value="">All sources</option>
            {results.sources.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        )}
        {ref && (
          <Select
            aria-label="Filter by kind"
            value={kind}
            onChange={(e) => {
              move(0);
              if (e.target.value === "Spell" && Number(level) > 10)
                setLevel("");
              filter(e.target.value);
            }}
          >
            <option value="">All types</option>
            {results?.kinds.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        )}
        {ref && (
          <Select
            aria-label="Level or rank"
            value={level}
            onChange={(e) => {
              move(0);
              setLevel(e.target.value);
            }}
          >
            <option value="">Any level or rank</option>
            {Array.from({ length: kind === "Spell" ? 11 : 21 }, (_, i) => (
              <option key={i} value={i}>
                {kind === "Spell"
                  ? i === 0
                    ? "Cantrips"
                    : "Rank " + i
                  : "Level " + i}
              </option>
            ))}
          </Select>
        )}
      </div>
      {ref ? (
        <>
          <div className="wrap indexpager">
            <small className="grow">
              {total
                ? at * 20 +
                  1 +
                  "–" +
                  Math.min(total, (at + 1) * 20) +
                  " of " +
                  total
                : "0 entries"}{" "}
              · Local reference
            </small>
            <button disabled={at === 0} onClick={() => move(at - 1)}>
              Previous
            </button>
            <button
              disabled={(at + 1) * 20 >= total}
              onClick={() => move(at + 1)}
            >
              Next
            </button>
          </div>
          <References notes={refs} actions />
          {problem && <p role="alert">{problem}</p>}
          {!refs.length && results && (
            <p>No local match. Try a broader term.</p>
          )}
        </>
      ) : (
        <>
          <PendingProfile />
          <CastingStats s={s} onlyMagic />
          <div className="slotgrid">
            {s.pools
              .filter(
                (p) =>
                  /(?: · Rank | · R)\d+$/.test(p.label) &&
                  p.recovery === "Daily",
              )
              .map((p) => {
                const copies = s.spells.filter(
                  (x) => x.cost === p.label && x.prepared,
                ).length;
                return (
                  <button
                    key={p.label}
                    aria-label={"Add spell to " + p.label}
                    disabled={copies >= p.max}
                    onClick={() => open("Add spell", p.label)}
                  >
                    <b>{p.label.replace(/ · R(\d+)$/, " · Rank $1")}</b>
                    <small>
                      {p.current} / {p.max} left ·{" "}
                      {copies >= p.max ? "Prepared" : "+ Add spell"}
                    </small>
                  </button>
                );
              })}
          </div>
          <details
            className="spellpick"
            key={q ? "results" : "book"}
            open={!!q && !!spellbook.length}
          >
            <summary>
              {s.build.role === "Witch" ? "Familiar’s spells" : "Spellbook"} ·{" "}
              {spellbook.length}
            </summary>
            <div className="planheading">
              <small>Known spells and preparation choices</small>
              <button onClick={() => open("Add spell", "inscribe")}>
                Record spell
              </button>
            </div>
            {spellbook.map(({ x, i }) => (
              <div key={i} className="row entry spellentry">
                <div className="grow">
                  <b>{x.label}</b>
                  <small>
                    {x.source} · {x.rank ? "Rank " + x.rank : "Cantrip"}
                  </small>
                </div>
                <button
                  aria-label={"Prepare " + x.label}
                  disabled={
                    x.rank === 0 &&
                    s.spells.some(
                      (y) =>
                        y.rank === 0 &&
                        y.label === x.label &&
                        y.source === x.source,
                    )
                  }
                  onClick={() => open("Add spell", "book:" + i)}
                >
                  Prepare
                </button>
                <button
                  className="link"
                  aria-label={"Erase " + x.label}
                  onClick={() => run({ kind: "eraseSpell", index: i })}
                >
                  Erase
                </button>
              </div>
            ))}
          </details>
          <SpellRanks s={s} query={q} hasBookResults={spellbook.length > 0} />
        </>
      )}
    </Card>
  );
}
