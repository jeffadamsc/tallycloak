import { DailyStaff } from "./staves.tsx";
import { conditions } from "../../packages/content/play.ts";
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
  plus,
  timeText,
  type Op,
  type State,
} from "../../packages/domain/model.ts";
import { strikes, ammoOptions } from "../../packages/domain/strikes.ts";
import { skillKey } from "../../packages/content/creation.ts";
import {
  stats,
  skillCheck,
  initiative,
  rewriteModifier,
} from "../../packages/domain/engine.ts";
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
import { spellList } from "../../packages/content/spells.ts";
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
    [cost, setCost] = useState(first);
  const castingSource =
    entry?.source ?? (cost.includes(" · ") ? cost.split(" · ")[0] : role);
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
              <select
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
              </select>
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
  const standard = (r: number) =>
    s.pools.find(
      (p) =>
        p.label === role + " · Rank " + r || p.label === role + " 1 · R" + r,
    );
  return (
    <>
      <label>
        Spell
        <input required name="label" maxLength={140} list="spell-options" />
      </label>
      <datalist id="spell-options">
        {spellList
          .filter((x) => (rank ? x.rank > 0 && x.rank <= rank : !x.rank))
          .map((x) => (
            <option value={x.label} key={x.label}>
              {x.traditions.join(" · ")}
            </option>
          ))}
      </datalist>
      <Field
        name="source"
        key={castingSource}
        title="Casting source"
        value={castingSource}
      />
      <label>
        Rank
        <select
          name="rank"
          value={rank}
          onChange={(e) => {
            const r = Number(e.target.value);
            setRank(r);
            setCost(
              s.pools.find((x) => x.label === castingSource + " · Rank " + r)
                ?.label ??
                standard(r)?.label ??
                "",
            );
          }}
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
        </select>
      </label>
      {bookOnly ? (
        <>
          <input type="hidden" name="book" value="yes" />
          <small>
            This records the spell without preparing it or spending a slot.
          </small>
        </>
      ) : (
        <>
          <label>
            Cost per cast
            <select
              name="cost"
              value={cost}
              onChange={(e) => {
                const v = e.target.value;
                setCost(v);
                const r = v.match(/ · (?:Rank |R)(\d+)$/);
                if (r) setRank(Number(r[1]));
              }}
            >
              <option value="">No tracked cost</option>
              {s.pools.map((p) => (
                <option key={p.label}>{p.label}</option>
              ))}
            </select>
          </label>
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
          {rank > 0 && !pool && (
            <small>
              No slot selected. Choose a resource above or track this cast
              manually.
            </small>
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
        <b>Local assistant disabled</b>
        <p>
          Configure WAYFINDER_MODEL with a tool-capable Ollama model and restart
          Wayfinder. All sheet controls work offline.
        </p>
        <button onClick={() => go("Reference")}>Browse references</button>
      </>
    );
  return (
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
        spell list to local Ollama. Review any proposed changes before applying
        them.
      </small>
      <button disabled={busy} className="primary">
        {busy ? "Working…" : "Send to model"}
      </button>
    </form>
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
      return {
        kind: "condition",
        label,
        value: n("value"),
        seconds: n("minutes") * 60 + n("seconds"),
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
        spell: {
          label,
          source: text("source"),
          rank: n("rank"),
          cost: text("cost") || null,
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
          abilities: text("abilities"),
          notes: text("notes"),
        },
      };
    case "Character details":
      return {
        kind: "profile",
        data: Object.fromEntries(
          fields.filter((k) => text(k)).map((k) => [k, text(k)]),
        ),
      };
    case "Notes":
      return { kind: "notes", notes: text("notes") };
    case "Roll check":
      return {
        kind: "check",
        label,
        modifier: n("modifier"),
        ...(text("ammo")
          ? { ammo: { strike: n("weapon"), index: n("ammo") } }
          : {}),
        ...(f.has("mythic") ? { mythic: true } : {}),
        face: n("face"),
        dc: text("dc") ? n("dc") : null,
      };
    case "Time & recovery": {
      const kind = text("activity"),
        seconds = n("duration") * n("unit");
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
function Clock() {
  const { v } = useApp(),
    s = v.state;
  const [a, choose] = useState("advance"),
    pools = s.pools.filter((p) => p.recovery === "Refocus");
  return (
    <>
      <b>
        {timeText(s.time)} · {s.mode}
      </b>
      <label>
        Activity
        <select
          name="activity"
          value={a}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="advance">Advance time</option>
          <option value="mode">Change mode</option>
          {s.build.edition === "Remaster" && pools.length > 0 && (
            <option value="refocus">Refocus</option>
          )}
          <option value="rest">Overnight rest</option>
          <option value="prepare">Daily preparations</option>
        </select>
      </label>
      {a === "mode" ? (
        <label>
          Mode
          <select name="mode" defaultValue={s.mode}>
            {modes.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      ) : a === "refocus" ? (
        <>
          <label>
            Focus pool
            <select name="label">
              {pools.map((p) => (
                <option key={p.label}>{p.label}</option>
              ))}
            </select>
          </label>
          <p>
            Spend 10 minutes to regain one Focus Point. Include this time only
            once.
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
              <select
                name="unit"
                defaultValue={a === "advance" ? "60" : "3600"}
              >
                <option value="1">Seconds</option>
                <option value="60">Minutes</option>
                <option value="3600">Hours</option>
                <option value="86400">Days</option>
              </select>
            </label>
          </div>
          {a === "rest" && (
            <Num title="HP recovered · GM total" name="healing" value={0} />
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
  const { v } = useApp(),
    r = initiativeRoll
      ? initiative(v.state, skill)
      : panel.stat
        ? stats(v.state, panel.stat)
        : panel.label
          ? skillCheck(v.state, panel.label)
          : null;
  const parts = panel.label?.split("/");
  const attack =
    parts?.[0] === "strike"
      ? strikes(v.state, parts[3] === "prey")[Number(parts[1])]
      : null;
  const position = Number(parts?.[2]);
  const pet =
    parts?.[0] === "pet" ? companions(v.state)[Number(parts[1])] : undefined;
  const companion = pet && sheet(v.state, pet),
    strike = companion?.attacks[position];
  const bonus = strike
    ? strike.bonus - strike.step * Number(parts?.[3])
    : companion?.checks[parts?.[2] ?? ""];
  const [face, setFace] = useState("");
  const [rewrite, retry] = useState(false);
  const mythic = rewriteModifier(v.state, panel.stat ?? panel.label ?? "");
  const points =
    v.state.pools.find((x) => x.label === "Mythic Points")?.current ?? 0;
  return (
    <>
      {initiativeRoll && (
        <label>
          Initiative check
          <select value={skill} onChange={(e) => changeSkill(e.target.value)}>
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
          </select>
          <small>
            Use a skill when the GM calls for it. Check situational bonuses
            before rolling.
          </small>
        </label>
      )}
      {attack && (
        <div className="grant">
          {attack.name} · Attack {position + 1}
          {parts?.[3] === "prey" ? " · Hunted prey" : ""}
          <small>Damage · {attack.damage}</small>
        </div>
      )}
      {attack?.ammo && (
        <>
          <input type="hidden" name="weapon" value={parts![1]} />
          <label>
            Ammunition
            <select
              name="ammo"
              defaultValue={ammoOptions(v.state, attack.ammo)[0]?.index ?? ""}
            >
              {ammoOptions(v.state, attack.ammo).map(({ item, index }) => (
                <option key={index} value={index}>
                  Spend 1 · {item.label} ({item.quantity} left)
                  {item.location ? " · " + item.location : ""}
                </option>
              ))}
              <option value="">Track separately</option>
            </select>
          </label>
          <small>
            Confirm reload and range. Spending ammunition is included in this
            roll, even on a miss.
          </small>
        </>
      )}
      {r && (
        <small>
          Baseline {plus(r.base!)}{" "}
          {r.applied.map((m) => m.source + " " + m.value).join(", ")} · Total{" "}
          {plus(r.total!)}
        </small>
      )}
      {mythic !== null && (
        <>
          <label className="row">
            <input
              type="checkbox"
              name="mythic"
              checked={rewrite}
              disabled={!points}
              onChange={(e) => {
                retry(e.target.checked);
                setFace("");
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
      <Field
        key={"label" + skill}
        name="label"
        title="Check"
        value={
          attack
            ? attack.name.slice(0, 129) + " Strike"
            : initiativeRoll
              ? "Initiative · " + skill
              : pet
                ? pet.name + " · " + (strike?.label ?? parts?.[2])
                : panel.stat || panel.label || "Check"
        }
      />
      <div className="pair">
        <Num
          key={skill + String(rewrite)}
          name="modifier"
          title="Total modifier"
          min={-999}
          value={
            rewrite && mythic !== null
              ? mythic
              : attack
                ? attack.attacks[position]
                : (bonus ?? r?.total ?? 0)
          }
        />
        <Num name="dc" title="DC (optional)" required={false} />
      </div>
      <div className="pair">
        <label>
          d20 face
          <input
            type="number"
            min={1}
            max={20}
            name="face"
            required
            value={face}
            onChange={(e) => setFace(e.target.value)}
          />
        </label>
        <button
          type="button"
          onClick={() => {
            const data = new Uint8Array(1);
            do {
              crypto.getRandomValues(data);
            } while (data[0] >= 240);
            setFace(String((data[0] % 20) + 1));
          }}
        >
          Roll d20
        </button>
      </div>
      <small>
        Enter a physical roll or roll here. Review situational modifiers before
        recording.
      </small>
    </>
  );
}
function Health({ name }: { name: "Damage" | "Heal" | "Temporary HP" }) {
  const { v, save, task, busy } = useApp();
  const [input, change] = useState(""),
    [plan, setPlan] = useState<Preview>(),
    [error, fail] = useState("");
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
        ops: [{ kind, amount: +input }],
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
  }, [input, v, kind]);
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
        {v.state.build.name} · {v.state.hp} / {v.state.build.maxHP} HP ·{" "}
        {v.state.temp} temporary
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
  const current = s.effects.find((e) => e.label === panel.label);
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
          <label>
            Condition or effect
            <input
              required
              readOnly={!!current}
              name="label"
              defaultValue={current?.label ?? panel.label}
              list="effects"
              placeholder="Choose or type a name"
              maxLength={140}
            />
          </label>
          <datalist id="effects">
            {Array.from(conditions.keys()).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </datalist>
          <Num title="Value" name="value" min={1} value={current?.value || 1} />
          <div className="pair">
            <Num
              name="minutes"
              title="Minutes"
              value={Math.floor(duration / 60)}
            />
            <Num
              name="seconds"
              title="Seconds"
              value={duration % 60}
              max={59}
            />
          </div>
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
                  <select
                    name="bonusType"
                    defaultValue={current?.adjustment?.type ?? "status"}
                  >
                    {["status", "circumstance", "item", "untyped"].map((k) => (
                      <option key={k} value={k}>
                        {k === "untyped" ? "Untyped penalty" : k}
                      </option>
                    ))}
                  </select>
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
          <small>
            Zero duration stays until removed. Check the effect on your sheet
            and resolve unlisted effects manually. A matching name replaces its
            prior value.
          </small>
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
            <select name="recovery" defaultValue={pool?.recovery}>
              <option>Manual</option>
              <option>Daily</option>
              <option>Refocus</option>
            </select>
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
          {fields.map((k) => (
            <label key={k}>
              {titles[k]}
              <textarea
                rows={["specials", "formulas", "languages"].includes(k) ? 2 : 1}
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
      body = <Clock />;
      break;
    case "Roll check":
      body = <Check panel={panel} />;
      break;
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
