import { ranks } from "../content/creation.ts";
import { stockByName, type Stock } from "../content/gear.ts";
import type { Degree } from "./dice.ts";
import { change, moneyText, type Item, type Line } from "./economy.ts";
import { durability } from "./durability.ts";
import { quote } from "./market.ts";
import { type Op, type AfflictionSource, type State, plus } from "./model.ts";
import { checkInfo } from "./play.ts";
import { validSkill } from "./progression.ts";
import { active } from "./turn.ts";
import { actionOutcome } from "../content/guidance.ts";

// GM Core, Difficulty Classes. The spell column uses the levels 1, 3, …, 19.
export type DCScale = "simple" | "level" | "spell";
export function taskDC(
  scale: DCScale,
  n: number,
  adjustment = 0,
  withoutLevel = false,
) {
  if (scale === "simple") {
    const dc = (withoutLevel ? [10, 15, 20, 25, 30] : [10, 15, 20, 30, 40])[n];
    if (dc === undefined) throw Error("Choose a simple proficiency rank.");
    return dc + adjustment;
  }
  if (scale === "spell" && (n < 1 || n > 10 || !Number.isInteger(n)))
    throw Error("Choose a spell rank from 1 to 10.");
  const level = scale === "spell" ? 2 * n - 1 : n;
  if (!Number.isInteger(level) || level < 0 || level > 25)
    throw Error("Choose a level from 0 to 25.");
  const dc = level <= 20 ? 14 + level + Math.floor(level / 3) : 2 * level;
  return dc + adjustment - (withoutLevel ? level : 0);
}

// Player Core, Income Earned. Copper per day indexed by task level,
// then failure, trained, expert, master, legendary. Row 21 is critical only.
const earnings = [
  [1, 5, 5, 5, 5],
  [2, 20, 20, 20, 20],
  [4, 30, 30, 30, 30],
  [8, 50, 50, 50, 50],
  [10, 70, 80, 80, 80],
  [20, 90, 100, 100, 100],
  [30, 150, 200, 200, 200],
  [40, 200, 250, 250, 250],
  [50, 250, 300, 300, 300],
  [60, 300, 400, 400, 400],
  [70, 400, 500, 600, 600],
  [80, 500, 600, 800, 800],
  [90, 600, 800, 1000, 1000],
  [100, 700, 1000, 1500, 1500],
  [150, 800, 1500, 2000, 2000],
  [200, 1000, 2000, 2800, 2800],
  [250, 1300, 2500, 3600, 4000],
  [300, 1500, 3000, 4500, 5500],
  [400, 2000, 4500, 7000, 9000],
  [600, 3000, 6000, 10000, 13000],
  [800, 4000, 7500, 15000, 20000],
  [0, 5000, 9000, 17500, 30000],
];
export function rate(level: number, rank: number, grade: Degree) {
  if (!Number.isInteger(level) || level < 0 || level > 20)
    throw Error("Choose a level from 0 to 20.");
  if (!rank || !ranks[rank]) throw Error("Choose a trained skill or higher.");
  if (grade === "Critical failure") return 0;
  return earnings[level + Number(grade === "Critical success")][
    grade === "Failure" ? 0 : rank
  ];
}

export const periods = ["Week", "Month", "Year"] as const;
export const livingRates = {
  Subsistence: [40, 200, 2400],
  Comfortable: [100, 400, 5200],
  Fine: [3000, 13000, 160000],
  Extravagant: [10000, 43000, 520000],
};
export function livingCost(
  standard: keyof typeof livingRates,
  period: (typeof periods)[number],
  count: number,
) {
  if (!Number.isInteger(count) || count < 1 || count > 9999)
    throw Error("Choose a whole number of billing periods.");
  return livingRates[standard][periods.indexOf(period)] * count;
}

function work(
  label: string,
  detail: string,
  days: number,
  copper: number,
  expenses = 0,
) {
  if (!Number.isInteger(days) || days < 0 || days > 365)
    throw Error("Record at most 365 days at once.");
  const ops: Op[] = [
    { kind: "activity", label, cost: 0, timing: "Downtime", detail },
  ];
  if (copper)
    ops.push({
      kind: "wallet",
      action: copper > 0 ? "add" : "spend",
      coins: change(Math.abs(copper)),
      reason: label,
    });
  if (expenses)
    ops.push({
      kind: "wallet",
      action: "spend",
      coins: change(expenses),
      reason: "Cost of living",
    });
  if (days)
    ops.push({ kind: "advance", seconds: days * 86400, downtime: true });
  return ops;
}

type Work = { level: number; rank: number; grade: Degree; expenses?: number };
export function earnIncome({
  skill,
  level,
  rank,
  grade,
  days,
  preparation = 0,
  expenses,
}: Work & { skill: string; days: number; preparation?: number }) {
  if (
    !Number.isInteger(days) ||
    days < 1 ||
    !Number.isInteger(preparation) ||
    preparation < 0
  )
    throw Error("Enter whole days including at least one workday.");
  if (!validSkill(skill)) throw Error("Choose a skill or enter your Lore.");
  const daily = rate(level, rank, grade);
  const dismissed = grade === "Critical failure";
  const paidDays = dismissed ? 1 : days;
  const total = daily * paidDays;
  const detail = [
    skill + " · " + ranks[rank] + " · Task " + level + " · " + grade,
    preparation ? preparation + " days of preparation" : "",
    dismissed
      ? "Dismissed on day 1 · No pay. Check reputation."
      : moneyText(daily) + " × " + paidDays + " = " + moneyText(total),
    grade === "Failure" ? "Confirm how long the job lasts." : "",
  ]
    .filter(Boolean)
    .join(" · ");
  days = preparation + paidDays;
  return {
    detail,
    days,
    daily,
    total,
    ops: work("Earn Income", detail, days, total, expenses),
  };
}

export function craftFeat(item: Pick<Stock, "label" | "category">) {
  const entry = stockByName.get(item.label);
  if (entry?.source?.startsWith("Equipment.aspx")) {
    const traits = entry.detail ?? "";
    if (/\bAlchemical\b/.test(traits)) return "Alchemical Crafting";
    if (/\bSnare\b/.test(traits)) return "Snare Crafting";
    if (/\b(Magical|Arcane|Divine|Occult|Primal)\b/.test(traits))
      return "Magical Crafting";
    return;
  }
  if (
    ["Runes", "Magic", "Staves", "Wands", "Scrolls"].includes(item.category) ||
    item.label.startsWith("Healing potion")
  )
    return "Magical Crafting";
  if (item.category === "Consumables" && item.label !== "Holy water")
    return "Alchemical Crafting";
}
export function maxBatch(category: Stock["category"], efficient = false) {
  if (category === "Consumables" && efficient) return 8;
  return category === "Consumables" || category === "Scrolls" ? 4 : 1;
}
export function knownFormula(s: State, id: string, rarity: number) {
  const family = (x: string) =>
    x
      .replace(/ \((minor|lesser|moderate|greater|major|true)\)$/i, "")
      .replace(/^(Weapon potency|Armor potency) \+\d+$/i, "$1");
  return !!s.formulas?.some(
    (f) =>
      f.rarity >= rarity &&
      (f.id.toLowerCase() === id.toLowerCase() ||
        (stockByName.has(id) &&
          stockByName.has(f.id) &&
          family(f.id) === family(id) &&
          stockByName.get(f.id)?.category === stockByName.get(id)?.category)),
  );
}
export type Project = Work & {
  efficient?: boolean;
  saved?: number;
  id: string;
  quantity?: number;
  spell?: string;
  formula?: boolean;
  rarity?: number;
  extra: number;
  materials?: number;
  balance?: number;
  finish?: boolean;
  custom?: Pick<Stock, "level" | "category" | "price" | "bulk" | "pack">;
};
export function craft(p: Project) {
  const {
    id,
    quantity = 1,
    spell,
    custom,
    level,
    grade,
    rank,
    formula,
    extra,
    balance,
    finish = true,
  } = p;
  const stock = custom ?? stockByName.get(id);
  if (!stock || !id.trim() || stock.category === "Services")
    throw Error("Choose an item to Craft.");
  if (
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity >
      maxBatch(
        stock.category,
        p.efficient &&
          !!stockByName.get(id) &&
          craftFeat(stockByName.get(id)!) === "Alchemical Crafting",
      )
  )
    throw Error("Check the batch size for this item.");
  if (stock.level > level)
    throw Error("Choose an item at or below your level.");
  const minimum = stock.level >= 17 ? 4 : stock.level >= 9 ? 3 : 1;
  if (rank < minimum)
    throw Error(
      "Crafting must be at least " + ranks[minimum].toLowerCase() + ".",
    );
  const resume = balance !== undefined;
  if (!resume && p.rarity && !formula)
    throw Error("Confirm access to the formula for this rarity.");
  const line: Line = { id, quantity, mode: "list", description: spell };
  if (custom)
    line.entry = {
      price: stock.price,
      category: stock.category,
      bulk: stock.bulk,
      pack: stock.pack,
    };
  const { item, cost: price } = quote(line);
  const deposit = p.materials ?? Math.ceil(price / 2);
  if (
    !Number.isInteger(deposit) ||
    deposit < Math.ceil(price / 2) ||
    deposit > price
  )
    throw Error(
      "Supply materials worth at least half the price and no more than the full price.",
    );
  const success = grade === "Success" || grade === "Critical success";
  if (
    resume &&
    (!success ||
      !Number.isInteger(balance) ||
      balance <= 0 ||
      balance > price - deposit)
  )
    throw Error(
      "Check the unfinished balance and original success in History.",
    );
  if (!Number.isInteger(extra) || extra < 0)
    throw Error("Enter whole extra days.");
  const setup = resume ? 0 : formula ? 1 : 2;
  const daily = success ? rate(level, rank, grade) : 0;
  const due = balance ?? price - deposit;
  const used = daily ? Math.min(extra, Math.ceil(due / daily)) : 0;
  const remaining = Math.max(0, due - used * daily);
  const complete = success && (finish || remaining === 0);
  if (resume && !complete && !used)
    throw Error("Make progress or finish this item now.");
  const cost = success
    ? (resume ? 0 : deposit) + (complete ? remaining : 0)
    : grade === "Failure"
      ? 0
      : Math.floor(deposit / 10);
  const days = setup + used;
  const detail = [
    item.quantity + " × " + item.label,
    grade,
    resume ? "Resumed" : setup + " setup day" + (setup === 1 ? "" : "s"),
    success ? used + " extra days at " + moneyText(daily) + "/day" : "",
    complete
      ? "Finish for " + moneyText(cost)
      : success
        ? "Spend " +
          moneyText(cost) +
          " · Pause with " +
          remaining +
          " cp remaining"
        : "Lose " + moneyText(cost) + " of materials · Start over",
  ]
    .filter(Boolean)
    .join(" · ");
  const ops = work("Craft", detail, days, -cost, p.expenses);
  if (formula && !resume)
    ops.push({ kind: "formula", formula: { id, rarity: p.rarity ?? 0 } });
  if (success && (!complete || p.saved !== undefined))
    ops.push({
      kind: "craftProgress",
      project: {
        id,
        quantity,
        spell,
        grade,
        balance: complete ? balance! : remaining,
        custom,
      },
      saved: p.saved,
      previous: balance,
      complete,
    });
  if (complete) ops.push({ kind: "shop", lines: [{ ...line, mode: "free" }] });
  return { cost, days, daily, remaining, complete, detail, ops };
}

type Target = { hp: number; max: number; hardness: number; bt: number };
export function repair(
  target: Target,
  rank: number,
  grade: Degree,
  damage?: number,
) {
  const { hp, max, hardness, bt } = target;
  if (!hp) throw Error("A destroyed item can’t be repaired.");
  if (
    !ranks[rank] ||
    ![hp, max, hardness, bt].every((n) => Number.isInteger(n) && n >= 0) ||
    hp > max ||
    bt >= max
  )
    throw Error("Check item HP, Hardness and broken threshold.");
  let delta = 0;
  if (grade === "Critical failure") {
    if (
      damage === undefined ||
      !Number.isInteger(damage) ||
      damage < 2 ||
      damage > 12
    )
      throw Error("Roll 2d6 damage or enter its total.");
    delta = -Math.max(0, damage - hardness);
  }
  if (grade === "Success" || grade === "Critical success")
    delta = (rank + 1) * (grade === "Success" ? 5 : 10);
  const next = Math.max(0, Math.min(max, hp + delta));
  return { hp: next, delta: next - hp, broken: next <= bt };
}
export function repairTiming(rank: number, quick: boolean) {
  if (!quick || !rank) return { minutes: 10, cost: 0 };
  if (rank < 3) return { minutes: 1, cost: 0 };
  return { minutes: 0, cost: rank === 3 ? 3 : 1 };
}

type Repair = {
  rank: number;
  grade: Degree;
  quick: boolean;
  damage?: number;
} & (
  | { item: Item; index: number; target?: Target }
  | { label: string; target: Target }
);
export function repairPlan(p: Repair) {
  const { rank, grade, quick, damage } = p;
  const stored = "item" in p ? durability(p.item) : undefined;
  const input = stored ?? p.target;
  if (!input) throw Error("Enter the item’s durability.");
  const brokenWand =
    "item" in p && p.item.category === "Wands" && p.item.broken;
  const target = brokenWand
    ? { ...input, hp: Math.min(input.hp, input.bt) }
    : input;
  const result = repair(target, rank, grade, damage);
  const { cost, minutes } = repairTiming(rank, quick);
  const detail = [
    "item" in p ? p.item.label : p.label,
    grade,
    grade === "Critical failure"
      ? damage + " damage before Hardness " + target.hardness
      : "",
    "HP " + target.hp + " → " + result.hp + " / " + target.max,
    result.hp === 0 ? "Destroyed" : result.broken ? "Broken" : "Usable",
  ]
    .filter(Boolean)
    .join(" · ");
  const ops: Op[] = [
    {
      kind: "activity",
      label: "Repair",
      cost,
      timing: minutes ? "Exploration" : undefined,
      detail,
    },
  ];
  if ("item" in p) {
    const { index } = p;
    const { max, bt, hardness } = target;
    if (!stored)
      ops.push({ kind: "durability", index, stats: { max, bt, hardness } });
    const delta = result.hp - (stored?.hp ?? max);
    if (delta) ops.push({ kind: "itemHP", index, delta });
    if (brokenWand && !result.broken) ops.push({ kind: "repairWand", index });
  }
  if (minutes) ops.push({ kind: "advance", seconds: minutes * 60 });
  return { detail, ops };
}

const setback = "Subsist · −2 circumstance";
export function subsist(
  s: State,
  grade: Degree,
  explored = 0,
  recover = false,
) {
  if (!Number.isInteger(explored) || explored < 0 || explored > 8)
    throw Error("Subsist after no more than 8 hours of exploration.");
  const seconds = (24 - explored) * 3600;
  const outcome = {
    "Critical success":
      "Provide basic food and shelter for two or live comfortably on your own.",
    Success: "Basic food and shelter for one.",
    Failure: "Fatigued until you have adequate food and shelter.",
    "Critical failure":
      "No food. Check for other trouble. Take −2 to Subsist for a week.",
  }[grade];
  const detail = grade + " · " + outcome;
  const ops: Op[] = [
    { kind: "activity", timing: "Downtime", label: "Subsist", cost: 0, detail },
    { kind: "advance", seconds, downtime: true },
  ];
  const tired = active(s, "Fatigued");
  if (grade === "Critical failure")
    ops.push({
      kind: "condition",
      label: setback,
      value: 1,
      seconds: 7 * 86400,
    });
  else if (grade === "Failure") {
    if (tired?.until !== null)
      ops.push({ kind: "condition", label: "Fatigued", value: 1, seconds: 0 });
  } else if (
    recover &&
    tired &&
    (!tired.until || tired.until > s.time + seconds)
  )
    ops.push({ kind: "condition", label: "Fatigued", value: 0, seconds: 0 });
  return { detail, ops };
}

export type WorkAction =
  | "Repair"
  | "Create Forgery"
  | "Treat Disease"
  | "Craft"
  | "Earn Income"
  | "Subsist";
export function downtimeCheck(
  s: State,
  skill: string,
  action: WorkAction,
  explored = 0,
  hours = action === "Treat Disease" ? 8 : 24,
) {
  if (action === "Repair") return checkInfo(s, skill);
  // Use only sustained effects. Add situational penalties to a copy so the
  // sheet applies stacking rules without penalizing unrelated skill checks.
  const effects = s.effects.filter(
    (e) => e.until === null || e.until >= s.time + (hours - explored) * 3600,
  );
  if (action === "Subsist") {
    if (explored)
      effects.push({
        label: "After exploration",
        value: 1,
        until: null,
        adjustment: { type: "untyped", amount: -5, targets: [skill] },
      });
    if (active(s, setback))
      effects.push({
        label: "Previous Subsist setback",
        value: 1,
        until: null,
        adjustment: { type: "circumstance", amount: -2, targets: [skill] },
      });
  }
  return checkInfo({ ...s, effects }, skill);
}

function marker(disease: string, n: number) {
  return ("Treat Disease · " + plus(n) + " · " + disease).slice(0, 140);
}
export function treatment(s: State, disease?: AfflictionSource) {
  const clear: Op[] = [];
  if (disease?.type === "Disease") {
    for (const amount of [-2, 0, 2, 4]) {
      const label = marker(disease.label, amount);
      if (!active(s, label)) continue;
      clear.push({ kind: "condition", label, value: 0, seconds: 0 });
      const state = amount
        ? {
            ...s,
            effects: [
              ...s.effects,
              {
                label: "Treat Disease",
                value: 1,
                until: null,
                adjustment: {
                  type: "circumstance" as const,
                  amount,
                  targets: [disease.save],
                },
              },
            ],
          }
        : s;
      return { amount, state, clear };
    }
  }
  return { amount: 0, state: s, clear };
}
export function treatDisease(
  s: State,
  grade: Degree,
  hours: number,
  disease?: AfflictionSource,
  patient = "",
) {
  if (!Number.isInteger(hours) || hours < 8 || hours > 365 * 24)
    throw Error("Enter at least 8 hours, up to 365 days of care.");
  if (treatment(s, disease).clear.length)
    throw Error(
      "Wait until after the patient’s next save before treating this disease again.",
    );
  const amount = {
    "Critical failure": -2,
    Failure: 0,
    Success: 2,
    "Critical success": 4,
  }[grade];
  const detail = [
    disease?.label || patient,
    grade,
    actionOutcome("Treat Disease", grade),
  ]
    .filter(Boolean)
    .join(" · ");
  const ops: Op[] = [
    {
      kind: "activity",
      label: "Treat Disease",
      cost: 0,
      timing: "Downtime",
      detail,
    },
    {
      kind: "advance",
      seconds: hours * 3600,
      downtime: true,
    },
  ];
  if (disease)
    ops.push({
      kind: "condition",
      label: marker(disease.label, amount),
      value: 1,
      seconds: 0,
    });
  return { detail, ops };
}

export function forgery(
  s: State,
  {
    days,
    bonus,
    manual,
    document,
    expenses,
    grade,
  }: {
    days: number;
    bonus: number;
    manual?: number;
    document?: string;
    expenses?: number;
    grade?: Degree;
  },
) {
  if (!Number.isInteger(days) || days < 1 || days > 365)
    throw Error("Choose 1 to 365 workdays.");
  if (!Number.isInteger(bonus) || bonus < 0 || bonus > 4)
    throw Error("Choose a bonus from 0 to 4.");
  const effects = [...s.effects];
  if (bonus)
    effects.push({
      label: "GM’s document bonus",
      value: 1,
      until: null,
      adjustment: { targets: ["Society"], type: "circumstance", amount: bonus },
    });
  const info = downtimeCheck(
    { ...s, effects },
    "Society",
    "Create Forgery",
    0,
    days * 24,
  );
  const total = manual ?? info.total;
  const detail = [
    document,
    grade
      ? "Society · " + grade
      : "GM rolls Society" +
        (total === null ? "" : " " + plus(total)) +
        " in secret against DC 20",
    total === null ? "" : "Close inspection DC " + (10 + total),
    !grade
      ? ""
      : grade === "Failure" || grade === "Critical failure"
        ? "Compare the result with the observer’s higher Perception or Society DC. A tie reveals the forgery."
        : "Passes casual inspection.",
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    detail,
    total,
    explanation: info.explanation,
    ops: work("Create Forgery", detail, days, 0, expenses),
  };
}
