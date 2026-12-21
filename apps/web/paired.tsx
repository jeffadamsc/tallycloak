import { useState } from "react";
import type { Activity } from "../../packages/content/guidance.ts";
import { pairedOptions } from "../../packages/domain/paired.ts";
import { costText, unavailable } from "../../packages/domain/turn.ts";
import { useStrike } from "./strike.tsx";
import { Footer, useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";

export function PairedActivity({ action }: { action: Activity }) {
  const {
    v: { state: s },
  } = useApp();
  const [pick, choose] = useState(0);
  const options = pairedOptions(s, action.name);
  const plan = options[pick];
  return (
    <>
      <b>
        {action.name} · {costText(action.cost)}
      </b>
      <p>{action.hint}</p>
      {!plan ? (
        <p role="alert">
          {action.name.startsWith("Double Shot")
            ? "Equip a reload 0 ranged weapon with two shots."
            : action.name === "Paired Shots"
              ? "Equip two loaded one-handed firearms or crossbows and carry matching ammunition."
              : "Equip a one-handed melee weapon in each hand. Use two inventory entries."}
        </p>
      ) : (
        <>
          {options.length > 1 && (
            <label>
              Attack order
              <Select value={pick} onChange={(e) => choose(+e.target.value)}>
                {options.map(({ first, second }, i) => (
                  <option key={i} value={i}>
                    {first.attack.name} → {second.attack.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <ResolvePair key={pick} plan={plan} action={action} />
        </>
      )}
    </>
  );
}

function ResolvePair({
  plan,
  action,
}: {
  plan: ReturnType<typeof pairedOptions>[number];
  action: Activity;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const { first, second, ammo, numbers, penalties, once, offGuard } = plan;
  const [precision, choose] = useState(0);
  const choosePrecision =
    once &&
    (s.progress?.path === "Precision" ||
      s.progress?.origin?.dual?.path === "Precision" ||
      [first, second].some(
        ({ attack }) =>
          attack.offGuard.length ||
          attack.components.some((c) => c.type === "precision"),
      ));
  const a = useStrike(
    first.attack,
    numbers[0],
    false,
    false,
    once && precision === 1,
    false,
    penalties[0],
  );
  const b = useStrike(
    second.attack,
    numbers[1],
    false,
    false,
    once && precision === 0,
    false,
    penalties[1],
    false,
  );
  const issue = unavailable(s, action.cost, action.name);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (issue || !a.ready || !b.ready) return;
        run([
          {
            kind: "activity",
            label: action.name,
            cost: action.cost,
            attacks: 2,
            detail: first.attack.name + " → " + second.attack.name,
          },
          ...a.ops(first.index, ammo[0]),
          ...b.ops(second.index, ammo[1]),
        ]);
      }}
    >
      {ammo[0] && <small>Spend one round per Strike, even on a miss.</small>}
      {choosePrecision && (
        <label>
          Apply precision damage once
          <Select value={precision} onChange={(e) => choose(+e.target.value)}>
            <option value={0}>First Strike</option>
            <option value={1}>Second Strike</option>
          </Select>
        </label>
      )}
      <fieldset>
        <legend>First Strike</legend>
        {a.fields}
      </fieldset>
      <fieldset>
        <legend>Second Strike</legend>
        {offGuard && (
          <p>
            Off-guard · use the target’s AC with the −2 circumstance penalty.
            Eligible precision damage is included.
          </p>
        )}
        {b.fields}
      </fieldset>
      {issue && <p role="alert">{issue}</p>}
      <Footer title="Review" disabled={!!issue || !a.ready || !b.ready} />
    </form>
  );
}
