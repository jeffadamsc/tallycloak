import { AskRules } from "./rules.tsx";
import { storyLimit } from "../../packages/domain/story.ts";
import { ProfileAlignment } from "./alignment.tsx";
import { curseValue } from "../../packages/domain/oracle.ts";
import { KeepHeld, useFirmGrip } from "./grip.tsx";
import { validSkill } from "../../packages/domain/progression.ts";
import { currentMaxHP } from "../../packages/domain/health.ts";
import { restHealing } from "../../packages/domain/recovery.ts";
import { RestButtons } from "./rest.tsx";
import { Select, SuggestInput } from "./dropdown.tsx";
import { D20, ChooseCheck, useD20 } from "./rolls.tsx";
import { checkInfo } from "../../packages/domain/play.ts";
import { StrikeRoll } from "./strike.tsx";
import { DailyStaff } from "./staves.tsx";
import { readPersistent } from "./persistent.tsx";
import { ConditionFields, readCondition } from "./condition-fields.tsx";
import { course } from "../../packages/content/curricula.ts";
import { FamiliarPicks } from "./companions.tsx";
import { companions, sheet } from "../../packages/domain/companions.ts";
import {
  fields,
  titles,
  profileDefaults,
} from "../../packages/domain/profile.ts";
import { useEffect, useState } from "react";
import {
  modes,
  targets,
  adjustmentSummary,
  plus,
  timeText,
  type Op,
  type State,
} from "../../packages/domain/model.ts";

import {
  skillKey,
  attributes,
  type Attribute,
} from "../../packages/content/creation.ts";
import { initiative, rewriteModifier } from "../../packages/domain/engine.ts";
import type { Preview, View } from "../../packages/storage/store.ts";
import type { Answer } from "../../packages/ai/assistant.ts";
import {
  Field,
  Num,
  Footer,
  str,
  num,
  useApp,
  api,
  type DialogState,
} from "./shared.tsx";
import { References } from "./dashboard.tsx";
import {
  focusSpell,
  importedRepertoire,
  spontaneous,
} from "../../packages/domain/spells.ts";
import { bySpellName, spellList } from "../../packages/content/spells.ts";
function SpellFields({ initial = "" }: { initial?: string }) {
  const { v } = useApp(),
    s = v.state,
    role = s.build.role;
  const bookOnly = initial === "inscribe";
  const entry = initial.startsWith("book:")
    ? s.spellbook?.[Number(initial.slice(5))]
    : undefined;
  const poolRank = (x: string) =>
    Number(x.match(/ · (?:R|Rank )(\d+)(?: #\d+)?$/)?.[1] ?? 0);
  const free = (p: State["pools"][number]) =>
    p.recovery === "Daily" &&
    s.spells.filter((x) => x.prepared && x.cost === p.label).length < p.max;
  const available = entry?.rank
    ? s.pools
        .filter(
          (p) =>
            (p.label.startsWith(entry.source + " · ") ||
              (entry.source === "Wizard" &&
                p.label.startsWith("Curriculum · ") &&
                course(
                  s.progress?.origin?.dual?.role === "Wizard"
                    ? s.progress.origin.dual.path
                    : (s.progress?.path ?? ""),
                  poolRank(p.label),
                ).some((x) => x.label === entry.label))) &&
            poolRank(p.label) >= entry.rank &&
            free(p),
        )
        .sort((a, b) => poolRank(a.label) - poolRank(b.label))
    : [];
  const first = entry ? (available[0]?.label ?? "") : bookOnly ? "" : initial;
  const [rank, setRank] = useState(poolRank(first) || entry?.rank || 0),
    [cost, setCost] = useState(first),
    [spellName, selectSpell] = useState("");
  const focus = focusSpell(spellName),
    highest = Math.ceil(s.build.level / 2);
  const points = s.pools.find((x) => x.recovery === "Refocus");
  const repertoire = importedRepertoire(s);
  const castingSource =
    entry?.source ??
    (cost.includes(" · ") ? cost.split(" · ")[0] : (repertoire ?? role));
  if (entry)
    return (
      <>
        <b>
          {entry.label} · {entry.source}
        </b>
        <input type="hidden" name="label" value={entry.label} />
        <input type="hidden" name="source" value={entry.source} />
        <input type="hidden" name="rank" value={rank} />
        {entry.rank > 0 ? (
          <>
            <label>
              Prepare in
              <Select
                required
                name="cost"
                value={cost}
                onChange={(e) => {
                  setCost(e.target.value);
                  setRank(poolRank(e.target.value));
                }}
              >
                {!available.length && <option value="">No open slots</option>}
                {available.map((p) => (
                  <option key={p.label} value={p.label}>
                    {p.label} · {p.current} left
                  </option>
                ))}
              </Select>
            </label>
            <input type="hidden" name="prepared" value="yes" />
            <small>
              {available.length
                ? "Check heightened effects and preparation timing."
                : "Remove a prepared copy first, or check your daily resources."}
            </small>
          </>
        ) : (
          <small>Prepare this cantrip for at-will casting.</small>
        )}
      </>
    );
  const pool = s.pools.find((p) => p.label === cost);
  const daily = s.pools.filter((p) => p.recovery === "Daily");
  function standard(r: number) {
    const ranked = daily.find(
      (p) =>
        p.label === castingSource + " · Rank " + r ||
        p.label === castingSource + " · R" + r,
    );
    if (ranked || castingSource !== role || spontaneous(role)) return ranked;
    return daily.find((p) => p.label === role + " 1 · R" + r);
  }
  function chooseRank(r: number) {
    setRank(r);
    setCost(standard(r)?.label ?? "");
  }
  return (
    <>
      <label>
        Spell
        <SuggestInput
          required
          name="label"
          maxLength={140}
          value={spellName}
          onValue={(name) => {
            selectSpell(name);
            const selected = focusSpell(name);
            if (selected) {
              setRank(selected.rank ? highest : 0);
              setCost(selected.rank ? (points?.label ?? "") : "");
            } else {
              const known = bySpellName.get(
                name.trim().replaceAll("’", "'").toLowerCase(),
              );
              if (focus || (known && (known.rank > rank || !known.rank)))
                chooseRank(known?.rank ?? 0);
            }
          }}
          choices={spellList
            .filter((x) =>
              x.focus
                ? !bookOnly && highest >= (x.minimum || x.rank || 1)
                : rank
                  ? x.rank > 0 && x.rank <= rank
                  : !x.rank,
            )
            .map((x) => ({
              label: x.label,
              detail: x.focus
                ? x.rank
                  ? "Focus · 1 point"
                  : "Focus cantrip · at will"
                : x.traditions.join(" · "),
            }))}
        />
      </label>
      <Field
        name="source"
        key={castingSource}
        title="Casting source"
        value={castingSource}
      />
      {!bookOnly && (
        <label>
          Spellcasting attribute
          <Select name="attribute" defaultValue="">
            <option value="">From casting source</option>
            {attributes.map((key) => (
              <option key={key}>{key}</option>
            ))}
          </Select>
          <small>
            Use the class name or include “innate” in the source. Choose an
            attribute for exceptions.
          </small>
        </label>
      )}
      {focus && !bookOnly ? (
        <>
          <input name="rank" type="hidden" value={rank} />
          <small>
            Focus {focus.rank ? "spell" : "cantrip"} · rank {highest} ·{" "}
            {focus.rank
              ? points
                ? "1 Focus Point"
                : "Add a pool with Refocus recovery first."
              : "at will"}
          </small>
        </>
      ) : (
        <label>
          Rank
          <Select
            name="rank"
            value={rank}
            onChange={(e) => chooseRank(Number(e.target.value))}
          >
            <option value={0}>
              Cantrip · rank {Math.ceil(s.build.level / 2)}
            </option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((r) => (
              <option key={r} value={r}>
                Rank {r}
                {standard(r) ? " · " + standard(r)!.max + " daily slots" : ""}
              </option>
            ))}
          </Select>
        </label>
      )}
      {bookOnly ? (
        <>
          <input type="hidden" name="book" value="yes" />
          <small>
            This records the spell without preparing it or spending a slot.
          </small>
        </>
      ) : (
        <>
          {focus ? (
            <input type="hidden" name="cost" value={cost} />
          ) : (
            <label>
              Cost per cast
              <Select
                name="cost"
                value={cost}
                onChange={(e) => {
                  const v = e.target.value;
                  setCost(v);
                  const r = poolRank(v);
                  if (r) setRank(r);
                }}
              >
                <option value="">
                  {rank ? "Choose a resource or at will" : "No tracked cost"}
                </option>
                {s.pools.map((p) => (
                  <option key={p.label}>{p.label}</option>
                ))}
              </Select>
            </label>
          )}
          {rank > 0 && pool?.recovery === "Daily" && (
            <>
              <label className="row">
                <input
                  key={cost}
                  name="prepared"
                  type="checkbox"
                  defaultChecked={
                    s.spellbook?.some((x) => x.source === castingSource) ||
                    [
                      "Cleric",
                      "Druid",
                      "Witch",
                      "Wizard",
                      "Curriculum",
                      "Magus",
                      "Animist",
                      "Necromancer",
                    ].includes(castingSource)
                  }
                />
                Prepare one copy
              </label>
              <small>
                {s.spells.filter((x) => x.prepared && x.cost === cost).length} /{" "}
                {pool.max} prepared · Add another copy to prepare this spell
                twice. Leave unchecked for spontaneous casting.
              </small>
            </>
          )}
          {rank > 0 && !pool && !focus && (
            <>
              <small>
                No rank {rank} slot selected. Choose a resource above or add a
                daily pool in Overview → Resources.
              </small>
              <label className="row">
                <input
                  key={rank + spellName}
                  required
                  type="checkbox"
                  name="atWill"
                />
                This spell is at will. Casting it spends no resource.
              </label>
            </>
          )}
        </>
      )}
    </>
  );
}
export function Assistant() {
  const { v, dir, task, review, busy, go } = useApp(),
    [answer, reply] = useState<Answer>(),
    [message, write] = useState("");
  if (!dir.model)
    return (
      <>
        <AskRules />
        <b>Local assistant disabled</b>
        <p>
          Configure TALLYCLOAK_MODEL with a tool-capable Ollama model and
          restart Tallycloak. All sheet controls work offline.
        </p>
        <button onClick={() => go("Reference")}>Browse references</button>
      </>
    );
  return (
    <>
      <AskRules />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          task(async () => {
            const r = await api<Answer>("assistant", {
              actor: v.id,
              revision: v.revision,
              message,
              consent: true,
            });
            reply(r);
            if (r.plan) review(r.plan);
          });
        }}
      >
        <small>
          {v.state.build.name} · {dir.model}
        </small>
        {answer && (
          <div role="status">
            <p className="lines">{answer.text}</p>
            <References notes={answer.refs} />
          </div>
        )}
        <label>
          Ask about your sheet
          <textarea
            placeholder="Take 5 damage"
            value={message}
            required
            onChange={(e) => write(e.target.value)}
            maxLength={1500}
          />
        </label>
        <small>
          Send this request and the active sheet’s stats, resources, effects and
          spell list to local Ollama. Review any proposed changes before
          applying them.
        </small>
        <button disabled={busy} className="primary">
          {busy ? "Working…" : "Send to model"}
        </button>
      </form>
    </>
  );
}
function opFrom(panel: DialogState, f: FormData): Op {
  const text = (k: string) => str(f, k),
    n = (k: string) => num(f, k),
    label = text("label");
  switch (panel.name) {
    case "Edit resource":
    case "New resource":
      return {
        kind: panel.name === "Edit resource" ? "updatePool" : "addPool",
        pool: {
          label,
          current: n("current"),
          max: n("max"),
          recovery: text("recovery") as State["pools"][number]["recovery"],
        },
      };
    case "Condition":
      if (f.has("damageFormula")) return readPersistent(f);
      return {
        kind: "condition",
        ...readCondition(f, "label"),
        ...(text("adjust")
          ? {
              adjustment: {
                amount: n("amount"),
                type: text("bonusType") as
                  | "item"
                  | "status"
                  | "circumstance"
                  | "untyped",
                targets: f.getAll("target").map(String),
              },
            }
          : {}),
      };
    case "Add spell":
      if (text("book"))
        return {
          kind: "inscribe",
          entry: { label, source: text("source"), rank: n("rank") },
        };
      return {
        kind: "spell",
        ...(text("atWill") ? { atWill: true } : {}),
        spell: {
          label,
          source: text("source"),
          rank: n("rank"),
          cost: text("cost") || null,
          ...(text("attribute")
            ? { attribute: text("attribute") as Attribute }
            : {}),
          ...(text("prepared") ? { prepared: true } : {}),
        },
      };
    case "Familiar":
      return {
        kind: "familiar",
        familiar: {
          name: label,
          hp: n("hp"),
          max: n("max"),
          ...(text("form") ? { form: text("form") } : {}),
          abilities: text("abilities"),
          ...(text("cantripSource")
            ? { cantripSource: text("cantripSource") }
            : {}),
          ...(text("batterySlot") ? { batterySlot: text("batterySlot") } : {}),
          notes: text("notes"),
        },
      };
    case "Character details":
      return {
        kind: "profile",
        story: {
          shared: String(f.get("sharedStory") ?? ""),
          private: String(f.get("privateStory") ?? ""),
        },
        data: Object.fromEntries(
          fields.filter((k) => text(k)).map((k) => [k, text(k)]),
        ),
      };
    case "Notes":
      return { kind: "notes", notes: text("notes") };
    case "Time & recovery": {
      const kind = text("activity"),
        seconds = n("duration") * n("unit");
      if (kind === "start" || kind === "end")
        return { kind: "session", phase: kind };
      if (kind === "rest") return { kind, seconds, healing: n("healing") };
      if (kind === "prepare")
        return {
          kind,
          seconds,
          staff: text("staff")
            ? {
                index: n("staff"),
                slot: text("chargeSlot") || undefined,
                copy: text("chargeCopy") ? n("chargeCopy") : undefined,
              }
            : undefined,
        };
      if (kind === "refocus") return { kind, label };
      if (kind === "mode") return { kind, mode: text("mode") as State["mode"] };
      return { kind: "advance", seconds };
    }
    default:
      throw new Error("Unsupported action");
  }
}
function Clock({ initial }: { initial?: string }) {
  const { v } = useApp(),
    s = v.state;
  const [a, choose] = useState(initial ?? "advance"),
    pools = s.pools.filter((p) => p.recovery === "Refocus");
  return (
    <>
      <b>
        {timeText(s.time)} · {s.mode}
      </b>
      <div className="wrap">
        <RestButtons />
      </div>
      <label>
        Activity
        <Select
          name="activity"
          value={a}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="advance">Advance time</option>
          <option value="mode">Change mode</option>
          {s.build.edition === "Remaster" && !s.turn && pools.length > 0 && (
            <option value="refocus">Refocus</option>
          )}
          {!s.pools.some((p) => p.label === "Mythic Points") && (
            <>
              <option value="start">Start session</option>
              <option value="end">End session</option>
            </>
          )}
          <option value="rest">Overnight rest</option>
          <option value="prepare">Daily preparations</option>
        </Select>
      </label>
      {a === "start" || a === "end" ? (
        <div className="resolution">
          <b>
            Hero Points ·{" "}
            {s.pools.find((x) => x.label === "Hero Points")?.current ?? 0} →{" "}
            {a === "start" ? 1 : 0}
          </b>
          <small>
            {a === "start"
              ? "Start with 1 Hero Point. Record additional GM awards in Resources."
              : "Unspent Hero Points expire at session end."}{" "}
            The in-game clock and daily resources stay unchanged.
          </small>
        </div>
      ) : a === "mode" ? (
        <label>
          Mode
          <Select name="mode" defaultValue={s.mode}>
            {modes.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </Select>
        </label>
      ) : a === "refocus" ? (
        <>
          <label>
            Focus pool
            <Select name="label">
              {pools.map((p) => (
                <option key={p.label}>{p.label}</option>
              ))}
            </Select>
          </label>
          <p>
            Spend 10 minutes to recover Focus Points and reduce Cursebound if
            active. Include this time only once.
          </p>
        </>
      ) : (
        <>
          <div className="pair" key={a}>
            <Num
              title="Duration"
              name="duration"
              min={1}
              value={a === "rest" ? 8 : a === "prepare" ? 1 : 10}
            />
            <label>
              Unit
              <Select
                name="unit"
                defaultValue={a === "advance" ? "60" : "3600"}
              >
                <option value="1">Seconds</option>
                <option value="60">Minutes</option>
                <option value="3600">Hours</option>
                <option value="86400">Days</option>
              </Select>
            </label>
          </div>
          {a === "rest" && (
            <Num
              title="HP recovered · GM total"
              name="healing"
              value={restHealing(s) ?? 0}
            />
          )}
          {a === "prepare" && <DailyStaff />}
          {a === "prepare" && (
            <small>
              Requires a new rest. Daily resources and Remaster focus pools
              refresh.
            </small>
          )}
        </>
      )}
      {s.effects
        .filter((e) => e.until)
        .map((e) => (
          <small key={e.label}>
            {e.label} expires {timeText(e.until!)}
          </small>
        ))}
    </>
  );
}
function Check({ panel }: { panel: DialogState }) {
  const [skill, changeSkill] = useState("Perception");
  const initiativeRoll = panel.label === "initiative";
  const { v, run } = useApp(),
    s = v.state;
  const [selected, select] = useState(panel.stat ?? panel.label ?? "Custom");
  const r = initiativeRoll ? initiative(s, skill) : null;

  const parts = panel.label?.split("/");
  const position = Number(parts?.[2]);
  const pet =
    parts?.[0] === "pet" ? companions(v.state)[Number(parts[1])] : undefined;
  const companion = pet && sheet(v.state, pet),
    strike = companion?.attacks[position];
  const grip = useFirmGrip(!initiativeRoll && !pet && validSkill(selected));
  const [grapple, vsGrapple] = useState(false);
  const wornGrease =
    selected === "Fortitude" &&
    !pet &&
    s.items.some((x) => x.equipped && x.grease?.usage === "worn");
  const [rewrite, retry] = useState(false);
  type Adjustment = NonNullable<Extract<Op, { kind: "check" }>["adjustment"]>;
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<Adjustment["type"]>("circumstance");
  const [label, setLabel] = useState<Adjustment["label"]>();
  const publicLabel =
    type === "circumstance"
      ? "Aid"
      : type === "status"
        ? "Guidance"
        : undefined;
  const shared = label === publicLabel ? label : undefined;
  const [source, setSource] = useState("");
  const existing =
    wornGrease && grapple
      ? [{ source: "Grease", type: "circumstance", value: 2 }]
      : grip.modifiers;
  const baseline = checkInfo(s, selected, existing);
  const adjustable =
    !initiativeRoll &&
    !pet &&
    !rewrite &&
    selected !== "Flat check" &&
    selected !== "Unarmed attack" &&
    baseline.total !== null;
  const adjustment =
    adjustable && Number.isInteger(+amount) && +amount !== 0
      ? {
          source: source.trim() || shared || "Situational adjustment",
          label: shared,
          type,
          value: +amount,
          base: baseline.total!,
        }
      : undefined;
  const info = adjustment
    ? checkInfo(s, selected, [...existing, adjustment])
    : baseline;
  const bonus = strike
    ? strike.bonus - strike.step * Number(parts?.[3])
    : companion?.checks[parts?.[2] ?? ""];

  const mythic = rewriteModifier(s, selected);
  const points =
    v.state.pools.find((x) => x.label === "Mythic Points")?.current ?? 0;
  const modifier =
    rewrite && mythic !== null ? mythic : (bonus ?? r?.total ?? info.total);
  const roll = useD20(
    modifier,
    "",
    skill + selected,
    initiativeRoll || pet || rewrite ? undefined : selected,
    undefined,
    false,
    initiativeRoll && skill !== "Perception",
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const op = roll.op(str(f, "label"));
        if (rewrite) op.mythic = true;
        if (adjustment && !roll.adjusted && !roll.assured)
          op.adjustment = adjustment;
        if (strike && s.turn)
          run([{ kind: "minion", actor: "companion", action: "Strike" }, op]);
        else if (
          initiativeRoll &&
          s.effects.some((e) => e.label === "Scouting")
        )
          run([
            op,
            { kind: "condition", label: "Scouting", value: 0, seconds: 0 },
          ]);
        else run(op);
      }}
    >
      {!initiativeRoll && !pet && !panel.stat && !panel.label && (
        <ChooseCheck
          value={selected}
          change={(name) => {
            select(name);
            setAmount("");
            setType("circumstance");
            setLabel(undefined);
            setSource("");
            retry(false);
            roll.changeFace("");
          }}
        />
      )}
      {initiativeRoll && (
        <label>
          Initiative check
          <Select value={skill} onChange={(e) => changeSkill(e.target.value)}>
            {[
              ...new Set([
                "Perception",
                ...(v.state.progress
                  ? [
                      ...Object.keys(skillKey),
                      ...Object.keys(v.state.progress.skills),
                    ]
                  : []),
              ]),
            ]
              .filter((x) => initiative(v.state, x))
              .map((x) => (
                <option key={x}>{x}</option>
              ))}
          </Select>
          <small>
            Use a skill when the GM calls for it. Check situational bonuses
            before rolling.
          </small>
        </label>
      )}

      {r && (
        <small>
          Baseline {plus(r.base!)}{" "}
          {r.applied.map((m) => m.source + " " + m.value).join(", ")} · Total{" "}
          {roll.modifier === "" ? "—" : plus(+roll.modifier)}
        </small>
      )}
      {mythic !== null && !roll.misfortune && (
        <>
          <label className="row">
            <input
              type="checkbox"
              name="mythic"
              checked={rewrite}
              disabled={!points}
              onChange={(e) => {
                retry(e.target.checked);
                roll.changeFace("");
              }}
            />
            Rewrite Fate · spend 1 Mythic Point ({points} left)
          </label>
          {rewrite && (
            <small>
              Enter a new roll with mythic proficiency ({plus(mythic)} total).
              You must keep this result.
            </small>
          )}
        </>
      )}
      <div hidden={selected !== "Custom" || !!initiativeRoll || !!pet}>
        <Field
          key={"label" + skill + selected}
          name="label"
          title="Check"
          value={
            initiativeRoll
              ? "Initiative · " + skill
              : pet
                ? pet.name + " · " + (strike?.label ?? parts?.[2])
                : selected === "Custom"
                  ? "Check"
                  : selected
          }
        />
      </div>
      {grip.controls}
      {wornGrease && (
        <label className="row">
          <input
            type="checkbox"
            checked={grapple}
            onChange={(e) => vsGrapple(e.target.checked)}
          />
          Save against Grapple · Grease +2 circumstance
        </label>
      )}
      {selected === "Perception" && (
        <small>
          For Seek or Sense Motive the GM may roll secretly. Check which senses
          apply.
        </small>
      )}
      {selected === "Perception" &&
        s.build.edition === "Remaster" &&
        s.effects.some((e) => ["Blinded", "Unconscious"].includes(e.label)) && (
          <small>
            Sight required · Automatic critical failure. Roll only if another
            sense can work.
          </small>
        )}
      {selected === "Perception" &&
        s.build.edition === "Remaster" &&
        s.effects.some((e) => e.label === "Deafened") && (
          <small>
            Hearing required · Automatic critical failure. If sound and another
            sense both matter, apply a −2 status penalty.
          </small>
        )}
      {selected === "Arcana" && (
        <small>
          Use Arcana for magical theory and arcane identification. Check
          training and any secret rolls with the GM.
        </small>
      )}
      <D20
        title={
          initiativeRoll
            ? "Initiative"
            : pet
              ? pet.name + " · " + (strike?.label ?? parts?.[2])
              : selected
        }
        modifierSource={
          adjustment && adjustmentSummary(adjustment, info.total!)
        }
        explanation={
          !initiativeRoll && !pet && !rewrite ? info.explanation : undefined
        }
        roll={roll}
        flat={selected === "Flat check"}
      >
        {adjustable && !roll.assured && (
          <>
            <div className="pair">
              <label>
                Situational adjustment
                <input
                  type="number"
                  min={-100}
                  max={type === "untyped" ? 0 : 100}
                  placeholder="±0"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    roll.resetModifier();
                  }}
                />
              </label>
              <label>
                Modifier type
                <Select
                  value={type}
                  onChange={(e) => {
                    setType(e.target.value as Adjustment["type"]);
                    roll.resetModifier();
                  }}
                >
                  <option value="circumstance">Circumstance</option>
                  <option value="item">Item</option>
                  <option value="status">Status</option>
                  <option value="untyped">Untyped penalty</option>
                </Select>
              </label>
            </div>
            {adjustment && !roll.adjusted && (
              <>
                {publicLabel && (
                  <label>
                    Shared adjustment label
                    <Select
                      value={shared ?? ""}
                      onChange={(e) =>
                        setLabel(e.target.value ? publicLabel : undefined)
                      }
                    >
                      <option value="">Amount and type only</option>
                      <option>{publicLabel}</option>
                    </Select>
                  </label>
                )}
                <label>
                  Adjustment source
                  <input
                    value={source}
                    maxLength={100}
                    placeholder="Optional · private history"
                    onChange={(e) => setSource(e.target.value)}
                  />
                </label>
              </>
            )}
            <small>
              {roll.adjusted
                ? "Your manual total takes precedence. Restore " +
                  info.total +
                  " to use the calculated modifier."
                : "Enter a bonus or penalty for this roll. Only the strongest bonus and penalty of each type apply. Untyped penalties stack."}
            </small>
          </>
        )}
      </D20>
      <Footer title="Review" />
    </form>
  );
}
function Health({ name }: { name: "Damage" | "Heal" | "Temporary HP" }) {
  const { v, save, task, busy } = useApp();
  const [input, change] = useState(""),
    [plan, setPlan] = useState<Preview>(),
    [error, fail] = useState("");
  const [impact, setImpact] = useState("");
  const [keepHeld, keep] = useState<number[]>([]);
  const [types, setTypes] = useState("");
  const [magical, setMagical] = useState(false);
  const knockout =
    name === "Damage" &&
    v.state.build.edition === "Remaster" &&
    +input > v.state.temp + (v.state.stamina?.current ?? 0) &&
    +input >= v.state.hp + v.state.temp + (v.state.stamina?.current ?? 0);
  const kind = name === "Damage" ? "damage" : name === "Heal" ? "heal" : "temp";
  useEffect(() => {
    let mounted = true;
    if (
      input !== "" &&
      Number.isInteger(+input) &&
      +input >= (kind === "temp" ? 0 : 1)
    ) {
      api<Preview>("preview", {
        actor: v.id,
        revision: v.revision,
        ops: [
          {
            kind,
            amount: +input,
            ...(magical && kind === "heal" ? { magical: true } : {}),
            ...(types.trim()
              ? {
                  types: types
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean),
                }
              : {}),
            impact: (knockout && impact) || undefined,
            keepHeld:
              knockout && impact !== "manual" && keepHeld.length
                ? keepHeld
                : undefined,
          },
        ],
      })
        .then((p) => {
          if (mounted) setPlan(p);
        })
        .catch((e) => {
          if (mounted) fail(e.message);
        });
    }
    return () => {
      mounted = false;
    };
  }, [input, v, kind, knockout, impact, types, keepHeld, magical]);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (plan && !busy)
          task(async () =>
            save(await api<View>("confirm", { key: plan.id, confirm: true })),
          );
      }}
    >
      <p>
        {v.state.build.name} · {v.state.hp} / {currentMaxHP(v.state)} HP ·{" "}
        {v.state.temp} temporary
        {v.state.stamina && " · " + v.state.stamina.current + " SP"}
      </p>
      <label>
        {kind === "damage"
          ? "Final damage after mitigation"
          : kind === "heal"
            ? "Healing amount"
            : "Replace temporary HP with"}
        <input
          name="amount"
          required
          type="number"
          inputMode="numeric"
          min={kind === "temp" ? 0 : 1}
          max={99999}
          value={input}
          onChange={(e) => {
            change(e.target.value);
            setPlan(undefined);
            fail("");
          }}
        />
      </label>
      {kind === "heal" && !!curseValue(v.state, "Life") && (
        <label className="row">
          <input
            type="checkbox"
            checked={magical}
            onChange={(e) => {
              setMagical(e.target.checked);
              setPlan(undefined);
            }}
          />
          Magical healing · apply Life curse
        </label>
      )}
      {kind === "damage" &&
        v.state.effects.some(
          (x) => x.label.toLowerCase() === "regeneration",
        ) && (
          <label>
            Damage types
            <input
              value={types}
              placeholder="Example, acid, slashing"
              onChange={(e) => {
                setTypes(e.target.value);
                setPlan(undefined);
              }}
            />
            <small>Include any type that suppresses regeneration.</small>
          </label>
        )}
      {knockout && (
        <label>
          Knockout
          <Select
            value={impact}
            onChange={(e) => {
              setImpact(e.target.value);
              setPlan(undefined);
              fail("");
            }}
          >
            <option value="">Lethal damage</option>
            <option value="critical">Critical hit or critical failure</option>
            <option value="nonlethal">Nonlethal damage</option>
            <option value="manual">GM handles conditions</option>
          </Select>
        </label>
      )}
      {knockout && !!v.state.hp && impact !== "manual" && (
        <KeepHeld
          keep={keepHeld}
          change={(values) => {
            keep(values);
            setPlan(undefined);
            fail("");
          }}
        />
      )}
      <div role="status">
        {error ||
          plan?.changes.map((c) => (
            <p key={c.field}>
              {c.field} {c.before} → <b>{c.after}</b>
            </p>
          ))}
        {plan?.warnings.map((w) => (
          <small key={w}>{w}</small>
        ))}
      </div>
      <Footer title={"Confirm " + name.toLowerCase()} disabled={!plan} />
    </form>
  );
}
export function ActionForm({ panel }: { panel: DialogState }) {
  const { v, run } = useApp(),
    s = v.state,
    f = s.familiar,
    name = panel.name;
  const pool = s.pools.find((p) => p.label === panel.label);
  const current = s.effects.find(
    (e) => e.origin === panel.origin && e.label === panel.label,
  );
  const [adjust, setAdjust] = useState(!!current?.adjustment);
  const duration = current?.until ? current.until - s.time : 0;
  let body;
  switch (name) {
    case "Damage":
    case "Heal":
    case "Temporary HP":
      return <Health name={name} />;
    case "Condition":
      body = (
        <>
          <ConditionFields
            field="label"
            initial={current?.label ?? panel.label}
            value={current?.value}
            sourceDC={current?.sourceDC}
            origin={current?.origin}
            suppressors={current?.suppressors}
            seconds={duration}
          />
          <label className="row">
            <input
              type="checkbox"
              checked={adjust}
              onChange={(e) => setAdjust(e.target.checked)}
              name="adjust"
            />
            Apply a custom modifier
          </label>
          {adjust && (
            <div className="fieldblock">
              <small>
                Use a distinct name for a new effect. Named conditions still
                apply their standard effects.
              </small>
              <div className="pair">
                <label>
                  Modifier type
                  <Select
                    name="bonusType"
                    defaultValue={current?.adjustment?.type ?? "status"}
                  >
                    {["status", "circumstance", "item", "untyped"].map((k) => (
                      <option key={k} value={k}>
                        {k === "untyped" ? "Untyped penalty" : k}
                      </option>
                    ))}
                  </Select>
                </label>
                <Num
                  title="Bonus or penalty"
                  name="amount"
                  min={-100}
                  max={100}
                  value={current?.adjustment?.amount ?? 1}
                />
              </div>
              <fieldset className="targetlist">
                <legend>Apply to</legend>
                {[
                  ...new Set([
                    ...targets,
                    ...Object.keys(skillKey),
                    ...Object.keys(s.progress?.skills ?? {}),
                    ...(current?.adjustment?.targets ?? []),
                  ]),
                ].map((t) => (
                  <label className="row" key={t}>
                    <input
                      name="target"
                      type="checkbox"
                      defaultChecked={current?.adjustment?.targets.includes(t)}
                      value={t}
                    />
                    {t}
                  </label>
                ))}
              </fieldset>
              <small>
                Attacks includes Strikes and spell attacks. Use negative amounts
                for penalties. Speed is in feet.
              </small>
            </div>
          )}
        </>
      );
      break;
    case "Edit resource":
    case "New resource":
      body = (
        <>
          {pool ? (
            <>
              <b>{pool.label}</b>
              <input type="hidden" name="label" value={pool.label} />
            </>
          ) : (
            <Field title="Resource name" name="label" />
          )}
          <div className="pair">
            <Num title="Current" name="current" value={pool?.current ?? 0} />
            <Num title="Maximum" name="max" value={pool?.max ?? 1} min={1} />
          </div>
          <label>
            Recovery
            <Select name="recovery" defaultValue={pool?.recovery}>
              <option>Manual</option>
              <option>Daily</option>
              <option>Refocus</option>
            </Select>
          </label>
          {pool && (
            <button
              type="button"
              onClick={() => run({ kind: "removePool", label: pool.label })}
            >
              Remove resource
            </button>
          )}
        </>
      );
      break;
    case "Add spell":
      body = <SpellFields initial={panel.label} />;
      break;
    case "Familiar":
      body = (
        <>
          <Field title="Familiar name" name="label" value={f?.name} />
          <div className="pair">
            <Num title="HP" name="hp" value={f?.hp ?? s.build.level * 5} />
            <Num
              title="Maximum HP"
              name="max"
              value={f?.max ?? s.build.level * 5}
              min={1}
            />
          </div>
          <FamiliarPicks s={s} />
          <label>
            Notes and actions
            <textarea name="notes" defaultValue={f?.notes} maxLength={1000} />
          </label>
          <small>
            Linked to {s.build.name}. Base HP {s.build.level * 5} · With Tough{" "}
            {s.build.level * 7}.
          </small>
        </>
      );
      break;
    case "Character details": {
      const defaults = profileDefaults(s);
      body = (
        <>
          <small>
            Blank fields use ancestry and class suggestions where available.
            These entries are descriptive. Apply special effects separately.
          </small>
          <details open={panel.label === "Backstory"}>
            <summary>Backstory &amp; play notes</summary>
            <small>
              Write freely about your past, people you know or how you want to
              play. Each field holds up to {storyLimit.toLocaleString()}{" "}
              characters.
            </small>
            <label>
              Backstory for the GM
              <textarea
                name="sharedStory"
                rows={5}
                maxLength={storyLimit}
                defaultValue={s.story?.shared}
                placeholder="My sister vanished during the miners’ strike. I’d like to find out why."
              />
            </label>
            <small>
              Visible to the GM of every campaign where you select this
              character. Leave blank to share nothing.
            </small>
            <label>
              Private backstory
              <textarea
                name="privateStory"
                rows={5}
                maxLength={storyLimit}
                defaultValue={s.story?.private}
                placeholder="When I’m nervous, offer a bargain before drawing my sword."
              />
            </label>
            <small>
              Only you can read this in the app. Your character backup includes
              both fields.
            </small>
          </details>
          <ProfileAlignment initial={s.profile?.alignment} />
          {fields
            .filter((k) => k !== "alignment")
            .map((k) => (
              <label key={k}>
                {titles[k]}
                <textarea
                  rows={
                    ["specials", "formulas", "languages"].includes(k) ? 2 : 1
                  }
                  name={k}
                  placeholder={defaults[k] ?? ""}
                  maxLength={4000}
                  defaultValue={s.profile?.[k] ?? ""}
                />
              </label>
            ))}
        </>
      );
      break;
    }
    case "Notes":
      body = (
        <label>
          Session notes
          <textarea
            name="notes"
            rows={8}
            defaultValue={s.notes}
            maxLength={5000}
          />
        </label>
      );
      break;
    case "Time & recovery":
      body = <Clock initial={panel.label} />;
      break;
    case "Roll check":
      return panel.label?.startsWith("strike/") ? (
        <StrikeRoll label={panel.label} />
      ) : (
        <Check panel={panel} />
      );
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(opFrom(panel, new FormData(e.currentTarget)));
      }}
    >
      {body}
      <Footer title="Review" />
    </form>
  );
}
