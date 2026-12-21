import { useState } from "react";
import { die } from "../../packages/domain/dice.ts";
import type { Op } from "../../packages/domain/model.ts";
import {
  targetVisibility,
  visibilityDC,
  type Visibility,
} from "../../packages/domain/senses.ts";
import { useApp } from "./shared.tsx";
import { Select } from "./dropdown.tsx";

export function useVisibility(enabled: boolean, sure = false, aim = false) {
  const {
    v: { state: s },
  } = useApp();
  const initial = targetVisibility(s);
  const [visibility, set] = useState<Visibility>(initial);
  const [face, roll] = useState("");
  const [near, setNear] = useState(false);
  const eye =
    enabled &&
    visibility !== "Observed" &&
    s.effects.some((e) => e.label === "Cat's Eye Elixir");
  const dc = enabled
    ? visibilityDC(s, visibility, sure, aim, !!eye && near)
    : 0;
  const waiting = !!dc && (!Number.isInteger(+face) || +face < 1 || +face > 20);
  const failed = !!dc && !waiting && +face < dc;
  const check: Extract<Op, { kind: "check" }> | undefined =
    dc && !waiting
      ? {
          kind: "check",
          label: visibility + " target · flat check",
          face: +face,
          dc,
          modifier: 0,
          flat: true,
        }
      : undefined;
  const choice = (
    <label>
      Target visibility
      <Select
        value={visibility}
        onChange={(e) => {
          set(e.target.value as Visibility);
          roll("");
        }}
      >
        <option>Observed</option>
        <option>Concealed</option>
        <option>Hidden</option>
      </Select>
    </label>
  );
  const fields = enabled && (
    <>
      {initial === "Observed" ? (
        <details className="adjust">
          <summary>Target visibility · {visibility}</summary>
          {choice}
        </details>
      ) : (
        <div className="actionbrief">
          <small>
            {initial === "Hidden" ? "Blinded" : "Dazzled"} · Confirm how well
            you can locate the target.
          </small>
          {choice}
        </div>
      )}
      {eye && (
        <label className="row">
          <input
            type="checkbox"
            checked={near}
            onChange={(e) => setNear(e.target.checked)}
          />
          Cat’s Eye Elixir · target within 30 feet
        </label>
      )}
      {dc ? (
        <div className="actionbrief">
          <div className="row">
            <label className="grow">
              {visibility} · DC {dc} flat check
              <input
                type="number"
                min={1}
                max={20}
                required
                value={face}
                onChange={(e) => roll(e.target.value)}
              />
            </label>
            <button type="button" onClick={() => roll(String(die(20)))}>
              Roll flat check
            </button>
          </div>
          {failed ? (
            <b>Miss · Spend the attack and its costs. No damage or effects.</b>
          ) : waiting ? (
            <small>Resolve visibility before the attack roll.</small>
          ) : (
            <small>Target located · Roll the attack.</small>
          )}
        </div>
      ) : (
        visibility !== "Observed" && (
          <small>
            {sure ? "Sure Strike" : aim ? "Hunter’s Aim" : "Blind-Fight"}{" "}
            ignores this flat check.
          </small>
        )
      )}
    </>
  );
  return { fields, failed, waiting, check };
}
