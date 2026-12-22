import { useState, type ReactNode } from "react";
import { ranks, skillKey } from "../../packages/content/creation.ts";
import { stock, stockByName, type Stock } from "../../packages/content/gear.ts";
import { spellList } from "../../packages/content/spells.ts";
import { proficiency } from "../../packages/domain/builder.ts";
import {
  degreeFromTotal,
  degrees,
  type Degree,
} from "../../packages/domain/dice.ts";
import {
  craft,
  forgery,
  craftFeat,
  knownFormula,
  earnIncome,
  livingCost,
  livingRates,
  maxBatch,
  periods,
  repairPlan,
  repairTiming,
  taskDC,
  subsist,
  downtimeCheck,
  treatDisease,
  treatment,
  type WorkAction,
  type DCScale,
} from "../../packages/domain/downtime.ts";
import { durability } from "../../packages/domain/durability.ts";
import {
  carried,
  moneyText,
  type Category,
} from "../../packages/domain/economy.ts";
import { plus, type Op, type State } from "../../packages/domain/model.ts";

import { active, actionCost, unavailable } from "../../packages/domain/turn.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { D20, Dice, ResultChoice, useD20, useDice } from "./rolls.tsx";
import { Footer, useApp } from "./shared.tsx";

const adjustments = [
  [-10, "Incredibly easy"],
  [-5, "Very easy"],
  [-2, "Easy"],
  [0, "Standard"],
  [2, "Hard · Uncommon"],
  [5, "Very hard · Rare"],
  [10, "Incredibly hard · Unique"],
] as const;

export function DCSuggestion({
  apply,
  level,
  adjustment = 0,
}: {
  apply: (dc: string) => void;
  level?: number;
  adjustment?: number;
}) {
  const {
    v: { state: s },
  } = useApp();
  const [scale, choose] = useState<DCScale>("level");
  const [n, setN] = useState(level ?? Math.min(s.build.level, 25));
  const [change, adjust] = useState(adjustment);
  const without = s.progress?.origin?.withoutLevel;
  const dc = taskDC(scale, n, change, without);
  return (
    <details className="adjust">
      <summary>GM difficulty guide</summary>
      <div>
        <div className="pair">
          <label>
            DC by
            <Select
              value={scale}
              onChange={(e) => {
                choose(e.target.value as DCScale);
                setN(
                  e.target.value === "level"
                    ? (level ?? Math.min(s.build.level, 25))
                    : 1,
                );
              }}
            >
              <option value="level">Level</option>
              <option value="simple">Simple rank</option>
              <option value="spell">Spell rank</option>
            </Select>
          </label>
          <label>
            Difficulty
            <Select value={n} onChange={(e) => setN(+e.target.value)}>
              {scale === "simple"
                ? ranks.map((r, i) => (
                    <option key={r} value={i}>
                      {r}
                    </option>
                  ))
                : Array.from(
                    { length: scale === "level" ? 26 : 10 },
                    (_, i) => {
                      const v = scale === "level" ? i : i + 1;
                      return (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      );
                    },
                  )}
            </Select>
          </label>
        </div>
        <label>
          Adjustment
          <Select value={change} onChange={(e) => adjust(+e.target.value)}>
            {adjustments.map(([value, label]) => (
              <option key={value} value={value}>
                {label} {plus(value)}
              </option>
            ))}
          </Select>
        </label>
        <small>
          {without ? "Proficiency without Level · " : ""}Use this only if the GM
          agrees. Clear the DC for a private result.
        </small>
        <button type="button" onClick={() => apply(String(dc))}>
          Use DC {dc}
        </button>
      </div>
    </details>
  );
}

function NumberField({
  title,
  value,
  set,
  min = 0,
  max = 99999,
  optional = false,
}: {
  title: string;
  value: string | number;
  set: (v: string) => void;
  min?: number;
  max?: number;
  optional?: boolean;
}) {
  return (
    <label>
      {title}
      <input
        type="number"
        min={min}
        max={max}
        required={!optional}
        value={value}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  );
}
function Toggle({
  value,
  set,
  children,
}: {
  value: boolean;
  set: (v: boolean) => void;
  children: ReactNode;
}) {
  return (
    <label className="row">
      <input
        type="checkbox"
        checked={value}
        onChange={(e) => set(e.target.checked)}
      />
      {children}
    </label>
  );
}
function has(s: State, label: string) {
  return !!s.progress?.feats.some((f) => f.label === label);
}

function useExpenses() {
  const [standard, choose] = useState<keyof typeof livingRates | "">("");
  const [period, pick] = useState<(typeof periods)[number]>("Week");
  const [count, set] = useState("1");
  const value =
    standard && Number.isInteger(+count) && +count > 0 && +count <= 9999
      ? livingCost(standard, period, +count)
      : 0;
  const fields = (
    <details className="adjust">
      <summary>
        Cost of living{standard ? " · " + moneyText(value) : " (optional)"}
      </summary>
      <div>
        <small>
          Charge only the billing periods the GM assigns. Keep rest and daily
          preparations separate.
        </small>
        <label>
          Standard of living
          <Select
            value={standard}
            onChange={(e) => choose(e.target.value as typeof standard)}
          >
            <option value="">No charge</option>
            {Object.keys(livingRates).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </label>
        {standard && (
          <div className="pair">
            <label>
              Period
              <Select
                value={period}
                onChange={(e) => pick(e.target.value as typeof period)}
              >
                {periods.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
            <NumberField
              title="Number of periods"
              min={1}
              max={9999}
              value={count}
              set={set}
            />
          </div>
        )}
      </div>
    </details>
  );
  return { fields, value };
}

type Plan = { detail: string; ops: Op[] };
type TaskProps = {
  name: WorkAction;
  quick?: boolean;
  hours?: number;
  explored?: number;
  initialDC?: string;
  skill: string;
  level: number;
  adjustment?: number;
  resume?: boolean;
  original?: Degree;
  disabled?: boolean;
  children?: (grade: Degree | undefined, rank: number) => ReactNode;
  resolve: (grade: Degree, rank: number, expenses: number) => Plan;
};
function Task({
  name,
  quick = false,
  hours,
  explored,
  initialDC,
  skill,
  level,
  adjustment = 0,
  resume,
  original,
  disabled,
  children,
  resolve,
}: TaskProps) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const repairing = name === "Repair";
  const income = name === "Earn Income";
  const training = !repairing && name !== "Subsist";
  const expenses = useExpenses();
  const sheet = s.progress;
  const [manualRank, chooseRank] = useState("");
  const rank = sheet
    ? (sheet.skills[skill] ?? 0)
    : manualRank === ""
      ? -1
      : +manualRank;
  const [previous, choosePrevious] = useState<Degree>();
  const dc = taskDC("level", level, adjustment, sheet?.origin?.withoutLevel);
  const info = downtimeCheck(s, skill, name, explored, hours);
  const roll = useD20(
    info.total,
    initialDC ?? (income ? "" : String(dc)),
    skill,
    undefined,
    undefined,
    false,
    true,
  );
  const [assured, setAssured] = useState(false);
  const assuredTotal = 10 + proficiency(s.build.level, rank, sheet);
  const grade = resume
    ? (original ?? previous)
    : assured
      ? roll.dc === ""
        ? roll.reported
        : degreeFromTotal(assuredTotal, +roll.dc)
      : roll.grade;
  const known = rank >= 0;
  const blocked = training && rank === 0;
  const timing = repairTiming(rank, quick);
  const reasons =
    !income && name !== "Subsist" && active(s, "Restrained")
      ? "Restrained prevents this manipulate action."
      : repairing
        ? unavailable(
            s,
            timing.cost,
            name,
            timing.minutes ? "Exploration" : undefined,
          )
        : unavailable(s, 0, name, "Downtime");
  let plan: Plan | undefined;
  let error = "";
  if (grade && known && !blocked && !disabled) {
    try {
      plan = resolve(grade, rank, expenses.value);
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const rollOps =
    resume || !grade
      ? []
      : assured
        ? [
            {
              kind: "activity" as const,
              label: "Assurance · " + skill,
              cost: 0,
              timing: "Automatic" as const,
              detail:
                assuredTotal +
                (roll.dc ? " vs DC " + roll.dc : "") +
                " · " +
                grade,
            },
          ]
        : [roll.op(skill)];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (plan && !reasons) run([...rollOps, ...plan.ops]);
      }}
    >
      {!sheet && (
        <label>
          {skill} proficiency
          <Select
            value={manualRank}
            required
            onChange={(e) => chooseRank(e.target.value)}
          >
            <option value="">Choose your rank</option>
            {ranks.map((name, i) => (
              <option key={name} disabled={training && i === 0} value={i}>
                {name}
              </option>
            ))}
          </Select>
        </label>
      )}
      {blocked && (
        <small role="alert">This activity requires training in {skill}.</small>
      )}
      {reasons && <small role="alert">{reasons}</small>}
      {original ? (
        <small>Original result · {original} · No new check or setup.</small>
      ) : resume ? (
        <>
          <small>
            Use the result from History only if this work can continue. No new
            check.
          </small>
          <label>
            Original result
            <Select
              required
              value={previous ?? ""}
              onChange={(e) => choosePrevious(e.target.value as Degree)}
            >
              <option value="" disabled>
                Choose the prior result
              </option>
              {degrees.slice(income ? 1 : 2).map((g) => (
                <option key={g}>{g}</option>
              ))}
            </Select>
          </label>
        </>
      ) : (
        <>
          {!roll.misfortune && has(s, "Assurance (" + skill + ")") && (
            <Toggle
              value={assured}
              set={(v) => {
                setAssured(v);
                roll.changeFace("");
              }}
            >
              Use Assurance · {assuredTotal}
            </Toggle>
          )}
          {assured ? (
            <>
              <NumberField
                title="GM’s DC"
                value={roll.dc}
                set={roll.setDC}
                optional
              />
              {roll.dc ? (
                <b>{grade}</b>
              ) : (
                <ResultChoice
                  kind="check"
                  value={roll.reported}
                  change={roll.report}
                />
              )}
            </>
          ) : (
            <D20
              title={skill + (sheet ? " · " + ranks[rank] : "")}
              dcLabel={name === "Treat Disease" ? "Disease DC" : "GM’s DC"}
              report="check"
              roll={roll}
              explanation={info.explanation}
            >
              {name !== "Treat Disease" && (
                <DCSuggestion
                  apply={roll.setDC}
                  level={level}
                  adjustment={adjustment}
                />
              )}
            </D20>
          )}
          {income && (
            <small>
              The GM normally keeps the DC private. If shared, enter it above or{" "}
              <button
                className="link"
                type="button"
                onClick={() => roll.setDC(String(dc))}
              >
                use standard DC {dc}
              </button>
              .
            </small>
          )}
          {!repairing && roll.first && (
            <small>Ask the GM before using a reroll in downtime.</small>
          )}
        </>
      )}
      {children?.(grade, rank)}
      {(income || name === "Craft") && expenses.fields}
      {error && <small role="alert">{error}</small>}
      {plan && (
        <div className="resolution" aria-live="polite">
          <b className="outcome">{plan.detail}</b>
        </div>
      )}
      <Footer title="Review" disabled={!plan || !!reasons} />
    </form>
  );
}

export function EarnIncome() {
  const {
    v: { state: s },
  } = useApp();
  const lore = Object.keys(
    s.progress?.skills ?? s.candidate?.skills ?? {},
  ).filter((k) => k.endsWith(" Lore"));
  const common = ["Crafting", ...lore, "Performance"];
  const skills = [...new Set([...common, ...Object.keys(skillKey)])];
  const [selected, choose] = useState(
    skills.find((k) => s.progress?.skills[k]) ?? "Crafting",
  );
  const [topic, setTopic] = useState("");
  const skill =
    selected || (topic.trim().replace(/ lore$/i, "") + " Lore").trim();
  const [task, setTask] = useState(String(Math.min(s.build.level, 20)));
  const [days, setDays] = useState("1");
  const [prep, setPrep] = useState("0");
  const [resume, setResume] = useState(false);
  const valid =
    task !== "" && Number.isInteger(+task) && +task >= 0 && +task <= 20;
  return (
    <>
      <div className="actionbrief">
        <b>Earn Income · Downtime</b>Ask the GM which job is available and how
        long it lasts. One check sets the daily pay.
      </div>
      <label>
        Work skill
        <Select value={selected} onChange={(e) => choose(e.target.value)}>
          {!s.progress && <option value="">Other Lore</option>}
          {skills.map((k) => (
            <option key={k} value={k}>
              {k}
              {s.progress ? " · " + ranks[s.progress.skills[k] ?? 0] : ""}
            </option>
          ))}
        </Select>
      </label>
      {!selected && (
        <label>
          Lore topic
          <input
            required
            value={topic}
            maxLength={95}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Sailing"
          />
        </label>
      )}
      {selected && !common.includes(skill) && (
        <small>
          Confirm specialized work with the GM. The DC is usually higher.
        </small>
      )}
      <div className="pair">
        <NumberField title="Task level" max={20} value={task} set={setTask} />
        <NumberField
          title="Workdays"
          min={1}
          max={365}
          value={days}
          set={setDays}
        />
      </div>
      <details className="adjust">
        <summary>Preparation or continuing work</summary>
        <div>
          <Toggle value={resume} set={setResume}>
            Continue the same job
          </Toggle>
          {!resume && (
            <NumberField
              title="Unpaid days before work"
              max={364}
              value={prep}
              set={setPrep}
            />
          )}
          <small>
            Confirm any DC change for preparation. Use only ongoing bonuses for
            downtime checks.
          </small>
        </div>
      </details>
      {valid ? (
        <Task
          key={selected + task + resume}
          name="Earn Income"
          level={+task}
          skill={skill}
          resume={resume}
          resolve={(grade, rank, expenses) =>
            earnIncome({
              skill,
              level: +task,
              days: +days,
              preparation: resume ? 0 : +prep,
              grade,
              rank,
              expenses,
            })
          }
        />
      ) : (
        <small role="alert">Choose a task level from 0 to 20.</small>
      )}
    </>
  );
}

const craftable = stock.filter((x) => x.category !== "Services" && x.price > 0);
function ContinueCraft({ index, back }: { index: number; back: () => void }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const p = s.crafts![index];
  const [extra, setExtra] = useState("0");
  const [finish, setFinish] = useState(true);
  return (
    <>
      <button className="link" onClick={back}>
        All crafting projects
      </button>
      <div className="actionbrief">
        <b>
          {p.quantity} × {p.id}
          {p.spell ? " · " + p.spell : ""}
        </b>
        {p.balance} cp remaining · Materials paid
      </div>
      <Task
        name="Craft"
        skill="Crafting"
        level={p.custom?.level ?? stockByName.get(p.id)?.level ?? 0}
        resume
        original={p.grade}
        resolve={(grade, rank, expenses) =>
          craft({
            ...p,
            efficient: p.quantity > 4,
            grade,
            rank,
            expenses,
            level: s.build.level,
            saved: index,
            extra: +extra,
            finish,
          })
        }
      >
        {() => (
          <>
            <NumberField
              title="Extra days"
              max={365}
              value={extra}
              set={setExtra}
            />
            <Toggle value={finish} set={setFinish}>
              Finish now after these days
            </Toggle>
          </>
        )}
      </Task>
      <details className="adjust">
        <summary>Abandon this work</summary>
        <small>Materials already spent stay spent.</small>
        <button
          type="button"
          onClick={() =>
            run({
              kind: "craftProgress",
              project: p,
              saved: index,
              previous: p.balance,
              complete: true,
            })
          }
        >
          Review abandoning project
        </button>
      </details>
    </>
  );
}
export function Craft() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [saved, choose] = useState<number>();
  const [name, set] = useState("");
  if (saved !== undefined && s.crafts?.[saved])
    return <ContinueCraft index={saved} back={() => choose(undefined)} />;
  const item = craftable.find(
    (x) => x.label.toLowerCase() === name.trim().toLowerCase(),
  );
  return (
    <>
      <div className="actionbrief">
        <b>Craft · Downtime</b>Confirm tools, workspace and access with the GM.
        Pay for materials from your wallet.
      </div>
      {s.crafts?.map((p, i) => (
        <button type="button" key={i} onClick={() => choose(i)}>
          Resume {p.id}
          {p.spell ? " · " + p.spell : ""} · {p.balance} cp
        </button>
      ))}
      {!!s.formulas?.length && (
        <details className="adjust">
          <summary>Known formulas · {s.formulas.length}</summary>
          {s.formulas.map((f, i) => (
            <div className="row" key={i}>
              <button type="button" className="link" onClick={() => set(f.id)}>
                {f.id}
              </button>
              <button
                type="button"
                onClick={() =>
                  run({ kind: "formula", formula: f, remove: true })
                }
              >
                Forget {f.id}
              </button>
            </div>
          ))}
        </details>
      )}
      <label>
        Item to craft
        <SuggestInput
          maxLength={140}
          choices={craftable.map((x) => ({
            label: x.label,
            detail: "Level " + x.level + " · " + moneyText(x.price),
          }))}
          placeholder="Search equipment or enter a custom name"
          value={name}
          onValue={set}
        />
      </label>
      {name.trim() ? (
        <Project
          key={item?.label ?? "custom"}
          name={item?.label ?? name.trim()}
          item={item}
        />
      ) : (
        <form>
          <Footer title="Review" disabled />
        </form>
      )}
    </>
  );
}
function Project({ name, item }: { name: string; item?: Stock }) {
  const {
    v: { state: s },
  } = useApp();
  const [quantity, setQuantity] = useState("1");
  const [spell, setSpell] = useState("");
  const [price, setPrice] = useState("");
  const [customLevel, setLevel] = useState("0");
  const [category, setCategory] = useState<Category>("Other");
  const [confirmation, confirmFormula] = useState<{
    name: string;
    rarity: number;
    value: boolean;
  }>();
  const [rarity, setRarity] = useState(0);
  const known = knownFormula(s, name, rarity);
  const formula =
    confirmation?.name === name && confirmation.rarity === rarity
      ? confirmation.value
      : known;
  const setFormula = (value: boolean) =>
    confirmFormula({ name, rarity, value });
  const [materials, setMaterials] = useState("");
  const [resume, setResume] = useState(false);
  const [balance, setBalance] = useState("");
  const [extra, setExtra] = useState("0");
  const [finish, setFinish] = useState(true);
  const [permission, confirm] = useState(false);
  const custom = item
    ? undefined
    : { price: +price, level: +customLevel, bulk: 0, pack: 1, category };
  const entry = item ?? custom!;
  const efficient = !!(
    item &&
    craftFeat(item) === "Alchemical Crafting" &&
    s.progress?.feats.some((f) => f.label === "Efficient Alchemy")
  );
  const limit = maxBatch(entry.category, efficient);
  const amount = limit === 1 ? 1 : +quantity;
  const total = entry.price * amount;
  const required = Math.ceil(total / 2);
  const requiresSpell =
    !!item &&
    !item.spell &&
    (item.category === "Scrolls" || item.category === "Wands");
  const feat = item ? craftFeat(item) : undefined;
  const missing = feat && !has(s, feat);
  const disputed = entry.level === 16 && (s.progress?.skills.Crafting ?? 0) < 4;
  const valid =
    Number.isInteger(total) &&
    total > 0 &&
    total <= 1e10 &&
    !!amount &&
    Number.isInteger(entry.level) &&
    entry.level >= 0 &&
    entry.level <= 20 &&
    (item || customLevel !== "");
  const unavailable = entry.level > s.build.level;
  const matched = resume
    ? s.crafts?.findIndex(
        (c) =>
          c.id === name &&
          c.balance === +balance &&
          c.quantity === amount &&
          c.spell === (requiresSpell ? spell.trim() : undefined),
      )
    : undefined;
  const blocked =
    !!((missing || disputed) && !permission) ||
    !!(requiresSpell && !spell.trim()) ||
    unavailable ||
    !!(!resume && rarity && !formula);
  return (
    <>
      {!item && (
        <>
          <small>
            Custom item · Confirm required feats and update Bulk in Inventory
            after crafting.
          </small>
          <div className="pair">
            <NumberField
              title="Item level"
              max={20}
              value={customLevel}
              set={setLevel}
            />
            <NumberField
              title="Price in cp"
              min={1}
              max={1e9}
              value={price}
              set={setPrice}
            />
          </div>
          <label>
            Item category
            <Select
              value={category}
              onChange={(e) => setCategory(e.target.value as Category)}
            >
              {[
                "Other",
                "Weapons",
                "Armor",
                "Shields",
                "Tools",
                "Adventuring gear",
                "Consumables",
                "Magic",
              ].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </label>
        </>
      )}
      {requiresSpell && (
        <>
          <label>
            Spell
            <SuggestInput
              maxLength={100}
              choices={spellList
                .filter(
                  (x) =>
                    !x.focus &&
                    x.rank &&
                    x.rank <=
                      (item?.wandRank ?? Number(name.match(/rank (\d+)/)?.[1])),
                )
                .map((x) => x.label)}
              value={spell}
              onValue={setSpell}
            />
          </label>
          <small>
            Provide each required spell casting and pay its additional costs
            separately.
          </small>
        </>
      )}
      {limit > 1 && (
        <NumberField
          title="Batch size"
          min={1}
          max={limit}
          value={quantity}
          set={setQuantity}
        />
      )}
      {valid && (
        <small>
          Level {entry.level} · {amount * entry.pack} × {name} · Price{" "}
          {moneyText(total)} · Minimum materials {moneyText(required)}
        </small>
      )}
      <Toggle value={resume} set={setResume}>
        Resume a project
      </Toggle>
      {resume ? (
        <NumberField
          title="Remaining balance in cp"
          min={1}
          max={Math.floor(total / 2)}
          value={balance}
          set={setBalance}
        />
      ) : (
        <>
          <Toggle value={formula} set={setFormula}>
            I have the formula ·{" "}
            {formula ? "1 setup day" : "otherwise 2 setup days"}
            {known ? " · Known" : formula ? " · Save formula" : ""}
          </Toggle>
          <details className="adjust">
            <summary>
              Rarity and materials{rarity ? " · DC " + plus(rarity) : ""}
            </summary>
            <div>
              <label>
                Rarity
                <Select
                  value={rarity}
                  onChange={(e) => setRarity(+e.target.value)}
                >
                  <option value={0}>Common</option>
                  <option value={2}>Uncommon · +2</option>
                  <option value={5}>Rare · +5</option>
                  <option value={10}>Unique · +10</option>
                </Select>
              </label>
              <NumberField
                title="Materials supplied in cp"
                value={materials || required}
                set={setMaterials}
                min={required}
                max={total}
              />
              <small>
                For familiar work the GM may allow an easier DC. Confirm access
                and a formula for uncommon or rarer items.
              </small>
            </div>
          </details>
          {!!rarity && !formula && (
            <small role="alert">A formula is required for this rarity.</small>
          )}
        </>
      )}
      {missing && (
        <small>{feat} is required. It isn’t listed among your feats.</small>
      )}
      {disputed && (
        <small>
          At item level 16, Player Core requires master and GM Core requires
          legendary. Ask which applies.
        </small>
      )}
      {(missing || disputed) && (
        <Toggle value={permission} set={confirm}>
          The GM confirmed my eligibility
        </Toggle>
      )}
      {unavailable && <small role="alert">The item exceeds your level.</small>}
      {valid && (
        <Task
          key={[name, entry.level, rarity, resume].join("/")}
          name="Craft"
          skill="Crafting"
          level={entry.level}
          hours={formula ? 24 : 48}
          adjustment={rarity}
          resume={resume}
          disabled={blocked}
          resolve={(grade, rank, expenses) =>
            craft({
              id: name,
              efficient,
              quantity: amount,
              custom,
              spell: requiresSpell ? spell.trim() : undefined,
              rank,
              grade,
              level: s.build.level,
              expenses,
              rarity,
              formula,
              materials: resume || !materials ? undefined : +materials,
              extra: +extra,
              finish,
              balance: resume ? +balance : undefined,
              saved:
                matched !== undefined && matched >= 0 ? matched : undefined,
            })
          }
        >
          {(grade) =>
            (grade === "Success" || grade === "Critical success") && (
              <>
                <NumberField
                  title="Extra days"
                  max={365}
                  value={extra}
                  set={setExtra}
                />
                <Toggle value={finish} set={setFinish}>
                  Finish now after these days
                </Toggle>
                {!finish && (
                  <small>
                    Craft saves your progress. Work stops when the balance
                    reaches zero.
                  </small>
                )}
              </>
            )
          }
        </Task>
      )}
    </>
  );
}

export function Repair({ index }: { index?: number }) {
  const {
    v: { state: s },
  } = useApp();
  const choices = s.items
    .map((item, i) => ({ item, i, d: durability(item) }))
    .filter(
      ({ item, d }) =>
        item.quantity === 1 &&
        carried(item) &&
        (!d || d.hp < d.max || item.broken),
    );
  const [selected, choose] = useState(
    index ?? choices.find((x) => x.d || x.item.broken)?.i ?? -1,
  );
  const chosen = choices.find((x) => x.i === selected);
  return (
    <>
      <div className="actionbrief">
        <b>Repair</b>Use a repair toolkit with both hands and a stable surface.
        Check the item’s level with the GM.
      </div>
      <label>
        Repair target
        <Select
          value={chosen?.i ?? -1}
          onChange={(e) => choose(+e.target.value)}
        >
          <option value={-1}>Other object · record in History</option>
          {choices.map(({ item, i, d }) => (
            <option value={i} key={i}>
              {item.label}
              {d ? " · " + d.hp + "/" + d.max + " HP" : ""}
            </option>
          ))}
        </Select>
      </label>
      <RepairCheck key={selected} index={chosen?.i} />
    </>
  );
}

function RepairCheck({ index }: { index?: number }) {
  const {
    v: { state: s },
  } = useApp();
  const item = index === undefined ? undefined : s.items[index];
  const target = item && durability(item);
  const [name, setName] = useState("");
  const [hp, setHP] = useState("");
  const [max, setMax] = useState("");
  const [bt, setBT] = useState("");
  const [hardness, setHardness] = useState("");
  const levels = [
    item?.stockId ?? item?.label ?? "",
    ...(item?.runes ?? []),
  ].map((id) => stockByName.get(id)?.level ?? 0);
  const [level, setLevel] = useState(String(Math.max(...levels)));
  const [quick, setQuick] = useState(has(s, "Quick Repair"));
  const dice = useDice("2d6");
  const stats = target ?? {
    hp: +hp,
    max: +max,
    bt: bt === "" ? Math.floor(+max / 2) : +bt,
    hardness: +hardness,
  };
  const ready =
    (item || name.trim()) &&
    (target || (hp !== "" && max !== "" && hardness !== ""));
  const valid =
    level !== "" && Number.isInteger(+level) && +level >= 0 && +level <= 25;
  return (
    <>
      {!item && (
        <label>
          Item name
          <input
            required
            maxLength={140}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
      )}
      {target ? (
        <b>
          HP {target.hp}/{target.max} · Hardness {target.hardness} · Broken at{" "}
          {target.bt}
        </b>
      ) : (
        <>
          <div className="pair">
            <NumberField
              title="Current item HP"
              value={hp}
              set={setHP}
              min={1}
            />
            <NumberField
              title="Maximum item HP"
              value={max}
              set={setMax}
              min={1}
            />
            <NumberField title="Hardness" value={hardness} set={setHardness} />
            <NumberField
              title="Broken threshold"
              value={bt || Math.floor(+max / 2)}
              set={setBT}
            />
          </div>
          {item && (
            <small>These values set this item’s durability in Inventory.</small>
          )}
        </>
      )}
      <NumberField title="Item level" value={level} set={setLevel} max={25} />
      {(!s.progress || quick || has(s, "Quick Repair")) && (
        <Toggle value={quick} set={setQuick}>
          Quick Repair
        </Toggle>
      )}
      {valid && (
        <Task
          key={level}
          name="Repair"
          level={+level}
          skill="Crafting"
          disabled={!ready}
          quick={quick}
          resolve={(grade, rank) => {
            const damage =
              grade === "Critical failure" ? dice.value?.total : undefined;
            const common = { target: stats, grade, rank, quick, damage };
            const plan = repairPlan(
              item && index !== undefined
                ? { ...common, item, index }
                : { ...common, label: name.trim() },
            );
            if (damage) plan.ops.push(...dice.ops("Repair damage"));
            return plan;
          }}
        >
          {(grade, rank) => {
            const { minutes, cost } = repairTiming(rank, quick);
            return (
              <>
                <small>
                  {actionCost(
                    cost,
                    minutes ? "Exploration" : undefined,
                    minutes,
                  )}
                </small>
                {grade === "Critical failure" && (
                  <Dice dice={dice} title="Repair damage" preset />
                )}
              </>
            );
          }}
        </Task>
      )}
    </>
  );
}

export function Subsist() {
  const {
    v: { state: s },
  } = useApp();
  const [skill, choose] = useState("Survival");
  const [explored, set] = useState("0");
  const [rank, setRank] = useState(1);
  const [recover, allow] = useState(false);
  const dc = taskDC("simple", rank, 0, s.progress?.origin?.withoutLevel);
  return (
    <>
      <div className="actionbrief">
        <b>Subsist · Downtime</b>Ask the GM about the terrain, DC and any
        minimum proficiency. The clock includes only the rest of the day.
      </div>
      <label>
        Location
        <Select value={skill} onChange={(e) => choose(e.target.value)}>
          <option value="Survival">Wilderness · Survival</option>
          <option value="Society">Settlement · Society</option>
        </Select>
      </label>
      <div className="pair">
        <label>
          Difficulty
          <Select value={rank} onChange={(e) => setRank(+e.target.value)}>
            {ranks.map((label, i) => (
              <option key={label} value={i}>
                {label} · DC{" "}
                {taskDC("simple", i, 0, s.progress?.origin?.withoutLevel)}
              </option>
            ))}
          </Select>
        </label>
        <NumberField
          title="Exploration hours already counted"
          value={explored}
          set={set}
          max={8}
        />
      </div>
      {+explored > 0 && (
        <small>−5 after exploration. Subsist only after 8 hours or less.</small>
      )}
      <Task
        key={skill + rank + explored}
        name="Subsist"
        level={0}
        skill={skill}
        initialDC={String(dc)}
        explored={+explored}
        resolve={(grade) => subsist(s, grade, +explored, recover)}
      >
        {(grade) =>
          !!active(s, "Fatigued") &&
          (grade === "Success" || grade === "Critical success") && (
            <Toggle value={recover} set={allow}>
              Food and shelter resolve my fatigue
            </Toggle>
          )
        }
      </Task>
    </>
  );
}

export function TreatDisease() {
  const {
    v: { state: s },
  } = useApp();
  const diseases = s.afflictions?.filter((a) => a.type === "Disease") ?? [];
  const [label, choose] = useState("");
  const [name, setName] = useState("");
  const [hours, set] = useState("8");
  const disease = diseases.find((a) => a.label === label);
  const waiting = !!treatment(s, disease).clear.length;
  return (
    <>
      <div className="actionbrief">
        <b>Treat Disease · Downtime</b>Use a healer’s toolkit. Wait for the
        patient’s next save before treating this disease again.
      </div>
      {!!diseases.length && (
        <label>
          Patient
          <Select value={label} onChange={(e) => choose(e.target.value)}>
            <option value="">Another creature</option>
            {diseases.map((d) => (
              <option key={d.label} value={d.label}>
                Self · {d.label}
              </option>
            ))}
          </Select>
        </label>
      )}
      {!disease && (
        <label>
          Patient and disease (optional)
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={140}
          />
        </label>
      )}
      <NumberField
        title="Hours of care"
        value={hours}
        set={set}
        min={8}
        max={365 * 24}
      />
      {waiting && (
        <small role="alert">Treatment is already pending the next save.</small>
      )}
      <Task
        key={label}
        name="Treat Disease"
        skill="Medicine"
        level={0}
        hours={+hours}
        initialDC={disease?.dc?.toString() ?? ""}
        disabled={waiting}
        resolve={(grade) =>
          treatDisease(s, grade, +hours, disease, name.trim())
        }
      />
    </>
  );
}

export function CreateForgery() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [document, setDocument] = useState("");
  const [days, setDays] = useState("1");
  const [sample, requireSample] = useState(false);
  const [bonus, setBonus] = useState("0");
  const [delegated, rollHere] = useState(false);
  const expenses = useExpenses();
  const request = {
    days: +days,
    bonus: sample ? 0 : +bonus,
    document: document.trim(),
    expenses: expenses.value,
  };
  const blocked =
    unavailable(s, 0, "Create Forgery", "Downtime") ||
    (s.progress && !s.progress.skills.Society
      ? "Requires trained Society."
      : "");
  let base: ReturnType<typeof forgery> | undefined;
  let error = "";
  try {
    base = forgery(s, request);
  } catch (e) {
    error = (e as Error).message;
  }
  const roll = useD20(base?.total ?? null, "20", "Society", "Society");
  const ready = !!base && !blocked && (!delegated || !!roll.grade);
  const plan =
    base && delegated && roll.grade
      ? forgery(s, { ...request, manual: +roll.modifier, grade: roll.grade })
      : base;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (plan && ready)
          run(delegated ? [roll.op("Society"), ...plan.ops] : plan.ops);
      }}
    >
      <div className="actionbrief">
        <b>Create Forgery · Downtime</b>
        Confirm writing materials and familiarity with the document. The GM
        usually makes the Society check in secret.
      </div>
      <label>
        Document (optional)
        <input
          value={document}
          onChange={(e) => setDocument(e.target.value)}
          maxLength={120}
        />
      </label>
      <Toggle value={sample} set={requireSample}>
        Specific handwriting · I have a sample
      </Toggle>
      <div className="pair">
        <NumberField
          title="Workdays"
          value={days}
          set={setDays}
          min={1}
          max={365}
        />
        {!sample && (
          <NumberField
            title="Circumstance bonus from GM"
            value={bonus}
            set={setBonus}
            max={4}
          />
        )}
      </div>
      {!s.progress && (
        <small>
          Confirm trained Society. Include the GM’s bonus in the total modifier.
        </small>
      )}
      <Toggle value={delegated} set={rollHere}>
        The GM asked me to roll
      </Toggle>
      {delegated && (
        <D20
          title="Society"
          roll={roll}
          fixedDC
          required
          explanation={base?.explanation}
        />
      )}
      {plan && (
        <div className="resolution">
          <b className="outcome">{plan.detail}</b>
          <small>Close examination uses secret Perception or Society.</small>
        </div>
      )}
      {expenses.fields}
      {(error || blocked) && <small role="alert">{error || blocked}</small>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}
