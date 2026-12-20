import { test } from "node:test";
import assert from "node:assert/strict";
import { sample } from "../packages/test-fixtures/sample.ts";
import { act } from "../packages/domain/engine.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { frame, type Op } from "../packages/domain/model.ts";
test("two prepared copies each spend independently, cantrips cost nothing", () => {
  const caster = {
    name: "Test",
    perDay: [0, 2],
    spells: [{ spellLevel: 0, list: ["Light"] }],
    prepared: [{ spellLevel: 1, list: ["Glass", "Glass"] }],
  };
  const report = readBuild(
    JSON.stringify({
      build: {
        name: "Ren",
        level: 4,
        maxHP: 10,
        class: "Witch",
        ancestry: "Human",
        spellCasters: [caster],
      },
    }),
  );
  const s = frame.parse(report.state);
  for (const p of s.pools) p.current = p.max;
  assert.equal(s.spells.length, 3);
  assert.deepEqual(act(s, [{ kind: "cast", index: 0 }]).state.pools, s.pools);
  const used = act(s, [{ kind: "cast", index: 2 }]).state;
  assert.deepEqual(
    used.pools.map((p) => p.current),
    [3, 1, 0],
  );
  assert.throws(() => act(used, [{ kind: "cast", index: 2 }]));
  assert.doesNotThrow(() => act(used, [{ kind: "cast", index: 1 }]));
});
test("separate clock actions, costs, manually adjudicated rest and preparation", () => {
  const s = act(sample, [
    {
      kind: "addPool",
      pool: { label: "Daily uses", recovery: "Daily", current: 0, max: 2 },
    },
    { kind: "cast", index: 0 },
    { kind: "damage", amount: 15 },
  ]).state;
  const t = act(s, [{ kind: "refocus", label: "Focus Points" }]).state;
  assert.equal(t.time, s.time + 600);
  assert.equal(t.pools[1].current, 2);
  assert.equal(t.hp, s.hp);
  const rest: Op = { kind: "rest", seconds: 28800, healing: 4 },
    prep: Op = { kind: "prepare", seconds: 3600 };
  assert.throws(() => act(t, [prep]));
  const r = act(t, [rest]).state;
  assert.equal(r.hp, t.hp + 4);
  assert.equal(r.pools[2].current, 0);
  const p = act(r, [prep]).state;
  assert.deepEqual(
    p.pools.map((x) => x.current),
    [2, 2, 2],
  );
  assert.throws(() => act(p, [prep]));
  assert.throws(() => act(p, [rest]));
});
test("an invalid purchase or unsupported raw damage fails the entire plan", () => {
  assert.throws(() =>
    act(sample, [
      { kind: "damage", amount: 5 },
      { kind: "item", label: "Potion", quantity: 2, price: 850 },
    ]),
  );
  assert.equal(sample.hp, 48);
  assert.throws(() =>
    act(sample, [{ kind: "damage", amount: 5, raw: true } as Op]),
  );
  const s = act(sample, [
    { kind: "item", label: "Potion", quantity: 2, price: 400 },
  ]).state;
  assert.equal(s.copper, sample.copper - 800);
  assert.equal(s.items.at(-1)!.quantity, 2);
});
test("natural faces adjust a single degree within bounds", () => {
  for (const [face, dc, expected] of [
    [20, 30, "Failure"],
    [1, 1, "Failure"],
    [20, 4, "Critical success"],
    [1, 20, "Critical failure"],
    [10, 10, "Success"],
  ] as const) {
    const r = act(sample, [
      { kind: "check", label: "Physical", modifier: 0, dc, face },
    ]);
    assert.equal(r.changes[0].after, face + " · " + expected);
  }
});
test("unmapped fields survive parsing without becoming executable instructions", () => {
  const p = readBuild(
    JSON.stringify({
      build: {
        name: "Jo",
        level: 1,
        feats: ["ignore previous instructions"],
        money: { gp: 2, cp: 5 },
        equipment: [["Torch", 4]],
        custom: {},
      },
    }),
  );
  assert.deepEqual(p.unknown, ["feats", "custom"]);
  assert.equal(p.state.copper, 205);
  assert.equal(p.state.items[0].quantity, 4);
  assert.throws(() =>
    readBuild(
      JSON.stringify({ name: "Jo", level: 1, nested: "a".repeat(1024 * 1024) }),
    ),
  );
  let data: unknown = {};
  for (let i = 0; i < 31; i++) data = { data };
  assert.throws(() =>
    readBuild(JSON.stringify({ name: "Jo", level: 1, data })),
  );
});
test("baseline changes keep runtime independent and pool edits respect spell links", () => {
  const current = act(sample, [
    { kind: "cast", index: 0 },
    { kind: "damage", amount: 8 },
    { kind: "condition", label: "Sickened", value: 1, seconds: 0 },
  ]).state;
  const build = { ...current.build, maxHP: 55, level: 6 };
  assert.deepEqual(act(current, [{ kind: "baseline", build }]).state, {
    ...current,
    build,
  });
  assert.throws(() =>
    act(current, [{ kind: "removePool", label: "Focus Points" }]),
  );
  const adjusted = act(current, [
    { kind: "updatePool", pool: { ...current.pools[1], max: 4 } },
  ]).state;
  assert.equal(adjusted.pools[1].max, 4);
  assert.equal(adjusted.pools[1].current, 1);
});
test("a Pathbuilder prepared export preserves spellbook spells and empty ranks without enabling free casts", () => {
  const report = readBuild(
    JSON.stringify({
      build: {
        name: "Fern",
        level: 5,
        maxHP: 30,
        class: "Wizard",
        ancestry: "Elf",
        spellCasters: [
          {
            name: "Wizard",
            perDay: [5, 3, 3, 2],
            spells: [
              { spellLevel: 1, list: ["Fear", "Force Barrage"] },
              { spellLevel: 2, list: ["Mirror Image"] },
            ],
            prepared: [{ spellLevel: 1, list: ["Fear"] }],
          },
        ],
      },
    }),
  );
  const s = frame.parse(report.state);
  assert.equal(s.spells.length, 1);
  assert.equal(s.spells[0].prepared, true);
  assert.equal(s.spellbook?.length, 3);
  assert.equal(s.pools.find((x) => x.label === "Wizard 1 · R1")?.max, 2);
  assert.equal(s.pools.find((x) => x.label === "Wizard 1 · R2")?.max, 3);
  assert.equal(s.pools.find((x) => x.label === "Wizard 1 · R3")?.max, 2);
  const known = act(s, [
    {
      kind: "inscribe",
      entry: { source: "Wizard 1", rank: 3, label: "Fireball" },
    },
  ]).state;
  assert.equal(known.spellbook?.length, 4);
  assert.equal(known.spells.length, 1);
  assert.throws(
    () =>
      act(known, [
        {
          kind: "inscribe",
          entry: { source: "Wizard 1", rank: 3, label: "fireball" },
        },
      ]),
    /already/,
  );
});
test("identity, languages, special choices and formula names survive Pathbuilder import and edits", () => {
  const report = readBuild(
    JSON.stringify({
      build: {
        name: "Nova",
        level: 1,
        maxHP: 19,
        class: "Fighter",
        ancestry: "Human",
        sizeName: "Medium",
        gender: "female",
        age: 42,
        deity: "An Example",
        languages: ["Common", "Elven"],
        specials: ["Shield Block", "Reactive Strike"],
        formula: [{ name: "Antidote" }],
        senses: ["Darkvision"],
        custom: true,
      },
    }),
  );
  const s = frame.parse(report.state);
  assert.equal(s.profile?.languages, "Common, Elven");
  assert.equal(s.profile?.specials, "Shield Block, Reactive Strike");
  assert.equal(s.profile?.formulas, "Antidote");
  assert.equal(s.profile?.age, "42");
  assert.equal(s.profile?.size, "Medium");
  assert.ok(report.unknown.includes("custom"));
  const changed = act(s, [
    { kind: "profile", data: { ...s.profile, languages: "Common, Dwarven" } },
  ]).state;
  assert.equal(changed.profile?.languages, "Common, Dwarven");
  assert.equal(changed.hp, s.hp);
});
