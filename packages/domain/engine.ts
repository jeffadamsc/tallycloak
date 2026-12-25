import { activeRunes } from "./market.ts";
import { transferRune } from "./rune-transfer.ts";
import { naturalArmor, hasWildHeritage } from "./wild.ts";
import {
  kineticAction,
  kineticLabel,
  endAura,
  reflow,
  effortlessChoices,
} from "./kineticist.ts";
import { kineticGate } from "./gates.ts";
import { junctionSkills } from "../content/impulses.ts";
import { resolveRunes, expireRunes } from "./runic.ts";
import { brew, expireAlchemy, alchemist } from "./alchemy.ts";
import { shoddyPenalty, sizeFactor, carrier } from "./bulk.ts";
import { grantedByName } from "../content/spell-grants.ts";
import { panacheSpeed, changePanache } from "./panache.ts";
import {
  curseValue,
  oracleDebuff,
  reduceCurse,
  receivedHealing,
} from "./oracle.ts";
import { mitigation } from "./damage.ts";
import { pendingSave, resolveRepeat } from "./repeat-saves.ts";
import { affix, discharge } from "./talismans.ts";
import { resolveRemedy } from "./remedies.ts";
import {
  activeDrink,
  doseSkillGrade,
  drinkModifiers,
  drinkProfile,
  takeDrink,
  refreshJuggernaut,
} from "./drinks.ts";
import {
  staminaAction,
  staminaLimits,
  adjustStamina,
  wakeFromResolve,
} from "./stamina.ts";
import { composition } from "../content/spell-resolutions.ts";
import { raiseDead, ritualAction } from "./rituals.ts";
import { counteractCondition, resumeEffects } from "./counteract.ts";
import { reliesOnVision } from "./senses.ts";
import { currentForm, mysticArmor } from "./spell-defense.ts";
import {
  protectDying,
  turnHealing,
  suppressRegeneration,
} from "./turn-healing.ts";
import { changePersistent, takePersistent } from "./persistent.ts";
import { changeItemHP, heldShield, unusable } from "./durability.ts";
import {
  currentMaxHP,
  healingLimit,
  underRevival,
  sickenedBlocker,
  activeStage,
  currentSkillRank,
} from "./health.ts";
import { applyJourney, changeBreath } from "./environment.ts";
import {
  advanceAfflictions,
  dueAtTurnEnd,
  breakPromise,
  queueSymptoms,
  triggerSymptoms,
  applyStage,
  resolveAffliction,
} from "./afflictions.ts";
import {
  knockout,
  canRecover,
  noiseCheck,
  heroicRecovery,
  recoveryInfo,
  wake,
  wounded,
} from "./knockout.ts";
import {
  fullRefocus,
  dailyRecovery,
  declaredRest,
  recoverConditions,
  restBlocker,
  restHealing,
} from "./recovery.ts";
import { degree, rollDice, scaleRoll } from "./dice.ts";
import {
  assurance,
  endStances,
  hasFeat,
  finishRage,
  luckApplies,
} from "./feat-rules.ts";
import {
  active,
  startTurn,
  spend,
  absorbStun,
  roundNumber,
  effectName,
  fearDecreases,
} from "./turn.ts";
import { retraining } from "./retrain.ts";
import { strikes, ammoOptions } from "./strikes.ts";
import { prepareStaff, staffCast } from "./staves.ts";
import { changeGrant, playSpells, spendGrant } from "./gm-grants.ts";
import { hasClass } from "./dual.ts";
import { conditions, conditionTitle, conditionValue } from "../content/play.ts";
import { minionAction, focusedRejuvenation } from "./minions.ts";
import { reconcileFamiliar } from "./familiar-magic.ts";
import { updatePet, familiarLoad, familiarStats } from "./companions.ts";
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
  focusSpell,
  effectiveRank,
} from "./spells.ts";
import { nextLevel, rebuild, takeClass } from "./planner.ts";
import { completeTrial, isMythic } from "./mythic.ts";
import { skillKey, type Attribute } from "../content/creation.ts";
import { validSkill, planText } from "./progression.ts";
import {
  advance as advanceBuild,
  adjustBuild,
  training,
  proficiency,
} from "./builder.ts";
import { elixirProtection } from "./elixirs.ts";
import { carried } from "./economy.ts";
import { changeGrip, heldItem, greaseItem } from "./grip.ts";
import { trade, encumbered } from "./market.ts";
import {
  batch,
  adjustmentSummary,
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
export function includedItem(s: State, key: Selector) {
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
    s.progress.origin?.automaticBonus ||
    !family ||
    (family === "Resilient" && !item?.invested)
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
    | "Impulse attacks"
    | "Class DC"
    | "Spell DC" = "check",
  skill?: string,
  included = 0,
  unarmed = false,
) {
  const targets =
    kind === "check"
      ? skill
        ? ["Skills", skill]
        : []
      : kind === "attack"
        ? ["Attacks", "Strikes"]
        : kind === "damage"
          ? ["Strike damage", "damage"]
          : kind === "Spell attacks" || kind === "Impulse attacks"
            ? ["Attacks", kind]
            : ["Reflex", "Fortitude", "Will"].includes(kind)
              ? ["Saves", kind]
              : [kind];
  const mods: Mod[] = custom(s, targets);
  if (
    kind === "Fortitude" &&
    s.build.ancestry === "Merfolk" &&
    s.outOfWaterSince !== undefined &&
    s.time - s.outOfWaterSince >= 86400
  )
    mods.push({ source: "Hydration", type: "status", value: -1 });
  if (kind === "check" && skill && s.kineticAura) {
    const gate = kineticGate(s);
    if (
      gate?.elements.some(
        (e) => gate.has(e, "Skill") && junctionSkills[e][0] === skill,
      )
    )
      mods.push({
        source: "Skill junction",
        type: "status",
        value: s.build.level >= 17 ? 3 : s.build.level >= 10 ? 2 : 1,
      });
  }
  if (kind === "Speed" && panacheSpeed(s))
    mods.push({
      source: "Stylish combatant",
      type: "status",
      value: panacheSpeed(s),
    });
  const penalty = oracleDebuff(s, attr, kind);
  if (penalty)
    mods.push({ source: "Cursebound", type: "status", value: -penalty });
  if (s.build.edition === "Remaster")
    mods.push(
      ...drinkModifiers(
        s,
        targets,
        attr === "Dex" && kind === "attack",
        unarmed,
      ),
    );
  if (kind === "AC" || targets.includes("Saves")) {
    const worn = s.items.find((x) => x.category === "Armor" && x.equipped);
    const oil = worn && active(s, "Oil of Potency · " + worn.label);
    if (oil)
      mods.push({
        source: "Oil of Potency",
        type: "item",
        value:
          oil.value +
          (kind === "AC"
            ? (stockByName.get(worn.stockId ?? worn.label)?.armor?.bonus ?? 0)
            : 0),
      });
  }
  if (
    kind === "AC" &&
    s.items.some(
      (x) => x.equipped && x.category === "Armor" && shoddyPenalty(s, x),
    )
  )
    mods.push({ source: "Shoddy armor", type: "item", value: -2 });
  if (
    attr === "Dex" &&
    kind !== "damage" &&
    kind !== "Speed" &&
    s.items.some(
      (x) =>
        x.equipped &&
        x.category === "Weapons" &&
        sizeFactor(x.size) > carrier(s),
    ) &&
    !s.progress?.feats.some(
      (f) => f.label === "Giant's Stature" && active(s, "Giant's Stature"),
    )
  )
    mods.push({
      source: "Oversized weapon · Clumsy",
      type: "status",
      value: -1,
    });
  const spellArmor = mysticArmor(s);
  const item =
    kind === "AC"
      ? spellArmor?.ac
      : targets.includes("Saves")
        ? spellArmor?.saves
        : 0;
  if (item) mods.push({ source: "Mystic Armor", type: "item", value: item });
  if (kind === "AC" && s.build.edition === "Remaster") {
    const broken = s.items.find(
      (x) => x.equipped && x.category === "Armor" && unusable(x),
    );
    const weight =
      broken && stockByName.get(broken.stockId ?? broken.label)?.armor?.weight;
    if (weight)
      mods.push({ source: "Broken armor", type: "status", value: -weight });
  }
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
      if (kind === "Perception" && name === "blinded" && reliesOnVision(s))
        apply(-4);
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
      if (
        name === "prone" &&
        (kind === "attack" ||
          kind === "Spell attacks" ||
          kind === "Impulse attacks")
      )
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
  if (
    kind === "Speed" &&
    s.persistent?.some((p) => p.origin === "Acid Grip" && p.label === "acid")
  )
    mods.push({ source: "Acid Grip", type: "status", value: -10 });
  if (
    kind === "Spell attacks" &&
    active(s, "Sure Strike") &&
    !active(s, "Ill Omen")
  )
    return stack(mods.filter((m) => m.type !== "circumstance" || m.value >= 0));
  if ((kind === "AC" || kind === "Speed") && currentForm(s))
    return stack(
      mods.filter((m) => m.type !== "item" && m.source !== "Broken armor"),
    );
  if (kind === "Speed" && active(s, "Unfettered Movement"))
    return stack(mods.filter((m) => m.type !== "circumstance" || m.value >= 0));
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
    form = currentForm(s),
    suit = s.items.find((x) => x.category === "Armor" && x.equipped),
    drake =
      key === "AC" &&
      s.build.AC !== null &&
      s.progress?.source === "guided" &&
      activeDrink(s, "Drakeheart Mutagen"),
    base =
      key === "AC" && form
        ? form.ac + s.build.level
        : drake
          ? s.build.AC! -
            Math.max(
              0,
              Math.min(
                s.progress!.attributes.Dex,
                stockByName.get(suit?.stockId ?? "")?.armor?.cap ?? Infinity,
              ) - 2,
            )
          : key === "Speed" && form?.key === "pest form"
            ? 20
            : key === "Speed" && form?.key === "primal herd"
              ? 40
              : key === "AC" &&
                  s.build.AC !== null &&
                  s.progress?.source === "guided" &&
                  mysticArmor(s)
                ? s.build.AC - Math.max(0, s.progress.attributes.Dex - 5)
                : key === "Speed" &&
                    s.build.Speed !== null &&
                    s.progress?.source === "guided" &&
                    s.build.role === "Swashbuckler" &&
                    !s.progress.origin?.dual
                  ? s.build.Speed - panacheSpeed({ ...s, panache: undefined })
                  : s.build[key];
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
  if (skill !== "Perception") mods.push(...drinkModifiers(s, ["Initiative"]));
  if (
    skill === "Perception" &&
    s.build.edition === "Remaster" &&
    s.effects.some((e) => e.label.toLowerCase() === "deafened")
  )
    mods.push({ type: "status", value: -2, source: "Deafened" });
  if (hasFeat(s, "Incredible Initiative"))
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
  const rank = currentSkillRank(s, key);
  const improvisation = !rank && hasFeat(s, "Untrained Improvisation");
  const n = s.build.level;
  const trained =
    improvisation && !p.origin?.withoutLevel
      ? Math.max(0, n - (n >= 7 ? 0 : n >= 5 ? 1 : 2))
      : proficiency(n, rank, p);
  let base =
    p.attributes[attr] +
    trained +
    (p.origin?.automaticBonus ? (p.potency?.[key] ?? 0) : 0);
  const { applied, suppressed } = penalties(s, attr, "check", key);
  const form = currentForm(s);
  if (form) {
    if (form.key === "pest form" && key === "Athletics") base = -4;
    else if (
      form.key !== "elemental form" &&
      (form.key === "pest form"
        ? ["Stealth", "Acrobatics"].includes(key)
        : key === (form.key === "aerial form" ? "Acrobatics" : "Athletics"))
    )
      base = Math.max(base, form.skill);
  }
  if (!form && p.source === "guided" && ["Str", "Dex"].includes(attr)) {
    const armor = s.items.find((x) => x.category === "Armor" && x.equipped);
    const suit = armor?.stockId
      ? stockByName.get(armor.stockId)?.armor
      : naturalArmor(
          hasWildHeritage(p, "Hardshell Surki")
            ? "Hardshell Surki"
            : p.heritage,
        );
    if (key === "Stealth" && armor?.invested && !p.origin?.automaticBonus) {
      const shadow = activeRunes(armor)
        ?.map((x) => stockByName.get(x)?.rune)
        .find((x) => x?.family === "Shadow");
      if (shadow)
        applied.push({ source: "Shadow", type: "item", value: shadow.tier });
    }
    const lighter = armor?.material?.startsWith("Dawnsilver") ? 1 : 0;
    if (suit && suit.str - lighter > p.attributes.Str) {
      const flexible =
        ["Chain shirt", "Chain mail"].includes(armor?.stockId ?? "") &&
        ["Acrobatics", "Athletics"].includes(key);
      const check = suit.weight === 3 ? 3 : suit.weight === 2 ? 2 : 1;
      if (!flexible && check > lighter)
        applied.push({
          source: armor?.label ?? "Natural armor",
          type: "armor",
          value: lighter - check - (armor && shoddyPenalty(s, armor) ? 2 : 0),
        });
    }
  }
  const result = stack(applied);
  return {
    base,
    trained,
    rank,
    attr,
    total: base + result.total,
    applied: result.applied,
    suppressed: [...suppressed, ...result.suppressed],
  };
}
export function rewriteModifier(s: State, label: string) {
  const p = s.progress;
  if (!p?.origin || !isMythic(p) || p.source !== "guided") return null;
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
    const dose = elixirProtection(label);
    if (dose) return dose.summary;
    const drink = drinkProfile(label);
    if (drink) return drink.summary;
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
      "aquatic combat": "Acid and fire resistance 5 · end on leaving the water",
      climbing: "Off-guard while climbing · remove on firm ground",
      "shield cooldown": "Cannot cast Shield until this expires",
      clumsy: "Dexterity checks, AC and Reflex",
      enfeebled: "Strength checks and damage",
      stupefied: "Mental checks and DCs · review casting flat checks",
      drained:
        "Constitution checks · lose your level in HP and maximum HP per point",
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
import { applyProject, endProjectTurn } from "./campaign.ts";
export function act(previous: State, input: Op[]): Result {
  const s = structuredClone(previous),
    changes: Result["changes"] = [],
    warnings: string[] = [],
    rolls: string[] = [],
    titles: string[] = [];
  const diff = (field: string, from: unknown, to: unknown) => {
    if (from !== to)
      changes.push({
        field,
        before: String(from ?? "—"),
        after: String(to ?? "—"),
      });
  };
  let activity: string | undefined;
  let shots: [number?, number?] | undefined;
  function combineShots() {
    if (shots?.[0] === undefined || shots[1] === undefined) return;
    const total = shots[0] + shots[1];
    const parts = shots.join(" + ");
    diff(
      "Combined damage",
      parts,
      total + " before resistances and weaknesses",
    );
    titles.push("Combined damage " + total);
    rolls.push("Combined damage " + parts + " = " + total);
  }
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
    const wake = s.lastWake;
    const wasRested = wake !== undefined && s.time - wake <= 16 * 3600;
    s.time += seconds;
    if (s.outOfWaterSince !== undefined) {
      const dry = s.time - s.outOfWaterSince;
      if (dry >= 172800 && dry - seconds < 172800)
        warnings.push(
          "48 hours ashore. Return to water or resolve suffocation in Travel & hazards.",
        );
      else if (dry >= 86400 && dry - seconds < 86400)
        warnings.push(
          "24 hours ashore. Hydration now applies −1 status to Fortitude saves.",
        );
    }
    expireAlchemy(s, diff, "time");
    expireRunes(s, diff, "time");
    for (const item of s.items)
      if (item.grease && item.grease.until <= s.time) {
        diff(item.label + " · Grease", "Active", "Expired");
        delete item.grease;
      }
    if (
      explore &&
      wasRested &&
      s.time - wake > 16 * 3600 &&
      !active(s, "Fatigued")
    ) {
      s.effects.push({ label: "Fatigued", value: 1, until: null });
      diff("Fatigued", "Over 16 hours since waking", "Active");
      warnings.push(
        "After more than 16 hours awake, rest for 8 continuous hours to recover from fatigue.",
      );
    }
    if (s.staffUntil !== undefined && s.staffUntil <= s.time)
      delete s.staffUntil;
    for (const item of s.items)
      if (item.staff && item.staff.until <= s.time) {
        diff(item.label + " charges", item.staff.charges, "Expired");
        delete item.staff;
      }

    const rage = active(s, "Rage");
    if (rage?.until && rage.until <= s.time) finishRage(s, diff, rage.until);
    for (const e of [...s.effects].sort(
      (a, b) => (a.until ?? Infinity) - (b.until ?? Infinity),
    ))
      if (e.until !== null && e.until <= s.time) {
        if (e.label === "Unconscious" && (e.sleepRank ?? 0) >= 4) {
          diff("Unconscious", "Magical sleep", "Normal sleep");
          delete e.sleepRank;
          e.until = null;
          continue;
        }
        diff(
          s.turn ? effectName(e) : e.label,
          conditionValue(e.label, e.value, true),
          "Expired at " + timeText(e.until),
        );
        s.effects.splice(s.effects.indexOf(e), 1);
        if (e.label === "Shrink onset" && s.time < e.until + 600) {
          s.effects.push({
            label: "Shrink",
            value: 1,
            origin: e.origin,
            until: e.until + 600,
          });
          diff("Shrink", "Onset", "Active");
        }
        if (
          e.label === "Delayed confusion" &&
          e.fullUntil &&
          s.time < e.fullUntil
        ) {
          s.effects.push({
            label: "Confused",
            value: 1,
            origin: e.origin,
            until: e.fullUntil,
          });
          diff("Confused", "Waiting", "Active");
        }
      }
    resumeEffects(s, diff);
    advanceAfflictions(s, diff, warnings, damage);
  }
  function hp(value: number) {
    const next = Math.max(0, Math.min(value, currentMaxHP(s)));
    diff("HP", s.hp, next);
    s.hp = next;
  }
  function sustain(name: string) {
    const spell = active(s, name);
    if (
      !spell?.sustainLimit ||
      !spell.until ||
      spell.until >= spell.sustainLimit ||
      spell.until > s.time + 6
    )
      throw Error("Sustain a spell once per turn while it is due.");
    const next = Math.min(spell.sustainLimit, s.time + 12);
    diff(spell.label, timeText(spell.until), timeText(next));
    spell.until = next;
    if (
      spell.label === "Hymn of Healing" &&
      (!s.temp || s.tempSource === spell.label)
    ) {
      diff("Temporary HP", s.temp, 2 * spell.value);
      s.temp = 2 * spell.value;
      s.tempSource = spell.label;
    }
  }
  function damage(o: Extract<Op, { kind: "damage" }>) {
    if (o.impact === "critical" && s.air?.rounds)
      changeBreath(s, { kind: "breath", event: "Lose" }, diff, warnings);
    if (active(s, "Time Shield Potion"))
      throw Error("Time Shield prevents damage.");
    if (o.amount) queueSymptoms(s, o.types ?? [], diff, warnings);
    if (o.amount && o.types) suppressRegeneration(s, o.types, diff);
    const mountain = active(s, "Mountain Resilience");
    if (
      mountain?.until &&
      (o.attackTypes ?? o.types)?.some((t) =>
        ["bludgeoning", "piercing", "slashing"].includes(t.toLowerCase()),
      )
    ) {
      const expires = mountain.until - 60;
      diff(
        mountain.label,
        timeText(mountain.until),
        expires <= s.time ? "Expired" : timeText(expires),
      );
      if (expires <= s.time) s.effects.splice(s.effects.indexOf(mountain), 1);
      else mountain.until = expires;
    }
    let absorbed = Math.min(o.amount, s.temp);
    diff("Temporary HP", s.temp, s.temp - absorbed);
    s.temp -= absorbed;
    if (s.stamina) {
      const spent = Math.min(s.stamina.current, o.amount - absorbed);
      diff("Stamina", s.stamina.current, s.stamina.current - spent);
      s.stamina.current -= spent;
      absorbed += spent;
    }
    if (o.ferocity) {
      if (
        !hasFeat(s, "Orc Ferocity") ||
        !s.hp ||
        o.impact === "manual" ||
        o.amount - absorbed < s.hp
      )
        throw Error("Orc Ferocity requires a hit that would knock you out.");
      spend(s, { kind: "activity", label: "Orc Ferocity", cost: -1 }, diff);
      hp(1);
      wounded(s, diff);
      if (hasFeat(s, "Undying Ferocity")) {
        diff("Temporary HP", s.temp, s.build.level);
        s.temp = s.build.level;
        delete s.tempSource;
      }
      titles.push("Orc Ferocity");
      return;
    }
    const before = s.hp;
    hp(s.hp - o.amount + absorbed);
    if (s.hp && o.amount > 0 && active(s, "Unconscious") && !active(s, "Dying"))
      wake(s, diff);
    const chill = s.afflictions?.find(
      (a) => a.profile === 33 && !a.onset && a.stage === 2,
    );
    if (
      chill &&
      o.types?.some((t) => t.toLowerCase() === "cold") &&
      s.hp < before
    ) {
      if (o.types.every((t) => t.toLowerCase() === "cold"))
        chill.unhealable = (chill.unhealable ?? 0) + (before - s.hp);
      else
        warnings.push(
          "Bonechill · Track the cold portion of this mixed damage separately until cured.",
        );
    }
    if (!s.hp && o.amount > absorbed) knockout(s, o, diff, warnings);
    titles.push("Took " + o.amount + " damage");
  }
  function useOmen(omen: State["effects"][number], description: string) {
    diff(
      "Ill Omen",
      description,
      omen.value === 1 ? "Expended" : "Applies until the spell ends",
    );
    if (omen.value === 1) s.effects.splice(s.effects.indexOf(omen), 1);
  }
  for (const o of batch.parse(input)) {
    const protectedEffects = s.effects
      .filter((e) => e.ritualLock)
      .map((e) => ({ ...e }));
    const linked = s.effects.filter(
      (e) =>
        (e.label === "Sickened" &&
          (e.origin === "Phantom Pain" ||
            e.origin === "Divine Wrath" ||
            e.origin === "Scramble Body")) ||
        (e.label === "Frightened" && e.origin === "Vision of Death"),
    );
    const limitsBefore = s.stamina ? staminaLimits(s) : undefined;
    const hpBefore = s.hp;
    const revived = underRevival(s);
    const tempBefore = s.temp;
    const unconsciousBefore = active(s, "Unconscious");
    const shieldBefore = heldShield(s);
    const investedBefore = s.items.filter((x) => x.invested).length;
    const before = changes.length;
    const capBefore = currentMaxHP(s),
      drainedBefore = active(s, "Drained");
    switch (o.kind) {
      case "alchemy":
        titles.push(brew(s, o, diff));
        break;
      case "runicBook":
      case "traceRune":
      case "invokeRunes":
      case "removeRune":
      case "etchRunes":
        titles.push(resolveRunes(s, o, diff, advance));
        break;
      case "formula": {
        const formulas = (s.formulas ??= []);
        const i = formulas.findIndex(
          (f) =>
            f.id.toLowerCase() === o.formula.id.toLowerCase() &&
            f.rarity === o.formula.rarity,
        );
        if (o.remove) {
          if (i < 0) throw Error("Formula not found.");
          formulas.splice(i, 1);
          if (!formulas.length) delete s.formulas;
          diff("Formula", o.formula.id, "Removed");
        } else if (i < 0) {
          formulas.push(o.formula);
          diff("Formula", "Learned", o.formula.id);
        } else diff("Formula used", undefined, o.formula.id);
        titles.push(
          (o.remove ? "Remove" : "Record") + " formula · " + o.formula.id,
        );
        break;
      }
      case "craftProgress": {
        const list = (s.crafts ??= []);
        const p = o.project;
        const index = o.saved;
        const last = index === undefined ? undefined : list[index];
        if (
          index !== undefined &&
          (!last ||
            last.id !== p.id ||
            last.quantity !== p.quantity ||
            last.spell !== p.spell ||
            last.grade !== p.grade ||
            last.balance !== o.previous ||
            JSON.stringify(last.custom) !== JSON.stringify(p.custom) ||
            (!o.complete && p.balance >= last.balance))
        )
          throw Error("Saved work changed. Reopen Craft.");
        if (o.complete) {
          if (index === undefined) throw Error("Choose saved work.");
          list.splice(index, 1);
          if (!list.length) delete s.crafts;
        } else if (index === undefined) list.push(p);
        else list[index] = p;
        diff(
          "Project · " + p.id,
          last ? last.balance + " cp" : "New",
          o.complete ? "Closed" : p.balance + " cp left",
        );
        titles.push(o.complete ? "Close project" : "Save work");
        break;
      }
      case "stamina":
      case "staminaRules":
        titles.push(staminaAction(s, o, diff, advance));
        break;
      case "ritual":
      case "learnRitual":
      case "revive":
        titles.push(ritualAction(s, o, diff, advance, warnings));
        break;
      case "project":
      case "startProject":
        titles.push(
          applyProject(s, o, diff, warnings, (label, cost) =>
            spend(s, { kind: "activity", label, cost }, diff),
          ),
        );
        break;
      case "counteractCondition":
        titles.push(counteractCondition(s, o, diff));
        break;
      case "journey":
        titles.push(applyJourney(s, o, diff, advance, warnings));
        break;
      case "hydration":
        if (
          s.build.ancestry !== "Merfolk" ||
          o.away === (s.outOfWaterSince !== undefined)
        )
          throw Error("Check this merfolk’s current hydration state.");
        if (o.away) s.outOfWaterSince = s.time;
        else delete s.outOfWaterSince;
        diff(
          "Hydration",
          o.away ? "In water" : "Ashore",
          o.away ? "Ashore" : "In water",
        );
        titles.push(o.away ? "Left water" : "Returned to water");
        break;
      case "breath":
        titles.push(changeBreath(s, o, diff, warnings));
        break;
      case "cleanse": {
        const affliction = s.afflictions?.find((x) => x.label === o.label);
        if (
          !affliction ||
          affliction.stage <= 1 ||
          affliction.cleansed ||
          affliction.triggers ||
          affliction.pending
        )
          throw Error(
            "Choose an affliction above stage 1 that has not been reduced by this spell.",
          );
        diff(o.label + " stage", affliction.stage, affliction.stage - 1);
        affliction.stage--;
        affliction.cleansed = true;
        applyStage(s, affliction, diff, warnings, damage);
        titles.push("Cleanse Affliction · " + o.label);
        break;
      }
      case "breakPromise":
        breakPromise(s, o.amount, diff, damage);
        titles.push("Oath of the Flesh");
        break;
      case "afflictionTrigger":
        titles.push(triggerSymptoms(s, o, diff));
        break;
      case "affliction":
      case "symptoms":
      case "endAffliction":
        titles.push(resolveAffliction(s, o, diff, warnings, damage));
        break;
      case "minion":
        titles.push(minionAction(s, o, diff, warnings));
        break;
      case "companion":
        titles.push(updatePet(s, o.index, o.data, diff, warnings));
        break;
      case "durability":
      case "itemHP":
        titles.push(changeItemHP(s, o, diff));
        break;
      case "damage":
        damage(o);
        break;
      case "persistent":
      case "endPersistent":
      case "assistPersistent":
        titles.push(changePersistent(s, o, diff));
        break;
      case "persistentTick":
        if (s.turn) throw Error("Use Next turn for end-of-turn damage.");
        damage({ kind: "damage", amount: takePersistent(s, o.rolls, diff) });
        break;
      case "session": {
        if (
          s.pools.some((x) => x.label === "Mythic Points") ||
          isMythic(s.progress)
        )
          throw Error("Use Mythic Points for this character.");
        const hero = s.pools.find((x) => x.label === "Hero Points");
        const current = o.phase === "start" ? 1 : 0;
        const prior = hero?.current;
        if (hero) hero.current = current;
        else
          s.pools.push({
            label: "Hero Points",
            current,
            max: 3,
            recovery: "Manual",
          });
        diff("Hero Points", prior, current);
        const title = o.phase === "start" ? "Session started" : "Session ended";
        diff("Session", undefined, title);
        titles.push(title);
        break;
      }
      case "noise":
        noiseCheck(s, o.grade, diff);
        titles.push("Wake to noise · " + o.grade);
        break;
      case "wake": {
        if (!canRecover(s))
          throw Error(
            "Natural recovery needs a stable unconscious character at 0 HP. Resolve dying, access to air and any restrictions first.",
          );
        if (o.minutes) advance(o.minutes * 60, false);
        if (!canRecover(s))
          throw Error("Resolve changes during recovery first.");
        wake(s, diff);
        hp(1);
        titles.push("Awaken at 1 HP");
        break;
      }
      case "heroicRecovery":
        heroicRecovery(s, diff);
        titles.push("Heroic Recovery");
        break;
      case "heal": {
        if (!currentMaxHP(s))
          throw Error("Resolve Drained before healing with a maximum of 0 HP.");
        const amount = receivedHealing(s, o.amount, o.magical);
        if (amount < o.amount) diff("Cursebound healing", o.amount, amount);
        const gained = Math.min(
          active(s, "Halved healing") ? scaleRoll(amount, 0.5) : amount,
          healingLimit(s) - s.hp,
        );
        if (revived) throw Error("Revival prevents healing.");
        if (amount && !gained && s.hp < currentMaxHP(s))
          throw Error(
            activeDrink(s, "Quicksilver Mutagen")
              ? "Quicksilver Mutagen prevents healing this damage."
              : "An active disease prevents healing this damage.",
          );
        if (gained && (!s.hp || active(s, "Unconscious"))) wake(s, diff);
        hp(s.hp + gained);
        if (gained)
          for (const e of s.effects.filter(
            (x) => x.origin === "Biting Snare" && x.label === "Bitten leg",
          )) {
            s.effects.splice(s.effects.indexOf(e), 1);
            diff(e.label, "Active", "Healed");
          }
        titles.push("Healed " + gained + " HP");
        break;
      }
      case "temp":
        if (o.source && !active(s, o.source)?.until)
          throw Error("Choose an active timed effect for temporary HP.");
        diff(
          "Temporary HP source",
          s.tempSource,
          o.amount ? o.source : undefined,
        );
        if (o.amount && o.source) s.tempSource = o.source;
        else delete s.tempSource;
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
      case "repeatSave": {
        resolveRepeat(s, o, diff);
        titles.push(o.origin + " · repeat save");
        break;
      }
      case "condition": {
        if (
          s.air?.rounds === 0 &&
          o.label.toLowerCase() === "unconscious" &&
          (!o.value || o.seconds)
        )
          throw Error("Restore access to air first.");
        const index = s.effects.findIndex(
          (x) =>
            x.label.toLowerCase() === o.label.toLowerCase() &&
            x.origin?.toLowerCase() === o.origin?.toLowerCase(),
        );
        const old = s.effects[index];
        // Damage in this same batch can already have knocked the target
        // prone before the attack's own result (e.g. a critical Trip).
        if (
          o.label === "Prone" &&
          !o.origin &&
          o.value === 1 &&
          !o.seconds &&
          old?.until === null &&
          !active(previous, "Prone") &&
          active(s, "Unconscious")
        )
          continue;
        if (
          o.origin &&
          !old &&
          s.afflictions?.some(
            (a) =>
              a.profile && a.label.toLowerCase() === o.origin!.toLowerCase(),
          )
        )
          throw Error("Choose a source name distinct from this affliction.");
        if (
          o.origin &&
          ["dying", "wounded", "unconscious", "doomed", "stunned"].includes(
            o.label.toLowerCase(),
          )
        )
          throw Error("Manage this condition on the main sheet.");
        if (
          old &&
          old.label === "Sickened" &&
          o.value < old.value &&
          sickenedBlocker(s)
        )
          throw Error(sickenedBlocker(s) + " prevents reducing Sickened.");
        if (
          old?.origin === "King's Sleep" &&
          old.label === "Drained" &&
          activeStage(s, 3338) &&
          o.value < old.value
        )
          throw Error("End King's Sleep before reducing Drained.");
        if (
          old?.stageBound &&
          !(old.label === "Sickened" && o.value < old.value && !o.seconds)
        )
          throw Error("Update the affliction that grants this condition.");
        if (old) s.effects.splice(index, 1);
        if (
          old &&
          s.build.edition === "Remaster" &&
          !s.hp &&
          !o.value &&
          o.label.toLowerCase() === "dying"
        )
          wounded(s, diff);
        if (!old && !o.value) throw new Error("Condition is not active");
        const until = o.seconds
          ? s.time + (o.sustain ? Math.min(12, o.seconds) : o.seconds)
          : null;
        if (o.value)
          s.effects.push({
            label: o.label,
            value: o.value,
            ...(o.origin ? { origin: o.origin } : {}),
            ...(o.sleepRank ? { sleepRank: o.sleepRank } : {}),
            ...(o.label === "Delayed confusion"
              ? { fullUntil: s.time + 60 }
              : {}),
            ...(o.sustain ? { sustainLimit: s.time + o.seconds } : {}),
            sourceDC: o.sourceDC ?? old?.sourceDC,
            sourceRank: o.sourceRank ?? old?.sourceRank,
            ...(o.repeat
              ? { repeat: o.repeat }
              : old?.repeat
                ? { repeat: old.repeat, repeatDone: old.repeatDone }
                : {}),
            ...(old?.stageBound ? { stageBound: true as const } : {}),
            until,
            ...(o.suppressors ? { suppressors: o.suppressors } : {}),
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
        diff(
          o.label,
          old && conditionValue(old.label, old.value, !!old.until),
          o.value ? conditionValue(o.label, o.value, !!until) : "Removed",
        );
        if (o.value && !o.offTurn && o.label.toLowerCase() === "stunned")
          absorbStun(s, diff);
        if (o.value && o.sourceDC !== undefined)
          diff((o.origin ?? o.label) + " DC", old?.sourceDC, o.sourceDC);
        if (o.value && o.sourceRank !== undefined)
          diff((o.origin ?? o.label) + " rank", old?.sourceRank, o.sourceRank);
        if (o.value && until !== (old?.until ?? null))
          diff(
            "Expiry",
            old?.until ? timeText(old.until) : "Manual",
            until ? timeText(until) : "Manual",
          );
        titles.push(
          o.value
            ? conditionTitle(o.label, o.value, !!until)
            : "Removed " + o.label,
        );
        break;
      }
      case "raiseDead":
        titles.push(raiseDead(s, o, diff));
        warnings.push(
          "Confirm the soul is willing and free to return, the body is intact and death was within three days. Agree on a permanent change with the GM.",
        );
        break;
      case "grease": {
        const prior = structuredClone(s);
        titles.push(greaseItem(s, o, diff));
        adjustBuild(prior, s, diff);
        break;
      }
      case "grip": {
        const prior = structuredClone(s);
        titles.push(changeGrip(s, o, diff));
        adjustBuild(prior, s, diff);
        break;
      }
      case "reload": {
        const weapon = strikes(s)[o.strike];
        if (
          (!weapon?.reload && !weapon?.capacity) ||
          weapon.itemIndex === undefined
        )
          throw Error("Select an equipped weapon with a reload cost.");
        const item = s.items[weapon.itemIndex];
        const { capacity, shots, repeating } = weapon;
        if (o.rotate && !(weapon.rotate && shots))
          throw Error("No loaded chamber to rotate into place.");
        if (capacity && shots >= capacity)
          throw Error("Already fully loaded. No reload needed.");
        const left = weapon.reloadLeft ?? (capacity ? 1 : weapon.reload!);
        if (o.split && (capacity || left !== 2))
          throw Error("Only a two-action reload can be split.");
        const cost = o.split || repeating ? 1 : left;
        const remaster = s.build.edition === "Remaster";
        if (remaster && active(s, "Restrained"))
          throw Error("Restrained prevents reloading.");
        const grabbed = remaster && active(s, "Grabbed");
        if (grabbed && !o.face) throw Error("Roll the Grabbed flat check.");
        spend(
          s,
          { kind: "activity", label: "Reload", cost, detail: weapon.name },
          diff,
        );
        const failed = grabbed && o.face! < 5;
        if (grabbed)
          diff(
            "Grabbed flat check",
            "DC 5",
            o.face + (failed ? " · Disrupted" : " · Success"),
          );
        if (capacity) {
          if (!failed) {
            if (repeating && left > 1) item.reloadLeft = left - 1;
            else {
              delete item.reloadLeft;
              item.shotsLeft = repeating ? capacity : shots + Number(!o.rotate);
            }
          }
          diff(
            weapon.name,
            shots + " loaded",
            failed
              ? "Disrupted"
              : o.rotate
                ? "Barrel rotated"
                : item.reloadLeft
                  ? item.reloadLeft + " left to reload"
                  : item.shotsLeft + " loaded",
          );
          titles.push(
            (failed
              ? "Disrupted reload · "
              : o.rotate
                ? "Rotate · "
                : "Reload · ") + weapon.name,
          );
          break;
        }
        const remaining = failed ? left : left - cost;
        if (remaining) item.reloadLeft = remaining;
        else delete item.reloadLeft;
        diff(
          weapon.name,
          left === weapon.reload ? "Unloaded" : "Partly loaded",
          remaining === 0 ? "Loaded" : remaining + " left to reload",
        );
        titles.push(
          (failed ? "Disrupted reload · " : "Reload · ") + weapon.name,
        );
        break;
      }
      case "reflow":
        reflow(s, o, diff);
        if (o.method === "Rapid Reattunement") advance(600, false);
        if (o.method === "Daily preparations")
          warnings.push(
            "Confirm this replacement is part of daily preparations.",
          );
        titles.push("Reflow Elements");
        break;
      case "kinetic":
        titles.push(kineticAction(s, o, diff));
        break;
      case "activity":
        combineShots();
        activity = o.label;
        shots = activity === "Hunted Shot" ? [] : undefined;
        if (o.label === "Effortless Impulse" && kineticGate(s)) {
          if (
            !o.detail ||
            !effortlessChoices(s).includes(o.detail) ||
            o.cost !== 0
          )
            throw Error(
              "Select a sustained impulse at the start of your turn.",
            );
          spend(s, { ...o, timing: "Triggered free" }, diff);
          sustain(o.detail);
          s.effects.push({
            label: "Used · Effortless Impulse",
            value: 1,
            until: s.time + 6,
          });
          titles.push("Effortless Impulse · " + o.detail);
          break;
        }
        if (kineticLabel(o.label) && kineticGate(s)) {
          titles.push(
            kineticAction(
              s,
              { kind: "kinetic", label: o.label, cost: o.cost },
              diff,
            ),
          );
          break;
        }
        spend(s, o, diff);
        if (s.turn?.ended) expireAlchemy(s, diff, "end");
        if (o.label === "Calm down") {
          const fear = s.effects.find(
            (e) =>
              e.label === "Frightened" && e.origin === "Terrifying Ammunition",
          );
          if (!fear || o.cost !== 1)
            throw Error(
              "Spend an action to calm down after Terrifying Ammunition.",
            );
          fear.origin = "Terrifying Ammunition · calmed";
          diff("Frightened minimum", 1, 0);
        }
        if (o.label.startsWith("Sustain · ")) {
          if (o.cost !== 1) throw Error("Sustain costs one action.");
          sustain(o.label.slice("Sustain · ".length));
        }
        if (s.turn && o.diagonals) {
          const previous = s.turn.diagonals ?? 0;
          s.turn.diagonals = previous + o.diagonals;
          diff("Diagonal squares", previous, s.turn.diagonals);
        }
        if (!titles.some((title) => title.endsWith(" " + o.label)))
          titles.push(o.label);
        break;
      case "dice": {
        const { total, faces } = rollDice(o.formula, o.faces);
        const factor = o.multiplier ?? 1;
        const outcome = scaleRoll(total, factor);
        if (shots && o.shot) {
          const i = o.shot - 1;
          shots[i] = (shots[i] ?? 0) + outcome;
        }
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
        if (active(s, "Time Shield Potion")) {
          advance(6, false);
          if (!active(s, "Time Shield Potion")) {
            startTurn(s, diff, warnings);
            turnHealing(s, diff);
          } else if (s.turn) {
            const round = roundNumber(s.turn);
            s.turn.skippedRounds = (s.turn.skippedRounds ?? 0) + 1;
            diff("Round", round, round + 1);
          }
          titles.push("Time Shield · round passed");
          break;
        }
        const save = pendingSave(s);
        if (save)
          throw Error("Resolve " + save.origin + " before advancing the turn.");
        const poison = s.afflictions?.find((a) => dueAtTurnEnd(s, a));
        if (poison)
          throw Error(
            "Resolve " + poison.label + " before advancing the turn.",
          );
        if (s.turn && s.air?.rounds === 0 && !s.turn.breathSave)
          throw Error(
            "Resolve the end-of-turn Fortitude save in Travel & hazards or restore access to air.",
          );
        if (s.turn && s.air?.rounds)
          changeBreath(
            s,
            {
              kind: "breath",
              event:
                s.turn.attacks || s.turn.castHoldingBreath ? "Exert" : "Round",
            },
            diff,
            warnings,
          );
        if (s.turn && s.persistent && !o.rolls)
          throw Error("Resolve persistent damage before the next turn.");
        if (
          s.turn &&
          curseValue(s, "Flames") &&
          !s.persistent?.some((x) => x.label.toLowerCase() === "fire")
        ) {
          const m = mitigation(s, "fire", "persistent");
          const amount = m.immune
            ? 0
            : Math.max(0, curseValue(s, "Flames") + m.weakness - m.resistance);
          diff("Persistent fire · Cursebound", undefined, amount);
          if (amount) damage({ kind: "damage", amount });
        }
        if (o.rolls)
          damage({ kind: "damage", amount: takePersistent(s, o.rolls, diff) });
        if (s.turn) {
          for (const fear of s.effects.filter((e) => fearDecreases(s, e))) {
            diff(effectName(fear), fear.value, fear.value - 1 || "Removed");
            if (--fear.value === 0)
              s.effects.splice(s.effects.indexOf(fear), 1);
          }
        }
        // Sample lost actions before a one-round incoming effect expires.
        const elapsed = !!s.turn;
        if (elapsed && s.tempSource === "Hymn of Healing") {
          diff("Temporary HP", s.temp, 0);
          s.temp = 0;
          delete s.tempSource;
        }
        if (elapsed) {
          expireRunes(s, diff, "turn");
          endProjectTurn(s, diff);
          expireAlchemy(s, diff, "turn");
        }
        startTurn(s, diff, warnings);
        if (elapsed) advance(6);
        wakeFromResolve(s, diff);
        turnHealing(s, diff);
        titles.push(
          s.turn!.manualActions
            ? "Round " + roundNumber(s.turn!)
            : "Turn " + s.turn!.number,
        );
        break;
      }
      case "panache":
        changePanache(s, o.grade, diff);
        titles.push("Bravado · " + o.grade);
        break;
      case "mode":
        if (o.manualActions && (o.mode !== "Encounter" || s.turn))
          throw Error("Choose manual actions when starting an encounter.");
        diff("Mode", s.mode, o.mode);
        s.mode = o.mode;
        if (o.mode === "Encounter") {
          if (alchemist(s)) s.alchemyPrep = null;
          if (s.runic) s.runic.prep = null;
          if (!s.turn) {
            if (s.journey?.activity === "Defend" && s.journey.end === s.time) {
              const shield = active(s, "Raised shield");
              if (shield?.until === s.time + 6) {
                diff(shield.label, "Defend", "First turn begins");
                s.effects.splice(s.effects.indexOf(shield), 1);
              }
            }
            startTurn(s, diff, warnings, o.manualActions);
            turnHealing(s, diff);
          }
        } else {
          if (s.turn) {
            endStances(s, diff);
            expireAlchemy(s, diff, "turn");
            expireRunes(s, diff, "end");
            finishRage(s, diff);
          }
          endProjectTurn(s, diff, true);
          delete s.panache;
          delete s.turn;
        }
        titles.push(
          o.manualActions
            ? "Round 1 · Count actions and reactions manually"
            : o.mode + " mode",
        );
        break;
      case "advance":
        advance(o.seconds, !o.downtime);
        titles.push("Advanced time");
        break;
      case "refocus": {
        if (s.turn) throw Error("End the encounter before Refocusing.");
        if (
          s.build.edition !== "Remaster" ||
          !s.pools.some((p) => p.label === o.label && p.recovery === "Refocus")
        )
          throw new Error("Select an eligible Remaster focus pool");
        const pool = s.pools.find((p) => p.label === o.label)!;
        if (pool.current >= pool.max && !s.cursebound)
          throw Error("Focus pool is full.");
        if (pool.current < pool.max)
          resource(o.label, fullRefocus(s) ? pool.max - pool.current : 1);
        reduceCurse(s, diff);
        advance(600);
        focusedRejuvenation(s, diff);
        titles.push("Refocused");
        warnings.push(
          "Confirm you can perform your refocus activity for 10 minutes.",
        );
        break;
      }
      case "shortRest":
      case "longRest":
        titles.push(declaredRest(s, o, diff, advance, warnings));
        break;
      case "longTermRest": {
        if (activeStage(s, 115))
          throw Error("Curse of Nightmares prevents long-term recovery.");
        const blocked = restBlocker(s);
        if (blocked) throw Error(blocked);
        const healing = restHealing(s);
        if (healing === undefined)
          throw Error("Confirm Constitution before using long-term rest.");
        // A complete day of downtime includes a night. Time spent asleep
        // never counts toward the next 16 waking hours.
        advance(86400, false);
        s.lastRest = s.time - 28800;
        delete s.preparationPending;
        recoverConditions(s, true, false, diff, warnings);
        hp(Math.min(healingLimit(s), s.hp + 2 * healing));
        titles.push("Long-term rest");
        break;
      }
      case "rest": {
        if (activeStage(s, 115))
          throw Error("Curse of Nightmares requires a 12-hour Long Rest.");
        const blocked = restBlocker(s);
        if (blocked) throw Error(blocked);
        if (s.lastRest !== null && s.time - s.lastRest < 86400)
          throw new Error(
            "This tracker allows one rest start per 24 game hours",
          );
        s.lastRest = s.time;
        delete s.preparationPending;
        advance(o.seconds, false);
        if (o.seconds >= 28800)
          recoverConditions(s, true, false, diff, warnings);
        hp(Math.min(healingLimit(s), s.hp + o.healing));
        titles.push("Overnight rest");
        warnings.push(
          "Confirm duration and healing with your GM. Daily resources stay unchanged.",
        );
        break;
      }
      case "prepare":
        if (
          s.lastRest === null ||
          (!s.preparationPending &&
            s.lastPrep !== null &&
            (s.lastRest <= s.lastPrep || s.time - s.lastPrep < 86400))
        )
          throw new Error(
            "Rest first and allow 24 game hours between preparations",
          );
        s.lastPrep = s.time;
        advance(o.seconds, false);
        dailyRecovery(s, diff);
        titles.push("Daily preparations");
        if (o.staff) titles.push(prepareStaff(s, o.staff, diff));
        warnings.push(
          "Confirm eligibility. Daily resources and Remaster focus pools refresh.",
        );
        break;
      case "takeClass":
        titles.push(takeClass(s, o, diff));
        break;
      case "mythicTrial":
        titles.push(completeTrial(s, o.choice, diff));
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
        if (o.kind === "levelUp") {
          for (const choice of Object.values(o.data.choices)) {
            const feat = choice?.toLowerCase();
            if (
              !s.stamina &&
              (feat === "steel your resolve" || feat === "encouraging words")
            )
              throw Error(
                "Enable Stamina in Build before choosing a Stamina feat.",
              );
            if (s.stamina?.unlimited && feat === "steel your resolve")
              throw Error("Steel Your Resolve requires limited Resolve.");
          }
        }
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
        if (!item?.charges || item.quantity !== 1 || !carried(item))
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
          !carried(item)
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
            delete item.grip;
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
      case "transferRune": {
        const before = structuredClone(s);
        const { cost, days, success } = transferRune(s, o, diff);
        if (cost) trade(s, { kind: "coins", delta: -cost }, diff, warnings);
        if (success) adjustBuild(before, s, diff);
        advance(days * 86400, false);
        titles.push("Rune transfer · " + o.rune);
        break;
      }
      case "affix": {
        const result = affix(s, o, diff);
        if (result.seconds) advance(result.seconds);
        titles.push(result.title);
        break;
      }
      case "discharge":
        titles.push(discharge(s, o, diff));
        break;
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
          if (o.kind === "use" && o.drink) {
            const item = prior.items[o.index];
            takeDrink(
              s,
              item.stockId ?? item.label,
              o.drink,
              diff,
              damage,
              item.infused?.method === "Quick",
            );
            const d = drinkProfile(item.stockId ?? item.label)!;
            if (d.counter)
              resolveRemedy(s, d, o.drink.results ?? [], diff, (label) =>
                resolveAffliction(
                  s,
                  { kind: "endAffliction", label },
                  diff,
                  warnings,
                  damage,
                ),
              );
          }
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
      case "gmGrant":
      case "removeGMGrant":
      case "useGMGrant":
        titles.push(changeGrant(s, o, diff));
        break;
      case "spell": {
        if (
          o.spell.grant ||
          o.spell.spent ||
          o.spell.signature ||
          o.spell.minimum !== undefined
        )
          throw new Error("Choose an available spell entry.");
        validateSpell(s, o.spell);
        if (o.spell.rank && !o.spell.cost && !o.atWill)
          throw Error(
            "Choose a resource or confirm that this ranked spell is at will.",
          );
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
        s.spells.push({
          ...o.spell,
          ...(focusSpell(o.spell.label)
            ? {
                rank: focusSpell(o.spell.label)!.rank
                  ? effectiveRank(s, o.spell)
                  : 0,
              }
            : {}),
        });
        const added = s.spells.at(-1)!;
        diff(added.label, null, added.source);
        diff(
          added.rank ? "Spell rank" : "Cantrip rank",
          null,
          effectiveRank(s, added),
        );
        diff(
          "Cost per cast",
          null,
          added.cost ? "1 · " + added.cost : "At will · no tracked cost",
        );
        if (added.prepared) diff("Prepared copies", null, 1);
        titles.push("Added spell");
        break;
      }
      case "removeSpell": {
        const sp = requireValue(s.spells[o.index], "Choose a known spell");
        diff(sp.label, sp.source, "Removed");
        if (sp.grant) throw new Error("Change granted spells in the builder.");
        s.spells.splice(o.index, 1);
        titles.push("Removed " + sp.label);
        break;
      }
      case "restorePrepared": {
        const spell = s.spells[o.index];
        if (
          !spell?.prepared ||
          !spell.spent ||
          spell.rank < 1 ||
          spell.rank > 6 ||
          !spell.cost
        )
          throw Error("Choose an expended prepared spell through rank 6.");
        resource(spell.cost, 1);
        delete spell.spent;
        diff(spell.label, "Expended", "Prepared");
        titles.push("Restored " + spell.label);
        break;
      }
      case "cast": {
        if (s.air?.rounds) {
          if (s.turn) s.turn.castHoldingBreath = true;
          warnings.push(
            "If you cast aloud, select Speak in Travel & hazards to spend all air. Silent casting costs 2 rounds of air at turn end.",
          );
        }
        const sp = requireValue(playSpells(s)[o.index], "Choose a known spell");
        if (sp.gm) spendGrant(sp.gm, diff);
        if (sp.label.toLowerCase() === "shield" && active(s, "Shield cooldown"))
          throw Error("Shield is on cooldown.");
        if (sp.spent) throw new Error("This prepared copy is expended.");
        const rank = o.rank ?? sp.rank;
        if (o.amp && (!canAmp(s, sp) || rank !== 0))
          throw new Error("Select a psi cantrip to amp.");
        const cost = o.amp ? "Focus Points" : castCost(s, sp, rank);
        if (cost) resource(cost, -1);
        const expended = active(s, "Spellstrike expended");
        if (expended && !o.disrupted && hasClass(s, "Magus")) {
          const rule = grantedByName.get(sp.label.trim().toLowerCase());
          if (
            rule?.focus &&
            rule.actions >= 1 &&
            rule.traits.split(", ").includes("magus") &&
            s.pools.some((p) => p.label === cost && p.recovery === "Refocus")
          ) {
            s.effects.splice(s.effects.indexOf(expended), 1);
            diff("Spellstrike", "Expended", "Ready");
          }
        }
        if (o.sustain) {
          if (sp.label.toLowerCase() !== "cackle")
            throw Error("Only Cackle can Sustain as part of this cast.");
          sustain(o.sustain);
        }
        if (o.performance) {
          const song = composition(sp.label.toLowerCase(), o.performance);
          if (
            !song ||
            !cost ||
            s.pools.find((p) => p.label === cost)?.recovery !== "Refocus"
          )
            throw Error("Choose an eligible composition focus spell.");
          if (song.refund) resource(cost, 1);
        }
        if (sp.prepared) sp.spent = true;
        diff(sp.label, sp.source, "Cast · rank " + effectiveRank(s, sp, rank));
        titles.push((o.amp ? "Amped " : "Cast ") + sp.label);
        warnings.push(
          "Confirm the source, rank and any additional targets or effects.",
        );
        break;
      }
      case "familiar": {
        const f = { ...o.familiar };
        reconcileFamiliar(s, f, diff);
        const { names, used } = familiarLoad(s, f);
        const limit = familiarStats(s).limit;
        if (used > limit)
          warnings.push(
            "GM override · " +
              used +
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
        if (f.form || s.familiar?.form)
          diff("Specific familiar", s.familiar?.form ?? null, f.form ?? null);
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
        if (s.hp > currentMaxHP(s)) hp(s.hp);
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
        if (o.story) {
          diff("Backstory for the GM", s.story?.shared ?? "", o.story.shared);
          diff("Private backstory", s.story?.private ?? "", o.story.private);
          if (o.story.shared || o.story.private) s.story = o.story;
          else delete s.story;
        }
        titles.push("Updated character details");
        break;
      case "notes":
        diff("Notes", s.notes, o.notes);
        s.notes = o.notes;
        titles.push("Updated notes");
        break;
      case "secretSkill": {
        const omen = active(s, "Ill Omen");
        if (!omen || !validSkill(o.label))
          throw Error(
            "A secret skill check requires the active Ill Omen effect.",
          );
        useOmen(omen, "GM rolls twice for " + o.label);
        titles.push("Secret " + o.label);
        break;
      }
      case "check": {
        if (o.adjustment) {
          if (o.flat || o.assurance || o.mythic)
            throw Error("This check cannot use a situational adjustment.");
          const { base, value, type, source } = o.adjustment;
          diff(
            source || "Situational adjustment",
            plus(base) + " · " + plus(value) + " " + type,
            plus(o.modifier) + (base === o.modifier ? " (doesn’t stack)" : ""),
          );
        }
        const omen = o.rollType && active(s, "Ill Omen");
        const opposed =
          omen &&
          o.rollType === "attack" &&
          !active(s, "Sure Strike immunity") &&
          active(s, "Sure Strike");
        if (opposed) {
          if (
            o.flat ||
            o.sureStrike ||
            o.illOmen ||
            o.heroReroll ||
            o.mythic ||
            o.luck ||
            o.assurance
          )
            throw Error("Sure Strike and Ill Omen cancel. Roll one d20.");
          useOmen(omen, "Cancelled by Sure Strike");
        } else if (omen || o.illOmen) {
          if (
            !omen ||
            !o.illOmen ||
            o.face !== Math.min(...o.illOmen) ||
            o.flat ||
            o.sureStrike ||
            o.heroReroll ||
            o.mythic ||
            o.luck ||
            o.assurance
          )
            throw Error(
              "Ill Omen requires the lower of two attack or skill dice without another fortune effect.",
            );
          useOmen(omen, o.illOmen.join(" and ") + " · keep " + o.face);
        }
        if (
          o.flat &&
          (o.modifier ||
            o.assurance ||
            o.mythic ||
            o.sureStrike ||
            o.luck ||
            o.heroReroll ||
            o.dc === null)
        )
          throw Error(
            "A flat check uses only one unmodified d20 against a DC.",
          );
        if (o.luck) {
          const { feat, check, dice } = o.luck;
          const keep = feat === "Cat’s Luck" ? Math.max(...dice) : dice[1];
          if (
            !hasFeat(s, feat) ||
            !luckApplies(feat, check) ||
            !o.label.split(" · ").includes(check) ||
            o.face !== keep ||
            o.mythic ||
            o.assurance ||
            o.sureStrike ||
            o.heroReroll ||
            o.ammo ||
            o.thrown !== undefined ||
            (o.dc !== null &&
              !degree(dice[0], o.modifier, o.dc)
                .toLowerCase()
                .endsWith("failure"))
          )
            throw Error(
              "Luck requires an eligible failed check and no other fortune effect.",
            );
          spend(
            s,
            {
              kind: "activity",
              label: feat,
              cost: 0,
              timing: "Triggered free",
            },
            diff,
          );
          diff(feat, dice.join(" and "), "Keep " + keep);
        }
        if (o.sureStrike || opposed) {
          const spell = active(s, "Sure Strike");
          if (
            !spell ||
            o.rollType === "skill" ||
            o.flat ||
            active(s, "Sure Strike immunity") ||
            o.assurance ||
            o.mythic ||
            o.heroReroll ||
            (o.sureStrike && o.face !== Math.max(...o.sureStrike))
          )
            throw Error(
              "Sure Strike requires an active spell and the higher of two attack dice without another fortune effect.",
            );
          s.effects.splice(s.effects.indexOf(spell), 1, {
            label: "Sure Strike immunity",
            value: 1,
            until: s.time + 600,
          });
          diff(
            "Sure Strike",
            o.sureStrike?.join(" and ") ?? "Cancelled by Ill Omen",
            "Keep " + o.face + " · immune for 10 minutes",
          );
        }
        if (
          o.assurance &&
          (o.face !== 10 ||
            o.heroReroll ||
            o.mythic ||
            o.ammo ||
            o.thrown !== undefined ||
            assurance(s, o.assurance) !== o.modifier ||
            !o.label.split(" · ").includes(o.assurance))
        )
          throw Error(
            "Assurance requires the selected skill and its unmodified proficiency bonus.",
          );
        if (o.heroReroll !== undefined) {
          if (o.mythic || isMythic(s.progress))
            throw Error("Hero Points cannot be combined with Mythic rerolls.");
          resource("Hero Points", -1);
          diff(
            "Hero Point reroll",
            "First d20 · " + o.heroReroll,
            "Keep second d20 · " + o.face,
          );
          warnings.push(
            "Fortune effect. Keep the second roll even if it is worse. Check for competing fortune effects.",
          );
          titles.push("Hero Point reroll");
        }
        if (o.thrown !== undefined) {
          const weapon = strikes(s)[o.thrown];
          if (o.ammo || !weapon?.canThrow || weapon.itemIndex === undefined)
            throw Error("Select an equipped thrown weapon without ammunition.");
          const item = s.items[weapon.itemIndex];
          item.equipped = false;
          delete item.grip;
          diff(item.label, "Equipped", "Thrown · retrieve to equip again");
        }
        if (o.ammo) {
          const { strike, index, both } = o.ammo;
          const weapon = strikes(s)[strike];
          if (both && !weapon?.doubleBarrel)
            throw Error("Choose a double-barrel weapon.");
          const rounds = both ? 2 : 1;
          if (
            (!weapon?.ammo && !weapon?.repeating) ||
            (index !== undefined &&
              !ammoOptions(s, weapon.ammo).some(
                (x) => x.index === index && x.item.quantity >= rounds,
              ))
          )
            throw Error("Choose matching carried ammunition.");
          if (weapon.capacity && weapon.itemIndex !== undefined) {
            if (weapon.reloadLeft || weapon.shots < rounds)
              throw Error("Reload " + weapon.name + " before firing.");
            const item = s.items[weapon.itemIndex];
            item.shotsLeft = weapon.shots - rounds;
            if (!item.shotsLeft || weapon.capacity === 3)
              item.reloadLeft = weapon.repeating ? 3 : 1;
            diff(
              weapon.name,
              weapon.shots + " loaded",
              item.shotsLeft + " loaded",
            );
          } else if (weapon.reload && weapon.itemIndex !== undefined) {
            if (weapon.reloadLeft)
              throw Error("Reload " + weapon.name + " before firing.");
            s.items[weapon.itemIndex].reloadLeft = weapon.reload;
            diff(weapon.name, "Loaded", "Unloaded");
          }
          if (index !== undefined) {
            const prior = structuredClone(s);
            for (let i = 0; i < rounds; i++)
              titles.push(trade(s, { kind: "use", index }, diff, warnings));
            adjustBuild(prior, s, diff);
          }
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
        const parts = o.label.split(" · ");
        const skill = parts[0] === "Initiative" ? parts[1] : parts[0];
        const thought = s.afflictions?.find((a) => a.profile === 116);
        if (thought && !thought.skill && s.progress?.skills[skill]) {
          thought.skill = skill;
          diff(thought.label, skill, "Proficiency reduced by one rank");
        }
        const folly = s.afflictions?.find((a) => a.profile === 122);
        if (folly && parts[0] === "Initiative") {
          folly.triggers = (folly.triggers ?? 0) + 1;
          diff(folly.label, "Combat initiative", "Will save due");
          warnings.push(
            "Sellsword’s Folly · Resolve the Will save under Conditions & effects.",
          );
        }
        const total = o.face + o.modifier;
        const grade =
          o.dc === null
            ? ""
            : " · " +
              (o.flat
                ? o.face >= o.dc
                  ? "Success"
                  : "Failure"
                : doseSkillGrade(
                    s,
                    skill,
                    degree(o.face, o.modifier, o.dc),
                    parts[1],
                  ));
        const roll =
          (o.assurance ? "Assurance · 10 " : "d20 (" + o.face + ") ") +
          plus(o.modifier);
        diff(
          o.label,
          roll + (o.dc === null ? "" : " vs DC " + o.dc),
          total + grade,
        );
        // Share only the roll, never the DC, freeform action details or other sheet changes.
        rolls.push(
          [
            activity && !parts.includes(activity) ? activity : "",
            o.label,
            roll + " = " + total + grade,
            o.adjustment && adjustmentSummary(o.adjustment, o.modifier),
          ]
            .filter(Boolean)
            .join(" · "),
        );
        titles.push(o.label + " " + total + grade);
        break;
      }
    }
    if (s.stamina) {
      if (limitsBefore)
        adjustStamina(
          s,
          limitsBefore,
          diff,
          o.kind === "rebuild" || (o.kind === "levelUp" && o.data.heal),
        );
      if (s.hp || active(s, "Dying")) delete s.stamina.wake;
    }
    refreshJuggernaut(s, diff);
    if (revived) {
      if (
        s.hp ||
        (o.kind === "temp" && o.amount > 0) ||
        s.temp > tempBefore ||
        (s.temp && s.tempSource !== "Revival")
      )
        throw Error("Revival prevents other HP gains.");
      if (!underRevival(s)) {
        s.effects = s.effects.filter(
          (e) => e.label !== "Revival" && e.label !== "Dying",
        );
        const unconscious = active(s, "Unconscious");
        if (unconscious) {
          unconscious.massive = true;
          unconscious.until = null;
        } else
          s.effects.push({
            label: "Unconscious",
            value: 1,
            until: null,
            massive: true,
          });
        diff("Revival", "Returned", "Dead");
        warnings.push("Revival ended. The target dies again.");
      }
    }
    const unconscious = active(s, "Unconscious");
    if (unconscious) finishRage(s, diff);
    if (s.kineticAura && (unconscious || !s.hp)) endAura(s, diff);
    if (
      s.build.edition === "Remaster" &&
      unconscious &&
      (!unconsciousBefore || (hpBefore && !s.hp)) &&
      (!unconscious.sleepRank || unconscious.sleepRank >= 4)
    ) {
      // Heightened Sleep includes Prone as a separate operation, so its
      // preview can show condition immunity before confirmation.
      if (!unconscious.sleepRank && !active(s, "Prone")) {
        s.effects.push({ label: "Prone", value: 1, until: null });
        diff("Prone", "—", "Active");
      }
      const keep = o.kind === "damage" ? o.keepHeld : undefined;
      const prior = structuredClone(s);
      for (const [index, item] of s.items.entries())
        if (heldItem(item) && !keep?.includes(index))
          changeGrip(s, { kind: "grip", action: "Drop", index }, diff);
      adjustBuild(prior, s, diff);
    }
    if (s.tempSource && (!s.temp || !active(s, s.tempSource))) {
      diff("Temporary HP", s.temp, 0);
      s.temp = 0;
      delete s.tempSource;
    }
    const released = investedBefore - s.items.filter((x) => x.invested).length;
    if (released > 0) {
      diff(
        "Investment slots used by removed items",
        s.spentInvestments ?? 0,
        (s.spentInvestments ?? 0) + released,
      );
      s.spentInvestments = (s.spentInvestments ?? 0) + released;
    }
    for (const previous of linked) {
      if (
        s.effects.some(
          (x) => x.label === previous.label && x.origin === previous.origin,
        )
      )
        continue;
      if (previous.origin === "Phantom Pain") {
        if (
          s.persistent?.some(
            (p) => p.origin === previous.origin && p.label === "mental",
          )
        )
          changePersistent(s, { kind: "endPersistent", label: "mental" }, diff);
      } else {
        const dependent = s.effects.find(
          (x) =>
            x.origin === previous.origin &&
            x.label === (previous.label === "Sickened" ? "Slowed" : "Fleeing"),
        );
        if (dependent) {
          s.effects.splice(s.effects.indexOf(dependent), 1);
          diff(dependent.label, previous.origin, "Ended");
        }
      }
    }
    for (const p of s.persistent?.filter(
      (p) => p.until !== undefined && p.until <= s.time,
    ) ?? [])
      changePersistent(s, { kind: "endPersistent", label: p.label }, diff);
    protectDying(s, diff);
    if (
      s.hp > hpBefore &&
      s.hp === currentMaxHP(s) &&
      s.persistent?.some((x) => x.label === "bleed")
    )
      titles.push(
        changePersistent(s, { kind: "endPersistent", label: "bleed" }, diff),
      );
    if (shieldBefore && !heldShield(s)) {
      const raised = active(s, "Raised shield");
      if (raised) {
        diff(raised.label, "Active", "Removed");
        s.effects.splice(s.effects.indexOf(raised), 1);
      }
    }
    const capAfter = currentMaxHP(s);
    if (capAfter !== capBefore && (drainedBefore || active(s, "Drained"))) {
      diff("Current maximum HP", capBefore, capAfter);
      if (
        [
          "condition",
          "counteractCondition",
          "affliction",
          "symptoms",
          "advance",
          "nextTurn",
        ].includes(o.kind) &&
        capAfter < capBefore
      ) {
        hp(s.hp - (capBefore - capAfter));
        if (!s.hp)
          warnings.push(
            "Drained reduced HP to 0 without dealing damage. Resolve the outcome with the GM.",
          );
      }
    }
    for (const e of protectedEffects)
      if (
        e.until !== null &&
        e.until > s.time &&
        !s.effects.some(
          (x) =>
            x.ritualLock &&
            x.label === e.label &&
            x.origin === e.origin &&
            x.value === e.value &&
            (x.until === e.until ||
              ((o.kind === "raiseDead" || o.kind === "revive") &&
                x.until === s.time + 604800)),
        )
      )
        throw Error(e.origin + " lasts one week and cannot be removed early.");
    if (before === changes.length)
      throw new Error("No change. Check the current value and limits.");
  }
  if (
    s.build.edition === "Remaster" &&
    changes.some((c) => /^(dying|doomed)( · |$)/i.test(c.field))
  ) {
    const { dying, threshold, dc } = recoveryInfo(s);
    if (dying >= threshold)
      warnings.push(
        "Death threshold reached (" +
          threshold +
          "). Resolve death or a qualifying exception with the GM before continuing.",
      );
    else if (dying)
      warnings.push(
        "At turn start, attempt a DC " +
          dc +
          " recovery check. Death threshold " +
          threshold +
          ".",
      );
  }
  combineShots();
  return {
    state: frame.parse({ ...s, items: s.items.filter((x) => x.quantity > 0) }),
    summary: titles.join(" · "),
    ...(rolls.length && {
      rollSummary: s.build.name + " · " + rolls.join("\n"),
    }),
    changes,
    warnings: [...new Set(warnings)],
  };
}
