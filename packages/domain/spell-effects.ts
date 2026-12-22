import { durability } from "./durability.ts";
import { carried } from "./economy.ts";
import { strikes } from "./strikes.ts";
import { castingInfo, selfEffect } from "./play.ts";
import { isAmp } from "../content/spell-grants.ts";
import { requiresSustain, spellDuration } from "../content/spell-durations.ts";
import { skillKey } from "../content/creation.ts";
import { activeDrink } from "./drinks.ts";
import {
  counteractConditions,
  effect,
  formStats,
  shardDamage,
  spellGuide,
  spellVariants,
  type Effect,
  type SpellGuide,
} from "../content/spell-guides.ts";
import type { Degree } from "./dice.ts";
import type { Op, Spell, State } from "./model.ts";
import { optionsFor } from "../content/options.ts";
import { currentMaxHP } from "./health.ts";
import { active } from "./turn.ts";
import { fullRefocus, fastRecovery, restHealing } from "./recovery.ts";
import { currentForm, frenzyHP } from "./spell-defense.ts";
import { spontaneous } from "./spells.ts";

export function apprenticeWeapons(s: State) {
  const weapons = strikes(s).filter((w) => w.weapon && !w.ranged && w.rank > 0);
  return weapons.map((w) =>
    weapons.some((other) => other !== w && other.name === w.name)
      ? { ...w, name: w.name + " · item " + ((w.itemIndex ?? 0) + 1) }
      : w,
  );
}
// A catalog lookup or a wand doesn't spend the caster's spell slot.
export function sorcererCast(s: State, spell?: Spell) {
  if (
    !spell?.cost ||
    !spell.rank ||
    s.build.role !== "Sorcerer" ||
    s.build.edition !== "Remaster"
  )
    return;
  const pool = s.pools.find((p) => p.label === spell.cost);
  const slot =
    pool?.recovery === "Daily" && / · (Rank |R)\d+$/.test(pool.label);
  const path = s.progress?.path ?? s.candidate?.path ?? "";
  const profile = optionsFor("Sorcerer", path);
  const focus =
    pool?.recovery === "Refocus" &&
    (profile.focus === spell.label ||
      (path === "Imperial" &&
        ["Extend Blood Magic", "Arcane Countermeasure"].includes(spell.label)));
  const gift = slot && Object.values(profile.known ?? {}).includes(spell.label);
  return { slot, bloodline: focus || gift ? path : undefined };
}
export function casterGuide(
  s: State,
  name: string,
  rank: number,
  actions = 2,
  variant?: string,
  spell?: Spell,
  shards?: number,
) {
  const guide = spellGuide(name, rank, actions, variant);
  if (!guide) return;
  const key = name.toLowerCase().trim();
  if (key === "force barrage" && shards) guide.damage = shardDamage(shards);
  if (key === "hand of the apprentice") {
    const options = apprenticeWeapons(s);
    const w = options.find((w) => w.name === variant) ?? options[0];
    const magic = castingInfo(
      s,
      s.spells.find((x) => x.label.toLowerCase() === key),
    );
    if (w && magic) {
      const base = w.components[0].amount.split(" ")[0];
      const mod =
        w.damageBase - w.abilityDamage + magic.attribute + w.damageMods.total;
      guide.damage = base + (mod ? (mod > 0 ? "+" : "") + mod : "");
      guide.type = w.damageType;
      guide.hint =
        "Hurl " +
        w.name +
        " using your spellcasting modifier for damage. Apply critical specialization on a critical hit.";
    }
  }
  const feat =
    key === "heal"
      ? "Healing Hands"
      : key === "harm"
        ? "Harming Hands"
        : undefined;
  if (feat && s.progress?.feats.some((f) => f.label === feat)) {
    if (guide.healing) guide.healing = guide.healing.replace("d8", "d10");
    if (guide.damage) guide.damage = guide.damage.replace("d8", "d10");
    guide.hint = feat + " · use d10s. " + guide.hint;
  }
  if (
    guide.type === "fire" &&
    guide.damage &&
    active(s, "Fiery Body") &&
    key !== "fiery body"
  ) {
    guide.damage = guide.damage.replace(
      /^(\d+)d/,
      (_, dice) => String(+dice + 1) + "d",
    );
    guide.hint = "Fiery Body adds one fire die. " + guide.hint;
  }
  if (
    key !== "hand of the apprentice" &&
    activeDrink(s, "Serene Mutagen") &&
    guide.damage
  ) {
    const dice = Array.from(guide.damage.matchAll(/(\d+)d\d+/gi)).reduce(
      (sum, m) => sum + Number(m[1]),
      0,
    );
    if (dice) {
      guide.damage += "-" + dice;
      guide.hint =
        "Serene Mutagen subtracts " + dice + " damage. " + guide.hint;
    }
  }
  const fusillade =
    key === "ignition" ? active(s, "Flaming Fusillade") : undefined;
  if (fusillade) guide.actions = 1;
  const potency = sorcererCast(s, spell)?.slot ? rank : 0;
  if (potency && (guide.damage || guide.healing)) {
    const manual =
      guide.type?.includes("+") || key === "hand of the apprentice";
    guide.hint +=
      " Sorcerous Potency grants +" +
      potency +
      " status to initial " +
      (guide.healing ? "healing" : "damage") +
      (manual
        ? ". Apply it once at the table before scaling."
        : " from this slot. Only the highest status bonus applies.");
    if (guide.healing) guide.healing += "+" + potency;
  }
  if (
    key !== "hand of the apprentice" &&
    guide.damage &&
    !guide.type?.includes("+")
  ) {
    const bonus = Math.max(
      potency,
      fusillade && fusillade.value >= 9 ? fusillade.value : 0,
      ...s.effects
        .filter(
          (e) =>
            e.adjustment?.targets.includes("damage") &&
            e.adjustment.type === "status",
        )
        .map((e) => e.adjustment!.amount),
    );
    if (bonus) {
      guide.damage += "+" + bonus;
      guide.hint += " Includes +" + bonus + " status to damage.";
    }
  }
  const has = (label: string) =>
    s.progress?.feats.some((x) => x.label === label);
  if (
    guide.defense !== "None" &&
    guide.defense !== "AC" &&
    has("Irresistible Magic")
  )
    guide.hint += " Lower the target’s status bonus against magic by 1.";
  if (key === "heal" && guide.damage && has("Panic the Dead")) {
    guide.effects = (g) =>
      g === "Failure"
        ? [effect("Frightened")]
        : g === "Critical failure"
          ? [effect("Frightened"), effect("Fleeing", 1, 6)]
          : [];
    guide.hint += " Panic the Dead affects even mindless undead.";
  }
  if (key === "heal" && guide.healing && actions < 3 && has("Communal Healing"))
    guide.hint +=
      " Choose another willing living creature in range to recover " +
      rank +
      " HP.";
  if (key === "harm" && guide.damage && has("Sap Life"))
    guide.hint +=
      " If living, gain " +
      rank +
      " HP once when Harm damages a living creature.";
  if ((key === "heal" || key === "harm") && actions === 3) {
    if (has("Directed Channel")) guide.hint += " You can use a 60-foot cone.";
    if (has("Selective Energy"))
      guide.hint += " You can exclude up to five creatures.";
  }
  if (guide.healing && has("Resurrectionist"))
    guide.hint +=
      " Healing a dying or revived target grants fast healing 5 for one minute or until unconscious.";
  return guide;
}
export function outcomeDamage(guide?: SpellGuide, grade?: Degree) {
  return guide?.damage ?? (grade ? guide?.damageByDegree?.[grade] : undefined);
}
export const cataclysmTypes = [
  "acid",
  "cold",
  "electricity",
  "fire",
  "bludgeoning",
];
export function cataclysmParts(position: string | undefined, values: number[]) {
  return cataclysmTypes.map((type, i) => ({
    type,
    amount: (values[i] ?? 0) * (i === 4 && position === "Swimming" ? 2 : 1),
  }));
}
export function spellBuff(
  s: State,
  name: string,
  rank: number,
  variant?: string,
) {
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  const guide = spellGuide(key, rank, 2, variant);
  if (guide?.defense !== "None" || guide.event) return;
  if (
    key === "medusa's wrath" &&
    rank >= 8 &&
    rank <= 10 &&
    (variant === "Hit" || variant === "Critical hit")
  ) {
    return {
      ...effect("Slowed", variant === "Hit" ? 1 : 2),
      origin: "Medusa's Wrath",
      sourceRank: rank,
      repeat: "Turn end" as const,
    };
  }
  if (key === "untamed form") {
    const shape = variant ?? "Pest Form";
    if (
      !spellVariants.get(key)?.includes(shape) ||
      !formStats(shape.toLowerCase(), rank)
    )
      return;
    return selfEffect(s, shape, rank);
  }
  const buff = selfEffect(s, name, rank);
  if (!buff) return;
  if (["thermal stasis", "vector screen", "traveling workshop"].includes(key))
    buff.seconds = spellDuration(key, rank, variant) ?? buff.seconds;
  if (key === "wish market")
    buff.adjustment = {
      targets: [
        "Perception",
        variant && spellVariants.get(key)?.includes(variant)
          ? variant
          : "Acrobatics",
      ],
      type: "status",
      amount: rank >= 7 ? 3 : rank >= 4 ? 2 : 1,
    };
  if (
    (key === "one with plants" || key === "one with stone") &&
    variant === "Transform"
  )
    buff.seconds = 28800;
  if (
    ["courageous anthem", "rallying anthem", "song of strength"].includes(key)
  ) {
    if (key === "rallying anthem") buff.sourceRank = rank;
    if (variant && spellVariants.get(key)?.includes(variant)) {
      const critical = variant.endsWith("critical success");
      if (variant.startsWith("Fortissimo") && buff.adjustment) {
        buff.value = critical ? 3 : 2;
        buff.adjustment.amount = buff.value;
      }
      if (variant.startsWith("Lingering")) buff.seconds = critical ? 24 : 18;
    }
  }
  if (key === "illusory creature" && variant === "Image Strike") return;
  if (key === "fiery body" && variant === "Contact") return;
  if (key === "sweet dream") {
    const skills = [
      ...new Set([
        ...Object.keys(skillKey),
        ...Object.keys(s.progress?.skills ?? {}),
      ]),
    ];
    const speed = variant === "Voyaging";
    const targets = speed
      ? ["Speed"]
      : skills.filter(
          (k) =>
            (skillKey[k] ?? "Int") === (variant === "Glamor" ? "Cha" : "Int"),
        );
    return {
      ...buff,
      adjustment: {
        targets,
        type: "status" as const,
        amount: speed ? 5 : Math.ceil(rank / 3),
      },
    };
  }
  if (key === "sure strike" && active(s, "Sure Strike immunity")) return;
  if (key === "resist energy") {
    const options = spellVariants.get(key)!;
    const type = variant && options.includes(variant) ? variant : options[0];
    return { ...buff, label: buff.label + " · " + type, value: rank };
  }
  return buff;
}
type Choice = {
  value: string;
  label: string;
  op: Op;
  dc?: number;
  rank?: number;
};
export function spellChoices(
  s: State,
  name: string,
  rank: number,
  canCounteract = true,
) {
  const options: Choice[] = [];
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  if (key === "mending") {
    s.items.forEach((item, index) => {
      const d = durability(item);
      const magical =
        item.runes?.length ||
        !!item.invested ||
        ["Wands", "Staves", "Scrolls"].includes(item.category ?? "");
      const limit = magical
        ? rank >= 3
          ? 10
          : -1
        : rank >= 3
          ? 20
          : rank === 2
            ? 10
            : 1;
      if (
        !d ||
        d.hp === 0 ||
        d.hp === d.max ||
        item.quantity !== 1 ||
        !carried(item) ||
        limit < 0 ||
        (item.bulk ?? 0) > limit
      )
        return;
      const delta = Math.min(rank * 5, d.max - d.hp);
      options.push({
        value: String(index),
        label:
          item.label +
          " · " +
          d.hp +
          " → " +
          (d.hp + delta) +
          " HP" +
          (item.bulk === undefined ? " · confirm Bulk" : ""),
        op: { kind: "itemHP", index, delta },
      });
    });
  }
  if (
    (key === "runic weapon" && rank >= 1) ||
    (key === "ghostly weapon" && rank >= 3)
  ) {
    const prefix = key === "runic weapon" ? "Runic Weapon" : "Ghostly Weapon";
    for (const item of s.items) {
      if (
        !item.quantity ||
        !item.equipped ||
        !["Weapons", "Staves"].includes(item.category ?? "")
      )
        continue;
      const label = prefix + " · " + item.label;
      if (
        label.length > 140 ||
        s.items.filter((x) => x.label === item.label).length > 1
      )
        continue;
      const current = active(s, label);
      const seconds = key === "runic weapon" ? 60 : 300;
      if (
        current &&
        (current.value > rank ||
          (current.value === rank &&
            (current.until ?? Infinity) >= s.time + seconds))
      )
        continue;
      options.push({
        value: item.label,
        label: item.label,
        op: { kind: "condition", ...effect(label, rank, seconds) },
      });
    }
  }
  if (key === "divine inspiration" && rank >= 8) {
    s.spells.forEach((sp, index) => {
      if (
        sp.prepared &&
        sp.spent &&
        sp.rank >= 1 &&
        sp.rank <= 6 &&
        sp.cost &&
        s.pools.some((p) => p.label === sp.cost && p.current < p.max)
      )
        options.push({
          value: "spell:" + index,
          label: sp.label + " · rank " + sp.rank + " · copy " + (index + 1),
          op: { kind: "restorePrepared", index },
        });
    });
    for (const pool of s.pools) {
      const match = pool.label.match(/^(.+) · Rank ([1-6])$/);
      if (
        match &&
        spontaneous(match[1]) &&
        pool.recovery === "Daily" &&
        pool.current < pool.max &&
        !s.spells.some((x) => x.prepared && x.cost === pool.label)
      )
        options.push({
          value: "slot:" + pool.label,
          label: pool.label,
          op: { kind: "resource", label: pool.label, delta: 1 },
        });
    }
  }
  if (key === "cleanse affliction" && rank >= 2)
    for (const a of s.afflictions ?? []) {
      if (a.stage > 1 && !a.cleansed)
        options.push({
          value: "reduce:" + a.label,
          label: a.label + " · reduce stage " + a.stage + " → " + (a.stage - 1),
          op: { kind: "cleanse", label: a.label },
        });
      if (canCounteract && rank >= (a.type === "Curse" ? 4 : 3))
        options.push({
          value: "cure:" + a.label,
          label: a.label + " · confirmed counteracted",
          op: { kind: "endAffliction", label: a.label },
        });
    }
  if (
    canCounteract &&
    rank >= 2 &&
    (key === "clear mind" ||
      key === "sound body" ||
      key === "sure footing" ||
      key === "symphony of the unfettered heart")
  ) {
    const eligible = counteractConditions(key, rank);
    for (const e of s.effects) {
      if (
        e.ritualLock ||
        !eligible.includes(e.label.toLowerCase()) ||
        (e.origin &&
          options.some(
            (x) =>
              x.op.kind === "counteractCondition" && x.op.origin === e.origin,
          ))
      )
        continue;
      const source = s.afflictions?.find((a) => a.label === e.origin);
      if (
        source &&
        (source.type !== "Poison" || key === "symphony of the unfettered heart")
      )
        continue;
      if (source) {
        if (!options.some((x) => x.value === "cure:" + source.label))
          options.push({
            value: "cure:" + source.label,
            label: source.label + " · confirmed counteracted",
            op: { kind: "endAffliction", label: source.label },
          });
      } else
        options.push({
          value: e.origin ? JSON.stringify([e.label, e.origin]) : e.label,
          label:
            e.label +
            (e.origin ? " · " + e.origin : "") +
            " · confirmed counteracted",
          dc: e.sourceDC,
          rank: e.sourceRank,
          op: {
            kind: "counteractCondition",
            spell: key,
            rank,
            label: e.label,
            ...(e.origin ? { origin: e.origin } : {}),
          },
        });
    }
  }
  return options;
}
export function spellTemp(name: string, rank: number, variant?: string) {
  const key = name.toLowerCase().trim();
  if (key === "contagious idea")
    return variant?.endsWith("Terrifying")
      ? 0
      : rank * (isAmp(variant) ? 2 : 1);
  if (key === "false vitality") return 10 + 3 * (rank - 2);
  if (key === "zealous conviction") return rank >= 9 ? 18 : 12;
  if (key === "hymn of healing") return 2 * rank;
  if (key === "moon frenzy") return frenzyHP(rank);
  if (key === "metamorphosis") return 40;
  return formStats(key, rank)?.hp ?? 0;
}
export function applySpell(
  s: State,
  name: string,
  rank: number,
  variant?: string,
  choice?: string,
  replaceTemp = false,
  caster = false,
): Op[] {
  const key = name.trim().replaceAll("’", "'").toLowerCase();
  const ops: Op[] = [];
  const buff = spellBuff(s, name, rank, variant);
  const condition = (x: Effect) => ops.push({ kind: "condition", ...x });
  if (buff) {
    if (caster && s.turn && requiresSustain(key, variant)) buff.sustain = true;
    if (key === "boost eidolon" || key === "reinforce eidolon") {
      const other =
        key === "boost eidolon" ? "Reinforce Eidolon" : "Boost Eidolon";
      if (active(s, other)) condition(effect(other, 0));
    }
    const old = buff.origin
      ? s.effects.find(
          (e) => e.origin === buff.origin && e.label === buff.label,
        )
      : active(s, buff.label);
    if (old && old.value > buff.value && key !== "enlarge") return [];
    const form = currentForm(s);
    const formKey = key === "untamed form" ? buff.label.toLowerCase() : key;
    if (form && form.key !== formKey && formStats(formKey, rank))
      condition(effect(form.label, 0));
    if (
      !old ||
      old.value < buff.value ||
      (old.value === buff.value &&
        old.until !== null &&
        (!buff.seconds || old.until < s.time + buff.seconds))
    )
      condition(buff);
    if (key === "athletic rush")
      condition({
        ...effect("Athletic Rush · Athletics", 1, 6),
        adjustment: { targets: ["Athletics"], type: "status", amount: 2 },
      });
    const hp = spellTemp(formKey, rank, variant);
    if (
      hp &&
      (hp > s.temp ||
        replaceTemp ||
        (s.tempSource === form?.label &&
          s.tempSource !== undefined &&
          form?.key !== formKey)) &&
      (hp !== s.temp || s.tempSource !== buff.label)
    )
      ops.push({ kind: "temp", amount: hp, source: buff.label });
  }
  if (key === "enlarge" && buff) {
    const damage = rank >= 4 && !(rank >= 6 && variant === "Large") ? 4 : 2;
    const existing = active(s, "Enlarge");
    if (
      !existing ||
      existing.value < damage ||
      (existing.value === damage &&
        existing.until !== null &&
        existing.until < s.time + 300)
    )
      condition(effect("Enlarge", damage, 300));
  }
  if (
    key === "restorative moment" &&
    rank >= 5 &&
    !active(s, "Restorative Moment immunity")
  ) {
    for (const old of s.effects) {
      if (
        !["Doomed", "Drained"].includes(old.label) ||
        old.ritualLock ||
        old.stageBound
      )
        continue;
      condition({
        ...effect(old.label, old.value - 1, old.until ? old.until - s.time : 0),
        origin: old.origin,
        adjustment: old.adjustment,
      });
    }
    condition(effect("Restorative Moment immunity", 1, 86400));
  }
  if (
    key === "life-giving form" &&
    variant === "Healing touch" &&
    rank >= 6 &&
    !active(s, "Life-Giving Form immunity")
  )
    condition(effect("Life-Giving Form immunity", 1, 60));
  if (key === "stabilize" && s.hp === 0 && active(s, "Dying"))
    condition(effect("Dying", 0));
  if (
    key === "moment of renewal" &&
    rank >= 8 &&
    !active(s, "Moment of Renewal immunity")
  ) {
    const drained = fastRecovery(s) ? 2 : 1;
    for (const [label, amount] of [
      ["Doomed", 1],
      ["Drained", drained],
      ["Fatigued", Infinity],
      ["Wounded", s.hp === currentMaxHP(s) ? Infinity : 0],
    ] as const) {
      for (const old of s.effects.filter(
        (x) =>
          x.label === label &&
          !x.ritualLock &&
          !x.stageBound &&
          !s.afflictions?.some((a) => a.label === x.origin),
      ))
        if (amount)
          condition({
            ...effect(
              old.label,
              Math.max(0, old.value - amount),
              old.until ? old.until - s.time : 0,
            ),
            adjustment: old.adjustment,
            origin: old.origin,
          });
    }
    const healing = restHealing(s);
    if (healing && s.hp < currentMaxHP(s, drained))
      ops.push({ kind: "heal", amount: 2 * healing, magical: true });
    condition(effect("Moment of Renewal immunity", 1, 86400));
  }
  if (key === "divine inspiration" && rank >= 8) {
    const focus = s.pools.find(
      (p) => p.recovery === "Refocus" && p.current < p.max,
    );
    if (focus)
      ops.push({
        kind: "resource",
        label: focus.label,
        delta: fullRefocus(s) ? focus.max - focus.current : 1,
      });
  }
  const selected =
    choice && spellChoices(s, name, rank).find((x) => x.value === choice);
  if (selected) ops.push(selected.op);
  return ops;
}

// A miss destroys an image without triggering an attack's ordinary failure
// effects. Reuse that attack's no-effect row, preserving the rolled result in the log.
export function mirrorAttack(s: State, grade?: Degree, die?: number) {
  const images = active(s, "Mirror Image");
  if (!images || images.value > 3 || !grade || grade === "Critical failure")
    return;
  const sides = images.value === 3 ? 4 : 6;
  const needsRoll = grade !== "Failure";
  const loses =
    grade === "Failure" || (!!die && die > sides / (images.value + 1));
  const loss: Op | undefined = loses
    ? {
        kind: "condition",
        label: images.label,
        value: images.value - 1,
        seconds: images.until ? images.until - s.time : 0,
      }
    : undefined;
  return {
    sides,
    needsRoll,
    loss,
    grade:
      needsRoll && !die
        ? undefined
        : !loses
          ? grade
          : grade === "Critical success"
            ? ("Success" as const)
            : ("Critical failure" as const),
  };
}
