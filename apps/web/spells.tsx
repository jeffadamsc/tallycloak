import { Select } from "./dropdown.tsx";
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
  slotName,
  spellSource,
  suggestMagic,
  type MagicRank,
} from "../../packages/domain/spells.ts";
import { useApp, Footer } from "./shared.tsx";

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
  for (const spell of s.spells) add(spell);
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
export function selectedMagic(rows: MagicRank[]) {
  return rows
    .map((g) => ({ ...g, labels: g.labels.filter(Boolean) }))
    .filter((g) => g.labels.length);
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
        const title =
          (mode === "study"
            ? s.build.role === "Witch"
              ? "Familiar learns · "
              : "Spellbook · "
            : mode === "curriculum"
              ? "Curriculum · "
              : "") + (rank ? "Rank " + rank : "Cantrips");
        return (
          <details className="spellpick" key={(mode ?? "slots") + rank}>
            <summary>
              {title} · {assigned.length + labels.filter(Boolean).length}/
              {capacity}
              <small>
                {labels.filter(Boolean).join(" · ") || "No new selections"}
              </small>
            </summary>
            <div className="pickgrid">
              {labels.map((x, i) => (
                <label key={i}>
                  {title} · {i + 1}
                  <Select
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
                        disabled={
                          item.label !== x &&
                          (((!prepared || !rank || mode === "study") &&
                            labels.includes(item.label)) ||
                            (mode === "study" &&
                              picks.some(
                                (g) =>
                                  g !== row && g.labels.includes(item.label),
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
              ))}
            </div>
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
export function SpellButtons({ x, index }: { x: Spell; index: number }) {
  const { v, run, open } = useApp(),
    s = spellSource(v.state, x);
  const [at, change] = useState(x.rank);
  const ranks = Array.from({ length: 10 }, (_, i) => i + 1).filter((r) => {
    if (r === x.rank) return true;
    if (!x.signature) return false;
    try {
      return castCost(s, x, r) === slotName(s, r);
    } catch {
      return false;
    }
  });
  const rank = ranks.includes(at) ? at : x.rank;
  const cost = rank === x.rank ? x.cost : slotName(s, rank);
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
              {s.pools.find((p) => p.label === slotName(s, n))?.current} left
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
