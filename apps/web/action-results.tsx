import { useState } from "react";
import type { Degree } from "../../packages/domain/dice.ts";
import { carried } from "../../packages/domain/economy.ts";
import { unusable } from "../../packages/domain/durability.ts";
import type { Op, State } from "../../packages/domain/model.ts";
import { lockPrefix, lockProgress } from "../../packages/domain/play.ts";
import { focusSpell } from "../../packages/domain/spells.ts";
import { active } from "../../packages/domain/turn.ts";
import { Select, SuggestInput } from "./dropdown.tsx";

export function useActionResults(
  s: State,
  name: string | undefined,
  grade?: Degree,
) {
  const [text, setText] = useState("");
  const [rank, setRank] = useState(1);
  const [source, setSource] = useState(
    () =>
      s.spellbook?.find(
        (x) =>
          x.source === s.build.role || x.source.startsWith(s.build.role + " "),
      )?.source ??
      s.spellbook?.[0]?.source ??
      s.build.role,
  );
  const [needed, setNeeded] = useState("1");
  const [spare, setSpare] = useState(-1);
  const [mark, setMark] = useState(false);
  const label = text.trim();
  const success = grade === "Success" || grade === "Critical success";
  const ops: Op[] = [];
  if (name === "Steal" && success) {
    if (label) ops.push({ kind: "item", label, quantity: 1, price: 0 });
    return {
      ops,
      controls: (
        <label>
          Item to take (optional)
          <input
            maxLength={140}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <small>
            Add one item to Inventory at no cost. Edit Bulk and value there.
          </small>
        </label>
      ),
    };
  }
  if (name === "Learn a Spell" && success) {
    const known = s.spellbook?.some(
      (x) =>
        x.label.toLowerCase() === label.toLowerCase() &&
        x.source.toLowerCase() === source.trim().toLowerCase() &&
        x.rank === rank,
    );
    const reason = known
      ? "Already in the spellbook. Clear the name to log only the check."
      : focusSpell(label)
        ? "Focus spells cannot go in a spellbook."
        : "";
    if (label && !reason)
      ops.push({
        kind: "inscribe",
        entry: { label, rank, source: source.trim() },
      });
    return {
      ops,
      pending: !!reason || (!!label && !source.trim()),
      controls: (
        <>
          <label>
            Spell to record (optional)
            <input
              maxLength={140}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <small>Add to your spellbook. Prepare separately in Spells.</small>
          </label>
          {label && (
            <div className="pair">
              <label>
                Base rank
                <Select value={rank} onChange={(e) => setRank(+e.target.value)}>
                  {Array.from({ length: 11 }, (_, n) => (
                    <option key={n} value={n}>
                      {n || "Cantrip"}
                    </option>
                  ))}
                </Select>
              </label>
              <label>
                Spellbook source
                <SuggestInput
                  maxLength={140}
                  required
                  value={source}
                  onValue={setSource}
                  choices={[
                    ...new Set([
                      s.build.role,
                      ...(s.spellbook ?? []).map((e) => e.source),
                    ]),
                  ]}
                />
              </label>
            </div>
          )}
          {reason && <small role="alert">{reason}</small>}
        </>
      ),
    };
  }
  if (name !== "Pick a Lock") return { ops };
  const progress = lockProgress(s, label, +needed, grade);
  const items = s.items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.quantity && carried(item) && !unusable(item));
  const tools = items.filter(({ item }) =>
    /thieves[’']? (?:tools|toolkit)/i.test(item.stockId ?? item.label),
  );
  const spares = items.filter(
    ({ item }) =>
      /\b(?:(?:replacement|spare) (?:lock ?)?picks?|lock ?picks?)\b/i.test(
        item.label,
      ) && !tools.some((t) => t.item === item),
  );
  const broken = "Broken picks";
  const needsRepair = active(s, broken);
  const failed = grade === "Critical failure";
  const replace = failed && spares.find((x) => x.index === spare);
  if (replace)
    ops.push({ kind: "dispose", index: spare, quantity: 1, mode: "drop" });
  else if (failed && mark && !needsRepair)
    ops.push({ kind: "condition", label: broken, value: 1, seconds: 0 });
  return {
    ops: [...progress.ops, ...ops],
    pending: progress.conflict,
    detail: [
      label && "Lock · " + label,
      failed && "Broken picks",
      replace && "Replaced picks",
    ]
      .filter(Boolean)
      .join(" · "),
    controls: (
      <>
        <small>
          {tools.map((x) => x.item.label).join(" · ") ||
            "No usable thieves’ toolkit found. Check your tools with the GM."}
        </small>
        {needsRepair && (
          <small role="alert">
            Broken picks · Repair or replace the picks and remove the reminder
            in Conditions.
          </small>
        )}
        <div className="pair">
          <label>
            Lock name (optional)
            <SuggestInput
              value={text}
              maxLength={140 - lockPrefix.length}
              onValue={setText}
              choices={s.pools
                .filter(
                  (p) =>
                    p.recovery === "Manual" && p.label.startsWith(lockPrefix),
                )
                .map((p) => p.label.slice(lockPrefix.length))}
            />
          </label>
          {label && (
            <label>
              Successes needed
              <input
                type="number"
                min={1}
                max={99999}
                required
                readOnly={!!progress.lock}
                value={progress.lock?.max ?? needed}
                onChange={(e) => setNeeded(e.target.value)}
              />
            </label>
          )}
        </div>
        {progress.conflict ? (
          <small role="alert">
            A different resource already uses this name. Choose another lock
            name.
          </small>
        ) : (
          label && (
            <small>
              {progress.next} / {progress.max} successes
              {progress.next === progress.max && " · Open"} · Track in Resources
            </small>
          )
        )}
        {failed && (
          <>
            <small>
              Broken picks · Repair your toolkit or replace the picks before
              trying again.
            </small>
            {spares.map(({ item, index }) => (
              <label key={index} className="row">
                <input
                  type="checkbox"
                  checked={spare === index}
                  onChange={(e) => setSpare(e.target.checked ? index : -1)}
                />
                Use 1 {item.label} · {item.quantity} available
              </label>
            ))}
            {!replace && !needsRepair && (
              <label className="row">
                <input
                  type="checkbox"
                  checked={mark}
                  onChange={(e) => setMark(e.target.checked)}
                />
                Add a Broken picks reminder
              </label>
            )}
          </>
        )}
      </>
    ),
  };
}
