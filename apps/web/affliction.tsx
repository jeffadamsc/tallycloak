import { useState } from "react";
import { treatment } from "../../packages/domain/downtime.ts";
import { plus } from "../../packages/domain/model.ts";
import {
  afflictionGuides,
  guideNamed,
  sourceFor,
  type AfflictionGuide,
  type Stage,
} from "../../packages/content/affliction-guides.ts";
import { conditionTitle, durationText } from "../../packages/content/play.ts";
import { rollDice, rollRange } from "../../packages/domain/dice.ts";
import {
  stageChange,
  stageOf,
  stageDamage,
  nextDeadline,
  dueAtTurnEnd,
  profileOf,
} from "../../packages/domain/afflictions.ts";
import {
  incomingCheck,
  resolveSave,
  saveBenefit,
} from "../../packages/domain/play.ts";
import { fastRecovery } from "../../packages/domain/recovery.ts";
import type { AfflictionSource, Op } from "../../packages/domain/model.ts";
import { mitigation } from "../../packages/domain/damage.ts";
import { triggerEffect } from "../../packages/domain/afflictions.ts";
import { D20, useD20 } from "./rolls.tsx";
import { Select, SuggestInput } from "./dropdown.tsx";
import { Footer, useApp } from "./shared.tsx";

export function Affliction({ label }: { label?: string }) {
  const {
    open,
    v: { state: s },
  } = useApp();
  const old = s.afflictions?.find((a) => a.label === label);
  const [name, setName] = useState(label ?? "");
  const [custom, setCustom] = useState(false);
  const guide = old ? profileOf(old) : custom ? undefined : guideNamed(name);
  if (old?.triggers) return <Trigger label={old.label} />;
  const key = (guide?.name ?? name).trim().toLowerCase();
  const duplicate =
    !old && s.afflictions?.find((a) => a.label.toLowerCase() === key);
  return (
    <>
      {!label && (
        <label>
          Affliction name
          <SuggestInput
            value={name}
            required
            maxLength={110}
            placeholder="Search a poison or disease, or enter a custom name"
            choices={[...afflictionGuides.values()].map((g) => g.name)}
            onValue={(v) => {
              setName(v);
              setCustom(false);
            }}
          />
        </label>
      )}
      {duplicate ? (
        <div className="actionbrief">
          <small role="alert">
            {duplicate.label} · Already active. Continue from the current stage.
          </small>
          <button
            type="button"
            onClick={() => open("Affliction", duplicate.label)}
          >
            Open active affliction
          </button>
        </div>
      ) : (
        <AfflictionSave
          key={guide?.id ?? "manual"}
          label={label}
          name={guide?.name ?? name}
          guide={guide}
        />
      )}
      {!duplicate && !label && guide && (
        <button type="button" className="link" onClick={() => setCustom(true)}>
          Use custom details
        </button>
      )}
    </>
  );
}

function AfflictionSave({
  label,
  name,
  guide,
}: {
  label?: string;
  name: string;
  guide?: AfflictionGuide;
}) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const old = s.afflictions?.find((a) => a.label === label);
  const fields = old ?? (guide && sourceFor(guide));
  const [early, override] = useState(false);
  const [type, setType] = useState<AfflictionSource["type"]>(
    fields?.type ?? "Poison",
  );
  const [save, setSave] = useState<AfflictionSource["save"]>(
    fields?.save ?? "Fortitude",
  );
  const [virulent, virulence] = useState(fields?.virulent ?? false);
  const [interval, setIntervalSeconds] = useState(old?.interval ?? 0);
  const [repeat, expose] = useState(false);
  const [broken, promise] = useState(false);
  const [wardType, chooseType] = useState("");
  const [max, setMax] = useState(fields ? String(fields.maxStage) : "");
  const care = treatment(s, old);
  const traits = [type, guide?.traits].filter(Boolean).join(", ");
  const check = incomingCheck(care.state, save, traits, "");
  const roll = useD20(check.total, fields?.dc?.toString() ?? "", save);
  const benefit = saveBenefit(s, save, traits);
  const incap =
    (guide?.id === 3340 && s.build.level > 2) ||
    (guide?.id === 123 && s.build.level > 11);
  const { outcome } = resolveSave(save, false, roll.grade, benefit, incap);
  const wait = old ? nextDeadline(old) - s.time : 0;
  const due = old && dueAtTurnEnd(s, old);
  const immune = !old && guide && mitigation(s, type, guide.traits).immune;
  const ready =
    !old ||
    (!guide && !old.interval) ||
    due ||
    (!old.pending &&
      (repeat ||
        (!old.onset && old.due !== undefined && (wait <= 0 || early))));
  const op: Extract<Op, { kind: "affliction" }> | undefined =
    ready && outcome && name.trim() && +max > 0
      ? {
          kind: "affliction",
          early: (early && !repeat) || undefined,
          source: guide
            ? sourceFor(guide, old ? old.dc : roll.dc === "" ? null : +roll.dc)
            : {
                label: name.trim(),
                type,
                save,
                virulent,
                maxStage: +max,
                ...(interval ? { interval } : {}),
                dc: old ? old.dc : roll.dc === "" ? null : +roll.dc,
              },
          grade: outcome,
          exposure: !old || repeat,
        }
      : undefined;
  const next = op && stageChange(s, op);
  const delayed = old ? !!old.onset : !!guide?.onset;
  const resisted = repeat && outcome?.endsWith("uccess");
  const stage: Stage | undefined = broken
    ? {
        interval: 0,
        effects: {},
        damage: [{ type: "slashing", formula: "3d6" }],
      }
    : old?.pending
      ? stageOf(old)
      : next?.stage && !delayed && !resisted
        ? guide?.stages[next.stage - 1]
        : undefined;
  const variable =
    guide?.id === 3340 && (old?.pending ? old.stage : next?.stage) === 4;
  if (immune)
    return (
      <div className="actionbrief">
        <b>{name} · Immune</b>
        <small>
          Your sheet lists immunity to {immune}. No exposure save is needed.
        </small>
      </div>
    );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const hits = data.getAll("stageHit").map(Number);
        const hours = Number(data.get("hours")) || undefined;
        const damageType = wardType.trim() || undefined;
        const dice: Op[] = data
          .getAll("rolled")
          .map((raw) => JSON.parse(String(raw)));
        if (broken) run([...dice, { kind: "breakPromise", amount: hits[0] }]);
        else if (old?.pending)
          run([
            ...dice,
            { kind: "symptoms", label: old.label, hits, hours, damageType },
          ]);
        else if (op)
          run([
            roll.op((name + " · " + save).slice(0, 140)),
            ...dice,
            { ...op, hits, hours, damageType },
            ...care.clear,
          ]);
      }}
    >
      {guide && (
        <div className="actionbrief">
          <b>
            {type} · {save}
            {fields?.dc != null
              ? " DC " + fields.dc
              : guide.id === 1684
                ? " · caster’s spell DC"
                : " · DC depends on curse level"}
          </b>
          <small>
            {guide.traits && guide.traits + " · "}
            {guide.onset
              ? "Onset in " + durationText(guide.onset)
              : "Immediate onset"}
            {guide.maximum
              ? " · Lasts up to " + durationText(guide.maximum)
              : ""}
            {virulent ? " · Virulent" : ""}
          </small>
          {incap && (
            <small>
              Incapacitation · Your level improves this save by one degree.
            </small>
          )}
          <details className="adjust">
            <summary>
              {type === "Curse" ? "Curse effects" : "Stage effects"}
            </summary>
            {guide.stages.map((t, i) => (
              <small key={i}>
                {type === "Curse"
                  ? i
                    ? "Critical failure"
                    : "Failure"
                  : "Stage " + (i + 1)}{" "}
                · {describeStage(t)} {t.note}
              </small>
            ))}
            <a href={guide.url} target="_blank" rel="noreferrer">
              View rule
            </a>
          </details>
        </div>
      )}
      {old ? (
        <div className="actionbrief">
          <b>
            {old.label}
            {old.type === "Curse" && guide
              ? " · Active"
              : " · Stage " + old.stage + " of " + old.maxStage}
          </b>
          {type}
          {virulent ? " · Virulent" : ""}
          {!!care.clear.length && (
            <small>
              Treatment · {plus(care.amount)} circumstance on this save. Ends
              after the save.
            </small>
          )}
          {old.profile === 121 && (
            <button type="button" onClick={() => promise(!broken)}>
              {broken ? "Cancel broken promise" : "Record broken promise"}
            </button>
          )}
          {old.skill && (
            <small>{old.skill} · Proficiency reduced by one rank</small>
          )}
          {old.success ? " · 1 consecutive success" : ""}
          {type === "Poison" && !old.pending && (
            <label className="row">
              <input
                type="checkbox"
                checked={repeat}
                onChange={(e) => expose(e.target.checked)}
              />
              New exposure to this poison
            </label>
          )}
          {due && (
            <small>
              Save due at turn end. Resolve this stage, then advance the turn.
            </small>
          )}
          {(guide || old.interval) && (
            <>
              {stageOf(old)?.note && <small>{stageOf(old)?.note}</small>}
              {old.pending ? (
                <b>Roll stage effects now</b>
              ) : !repeat && !due && wait > 0 && Number.isFinite(wait) ? (
                <>
                  <small>
                    {old.onset
                      ? "Onset"
                      : old.expires === nextDeadline(old)
                        ? "Effect ends"
                        : "Next save"}{" "}
                    in {durationText(wait)}
                  </small>
                  {s.mode === "Encounter" ? (
                    <small>Advance turns to progress the clock.</small>
                  ) : (
                    <button
                      type="button"
                      onClick={() => run({ kind: "advance", seconds: wait })}
                    >
                      Advance {durationText(wait)}
                    </button>
                  )}
                  {!!old.due && old.due === nextDeadline(old) && (
                    <label className="row">
                      <input
                        type="checkbox"
                        checked={early}
                        onChange={(e) => override(e.target.checked)}
                      />
                      GM called for the next save now
                    </label>
                  )}
                </>
              ) : null}
            </>
          )}
        </div>
      ) : (
        !guide && (
          <>
            <p>
              Use the affliction’s entry or ask the GM for its stages. You can
              leave a private save DC blank.
            </p>
            <label>
              Save interval
              <Select
                value={interval}
                onChange={(e) => setIntervalSeconds(+e.target.value)}
              >
                <option value="0">Manual · call for saves yourself</option>
                {[6, 60, 600, 3600, 86400].map((seconds) => (
                  <option key={seconds} value={seconds}>
                    {durationText(seconds)}
                  </option>
                ))}
              </Select>
            </label>
            <small>
              {interval
                ? "The clock prompts each save from now on. Record stage damage and conditions separately."
                : "For varying stages or delayed onset, open the affliction under Conditions & effects when each save is due."}
            </small>
            <div className="pair">
              <label>
                Type
                <Select
                  value={type}
                  onChange={(e) => {
                    const value = e.target.value as typeof type;
                    setType(value);
                    setSave(value === "Curse" ? "Will" : "Fortitude");
                  }}
                >
                  <option>Poison</option>
                  <option>Disease</option>
                  <option>Curse</option>
                </Select>
              </label>
              <label>
                Highest stage
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={max}
                  required
                  onChange={(e) => setMax(e.target.value)}
                />
              </label>
            </div>
            <details className="adjust">
              <summary>
                {save} save{virulent ? " · Virulent" : ""} · source exceptions
              </summary>
              <label>
                Listed save
                <Select
                  value={save}
                  onChange={(e) => setSave(e.target.value as typeof save)}
                >
                  <option>Fortitude</option>
                  <option>Reflex</option>
                  <option>Will</option>
                </Select>
              </label>
              <label className="row">
                <input
                  type="checkbox"
                  checked={virulent}
                  onChange={(e) => virulence(e.target.checked)}
                />
                Virulent
              </label>
            </details>
          </>
        )
      )}
      {ready && (
        <D20
          roll={roll}
          title={save}
          dcLabel="Save DC"
          report="save"
          explanation={check.explanation}
          fixedDC={!!fields && fields.dc !== null}
          lockedDC={!!guide && fields?.dc != null}
        />
      )}
      {next && (
        <div className="resolution">
          <b>
            {outcome} ·{" "}
            {next.stage
              ? guide && type === "Curse"
                ? "Curse active"
                : "Stage " + next.stage
              : old
                ? "Affliction ends"
                : "Resisted"}
          </b>
          {benefit && outcome !== roll.grade && (
            <small>{benefit} improves the result.</small>
          )}
          {next.success && (
            <small>
              Virulent · another success in a row reduces the stage.
            </small>
          )}
          {old &&
          !repeat &&
          type === "Poison" &&
          s.progress?.heritage === "Strong-Blooded Dwarf" ? (
            <small>Strong-Blooded Dwarf improves poison recovery.</small>
          ) : (
            old &&
            !repeat &&
            type !== "Curse" &&
            save === "Fortitude" &&
            fastRecovery(s) && (
              <small>Fast Recovery applies to successful saves.</small>
            )
          )}
          {!!next.stage && !guide && !interval && (
            <small>
              Check onset and the next save interval. Record damage and
              conditions from the source separately.
            </small>
          )}
        </div>
      )}
      {next?.stage && delayed ? (
        <small>Symptoms begin after onset. No damage now.</small>
      ) : null}
      {stage && guide?.id === 120 && (
        <label>
          Damage type dealt to the book
          <input
            required
            maxLength={40}
            value={wardType}
            onChange={(e) => chooseType(e.target.value)}
            placeholder="For example, fire"
          />
        </label>
      )}
      {stage && (
        <StageFields
          key={next?.stage ?? "pending"}
          stage={
            guide?.id === 120 && wardType.trim()
              ? {
                  ...stage,
                  damage: stage.damage.map((d) => ({
                    ...d,
                    type: wardType.trim(),
                  })),
                }
              : stage
          }
          hours={variable}
          name={name}
        />
      )}
      <Footer title="Review" disabled={!broken && !op && !old?.pending} />
      {old && (
        <button
          className="link"
          type="button"
          onClick={() =>
            run([{ kind: "endAffliction", label: old.label }, ...care.clear])
          }
        >
          End affliction
        </button>
      )}
    </form>
  );
}

function describeStage(stage: Stage) {
  return (
    [
      ...stage.damage.map((d) => d.formula + " " + d.type),
      ...Object.entries(stage.effects).map(([label, n]) =>
        conditionTitle(label, n),
      ),
      stage.speed && stage.speed + " ft Speed",
      stage.interval && durationText(stage.interval),
    ]
      .filter(Boolean)
      .join(" · ") || (stage.note ? "" : "Final stage")
  );
}
function StageFields({
  stage,
  hours,
  name,
}: {
  stage: Stage;
  hours: boolean;
  name: string;
}) {
  const {
    v: { state: s },
  } = useApp();
  const fields = [
    ...stage.damage,
    ...(hours ? [{ formula: "1d4", type: "hours" }] : []),
  ];
  const [entries, update] = useState<{ value: string; faces?: number[] }[]>([]);
  const hits = stage.damage.map((_, i) => Number(entries[i]?.value));
  const ready =
    stage.damage.length > 0 &&
    stage.damage.every(({ formula }, i) => {
      const { min, max } = rollRange(formula);
      return Number.isInteger(hits[i]) && hits[i] >= min && hits[i] <= max;
    });
  return (
    <div className="actionbrief">
      <b>{hours ? "Unconscious · Roll duration" : describeStage(stage)}</b>
      {stage.note && <small>{stage.note}</small>}
      {fields.map(({ formula, type }, index) => {
        const { min, max } = rollRange(formula);
        const set = (value: string, faces?: number[]) =>
          update((list) => {
            const copy = [...list];
            copy[index] = { value, faces };
            return copy;
          });
        const faces = entries[index]?.faces;
        return (
          <div className="pair" key={index}>
            <label>
              {type === "hours" ? "Duration in hours" : type + " damage"}
              <input
                name={type === "hours" ? "hours" : "stageHit"}
                type="number"
                min={min}
                max={max}
                placeholder={min + "–" + max}
                required
                value={entries[index]?.value ?? ""}
                onChange={(e) => set(e.target.value)}
              />
            </label>
            <button
              type="button"
              onClick={() => {
                const d = rollDice(formula);
                set(String(d.total), d.faces);
              }}
            >
              Roll {formula}
            </button>
            {faces && (
              <input
                type="hidden"
                name="rolled"
                value={JSON.stringify({
                  kind: "dice",
                  label: name + " · " + type,
                  formula,
                  faces,
                })}
              />
            )}
          </div>
        );
      })}
      {ready && (
        <small>{stageDamage(s, stage, hits).final} damage after defenses</small>
      )}
    </div>
  );
}

function Trigger({ label }: { label: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const a = s.afflictions!.find((a) => a.label === label)!;
  const effect = triggerEffect(a)!;
  const traits = a.type + ", " + profileOf(a)!.traits;
  const info = incomingCheck(s, "Will", traits, "");
  const roll = useD20(info.total, String(a.dc), "Will");
  const { outcome } = resolveSave(
    "Will",
    false,
    roll.grade,
    saveBenefit(s, "Will", traits),
    a.profile === 122 && s.build.level > 9,
  );
  const immune = mitigation(s, effect.label, "").immune;
  const consequence = immune
    ? "Immune to " + effect.label
    : conditionTitle(effect.label, effect.value) +
      (effect.seconds ? " · " + durationText(effect.seconds) : "");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (outcome)
          run([
            roll.op(label + " · Will"),
            { kind: "afflictionTrigger", label, grade: outcome },
          ]);
      }}
    >
      <div className="actionbrief">
        <b>
          {label} · After{" "}
          {a.profile === 122
            ? "combat initiative"
            : a.profile === 37
              ? "slashing damage"
              : "damage"}
        </b>
        <small>
          {immune
            ? consequence + " even on a failure."
            : "Failure gives " + consequence + "."}{" "}
          This save does not change the affliction stage.
        </small>
      </div>
      <D20
        roll={roll}
        title="Will"
        explanation={info.explanation}
        fixedDC
        lockedDC
        report="save"
      />
      {outcome && (
        <b>
          {outcome} · {outcome.endsWith("uccess") ? "Resisted" : consequence}
        </b>
      )}
      <Footer title="Review" disabled={!outcome} />
    </form>
  );
}
