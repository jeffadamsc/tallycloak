import { gripPenalty, heldItem } from "./grip.ts";
import { grantedFeats, grantedSkills } from "./gm-grants.ts";
import { weaponProfile } from "../content/core-weapons.ts";
import { maneuverGuide, type Maneuver } from "../content/maneuvers.ts";
import { attached } from "./talismans.ts";
import { setSnares } from "./snares.ts";
import { doseAction } from "./drinks.ts";
import { grantedActions } from "../content/feat-facts.ts";
import { featActivity, hasFeat, mythicSelections } from "./feat-rules.ts";
import { heldShield, durability } from "./durability.ts";
import {
  greaterSaveBenefit,
  reflexArmorOptions,
  saveModifiers,
  saveOutcome,
} from "./save-benefits.ts";
import { requirements } from "../content/action-rules.ts";
import { strikes } from "./strikes.ts";
import { active } from "./turn.ts";
import { ranks, skillKey } from "../content/creation.ts";
import { activities } from "../content/play.ts";
import { classFeature, sorcererBenefits } from "../content/features.ts";
import { localHeritages } from "../content/heritages.ts";
import {
  effect,
  extraActions,
  jumpDistance,
  featureActions,
  saves,
  spellSelfEffect,
  type Activity,
  type Defense,
  type SpellGuide,
} from "../content/guidance.ts";
import { casting } from "./builder.ts";
import { degrees, scaleRoll, type Degree } from "./dice.ts";
import {
  defenses,
  includedItem,
  penalties,
  skillCheck,
  stats,
  stack,
} from "./engine.ts";
import { plus, type Op, type State, type Spell } from "./model.ts";

export {
  greaterSaveBenefit,
  hasBravery,
  reflexArmorOptions,
  saveBenefit,
  saveBenefitHint,
} from "./save-benefits.ts";

export const checks = (s: State) => [
  ...new Set([
    "Perception",
    ...saves,
    ...Object.keys(skillKey),
    ...Object.keys(s.progress?.skills ?? s.candidate?.skills ?? {}),
    ...grantedSkills(s),
    "Flat check",
  ]),
];
type Mod = { source: string; value: number; type: string };
export function actionModifiers(s: State, action?: string): Mod[] {
  return action === "Aid" && hasFeat(s, "Cooperative Nature")
    ? [{ source: "Cooperative Nature", type: "circumstance", value: 4 }]
    : [];
}
export function explain(base: string, applied: Mod[], suppressed: Mod[] = []) {
  return [
    base,
    ...applied.map((m) => m.source + " " + plus(m.value) + " " + m.type),
    ...suppressed.map(
      (m) => m.source + " " + plus(m.value) + " (doesn’t stack)",
    ),
  ].join(" · ");
}
export function checkInfo(
  s: State,
  name: string,
  contextual: Mod[] = [],
  armor?: string,
) {
  if (name === "Unarmed attack") {
    const unarmed = strikes(s)
      .filter((a) => !a.weapon && !a.ranged)
      .sort((a, b) => b.attacks[0] - a.attacks[0])[0];
    return unarmed
      ? {
          total: unarmed.attacks[0],
          explanation: explain(
            unarmed.name + " · unarmed attack",
            unarmed.attackMods.applied,
            unarmed.attackMods.suppressed,
          ),
        }
      : {
          total: null,
          explanation:
            "Enter your unarmed attack modifier before the multiple attack penalty.",
        };
  }
  if (name === "Flat check")
    return { total: 0, explanation: "Roll an unmodified d20." };
  const key = (["AC", "Perception", ...saves] as const).find((x) => x === name);
  if (key) {
    const v = stats(s, key);
    const d = defenses(s).find((x) => x.name === key);
    const replacement =
      key === "Reflex" && armor
        ? reflexArmorOptions(s).find((option) => option.name === armor)
        : undefined;
    const delta = d && replacement ? replacement.value - d.ability : 0;
    const baseline = d
      ? (replacement?.name ?? d.attr) +
        " " +
        plus(replacement?.value ?? d.ability) +
        " · " +
        ranks[d.rank] +
        " " +
        plus(d.proficiency) +
        (d.adjustment ? " · Other " + plus(d.adjustment) : "")
      : "Baseline " + (v.base ?? "unknown");
    const item = includedItem(s, key);
    const mods = stack([
      ...v.applied,
      ...contextual.map((m) =>
        m.type === "item" && m.value > 0
          ? { ...m, value: Math.max(0, m.value - item) }
          : m,
      ),
    ]);
    return {
      total: v.base === null ? null : v.base + delta + mods.total,
      explanation: explain(baseline, mods.applied, [
        ...v.suppressed,
        ...mods.suppressed,
      ]),
    };
  }
  const v = skillCheck(s, name);
  if (!v || !s.progress)
    return {
      total: null,
      explanation:
        "Enter your total modifier. Confirm attributes and training in Build to calculate it.",
    };
  const ability = s.progress.attributes[v.attr],
    other = v.base - v.trained - ability;
  const mods = stack([...v.applied, ...contextual]);
  return {
    total: v.base + mods.total,
    explanation: explain(
      v.attr +
        " " +
        plus(ability) +
        " · " +
        ranks[v.rank] +
        " " +
        plus(v.trained) +
        (other ? " · Potency " + plus(other) : ""),
      mods.applied,
      [...v.suppressed, ...mods.suppressed],
    ),
  };
}
export function maneuverDefense(s: State, name: Maneuver) {
  const key = maneuverGuide(name).attackDC!;
  const extra =
    name === "Disarm" && active(s, "Gecko Potion")
      ? [{ source: "Gecko Potion", value: 1, type: "item" }]
      : [];
  const info = checkInfo(s, key, extra);
  return {
    dc: info.total === null ? null : 10 + info.total,
    explanation: info.explanation,
  };
}

// Traits for the original weapons predate the expanded catalog profiles.
const maneuverTraits: Record<string, string> = {
  "Light mace": "Shove",
  Mace: "Shove",
  Greatclub: "Shove",
  Maul: "Shove",
  Warhammer: "Shove",
  Sickle: "Trip",
  "Bo staff": "Trip",
  Guisarme: "Trip",
  Scythe: "Trip",
  Kukri: "Trip",
  Rapier: "Disarm",
  Ranseur: "Disarm",
  "Main-gauche": "Disarm",
  Flail: "Disarm Trip",
  "War flail": "Disarm Trip",
  Whip: "Disarm Trip",
};
export function maneuverWeapons(s: State, name: Maneuver) {
  return strikes(s).flatMap((w) => {
    const index = w.itemIndex;
    if (index === undefined || w.ranged || !heldItem(s.items[index])) return [];
    const traits =
      weaponProfile.get(w.key)?.traits ?? maneuverTraits[w.key] ?? "";
    if (!traits.replace("Ranged Trip", "").split(" ").includes(name)) return [];
    const modifiers = gripPenalty(s.items[index]);
    if (w.potency && !s.progress?.origin?.automaticBonus)
      modifiers.push({ source: w.name, type: "item", value: w.potency });
    return [
      { index, name: w.name, modifiers, agile: w.agile, reach: w.traits.reach },
    ];
  });
}

export function castingInfo(s: State, spell?: Spell, contextual: Mod[] = []) {
  const p = s.progress;
  if (!p) return;
  const value = casting(s.build.role, p, s.build.level, spell, s.spells);
  const { attr, source } = value;
  const base = penalties(s, attr, "Spell attacks");
  const atk = stack([...base.applied, ...base.suppressed, ...contextual]),
    dc = penalties(s, attr, "Spell DC");
  return {
    source,
    attr,
    attribute: p.attributes[attr],
    attack: value.spell + atk.total,
    counteract: value.spell + penalties(s, attr, "check").total,
    dc: value.dc + dc.total,
    attackText: explain(
      source +
        " · " +
        attr +
        " " +
        plus(p.attributes[attr]) +
        " · Proficiency " +
        plus(value.spell - p.attributes[attr]),
      atk.applied,
      atk.suppressed,
    ),
    dcText: explain(
      source + " · Base DC " + value.dc,
      dc.applied,
      dc.suppressed,
    ),
  };
}
const related = new Map([
  ["Escape", "Athletics"],
  ["Seek", "Perception"],
  ["Sense Motive", "Perception"],
  ["Aid", "Athletics"],
  ["Demoralize", "Intimidation"],
  ["Recall Knowledge", "Arcana"],
  ["Treat Wounds", "Medicine"],
  ["Repair", "Crafting"],
  ["Learn a Spell", "Arcana"],
  ["Search", "Perception"],
  ["Investigate", "Society"],
  ["Avoid Notice", "Stealth"],
]);
export function actionList(s: State) {
  const list = new Map<string, Activity>();
  const speed = stats(s, "Speed").total;
  for (const [name, note] of activities) {
    if (name === "Strike" && s.progress) continue;
    const [time, hint] = note.split(" · ");
    const cost =
      time === "Reaction"
        ? -1
        : time === "2 actions"
          ? 2
          : time === "1 action"
            ? 1
            : 0;
    list.set(name, {
      name,
      cost,
      hint:
        name === "Stride"
          ? speed === null
            ? "Move up to your Speed."
            : "Move up to " + speed + " feet."
          : name === "Demoralize"
            ? "Intimidation against Will DC. Success gives frightened 1, critical success 2. Track 10-minute immunity."
            : name === "Strike"
              ? "Roll against AC with your weapon modifier. Choose Review current level on Build for calculated Strikes."
              : name === "Aid"
                ? "Prepare to help, then roll before your ally. The usual DC is 15. On a success, your ally gains a +1 circumstance bonus."
                : hint,
      check: related.get(name),
      attack: name === "Escape" || name === "Strike",
    });
  }
  for (const [name, data] of extraActions) list.set(name, { name, ...data });
  if (s.turn?.delayed)
    list.set("Return from Delay", {
      name: "Return from Delay",
      cost: 0,
      hint: "At the end of another creature’s turn, resume your turn at the new initiative position.",
    });
  if (s.turn?.ready && s.turn.reaction)
    list.set("Readied action", {
      name: "Readied action",
      cost: -1,
      hint: s.turn.ready.action + " · " + s.turn.ready.trigger,
    });
  const grants = new Set([
    ...(s.progress?.feats.map((x) => x.label) ?? []),
    ...grantedFeats(s),
    ...mythicSelections(s),
  ]);
  for (const role of [s.build.role, s.progress?.origin?.dual?.role]) {
    if (!role) continue;
    if (role === "Sorcerer" && s.build.edition === "Remaster")
      for (const [name, hint] of sorcererBenefits)
        list.set(name, {
          name,
          hint,
          cost: 0,
          benefit: true,
          source: "https://2e.aonprd.com/Classes.aspx?ID=62",
        });
    for (let n = 1; n <= s.build.level; n++) {
      const line = classFeature(role, n) ?? "";
      for (const name of featureActions.keys())
        if (line.includes(name)) grants.add(name);
    }
  }
  const heritage = (s.progress ?? s.candidate)?.heritage;
  const record = heritage && localHeritages.get(heritage);
  if (heritage && record)
    list.set(heritage, {
      name: heritage,
      hint: record.note,
      cost: 0,
      benefit: true,
      source: "https://2e.aonprd.com/Heritages.aspx?ID=" + record.id,
    });
  if (s.progress?.heritage === "Ancient-Blooded Dwarf")
    grants.add("Call on Ancient Blood");
  if (s.progress?.heritage === "Poisonhide Tripkee") grants.add("Toxic Skin");
  if (grants.has("Spellstrike")) grants.add("Recharge Spellstrike");
  for (const [action, { parent }] of grantedActions)
    if (grants.has(parent)) grants.add(action);
  for (const name of grants) {
    const guide = featureActions.get(name);
    const feat = featActivity(s, name);
    if (guide) list.set(name, { ...feat, name, ...guide, benefit: false });
    else if (feat && !list.has(name)) list.set(name, feat);
    else if (!list.has(name))
      list.set(name, {
        name,
        cost: 0,
        chooseCost: true,
        hint: "Recorded feat · Check whether it grants an action or applies passively. Choose any costs and rolls.",
      });
  }
  if (hasFeat(s, "Quick Jump"))
    for (const label of ["High Jump", "Long Jump"]) {
      const jump = list.get(label);
      if (jump) {
        jump.cost = 1;
        jump.hint =
          "Quick Jump · No run-up required. " +
          (label === "High Jump" ? "Attempt a vertical Leap." : jumpDistance);
      }
    }
  for (const name of ["Final Surge", "Energy Breath", "Retaliation"]) {
    const item = doseAction(s, name);
    if (item)
      list.set(name, {
        name,
        cost: item.cost,
        hint: item.hint,
        ...(name === "Retaliation" ? { timing: "Automatic" as const } : {}),
      });
  }
  for (const e of s.effects) {
    if (
      e.sustainLimit &&
      e.until &&
      e.until < e.sustainLimit &&
      e.until <= s.time + 6
    ) {
      const name = "Sustain · " + e.label;
      list.set(name, {
        name,
        cost: 1,
        hint:
          "Continue " +
          e.label.replace(/^Sustaining /, "") +
          " through your next turn. Skipping this action ends the effect.",
        traits: ["Concentrate"],
      });
    }
  }
  if (
    s.effects.some(
      (e) => e.origin === "Terrifying Ammunition" && e.label === "Frightened",
    )
  )
    list.set("Calm down", {
      name: "Calm down",
      cost: 1,
      traits: ["Concentrate"],
      hint: "Allow frightened from Terrifying Ammunition to decrease again at turn end.",
    });
  for (const x of attached(s)) {
    list.set(x.name, {
      name: x.name,
      cost: x.cost,
      hint: [x.rule.trigger, x.rule.hint].filter(Boolean).join(" · "),
      timing: x.cost === 0 ? "Triggered free" : undefined,
    });
    list.set(x.remove, {
      name: x.remove,
      cost: 0,
      timing: "Exploration",
      hint: "Recover the talisman without activating it.",
    });
  }
  for (const snare of setSnares(s))
    list.set(snare.name, {
      name: snare.name,
      cost: 0,
      timing: "Automatic",
      hint: snare.rule.hint,
    });
  return [...list.values()].map((a) => ({ ...requirements(a.name), ...a }));
}

export function actionType(action: Activity) {
  if (action.benefit) return "Benefits";
  if (action.timing === "Triggered free") return "Free actions";
  if (action.timing) return action.timing;
  if (action.chooseCost) return "Variable";
  if (action.cost === -1) return "Reactions";
  if (action.cost === 0) return "Free actions";
  return action.cost === 1 ? "Single actions" : "Activities";
}

export function medicineDice(grade: Degree | undefined, dc: number) {
  const bonus = new Map([
    [20, 10],
    [30, 30],
    [40, 50],
  ]).get(dc);
  const add = bonus ? "+" + bonus : "";
  if (grade === "Critical success") return "4d8" + add;
  if (grade === "Success") return "2d8" + add;
  return "";
}

export function diverseLore(s: State, name: string, check: string) {
  if (
    name === "Recall Knowledge" &&
    check === "Esoteric Lore" &&
    hasFeat(s, "Diverse Lore")
  )
    return { source: "Diverse Lore", type: "untyped", value: -2 };
}

export const lockPrefix = "Lock · ";
export function lockProgress(
  s: State,
  name: string,
  needed: number,
  grade?: Degree,
) {
  const label = lockPrefix + name.trim();
  const lock = s.pools.find(
    (p) => p.label.toLowerCase() === label.toLowerCase(),
  );
  const conflict =
    !!lock &&
    (lock.recovery !== "Manual" ||
      s.spells.some((sp) => sp.cost === lock.label));
  const current = lock?.current ?? 0;
  const max = lock?.max ?? needed;
  const gain = grade === "Critical success" ? 2 : grade === "Success" ? 1 : 0;
  const next = Math.min(current + gain, max);
  const ops: Op[] = [];
  if (name.trim() && grade && !conflict) {
    if (!lock)
      ops.push({
        kind: "addPool",
        pool: { label, current: next, max, recovery: "Manual" },
      });
    else if (next > current)
      ops.push({ kind: "resource", label: lock.label, delta: next - current });
  }
  return { current, max, next, lock, conflict, ops };
}

export function escapeChecks(s: State) {
  const checks = ["Athletics", "Acrobatics", "Unarmed attack"];
  return checks.sort(
    (a, b) =>
      (checkInfo(s, b).total ?? -Infinity) -
      (checkInfo(s, a).total ?? -Infinity),
  );
}

export function escapeTargets(s: State) {
  type Removal = { kind: "condition" } & ReturnType<typeof effect>;
  const targets = new Map<
    string,
    { key: string; label: string; dc?: number; removes: Removal[] }
  >();
  for (const e of s.effects) {
    if (
      e.stageBound ||
      ![
        "Grabbed",
        "Restrained",
        "Immobilized",
        "Entangled",
        "Tangle Vine",
        "Snared",
        "Deadweight",
        "Engulfed",
      ].includes(e.label)
    )
      continue;
    const key = e.origin ? "source:" + e.origin : e.label;
    const target = targets.get(key) ?? {
      key,
      label: e.origin ?? e.label,
      dc: e.sourceDC,
      removes: [] as Removal[],
    };
    target.dc ??= e.sourceDC;
    target.removes.push({
      kind: "condition",
      ...effect(e.label, 0),
      origin: e.origin,
    });
    targets.set(key, target);
  }
  return [...targets.values()];
}

export function outcomeEffect(
  s: State,
  name: string,
  grade?: Degree,
  restraint?: string,
  sickeningSource?: string,
): ReturnType<typeof selfEffect> {
  const success = grade === "Success" || grade === "Critical success";
  if (grade === "Critical failure") {
    if (name === "Shove" || name === "Trip") return effect("Prone");
    if (name === "Disarm")
      return { ...effect("Off-guard", 1, 6), origin: "Disarm" };
  }
  if (name === "Bon Mot") {
    if (grade === "Critical failure")
      return {
        ...effect("Bon Mot", 1, 60),
        adjustment: {
          targets: ["Perception", "Will"],
          type: "status",
          amount: -2,
        },
      };
    if (success && active(s, "Bon Mot")) return effect("Bon Mot", 0);
  }
  if (
    name === "Delay Trap" &&
    grade === "Critical failure" &&
    !active(s, "Off-guard")
  )
    return effect("Off-guard", 1, 6);
  if (
    (name === "Retch" && success) ||
    (name === "Shake It Off" && grade && grade !== "Critical failure")
  ) {
    const old =
      sickeningSource === undefined
        ? active(s, "Sickened")
        : s.effects.find(
            (e) =>
              e.label === "Sickened" && (e.origin ?? "") === sickeningSource,
          );
    if (old)
      return {
        ...effect(
          old.label,
          Math.max(
            0,
            old.value -
              (name === "Shake It Off"
                ? grade === "Critical success"
                  ? 3
                  : success
                    ? 2
                    : 1
                : grade === "Critical success"
                  ? 2
                  : 1),
          ),
          old.until ? old.until - s.time : 0,
        ),
        adjustment: old.adjustment,
        origin: old.origin,
      };
  }
  if (name === "Escape" && success && restraint) {
    const selected = escapeTargets(s).find((x) => x.key === restraint)
      ?.removes[0];
    if (selected)
      return { ...effect(selected.label, 0), origin: selected.origin };
  }
  if (
    name === "Recover from persistent damage" &&
    success &&
    active(s, "Persistent Damage")
  )
    return effect("Persistent Damage", 0);
  if (name === "Recovery check" && grade) {
    const dying = active(s, "Dying");
    if (dying)
      return effect(
        "Dying",
        Math.max(
          0,
          dying.value +
            (success ? -1 : 1) * (grade.startsWith("Critical") ? 2 : 1),
        ),
      );
  }
}

export function selfEffect(
  s: State,
  name: string,
  rank?: number,
): Omit<Extract<Op, { kind: "condition" }>, "kind"> | undefined {
  if (rank) {
    switch (name.trim().toLowerCase()) {
      case "shield":
        return {
          ...effect("Shield spell", 5 * Math.ceil(rank / 2), 6),
          adjustment: { targets: ["AC"], amount: 1, type: "circumstance" },
        };
      case "heroism":
        if (rank < 3) return;
        return {
          ...effect("Heroism", 1, 600),
          adjustment: {
            targets: ["Attacks", "Perception", "Saves", "Skills"],
            amount: Math.floor(rank / 3),
            type: "status",
          },
        };
      case "haste":
        return effect("Haste", 1, 60);
      case "soothe":
        return effect("Soothed", 1, 60);
      case "gravity weapon":
        return effect("Gravity Weapon", 1, 60);
    }
    return spellSelfEffect(name, rank);
  }
  switch (name) {
    case "Reactive Shield":
    case "Raise a Shield": {
      const shield = heldShield(s);
      if (!shield) return;
      return {
        ...effect("Raised shield", 1, 6),
        adjustment: {
          targets: ["AC"],
          amount: (shield.stockId ?? shield.label) === "Buckler" ? 1 : 2,
          type: "circumstance",
        },
      };
    }
    case "Recharge Spellstrike":
      return effect("Spellstrike expended", 0);
    case "Scout":
      return {
        ...effect("Scouting"),
        adjustment: {
          targets: ["Initiative"],
          amount: 1,
          type: "circumstance",
        },
      };
    case "Avert Gaze":
      return effect("Averted gaze", 1, 6);
    case "Drop Prone":
      return effect("Prone");
    case "Raise Symbol":
      return {
        ...effect("Raised symbol", 1, 6),
        adjustment: { targets: ["Saves"], type: "circumstance", amount: 2 },
      };
    case "Shed Tail":
      return effect("Grabbed", 0);
    case "Hop Up":
    case "Kip Up":
    case "Stand":
      return effect("Prone", 0);
  }
}

export type Factor = 0 | 0.5 | 1 | 2;
export function damageFactor(
  defense: Defense,
  basic: boolean,
  grade?: Degree,
): Factor {
  if (!grade) return 1;
  const index = degrees.indexOf(grade);
  if (defense === "AC") return ([0, 0, 1, 2] as const)[index];
  return basic ? ([2, 1, 0.5, 0] as const)[index] : 1;
}

export function spellFactor(guide: SpellGuide, grade?: Degree): Factor {
  if (grade && guide.scaling) return guide.scaling[degrees.indexOf(grade)];
  return damageFactor(guide.defense, !!guide.basic, grade);
}

export function shieldHardness(s: State) {
  const shield = heldShield(s);
  return shield && durability(shield)?.hardness;
}
export { mitigation } from "./damage.ts";
export function incomingDamage(
  raw: number,
  factor: Factor,
  immune: boolean,
  weakness: number,
  resistance: number,
  block: number,
) {
  const scaled = raw > 0 ? scaleRoll(raw, factor) : 0;
  const mitigated =
    immune || !scaled ? 0 : Math.max(0, scaled + weakness - resistance);
  return { scaled, mitigated, final: Math.max(0, mitigated - block) };
}

export function resolveSave(
  defense: Defense,
  basic: boolean,
  grade?: Degree,
  benefit?: string,
  incapacitation = false,
  guide?: SpellGuide,
) {
  const save = defense !== "AC" && defense !== "None";
  const outcome =
    save && grade ? saveOutcome(grade, benefit, incapacitation) : grade;
  const base = guide
    ? spellFactor(guide, outcome)
    : damageFactor(defense, basic, outcome);
  // Greater defenses halve damage only for a rolled failure. A converted
  // critical failure uses the ordinary failure row, including any special scaling.
  const halve =
    save &&
    grade === "Failure" &&
    outcome === grade &&
    greaterSaveBenefit(benefit);
  const factor: Factor = halve && base === 1 ? 0.5 : base;
  return { outcome, factor };
}

export function incomingCheck(
  s: State,
  defense: Defense,
  traits: string,
  reaction: string,
  spell = false,
  armor?: string,
) {
  if (defense === "AC" || defense === "None" || s.build.edition !== "Remaster")
    return checkInfo(s, defense);
  return checkInfo(
    s,
    defense,
    saveModifiers(s, defense, traits, reaction, spell),
    armor,
  );
}
