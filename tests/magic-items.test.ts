import test from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  assemble,
  propose,
  recommend,
  nextLevel,
  secondClass,
} from "../packages/domain/planner.ts";
import { suggestMagic } from "../packages/domain/spells.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { type Op, type State } from "../packages/domain/model.ts";
function start(role: string, ...gear: string[]) {
  let s = assemble(recommend({ name: "Jae", role }), []);
  for (let i = 2; i <= 5; i++) s = nextLevel(s, propose(s));
  const ranks = suggestMagic(s);
  if (ranks.length) s = act(s, [{ kind: "spellPlan", ranks }]).state;
  return act(s, [
    {
      kind: "shop",
      lines: gear.map((id) => ({ id, mode: "free", quantity: 1 })),
    },
    { kind: "equip", index: 0 },
  ]).state;
}
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
test("ranged check spends a matching carried round on hit or miss", () => {
  const s = start("Ranger", "Shortbow", "Arrows", "Bolts");
  const shot: Op = {
    kind: "check",
    label: "Shot",
    face: 1,
    modifier: 5,
    dc: 30,
    ammo: { strike: 0, index: 1 },
  };
  assert.equal(strikes(s)[0].ammo, "Arrows");
  assert.equal(run(s, shot).items[1].quantity, 9);
  assert.equal(s.items[1].quantity, 10);
  assert.throws(
    () => run(s, { ...shot, ammo: { strike: 0, index: 2 } }),
    /ammunition/,
  );
  s.items[1].location = "Storage";
  assert.throws(() => run(s, shot), /ammunition/);
});
const staff = "Staff of healing (greater)";
test("prepared casters can charge one staff with one slot, cast and expire after 24h", () => {
  const s = start("Cleric", staff, staff);
  const ready = run(s, {
    kind: "prepareStaff",
    index: 0,
    slot: "Cleric · Rank 2",
  });
  assert.equal(ready.items[0].staff?.charges, 5);
  assert.equal(
    ready.spells.filter((x) => x.cost === "Cleric · Rank 2" && x.spent).length,
    1,
  );
  assert.throws(
    () => run(ready, { kind: "prepareStaff", index: 1 }),
    /one staff/,
  );
  const cast: Op = { kind: "staffCast", index: 0, rank: 3, label: "Heal" };
  const used = run(
    ready,
    { kind: "staffCast", index: 0, rank: 0, label: "Stabilize" },
    cast,
  );
  assert.equal(used.items[0].staff?.charges, 2);
  assert.throws(() => run(used, cast), /charges/);
  assert.throws(() => run(ready, { ...cast, label: "Fireball" }), /spell/);
  assert.throws(
    () => run(ready, { ...cast, slot: "Cleric · Rank 3" }),
    /spontaneous/,
  );
  const expired = run(used, { kind: "advance", seconds: 86400 });
  assert.equal(expired.items[0].staff, undefined);
  assert.throws(() => run(expired, cast), /prepare/i);
  const reset = run(
    expired,
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600, staff: { index: 1 } },
  );
  assert.equal(reset.items[1].staff?.charges, 3);
  assert.equal(reset.items[0].staff, undefined);
});
test("spontaneous caster trades a spell slot and one charge for an eligible staff spell", () => {
  const base = start("Bard", staff);
  const slot = "Bard · Rank 3";
  assert.throws(
    () => run(base, { kind: "prepareStaff", index: 0, slot }),
    /prepared/,
  );
  const ready = run(base, { kind: "prepareStaff", index: 0 });
  const cast: Op = {
    kind: "staffCast",
    index: 0,
    rank: 2,
    label: "Clear Mind",
    slot,
  };
  assert.throws(() => run(ready, { ...cast, slot: "Bard · Rank 1" }), /rank/);
  assert.throws(() => run(ready, { ...cast, label: "Heal" }), /list/);
  const used = run(ready, cast);
  assert.equal(used.items[0].staff?.charges, 2);
  assert.equal(
    used.pools.find((x) => x.label === slot)?.current,
    ready.pools.find((x) => x.label === slot)!.current - 1,
  );
  assert.throws(
    () => run(start("Fighter", staff), { kind: "prepareStaff", index: 0 }),
    /slot/,
  );
  assert.throws(
    () => run(start("Wizard", staff), { kind: "prepareStaff", index: 0 }),
    /list/,
  );
});

test("wand overcharge survives as broken on 10, loses on 9, never recharges via repair", () => {
  const s = assemble(recommend({ role: "Cleric", name: "Tara" }), []);
  const wand = { kind: "wand" as const, index: 0 };
  const ready = run(s, {
    kind: "shop",
    lines: [
      {
        id: "Magic wand · rank 1",
        description: "Heal",
        quantity: 1,
        mode: "free",
      },
    ],
  });
  assert.throws(() => run(ready, { ...wand, overcharge: 10 }), /use/i);
  const used = run(ready, wand);
  const broken = run(used, { ...wand, overcharge: 10 });
  assert.equal(broken.items[0].broken, true);
  const repair = { kind: "repairWand" as const, index: 0 };
  const repaired = run(broken, repair);
  assert.ok(repaired.items[0].spent);
  assert.equal(run(repaired, { ...wand, overcharge: 20 }).items.length, 0);
  assert.equal(run(used, { ...wand, overcharge: 9 }).items.length, 0);
  const next = run(
    broken,
    { kind: "rest", seconds: 28800, healing: 0 },
    { kind: "prepare", seconds: 3600 },
  );
  assert.throws(() => run(next, wand), /broken/i);
  assert.ok(run(next, repair, wand).items[0].spent);
});

test("imported caster slots support preparation with the matching staff", async () => {
  const { readBuild } = await import("../packages/importers/pathbuilder.ts");
  const { state } = readBuild(
    JSON.stringify({
      name: "Nol",
      ancestry: "Human",
      class: "Cleric",
      level: 3,
      maxHP: 29,
      equipment: [["Staff of healing", 1]],
      spellCasters: [{ name: "Cleric", type: "prepared", perDay: [0, 3, 2] }],
    }),
  );
  const ready = run({ ...state, hp: 29 }, { kind: "prepareStaff", index: 0 });
  assert.equal(ready.items[0].staff?.charges, 2);
});

test("Charging a staff with a specific prepared copy never spends a different slot", () => {
  const s = start("Cleric", staff);
  const slot = "Cleric · Rank 2";
  const copy = s.spells.findLastIndex((x) => x.cost === slot && x.prepared);
  assert.ok(copy >= 0);
  const op = { kind: "prepareStaff", index: 0, copy } as const;
  assert.throws(() => run(s, op), /Choose a slot/);
  assert.throws(
    () => run(s, { ...op, slot: "Cleric · Rank 1" }),
    /available prepared spell/,
  );
  const ready = run(s, { ...op, slot });
  assert.ok(ready.spells[copy].spent);
  assert.equal(ready.spells.filter((x) => x.spent).length, 1);
  const stowed = run(ready, { kind: "equip", index: 0 });
  assert.throws(
    () => run(stowed, { kind: "staffCast", index: 0, rank: 2, label: "Heal" }),
    /Equip/,
  );
});

test("Staff eligibility uses both traditions, excludes unrecognized sources and requires a single carried staff", async () => {
  const { staffSlots, staffOptions } =
    await import("../packages/domain/staves.ts");
  const s = assemble(
    recommend({ name: "Rae", role: "Wizard", dual: secondClass("Cleric") }),
    [],
  );
  const slots = staffSlots(s);
  assert.deepEqual(
    new Set(slots.map((x) => x.tradition)),
    new Set(["Arcane", "Divine"]),
  );
  const manual = {
    ...s,
    candidate: undefined,
    progress: undefined,
    pools: [{ ...slots[0].pool, label: "Unlisted · Rank 2" }],
  };
  assert.deepEqual(staffSlots(manual), []);
  s.items = [
    {
      label: "Staff of healing",
      category: "Staves",
      equipped: false,
      quantity: 1,
    },
  ];
  assert.ok(staffOptions(s, 0).some((x) => x.label === "Heal"));
  s.items[0].location = "Storage";
  assert.deepEqual(staffOptions(s, 0), []);
  delete s.items[0].location;
  s.items[0].quantity = 2;
  assert.deepEqual(staffOptions(s, 0), []);
  s.items[0].quantity = 1;
  s.items[0].label = "Unlisted staff";
  assert.deepEqual(staffOptions(s, 0), []);
});
