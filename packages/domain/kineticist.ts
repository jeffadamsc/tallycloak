import { blastTypes, impulses } from "../content/impulses.ts";
import { weaponProfile } from "../content/core-weapons.ts";
import { proficiency, training } from "./builder.ts";
import { penalties } from "./engine.ts";
import { hasFeat, recordFeat } from "./feat-rules.ts";
import { kineticGate } from "./gates.ts";
import { heldItem } from "./grip.ts";
import type { Diff } from "./market.ts";
import { plus, type State, type Op } from "./model.ts";
import { currentForm } from "./spell-defense.ts";
import { active, spend, unavailable } from "./turn.ts";

type Use = Extract<Op, { kind: "kinetic" }>;
const blast = "Elemental Blast",
  channel = "Channel Elements",
  dismiss = "Dismiss kinetic aura",
  suppress = "Suppress Final Gate";
const basics: Record<string, number> = {
  [blast]: 1,
  [channel]: 1,
  [dismiss]: 1,
  [suppress]: 0,
  "Base Kinesis": 2,
  "Extract Element": 1,
  "Counter Element": -1,
  "Command Elemental": 2,
  "Purify Element": 2,
  "Fearsome Familiar": 3,
};
export function kineticLabel(name: string) {
  return impulses.has(name) || Object.hasOwn(basics, name);
}
export function effortlessChoices(s: State) {
  if (
    !s.turn ||
    s.turn.begun ||
    !hasFeat(s, "Effortless Impulse") ||
    active(s, "Used · Effortless Impulse")
  )
    return [];
  return s.effects
    .filter(
      (x) =>
        impulses.has(x.label) &&
        x.sustainLimit &&
        x.until &&
        x.until <= s.time + 6 &&
        x.until < x.sustainLimit,
    )
    .map((x) => x.label);
}
export function kineticChoices(s: State) {
  const gate = kineticGate(s);
  if (!gate) return [];
  return [
    blast,
    "Base Kinesis",
    ...(s.build.level >= 3 ? ["Extract Element"] : []),
    ...[
      "Command Elemental",
      "Counter Element",
      "Purify Element",
      "Fearsome Familiar",
    ].filter((x) => hasFeat(s, x)),
    ...gate.known,
  ];
}
export function auraMax(s: State) {
  return hasFeat(s, "Aura Shaping")
    ? 20 + (s.build.level >= 15 ? 5 : 0) + (s.build.level >= 20 ? 5 : 0)
    : 10;
}
export function damageTypes(s: State, element: string) {
  const extra: Record<string, string> = {
    Air: "cold",
    Earth: "poison",
    Fire: "cold",
    Metal: "electricity",
    Water: "acid",
    Wood: "poison",
  };
  return [
    ...blastTypes[element],
    ...(hasFeat(s, "Versatile Blasts") ? [extra[element]] : []),
  ];
}
export function impulseStats(s: State) {
  const p = s.progress!,
    n = s.build.level;
  const modifier =
    p.attributes.Con + proficiency(n, training("Kineticist", p, n, 5), p);
  const map = -5 * Math.min(2, s.turn?.attacks ?? 0);
  return {
    attack: modifier + penalties(s, "Con", "Impulse attacks").total + map,
    map,
    dc: 10 + modifier + penalties(s, "Con", "Class DC").total,
  };
}
export function endAura(s: State, diff: Diff) {
  if (!s.kineticAura) return;
  diff("Kinetic aura", s.kineticAura + " ft", "Inactive");
  delete s.kineticAura;
  if (s.turn) delete s.turn.finalGate;
  s.effects = s.effects.filter((e) => {
    if (!impulses.get(e.label)?.stance) return true;
    diff(e.label, "In stance", "Ended");
    return false;
  });
}
const sustained = new Set([
  4220, 4227, 4230, 4232, 4234, 4239, 4242, 4246, 4247, 4250, 4258, 4259, 4263,
  4265, 4275, 4278, 4288, 4291, 4300, 4303, 4310,
]);
const tenMinutes = new Set([4212, 4217, 4223, 4280, 4290, 4294]);
function trackImpulse(s: State, label: string, id: number, diff: Diff) {
  const duration = sustained.has(id)
    ? 12
    : tenMinutes.has(id)
      ? 600
      : id === 4218
        ? 300
        : 0;
  if (!duration) return;
  s.effects = s.effects.filter((e) => e.label !== label);
  s.effects.push({
    label,
    value: 1,
    until: s.time + duration,
    ...(sustained.has(id) ? { sustainLimit: s.time + 60 } : {}),
  });
  diff(
    label,
    "Inactive",
    sustained.has(id) ? "Sustain up to 1 minute" : duration / 60 + " min",
  );
}

export function kineticPlan(s: State, o: Use) {
  const gate = kineticGate(s);
  if (!gate) throw Error("Requires a kinetic gate.");
  const name = o.label,
    rule = impulses.get(name),
    level = s.build.level;
  const ending = name === dismiss || name === suppress;
  const opening = name === channel || o.channel;
  if (
    !ending &&
    name !== channel &&
    (!kineticChoices(s).includes(name) || (rule && rule.level > level))
  )
    throw Error("Choose a known impulse.");
  const element =
    o.element ??
    rule?.elements.find((e) => gate.elements.includes(e)) ??
    gate.elements[0];
  if (
    !gate.elements.includes(element) ||
    (rule && !rule.elements.includes(element))
  )
    throw Error("Choose a matching kinetic element.");
  const cost = o.cost ?? rule?.cost ?? basics[name];
  if (
    cost !== (rule?.cost ?? basics[name]) &&
    !(cost === 2 && (name === blast || name === "Body of Air"))
  )
    throw Error("Use the listed impulse cost.");
  const finalGate = s.turn?.finalGate && !s.turn.begun;
  if (name === suppress && !finalGate)
    throw Error("Only at the start of Final Gate.");
  if (opening && s.kineticAura && !finalGate)
    throw Error("Kinetic aura already active.");
  if (!opening && !s.kineticAura) throw Error("Channel Elements first.");
  if (
    opening &&
    name !== channel &&
    !(cost === 1 && (name === blast || rule?.stance))
  )
    throw Error("Channel with a one-action blast or stance.");
  const radius = o.radius ?? (opening ? 10 : (s.kineticAura ?? 10));
  if (
    o.radius !== undefined &&
    (radius > auraMax(s) ||
      (!opening && !rule?.stance) ||
      (radius !== 10 && !hasFeat(s, "Aura Shaping")))
  )
    throw Error(
      "Change radius with Aura Shaping when channeling or entering a stance.",
    );
  if (!ending && name !== channel) {
    const hands = s.items
      .filter(heldItem)
      .reduce(
        (n, item) =>
          n + (weaponProfile.get(item.stockId ?? item.label)?.twoHands ? 2 : 1),
        0,
      );
    if (hands >= 2 || active(s, "Restrained"))
      throw Error("An impulse needs a free hand.");
    if (currentForm(s)) throw Error("Cannot use impulses in a battle form.");
  }
  if (name === "Fearsome Familiar" && !s.familiar?.hp)
    throw Error("Requires your familiar.");
  if (rule?.overflow && s.turn?.overflow)
    throw Error("Only one Overflow impulse per round.");
  if (o.targets && name !== "Magnetic Pinions")
    throw Error("Choose multiple attacks only for Magnetic Pinions.");
  const charged = opening ? (finalGate ? 0 : 1) : cost;
  const action = opening ? channel : name;
  const issue =
    unavailable(s, charged, action) ||
    (opening && rule?.stance && unavailable(s, charged, name));
  if (issue) throw Error(issue);
  const stats = impulseStats(s);
  const attacks = rule?.attack || name === blast ? (o.targets ?? 1) : 0;
  const eligible =
    cost >= 2 && gate.has(element, "Impulse") && !s.turn?.impulseJunction;
  const bonus = eligible && o.junction !== false;
  let detail = attacks
    ? "Impulse attack " + plus(stats.attack)
    : "Impulse DC " + stats.dc;
  if (ending || name === channel) detail = "";
  const { Con, Str } = s.progress!.attributes;
  let attackRoll:
    | { attack: number; range?: number; damage: string; damageType: string }
    | undefined;
  if (name === blast) {
    const types = damageTypes(s, element),
      type = o.damageType ?? types[0];
    if (!types.includes(type))
      throw Error("Choose an available blast damage type.");
    const long = element === "Air" || element === "Fire";
    const die = long ? (bonus && type === "fire" ? 8 : 6) : 8;
    const add = (o.melee ? Str : 0) + (cost === 2 ? Con : 0);
    attackRoll = {
      attack: stats.attack,
      range: o.melee ? undefined : long ? 60 : 30,
      damage:
        1 + Math.floor((level - 1) / 4) + "d" + die + (add ? plus(add) : ""),
      damageType: type,
    };
    detail +=
      " · " +
      element +
      " · " +
      (o.melee ? "melee" : long ? "60 ft" : "30 ft") +
      " · " +
      (1 + Math.floor((level - 1) / 4)) +
      "d" +
      die +
      (add ? plus(add) : "") +
      " " +
      type;
  } else if (name === "Extract Element")
    detail += " · " + Math.ceil(level / 2) + "d4 basic Fortitude";
  const reminders: Record<string, string> = {
    Air: "Step or move up to half Speed before or after the impulse",
    Earth: "+1 circumstance to AC until your next turn",
    Water: "Move one eligible target 5 ft, or 10 ft in water",
    Metal:
      "Retaliate against adjacent attackers for " +
      Math.max(1, Math.floor(level / 2)) +
      " " +
      (o.retaliation ?? "piercing"),
    Fire: "Increase fire damage dice one step",
    Wood: level + " temporary HP until your next turn",
  };
  if (bonus && !(element === "Fire" && name === blast))
    detail += " · " + reminders[element];
  return {
    action,
    charged,
    opening,
    ending,
    radius,
    detail,
    attackRoll,
    attacks,
    element,
    eligible,
    bonus,
    cost,
  };
}
export function kineticAction(s: State, o: Use, diff: Diff) {
  const {
    action,
    charged,
    opening,
    ending,
    radius,
    detail,
    attacks,
    element,
    bonus,
  } = kineticPlan(s, o);
  const rule = impulses.get(o.label);
  spend(
    s,
    { kind: "activity", label: action, cost: charged, attacks, detail },
    diff,
  );
  if (ending) {
    endAura(s, diff);
    return action;
  }
  if (opening || rule?.stance) {
    diff("Kinetic aura", s.kineticAura ?? "Inactive", radius + " ft");
    s.kineticAura = radius;
    if (opening) {
      s.effects = s.effects.filter((e) => e.label !== "Body of Air");
      if (rule?.stance)
        recordFeat(s, { kind: "activity", label: o.label, cost: 1 }, diff);
    }
  }
  if (rule) trackImpulse(s, o.label, rule.id, diff);
  if (bonus) {
    if (s.turn) s.turn.impulseJunction = true;
    const label = element + " impulse junction";
    if (element === "Earth" || element === "Wood" || element === "Metal") {
      s.effects = s.effects.filter((e) => e.label !== label);
      s.effects.push({
        label,
        value: 1,
        until: s.time + 6,
        ...(element === "Earth"
          ? {
              adjustment: {
                targets: ["AC"],
                type: "circumstance" as const,
                amount: 1,
              },
            }
          : {}),
      });
      if (element === "Wood" && s.temp < s.build.level) {
        diff("Temporary HP", s.temp, s.build.level);
        s.temp = s.build.level;
        s.tempSource = label;
      }
    }
  }
  if (rule?.overflow) {
    if (s.turn) s.turn.overflow = true;
    endAura(s, diff);
  }
  return opening && action !== o.label ? action + " · " + o.label : action;
}

// Reflow keeps the original feat slot, so reconstructions and future level
// checks see the same replacement as the play sheet.
export function reflowOptions(s: State) {
  const gate = kineticGate(s);
  if (!gate || s.build.level < 11) return [];
  return s.progress!.feats.flatMap((f) => {
    const rule = impulses.get(f.label);
    if (!rule || rule.elements.length !== 1) return [];
    const choices = [...impulses]
      .filter(
        ([label, x]) =>
          x.elements.length === 1 &&
          x.elements[0] === rule.elements[0] &&
          x.level <= f.level &&
          !gate.known.includes(label),
      )
      .map(([label]) => label);
    return choices.length ? [{ name: f.label, choices }] : [];
  });
}
export function reflowMethods(
  s: State,
): Extract<Op, { kind: "reflow" }>["method"][] {
  if (s.build.level < 11 || !kineticGate(s)) return [];
  const methods: Extract<Op, { kind: "reflow" }>["method"][] = [];
  const remaining =
    (s.build.level >= 17 ? 2 : 1) -
    (active(s, "Used · Reflow Elements")?.value ?? 0);
  if (!s.turn && remaining > 0) methods.push("Daily preparations");
  if (!s.turn && hasFeat(s, "Rapid Reattunement"))
    methods.push("Rapid Reattunement");
  if (hasFeat(s, "Omnikinesis")) methods.push("Omnikinesis");
  return methods;
}
export function reflow(
  s: State,
  o: Extract<Op, { kind: "reflow" }>,
  diff: Diff,
) {
  if (
    !reflowMethods(s).includes(o.method) ||
    !reflowOptions(s)
      .find((x) => x.name === o.from)
      ?.choices.includes(o.to)
  )
    throw Error(
      "Replace an eligible single-element impulse with another available at its original level.",
    );
  const p = s.progress!;
  const feat = p.feats.find((f) => f.label === o.from)!;
  const entry =
    feat.level === 1
      ? p.origin
      : p.journal.find((j) => j.level === feat.level)?.selection;
  if (entry) {
    for (const slots of [entry.choices, entry.features]) {
      if (!slots) continue;
      const fields: Record<string, string | undefined> = slots;
      for (const name of Object.keys(fields))
        if (fields[name] === o.from) fields[name] = o.to;
    }
  }
  feat.label = o.to;
  if (o.method === "Daily preparations") {
    const used = active(s, "Used · Reflow Elements");
    if (used) used.value++;
    else
      s.effects.push({
        label: "Used · Reflow Elements",
        value: 1,
        until: null,
      });
  } else if (o.method === "Omnikinesis")
    spend(s, { kind: "activity", label: o.method, cost: 1 }, diff);
  diff(o.method, o.from, o.to);
}
