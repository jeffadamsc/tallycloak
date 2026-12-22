import { activities, conditions } from "./play.ts";
import { callings, destinies, mythicFeats } from "./mythic.ts";
import { versatile, heritageNote, localHeritages } from "./heritages.ts";
import {
  ancestries,
  ancestryGates,
  classes,
  paths,
  backgrounds,
  ranks,
  extraFeats,
  skillFeats,
  generalFeats,
  generalLevel,
} from "./creation.ts";
import { unpricedEquipment } from "./core-equipment.ts";
import { coreFeats } from "./core-feats.ts";
import { stock } from "./gear.ts";
import { spellList } from "./spells.ts";
import { classFeature, sorcererBenefits } from "./features.ts";
import { entries, dedicationPrereqs } from "../domain/archetypes.ts";
import { moneyText } from "../domain/economy.ts";
import { optionsFor } from "./options.ts";
import type { DatabaseSync } from "node:sqlite";
export const notes = [
  {
    name: "Frightened",
    kind: "Condition",
    terms: "fear checks penalties",
    detail:
      "Subtract the value as a status penalty from checks and DCs. Normally lower it by one at the end of your turn. Next turn does this automatically in Remaster encounters.",
    page: "Player Core 444",
    path: "Conditions.aspx?ID=76",
    status: "Partial",
  },
  {
    name: "Off-guard",
    kind: "Condition",
    terms: "flat-footed armor class AC",
    detail:
      "Apply a −2 circumstance penalty to AC. Only toggle this for general exposure. Handle attacker-specific cases at the table.",
    page: "Player Core 445",
    path: "Conditions.aspx?ID=58",
    status: "Partial",
  },
  {
    name: "Temporary HP",
    kind: "Rule",
    terms: "hit points health damage healing",
    detail:
      "Deduct final damage from temporary HP first. Choose which temporary HP grant to keep when offered another one. Record expiration manually.",
    page: "Player Core 410",
    path: "Rules.aspx?ID=2321",
    status: "Partial",
  },
  {
    name: "Degree of success",
    kind: "Rule",
    terms: "critical roll check d20 DC saves skill",
    detail:
      "Compare the total to the DC. A margin of ten in either direction reaches a critical result. A natural 20 raises the outcome one step and a natural 1 lowers it one step.",
    page: "Player Core 401",
    path: "Rules.aspx?ID=2286",
    status: "Standard check",
  },
  {
    name: "Refocus",
    kind: "Activity",
    terms: "rest focus points time recovery",
    detail:
      "Confirm your character can perform the required activity. The standard ten-minute action restores one Focus Point. Handle additional recovery separately.",
    page: "Player Core · Refocus",
    path: "Actions.aspx?ID=2621",
    status: "Partial",
  },
  {
    name: "Cover",
    kind: "Rule",
    terms: "defense terrain AC",
    detail:
      "Ask the GM which degree of cover applies against a specific threat. Adjust situational bonuses at the table.",
    page: "Player Core 424",
    path: "Rules.aspx?ID=2372",
    status: "Manual",
  },
].map((n) => ({
  ...n,
  edition: "Remaster",
  version: "notes-1",
  url: "https://2e.aonprd.com/" + n.path,
}));
export type Note = (typeof notes)[number] & { level?: number; source?: string };
export type Results = {
  items: Note[];
  total: number;
  kinds: string[];
  sources: string[];
  page: number;
};
export function indexRecords() {
  const data: Note[] = [...notes];
  function add(
    name: string,
    kind: string,
    detail: string,
    level?: number,
    path = "Search.aspx?q=" + encodeURIComponent(name),
    status = "Selection",
    page = "Check rules",
  ) {
    data.push({
      name,
      kind,
      detail,
      level,
      path,
      status,
      page,
      url: "https://2e.aonprd.com/" + path,
      edition: "Remaster",
      version: "local-2",
      terms: (level === undefined ? "" : "level " + level + " ") + page,
    });
  }
  for (const [name, detail] of conditions) {
    if (!notes.some((x) => x.kind === "Condition" && x.name === name)) {
      const tracked = [
        "Clumsy",
        "Confused",
        "Deafened",
        "Drained",
        "Encumbered",
        "Enfeebled",
        "Fascinated",
        "Fatigued",
        "Grabbed",
        "Paralyzed",
        "Prone",
        "Restrained",
        "Sickened",
        "Stupefied",
        "Unconscious",
      ].includes(name);
      add(
        name,
        "Condition",
        detail,
        undefined,
        "Conditions.aspx",
        tracked ? "Partial" : "Manual",
        "Player Core · Conditions",
      );
    }
  }
  for (const [name, detail] of activities)
    add(
      name,
      "Activity",
      detail,
      undefined,
      "Search.aspx?q=" + encodeURIComponent(name),
      "Manual",
      "Actions",
    );
  for (const [role, c] of Object.entries(classes)) {
    const link = "Classes.aspx?ID=" + c.bookId;
    if (role === "Sorcerer")
      for (const [name, detail] of sorcererBenefits)
        add(name, "Class feature", detail, 1, link, "Reminder", "Sorcerer");
    add(
      role,
      "Class",
      c.hp +
        " HP per level · " +
        c.keys.join(" or ") +
        " · " +
        [...c.skills, c.extra + " + Int more skills"].join(", "),
      1,
      link,
      "Partial",
      role + " table",
    );
    for (const path of paths[role] ?? []) {
      const o = optionsFor(role, path);
      add(
        path,
        "Subclass",
        [
          role,
          c.sub,
          path === "Superstition" &&
            "Rage grants +2 status on saves against magic and heals when you gain Rage HP, once per 10 minutes. Accepting magic willingly keeps frightened at 1 or higher for its duration. Learning or casting a spell, or using a spellcasting item, breaks your anathema. Add Broken anathema until you spend a day re-centering. At level 9 choose arcane or divine plus occult or primal for spell resistance.",
          o.tradition,
          o.skills?.join(", "),
          o.focus,
          o.cantrip,
          o.feats?.join(", "),
        ]
          .filter(Boolean)
          .join(" · "),
        1,
        o.reference ?? link,
      );
    }
    for (const [name, min] of new Map([
      ...c.starter.map((x) => [x, 1] as [string, number]),
      ...(extraFeats[role] ?? []),
    ]))
      add(name, "Class feat", role + " · Level " + min, min);
    for (let i = 1; i <= 20; i++) {
      const feature = classFeature(role, i);
      if (feature)
        add(
          role + " · Level " + i,
          "Class feature",
          feature,
          i,
          link,
          "Reminder",
          role + " table",
        );
    }
  }
  for (const name of callings)
    add(
      name,
      "Mythic Calling",
      "Level 1 · grants Rewrite Fate",
      1,
      "MythicCallings.aspx",
    );
  for (const name of destinies)
    add(
      name,
      "Mythic destiny",
      "Level 12 · choose one",
      12,
      "MythicDestinies.aspx",
    );
  for (const [min, name, required] of mythicFeats)
    add(
      name,
      "Mythic feat",
      ["Level " + min, required].filter(Boolean).join(" · "),
      min,
    );
  add(
    "Rewrite Fate",
    "Activity",
    "Spend one Mythic Point to reroll a save or skill check using mythic proficiency.",
    1,
    "Rules.aspx?ID=3320",
  );
  for (const [name, id] of versatile)
    add(
      name,
      "Heritage",
      "Versatile · " + heritageNote(name),
      1,
      "Ancestries.aspx?ID=" + id,
    );
  for (const [name, a] of Object.entries(ancestries)) {
    add(
      name,
      "Ancestry",
      [
        name === "Awakened Animal" ? "6–10 HP by size" : a.hp + " HP",
        name === "Awakened Animal" ? "Speed by heritage" : a.speed + " ft",
        a.boosts.length ? a.boosts.join(" + ") + " + free" : "Two free boosts",
        a.flaw ? "Flaw " + a.flaw : "",
      ]
        .filter(Boolean)
        .join(" · "),
      1,
      a.id ? "Ancestries.aspx?ID=" + a.id : undefined,
    );
    for (const h of a.heritages) {
      const record = localHeritages.get(h);
      add(
        h,
        "Heritage",
        name + " heritage" + (record ? " · " + record.note : ""),
        1,
        record ? "Heritages.aspx?ID=" + record.id : undefined,
      );
    }
    for (const [feat, min] of new Map([
      ...a.feats.map((x) => [x, 1] as [string, number]),
      ...(ancestryGates[name] ?? []),
    ]))
      add(feat, "Ancestry feat", name + " · Level " + min, min);
  }
  for (const [name, b] of Object.entries(backgrounds))
    add(
      name,
      "Background",
      [
        b.boosts === 3
          ? "3 boosts including GM choice"
          : b.options.join(" or ") + (b.boosts === 1 ? "" : " + free"),
        [b.skill, ...(b.alternatives ?? [])].join(" or "),
        b.extra,
        b.lore ? b.lore + " Lore" : "",
        b.feat,
        b.note,
      ]
        .filter(Boolean)
        .join(" · "),
      1,
      b.id ? "Backgrounds.aspx?ID=" + b.id : undefined,
    );
  for (const [feat, [skill, rank, level]] of Object.entries(skillFeats))
    add(
      feat,
      "Skill feat",
      "Level " + level + " · " + ranks[rank] + " in " + skill,
      level,
    );
  for (const name of generalFeats)
    add(
      name,
      "General feat",
      "General feat · Level " + generalLevel(name),
      generalLevel(name),
    );
  for (const f of coreFeats)
    if (f.kind !== "Archetype")
      add(
        f.name,
        f.kind + " feat",
        [f.family.join(", "), "Level " + f.level, f.requires]
          .filter(Boolean)
          .join(" · "),
        f.level,
        "Feats.aspx?ID=" + f.id,
        "Partial",
      );
  for (const x of entries)
    add(
      x.label,
      "Archetype",
      x.path.role +
        " · Level " +
        x.level +
        " · " +
        (x.requires ?? dedicationPrereqs(x.path)),
      x.level,
      "Archetypes.aspx?ID=" + x.path.id,
      "Partial",
      x.path.role + " archetype",
    );
  for (const x of unpricedEquipment)
    add(
      x.name,
      "Special item",
      x.traits + " · GM access required",
      x.level,
      "Equipment.aspx?ID=" + x.id,
    );
  for (const x of stock)
    add(
      x.label,
      "Equipment",
      [
        x.category,
        "Level " + x.level,
        moneyText(x.price) + (x.pack > 1 ? " per " + x.pack : ""),
        "Bulk " + (x.bulk === 1 ? "L" : x.bulk / 10),
        x.detail,
      ]
        .filter(Boolean)
        .join(" · "),
      x.level,
      x.source,
      "Shop",
    );
  for (const x of spellList)
    add(
      x.label,
      "Spell",
      (x.rank ? "Rank " + x.rank : "Cantrip") +
        " · " +
        (x.focus ? "Focus" : x.traditions.join(", ")),
      x.rank,
    );
  return data;
}
export const records = indexRecords();

export class Catalog {
  db: DatabaseSync;
  allRecords = records;
  private readonly builtins: Note[];
  constructor(db: DatabaseSync, builtins = records) {
    this.db = db;
    this.builtins = builtins;
    db.exec(
      "CREATE VIRTUAL TABLE temp.search USING fts5(name,terms,detail,kind)",
    );
    this.refresh([]);
  }
  refresh(extra: Note[]) {
    this.allRecords = [...this.builtins, ...extra];
    const db = this.db;
    db.exec("DELETE FROM temp.search");
    const insert = db.prepare(
      "INSERT INTO search(rowid,name,terms,detail,kind) VALUES(?,?,?,?,?)",
    );
    this.allRecords.forEach((n, i) =>
      insert.run(i + 1, n.name, n.terms, n.detail, n.kind),
    );
  }
  browse(
    query: string,
    kind = "",
    page = 0,
    level?: number,
    source = "",
  ): Results {
    const words = query
      .toLowerCase()
      .match(/[\p{L}\d]+/gu)
      ?.slice(0, 12);
    const matches = words?.length
      ? this.db
          .prepare(
            "SELECT rowid FROM search WHERE search MATCH ? ORDER BY name=? COLLATE NOCASE DESC, bm25(search,8.0,1.0,1.0,1.0),rowid",
          )
          .all(words.map((w) => '"' + w + '"*').join(" AND "), query.trim())
          .map((r) => this.allRecords[Number(r.rowid) - 1])
      : this.allRecords;
    const all = matches.filter(
      (r) =>
        (!source || (r.source ?? "Built-in") === source) &&
        (!kind || r.kind === kind) &&
        (level === undefined || r.level === level),
    );
    const current = Math.min(
      Number.isSafeInteger(page) && page > 0 ? page : 0,
      Math.max(0, Math.ceil(all.length / 20) - 1),
    );
    return {
      items: all.slice(20 * current, 20 * current + 20),
      total: all.length,
      kinds: [...new Set(this.allRecords.map((r) => r.kind))].sort(),
      sources: [
        ...new Set(this.allRecords.map((r) => r.source ?? "Built-in")),
      ].sort(),
      page: current,
    };
  }
  search(query: string, kind = "") {
    return this.browse(query, kind).items;
  }
}
