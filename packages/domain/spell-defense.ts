import { kineticGate } from "./gates.ts";
import { resistances } from "../content/impulses.ts";
import { curseValue, suppressDefense } from "./oracle.ts";
import { spellResistance } from "./instinct.ts";
import { formStats } from "../content/spell-guides.ts";
import type { State } from "./model.ts";
import { active } from "./turn.ts";
import { sheetProfile } from "./profile.ts";

// Keep temporary defenses out of editable profile data.
export function damageProfile(s: State) {
  const p = { ...sheetProfile(s) };
  if (s.build.edition !== "Remaster") return p;
  function add(
    key: "resistances" | "weaknesses" | "immunities",
    value: string,
  ) {
    p[key] = [p[key], value].filter(Boolean).join(", ");
  }
  if (s.kineticAura) {
    const gate = kineticGate(s);
    for (const element of gate?.elements ?? []) {
      if (gate?.has(element, "Elemental resistance"))
        for (const key of resistances[element]) {
          if (s.build.level >= 17) add("immunities", key + " effects");
          add("resistances", key + " " + s.build.level);
        }
    }
  }
  const raging = spellResistance(s);
  if (raging) add("resistances", "chosen tradition " + raging);
  for (const { label } of s.progress?.feats ?? []) {
    if (label === "Poison Resistance")
      add("resistances", "poison " + Math.floor(s.build.level / 2));
    if (label === "Sanguine Mastery")
      add("resistances", "bleed " + Math.floor(s.build.level / 2));
  }
  for (const p of s.persistent ?? []) {
    if (p.multiplier === 0.5) continue;
    if (p.origin === "Blood Vendetta" && p.label === "bleed")
      add("weaknesses", "piercing 1, slashing 1");
    if (
      p.origin === "Fungal Infestation" &&
      p.label === "poison" &&
      /^\d+d6$/.test(p.formula)
    ) {
      const n = (parseInt(p.formula) * (p.multiplier ?? 1)) / 2;
      add("weaknesses", "fire " + n + ", slashing " + n);
    }
  }
  for (const e of s.effects) {
    if (
      e.origin &&
      ["Seal Fate", "Leaden Steps", "Bestial Curse"].includes(e.origin) &&
      e.label.endsWith(" weakness")
    )
      add("weaknesses", e.label.split(" ")[0].toLowerCase() + " " + e.value);

    const key = e.label.toLowerCase(),
      rank = e.value;
    const energy = key.match(
      /^resist energy · (acid|cold|electricity|fire|sonic)$/,
    );
    if (key.startsWith("potion of resistance (") && e.drinkChoice)
      add("resistances", e.drinkChoice.toLowerCase() + " " + rank);
    if (energy)
      add(
        "resistances",
        energy[1] + " " + (rank >= 7 ? 15 : rank >= 4 ? 10 : 5),
      );
    switch (key) {
      case "thermal stasis":
        add("resistances", "cold " + 2 * rank + ", fire " + 2 * rank);
        break;
      case "ghostly shift":
        add("resistances", "all " + Math.ceil(rank / 2) + " (except force)");
        break;
      case "blood infusion":
        if (p.immunities)
          p.immunities = p.immunities
            .split(/[,;\n]/)
            .filter((entry) => !/^bleed( damage)?$/i.test(entry.trim()))
            .join(", ");
        break;
      case "rallying anthem":
        if (e.sourceRank && e.sourceRank >= 2)
          add("resistances", "physical " + Math.floor(e.sourceRank / 2));
        break;
      case "angel form":
        add("weaknesses", "unholy 10");
        break;
      case "daemon form":
        add("weaknesses", "holy 5");
        add("resistances", "poison 10");
        break;
      case "demon form":
        add("weaknesses", "holy 5, cold iron 5");
        break;
      case "devil form":
        add("weaknesses", "holy 5");
        add("resistances", "physical 5 (except silver), fire 10");
        break;
      case "sacred form":
        add("resistances", "physical " + (rank >= 8 ? 4 : 3));
        break;
      case "time shield potion":
        add("immunities", "all");
        break;
      case "armor of bones":
        add(
          "resistances",
          ["cold", "electricity", "fire", "piercing", "slashing"]
            .map((t) => t + " " + rank)
            .join(", "),
        );
        break;
      case "fire shield":
        add("resistances", "cold " + (5 + 5 * Math.floor((rank - 4) / 2)));
        break;
      case "life-giving form":
        add("resistances", "precision " + (rank - 1));
        add("weaknesses", "void " + (rank - 1));
        break;
      case "unusual anatomy":
        add(
          "resistances",
          "precision " + (10 + 5 * Math.floor((rank - 5) / 2)),
        );
        break;
      case "protector's sphere":
        add("resistances", "all " + (rank - 1));
        break;
      case "vapor form":
        add("resistances", "physical 8");
        add("immunities", "precision");
        break;
      case "unconscious":
      case "blinded":
        add("immunities", "visual");
        break;
      case "deafened":
        add("immunities", "auditory");
        break;
      case "aquatic combat":
        add("resistances", "acid 5, fire 5");
        break;
      case "oaken resilience": {
        const tier = Math.floor(rank / 2);
        add(
          "resistances",
          "piercing " + 2 * tier + ", bludgeoning " + 2 * tier,
        );
        add("weaknesses", "fire " + 3 * tier);
        break;
      }
      case "mountain resilience":
        if (rank >= 4)
          add(
            "resistances",
            "physical " +
              5 * (Math.floor(rank / 2) - 1) +
              " (except adamantine)",
          );
        break;
      case "energy aegis":
        add(
          "resistances",
          [
            "acid",
            "cold",
            "electricity",
            "fire",
            "force",
            "sonic",
            "vitality",
            "void",
          ]
            .map((x) => x + " " + (rank >= 9 ? 10 : 5))
            .join(", "),
        );
        break;
      case "flicker":
        if (rank >= 4)
          add(
            "resistances",
            "all " + (5 + 3 * Math.floor((rank - 4) / 2)) + " (except force)",
          );
        break;
      case "pest form":
        add("weaknesses", "physical 5");
        break;
      case "fiery body":
        add("immunities", "fire");
        add("weaknesses", "cold 5, water 5");
        add("resistances", "precision 10");
        break;
      case "moon frenzy":
        add("weaknesses", "silver " + frenzyHP(rank));
        break;
      case "frostbite":
        add("weaknesses", "bludgeoning " + rank);
        break;
    }
  }
  if (s.cursebound) {
    for (const [mystery, types] of [
      ["Battle", ["spells"]],
      ["Bones", ["void", "vitality"]],
      ["Tempest", ["electricity"]],
    ] as const) {
      const n = curseValue(s, mystery);
      if (n)
        for (const type of types)
          add(
            "weaknesses",
            type +
              " " +
              (n >= 3 ? s.build.level + (mystery === "Battle" ? 0 : 5) : 2),
          );
    }
    for (const key of ["immunities", "resistances"] as const)
      if (p[key])
        p[key] = p[key]
          .split(/[,;\n]/)
          .filter(
            (x) => !suppressDefense(s, x.trim().toLowerCase().split(/\s/)[0]),
          )
          .join(",");
  }
  return p;
}
export function frenzyHP(rank: number) {
  return rank >= 10 ? 20 : rank >= 6 ? 10 : 5;
}
export function currentForm(s: State) {
  if (s.build.edition !== "Remaster") return;
  for (let i = s.effects.length - 1; i >= 0; i--) {
    const { label, value } = s.effects[i];
    const key = label.toLowerCase();
    const form = formStats(key, value);
    if (form) return { key, label, ...form };
  }
}
export function mysticArmor(s: State) {
  const rank = active(s, "Mystic Armor")?.value;
  if (
    !rank ||
    s.build.edition !== "Remaster" ||
    s.items.some((x) => x.equipped && x.category === "Armor")
  )
    return;
  return {
    ac: rank >= 10 ? 3 : rank >= 6 ? 2 : 1,
    saves: rank >= 10 ? 3 : rank >= 8 ? 2 : rank >= 4 ? 1 : 0,
  };
}
