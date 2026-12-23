import { type ItemRule, itemOutcome } from "../content/consumable-effects.ts";

import { strikes } from "./strikes.ts";
import { type State, type Op } from "./model.ts";
import { type Degree } from "./dice.ts";
import { effectiveRank } from "./spells.ts";
import { playSpells } from "./gm-grants.ts";
import { casterGuide } from "./spell-effects.ts";
import { bombAttack } from "./bombs.ts";
import { hasFeat } from "./feat-rules.ts";
import { active } from "./health.ts";

export function ammunitionWeapons(s: State, rule: ItemRule) {
  return strikes(s).flatMap((attack, index) => {
    const ammo = attack.ammo;
    if (!ammo || !attack.ranged || attack.reloadLeft || !rule.ammo) return [];
    if (rule.ammo !== "Any" && !rule.ammo.split(" or ").includes(ammo))
      return [];
    const shock =
      rule.name === "Storm Arrow" &&
      attack.itemIndex !== undefined &&
      s.items[attack.itemIndex].runes?.includes("Shock");
    if (shock) {
      const copy = structuredClone(s);
      const x = copy.items[attack.itemIndex!];
      x.runes = x.runes?.filter((r) => r !== "Shock");
      attack = strikes(copy)[index];
    }
    return [{ attack, index, dc: shock ? 27 : rule.dc }];
  });
}
export function ammunitionSpells(s: State, rule: ItemRule) {
  if (!rule.ammo || !rule.spellRank) return [];
  return playSpells(s).flatMap((spell, index) => {
    const rank = effectiveRank(s, spell);
    if (rank > rule.spellRank!) return [];
    const guide = casterGuide(s, spell.label, rank);
    if (!guide || guide.actions < 1 || guide.actions > 2 || guide.minutes)
      return [];
    return [{ index, rank, spell, guide }];
  });
}
export function deliveryAttack(s: State, rule: ItemRule) {
  if (!rule.glue && rule.name !== "Oil") return;
  return bombAttack(s, {
    type: rule.glue ? "adhesive" : "spirit",
    label: rule.name,
    direct: "0",
    bonus: rule.glue?.bonus ?? 0,
    dc: rule.dc,
    splash: 0,
  });
}
export function itemCost(s: State, rule: ItemRule) {
  if (rule.poison?.traits.includes("injury") && hasFeat(s, "Poison Weapon"))
    return 1;
  return rule.cost + Number(!!rule.ammo);
}
export function glueResult(rule: ItemRule, hit: Degree) {
  if (!rule.glue || !hit.endsWith("uccess")) return;
  return (
    "−" +
    rule.glue.amount +
    " feet status to Speeds for 1 minute." +
    (hit === "Critical success"
      ? " Immobilized on solid ground or land safely and lose winged flight for 1 round."
      : "")
  );
}
export function injurySources(s: State, weapon: string) {
  return s.effects.filter(
    (e) => e.origin === weapon && e.label.startsWith("Poisoned · "),
  );
}
export function applySupply(s: State, rule: ItemRule, weapon?: string): Op[] {
  if (weapon && rule.poison?.traits.includes("injury")) {
    if (injurySources(s, weapon).length)
      throw Error("Use or remove the existing poison first.");
    if (
      !strikes(s).some(
        (a) => a.name === weapon && a.weapon && a.damageType !== "bludgeoning",
      )
    )
      throw Error("Select a piercing or slashing weapon.");
    return [
      {
        kind: "condition",
        label: "Poisoned · " + rule.name,
        origin: weapon,
        value: 1,
        seconds: 0,
        sourceDC: rule.dc,
      },
    ];
  }
  if (!rule.duration) return [];
  const old = active(s, rule.name);
  if (old?.until && old.until >= s.time + rule.duration) return [];
  return [
    { kind: "condition", label: rule.name, seconds: rule.duration, value: 1 },
  ];
}
export function poisonSpent(s: State, name: string, grade?: Degree): Op[] {
  if (!grade || grade === "Failure") return [];
  return injurySources(s, name).map((e) => ({
    kind: "condition",
    label: e.label,
    origin: e.origin,
    value: 0,
    seconds: 0,
  }));
}
export function supplyResult(rule: ItemRule, grade?: Degree, hit?: Degree) {
  const resolution = itemOutcome(rule, grade, hit);
  const stage = resolution?.stage;
  const details = stage
    ? [
        ...Object.entries(stage.effects).map(
          ([label, value]) => label + (value > 1 ? " " + value : ""),
        ),
        stage.speed ? "Speed " + stage.speed + " feet" : "",
        stage.note,
      ].filter(Boolean)
    : [];
  return { ...resolution, details };
}
