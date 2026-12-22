import { test } from "node:test";
import assert from "node:assert/strict";
import { Store } from "../packages/storage/store.ts";
import {
  PlayerCatalog,
  playReferences,
} from "../packages/storage/reference.ts";
import { records } from "../packages/content/catalog.ts";

test("Player references stay searchable after content pack refreshes without duplicating rows", () => {
  const db = new Store(":memory:");
  try {
    const c = new PlayerCatalog(db.db);
    for (const expected of [0, 1, 0]) {
      c.refresh(records.slice(0, expected));
      assert.equal(
        c.browse("").total,
        records.length + playReferences.length + expected,
      );
      assert.equal(c.browse("", "Hazard").total, 32);
      assert.equal(c.browse("", "Trait").total, 256);
      assert.match(
        c.search("Construct", "Trait")[0].detail,
        /Arcana or Crafting/,
      );
      assert.match(c.search("Ooze", "Trait")[0].detail, /Occultism/);
      assert.match(
        c.search("Incapacitation", "Trait")[0].detail,
        /twice.*rank/,
      );
      assert.match(c.search("Agile", "Trait")[0].detail, /−4.*−8/);
      assert.match(c.search("Virulent", "Trait")[0].detail, /two consecutive/);
      assert.match(c.search("Finisher", "Trait")[0].detail, /attack/);
      assert.equal(c.browse("", "Class kit").total, 16);
      assert.equal(c.browse("", "Companion advancement").total, 2);
      assert.equal(c.browse("", "Companion specialization").total, 6);
      assert.equal(c.browse("", "Arcane thesis").total, 5);
      assert.equal(c.browse("", "Animal rental").total, 10);
      assert.equal(c.browse("", "Skill").total, 17);
      assert.match(
        c.search("Fighter", "Class kit")[0].detail,
        /5 gp 8 sp.*scale mail/i,
      );
      assert.match(
        c.search("Warpony", "Animal rental")[0].detail,
        /8 sp.*24 gp/,
      );
      assert.match(
        c.search("Wrecker", "Companion specialization")[0].detail,
        /Hardness/,
      );
      assert.match(
        c.search("Spell Substitution", "Arcane thesis")[0].detail,
        /10 minutes/,
      );
      assert.match(
        c.search("Arcana", "Skill")[0].detail,
        /Intelligence.*Identify Magic/,
      );
      assert.match(
        c.search("Lore", "Skill").find((n) => n.name === "Lore")!.url,
        /ID=41$/,
      );
      assert.equal(c.browse("", "Ritual").total, 32);
      assert.equal(c.browse("", "Animal companion").total, 16);
      assert.equal(c.browse("", "Familiar ability").total, 59);
      assert.equal(c.browse("", "Relic gift").total, 72);
      assert.equal(c.browse("", "Item curse").total, 7);
      assert.equal(c.browse("", "Vehicle").total, 23);
      assert.equal(c.browse("", "Deity").total, 22);
      assert.equal(c.browse("", "Domain").total, 37);
      assert.equal(c.browse("", "Witch lesson").total, 10);
      assert.equal(c.browse("", "Language").total, 34);
      assert.match(c.search("Desna", "Deity")[0].detail, /starknife/);
      assert.match(
        c.search("Lesson of Life", "Witch lesson")[0].detail,
        /spirit link/,
      );
      assert.match(c.search("Sun", "Domain")[0].detail, /Dazzling Flash/);
      assert.match(
        c.search("Airship", "Vehicle")[0].detail,
        /Piloting Lore 30/,
      );
      assert.match(
        c
          .search("Frightened", "Hazard")
          .map((x) => x.name)
          .join(" "),
        /Ghostly Choir/,
      );
      assert.match(
        c.search("Fireball Rune", "Hazard")[0].detail,
        /Reflex DC 22/,
      );
      assert.match(c.search("Ravenous", "Item curse")[0].detail, /food/);
    }
    for (const r of playReferences) {
      assert.ok(
        r.name.length && r.detail.length > 15 && r.page.length > 2,
        r.name,
      );
      if (r.kind === "Animal rental") {
        assert.equal(r.url, "https://2e.aonprd.com/Animals.aspx");
        continue;
      }
      assert.match(r.url, /^https:\/\/2e.aonprd.com\/\w+.aspx\?ID=\d+/, r.name);
    }
  } finally {
    db.close();
  }
});

test("Reference exposes action costs, checks, damage, charges and direct rule links without treating custom content as built-in", () => {
  const db = new Store(":memory:");
  try {
    const c = new PlayerCatalog(db.db);
    const custom = {
      ...records.find((x) => x.name === "Fireball" && x.kind === "Spell")!,
      source: "My table",
      detail: "My custom rules",
    };
    c.refresh([custom]);
    const fireball = c.search("fireball", "Spell");
    assert.equal(
      fireball.find((x) => x.source === "My table")?.detail,
      "My custom rules",
    );
    const builtin = fireball.find((x) => x.name === "Fireball" && !x.source)!;
    assert.match(builtin.detail, /2 actions.*basic Reflex.*6d6 fire/i);
    assert.match(builtin.url, /Spells.aspx\?ID=1530/);
    assert.match(
      c.search("Bon Mot", "Skill feat")[0].detail,
      /1 action.*Diplomacy.*Will DC/,
    );
    assert.match(
      c.search("Furious Sprint", "Class feat")[0].detail,
      /2 or 3 actions/,
    );
    assert.match(
      c.search("Orc Ferocity", "Ancestry feat")[0].detail,
      /Reaction.*Once per day/,
    );
    assert.match(c.search("Air Bubble", "Spell")[0].detail, /Reaction/);
    assert.match(c.search("Alarm", "Spell")[0].detail, /10 min/);
    assert.match(
      c.search("Healing potion (minor)", "Equipment")[0].detail,
      /1d8/,
    );
    assert.match(
      c
        .search("Blasting stone", "Equipment")
        .find((x) => x.name === "Thunderstone (lesser)")!.detail,
      /1d4 sonic.*1 splash/,
    );
    for (const note of c.allRecords) {
      if (note.source) continue;
      assert.doesNotMatch(note.detail, /\b(undefined|NaN|null)\b/, note.name);
      if (note.kind === "Spell")
        assert.match(note.url, /Spells.aspx\?ID=\d+/, note.name);
    }
  } finally {
    db.close();
  }
});

test("Every built-in player reference is reachable through the kind filter and pagination", () => {
  const db = new Store(":memory:");
  try {
    const c = new PlayerCatalog(db.db);
    const byKind = new Map<string, typeof c.allRecords>();
    for (const row of c.allRecords) {
      const group = byKind.get(row.kind) ?? [];
      group.push(row);
      byKind.set(row.kind, group);
    }
    assert.equal(c.browse("").total, c.allRecords.length);
    assert.equal(c.allRecords.length, 6942);
    for (const name of ["Staff of Air", "Blood Magic", "Sorcerous Potency"])
      assert.ok(
        c.search(name).some((entry) => entry.name === name),
        name,
      );
    for (const [kind, rows] of byKind) {
      const listed = [];
      for (let page = 0; listed.length < rows.length; page++) {
        const result = c.browse("", kind, page);
        assert.equal(result.page, page);
        assert.ok(result.items.length > 0);
        listed.push(...result.items);
      }
      assert.deepEqual(listed, rows, kind);
    }
  } finally {
    db.close();
  }
});

test("Affliction references distinguish spell venom from purchased poison and GM profiles", () => {
  const profiles = playReferences.filter((r) => r.kind === "Affliction");
  assert.equal(profiles.length, 60);
  for (const entry of profiles) {
    const source = entry.path.startsWith("Spells.aspx")
      ? "Player Core"
      : entry.path.startsWith("Equipment.aspx")
        ? "Player Core 2"
        : "GM Core";
    assert.equal(entry.page, source + " · " + entry.name, entry.name);
  }
});
test("Core index names resolve to working base rules, equipment families and afflictions after refresh", () => {
  const db = new Store(":memory:");
  try {
    const c = new PlayerCatalog(db.db);
    c.refresh([]);
    for (const [name, path] of [
      ["Fist", "Weapons.aspx?ID=356"],
      ["Unarmored", "Armor.aspx?ID=38"],
      ["Alchemical Bomb", "Weapons.aspx?ID=431"],
    ]) {
      const [row] = c.search(name);
      assert.equal(row.name, name);
      assert.equal(row.kind, "Rule");
      assert.equal(row.path, path);
      assert.equal(row.status, "Partial");
    }
    const terms = [
      ["Meals", "Meal ("],
      ["Blasting Stone", "Thunderstone ("],
      ["Dragonhide", "Dragonhide"],
      ["Adamantine", "Adamantine"],
      ["Alacritous Horsehoes", "Alacritous Horseshoes"],
      ["Armor Potency", "Armor potency"],
      ["Cold Iron", "Cold Iron"],
      ["Dawnsilver", "Dawnsilver"],
      ["Duskwood", "Duskwood"],
      ["Magic Scroll", "1st-rank Scroll"],
      ["Magic Wand", "Magic wand"],
      ["Orichalcum", "Orichalcum"],
      ["Silver", "Silver"],
      ["Weapon Potency", "Weapon potency"],
    ];
    for (const [query, prefix] of terms)
      assert.ok(
        c
          .search(query, "Equipment")
          .some((row) =>
            row.name.toLowerCase().startsWith(prefix.toLowerCase()),
          ),
        query,
      );
    assert.equal(
      c.search("Cowards's Roots", "Affliction")[0]?.name,
      "Coward's Roots",
    );
    assert.equal(
      c.search("Sellswords's Folly", "Affliction")[0]?.name,
      "Sellsword's Folly",
    );
  } finally {
    db.close();
  }
});
