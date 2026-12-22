import { useState } from "react";
import { durationText } from "../../packages/content/play.ts";
import { casterDuration } from "../../packages/content/spell-durations.ts";
import { spellSelfEffect } from "../../packages/content/spell-guides.ts";
import {
  degrees,
  rollDice,
  scaleRoll,
  type Degree,
} from "../../packages/domain/dice.ts";
import { damageFactor } from "../../packages/domain/play.ts";
import {
  casterGuide,
  sorcererCast,
} from "../../packages/domain/spell-effects.ts";
import type { Op, Spell, State } from "../../packages/domain/model.ts";
import { Select } from "./dropdown.tsx";

type Cast = {
  s: State;
  key: string;
  rank: number;
  spell?: Spell;
  grade?: Degree;
  dc?: number;
};

// Target saves share one unscaled roll. Shards assigned to different creatures
// instead get independent damage rolls, each with its own bonuses.
export function useSpellTargets({
  s,
  key,
  rank,
  spell,
  grade,
  dc,
  count,
  actions,
  total,
}: Cast & { count: number; actions: number; total?: number }) {
  const [second, save] = useState<Degree | "">("");
  const [split, distribute] = useState<{
    count: number;
    shards: number;
    parts: number[];
    rolls?: ReturnType<typeof rollDice>[];
  }>();
  const ops: Op[] = [];
  const shared = key === "electric arc" && count === 2;
  const barrage = key === "force barrage" && count > 1;
  let controls,
    detail = "";
  if (shared) {
    detail = [grade, second]
      .map((result, i) => {
        const factor = damageFactor("Reflex", true, result || undefined);
        const damage =
          total !== undefined && result
            ? scaleRoll(total, factor) + " electricity"
            : factor === 0
              ? "0 damage"
              : factor === 2
                ? "double damage"
                : factor === 0.5
                  ? "half damage"
                  : "full damage";
        return (
          "Target " +
          (i + 1) +
          " · " +
          (result ? result + " · " + damage : "Resolve at the table")
        );
      })
      .join(" · ");
    controls = (
      <>
        <label>
          Target 2 · basic Reflex save {dc && " · DC " + dc}
          <Select
            value={second}
            onChange={(e) => save(e.target.value as Degree | "")}
          >
            <option value="">Resolve at the table</option>
            {degrees.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
        <small>
          Enter the first target’s result above and the second here. Roll once
          for both before resistances.
        </small>
        <b aria-live="polite">{detail}</b>
      </>
    );
  }
  if (barrage) {
    const shards = actions * Math.ceil(rank / 2);
    const current =
      split?.shards === shards && split.count === count ? split : undefined;
    const parts =
      current?.parts ??
      Array.from({ length: count }, (_, i) =>
        i === 0 ? shards - count + 1 : 1,
      );
    const formulas = parts.map(
      (n) => casterGuide(s, key, rank, actions, undefined, spell, n)!.damage!,
    );
    // One die per shard, in target order. Preserve the faces in one operation
    // even at rank 9+, where a single cast can have 15 different recipients.
    if (current?.rolls)
      ops.push({
        kind: "dice",
        label: "Shard dice before modifiers",
        formula: shards + "d4",
        faces: current.rolls.flatMap((roll) => roll.faces),
      });
    const rows = parts.map((n, i) => {
      const roll = current?.rolls?.[i];
      const target = "Target " + (i + 1);
      return (
        target +
        " · " +
        n +
        (n === 1 ? " shard" : " shards") +
        " · " +
        formulas[i] +
        (roll ? " = " + roll.total + " force" : "")
      );
    });
    detail =
      count <= 6
        ? rows.join(" · ")
        : parts
            .map((n, i) => {
              const roll = current?.rolls?.[i];
              return (
                "T" +
                (i + 1) +
                " ×" +
                n +
                " " +
                (roll ? roll.total + " force" : formulas[i])
              );
            })
            .join(", ");
    controls = (
      <>
        <small>
          Split {shards} shards. The last target gets the remaining shards. Roll
          here or resolve each total at the table.
        </small>
        {rows.map((row, i) => {
          const available =
            shards -
            parts.slice(0, i).reduce((sum, n) => sum + n, 0) -
            (count - i - 1);
          return (
            <div key={i}>
              {i < count - 1 && available > 1 && (
                <label>
                  Shards for target {i + 1}
                  <Select
                    value={parts[i]}
                    onChange={(e) => {
                      const next = parts.map((n, j) =>
                        j < i ? n : j === i ? +e.target.value : 1,
                      );
                      next[count - 1] +=
                        shards - next.reduce((sum, n) => sum + n, 0);
                      distribute({ parts: next, shards, count });
                    }}
                  >
                    {Array.from({ length: available }, (_, j) => (
                      <option key={j}>{j + 1}</option>
                    ))}
                  </Select>
                </label>
              )}
              <b>{row}</b>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() =>
            distribute({
              parts,
              shards,
              count,
              rolls: formulas.map((formula) => rollDice(formula)),
            })
          }
        >
          {current?.rolls ? "Reroll per target" : "Roll per target"}
        </button>
      </>
    );
  }
  return { shared, barrage, controls, detail, ops };
}

const memory = "Ancestral Memories · ";
const attackMemory = memory + "Next spell attack";

export function useCastReminders({
  s,
  key,
  rank,
  spell,
  grade,
  dc,
  variant,
  outcome,
  self,
  save,
  attack,
}: Cast & {
  variant?: string;
  outcome?: string;
  self: boolean;
  save: boolean;
  attack: boolean;
}) {
  const [tracking, track] = useState(false);
  const [description, describe] = useState("");
  const [bulk, setBulk] = useState("");
  const [defense, choose] = useState("");
  const [used, consume] = useState(false);
  const ops: Op[] = [];
  const log: string[] = [];
  const bloodline = sorcererCast(s, spell)?.bloodline;
  const imperial = bloodline === "Imperial";
  if (imperial && defense) {
    log.push("Imperious Defense · +1 status to " + defense);
    ops.push({
      kind: "condition",
      label: "Imperious Defense",
      value: 1,
      seconds: 6,
      adjustment: { targets: [defense], type: "status", amount: 1 },
    });
  }
  const pending = s.effects.find(
    (e) =>
      !e.origin &&
      !!e.until &&
      e.until <= s.time + 6 &&
      ((save && e.label.startsWith(memory + "Enemy save −")) ||
        (attack &&
          e.label === attackMemory &&
          e.adjustment?.targets.includes("Spell attacks"))),
  );
  if (pending && (used || attack)) {
    ops.push({ kind: "condition", label: pending.label, value: 0, seconds: 0 });
    log.push("Used " + pending.label);
  }
  const enemy = key === "ancestral memories" && variant === "Enemy save";
  const power = rank >= 8 ? 3 : rank >= 5 ? 2 : 1;
  const hand = key === "telekinetic hand";
  const fit = key === "laughing fit";
  const image = key === "illusory object";
  const ally = key === "invisibility" && !self;
  const suppression =
    key === "dispel magic" &&
    variant === "Unattended item" &&
    !!outcome?.startsWith("Counteracted");
  const figment = key === "figment";
  const trick = key === "prestidigitation";
  const sustain =
    hand || figment || trick || (fit && grade !== "Critical success");
  const attackBonus = key === "ancestral memories" && !enemy;
  const clock = sustain
    ? casterDuration(key, rank, variant)
    : image || ally
      ? spellSelfEffect(key, rank)?.seconds
      : suppression
        ? 600
        : enemy || attackBonus
          ? 6
          : undefined;
  const subject = description.trim();
  const [base, field, prompt] = (() => {
    switch (key) {
      case "ancestral memories":
        return enemy
          ? [memory + "Enemy save −" + power, "Enemy name", "Track enemy save"]
          : [attackMemory, "", "Apply to me · next spell attack"];
      case "illusory object":
        return ["Illusory Object", "Image description", "Track image"];
      case "invisibility":
        return ["Ally Invisibility", "Ally name", "Track ally"];
      case "dispel magic":
        return ["Suppressed item", "Item name", "Track suppression"];
      case "figment":
        return [
          "Figment · " + (variant ?? "Vision"),
          (variant ?? "Vision") + " description",
        ];
      case "prestidigitation":
        return ["Prestidigitation · " + (variant ?? "Cook"), "Object name"];
      case "telekinetic hand":
        return ["Telekinetic Hand", "Object name"];
      default:
        return ["Laughing Fit", "Enemy name"];
    }
  })();
  const label = [base, subject].filter(Boolean).join(" · ");
  if (tracking && clock !== undefined) {
    const first = sustain ? "Sustaining " + label : label;
    let named = first;
    if (!enemy && !attackBonus) {
      let copy = 1;
      while (
        s.effects.some((e) => e.label.toLowerCase() === named.toLowerCase())
      )
        named = first + " #" + ++copy;
    }
    ops.push({
      kind: "condition",
      label: named,
      value: 1,
      seconds: clock,
      sustain: sustain && s.turn ? true : undefined,
      adjustment: attackBonus
        ? { amount: power, type: "status", targets: ["Spell attacks"] }
        : undefined,
    });
    log.push(named);
  }
  const tooHeavy = hand && +bulk > (rank >= 7 ? 2 : rank >= 3 ? 1 : 0);
  if (hand && bulk) log.push(bulk + " Bulk");
  if (key === "dispel magic" && !variant) log.push("Spell effect");
  if (suppression) log.push("Suppress for 10 minutes");
  return {
    replacesSelf:
      enemy || attackBonus || image || figment || trick || (ally && tracking),
    pending: tooHeavy || (tracking && (ally || enemy) && !subject),
    ops,
    detail: log.join(" · "),
    controls: (
      <>
        {imperial ? (
          <label>
            Blood Magic · Imperious Defense
            <Select value={defense} onChange={(e) => choose(e.target.value)}>
              <option value="">Resolve at the table</option>
              <option value="AC">+1 status to AC</option>
              <option value="Saves">+1 status to saves</option>
            </Select>
            <small>
              This{" "}
              {spell?.cost === "Focus Points"
                ? "bloodline spell"
                : "sorcerous gift"}{" "}
              grants one defense until your next turn.
            </small>
          </label>
        ) : (
          bloodline && (
            <small>
              Blood Magic · Choose a {bloodline} benefit before resolving this
              spell. Apply it at the table.
            </small>
          )
        )}
        {pending &&
          (attack ? (
            <small>
              Use {pending.label}. The status bonus is included in the spell
              attack and expires on this roll.
            </small>
          ) : (
            <label className="row">
              <input
                type="checkbox"
                checked={used}
                onChange={(e) => consume(e.target.checked)}
              />
              Use {pending.label}. Apply the status penalty to this enemy’s roll
              at the table. Your DC stays the same. Check to end the reminder.
            </label>
          ))}
        {hand && (
          <>
            <label>
              Object Bulk
              <Select value={bulk} onChange={(e) => setBulk(e.target.value)}>
                <option value="">Check at the table</option>
                <option value="L">Light or negligible</option>
                <option value="1">1 Bulk</option>
                <option value="2">2 Bulk</option>
                <option value="3">More than 2 Bulk</option>
              </Select>
            </label>
            {tooHeavy && (
              <b>Too heavy at this rank. Choose a lighter unattended object.</b>
            )}
          </>
        )}
        {image && (
          <small>
            Resolve each observer’s disbelief with the GM
            {dc ? " against DC " + dc : ""}. The image stays for others.
          </small>
        )}
        {clock !== undefined && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={tracking}
                onChange={(e) => track(e.target.checked)}
              />
              {prompt ?? "Track Sustain for " + base} · {durationText(clock)}
            </label>
            {tracking && !attackBonus && (
              <label>
                {field}
                <input
                  required={enemy || ally}
                  maxLength={60}
                  pattern="[^<>]*"
                  placeholder={enemy || ally ? "Who is affected?" : "Optional"}
                  value={description}
                  onChange={(e) => describe(e.target.value)}
                />
              </label>
            )}
            {tracking && ally && (
              <small>
                Track only the ally’s timer. Remove the reminder in Overview
                when the ally’s effect ends.
              </small>
            )}
            {tracking && sustain && (
              <small>
                Use Sustain each turn. Outside encounters, remove this reminder
                when you stop.
              </small>
            )}
          </>
        )}
      </>
    ),
  };
}
