import { ancestries, classes, paths, skillKey } from "../content/creation.ts";
import { featureActions, spellGuide } from "../content/guidance.ts";
import { classStarters } from "../content/npc-starters.ts";
import { describeLimits, spellLimits } from "../content/spell-limits.ts";
import { alchemyLimit, alchemyStock, brew } from "./alchemy.ts";
import { bombAttack, bombGuide } from "./bombs.ts";
import { allowedKeys, casting, createHero } from "./builder.ts";
import { splitFormula } from "./damage.ts";
import { skillCheck, stats } from "./engine.ts";
import {
  hasFeat,
  limitText,
  rageOption,
  temporaryGrant,
} from "./feat-rules.ts";
import { playSpells } from "./gm-grants.ts";
import { currentMaxHP } from "./health.ts";
import { kineticPlan } from "./kineticist.ts";
import { plus, type State } from "./model.ts";
import {
  buildArt,
  createNpc,
  maxNpcActions,
  npcSchema,
  type Npc,
  type NpcAction,
  type NpcRole,
} from "./npcs.ts";
import { nextLevel, propose, recommend, unique } from "./planner.ts";
import { actionList, castingInfo } from "./play.ts";
import type { Creation } from "./progression.ts";
import { damageProfile } from "./spell-defense.ts";
import { effectiveRank, learnGroup, suggestMagic } from "./spells.ts";
import { itemGrants, outfit, suggestions } from "./starting.ts";
import { strikes } from "./strikes.ts";
import { variantList } from "./variants.ts";
import { wildSpeeds } from "./wild.ts";

export type NpcBuild = Pick<Creation, "role"> &
  Partial<
    Pick<
      Creation,
      "ancestry" | "path" | "key" | "font" | "automaticBonus" | "withoutLevel"
    >
  >;

// Only build choices cross this boundary. Never read or save a roster entry.
function build(input: NpcBuild, level: number) {
  const { role, ancestry = "Human", key, automaticBonus, withoutLevel } = input;
  if (!Number.isInteger(level) || level < 1 || level > 20)
    throw Error("Choose a PC level from 1 to 20.");
  if (!Object.hasOwn(classes, role) || !Object.hasOwn(ancestries, ancestry))
    throw Error("Choose a supported class and ancestry.");
  const choices = paths[role] ?? [""];
  const path = input.path ?? choices[0];
  if (
    !choices.includes(path) ||
    (key && !allowedKeys(role, path).includes(key))
  )
    throw Error("Choose a valid class path and key attribute.");
  const origin = recommend({
    name: role,
    role,
    ancestry,
    key,
    path,
    font: input.font,
    automaticBonus,
    withoutLevel,
  });
  let s = createHero(origin);
  while (s.build.level < level) s = nextLevel(s, propose(s));
  s = outfit(s, {
    funds: "standard",
    purchases: suggestions(origin).map((item) => item.label),
  });
  for (const group of suggestMagic(s)) learnGroup(s, group, () => {});
  return s;
}

function cardRole(s: State): NpcRole {
  const { role } = s.build;
  const example =
    role === "Cleric"
      ? s.progress!.path === "Warpriest"
        ? "Warpriest"
        : "Cloistered cleric"
      : role;
  if (classStarters[example]) return classStarters[example].role;
  if (role === "Gunslinger") return "archer";
  if (role === "Guardian" || role === "Commander") return "guard";
  if (["Magus", "Runesmith", "Exemplar", "Kineticist"].includes(role))
    return "magical striker";
  return classes[role].slots ? "caster" : "specialist";
}

function strikeActions(s: State): NpcAction[] {
  const attacks = strikes(s);
  if (attacks.some((a) => a.canThrow))
    attacks.push(
      ...strikes(s, false, { thrown: true }).filter((a) => a.thrown),
    );
  return attacks.map((a) => {
    const [base, ...extra] = a.components;
    const thief =
      s.build.role === "Rogue" &&
      s.progress!.path === "Thief" &&
      a.finesse &&
      a.attr === "Dex" &&
      !a.ranged;
    return {
      name: a.name + (a.thrown ? " (thrown)" : ""),
      cost: 1,
      attack: a.attacks[0],
      damage: base.amount,
      damageType: base.type,
      agile: a.agile,
      dexterityAttack: a.attr === "Dex",
      strengthDamage: (!a.ranged || a.thrown) && !thief,
      weaponNonlethal: a.nonlethal,
      ammunition: !!a.ammo,
      ...(a.ammo && a.reload && { reload: a.reload }),
      ...(a.ranged ? { range: a.range } : { reach: a.traits.reach ? 10 : 5 }),
      traits: [
        "attack",
        !a.weapon && "unarmed",
        a.agile && "agile",
        a.finesse && "finesse",
        a.thrown && "thrown",
        a.nonlethal && "nonlethal",
        a.traits.sweep && "sweep",
        a.traits.versatile && "versatile " + a.traits.versatile.join("/"),
      ]
        .filter(Boolean)
        .join(", "),
      effect: [
        (a.ranged ? "Ranged" : "Melee") + " Strike",
        a.ammo && a.ammo + " · Reload " + a.reload,
        a.thrown && "Retrieve the weapon before reusing it.",
        ...extra.map((x) => "Add " + x.amount + " " + x.type),
        ...a.offGuard.map(
          (x) => "Against off-guard targets add " + x.amount + " " + x.type,
        ),
        a.criticalDice && a.criticalLabel + " " + a.criticalDice,
      ]
        .filter(Boolean)
        .join(" · "),
    };
  });
}

function actionCost(cost: number): NpcAction["cost"] {
  return cost === -1 ? "reaction" : (cost as 0 | 1 | 2 | 3);
}

function abilityActions(s: State): NpcAction[] {
  const actions: NpcAction[] = [];
  if (s.build.role === "Alchemist") {
    const fire = alchemyStock(s)
      .filter((x) => x.label.startsWith("Alchemist’s fire ("))
      .sort((a, b) => b.level - a.level)[0];
    const uses = alchemyLimit(s);
    brew(
      s,
      { kind: "alchemy", method: "Advanced", id: fire.label, quantity: uses },
      () => {},
    );
    const bomb = bombGuide(fire.label)!;
    const attack = bombAttack(s, bomb, true);
    actions.push({
      name: bomb.label,
      cost: actionCost(attack.cost),
      attack: attack.modifier!,
      damage: attack.direct,
      damageType: bomb.type,
      range: attack.range,
      uses,
      dexterityAttack: true,
      strengthDamage: false,
      ammunition: false,
      traits: "alchemical, attack, bomb, splash",
      effect:
        "Draw and throw. Resolve splash and persistent fire separately. Base splash " +
        bomb.splash +
        ".",
    });
  }
  if (s.build.role === "Kineticist") {
    const blast = kineticPlan(s, {
      kind: "kinetic",
      label: "Elemental Blast",
      channel: true,
    });
    actions.push({
      name: "Channel Elements · Elemental Blast",
      cost: actionCost(blast.charged),
      ...blast.attackRoll,
      impulse: true,
      traits: "impulse, attack",
      effect: "Requires a free hand. " + blast.detail,
    });
  }
  for (const a of actionList(s)) {
    if (
      a.benefit ||
      a.chooseCost ||
      a.minutes ||
      (a.timing && a.timing !== "Triggered free") ||
      (!a.source && !featureActions.has(a.name))
    )
      continue;
    actions.push({
      name: a.name,
      cost: actionCost(a.cost),
      ...(a.name === "Hunt Prey" && { hunterEdge: s.progress!.path }),
      ...(a.name === "Rage" && {
        rage: {
          damage: rageOption(s, a.name)?.amount ?? 2,
          hp: temporaryGrant(s, a.name)?.amount ?? 0,
        },
      }),
      ...(a.frequency === 86400 && { uses: 1 }),
      ...(a.traits?.length && { traits: a.traits.join(", ") }),
      ...((a.timing === "Triggered free" || a.cost === -1) && {
        trigger: (a.hint || "Check the trigger for " + a.name).slice(0, 500),
      }),
      effect: [
        a.frequency && limitText(a.frequency),
        a.timing !== "Triggered free" && a.hint,
      ]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 500),
    });
  }
  return actions;
}

function spellActions(s: State, manual: string[]) {
  const actions: NpcAction[] = [];
  for (const spell of playSpells(s)) {
    const rank = effectiveRank(s, spell);
    const name = spell.label + (spell.rank ? " · Rank " : " · Cantrip ") + rank;
    const guide = spellGuide(spell.label, rank);
    if (!guide || guide.minutes) {
      manual.push(
        name + (guide?.minutes ? " (" + guide.minutes + " min)" : ""),
      );
      continue;
    }
    const limits = spellLimits(spell.label.toLowerCase(), rank, guide.actions);
    const caster = castingInfo(s, spell)!;
    const pool = s.pools.find((x) => x.label === spell.cost);
    const split = splitFormula(guide.type, guide.damage);
    const damage =
      spell.label === "Disintegrate"
        ? 2 * rank + "d10"
        : (split?.[0].formula ?? guide.healing ?? guide.damage);
    const damageType = split?.[0].type ?? guide.type;
    const hint =
      spell.label === "Disintegrate"
        ? "Hit followed by a basic Fortitude save. A critical hit worsens the save by one degree. Check destruction separately."
        : guide.hint.replace(/ Expand the limits below[^.]*\./g, "");
    const area =
      limits.area && !hint.includes(limits.area) ? limits.area : undefined;
    const save =
      guide.defense === "AC" || guide.defense === "None"
        ? undefined
        : guide.defense;
    actions.push({
      name: spell.cost === "Divine font" ? name + " (font)" : name,
      spell: spell.label,
      rank,
      cost: actionCost(guide.actions),
      ...(guide.actions === -1 && {
        trigger: hint.slice(0, 500) || "Check the spell trigger.",
      }),
      traits: guide.traits,
      dc: caster.dc,
      ...(guide.defense === "AC" &&
        !guide.strikes && { attack: caster.attack }),
      ...(save && { save, basic: !!guide.basic }),
      ...(limits.feet !== undefined && { range: limits.feet }),
      area: !!limits.area,
      ...(guide.healing && { healing: true }),
      ...(damage && spell.label !== "Glimpse Weakness" && { damage }),
      ...(damageType && { damageType }),
      ...(split && { secondary: split[1] }),
      ...(spell.prepared
        ? { uses: 1 }
        : pool && { uses: pool.max, pool: pool.label }),
      effect: [
        spell.prepared && "Prepared",
        describeLimits({ ...limits, feet: undefined, area }),
        hint,
      ]
        .filter(Boolean)
        .join(" · ")
        .slice(0, 500),
    });
  }
  // Keep attacks, healing and saves available before filling the card with utility spells.
  const active = (a: NpcAction) =>
    Number(!!(a.damage || a.save || a.attack !== undefined));
  return actions.sort((a, b) => active(b) - active(a));
}

export function createClassNpc(
  input: NpcBuild,
  level: number,
  id: string,
): Npc {
  const s = build(input, level);
  const { role, ancestry } = s.build;
  const p = s.progress!;
  const profile = damageProfile(s);
  const speed = wildSpeeds(p);
  const manual: string[] = [];
  const spells = spellActions(s, manual);
  const strikes = strikeActions(s);
  const activities = abilityActions(s);
  for (const a of [...activities, ...spells]) {
    if (a.name === "Running Reload") {
      const i = strikes.findIndex((w) => w.reload === 1);
      if (i >= 0) a.reloadId = "build-" + i;
    }
    const ranged =
      a.name === "Hunted Shot" || /make a ranged Strike/i.test(a.effect);
    if (
      !ranged &&
      a.name !== "Reactive Strike" &&
      a.name !== "Flurry of Blows" &&
      !/make a melee Strike/i.test(a.effect)
    )
      continue;
    const strike = strikes.findIndex(
      (w) =>
        !!w.range === ranged &&
        (a.name !== "Hunted Shot" || (w.ammunition && !w.reload)) &&
        (a.name !== "Flurry of Blows" || w.traits?.includes("unarmed")),
    );
    if (strike >= 0 && a.attack === undefined) a.strikeId = "build-" + strike;
  }
  // Append reloads so existing action IDs keep their historical uses.
  const reloads: NpcAction[] = strikes.flatMap((w, i) =>
    w.reload
      ? [
          {
            name: "Reload · " + w.name,
            cost: w.reload as 1 | 2 | 3,
            reloadId: "build-" + i,
            traits: "manipulate",
            effect: "Reload the weapon before firing again.",
          },
        ]
      : [],
  );
  const actions = [...strikes, ...activities, ...spells, ...reloads];
  manual.push(...actions.splice(maxNpcActions).map((a) => a.name));
  const caster =
    s.spells.length &&
    castingInfo(s, classes[role].slots ? undefined : s.spells[0]);
  const ammo = s.items.find((x) => x.category === "Ammunition");
  const gear = s.items.map(
    (x) => x.label + (x.quantity > 1 ? " × " + x.quantity : ""),
  );
  const summary = [
    [
      "Level " + level,
      role,
      p.path,
      p.heritage,
      p.background,
      ...variantList(p.origin),
    ]
      .filter(Boolean)
      .join(" · "),
    Object.entries(p.attributes)
      .map(([key, value]) => key + " " + plus(value))
      .join(", ") +
      " · Class DC " +
      casting(role, p, level).classDC,
    profile.languages && "Languages · " + profile.languages,
    profile.specials,
    "Gear · " + gear.join(", ") + " · " + s.copper / 100 + " gp left",
    !input.automaticBonus &&
      level > 1 &&
      "Choose permanent items · " + itemGrants(level),
    "Feats · " + p.feats.map((x) => x.label).join(", "),
    ...s.pools
      .filter((x) => x.label !== "Hero Points")
      .map((x) => x.label + " × " + x.max),
    manual.length && "Resolve separately · " + manual.join(", "),
  ]
    .filter(Boolean)
    .join("\n");
  return npcSchema.parse({
    ...createNpc(cardRole(s), level, id, role),
    art: buildArt(
      role === "Cleric" && p.path === "Warpriest" ? p.path : role,
      ancestry,
    ),
    traits:
      profile.traits ??
      ancestry + (ancestry === "Leshy" ? ", plant" : ", humanoid"),
    size: profile.size,
    senses: profile.senses,
    immunities: profile.immunities ?? "",
    resistances: profile.resistances ?? "",
    weaknesses: profile.weaknesses ?? "",
    ac: stats(s, "AC").total,
    hp: currentMaxHP(s),
    fortitude: stats(s, "Fortitude").total,
    reflex: stats(s, "Reflex").total,
    will: stats(s, "Will").total,
    perception: stats(s, "Perception").total,
    speed: stats(s, "Speed").total,
    ...(speed.Fly && { flySpeed: speed.Fly }),
    ...(speed.Swim && { swimSpeed: speed.Swim }),
    ...(speed.Climb && { climbSpeed: speed.Climb }),
    ...(speed.Burrow && { burrowSpeed: speed.Burrow }),
    ...(ammo && { ammo: ammo.quantity }),
    ...(caster && { spellDC: caster.dc, spellAttack: caster.attack }),
    diehard: hasFeat(s, "Diehard"),
    toughness: hasFeat(s, "Toughness"),
    underwaterMarauder: hasFeat(s, "Underwater Marauder"),
    skills: unique([...Object.keys(skillKey), ...Object.keys(p.skills)]).map(
      (name) => ({
        name,
        modifier: skillCheck(s, name)!.total,
      }),
    ),
    goal: "Defend an ally or objective.",
    opening: spells.length
      ? "Check range and targets for " +
        spells[0].name +
        ". Keep " +
        actions[0].name +
        " ready."
      : "Move into position for a " + actions[0].name + " Strike.",
    notes: summary,
    actions: actions.map((a, i) => ({ ...a, id: "build-" + i })),
  });
}
