import { sheetProfile } from "../../packages/domain/profile.ts";
import { SpellButtons, OtherClassStats } from "./spells.tsx";
import { suggestMagic } from "../../packages/domain/spells.ts";
import { useEffect, useState } from "react";
import { casting, classInfo } from "../../packages/domain/builder.ts";
import { stats, effectInfo, penalties } from "../../packages/domain/engine.ts";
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
import { strikes, ammoOptions } from "../../packages/domain/strikes.ts";
import { ranks } from "../../packages/content/creation.ts";
import { Modifiers } from "./plan.tsx";
export function Dashboard() {
  const [hunted, setHunted] = useState(false),
    [expanded, expand] = useState(false);
  const { v, open, run, go } = useApp(),
    s = v.state;
  const profile = sheetProfile(s);
  return (
    <div className="dashboard">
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
            <span> / {s.build.maxHP}</span>
          </strong>
          <div
            className="meter"
            role="meter"
            aria-label="Hit Points"
            aria-valuenow={s.hp}
            aria-valuemin={0}
            aria-valuemax={s.build.maxHP}
          >
            <div style={{ width: (100 * s.hp) / s.build.maxHP + "%" }} />
          </div>
        </div>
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
                className={"pips " + (p.recovery === "Refocus" ? "violet" : "")}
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
                  click={() => run({ kind: "resource", label: p.label, delta })}
                />
              ))}
            </div>
          ))}
        </div>
      </Card>
      <Card
        title="Defenses & senses"
        icon="shield"
        className="defense"
        action={
          <Action
            label="Edit baseline"
            icon="edit"
            click={() => open("Edit character")}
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
                    ? open("Edit character")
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
        {s.build.Perception !== null && (
          <button
            className="link"
            onClick={() => open("Roll check", "initiative")}
          >
            Roll initiative
          </button>
        )}
        {profile.senses && <small>Senses · {profile.senses}</small>}
        {profile.resistances && (
          <small>Resistances · {profile.resistances}</small>
        )}
        {profile.immunities && <small>Immunities · {profile.immunities}</small>}
        {profile.weaknesses && <small>Weaknesses · {profile.weaknesses}</small>}
      </Card>
      {s.progress && (
        <Card
          title="Strikes"
          icon="sword"
          className="strikes"
          action={
            <button className="link" onClick={() => go("Inventory")}>
              Equipment <Icon name="right" size={16} />
            </button>
          }
        >
          {(s.progress.path === "Flurry" ||
            s.progress.origin?.dual?.path === "Flurry") && (
            <label className="row">
              <input
                type="checkbox"
                checked={hunted}
                onChange={(e) => setHunted(e.target.checked)}
              />
              Attacking hunted prey · Flurry
            </label>
          )}
          {strikes(s, hunted).map((strike, i) => (
            <div key={i} className="row strike">
              <div className="grow">
                <b>{strike.name}</b>
                <small>
                  {ranks[strike.rank]} · {strike.attr} · {strike.damage}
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
                {strike.attacks.map((bonus, j) => (
                  <button
                    key={j}
                    aria-label={
                      strike.name + " attack " + (j + 1) + " " + plus(bonus)
                    }
                    onClick={() =>
                      open(
                        "Roll check",
                        "strike/" + i + "/" + j + (hunted ? "/prey" : ""),
                      )
                    }
                  >
                    {plus(bonus)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <small>
            First, second and later attacks. Apply situational bonuses, range
            and special effects at the table.
          </small>
        </Card>
      )}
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
        {s.effects.length ? (
          s.effects.map((e) => (
            <div className="row effect" key={e.label}>
              <div className="tile">
                <Icon name="ghost" size={22} />
              </div>
              <button
                className="plain grow"
                onClick={() => open("Condition", e.label)}
              >
                <b>
                  {e.label}{" "}
                  {e.label.toLowerCase() === "off-guard" ? "" : e.value}
                </b>
                <small>
                  {[
                    effectInfo(e.label, e.value, s.build.edition),
                    modifierText(e.adjustment),
                  ]
                    .filter(
                      (x) => x && (!e.adjustment || x !== "Manual tracking"),
                    )
                    .join(" · ")}
                  {e.until ? " · Until " + timeText(e.until) : ""}
                </small>
              </button>
              <Action
                label={"Remove " + e.label}
                icon="close"
                click={() =>
                  run({
                    kind: "condition",
                    label: e.label,
                    value: 0,
                    seconds: 0,
                  })
                }
              />
            </div>
          ))
        ) : (
          <p>No active conditions or effects.</p>
        )}
      </Card>
      <Card title="Quick actions" icon="bolt" className="quick">
        <div className="wrap">
          <Button
            text="Roll check"
            icon="logo"
            click={() => open("Roll check")}
          />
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
  const entries = s.spells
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
  const groups = new Map<string, typeof entries>();
  for (const entry of entries) {
    const x = entry.x;
    const key =
      x.source +
      " · " +
      (x.rank
        ? "Rank " + x.rank
        : "Cantrips · rank " + Math.ceil(s.build.level / 2));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(entry);
  }
  const magic =
    s.progress && classInfo(s.build.role)?.slots
      ? casting(s.build.role, s.progress, s.build.level)
      : null;
  const spellAttr = s.build.role === "Magus" ? "Int" : s.progress?.key;
  const attack = spellAttr ? penalties(s, spellAttr, "Spell attacks").total : 0;
  const dc = spellAttr ? penalties(s, spellAttr, "Spell DC").total : 0;
  return (
    <Card
      title={page}
      icon={ref ? "scroll" : "book"}
      action={
        ref ? undefined : (
          <div className="wrap">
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
          <select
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
          </select>
        )}
        {ref && (
          <select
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
          </select>
        )}
        {ref && (
          <select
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
          </select>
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
          {magic && (
            <div className="grant">
              <b>
                {s.build.role} · Spell attack {plus(magic.spell + attack)} ·
                Spell DC {magic.dc + dc}
              </b>
            </div>
          )}
          <OtherClassStats s={s} onlyMagic />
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
                    <b>{p.label}</b>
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
          {!entries.length && !spellbook.length && (
            <p>{q ? "No matches." : "No spells added yet."}</p>
          )}
          {Array.from(groups, ([key, group]) => (
            <section key={key}>
              <h3>{key}</h3>
              {group.map(({ x, i }) => (
                <div key={i} className="row entry spellentry">
                  <div className="grow">
                    <b>{x.label}</b>
                    <small>
                      {x.prepared
                        ? x.spent
                          ? "Expended · "
                          : "Prepared · "
                        : ""}
                      {x.cost
                        ? x.cost +
                          " (" +
                          s.pools.find((p) => p.label === x.cost)?.current +
                          " left)"
                        : "No cost"}
                    </small>
                  </div>
                  <SpellButtons key={x.label + x.rank} x={x} index={i} />
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </Card>
  );
}
