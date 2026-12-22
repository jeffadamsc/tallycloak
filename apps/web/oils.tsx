import { receivedHealing } from "../../packages/domain/oracle.ts";
import { useState } from "react";
import { oilEffect, oilTarget, oils } from "../../packages/domain/oils.ts";
import { active, unavailable } from "../../packages/domain/turn.ts";
import { healingLimit } from "../../packages/domain/health.ts";
import { counteractResult } from "../../packages/domain/counteract.ts";
import type { Op } from "../../packages/domain/model.ts";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";

export function ApplyOil({ index, label }: { index: number; label: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const spec = oils.get(label)!;
  const eligible = s.items.flatMap((item, i) =>
    i !== index && oilTarget(item, label) ? [{ item, i }] : [],
  );
  const [self, setSelf] = useState(!spec.slot || eligible.length > 0);
  const [selected, choose] = useState("");
  const target =
    selected === ""
      ? eligible.length === 1
        ? eligible[0].i
        : undefined
      : +selected;
  const [rank, setRank] = useState("");
  const dice = useDice(spec.heal);
  const paralyzed = active(s, "Paralyzed");
  const counter = spec.counter && (!self || paralyzed);
  const dc = self ? paralyzed?.sourceDC : undefined;
  const level = self ? paralyzed?.sourceRank : undefined;
  const roll = useD20(
    spec.counter?.[1] ?? 0,
    dc ? String(dc) : "",
    "Counteract",
  );
  const result =
    counter && roll.grade
      ? counteractResult(
          spec.counter![0],
          roll.grade,
          level ?? (rank ? +rank : undefined),
        )
      : undefined;
  const [assisted, setAssisted] = useState(false);
  const restore =
    self &&
    label === "Salve of Antiparalysis (Greater)" &&
    active(s, "Petrified");
  const canAssist = self && spec.counter && (paralyzed || restore);
  const ally = !!canAssist && assisted;
  const blocked = !ally && unavailable(s, 1, label);
  const ready =
    !blocked &&
    (!spec.slot || !self || target !== undefined) &&
    (!spec.heal || !!dice.value) &&
    (!counter || !!result);
  const remove = (name: string): Op[] =>
    s.effects
      .filter((e) => e.label === name)
      .map((e) => ({
        kind: "condition",
        label: name,
        value: 0,
        seconds: 0,
        origin: e.origin,
      }));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        const ops: Op[] = [
          {
            kind: "activity",
            label: ally ? "Ally applies " + label : label,
            cost: ally ? 0 : 1,
            timing: ally ? "Automatic" : undefined,
            detail: result ?? (self ? "Apply here" : "Apply to another target"),
          },
        ];
        if (spec.heal && dice.value) {
          ops.push(...dice.ops(label));
          if (self)
            ops.push({ kind: "heal", amount: dice.value.total, magical: true });
        }
        if (counter) ops.push(roll.op("Counteract paralysis"));
        if (self) {
          if (counter && result?.startsWith("Counteracted"))
            ops.push({
              kind: "condition",
              label: "Paralyzed",
              value: 0,
              seconds: 0,
              origin: paralyzed!.origin,
            });
          if (restore) ops.push(...remove("Petrified"));
          ops.push(...oilEffect(s, label, target));
        }
        run([...ops, { kind: "use", index }]);
      }}
    >
      <div className="actionbrief">
        <b>
          {ally ? "1 ally action" : "1 action"} ·{" "}
          {spec.hands === 1 ? "1 hand" : "2 hands"} · use one dose
        </b>
        <span>{spec.hint}</span>
        {!!spec.seconds && (
          <span>
            {spec.seconds < 60
              ? "1 round"
              : spec.seconds >= 3600
                ? spec.seconds / 3600 + " h"
                : spec.seconds / 60 + " min"}
          </span>
        )}
      </div>
      <label className="row">
        <input
          type="checkbox"
          checked={self}
          onChange={(e) => setSelf(e.target.checked)}
        />
        {spec.slot
          ? "Apply to my equipment"
          : spec.heal
            ? "Apply to me · I have void healing"
            : "Track on my sheet"}
      </label>
      {canAssist && (
        <label className="row">
          <input
            type="checkbox"
            checked={assisted}
            onChange={(e) => setAssisted(e.target.checked)}
          />
          An ally applies this dose to me
        </label>
      )}
      {restore && <b>Petrified ends when the salve is applied.</b>}
      {self &&
        spec.slot &&
        (eligible.length ? (
          <label>
            Item
            <Select
              value={target ?? ""}
              onChange={(e) => choose(e.target.value)}
            >
              {eligible.length > 1 && <option value="">Choose…</option>}
              {eligible.map(({ item, i }) => (
                <option key={i} value={i}>
                  {item.label}
                </option>
              ))}
            </Select>
          </label>
        ) : (
          <small>
            No eligible item. Apply to another target to spend the dose only.
          </small>
        ))}
      {spec.heal && (
        <>
          <Dice dice={dice} preset title="Healing" />
          {self && dice.value && (
            <b>
              HP {s.hp} →{" "}
              {Math.max(
                s.hp,
                Math.min(
                  healingLimit(s),
                  s.hp + receivedHealing(s, dice.value.total, true),
                ),
              )}
            </b>
          )}
        </>
      )}
      {counter && (
        <>
          <label>
            Effect rank
            <input
              type="number"
              min={1}
              max={10}
              readOnly={!!level}
              value={level ?? rank}
              onChange={(e) => setRank(e.target.value)}
            />
          </label>
          <D20
            title="Counteract"
            dcLabel="Effect DC (if known)"
            report="check"
            roll={roll}
            fixedDC={!!dc}
            lockedDC={!!dc}
          />
          {result && <b>{result}</b>}
        </>
      )}
      {blocked && <p>{blocked}</p>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
