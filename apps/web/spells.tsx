import { Select } from "./dropdown.tsx";
import { spellGuide, spellModes } from "../../packages/content/spell-guides.ts";
import {
  describeLimits,
  spellLimits,
} from "../../packages/content/spell-limits.ts";
import { actionCost } from "../../packages/domain/turn.ts";
import { playSpells, type PlaySpell } from "../../packages/domain/gm-grants.ts";
import { GrantRow } from "./gm-grants.tsx";
import { classInfo, casting } from "../../packages/domain/builder.ts";
import { castingInfo } from "../../packages/domain/play.ts";
import { penalties } from "../../packages/domain/engine.ts";
import { plus } from "../../packages/domain/model.ts";
import { otherState } from "../../packages/domain/dual.ts";
import { useState } from "react";
import type { Spell, State } from "../../packages/domain/model.ts";
import {
  spellChoices,
  magicChoices,
  canSign,
  canAmp,
  castCost,
  spellSource,
  suggestMagic,
  type MagicRank,
} from "../../packages/domain/spells.ts";
import { useApp, Footer } from "./shared.tsx";

export function PendingProfile() {
  const {
    v: { state: s },
    open,
  } = useApp();
  if (s.progress || s.build.edition !== "Remaster") return null;
  return (
    <div className="grant">
      <b>Skill modifiers, spell attacks and spell DCs need confirmation.</b> You
      can keep tracking manually or confirm these values and still level up in
      Pathbuilder.{" "}
      <button className="link" onClick={() => open("Review current level")}>
        Review current level
      </button>
    </div>
  );
}

export function CastingStats({
  s,
  onlyMagic,
}: {
  s: State;
  onlyMagic?: boolean;
}) {
  const p = s.progress;
  if (!p) return null;
  const secondary = p.origin?.dual;
  const rows = new Map<string, NonNullable<ReturnType<typeof castingInfo>>>();
  const add = (spell?: Spell) => {
    const value = castingInfo(s, spell)!;
    rows.set(value.source + " · " + value.attr, value);
  };
  if (classInfo(s.build.role)?.slots) add();
  if (secondary && classInfo(secondary.role)?.slots)
    add({ source: secondary.role, label: "", rank: 0, cost: null });
  for (const spell of playSpells(s)) add(spell);
  const other =
    secondary && !onlyMagic
      ? casting(secondary.role, otherState(s).progress!, s.build.level)
          .classDC + penalties(s, secondary.key, "Class DC").total
      : undefined;
  return (
    <>
      {secondary &&
        other !== undefined &&
        ![...rows.values()].some((row) => row.source === secondary.role) && (
          <div className="grant">
            <b>
              {secondary.role} · Class DC {other}
            </b>
          </div>
        )}
      {[...rows].map(([key, row]) => (
        <div className="grant" key={key}>
          <b>
            {row.source}
            {other !== undefined &&
              row.source === secondary?.role &&
              " · Class DC " + other}
            {" · Spell attack " +
              plus(row.attack) +
              " · Spell DC " +
              row.dc +
              " · " +
              row.attr}
          </b>
        </div>
      ))}
    </>
  );
}
// Keep choices by caster, rank and purpose. A name or gear edit must never
// substitute suggestions for the player's choices, including empty slots.
export function revisedMagic(
  next: State,
  prior: { first: string; second?: string } | undefined,
  picks: MagicRank[],
) {
  const rows = suggestMagic(next);
  const removed: string[] = [];
  if (!prior) return { rows, removed };
  const owner = (s: State, row: MagicRank) =>
    row.second ? s.progress?.origin?.dual?.role : s.build.role;
  for (const old of picks) {
    const caster = old.second ? prior.second : prior.first;
    const row = rows.find(
      (g) =>
        owner(next, g) === caster && g.mode === old.mode && g.rank === old.rank,
    );
    const choices = row
      ? magicChoices(row.second ? otherState(next) : next, row).options
      : [];
    old.labels.forEach((label, i) => {
      const fits = row && i < row.labels.length;
      const valid = fits && (!label || choices.some((x) => x.label === label));
      if (fits) row.labels[i] = valid ? label : "";
      if (!valid && label)
        removed.push(
          caster +
            " · " +
            (old.rank ? "Rank " + old.rank : "Cantrip") +
            " · " +
            label,
        );
    });
  }
  // A new preparation can already teach a spell in a retained study slot.
  for (const row of rows.filter((g) => g.mode === "study")) {
    row.labels.forEach((label, i) => {
      if (
        label &&
        rows.some(
          (other) =>
            other !== row &&
            other.second === row.second &&
            other.labels.includes(label),
        )
      ) {
        row.labels[i] = "";
        removed.push(owner(next, row) + " · Already learned · " + label);
      }
    });
  }
  return { rows, removed };
}

export function selectedMagic(rows: MagicRank[]) {
  return rows
    .map((g) => ({ ...g, labels: g.labels.filter(Boolean) }))
    .filter((g) => g.labels.length);
}
function spellDetail(name: string, row: MagicRank, level: number) {
  const key = name.toLowerCase();
  const rank = row.rank || Math.max(1, Math.ceil(level / 2));
  const guide = spellGuide(name, rank);
  if (!guide)
    return "No local spell guide. Check the spell entry with your GM.";
  const mode = spellModes(key, rank)?.[0];
  const limits = describeLimits(spellLimits(key, rank, guide.actions, mode));
  const actions = actionCost(
    guide.actions,
    guide.minutes ? "Exploration" : undefined,
    guide.minutes,
  );
  const cost = !row.rank
    ? "Cantrip · at will"
    : "1 rank " +
      rank +
      (row.mode === "curriculum" ? " curriculum" : "") +
      " slot";
  const defense = guide.attackDC
    ? "Spell attack vs " + guide.attackDC + " DC"
    : guide.defense === "None"
      ? "No standard save"
      : guide.defense === "AC"
        ? "Spell attack vs AC"
        : (guide.basic ? "Basic " : "") + guide.defense + " save";
  return [
    row.mode === "study" ? "Learn only · when cast, " + cost : cost,
    guide.variable
      ? guide.variable.join("/") + " actions (showing " + actions + ")"
      : actions,
    mode,
    limits ||
      (key === "shield"
        ? "Self"
        : "Check range and targets in the spell entry"),
    defense,
    guide.damage &&
      [guide.damage, guide.type, "damage"].filter(Boolean).join(" "),
    guide.healing && "Heal " + guide.healing,
    guide.hint.split(/(?<=\.) /)[0],
  ]
    .filter(Boolean)
    .join(" · ");
}
export function SpellPicks({
  s,
  picks,
  set,
  defaults,
}: {
  s: State;
  picks: MagicRank[];
  defaults?: MagicRank[];
  set: (x: MagicRank[]) => void;
}) {
  const [expanded, expand] = useState<Record<string, boolean>>({});
  if (!picks.length) return null;
  if (s.progress?.origin?.dual) {
    const first = {
      ...s,
      progress: {
        ...s.progress,
        origin: { ...s.progress.origin, dual: undefined },
      },
    };
    const second = otherState(s);
    return (
      <>
        {[first, second].map((hero, i) => {
          const filter = (list: MagicRank[]) =>
            list
              .filter((x) => !!x.second === !!i)
              .map(({ second, ...row }) => row);
          const rows = filter(picks);
          if (!rows.length) return null;
          return (
            <section key={hero.build.role}>
              <b>{hero.build.role}</b>
              <SpellPicks
                s={hero}
                picks={rows}
                defaults={defaults && filter(defaults)}
                set={(updated) => {
                  const rest = picks.filter((x) => !!x.second !== !!i);
                  set(
                    i
                      ? [
                          ...rest,
                          ...updated.map((x) => ({ ...x, second: true })),
                        ]
                      : [...updated, ...rest],
                  );
                }}
              />
            </section>
          );
        })}
      </>
    );
  }
  const { tradition, prepared } = spellChoices(s, 0);
  return (
    <div className="fieldblock">
      <div className="planheading">
        <h3>
          {tradition} · {prepared ? "Daily spells" : "Repertoire"}
        </h3>
        <button
          type="button"
          className="link"
          onClick={() => set(defaults ?? suggestMagic(s))}
        >
          Suggest spells
        </button>
        <button
          type="button"
          className="link"
          onClick={() =>
            set(picks.map((g) => ({ ...g, labels: g.labels.map(() => "") })))
          }
        >
          Clear spells
        </button>
      </div>
      <small>
        Expand a rank to change selections. Check rarity and access.{" "}
        {prepared
          ? "Spellbook choices are learned only. Each daily selection prepares a copy. Review special access and any remaining slots."
          : "Choose signature spells on the Spells page from level 3."}
      </small>
      {picks.map((row) => {
        const { rank, labels, mode } = row;
        const { options, capacity, assigned } = magicChoices(s, row);
        const key = (mode ?? "slots") + rank;
        const details = new Map(
          (expanded[key] ? options : []).map((item) => [
            item.label,
            spellDetail(item.label, row, s.build.level),
          ]),
        );
        const title =
          (mode === "study"
            ? s.build.role === "Witch"
              ? "Familiar learns · "
              : "Spellbook · "
            : mode === "curriculum"
              ? "Curriculum · "
              : "") + (rank ? "Rank " + rank : "Cantrips");
        return (
          <details
            className="spellpick"
            key={key}
            onToggle={(e) => {
              const open = e.currentTarget.open;
              expand((previous) => ({ ...previous, [key]: open }));
            }}
          >
            <summary>
              {title} · {assigned.length + labels.filter(Boolean).length}/
              {capacity}
              <small>
                {labels.filter(Boolean).join(" · ") || "No new selections"}
              </small>
            </summary>
            {expanded[key] && (
              <div className="pickgrid">
                {labels.map((x, i) => (
                  <div key={i}>
                    <label>
                      {title} · {i + 1}
                      <Select
                        aria-label={title + " · " + (i + 1)}
                        value={x}
                        onChange={(e) =>
                          set(
                            picks.map((g) =>
                              g.rank === rank && g.mode === mode
                                ? {
                                    ...g,
                                    labels: labels.map((v, j) =>
                                      i === j ? e.target.value : v,
                                    ),
                                  }
                                : g.mode === "study" && mode !== "study"
                                  ? {
                                      ...g,
                                      labels: g.labels.map((x) =>
                                        x === e.target.value ? "" : x,
                                      ),
                                    }
                                  : g,
                            ),
                          )
                        }
                      >
                        <option value="">Leave open</option>
                        {options.map((item) => (
                          <option
                            key={item.label}
                            value={item.label}
                            data-detail={details.get(item.label)}
                            disabled={
                              item.label !== x &&
                              (((!prepared || !rank || mode === "study") &&
                                labels.includes(item.label)) ||
                                (mode === "study" &&
                                  picks.some(
                                    (g) =>
                                      g !== row &&
                                      g.labels.includes(item.label),
                                  )))
                            }
                          >
                            {item.label}
                            {item.rank < rank
                              ? (mode === "study"
                                  ? " · rank "
                                  : " · heightened from ") + item.rank
                              : ""}
                          </option>
                        ))}
                      </Select>
                    </label>
                    {x && <small>{details.get(x)}</small>}
                  </div>
                ))}
              </div>
            )}
          </details>
        );
      })}
    </div>
  );
}
export function ChooseSpells() {
  const { v, run } = useApp(),
    s = v.state;
  const [choices, set] = useState(() => suggestMagic(s));
  const ranks = selectedMagic(choices);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run({ kind: "spellPlan", ranks });
      }}
    >
      <SpellPicks s={s} picks={choices} set={set} />
      <Footer title="Review spells" disabled={!ranks.length} />
    </form>
  );
}
type RankGroup = {
  heading: string;
  order: number;
  entries: { x: PlaySpell; i: number }[];
};

function spellRanks(s: State) {
  const groups = new Map<string, RankGroup>();
  playSpells(s).forEach((x, i) => {
    if (x.gm) {
      if (!groups.has("gm"))
        groups.set("gm", { heading: "GM granted", order: -1, entries: [] });
      groups.get("gm")!.entries.push({ x, i });
      return;
    }
    const focus = x.cost === "Focus Points";
    const cantrip = !x.rank && !x.cost;
    // Pathbuilder numbers each prepared copy separately. Keep the actual
    // pool on each spell, combining copies only for the rank display.
    const pool = x.prepared ? x.cost?.replace(/( · R\d+) #\d+$/, "$1") : x.cost;
    const label = pool?.replace(/ · R(\d+)$/, " · Rank $1") ?? x.source;
    const heading = cantrip
      ? "Cantrips"
      : focus
        ? "Focus spells"
        : label.endsWith(" · Rank " + x.rank)
          ? label
          : label + " · Rank " + x.rank;
    const key = JSON.stringify([
      cantrip || focus ? heading : (pool ?? x.source),
      cantrip || focus ? null : x.rank,
      !!x.prepared,
      !!x.cost,
    ]);
    if (!groups.has(key))
      groups.set(key, { heading, order: focus ? 11 : x.rank, entries: [] });
    groups.get(key)!.entries.push({ x, i });
  });
  return [...groups.values()].sort(
    (a, b) => a.order - b.order || a.heading.localeCompare(b.heading),
  );
}

function rankStatus(s: State, group: RankGroup) {
  const { x } = group.entries[0];
  if (x.gm)
    return {
      count: "No slot cost",
      note: "Each spell tracks its own uses. Long Rest restores limited uses.",
    };
  if (!x.cost)
    return x.rank
      ? {
          count: "No slot cost",
          note: "Check any other limits on this ability.",
        }
      : {
          count: "At will",
          note:
            "Heightened to rank " +
            Math.max(1, Math.ceil(s.build.level / 2)) +
            ". Casting a cantrip uses no spell slot.",
        };
  const focus = x.cost === "Focus Points";
  const pool = s.pools.find((p) => p.label === x.cost)!;
  let left = pool.current,
    total = pool.max;
  if (x.prepared) {
    const ready = new Map<string, number>();
    for (const { x: copy } of group.entries)
      if (!copy.spent && copy.cost)
        ready.set(copy.cost, (ready.get(copy.cost) ?? 0) + 1);
    left = s.pools.reduce(
      (n, p) => n + Math.min(p.current, ready.get(p.label) ?? 0),
      0,
    );
    total = group.entries.length;
  }
  return {
    empty: left === 0,
    count:
      left +
      " / " +
      total +
      (focus
        ? " Focus Points left"
        : total === 1
          ? " cast left"
          : " casts left"),
    note: x.prepared
      ? "Prepared copies · Each cast spends only the copy you choose."
      : focus
        ? "Heightened to rank " +
          Math.max(1, Math.ceil(s.build.level / 2)) +
          ". These spells share Focus Points. Refocus to recover points."
        : / · (?:R|Rank )\d+$/.test(x.cost)
          ? "Shared slots · Casting any spell at this rank spends one slot from this pool."
          : "Each cast spends one use of " + x.cost + ".",
  };
}

export function SpellRanks({
  s,
  query,
  hasBookResults,
}: {
  s: State;
  query: string;
  hasBookResults: boolean;
}) {
  // Search filters the rows, never the remaining casts or total capacity.
  const groups = spellRanks(s).flatMap((group) => {
    const rows = group.entries
      .filter(({ x }) =>
        (x.label + " " + x.source).toLowerCase().includes(query.toLowerCase()),
      )
      .sort((a, b) => a.x.label.localeCompare(b.x.label));
    return rows.length ? [{ group, rows }] : [];
  });
  if (!groups.length && !hasBookResults)
    return <p>{query ? "No matches." : "No spells added yet."}</p>;
  return groups.map(({ group, rows }) => {
    const status = rankStatus(s, group);
    return (
      <section
        className="spell-rank"
        aria-label={group.heading}
        key={group.entries[0].i}
      >
        <h3>{group.heading}</h3>
        <strong
          className={status.empty ? "depleted" : undefined}
          aria-live="polite"
        >
          {status.count}
        </strong>
        <small>{status.note}</small>
        {rows.map(({ x, i }) => {
          if (x.gm) return <GrantRow key={i} grant={x.gm} spellIndex={i} />;
          const spent =
            x.spent ||
            (x.prepared && !s.pools.find((p) => p.label === x.cost)?.current);
          return (
            <div key={i} className="row entry spellentry">
              <div className="grow">
                <b>{x.label}</b>
                <small>
                  {x.prepared
                    ? (spent ? "Expended · " : "Prepared · ") +
                      x.cost?.replace(/ · R(\d+)(?: #\d+)?$/, " · Rank $1")
                    : x.source}
                </small>
              </div>
              <SpellButtons key={x.label + x.rank} x={x} index={i} />
            </div>
          );
        })}
      </section>
    );
  });
}

function SpellButtons({ x, index }: { x: Spell; index: number }) {
  const { v, run, open } = useApp(),
    s = spellSource(v.state, x);
  const [at, change] = useState(x.rank);
  const ranks = Array.from({ length: 10 }, (_, i) => i + 1).filter((r) => {
    if (r === x.rank) return true;
    if (!x.signature) return false;
    try {
      return !!castCost(s, x, r);
    } catch {
      return false;
    }
  });
  const rank = ranks.includes(at) ? at : x.rank;
  const cost = castCost(s, x, rank);
  return (
    <div className="wrap">
      {canSign(s, x) && (
        <button
          aria-pressed={!!x.signature}
          aria-label={"Signature " + x.label}
          onClick={() => run({ kind: "signature", index })}
        >
          {x.signature ? "★ Signature" : "☆ Signature"}
        </button>
      )}
      {x.signature && (
        <Select
          aria-label={"Cast rank for " + x.label}
          value={rank}
          onChange={(e) => change(Number(e.target.value))}
        >
          {ranks.map((n) => (
            <option key={n} value={n}>
              Rank {n} ·{" "}
              {s.pools.find((p) => p.label === castCost(s, x, n))?.current} left
            </option>
          ))}
        </Select>
      )}
      {canAmp(s, x) && (
        <button
          disabled={!s.pools.find((p) => p.label === "Focus Points")?.current}
          onClick={() =>
            s.turn
              ? open("Cast spell", index + "/" + rank + "/amp")
              : run({ kind: "cast", index, amp: true })
          }
        >
          Amp · 1 Focus
        </button>
      )}
      <button
        disabled={
          x.spent || (!!cost && !s.pools.find((p) => p.label === cost)?.current)
        }
        onClick={() =>
          s.turn
            ? open("Cast spell", index + "/" + rank)
            : run({ kind: "cast", index, rank })
        }
      >
        Cast
      </button>
      {!x.grant && (
        <button
          className="link"
          aria-label={"Remove " + x.label}
          onClick={() => run({ kind: "removeSpell", index })}
        >
          Remove
        </button>
      )}
    </div>
  );
}
