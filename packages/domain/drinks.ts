import type { State, Op } from "./model.ts";
import type { Diff } from "./market.ts";
import { skillKey } from "../content/creation.ts";
import { stockByName } from "../content/gear.ts";
import { degree } from "./dice.ts";
import { taskDC } from "./downtime.ts";
import { counteractResult } from "./counteract.ts";
import { active, currentMaxHP, hpAfterDamage } from "./health.ts";

const knowledge = ["Arcana", "Crafting", "Lore", "Occultism", "Society"];
const social = ["Deception", "Diplomacy", "Intimidation", "Performance"];
const energies = ["Acid", "Cold", "Electricity", "Fire", "Sonic"];
export type Drink = {
  label: string;
  summary: string;
  seconds: number;
  alias?: string;
  value?: number;
  bonus?: number;
  targets?: string[];
  type?: "status" | "item";
  drawback?: number;
  penalties?: string[];
  mutagen?: number;
  temp?: number;
  choices?: string[];
  prompt?: string;
  climate?: number;
  action?: string;
  counter?: { rank: number; mod: number };
  instant?: boolean;
};
const profiles = new Map<string, Drink>();
function add(
  label: string,
  seconds: number,
  summary: string,
  properties: Partial<Drink> = {},
) {
  profiles.set(label.toLowerCase(), { label, seconds, summary, ...properties });
}
const grades = ["Lesser", "Moderate", "Greater", "Major"];
for (const [i, grade] of grades.entries()) {
  const n = i + 1,
    suffix = " (" + grade + ")",
    seconds = [60, 600, 3600, 3600][i];
  const boost = "+" + n + " item to ";
  const potion = (
    label: string,
    seconds: number,
    summary: string,
    props?: Partial<Drink>,
  ) => add(label + suffix, seconds, summary, props);
  const mutagen = (
    name: string,
    targets: string[],
    penalties: string[],
    drawback: number,
    summary: string,
    props?: Partial<Drink>,
  ) =>
    potion(
      name + " Mutagen",
      seconds,
      boost +
        targets.join(", ") +
        ". −" +
        drawback +
        " to " +
        penalties.join(", ") +
        ". " +
        summary,
      { mutagen: n, bonus: n, targets, penalties, drawback, ...props },
    );
  mutagen(
    "Bestial",
    ["Athletics", "Unarmed attacks"],
    ["Reflex", "Acrobatics", "Stealth"],
    2,
    "Gain agile claws (" +
      n +
      "d" +
      Math.min(8, 4 + 2 * i) +
      ") and jaws (" +
      n +
      "d" +
      Math.min(10, 6 + 2 * i) +
      ").",
  );
  mutagen(
    "Cognitive",
    [...knowledge, "Recall Knowledge"],
    ["Strikes", "Athletics", "Acrobatics"],
    2,
    "Reduce both Bulk thresholds by 2 and 4 respectively. Recall Knowledge critical failures become failures.",
    n > 2 ? { prompt: "Skill chosen when brewed" } : {},
  );
  mutagen(
    "Drakeheart",
    ["Perception"],
    ["Will", "Reflex", "Recall Knowledge"],
    1,
    "+" +
      (n + 3) +
      " item to AC. Dexterity cap +2. Final Surge ends this mutagen to Stride twice.",
    { action: "Final Surge" },
  );
  const temp = [5, 10, 30, 45][i];
  mutagen(
    "Juggernaut",
    ["Fortitude"],
    ["Will", "Perception", "Initiative"],
    2,
    "Gain " +
      temp +
      " temporary HP. Refresh after a minute at full HP." +
      (n >= 3 ? " Upgrade Fortitude successes." : ""),
    { temp },
  );
  mutagen(
    "Quicksilver",
    ["Acrobatics", "Stealth", "Thievery", "Reflex", "Dex attacks"],
    ["Fortitude"],
    2,
    "+" +
      5 * n +
      " feet status to Speed. Take twice your level in damage. Lost HP cannot heal until this ends.",
  );
  mutagen(
    "Serene",
    ["Will", "Perception", "Medicine", "Nature", "Religion", "Survival"],
    ["Attacks", "Spell DC"],
    1,
    "+" +
      Math.min(4, n + 1) +
      " vs mental on Will saves. Subtract 1 per damage die on Strikes and spells.",
  );
  mutagen(
    "Silvertongue",
    social,
    knowledge,
    2,
    "Social skill critical failures become failures. Lose training in one skill.",
    { prompt: "Trained skill to give up" },
  );
  const eye = Math.min(n, 3);
  potion(
    "Eagle-Eye Elixir",
    3600,
    "+" +
      eye +
      " item to Perception, +" +
      (eye + 1) +
      " for secret doors and traps." +
      (n === 4 ? " GM checks secretly within 10 feet." : ""),
    { targets: ["Perception"], bonus: eye },
  );
  if (i < 3) {
    const hours = [600, 3600, 86400][i];
    const speed = Math.min(10, n * 5);
    potion(
      "Cheetah's Elixir",
      seconds,
      "+" + speed + " feet status to Speed.",
      { targets: ["Speed"], bonus: speed, type: "status" },
    );
    potion(
      "Bravo's Brew",
      3600,
      boost +
        "Will saves, +" +
        (n + 1) +
        " against fear." +
        (n === 3 ? " Upgrade successful fear saves." : ""),
      { bonus: n, targets: ["Will"] },
    );
    potion("Darkvision Elixir", hours, "See in darkness.", {
      alias: "Darkvision",
    });
    potion(
      "Mistform Elixir",
      [18, 60, 300][i],
      "Concealed. An obvious position still prevents hiding.",
      { alias: "Concealed" },
    );
    potion(
      "Sea Touch Elixir",
      hours,
      "Swim 20 feet." + (i ? " Breathe underwater." : ""),
      { value: n },
    );
    for (const [family, climate] of [
      ["Cooling", 1],
      ["Witchwarg", -1],
    ] as const)
      potion(
        family + " Elixir",
        86400,
        "Protected through " +
          ["severe", "extreme", "incredible"][i] +
          (climate > 0 ? " heat." : " cold."),
        { climate: climate * (n + 1) },
      );
    potion(
      "Potion of Resistance",
      3600,
      "Resistance " + 5 * n + " to the energy chosen when brewed.",
      { choices: energies, prompt: "Energy in this potion", value: 5 * n },
    );
    potion(
      "Energy Breath Potion",
      3600,
      "Breathe " +
        [4, 6, 10][i] +
        "d6 damage with one action. Basic save DC " +
        [23, 29, 37][i] +
        ". Recharge in 1d4 rounds.",
      {
        choices: energies,
        prompt: "Energy in this potion",
        value: n,
        action: "Energy Breath",
      },
    );
    potion(
      "Elixir of Gender Transformation",
      [604800, 2592000, 15552000][i],
      [
        "Next weekly dose. Changes develop over a year or longer.",
        "Next monthly dose. Changes develop over a year.",
        "Changes develop over six months.",
      ][i],
    );
  }
}
for (const [i, grade] of ["Minor", ...grades].entries())
  add(
    "Potion of Retaliation (" + grade + ")",
    60,
    "Deal " +
      ["1", "1d4", "2d4", "3d6", "4d8"][i] +
      " damage on contact" +
      (i >= 2 ? " or an adjacent melee weapon hit." : "."),
    {
      choices: energies.slice(0, 4),
      prompt: "Energy in this potion",
      value: i + 1,
      action: "Retaliation",
    },
  );
for (const greater of [false, true]) {
  const suffix = greater ? " (Greater)" : " (Lesser)";
  add(
    "Bomber's Eye Elixir" + suffix,
    300,
    "Reduce cover against your bombs by " + (greater ? 2 : 1) + ".",
    { value: greater ? 2 : 1 },
  );
  add(
    "Comprehension Elixir" + suffix,
    greater ? 600 : 60,
    "Read common languages. Decipher codes separately.",
  );
  const variant = greater ? suffix : "";
  add("Potion of Flying" + variant, greater ? 3600 : 60, "Fly 40 feet.");
  add(
    "Potion of Swimming" + variant,
    greater ? 3600 : 600,
    "Swim at your land Speed.",
  );
  add(
    "Ration Tonic" + variant,
    greater ? 604800 : 86400,
    "Food and water supplied.",
  );
}
add("Stone Fist Elixir", 3600, "Your fists deal lethal d6 bludgeoning damage.");
add(
  "Cat's Eye Elixir",
  60,
  "Within 30 feet, ignore concealment and roll DC 5 for hidden targets.",
);
add(
  "Gecko Potion",
  300,
  "+1 item to Climb, Palm an Object and Reflex DC against Disarm.",
);
add("Invisibility Potion", 600, "Invisible until a hostile action.", {
  alias: "Invisible",
});
add("Oak Potion", 600, "Rank 2 Oaken Resilience. Check fire weakness.", {
  alias: "Oaken Resilience",
  value: 2,
});
add(
  "Potion of Quickness",
  60,
  "Haste grants an extra Strike or Stride on your turns.",
  { alias: "Haste" },
);
add(
  "Potion of Emergency Escape",
  60,
  "Flee known hostile creatures. Stride immediately with +40 feet status to Speed.",
  { alias: "Fleeing", targets: ["Speed"], bonus: 40, type: "status" },
);
add("Potion of Water Breathing", 3600, "Breathe underwater.");
add(
  "Potion of Truespeech",
  14400,
  "Speak and understand all spoken languages.",
);
add(
  "Potion of Undetectability",
  600,
  "Invisible. Protected against detection and See the Unseen through rank 8. Truesight DC 36.",
  { alias: "Invisible" },
);
add("Truesight Potion", 600, "Rank 7 Truesight. Counteract with +25.", {
  alias: "Truesight",
  value: 7,
});
add("Potion of Leaping", 60, "Leap up to 30 feet with Jump.");
add("Shrinking Potion (Greater)", 3600, "Rank 4 Shrink. +2 item to Stealth.", {
  targets: ["Stealth"],
  bonus: 2,
});
for (const [i, tier] of ["Minor", ...grades].entries()) {
  const counter = { rank: [1, 2, 4, 6, 9][i], mod: [6, 8, 14, 19, 28][i] };
  add(
    "Surging Serum (" + tier + ")",
    0,
    "Counteract each source of clumsy or enfeebled.",
    { counter },
  );
  add(
    "Bottled Catharsis (" + tier + ")",
    0,
    "Counteract each emotion effect and each source of stupefied.",
    { counter },
  );
}
add(
  "Panacea",
  0,
  "Counteract diseases, curses and spells causing blindness or deafness.",
  { counter: { rank: 7, mod: 20 } },
);
add(
  "Potion of Shared Memories",
  0,
  "Recall the stored memory. An unwilling recipient can refuse it.",
  { instant: true },
);
add(
  "Serum of Sex Shift",
  0,
  "The chosen physical change is immediate. Update your description if desired.",
  { instant: true },
);
add(
  "Shrinking Potion",
  60,
  "Shrink in one minute. The transformation then lasts ten minutes.",
  { alias: "Shrink onset" },
);
add(
  "Time Shield Potion",
  0,
  "Roll 2d4 rounds outside time. Existing timers pause and you cannot act or take damage.",
);
add(
  "Truth Potion",
  600,
  "Will DC 19. Failure prevents deliberate lies. Critical failure also requires a new save when questioned.",
);
for (const grade of grades.slice(0, 3))
  add(
    "Potion of Disguise (" + grade + ")",
    0,
    "The GM secretly rolls 2d12 hours. End this disguise when told. +4 status to Deception DC against a search.",
  );
export function drinkProfile(label: string) {
  return profiles.get(label.toLowerCase());
}
export function activeDrink(s: State, family: string) {
  return s.effects.find(
    (e) => e.label.startsWith(family + " (") && drinkProfile(e.label),
  );
}
export function drinkChoices(s: State, d: Drink) {
  if (d.choices) return d.choices;
  const skills = s.progress?.skills ?? {};
  if (d.prompt) {
    const giving = d.label.startsWith("Silvertongue");
    return [
      ...new Set([...Object.keys(skillKey), ...Object.keys(skills)]),
    ].filter((k) =>
      giving
        ? skills[k] > 0
        : d.mutagen === 4 || (skillKey[k] ?? "Int") === "Int",
    );
  }
}
export function clash(s: State, d: Drink, face?: number) {
  if (!d.mutagen) return;
  const old = s.effects.find((e) => drinkProfile(e.label)?.mutagen);
  if (!old) return;
  const level = stockByName.get(d.label)!.level!;
  const target = stockByName.get(old.label)!.level!;
  const dc = taskDC("level", target),
    mod = taskDC("level", level) - 10;
  const result = face
    ? counteractResult(
        Math.ceil(level / 2),
        degree(face, mod, dc),
        Math.ceil(target / 2),
      )
    : undefined;
  return { old, dc, mod, result, success: result?.startsWith("Counteracted") };
}

type Use = NonNullable<Extract<Op, { kind: "use" }>["drink"]>;
export function takeDrink(
  s: State,
  label: string,
  o: Use,
  diff: Diff,
  damage: (o: Extract<Op, { kind: "damage" }>) => void,
  quick = false,
) {
  const d = drinkProfile(label);
  if (!d || s.build.edition !== "Remaster")
    throw Error("Choose a supported Remaster dose.");
  if (active(s, "Sickened")) throw Error("Sickened prevents drinking.");
  if (d.instant) {
    diff(label, "One dose", d.summary);
    return;
  }
  if (d.counter) return;
  const choices = drinkChoices(s, d);
  if (choices && !choices.includes(o.choice ?? ""))
    throw Error("Choose " + d.prompt + ".");
  const conflict = clash(s, d, o.face);
  if (conflict) {
    if (!conflict.result)
      throw Error("Roll to counteract the existing mutagen.");
    diff(
      "Counteract " + conflict.old.label,
      "d20 " + o.face + " + " + conflict.mod + " vs DC " + conflict.dc,
      conflict.result,
    );
    if (!conflict.success) return;
    if (s.tempSource === conflict.old.label) {
      diff("Temporary HP", s.temp, 0);
      s.temp = 0;
      delete s.tempSource;
    }
    s.effects.splice(s.effects.indexOf(conflict.old), 1);
  }
  let seconds = quick ? Math.min(d.seconds, 600) : d.seconds,
    value = d.value ?? 1;
  if (d.label === "Time Shield Potion") {
    if (!o.rounds) throw Error("Roll 2d4 rounds.");
    seconds = o.rounds * 6;
    for (const e of s.effects) {
      if (e.until) e.until += seconds;
      if (e.fullUntil) e.fullUntil += seconds;
      if (e.sustainLimit) e.sustainLimit += seconds;
      if (e.fullSince !== undefined) e.fullSince += seconds;
    }
    for (const p of s.persistent ?? []) if (p.until) p.until += seconds;
    for (const a of s.afflictions ?? []) {
      if (a.due) a.due += seconds;
      if (a.expires) a.expires += seconds;
      if (a.onset) a.onset += seconds;
    }
  }
  if (d.label === "Truth Potion") {
    if (
      !o.choice ||
      !["Failure", "Critical failure", "Success", "Critical success"].includes(
        o.choice,
      )
    )
      throw Error("Resolve the Will save.");
    diff(label, "Will DC 19", o.choice);
    if (o.choice.endsWith("uccess")) return;
    value = o.choice === "Critical failure" ? 2 : 1;
  }
  const name = d.alias ?? d.label;
  const origin = d.alias ? d.label : undefined;
  const prior = s.effects.find((e) => e.label === name && e.origin === origin);
  if (prior) s.effects.splice(s.effects.indexOf(prior), 1);
  const effect: State["effects"][number] = {
    label: name,
    origin,
    value,
    until: seconds ? s.time + seconds : null,
    drinkChoice: choices ? o.choice : undefined,
  };
  if (d.alias && d.targets)
    effect.adjustment = { targets: d.targets, amount: d.bonus!, type: d.type! };
  s.effects.push(effect);
  diff(
    name + (effect.drinkChoice ? " · " + effect.drinkChoice : ""),
    prior?.until,
    seconds ? "Active for " + seconds + " s" : "Until the GM ends the disguise",
  );
  if (d.temp) {
    if (!s.temp || o.replaceTemp) {
      diff("Temporary HP", s.temp, d.temp);
      s.temp = d.temp;
      s.tempSource = d.label;
    }
    if (s.hp === currentMaxHP(s)) effect.fullSince = s.time;
  }
  if (d.label.startsWith("Quicksilver")) {
    const amount = s.build.level * 2;
    effect.lockedHP = s.hp - hpAfterDamage(s, amount);
    damage({ kind: "damage", amount });
  }
}
export function refreshJuggernaut(s: State, diff: Diff) {
  const e = activeDrink(s, "Juggernaut Mutagen");
  if (!e) return;
  if (s.hp !== currentMaxHP(s)) {
    delete e.fullSince;
    return;
  }
  e.fullSince ??= s.time;
  if (s.time - e.fullSince < 60 || (s.temp && s.tempSource !== e.label)) return;
  const points = drinkProfile(e.label)!.temp!;
  if (s.temp < points) {
    diff("Temporary HP", s.temp, points);
    s.temp = points;
    s.tempSource = e.label;
  }
}
export function drinkModifiers(
  s: State,
  targets: string[],
  dex = false,
  unarmed = false,
) {
  const mods: { source: string; type: string; value: number }[] = [];
  for (const { label } of s.effects) {
    const d = drinkProfile(label);
    if (!d) continue;
    const match = (target: string) =>
      targets.includes(target) ||
      (target === "Lore" && targets.some((k) => k.endsWith(" Lore"))) ||
      (target === "Dex attacks" && dex) ||
      (target === "Unarmed attacks" && unarmed);
    if (d.targets?.some(match))
      mods.push({ source: label, type: d.type ?? "item", value: d.bonus! });
    if (d.penalties?.some(match))
      mods.push({ source: label, type: "untyped", value: -d.drawback! });
    if (targets.includes("Speed") && label.startsWith("Quicksilver"))
      mods.push({ source: label, type: "status", value: 5 * d.mutagen! });
    if (targets.includes("AC") && label.startsWith("Drakeheart"))
      mods.push({ source: label, type: "item", value: 3 + d.mutagen! });
  }
  return mods;
}
export function doseAction(s: State, name: string) {
  const effect = s.effects
    .filter((e) => drinkProfile(e.label)?.action === name)
    .sort((a, b) => b.value - a.value)[0];
  if (!effect) return;
  const type = effect.drinkChoice ?? "";
  const tier = effect.value - 1;
  const source = effect.label;
  if (name === "Energy Breath") {
    if (active(s, "Breath recharge")) return;
    const area = ["Acid", "Electricity"].includes(type)
      ? "30-foot line"
      : "15-foot cone";
    const defense = type === "Sonic" ? "Fortitude" : "Reflex";
    const dc = [23, 29, 37][tier];
    return {
      name,
      source,
      cost: 1,
      formula: [4, 6, 10][tier] + "d6",
      hint:
        area +
        " of " +
        type.toLowerCase() +
        " damage. Basic " +
        defense +
        " DC " +
        dc +
        ". Roll once for all creatures. Recharge in 1d4 rounds.",
    };
  }
  if (name === "Retaliation")
    return {
      name,
      source,
      cost: 0,
      formula: ["1", "1d4", "2d4", "3d6", "4d8"][tier],
      hint:
        type +
        " damage when touched" +
        (tier >= 2 ? " or hit by an adjacent melee weapon." : "."),
    };
  return {
    name,
    source,
    cost: 1,
    hint: "Stride twice and end " + source + ".",
  };
}
export function doseSkillGrade(
  s: State,
  skill: string,
  grade: ReturnType<typeof degree>,
  activity?: string,
) {
  if (
    grade === "Critical failure" &&
    ((social.includes(skill) && activeDrink(s, "Silvertongue Mutagen")) ||
      (activity === "Recall Knowledge" && activeDrink(s, "Cognitive Mutagen")))
  )
    return "Failure";
  return grade;
}
export function contextualDrink(s: State, activity: string, skill: string) {
  const extra =
    activity === "Recall Knowledge"
      ? drinkModifiers(s, [activity]).filter(
          (m) => !drinkModifiers(s, [skill]).some((x) => x.source === m.source),
        )
      : [];
  if (
    ["Palm an Object", "Climb"].includes(activity) &&
    active(s, "Gecko Potion")
  )
    extra.push({ source: "Gecko Potion", type: "item", value: 1 });
  if (
    skill === "Acrobatics" &&
    ["Squeeze", "Escape"].includes(activity) &&
    s.items.some((x) => x.equipped && active(s, "Tricky Liniment · " + x.label))
  )
    extra.push({ source: "Tricky Liniment", type: "item", value: 2 });
  if (activity === "Pick a Lock" && active(s, "Sneaky Key"))
    extra.push({ source: "Sneaky Key", type: "status", value: 1 });
  return extra;
}
