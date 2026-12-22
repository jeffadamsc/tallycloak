import assert from "node:assert/strict";
import { test } from "node:test";
import { classes } from "../packages/content/creation.ts";
import {
  advanceNeeds,
  createHero,
  training,
} from "../packages/domain/builder.ts";
import { nextLevel, propose, recommend } from "../packages/domain/planner.ts";
import { spellChoices } from "../packages/domain/spells.ts";

// Independent expectations from the 2026-12-22 class comparison in
// docs/single-character-audit.md. The ID opens https://2e.aonprd.com/Classes.aspx?ID=…
// Columns are class, ID, HP, extra skills and the levels of rank increases
// for Perception, Fortitude, Reflex and Will. A 1 means expert at creation.
// Class-specific choices can grant other increases on top of this baseline.
// prettier-ignore
const advancement = [
  ["Fighter",      35, 10, 3, [1,7],    [1,9],     [1,15],   [3]],
  ["Ranger",       36, 10, 4, [1,7,15], [1,11],    [1,7,15], [3]],
  ["Rogue",        37,  8, 7, [1,7,13], [9],       [1,7,13], [1,17]],
  ["Wizard",       39,  6, 2, [11],     [9],       [5],      [1,17]],
  ["Cleric",       33,  8, 2, [5],      [],        [11],     [1,9]],
  ["Druid",        34,  8, 2, [3],      [3],       [5],      [1,11]],
  ["Bard",         32,  8, 4, [1,11],   [9],       [3],      [1,9,17]],
  ["Witch",        38,  6, 3, [11],     [5],       [9],      [1,17]],
  ["Alchemist",    56,  8, 3, [9],      [1,11],    [1,15],   [7]],
  ["Barbarian",    57, 12, 3, [1,17],   [1,7,13],  [9],      [1,15]],
  ["Champion",     58, 10, 2, [11],     [1,9],     [9],      [1,11]],
  ["Investigator", 59,  8, 4, [1,7,13], [9],       [1,15],   [1,11,17]],
  ["Monk",         60, 10, 4, [5],      [1],       [1],      [1]],
  ["Oracle",       61,  8, 3, [11],     [9],       [13],     [1,7,17]],
  ["Sorcerer",     62,  6, 2, [11],     [5],       [9],      [1,17]],
  ["Swashbuckler", 63, 10, 4, [1,11],   [3],       [1,7,13], [1,17]],
  ["Animist",      64,  8, 2, [9],      [3],       [11],     [1,13]],
  ["Exemplar",     65, 10, 3, [9,17],   [1,15],    [9],      [1,7,13]],
  ["Commander",    66,  8, 2, [1,13],   [9],       [1,15],   [1,11]],
  ["Guardian",     67, 12, 3, [7],      [1,9],     [7],      [1,17]],
  ["Gunslinger",   20,  8, 3, [1,7,19], [1,17],    [1,11],   [3]],
  ["Inventor",     19,  8, 3, [13],     [1,17],    [7],      [1,11]],
  ["Kineticist",   23,  8, 3, [9],      [1,7,15],  [1,11],   [3]],
  ["Magus",        74,  8, 2, [9],      [1,15],    [5],      [1,9]],
  ["Necromancer",  75,  8, 2, [7],      [1,11,17], [5],      [3]],
  ["Psychic",      68,  6, 3, [11],     [9],       [5],      [1,11,17]],
  ["Runesmith",    76,  8, 2, [13],     [1,11],    [7],      [1]],
  ["Summoner",     77, 10, 3, [3],      [1,11],    [9],      [1,15]],
  ["Thaumaturge",  69,  8, 3, [1,9],    [1,15],    [3],      [1,7,13]],
] as const;

// Base cantrips, slots per established rank, and highest published rank.
// Separate pools such as curriculum and apparition slots are excluded.
const castingTables: Record<string, [number, number, number]> = {
  Wizard: [5, 3, 10],
  Cleric: [5, 3, 10],
  Druid: [5, 3, 10],
  Bard: [5, 3, 10],
  Witch: [5, 3, 10],
  Oracle: [5, 4, 10],
  Sorcerer: [5, 4, 10],
  Animist: [2, 2, 9],
  Magus: [5, 2, 9],
  Summoner: [5, 2, 9],
  Necromancer: [5, 2, 10],
  Psychic: [3, 2, 10],
};

test("Every built-in class has a published progression comparison", () => {
  assert.deepEqual(
    Object.keys(classes).sort(),
    advancement.map(([role]) => role).sort(),
  );
});

for (const [role, id, hp, extra, ...ranks] of advancement) {
  test(role + " matches the published base progression and daily slots", () => {
    const info = classes[role];
    assert.deepEqual([info.bookId, info.hp, info.extra], [id, hp, extra]);
    assert.deepEqual(info.training.slice(0, 4), ranks);
    const table = castingTables[role];
    assert.equal(info.slots, table?.[1] ?? 0);
    let s = createHero(
      recommend({ name: "Table check", ancestry: "Human", role }),
    );
    for (const [index, levels] of ranks.entries())
      assert.equal(
        training(role, s.progress!, 1, index),
        levels[0] === 1 ? 2 : 1,
      );

    for (let level = 1; level <= 20; level++) {
      if (level > 1) s = nextLevel(s, propose(s));
      const note = role + " at level " + level;
      assert.equal(s.build.level, level, note);
      const { slots, increases } = advanceNeeds(role, level);
      const even = level % 2 === 0;
      const everyLevel = role === "Investigator" || role === "Rogue";
      assert.equal(increases, Number(level > 1 && (everyLevel || !even)), note);
      assert.equal(
        slots.includes("General"),
        [3, 7, 11, 15, 19].includes(level),
        note,
      );
      assert.equal(
        slots.includes("Ancestry"),
        [1, 5, 9, 13, 17].includes(level),
        note,
      );
      assert.equal(slots.includes("Skill"), even || role === "Rogue", note);
      const firstFeat = !table || role === "Summoner";
      assert.equal(
        slots.includes("Class"),
        even || (level === 1 && firstFeat),
        note,
      );
      if (!table) continue;

      const [cantrips, full, maximum] = table;
      const expansion = s.progress!.feats.some(
        (f) => f.label === "Cantrip Expansion",
      );
      assert.equal(
        spellChoices(s, 0).capacity,
        cantrips + (expansion ? 2 : 0),
        note,
      );
      for (let rank = 1; rank <= maximum; rank++) {
        const pool = s.pools.find((p) => p.label === role + " · Rank " + rank);
        const first = rank * 2 - 1;
        const expected =
          level < first
            ? 0
            : rank === 10
              ? 1
              : level === first
                ? full - 1
                : full;
        assert.equal(pool?.max ?? 0, expected, note + " rank " + rank);
      }
      if (maximum === 9)
        assert.ok(!s.pools.some((p) => p.label === role + " · Rank 10"), note);
    }
  });
}
