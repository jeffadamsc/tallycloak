import { useState } from "react";
import { active, unavailable } from "../../packages/domain/turn.ts";
import { heldItem, gripPenalty } from "../../packages/domain/grip.ts";
import type { State } from "../../packages/domain/model.ts";
import { checkInfo } from "../../packages/domain/play.ts";
import { D20, useD20 } from "./rolls.tsx";
import { die } from "../../packages/domain/dice.ts";
import { Select } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";

export function gripItemName(s: State, index: number) {
  const { label } = s.items[index];
  return s.items.some(
    (item, i) =>
      i !== index &&
      item.label === label &&
      (heldItem(item) || item.grip === "dropped"),
  )
    ? label + " · #" + (index + 1)
    : label;
}

export function heldChoices(s: State) {
  return s.items.flatMap((item, index) =>
    heldItem(item) ? [{ item, index, name: gripItemName(s, index) }] : [],
  );
}

export function GripAction({ index }: { index: number }) {
  const {
    v: { state: s },
    open,
    run,
  } = useApp();
  const item = s.items[index];
  const action = item.grip === "loose" ? "Regrip" : "Pick up";
  const name = action + " " + gripItemName(s, index);
  const remaster = s.build.edition === "Remaster";
  const blocked =
    unavailable(s, 1, "Interact") ||
    (remaster && active(s, "Restrained") ? "Restrained prevents Interact" : "");
  return (
    <button
      aria-label={name}
      disabled={!!blocked}
      title={blocked || "Interact · 1 action"}
      onClick={() =>
        (remaster && active(s, "Grabbed")) ||
        (action === "Pick up" && item.grease?.usage === "pickup")
          ? open("Use action", "Grip/" + index)
          : run({ kind: "grip", action, index })
      }
    >
      {name} · 1 action
    </button>
  );
}

export function GrabbedGrip({ index }: { index: number }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const item = s.items[index];
  const action = item.grip === "loose" ? "Regrip" : "Pick up";
  const [face, changeFace] = useState("");
  const grabbed = s.build.edition === "Remaster" && active(s, "Grabbed");
  const disrupted = !!grabbed && face !== "" && +face < 5;
  const slippery =
    !disrupted && action === "Pick up" && item.grease?.usage === "pickup";
  const [check, select] = useState("Reflex");
  const info = checkInfo(s, check);
  const roll = useD20(info.total, String(item.grease?.dc ?? ""), check);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run([
          ...(slippery ? [roll.op("Grease · " + check)] : []),
          {
            kind: "grip",
            index,
            action,
            face: grabbed ? +face : undefined,
            grade: slippery ? roll.grade : undefined,
          },
        ]);
      }}
    >
      <b>
        {action} {gripItemName(s, index)} · Interact · 1 action
      </b>
      {grabbed && (
        <div className="row">
          <label className="grow">
            Grabbed · DC 5 flat check
            <input
              type="number"
              min={1}
              max={20}
              required
              value={face}
              onChange={(e) => changeFace(e.target.value)}
            />
          </label>
          <button type="button" onClick={() => changeFace(String(die(20)))}>
            Roll d20
          </button>
        </div>
      )}
      {slippery && (
        <>
          <label>
            Grease defense
            <Select
              value={check}
              onChange={(e) => {
                select(e.target.value);
                roll.changeFace("");
              }}
            >
              <option>Reflex</option>
              <option>Acrobatics</option>
            </Select>
          </label>
          <D20
            title={check}
            roll={roll}
            explanation={info.explanation}
            report="check"
          />
        </>
      )}
      <small>
        {disrupted
          ? "Disrupted. Spend the action without changing your grip."
          : "On success you hold the item firmly."}
      </small>
      <Footer
        title="Review"
        disabled={!!(grabbed && !face) || (slippery && !roll.grade)}
      />
    </form>
  );
}

export function useFirmGrip(enabled: boolean) {
  const {
    v: { state: s },
  } = useApp();
  const [index, select] = useState(-1);
  const loose = enabled
    ? s.items.flatMap((item, i) =>
        item.grip === "loose" || item.grease?.usage === "check"
          ? [{ item, i }]
          : [],
      )
    : [];
  const chosen = loose.find((x) => x.i === index)?.item;
  return {
    modifiers: gripPenalty(chosen),
    controls: loose.length > 0 && (
      <label>
        {loose.some(({ item }) => item.grease?.usage === "check")
          ? "Use affected item"
          : "Requires a firm grip"}
        <Select value={index} onChange={(e) => select(+e.target.value)}>
          <option value={-1}>No affected item</option>
          {loose.map(({ i }) => (
            <option key={i} value={i}>
              {gripItemName(s, i)}
            </option>
          ))}
        </Select>
      </label>
    ),
  };
}

export function KeepHeld({
  keep,
  change,
}: {
  keep: number[];
  change: (next: number[]) => void;
}) {
  const {
    v: { state: s },
  } = useApp();
  if (!s.items.some(heldItem)) return null;
  return (
    <div>
      <small>
        Drop held items when knocked out. Mark any exceptions the GM allows.
      </small>
      {s.items.map(
        (item, i) =>
          heldItem(item) && (
            <label key={i} className="row">
              <input
                type="checkbox"
                checked={keep.includes(i)}
                onChange={(e) =>
                  change(
                    e.target.checked
                      ? [...keep, i]
                      : keep.filter((k) => k !== i),
                  )
                }
              />
              Keep {gripItemName(s, i)}
            </label>
          ),
      )}
    </div>
  );
}
