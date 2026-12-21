import { degree, rollDice, scaleRoll } from "./dice.ts";
import { active, startTurn, spend } from "./turn.ts";
import { retraining } from "./retrain.ts";
import { strikes, ammoOptions } from "./strikes.ts";
import { prepareStaff, staffCast } from "./staves.ts";
import { hasClass } from "./dual.ts";
import { conditions } from "../content/play.ts";
import { updatePet, abilitiesOf, familiarStats } from "./companions.ts";
import { fields, titles as fieldNames } from "./profile.ts";
import { stockByName } from "../content/gear.ts";
import {
  learn,
  learnGroup,
  toggleSignature,
  castCost,
  canAmp,
  validateSpell,
  rememberSpell,
} from "./spells.ts";
import { nextLevel, rebuild } from "./planner.ts";
import { skillKey, type Attribute } from "../content/creation.ts";
import { validSkill, planText } from "./progression.ts";
import {
  advance as advanceBuild,
  adjustBuild,
  training,
  proficiency,
} from "./builder.ts";
import { trade, encumbered } from "./market.ts";
import {
  batch,
  modifierText,
  frame,
  plus,
  timeText,
  type State,
  type Result,
  type Op,
  type Selector,
} from "./model.ts";
type Mod = { source: string; type: string; value: number };
export function stack(all: Mod[]) {
  const applied: Mod[] = [];
  for (const mod of all) {
    const i = applied.findIndex(
      (m) => m.type === mod.type && Math.sign(m.value) === Math.sign(mod.value),
    );
    if (i < 0 || mod.type === "untyped") applied.push(mod);
    else if (Math.abs(mod.value) > Math.abs(applied[i].value)) applied[i] = mod;
  }
  return {
    applied,
    suppressed: all.filter((m) => !applied.includes(m)),
    total: applied.reduce((n, m) => n + m.value, 0),
  };
}
function custom(s: State, targets: string[]): Mod[] {
  return s.effects.flatMap(({ adjustment: a, label }) =>
    a && a.targets.some((x) => targets.includes(x))
      ? [{ source: label, type: a.type, value: a.amount }]
      : [],
  );
}
// Guided totals already include the worn armor and rune item bonuses.
function includedItem(s: State, key: Selector) {
  if (s.progress?.source !== "guided") return 0;
  const item = s.items.find((x) => x.category === "Armor" && x.equipped);
  const suit = item?.stockId ? stockByName.get(item.stockId)?.armor : undefined;
  const family =
    key === "AC"
      ? "Armor potency"
      : ["Reflex", "Fortitude", "Will"].includes(key)
        ? "Resilient"
        : "";
  const tier =
    s.progress.origin?.automaticBonus || !family
      ? 0
      : (item?.runes
          ?.map((x) => stockByName.get(x)?.rune)
          .find((x) => x?.family === family)?.tier ?? 0);
  return (key === "AC" ? (suit?.bonus ?? 0) : 0) + tier;
}
export function penalties(
  s: State,
  attr: Attribute,
  kind:
    | Selector
    | "check"
    | "attack"
    | "damage"
    | "Spell attacks"
    | "Class DC"
    | "Spell DC" = "check",
  skill?: string,
  included = 0,
) {
  const targets =
    kind === "check"
      ? skill
        ? ["Skills", skill]
        : []
      : kind === "attack"
        ? ["Attacks", "Strikes"]
        : kind === "damage"
          ? ["Strike damage"]
          : kind === "Spell attacks"
            ? ["Attacks", kind]
            : ["Reflex", "Fortitude", "Will"].includes(kind)
              ? ["Saves", kind]
              : [kind];
  const mods: Mod[] = custom(s, targets);
  if (included)
    for (const mod of mods)
      if (mod.type === "item" && mod.value > 0)
        mod.value = Math.max(0, mod.value - included);

  if (s.build.edition === "Remaster")
    for (const e of s.effects) {
      const name = e.label.toLowerCase();
      const apply = (value: number, type = "status") =>
        mods.push({ source: e.label, type, value });
      if (kind === "Speed") {
        if (name === "encumbered") apply(-10, "untyped");
        continue;
      }
      if (attr === "Str" && name === "enfeebled") apply(-e.value);
      if (kind === "damage") continue;
      if (name === "fascinated" && (kind === "Perception" || skill)) apply(-2);
      if (name === "frightened" || name === "sickened") apply(-e.value);
      if (
        name === "fatigued" &&
        ["AC", "Fortitude", "Reflex", "Will"].includes(kind)
      )
        apply(-1);
      if (attr === "Dex" && name === "clumsy") apply(-e.value);
      if (attr === "Dex" && name === "encumbered") apply(-1);
      if (attr === "Con" && name === "drained") apply(-e.value);
      if (["Int", "Wis", "Cha"].includes(attr) && name === "stupefied")
        apply(-e.value);
      if (
        kind === "AC" &&
        [
          "off-guard",
          "prone",
          "grabbed",
          "restrained",
          "unconscious",
          "confused",
          "paralyzed",
        ].includes(name)
      )
        apply(-2, "circumstance");
      if (name === "prone" && (kind === "attack" || kind === "Spell attacks"))
        apply(-2, "circumstance");
      if (
        name === "unconscious" &&
        ["AC", "Reflex", "Perception"].includes(kind)
      )
        apply(-4);
    }
  if (
    s.build.edition === "Remaster" &&
    encumbered(s) &&
    !s.effects.some((x) => x.label.toLowerCase() === "encumbered")
  ) {
    if (kind === "Speed")
      mods.push({ source: "Encumbered", type: "untyped", value: -10 });
    else if (attr === "Dex" && kind !== "damage")
      mods.push({ source: "Encumbered", type: "status", value: -1 });
  }
  return stack(mods);
}
export function stats(s: State, key: Selector) {
  const attr = {
    AC: "Dex",
    Reflex: "Dex",
    Fortitude: "Con",
    Will: "Wis",
    Perception: "Wis",
    Speed: "Str",
  } as const;
  const calculation = penalties(
      s,
      attr[key],
      key,
      undefined,
      includedItem(s, key),
    ),
    base = s.build[key];
  return {
    ...calculation,
    base,
    total:
      base === null
        ? null
        : key === "Speed" && calculation.total < 0
          ? Math.max(Math.min(5, base), base + calculation.total)
          : base + calculation.total,
  };
}
export function initiative(s: State, skill: string) {
  const check =
    skill === "Perception" ? stats(s, "Perception") : skillCheck(s, skill);
  if (!check || check.base === null) return null;
  const mods = [...check.applied, ...custom(s, ["Initiative"])];
  if (
    skill === "Perception" &&
    s.build.edition === "Remaster" &&
    s.effects.some((e) => e.label.toLowerCase() === "deafened")
  )
    mods.push({ type: "status", value: -2, source: "Deafened" });
  if (s.progress?.feats.some((f) => f.label === "Incredible Initiative"))
    mods.push({
      source: "Incredible Initiative",
      value: 2,
      type: "circumstance",
    });
  const result = stack(mods);
  return {
    base: check.base,
    total: check.base + result.total,
    applied: result.applied,
  };
}
export function defenses(s: State) {
  const p = s.progress;
  if (!p || p.source !== "guided") return [];
  return (["Perception", "Fortitude", "Reflex", "Will"] as const).map(
    (name, index) => {
      const attr = (["Wis", "Con", "Dex", "Wis"] as const)[index],
        ability = p.attributes[attr];
      const rank = training(s.build.role, p, s.build.level, index),
        bonus = proficiency(s.build.level, rank, p);
      const value = stats(s, name);
      const adjustment =
        value.base === null ? null : value.base - ability - bonus;
      return {
        name,
        attr,
        ability,
        rank,
        proficiency: bonus,
        adjustment,
        penalty: value.applied.reduce((sum, x) => sum + x.value, 0),
        total: value.total,
      };
    },
  );
}
export function skillCheck(s: State, key: string) {
  const p = s.progress;
  if (!p || !validSkill(key)) return null;
  const attr =
    key === "Esoteric Lore" && hasClass(s, "Thaumaturge")
      ? "Cha"
      : (skillKey[key] ?? "Int");
  const improvisation =
    !p.skills[key] &&
    p.feats.some((f) => f.label === "Untrained Improvisation");
  const n = s.build.level;
  const trained =
    improvisation && !p.origin?.withoutLevel
      ? Math.max(0, n - (n >= 7 ? 0 : n >= 5 ? 1 : 2))
      : proficiency(n, p.skills[key] ?? 0, p);
  const base =
    p.attributes[attr] +
    trained +
    (p.origin?.automaticBonus ? (p.potency?.[key] ?? 0) : 0);
  const { applied, suppressed } = penalties(s, attr, "check", key);
  if (p.source === "guided" && ["Str", "Dex"].includes(attr)) {
    const armor = s.items.find((x) => x.category === "Armor" && x.equipped);
    const suit = armor?.stockId
      ? stockByName.get(armor.stockId)?.armor
      : undefined;
    if (key === "Stealth" && !p.origin?.automaticBonus) {
      const shadow = armor?.runes
        ?.map((x) => stockByName.get(x)?.rune)
        .find((x) => x?.family === "Shadow");
      if (shadow)
        applied.push({ source: "Shadow", type: "item", value: shadow.tier });
    }
    const lighter = armor?.material?.startsWith("Dawnsilver") ? 1 : 0;
    if (suit && suit.str - lighter > p.attributes.Str) {
      const flexible =
        ["Chain shirt", "Chain mail"].includes(armor!.stockId!) &&
        ["Acrobatics", "Athletics"].includes(key);
      const check = suit.weight === 3 ? 3 : suit.weight === 2 ? 2 : 1;
      if (!flexible && check > lighter)
        applied.push({
          source: armor!.label,
          type: "armor",
          value: lighter - check,
        });
    }
  }
  const result = stack(applied);
  return {
    base,
    trained,
    attr,
    total: base + result.total,
    applied: result.applied,
    suppressed: [...suppressed, ...result.suppressed],
  };
}
export function rewriteModifier(s: State, label: string) {
  const p = s.progress;
  if (!p?.origin?.mythic || p.source !== "guided") return null;
  const check = skillCheck(s, label);
  const mythic = 10 + (p.origin.withoutLevel ? 0 : s.build.level);
  if (check) return check.total - check.trained + mythic;
  const save = defenses(s).find(
    (x) => x.name === label && label !== "Perception",
  );
  if (!save || save.total === null) return null;
  return save.total - save.proficiency + mythic;
}
export function effectInfo(label: string, value: number, edition: string) {
  if (edition === "Remaster") {
    const notes: Record<string, string> = {
      "gravity weapon":
        "First weapon Strike each round · select the damage bonus when rolling",
      "shield spell": "Shield Block available · Hardness " + value,
      "spellstrike expended":
        "Recharge with one action or a qualifying conflux spell",
      "averted gaze":
        "+2 circumstance to saves against applicable visual effects",
      haste: "Quickened · use the extra action for Strike or Stride",
      soothed: "+2 status to saves against mental effects",
      scouting: "Next initiative · remove after rolling",
      "shield cooldown": "Cannot cast Shield until this expires",
      clumsy: "Dexterity checks, AC and Reflex",
      enfeebled: "Strength checks and damage",
      stupefied: "Mental checks and DCs · review casting flat checks",
      drained: "Constitution checks · resolve HP loss manually",
      fatigued: "−1 AC and saves",
      prone: "Off-guard and −2 to attacks",
      encumbered: "Clumsy 1 and reduced Speed",
      grabbed: "Off-guard · check immobilization",
      restrained: "Off-guard · check action restrictions",
      unconscious: "Off-guard and −4 to AC, Perception and Reflex",
    };
    const k = label.toLowerCase();
    if (Object.hasOwn(notes, k)) return notes[k];
    if (k === "sickened") return "−" + value + " to checks and DCs";
    if (label.toLowerCase() === "frightened")
      return "−" + value + " to checks and DCs · Decreases at turn end";
    if (label.toLowerCase() === "off-guard") return "−2 AC · All attacks";
    for (const [name, note] of conditions)
      if (name.toLowerCase() === k) return note;
  }
  return "Manual tracking";
}
function requireValue<T>(x: T | undefined, msg: string): T {
  if (x === undefined) throw new Error(msg);
  return x;
}
export function act(previous: State, input: Op[]): Result {
  const s = structuredClone(previous),
    changes: Result["changes"] = [],
    warnings: string[] = [],
    titles: string[] = [];
  const diff = (field: string, from: unknown, to: unknown) => {
    if (from !== to)
      changes.push({
        field,
        before: String(from ?? "—"),
        after: String(to ?? "—"),
      });
  };
  function resource(label: string, delta: number) {
    const p = requireValue(
      s.pools.find((p) => p.label === label),
      "Unknown resource",
    );
    const next = p.current + delta;
    if (next < 0 || next > p.max)
      throw new Error(label + " must stay between 0 and " + p.max);
    diff(label, p.current, next);
    p.current = next;
  }
  function advance(seconds: number, explore = true) {
    if (
      explore &&
      s.mode === "Exploration" &&
      s.progress?.source === "guided" &&
      hasClass(s, "Alchemist")
    ) {
      const pool = s.pools.find((p) => p.label === "Versatile vials");
      if (pool && pool.current < pool.max) {
        const elapsed = (s.vialSeconds ?? 0) + seconds;
        const amount = Math.min(
          pool.max - pool.current,
          Math.floor(elapsed / 600) * (s.build.level >= 9 ? 3 : 2),
        );
        if (amount) resource(pool.label, amount);
        s.vialSeconds = pool.current === pool.max ? 0 : elapsed % 600;
      }
    }
    diff("Clock", timeText(s.time), timeText(s.time + seconds));
    s.time += seconds;
    if (s.staffUntil !== undefined && s.staffUntil <= s.time)
      delete s.staffUntil;
    for (const item of s.items)
      if (item.staff && item.staff.until <= s.time) {
        diff(item.label + " charges", item.staff.charges, "Expired");
        delete item.staff;
      }

    for (const e of [...s.effects].sort(
      (a, b) => (a.until ?? Infinity) - (b.until ?? Infinity),
    ))
      if (e.until !== null && e.until <= s.time) {
        diff(e.label, e.value, "Expired at " + timeText(e.until));
        s.effects.splice(s.effects.indexOf(e), 1);
      }
  }
  function hp(value: number) {
    const next = Math.max(0, Math.min(value, s.build.maxHP));
    diff("HP", s.hp, next);
    s.hp = next;
    if (!next)
      warnings.push(
        "At 0 HP, review dying, wounded and unconscious with your GM.",
      );
  }
  for (const o of batch.parse(input)) {
    const before = changes.length;
    switch (o.kind) {
      case "companion":
        titles.push(updatePet(s, o.index, o.data, diff, warnings));
        break;
      case "damage": {
        const absorbed = Math.min(o.amount, s.temp);
        diff("Temporary HP", s.temp, s.temp - absorbed);
        s.temp -= absorbed;
        hp(s.hp - o.amount + absorbed);
        titles.push("Took " + o.amount + " damage");
        break;
      }
      case "heal": {
        const gained = Math.min(o.amount, s.build.maxHP - s.hp);
        hp(s.hp + gained);
        titles.push("Healed " + gained + " HP");
        break;
      }
      case "temp":
        diff("Temporary HP", s.temp, o.amount);
        s.temp = o.amount;
        titles.push("Set temporary HP");
        break;
      case "resource":
        resource(o.label, o.delta);
        titles.push(o.label + " " + plus(o.delta));
        break;
      case "addPool":
        s.pools.push(o.pool);
        diff(o.pool.label, null, o.pool.current + " / " + o.pool.max);
        titles.push("Added " + o.pool.label);
        break;
      case "updatePool": {
        const p = requireValue(
          s.pools.find((p) => p.label === o.pool.label),
          "Unknown resource",
        );
        diff(p.label, p.current, o.pool.current);
        diff("Maximum", p.max, o.pool.max);
        diff("Recovery", p.recovery, o.pool.recovery);
        Object.assign(p, o.pool);
        titles.push("Edited " + p.label);
        break;
      }
      case "removePool": {
        const p = requireValue(
          s.pools.find((p) => p.label === o.label),
          "Unknown resource",
        );
        if (s.spells.some((sp) => sp.cost === p.label))
          throw new Error("This pool is assigned to a spell.");
        diff(p.label, p.current + " / " + p.max, "Removed");
        s.pools.splice(s.pools.indexOf(p), 1);
        titles.push("Removed " + p.label);
        break;
      }
      case "condition": {
        const index = s.effects.findIndex(
          (x) => x.label.toLowerCase() === o.label.toLowerCase(),
        );
        const old = s.effects[index];
        if (old) s.effects.splice(index, 1);
        if (!old && !o.value) throw new Error("Condition is not active");
        const until = o.seconds ? s.time + o.seconds : null;
        if (o.value)
          s.effects.push({
            label: o.label,
            value: o.value,
            until,
            ...(o.adjustment ? { adjustment: o.adjustment } : {}),
          });
        diff(
          o.label + " modifier",
          modifierText(old?.adjustment),
          o.value ? modifierText(o.adjustment) : undefined,
        );
        if (
          o.adjustment &&
          o.value &&
          o.adjustment.type === "item" &&
          s.progress?.source !== "guided"
        )
          warnings.push(
            "Check any item bonus already included in the imported or manual baseline.",
          );
        diff(o.label, old?.value, o.value || "Removed");
        if (o.value && until !== (old?.until ?? null))
          diff(
            "Expiry",
            old?.until ? timeText(old.until) : "Manual",
            until ? timeText(until) : "Manual",
          );
        titles.push(o.value ? o.label + " " + o.value : "Removed " + o.label);
        break;
      }
      case "activity":
        spend(s, o, diff);
        if (!titles.some((title) => title.endsWith(" " + o.label)))
          titles.push(o.label);
        break;
      case "dice": {
        const { total, faces } = rollDice(o.formula, o.faces);
        const factor = o.multiplier ?? 1;
        const outcome = scaleRoll(total, factor);
        diff(
          o.label,
          o.formula +
            (faces.length ? " [" + faces.join(", ") + "]" : " (entered)"),
          (factor === 1 ? "" : total + " × " + factor + " = ") + outcome,
        );
        titles.push(o.label + " " + outcome);
        break;
      }
      case "nextTurn": {
        if (s.mode !== "Encounter") throw Error("Start an encounter first.");
        if (s.turn) {
          const fear = active(s, "Frightened");
          if (fear && s.build.edition === "Remaster") {
            diff(fear.label, fear.value, fear.value - 1 || "Removed");
            if (--fear.value === 0)
              s.effects.splice(s.effects.indexOf(fear), 1);
          }
        }
        // Sample lost actions before a one-round incoming effect expires.
        const elapsed = !!s.turn;
        startTurn(s, diff, warnings);
        if (elapsed) advance(6);
        titles.push("Turn " + s.turn!.number);
        break;
      }
      case "mode":
        diff("Mode", s.mode, o.mode);
        s.mode = o.mode;
        if (o.mode === "Encounter") {
          if (!s.turn) startTurn(s, diff, warnings);
        } else delete s.turn;
        titles.push(o.mode + " mode");
        break;
      case "advance":
        advance(o.seconds);
        titles.push("Advanced time");
        break;
      case "refocus": {
        if (s.turn) throw Error("End the encounter before Refocusing.");
        if (
          s.build.edition !== "Remaster" ||
          !s.pools.some((p) => p.label === o.label && p.recovery === "Refocus")
        )
          throw new Error("Select an eligible Remaster focus pool");
        resource(o.label, 1);
        advance(600);
        titles.push("Refocused");
        warnings.push(
          "Confirm you can perform your refocus activity for 10 minutes.",
        );
        break;
      }
      case "rest":
        if (s.lastRest !== null && s.time - s.lastRest < 86400)
          throw new Error(
            "This tracker allows one rest start per 24 game hours",
          );
        s.lastRest = s.time;
        advance(o.seconds, false);
        hp(s.hp + o.healing);
        titles.push("Overnight rest");
        warnings.push(
          "Confirm duration and healing with your GM. Daily resources stay unchanged.",
        );
        break;
      case "prepare":
        if (
          s.lastRest === null ||
          (s.lastPrep !== null &&
            (s.lastRest <= s.lastPrep || s.time - s.lastPrep < 86400))
        )
          throw new Error(
            "Rest first and allow 24 game hours between preparations",
          );
        s.lastPrep = s.time;
        advance(o.seconds, false);
        if (s.vialSeconds) s.vialSeconds = 0;
        for (const p of s.pools)
          if (
            p.recovery === "Daily" ||
            (p.recovery === "Refocus" && s.build.edition === "Remaster")
          )
            resource(p.label, p.max - p.current);
        for (const sp of s.spells)
          if (sp.prepared && sp.spent) {
            diff(sp.label, "Expended", "Prepared");
            delete sp.spent;
          }
        for (const item of s.items) {
          if (item.quantity && item.charges?.daily) {
            diff(
              item.label + " charges",
              item.charges.current,
              item.charges.max,
            );
            item.charges.current = item.charges.max;
          }
          delete item.overcharged;
          if (item.spent) {
            diff(item.label, "Expended", "Ready");
            delete item.spent;
          }
        }
        titles.push("Daily preparations");
        if (o.staff) titles.push(prepareStaff(s, o.staff, diff));
        warnings.push(
          "Confirm eligibility. Daily resources and Remaster focus pools refresh.",
        );
        break;
      case "forecast": {
        if (!s.progress || s.build.level + o.levels.length > 20)
          throw new Error("Plan from a confirmed profile through level 20.");
        let projected = s;
        for (const step of o.levels) projected = nextLevel(projected, step);
        for (
          let i = 0;
          i < Math.max(o.levels.length, s.future?.length ?? 0);
          i++
        )
          diff(
            "Plan · level " + (s.build.level + i + 1),
            planText(s.future?.[i]),
            planText(o.levels[i]),
          );
        if (o.levels.length) s.future = structuredClone(o.levels);
        else delete s.future;
        titles.push(
          o.levels.length
            ? "Planned through level " + projected.build.level
            : "Cleared level plan",
        );
        break;
      }
      case "rebuild":
        if (s.future?.length)
          warnings.push("Recheck planned levels after revising your build.");
        if (o.retrain) {
          const summary = retraining(s, o.origin, o.levels);
          const { days, cost } = o.retrain;
          rebuild(s, o.origin, o.levels, diff, warnings);
          if (cost) trade(s, { kind: "coins", delta: -cost }, diff, warnings);
          advance(days * 86400, false);
          warnings.push(
            "Confirm eligibility at the original level, the trainer, duration and fee with the GM. Rest and daily resources stay separate.",
          );
          titles.push("Retrained " + summary + " · " + days + " days");
        } else titles.push(rebuild(s, o.origin, o.levels, diff, warnings));
        break;
      case "xp":
      case "foundation":
      case "levelUp":
        titles.push(advanceBuild(s, o, diff, warnings));
        if (o.kind === "levelUp" && s.future?.length) {
          const planned = s.future.shift();
          if (planText(planned) !== planText(o.data))
            warnings.push(
              "You changed this level’s planned choices. Check any remaining levels.",
            );
          diff(
            "Planned level " + s.build.level,
            planText(planned),
            "Applied · " + planText(o.data),
          );
          if (!s.future.length) delete s.future;
        }
        break;
      case "activate": {
        const item = s.items[o.index];
        if (
          !item?.charges ||
          item.quantity !== 1 ||
          item.location === "Storage"
        )
          throw new Error("Select a single carried item with charges.");
        if (o.amount > item.charges.current)
          throw new Error("Not enough charges.");
        diff(
          item.label + " charges",
          item.charges.current,
          item.charges.current - o.amount,
        );
        item.charges.current -= o.amount;
        titles.push("Activated " + item.label);
        warnings.push(
          "Confirm activation requirements, cost and effect at the table.",
        );
        break;
      }
      case "staffCast":
        titles.push(staffCast(s, o, diff));
        warnings.push(
          "Check any additional casting costs, spell effects and healing bonuses.",
        );
        break;
      case "prepareStaff":
        titles.push(prepareStaff(s, o, diff));
        warnings.push("Confirm this staff is part of your daily preparations.");
        break;
      case "repairWand":
      case "wand": {
        const item = s.items[o.index];
        if (
          !item ||
          item.category !== "Wands" ||
          item.quantity !== 1 ||
          item.location === "Storage"
        )
          throw new Error("Select a single carried wand.");
        if (o.kind === "repairWand") {
          if (!item.broken) throw Error("Only a broken wand can be repaired.");
          delete item.broken;
          diff(
            item.label,
            "Broken",
            item.spent ? "Repaired · expended" : "Repaired · ready",
          );
          titles.push("Repaired " + item.label);
          warnings.push(
            "Record only a completed repair. Track any cost and downtime separately.",
          );
          break;
        }
        if (o.overcharge !== undefined) {
          if (!item.spent) throw Error("Use the daily activation first.");
          if (item.broken && !item.overcharged)
            throw Error("Repair this broken wand first.");
          const repeat = !!item.overcharged;
          const destroy = repeat || o.overcharge < 10;
          diff(
            item.label,
            repeat ? "Already overcharged" : "Expended",
            destroy ? "Destroyed" : "Broken",
          );
          if (destroy) {
            const prior = structuredClone(s);
            item.quantity = 0;
            item.equipped = false;
            adjustBuild(prior, s, diff);
          } else {
            item.broken = true;
            item.overcharged = true;
          }
          if (!repeat)
            diff(
              "DC 10 flat check",
              o.overcharge,
              destroy ? "Failure" : "Success",
            );
          titles.push(
            (repeat ? "Destroyed without casting · " : "Overcharged ") +
              item.label,
          );
          warnings.push(
            repeat
              ? "A second overcharge destroys the wand without casting."
              : "Resolve the spell before the flat check. " +
                  (destroy
                    ? "Remove the destroyed wand."
                    : "Repair the broken wand before using it again."),
          );
          break;
        }
        if (item.broken)
          throw Error("This wand is broken. Record a successful repair first.");
        if (item.spent)
          throw new Error("This wand is expended until daily preparations.");
        item.spent = true;
        diff(item.label, "Ready", "Expended");
        titles.push("Activated " + item.label);
        warnings.push(
          "Check access to the spell and any activation requirements.",
        );
        break;
      }
      case "shop":
      case "wallet":
      case "manage":
      case "dispose":
      case "etch":
      case "item":
      case "coins":
      case "use":
      case "equip":
        {
          const prior = structuredClone(s);
          titles.push(trade(s, o, diff, warnings));
          adjustBuild(prior, s, diff);
        }
        break;
      case "spellPlan":
        for (const group of o.ranks) learnGroup(s, group, diff);
        titles.push("Added spell selections");
        warnings.push(
          "Confirm spellbook, rarity, curriculum, and access with the GM.",
        );
        break;
      case "learn":
        learn(s, o.rank, o.labels, diff);
        titles.push(
          o.rank ? "Added rank " + o.rank + " spells" : "Added cantrips",
        );
        warnings.push(
          "Confirm access, rarity, curriculum and any spellbook requirements.",
        );
        break;
      case "signature":
        toggleSignature(
          s,
          requireValue(s.spells[o.index], "Choose a known spell"),
          diff,
        );
        titles.push("Updated signature spell");
        break;
      case "inscribe":
        if (!rememberSpell(s, o.entry))
          throw new Error("This spell is already in the spellbook.");
        diff(
          "Spellbook",
          null,
          o.entry.label + " · " + o.entry.source + " · Rank " + o.entry.rank,
        );
        titles.push("Recorded " + o.entry.label);
        warnings.push(
          "Review learning requirements and any cost with the GM. This does not prepare a spell.",
        );
        break;
      case "eraseSpell": {
        const entry = requireValue(
          s.spellbook?.[o.index],
          "Select a spellbook entry",
        );
        diff(
          "Spellbook",
          entry.label + " · " + entry.source + " · Rank " + entry.rank,
          null,
        );
        s.spellbook!.splice(o.index, 1);
        titles.push("Removed " + entry.label + " from spellbook");
        warnings.push(
          "Existing prepared copies stay available until you remove them.",
        );
        break;
      }
      case "spell":
        if (
          o.spell.grant ||
          o.spell.spent ||
          o.spell.signature ||
          o.spell.minimum !== undefined
        )
          throw new Error("Choose an available spell entry.");
        validateSpell(s, o.spell);
        if (o.spell.prepared) {
          const slots = s.pools.find((p) => p.label === o.spell.cost);
          if (!slots || slots.recovery !== "Daily" || !o.spell.rank)
            throw new Error(
              "Choose a daily slot and spell rank for each prepared copy.",
            );
          if (
            s.spells.filter((x) => x.cost === slots.label && x.prepared)
              .length >= slots.max
          )
            throw new Error(
              "No remaining capacity. Remove a prepared copy or choose another rank.",
            );
          if (
            slots.label.includes(" · Rank ") &&
            !slots.label.endsWith(" · Rank " + o.spell.rank)
          )
            throw new Error(
              "Select the same rank for the slot and prepared spell.",
            );
        }
        s.spells.push({ ...o.spell });
        diff(o.spell.label, null, o.spell.source);
        titles.push("Added spell");
        break;
      case "removeSpell": {
        const sp = requireValue(s.spells[o.index], "Choose a known spell");
        diff(sp.label, sp.source, "Removed");
        if (sp.grant) throw new Error("Change granted spells in the builder.");
        s.spells.splice(o.index, 1);
        titles.push("Removed " + sp.label);
        break;
      }
      case "cast": {
        const sp = requireValue(s.spells[o.index], "Choose a known spell");
        if (sp.label.toLowerCase() === "shield" && active(s, "Shield cooldown"))
          throw Error("Shield is on cooldown.");
        if (sp.spent) throw new Error("This prepared copy is expended.");
        const rank = o.rank ?? sp.rank;
        if (o.amp && (!canAmp(s, sp) || rank !== 0))
          throw new Error("Select a psi cantrip to amp.");
        const cost = o.amp ? "Focus Points" : castCost(s, sp, rank);
        if (cost) resource(cost, -1);
        if (sp.prepared) sp.spent = true;
        diff(
          sp.label,
          sp.source,
          "Cast · rank " + (rank || Math.ceil(s.build.level / 2)),
        );
        titles.push((o.amp ? "Amped " : "Cast ") + sp.label);
        warnings.push(
          "Confirm the source, rank and any additional targets or effects.",
        );
        break;
      }
      case "familiar": {
        const f = o.familiar;
        const names = abilitiesOf(f.abilities);
        const limit = familiarStats(s).limit;
        if (names.length > limit)
          warnings.push(
            "GM override · " +
              names.length +
              " familiar choices exceed the usual " +
              limit +
              ". Check extra slots and innate abilities.",
          );
        if (names.includes("Tough") && f.max !== 7 * s.build.level)
          warnings.push(
            "Check Tough. The usual maximum is " + 7 * s.build.level + " HP.",
          );
        diff("Familiar", s.familiar?.name, f.name);
        diff("Familiar HP", s.familiar?.hp, f.hp);
        diff("Familiar maximum", s.familiar?.max, f.max);
        diff("Abilities", s.familiar?.abilities, f.abilities);
        diff("Familiar notes", s.familiar?.notes, f.notes);
        s.familiar = f;
        titles.push("Updated " + f.name);
        break;
      }
      case "baseline":
        if (
          s.progress &&
          (s.build.edition !== o.build.edition ||
            s.build.level !== o.build.level ||
            s.build.role !== o.build.role ||
            s.build.ancestry !== o.build.ancestry)
        )
          throw new Error(
            "Use Level up to advance. Keep this character’s class and ancestry or create a new build.",
          );
        for (const key of Object.keys(o.build) as (keyof State["build"])[])
          diff(key, s.build[key], o.build[key]);
        s.build = o.build;
        if (s.hp > s.build.maxHP) hp(s.hp);
        titles.push("Edited baseline");
        break;
      case "profile":
        for (const k of fields)
          diff(
            fieldNames[k],
            s.profile?.[k] ?? "Use default",
            o.data[k] ?? "Use default",
          );
        s.profile = o.data;
        titles.push("Updated character details");
        break;
      case "notes":
        diff("Notes", s.notes, o.notes);
        s.notes = o.notes;
        titles.push("Updated notes");
        break;
      case "check": {
        if (o.ammo) {
          const { strike, index } = o.ammo;
          if (
            !ammoOptions(s, strikes(s)[strike]?.ammo).some(
              (x) => x.index === index,
            )
          )
            throw Error("Choose matching carried ammunition.");
          const prior = structuredClone(s);
          titles.push(trade(s, { kind: "use", index }, diff, warnings));
          adjustBuild(prior, s, diff);
        }
        if (o.mythic) {
          if (rewriteModifier(s, o.label) !== o.modifier)
            throw new Error(
              "Rewrite Fate requires an eligible skill or save and the calculated mythic modifier.",
            );
          resource("Mythic Points", -1);
          titles.push("Rewrite Fate");
          warnings.push(
            "Keep this reroll. Check fortune restrictions with your GM.",
          );
        }
        const total = o.face + o.modifier;
        const grade =
          o.dc === null ? "" : " · " + degree(o.face, o.modifier, o.dc);
        diff(
          o.label,
          "d20 (" +
            o.face +
            ") " +
            plus(o.modifier) +
            (o.dc === null ? "" : " vs DC " + o.dc),
          total + grade,
        );
        titles.push(o.label + " " + total + grade);
        break;
      }
    }
    if (before === changes.length)
      throw new Error("No change. Check the current value and limits.");
  }
  return {
    state: frame.parse({ ...s, items: s.items.filter((x) => x.quantity > 0) }),
    summary: titles.join(" · "),
    changes,
    warnings,
  };
}
