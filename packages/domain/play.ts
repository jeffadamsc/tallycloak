import { requirements } from "../content/action-rules.ts";
import { active } from "./turn.ts";
import { ranks, skillKey } from "../content/creation.ts";
import { activities } from "../content/play.ts";
import { classFeature } from "../content/features.ts";
import {
  effect,
  extraActions,
  featureActions,
  saves,
  type Activity,
  type Defense,
  type SpellGuide,
} from "../content/guidance.ts";
import { casting } from "./builder.ts";
import { degrees, scaleRoll, type Degree } from "./dice.ts";
import { defenses, penalties, skillCheck, stats, stack } from "./engine.ts";
import { plus, type Op, type State, type Spell } from "./model.ts";
import { spellSource } from "./spells.ts";
import { sheetProfile } from "./profile.ts";

export const checks = (s: State) => [
  ...new Set([
    "Perception",
    ...saves,
    ...Object.keys(skillKey),
    ...Object.keys(s.progress?.skills ?? s.candidate?.skills ?? {}),
    "Flat check",
  ]),
];
type Mod = { source: string; value: number; type: string };
export function explain(base: string, applied: Mod[], suppressed: Mod[] = []) {
  return [
    base,
    ...applied.map((m) => m.source + " " + plus(m.value) + " " + m.type),
    ...suppressed.map(
      (m) => m.source + " " + plus(m.value) + " (doesn’t stack)",
    ),
  ].join(" · ");
}
export function checkInfo(s: State, name: string, contextual: Mod[] = []) {
  if (name === "Flat check")
    return { total: 0, explanation: "Roll an unmodified d20." };
  const key = (["AC", "Perception", ...saves] as const).find((x) => x === name);
  if (key) {
    const v = stats(s, key);
    const d = defenses(s).find((x) => x.name === key);
    const baseline = d
      ? d.attr +
        " " +
        plus(d.ability) +
        " · " +
        ranks[d.rank] +
        " " +
        plus(d.proficiency) +
        (d.adjustment ? " · Other " + plus(d.adjustment) : "")
      : "Baseline " + (v.base ?? "unknown");
    const mods = stack([...v.applied, ...contextual]);
    return {
      total: v.base === null ? null : v.base + mods.total,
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
  return {
    total: v.total,
    explanation: explain(
      v.attr +
        " " +
        plus(ability) +
        " · " +
        ranks[s.progress.skills[name] ?? 0] +
        " " +
        plus(v.trained) +
        (other ? " · Potency " + plus(other) : ""),
      v.applied,
      v.suppressed,
    ),
  };
}
export function castingInfo(s: State, spell?: Spell) {
  const caster = spell ? spellSource(s, spell) : s;
  const p = caster.progress;
  if (!p) return;
  const { role, level } = caster.build;
  const attr = role === "Magus" ? "Int" : p.key;
  const value = casting(role, p, level);
  const atk = penalties(s, attr, "Spell attacks"),
    dc = penalties(s, attr, "Spell DC");
  return {
    attack: value.spell + atk.total,
    dc: value.dc + dc.total,
    attackText: explain(
      role +
        " · " +
        attr +
        " " +
        plus(p.attributes[attr]) +
        " · Proficiency " +
        plus(value.spell - p.attributes[attr]),
      atk.applied,
      atk.suppressed,
    ),
    dcText: explain(role + " · Base DC " + value.dc, dc.applied, dc.suppressed),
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
              ? "Roll against AC with your weapon modifier. Set up leveling in Build for calculated Strikes."
              : name === "Aid"
                ? "Prepare to help before an ally’s check. The usual DC is 15. A success grants +1 circumstance."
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
  const grants = new Set(s.progress?.feats.map((x) => x.label) ?? []);
  for (const role of [s.build.role, s.progress?.origin?.dual?.role]) {
    if (!role) continue;
    for (let n = 1; n <= s.build.level; n++) {
      const line = classFeature(role, n) ?? "";
      for (const name of featureActions.keys())
        if (line.includes(name)) grants.add(name);
    }
  }
  if (s.progress?.heritage === "Ancient-Blooded Dwarf")
    grants.add("Call on Ancient Blood");
  if (grants.has("Spellstrike")) grants.add("Recharge Spellstrike");
  for (const name of grants) {
    const guide = featureActions.get(name);
    if (guide) list.set(name, { name, ...guide });
    else if (!list.has(name))
      list.set(name, {
        name,
        cost: 0,
        chooseCost: true,
        hint: "Recorded feat · Check whether it grants an action or applies passively. Choose any costs and rolls.",
      });
  }
  return [...list.values()].map((a) => ({ ...requirements(a.name), ...a }));
}

export function actionType(action: Activity) {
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

export function outcomeEffect(
  s: State,
  name: string,
  grade?: Degree,
  restraint?: string,
): ReturnType<typeof selfEffect> {
  const success = grade === "Success" || grade === "Critical success";
  if (grade === "Critical failure") {
    if (name === "Shove" || name === "Trip") return effect("Prone");
    if (name === "Disarm" && !active(s, "Off-guard"))
      return effect("Off-guard", 1, 6);
  }
  if (name === "Retch" && success) {
    const old = active(s, "Sickened");
    if (old)
      return {
        ...effect(
          old.label,
          Math.max(0, old.value - (grade === "Critical success" ? 2 : 1)),
          old.until ? old.until - s.time : 0,
        ),
        adjustment: old.adjustment,
      };
  }
  if (name === "Escape" && success && restraint && active(s, restraint))
    return effect(restraint, 0);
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
    return;
  }
  switch (name) {
    case "Raise a Shield": {
      const shield = s.items.find(
        (x) => x.category === "Shields" && x.equipped,
      );
      if (!shield) return;
      return {
        ...effect("Raised shield", 1, 6),
        adjustment: {
          targets: ["AC"],
          amount: shield.stockId === "Buckler" ? 1 : 2,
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
  const shield = s.items.find((x) => x.category === "Shields" && x.equipped);
  if (!shield || shield.material || shield.runes?.length) return;
  switch (shield.stockId ?? shield.label) {
    case "Wooden shield":
    case "Buckler":
      return 3;
    case "Steel shield":
    case "Tower shield":
      return 5;
  }
}
// Only suggest unambiguous entries. Qualifiers, exceptions and mixed damage require review.
export function mitigation(s: State, type: string, traits: string) {
  const p = sheetProfile(s);
  const entries = (value?: string) =>
    (value ?? "")
      .toLowerCase()
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean);
  const amount = (value?: string) =>
    Math.max(
      0,
      ...entries(value).map((x) => {
        const m = x.match(/^([a-z -]+?)\s+(\d{1,5})$/);
        return m && m[1] === type.trim().toLowerCase() ? Number(m[2]) : 0;
      }),
    );
  const keywords = [type.trim().toLowerCase(), ...entries(traits)];
  return {
    resistance: amount(p.resistances),
    weakness: amount(p.weaknesses),
    immune: entries(p.immunities).find((x) => keywords.includes(x)),
  };
}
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

export function saveBenefit(s: State, defense: Defense, traits: string) {
  const level = s.build.level;
  const has = (role: string, n: number) =>
    level >= n &&
    (s.build.role === role || s.progress?.origin?.dual?.role === role);
  if (s.build.edition !== "Remaster") return;
  if (defense === "AC" || defense === "None") return;
  if (defense === "Reflex" && has("Rogue", 13)) return "Greater Rogue Reflexes";
  if (defense === "Reflex" && has("Ranger", 15))
    return "Greater Natural Reflexes";
  if (
    s.progress?.heritage === "Death Warden Dwarf" &&
    /\b(void|undead)\b/i.test(traits)
  )
    return "Death Warden Dwarf";
  if (
    s.progress?.feats.some((f) => f.label === "Forlorn") &&
    /\bemotion\b/i.test(traits) &&
    !(has("Fighter", 3) && /\bfear\b/i.test(traits))
  )
    return "Forlorn";
  if (defense === "Will") {
    if (has("Fighter", 3) && /\bfear\b/i.test(traits)) return "Bravery";
    if (has("Rogue", 17)) return "Agile Mind";
    if (has("Cleric", 9)) return "Resolute Faith";
  }
  if (defense === "Reflex") {
    if (has("Ranger", 7)) return "Natural Reflexes";
    if (has("Rogue", 7)) return "Evasive Reflexes";
    if (has("Fighter", 15)) return "Tempered Reflexes";
  }
  if (defense === "Fortitude") {
    if (has("Ranger", 11)) return "Warden’s Endurance";
    if (has("Fighter", 9)) return "Battle Hardened";
  }
}
export function resolveSave(
  defense: Defense,
  basic: boolean,
  grade?: Degree,
  benefit?: string,
  incapacitation = false,
  guide?: SpellGuide,
) {
  const greater = benefit?.startsWith("Greater");
  const outcome =
    incapacitation && grade
      ? degrees[Math.min(3, degrees.indexOf(grade) + 1)]
      : benefit && grade === "Success"
        ? "Critical success"
        : greater && grade === "Critical failure"
          ? "Failure"
          : grade;
  const factor =
    greater && grade === "Failure"
      ? 0.5
      : guide
        ? spellFactor(guide, outcome)
        : damageFactor(defense, basic, outcome);
  return { outcome, factor };
}

export function incomingCheck(
  s: State,
  defense: Defense,
  traits: string,
  reaction: string,
) {
  if (defense === "AC" || defense === "None" || s.build.edition !== "Remaster")
    return checkInfo(s, defense);
  const contextual: Mod[] = [];
  if (active(s, "Averted gaze") && /\bvisual\b/i.test(traits))
    contextual.push({ source: "Averted gaze", type: "circumstance", value: 2 });
  if (active(s, "Soothed") && /\bmental\b/i.test(traits))
    contextual.push({ source: "Soothe", type: "status", value: 2 });
  if (
    s.progress?.feats.some((f) => f.label === "Forlorn") &&
    /\bemotion\b/i.test(traits)
  )
    contextual.push({ source: "Forlorn", type: "circumstance", value: 1 });
  if (
    reaction === "Call on Ancient Blood" &&
    s.progress?.heritage === "Ancient-Blooded Dwarf"
  )
    contextual.push({ source: reaction, type: "circumstance", value: 1 });
  return checkInfo(s, defense, contextual);
}
