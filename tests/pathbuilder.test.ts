import { test } from "node:test";
import assert from "node:assert/strict";
import { checkImport, readBuild } from "../packages/importers/pathbuilder.ts";
import { heldBulk } from "../packages/domain/market.ts";

test("Nested focus spells spend focus instead of daily slots and focus cantrips stay free", () => {
  const raw = JSON.stringify({
    build: {
      name: "Ash",
      class: "Sorcerer",
      level: 3,
      ancestry: "Human",
      maxHP: 28,
      focusPoints: 1,
      focus: {
        arcane: {
          cha: { focusSpells: ["Ancestral Memories"], focusCantrips: [] },
        },
        occult: {
          cha: { focusCantrips: ["Courageous Anthem"], focusSpells: [] },
        },
      },
      spellCasters: [
        {
          name: "Sorcerer",
          perDay: [5, 4, 3],
          spells: [{ spellLevel: 1, list: ["Grease"] }],
        },
      ],
    },
  });
  const report = readBuild(raw);
  const saved = checkImport(report.state, raw);
  assert.equal(report.unknown.includes("focus"), false);
  assert.equal(saved.spells.length, 3);
  const focus = saved.spells.find((x) => x.label === "Ancestral Memories");
  assert.equal(focus?.cost, "Focus Points");
  assert.equal(focus?.rank, 2);
  assert.equal(focus?.attribute, "Cha");
  const cantrip = saved.spells.find((x) => x.label === "Courageous Anthem");
  assert.equal(cantrip?.rank, 0);
  assert.equal(cantrip?.cost, null);
  assert.deepEqual(
    saved.pools.filter((x) => x.recovery === "Daily").map((x) => x.max),
    [4, 3],
  );
});

test("A missing focus pool never makes a focus spell free", () => {
  const report = readBuild(
    JSON.stringify({
      name: "Ash",
      level: 3,
      focus: { arcane: { cha: { focusSpells: ["Ancestral Memories"] } } },
    }),
  );
  assert.equal(report.state.spells.length, 0);
  assert.ok(report.warnings.some((w) => w.includes("Ancestral Memories")));
});

test("Sorcerer bloodline prefixes and the chosen Assurance skill survive advancement setup", () => {
  const build = {
    name: "Quill",
    level: 2,
    class: "Sorcerer",
    specials: ["Bloodline: Imperial"],
    feats: [
      ["Assurance", "Occultism", "Awarded Feat", 1],
      ["Bon Mot", null, "Skill Feat", 2],
    ],
  };
  const report = readBuild(JSON.stringify(build));
  assert.equal(report.state.candidate?.path, "Imperial");
  assert.deepEqual(
    report.state.candidate?.feats.map((x) => x.label),
    ["Assurance (Occultism)", "Bon Mot"],
  );
  const conflict = readBuild(JSON.stringify({ ...build, subclass: "Fey" }));
  assert.equal(conflict.state.candidate?.path, "");
});

test("Gear references use the named backpack while keeping packed items stowed", () => {
  const report = readBuild(
    JSON.stringify({
      name: "Quill",
      level: 2,
      equipmentContainers: {
        pack1: { containerName: "Backpack", backpack: true },
      },
      equipment: [
        ["Backpack", 1, "Invested"],
        ["Torch", 2, "pack1", "Invested"],
        ["Soap", 1, "Pouch"],
      ],
    }),
  );
  const { items } = report.state;
  assert.equal(items[1].location, "Backpack");
  assert.equal(items[1].equipped, false);
  assert.equal(items[1].invested, false);
  assert.equal(items[2].location, "Pouch");
  assert.equal(heldBulk(report.state).storage[0].entries, 1);
  assert.equal(report.unknown.includes("equipmentContainers"), false);
});

test("Imported boosts resolve partial attributes and keep gear, XP and Tough familiar details", () => {
  const build = {
    name: "Tess",
    level: 10,
    xp: 99999,
    abilities: {
      breakdown: {
        ancestryBoosts: ["str"],
        ancestryFree: ["dex", "Unknown"],
        ancestryFlaws: [],
        backgroundBoosts: ["str"],
        classBoosts: ["str"],
        mapLevelledBoosts: { 1: ["str"], 5: ["str"], 10: ["str"] },
      },
    },
    languages: [{ name: "Common" }, { name: "" }, { unsupported: true }],
    weapons: [{ name: "Dagger", damageType: "piercing" }],
    familiars: [{ name: "Breeze", abilities: ["Tough"] }],
  };
  const { state } = readBuild(JSON.stringify({ build }));
  assert.equal(state.xp, 99999);
  assert.equal(state.candidate!.attributes.Str, 5);
  assert.ok(!state.candidate!.partial.includes("Str"));
  assert.equal(state.familiar?.max, 70);
  assert.equal(state.items[0].notes, "piercing");
  assert.equal(state.profile?.languages, "Common");
  for (const xp of [-1, 100000, 1.5])
    assert.notEqual(readBuild(JSON.stringify({ ...build, xp })).state.xp, xp);
});
test("Incomplete exports and reserved object fields are rejected before creating a sheet", () => {
  assert.throws(
    () => readBuild(JSON.stringify({ success: false })),
    /unsuccessful/,
  );
  assert.throws(
    () =>
      readBuild(
        JSON.stringify({
          name: "Tess",
          equipment: [{ constructor: "unsupported" }],
        }),
      ),
    /Invalid field name/,
  );
});

test("Current HP from an export is distinct from an omitted value, including zero", () => {
  for (const hp of [undefined, 0, 19]) {
    const result = readBuild(
      JSON.stringify({ name: "Mira", level: 3, maxHP: 29, currentHP: hp }),
    );
    assert.equal(result.evidence.currentHP, hp !== undefined);
    assert.equal(result.state.hp, hp ?? 0);
    assert.ok(!result.unknown.includes("currentHP"));
  }
});
