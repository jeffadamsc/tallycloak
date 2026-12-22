import { useState } from "react";
import {
  runeCatalogue,
  runeById,
  invocation,
  compatibleMark,
} from "../../packages/content/runic.ts";
import {
  runicLimits,
  runeName,
  etchedCount,
  traced,
} from "../../packages/domain/runic.ts";
import type { Op } from "../../packages/domain/model.ts";
import { useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
type Entry = Extract<Op, { kind: "traceRune" }>["entry"];
export function Runic() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const r = s.runic ?? { known: [], active: [] };
  const limits = runicLimits(s);
  const [pick, select] = useState(0),
    [who, setTarget] = useState(""),
    [parent, setBase] = useState(0);
  const [distance, range] = useState(false),
    [tools, confirm] = useState(false),
    [preparing, prepare] = useState(false);
  const [batch, queue] = useState<Entry[]>([]),
    [trigger, setTrigger] = useState("");
  const [second, add] = useState(""),
    [next, move] = useState(""),
    [extra, setExtra] = useState("");
  const options = runeCatalogue.filter((x) => x.level <= s.build.level);
  const id = r.known.find((x) => x === pick) ?? r.known[0];
  const chosen = runeById(id),
    bases = r.active
      .map((x, i) => ({ x, i }))
      .filter(({ x }) => !x.mark && compatibleMark(id, x.id));
  const base = bases.find((x) => x.i === parent) ?? bases[0];
  const entry: Entry = {
    id,
    bearer: chosen?.mark ? base?.x.bearer : who.trim(),
    base: chosen?.mark ? base?.i : undefined,
    trigger: id === 39 ? trigger.trim() : undefined,
  };
  const ok = !!entry.bearer && (id !== 39 || !!entry.trigger);
  const canPrep = !s.turn && s.runic?.prep === s.time;
  function invoke(index: number, reaction = false) {
    const indices =
      second !== "" && +second !== index && !reaction
        ? [index, +second]
        : [index];
    const marks = indices.map((i) => r.active[i].mark?.id);
    run({
      kind: "invokeRunes",
      indices,
      reaction: reaction ? true : undefined,
      nextBearer: marks.includes(21) ? next.trim() || undefined : undefined,
      extra:
        !reaction && marks.includes(17) && extra !== "" ? +extra : undefined,
    });
    add("");
    setExtra("");
  }
  return (
    <details className="adjust">
      <summary>
        Runes · {r.known.length}/{limits.known} known · {etchedCount(r)}/
        {limits.etched} etched
      </summary>
      {!s.turn && (
        <details>
          <summary>Repertoire</summary>
          <small>
            Choose runes as you learn them. Confirm retraining before replacing
            a choice.
          </small>
          {options.map((x) => (
            <label key={x.id} className="row">
              <input
                type="checkbox"
                checked={r.known.includes(x.id)}
                disabled={
                  !r.known.includes(x.id) && r.known.length >= limits.known
                }
                onChange={(e) =>
                  run({
                    kind: "runicBook",
                    ids: e.target.checked
                      ? [...r.known, x.id]
                      : r.known.filter((i) => i !== x.id),
                  })
                }
              />
              {x.name} · {x.usage}
            </label>
          ))}
        </details>
      )}
      {chosen && (
        <>
          <label>
            Known rune
            <Select value={id} onChange={(e) => select(+e.target.value)}>
              {r.known.map((i) => (
                <option key={i} value={i}>
                  {runeById(i).name}
                </option>
              ))}
            </Select>
          </label>
          <a
            href={"https://2e.aonprd.com/RunesmithRunes.aspx?ID=" + id}
            target="_blank"
            rel="noreferrer"
          >
            {chosen.name} · {chosen.usage}
          </a>
          <small>{invocation(id, s.build.level)}</small>
          {chosen.mark ? (
            <label>
              Base rune
              <Select
                value={base?.i ?? ""}
                onChange={(e) => setBase(+e.target.value)}
              >
                {!bases.length && (
                  <option value="">Apply a compatible base first</option>
                )}
                {bases.map(({ x, i }) => (
                  <option key={i} value={i}>
                    {runeName(x)}
                  </option>
                ))}
              </Select>
            </label>
          ) : (
            <label>
              Rune bearer
              <input
                maxLength={140}
                value={who}
                onChange={(e) => setTarget(e.target.value)}
              />
            </label>
          )}
          {id === 39 && (
            <label>
              Trigger
              <input
                maxLength={140}
                value={trigger}
                onChange={(e) => setTrigger(e.target.value)}
              />
            </label>
          )}
          <label className="row">
            <input
              type="checkbox"
              checked={distance}
              onChange={(e) => range(e.target.checked)}
            />
            At range · within 30 feet
          </label>
          <button
            disabled={!ok}
            onClick={() =>
              run({
                kind: "traceRune",
                entry,
                ranged: distance ? true : undefined,
              })
            }
          >
            Trace Rune · {distance ? "2 actions" : "1 action"}
          </button>
          {!s.turn && (
            <details>
              <summary>Etch runes</summary>
              <label className="row">
                <input
                  type="checkbox"
                  checked={tools}
                  onChange={(e) => confirm(e.target.checked)}
                />
                Artisan’s toolkit or eligible Smithing Weapons
              </label>
              {canPrep && (
                <label className="row">
                  <input
                    type="checkbox"
                    checked={preparing}
                    onChange={(e) => prepare(e.target.checked)}
                  />
                  During daily preparations
                </label>
              )}
              {batch.map((x, i) => (
                <button
                  key={i}
                  onClick={() => queue(batch.filter((_, j) => i !== j))}
                >
                  Remove {runeById(x.id).name} · {x.bearer}
                </button>
              ))}
              <button
                disabled={!ok || batch.length >= limits.etched}
                onClick={() => queue([...batch, entry])}
              >
                Add to batch
              </button>
              <button
                disabled={!tools || !batch.length}
                onClick={() => {
                  run({
                    kind: "etchRunes",
                    entries: batch,
                    toolkit: true,
                    preparing: canPrep && preparing ? true : undefined,
                  });
                  queue([]);
                }}
              >
                Etch · {canPrep && preparing ? "preparations" : "10 minutes"}
              </button>
              <small>Above the limit, the oldest etched rune fades.</small>
            </details>
          )}
        </>
      )}
      {r.active.length > 0 && (
        <small>Invoke within 30 feet. Apply duplicate effects only once.</small>
      )}
      {r.active.length > 1 && (
        <label>
          Also invoke
          <Select value={second} onChange={(e) => add(e.target.value)}>
            <option value="">No second rune</option>
            {r.active.map((x, i) => (
              <option key={i} value={i}>
                {runeName(x)}
              </option>
            ))}
          </Select>
        </label>
      )}
      {r.active.some((x) => x.mark?.id === 17) && (
        <label>
          Succession
          <Select value={extra} onChange={(e) => setExtra(e.target.value)}>
            <option value="">No extra rune</option>
            {r.active.map((x, i) => (
              <option key={i} value={i}>
                {runeName(x)}
              </option>
            ))}
          </Select>
        </label>
      )}
      {r.active.some((x) => x.mark?.id === 21) && (
        <label>
          Continuum · new bearer
          <input value={next} onChange={(e) => move(e.target.value)} />
        </label>
      )}
      {r.active.map((x, i) => (
        <div className="resolution" key={i}>
          <b>{runeName(x)}</b>
          <small>
            {traced(x)
              ? x.turn
                ? "Through turn " + x.turn
                : "Traced · " + (x.until! - s.time) + "s"
              : "Etched"}{" "}
            · {invocation(x.id, s.build.level, x.mark?.id)}
          </small>
          <button onClick={() => invoke(i)}>
            Invoke {runeById(x.id).name} · 1 action
          </button>
          {x.mark?.id === 39 && (
            <button onClick={() => invoke(i, true)}>
              Reaction · {x.mark.trigger}
            </button>
          )}
          <button
            className="link"
            onClick={() => run({ kind: "removeRune", index: i })}
          >
            Remove rune
          </button>
        </div>
      ))}
    </details>
  );
}
