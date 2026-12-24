import { itemRules } from "../content/consumable-effects.ts";
import { durationText } from "../content/play.ts";
import { talismans } from "../content/talismans.ts";
import { snares } from "../content/snares.ts";
import { oils } from "../domain/oils.ts";
import { drinkProfile } from "../domain/drinks.ts";
import { attrName, skillKey } from "../content/creation.ts";
import type { DatabaseSync } from "node:sqlite";
import { healingDice, spellGuide, spellVariants } from "../content/guidance.ts";
import { spellList } from "../content/spells.ts";
import { stockByName, consumableGuide } from "../content/gear.ts";
import { thrownGuide } from "../domain/bombs.ts";
import { actionCost } from "../domain/turn.ts";
import {
  featActivity,
  featCosts,
  featDC,
  limitText,
} from "../domain/feat-rules.ts";
import { grantedActions } from "../content/feat-facts.ts";
import { Catalog, records, type Note } from "../content/catalog.ts";
import { traitReferences, identifyWith } from "../content/trait-reference.ts";
import { playerReferences } from "../content/player-reference.ts";
import { gmReferences } from "../content/gm-reference.ts";
import { degrees } from "../domain/dice.ts";
import { hazardGuide, traps, vehicles } from "../content/gm-core.ts";
import { rituals } from "../content/rituals.ts";
import { afflictionGuides, sourceFor } from "../content/affliction-guides.ts";
import {
  abilityRules,
  forms,
  animals,
  petDefaults,
  sheet,
} from "../domain/companions.ts";
import { blank } from "../importers/pathbuilder.ts";

// These records support search and citations in the API. Only playable data belongs in the browser bundle.
export const playReferences: Note[] = [];
function add(
  name: string,
  kind: string,
  path: string,
  detail: string,
  level?: number,
  book = "GM Core",
  status = "Manual",
) {
  playReferences.push({
    name,
    kind,
    path,
    detail,
    level,
    terms: book + " " + kind,
    page: book + " · " + name,
    url: "https://2e.aonprd.com/" + path,
    edition: "Remaster",
    version: "core-reference-1",
    status,
  });
}
for (const args of gmReferences) add(...args);

// These headings lead to existing play controls, not items for sale.
for (const [name, path, detail] of [
  [
    "Fist",
    "Weapons.aspx?ID=356",
    "Strikes · Unarmed melee attack · 1d4 bludgeoning · agile, finesse, nonlethal, unarmed. Use the damage and proficiency on your sheet for class upgrades.",
  ],
  [
    "Unarmored",
    "Armor.aspx?ID=38",
    "Build · Use unarmored proficiency and your full Dexterity modifier without armor. No armor bonus, check penalty or Speed penalty from this entry.",
  ],
  [
    "Alchemical Bomb",
    "Weapons.aspx?ID=431",
    "Equipment · Select the specific bomb to throw. Martial ranged weapon · 20-foot range increment. Apply the item’s direct and splash damage separately.",
  ],
])
  add(name, "Rule", path, detail, undefined, "Player Core", "Partial");
for (const [name, group, id, book, hint] of traitReferences) {
  const skill = identifyWith(name);
  const detail = [
    group,
    skill &&
      "Recall Knowledge · " +
        skill +
        " or an appropriate Lore. Confirm with the GM.",
    hint,
  ]
    .filter(Boolean)
    .join(" · ");
  add(name, "Trait", "Traits.aspx?ID=" + id, detail, undefined, book);
}
for (const [name, kind, path, detail, book] of playerReferences)
  add(name, kind, path, detail, undefined, book);
// Skill IDs are keyed explicitly so a change in builder ordering cannot change a citation.
const skills: [string, number, string][] = [
  [
    "Acrobatics",
    34,
    "Balance, Tumble Through. Training unlocks Maneuver in Flight and Squeeze.",
  ],
  [
    "Arcana",
    35,
    "Recall Knowledge about arcane topics. With training, Identify Magic, Learn a Spell or Decipher Writing.",
  ],
  [
    "Athletics",
    36,
    "Climb, Swim, Grapple, Trip, Shove and Reposition. With training, Disarm. Check the attack penalty for maneuvers.",
  ],
  [
    "Crafting",
    37,
    "Repair or Recall Knowledge. With training, Craft items and Identify Alchemy.",
  ],
  [
    "Deception",
    38,
    "Lie, Impersonate or Create a Diversion. With training, Feint against Perception DC.",
  ],
  [
    "Diplomacy",
    39,
    "Make an Impression against Will DC, Request a favor or Gather Information.",
  ],
  [
    "Intimidation",
    40,
    "Demoralize or Coerce against Will DC. Check language and temporary immunity.",
  ],
  [
    "Lore",
    41,
    "Use the relevant specialty to Recall Knowledge or, with training, Earn Income. Each specialty has its own proficiency.",
  ],
  [
    "Medicine",
    42,
    "Administer First Aid or Recall Knowledge. With training, Treat Disease, Treat Poison and Treat Wounds.",
  ],
  [
    "Nature",
    43,
    "Command an Animal or Recall Knowledge. With training, Identify Magic and Learn a Spell of the primal tradition.",
  ],
  [
    "Occultism",
    44,
    "Recall Knowledge about occult matters. With training, Identify Magic, Learn a Spell or Decipher Writing.",
  ],
  [
    "Performance",
    45,
    "Perform for an audience. With training, Earn Income. Check traits of the chosen performance.",
  ],
  [
    "Religion",
    46,
    "Recall Knowledge about faith or undead. With training, Identify Magic, Learn a Spell or Decipher Writing.",
  ],
  [
    "Society",
    47,
    "Recall Knowledge about culture and society or Subsist in settlements. Training unlocks Create Forgery and Decipher Writing.",
  ],
  [
    "Stealth",
    48,
    "Hide, Sneak or Conceal an Object against Perception DC. Check cover or concealment separately for each observer.",
  ],
  [
    "Survival",
    49,
    "Sense Direction or Subsist in the wild. With training, Cover Tracks or Track.",
  ],
  [
    "Thievery",
    50,
    "Palm an Object or Steal. With training, Disable a Device and Pick a Lock. Check required tools.",
  ],
];
for (const [name, id, uses] of skills)
  add(
    name,
    "Skill",
    "Skills.aspx?ID=" + id,
    "Overview → Checks · " +
      attrName[name === "Lore" ? "Int" : skillKey[name]] +
      " · " +
      uses,
    undefined,
    "Player Core",
    "Partial",
  );
for (const [name, t] of traps) {
  const effects = hazardGuide(name)!.effects;
  const labels = effects
    ? [
        ...new Set(
          degrees.flatMap((grade) => effects(grade).map((e) => e.label)),
        ),
      ].join(", ")
    : undefined;
  const check = t.dc
    ? t.defense + " DC " + t.dc
    : t.defense === "AC"
      ? "Attack against AC"
      : "Check the trigger";
  add(
    name,
    "Hazard",
    "Hazards.aspx?ID=" + t.id,
    [
      "Incoming effect",
      check,
      t.damage && t.damage + " " + t.type,
      labels,
      t.hint,
      t.disable && "Disable options · " + t.disable,
    ]
      .filter(Boolean)
      .join(" · "),
    t.level,
    "GM Core",
    "Partial",
  );
}
for (const [name, v] of vehicles) {
  const skills = Object.entries(v.piloting).map(
    ([k, n]) =>
      k + " " + n + (k === "Nature" && v.natureMax ? "–" + v.natureMax : ""),
  );
  add(
    name,
    "Vehicle",
    "Vehicles.aspx?ID=" + v.id,
    [
      "Activities → Vehicle",
      ...skills,
      "AC " + v.ac,
      v.hp + " HP",
      "Hardness " + v.hardness,
      "Collision " + v.damage + " DC " + v.collision,
      v.speed ? v.speed + " ft" : "Variable Speed",
    ].join(" · "),
    v.level,
    "GM Core",
    "Partial",
  );
}
for (const r of rituals)
  add(
    r.name,
    "Ritual",
    "Rituals.aspx?ID=" + r.id,
    [
      "Rituals",
      r.skills.join(" or "),
      r.count + " secondary casters",
      ...r.assists.map((list) => list.join(" or ")),
    ].join(" · "),
    r.rank,
    r.id >= 144 ? "Player Core 2" : "Player Core",
    "Partial",
  );
for (const f of afflictionGuides.values()) {
  const p = sourceFor(f);
  add(
    f.name,
    "Affliction",
    f.url.split("/").at(-1)!,
    [
      "Incoming effect",
      p.type,
      p.save + (p.dc ? " DC " + p.dc : ""),
      f.traits,
      p.virulent && "Virulent",
      f.stages.length + " stages",
    ]
      .filter(Boolean)
      .join(" · "),
    undefined,
    p.type === "Poison"
      ? f.id === 1684
        ? "Player Core"
        : "Player Core 2"
      : "GM Core",
    "Partial",
  );
}
for (const [name, entry] of forms)
  add(
    name,
    "Specific familiar",
    "Familiars.aspx?ID=" + entry.id + "&Specific=true",
    ["Companions", entry.cost + " abilities", entry.grants, entry.special].join(
      " · ",
    ),
    undefined,
    "Player Core 2",
    "Partial",
  );
for (const [name, r] of abilityRules) {
  const granted = [...forms]
    .filter(([, f]) => f.special.split(", ").includes(name))
    .map(([label]) => label);
  add(
    name,
    "Familiar ability",
    "Familiars.aspx?ID=" + r.id,
    [
      "Companions",
      r.master ? "Master ability" : "Familiar ability",
      ...granted,
    ].join(" · "),
    undefined,
    r.id >= 149 ? "Player Core 2" : "Player Core",
    "Selection",
  );
}
const base = blank();
for (const name of animals) {
  const pet = sheet(base, petDefaults(name));
  add(
    name,
    "Animal companion",
    pet.source!.split("/").at(-1)!,
    [pet.speed, "Support", pet.support].join(" · "),
    undefined,
    "Player Core",
    "Partial",
  );
}
// Compile reference rows once. Installed packs keep their own text and source,
// including a pack that reuses a built-in name.
const spells = new Map(spellList.map((s) => [s.label, s]));
function choices(costs: number[]) {
  return costs.join(" or ") + " actions";
}
function explain(note: Note): Note {
  const { name, kind } = note;
  const fields: (string | undefined | false)[] = [note.detail];
  let url = note.url;
  if (kind === "Spell") {
    const spell = spells.get(name)!;
    const rank = spell.minimum || spell.rank || 1;
    const g = spellGuide(name, rank)!;
    const variants = spellVariants.get(name.toLowerCase().replaceAll("’", "'"));
    url = g.source!;
    fields.push(
      spell.focus && (spell.rank ? "1 Focus Point" : "At will"),
      g.variable
        ? choices(g.variable)
        : actionCost(
            g.actions,
            g.minutes ? "Exploration" : undefined,
            g.minutes,
          ),
      variants && variants.join(" / "),
      g.variable && "Shown for " + actionCost(g.actions),
      variants && "Mode · " + variants[0],
      g.defense !== "None" && (g.basic ? "Basic " : "") + g.defense,
      g.damage && [g.damage, g.type].filter(Boolean).join(" "),
      g.healing && "Heal " + g.healing,
      g.hint,
      g.traits,
    );
  } else if (kind.endsWith(" feat") || kind === "Archetype") {
    const role = note.detail.split(" · ")[0];
    const feat = featActivity(
      { ...base, build: { ...base.build, role } },
      name,
    );
    if (!feat) return note;
    url = feat.source!;
    const variable = featCosts.get(name);
    fields.push(
      feat.benefit
        ? "Benefit"
        : variable
          ? choices(variable)
          : actionCost(feat.cost, feat.timing, feat.minutes),
      feat.frequency ? limitText(feat.frequency) : undefined,
      feat.check,
      featDC[name],
      feat.traits?.join(", "),
      ...[...grantedActions]
        .filter(([, a]) => a.parent === name)
        .map(([action, a]) => action + " · " + a.hint),
      feat.hint,
    );
  } else if (kind === "Equipment") {
    const stock = stockByName.get(name)!;
    const bomb = thrownGuide(name);
    const healing = healingDice(name);
    const guide = consumableGuide(name);
    const supply = itemRules.get(name),
      charm = talismans.get(name),
      oil = oils.get(name),
      trap = snares.get(name),
      drink = drinkProfile(name);
    const seconds =
      supply?.duration ?? charm?.seconds ?? oil?.seconds ?? drink?.seconds;
    const cost = charm?.cost ?? supply?.cost ?? stock.cost;
    fields.push(
      supply?.minutes
        ? durationText(supply.minutes * 60)
        : trap
          ? "Set in 1 minute"
          : supply?.ammo
            ? actionCost(supply.cost + 1) + " including Strike"
            : supply?.spellRank && !cost
              ? "Cast from scroll"
              : cost !== undefined && actionCost(cost),
      stock.daily ? stock.daily + " per day" : undefined,
      charm && "Affix to " + charm.slots.join(" or ").toLowerCase(),
      charm?.trigger,
      charm?.training && "Trained in " + charm.training,
      supply?.hint ??
        charm?.hint ??
        trap?.hint ??
        oil?.hint ??
        drink?.summary ??
        (!bomb && guide?.use),
      !!seconds && durationText(seconds),
      !!trap?.dc && trap.defense + " DC " + trap.dc,
      trap?.damage && trap.damage + " " + trap.type,
      supply?.save && !supply.poison && supply.save + " DC " + supply.dc,
      supply?.dice && [supply.dice, supply.type].filter(Boolean).join(" "),
      oil?.heal && "Heal " + oil.heal,
      healing && "Heal " + healing,
      bomb && bomb.label !== name && bomb.label,
      bomb && bomb.direct + " " + bomb.type + " + " + bomb.splash + " splash",
    );
  } else return note;
  return {
    ...note,
    url,
    path: url.replace("https://2e.aonprd.com/", ""),
    detail: fields.filter(Boolean).join(" · "),
  };
}
// Keep source-index spellings searchable without rewriting saved stock IDs,
// adding duplicate records or changing imported content pack search terms.
function indexTerms(note: Note): Note {
  let alias: string | undefined;
  if (note.kind === "Equipment") {
    if (note.name.startsWith("Meal (")) alias = "Meals";
    if (note.name.startsWith("Alacritous Horseshoes"))
      alias = "Alacritous Horsehoes";
  }
  if (note.kind === "Affliction") {
    if (note.name === "Coward's Roots") alias = "Cowards's Roots";
    if (note.name === "Sellsword's Folly") alias = "Sellswords's Folly";
  }
  return alias ? { ...note, terms: note.terms + " " + alias } : note;
}
export const builtins = [...records.map(explain), ...playReferences].map(
  indexTerms,
);
export class PlayerCatalog extends Catalog {
  constructor(db: DatabaseSync) {
    super(db, builtins);
  }
}
