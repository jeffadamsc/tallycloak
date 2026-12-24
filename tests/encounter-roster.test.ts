import { test } from "node:test";
import assert from "node:assert/strict";
import {
  copyEncounter,
  renameEncounter,
  selectEncounter,
} from "../packages/domain/encounter-book.ts";
import { createNpc } from "../packages/domain/npcs.ts";
import { beginEncounter, prepare } from "../packages/domain/encounter-plan.ts";
import { sessionSchema } from "../packages/domain/gm-session.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { rollInitiative } from "../packages/domain/initiative.ts";
import {
  rollRosterCheck,
  rosterStats,
  updateRosterGroup,
} from "../packages/domain/encounter-roster.ts";

function setup() {
  return sessionSchema.parse({
    scene: { name: "Watchtower" },
    npcs: [
      createNpc("guard", 1, "a", "Ash"),
      createNpc("guard", 2, "b", "Birch"),
      createNpc("guard", 1, "c", "Clover"),
      createNpc("guard", 1, "d", "Drift"),
      createNpc("guard", 1, "e", "Elm"),
    ],
    guests: [{ id: "guest", name: "Nell", level: 2 }],
    slots: [
      { id: "a" },
      { id: "b" },
      { id: "c", minion: { controller: "a", bond: "Companion" } },
      { id: "d", absent: true },
      { id: "e" },
      { id: "guest", batch: "Scouts" },
    ],
    aftermath: {
      roster: [
        {
          id: "a",
          status: "Available",
          morale: "",
          hp: 4,
          effects: [{ label: "Clumsy", value: 2 }],
        },
        { id: "e", status: "Missing", morale: "" },
      ],
    },
  });
}

test("The encounter roster uses carried wounds, listed skills and card penalties", () => {
  const state = setup();
  const npc = state.npcs[0];
  const stats = rosterStats(state, npc, state.slots[0]);
  assert.equal(stats.hp, 4);
  assert.equal(stats.maxHp, npc.hp);
  assert.equal(stats.ac, npc.ac - 2);
  assert.equal(stats.checks[2].modifier, npc.reflex - 2);
  assert.equal(stats.checks[4].modifier, npc.skills[0].modifier);
  const next = sessionSchema.parse(
    rollRosterCheck(state, "a", {
      check: 4,
      face: 20,
      adjustment: -2,
      dc: 18 + npc.skills[0].modifier,
    }),
  );
  assert.match(
    next.rulings![0],
    /Watchtower · GM ruling · NPC check · Ash · Athletics · d20 20 \+ \d+ − 2 = \d+ · DC \d+ · Critical success/,
  );
  assert.deepEqual(playerDisplay(next), playerDisplay(state));
  assert.deepEqual(next.npcs, state.npcs);
  assert.equal(state.rulings, undefined);
  assert.match(
    rollRosterCheck(state, "a", { check: 0 }).rulings![0],
    /Perception · d20 \d+/,
  );
});

test("Live combat stats take precedence without spending actions or changing the shared display", () => {
  const state = setup();
  const running = beginEncounter(state, prepare(state, [], 1));
  const fighter = running.battle!.fighters.find((f) => f.id === "a")!;
  fighter.perception = 9;
  fighter.hp = 2;
  fighter.actions = 2;
  fighter.effects.push({
    label: "Frightened",
    value: 2,
    public: false,
    timing: "manual",
  });
  fighter.skills = [{ name: "Stealth", modifier: 7 }];
  const stats = rosterStats(running, running.npcs[0], running.slots[0]);
  assert.equal(stats.hp, 2);
  assert.equal(stats.checks[4].name, "Stealth");
  assert.equal(stats.checks[4].modifier, 5);
  const next = sessionSchema.parse(
    rollRosterCheck(running, "a", { check: 0, face: 1, dc: 8 }),
  );
  assert.match(
    next.rulings![0],
    /R1 · GM ruling · NPC check · Ash · Perception · d20 1 \+ 7 = 8 · DC 8 · Failure/,
  );
  assert.deepEqual(next.battle, running.battle);
  assert.deepEqual(playerDisplay(next), playerDisplay(running));
});

test("Unlisted checks require a named GM modifier and disallow missing cards or invalid dice", () => {
  const state = setup();
  const custom = { name: "Sailing Lore", modifier: -3 };
  const next = rollRosterCheck(state, "a", { check: custom, face: 10 });
  assert.match(next.rulings![0], /Sailing Lore · d20 10 − 3 = 7$/);
  for (const id of ["guest", "d", "e", "unknown"])
    assert.throws(
      () => rollRosterCheck(state, id, { check: 0 }),
      /Choose an NPC/,
    );
  assert.throws(
    () => rollRosterCheck(state, "a", { check: 8 }),
    /listed check/,
  );
  assert.throws(() =>
    rollRosterCheck(state, "a", { check: { ...custom, name: " " } }),
  );
  assert.throws(() =>
    rollRosterCheck(state, "a", { check: { ...custom, modifier: NaN } }),
  );
  assert.throws(() => rollRosterCheck(state, "a", { check: 1, face: 21 }));
  assert.throws(() => rollRosterCheck(state, "a", { check: 1, dc: -1 }));
  assert.throws(() =>
    rollRosterCheck(state, "a", { check: 1, adjustment: 0.5 }),
  );
});

test("Group operations only change included independent NPCs and reuse the shared initiative roll", () => {
  const state = setup();
  const ids = state.slots.map((s) => s.id);
  const grouped = updateRosterGroup(state, ids, { batch: "Scouts" });
  assert.deepEqual(
    grouped.slots.map((s) => s.batch),
    ["Scouts", "Scouts", "", "", "", "Scouts"],
  );
  assert.deepEqual(grouped.slots.slice(2), state.slots.slice(2));
  assert.equal(state.slots[0].batch, "");
  const ready = beginEncounter(grouped, prepare(grouped, [], 1));
  let rolls = 0;
  const rolled = rollInitiative(ready.battle!, undefined, () => {
    rolls++;
    return 11;
  });
  assert.equal(rolls, 1);
  for (const id of ["a", "b"]) {
    const fighter = rolled.fighters.find((f) => f.id === id)!;
    assert.equal(fighter.initiative, 11 + fighter.perception);
  }
  const reserved = updateRosterGroup(ready, ids, { reserve: true });
  assert.deepEqual(
    reserved.slots.map((s) => s.reserve),
    [true, true, false, false, false, false],
  );
  assert.deepEqual(reserved.battle, ready.battle);
  const split = updateRosterGroup(reserved, ids, { batch: "", reserve: false });
  assert.deepEqual(split.slots, state.slots);
});

test("Each encounter keeps its own latest roll through duplicate names, switches and renames", () => {
  const plan = renameEncounter(setup(), "Watchtower");
  const checked = rollRosterCheck(plan, "a", { check: 0, face: 17 });
  const copy = sessionSchema.parse(copyEncounter(checked, "Watchtower"));
  assert.equal(copy.latestRosterCheck, undefined);
  const second = rollRosterCheck(copy, "b", { check: 0, face: 5 });
  const first = selectEncounter(
    sessionSchema.parse(second),
    plan.activeEncounter!,
  );
  const renamed = renameEncounter(first, "Lake");
  assert.match(renamed.latestRosterCheck!, /Ash · Perception · d20 17/);
  assert.match(renamed.rulings![1], /^Watchtower · GM ruling/);
  assert.match(
    selectEncounter(renamed, copy.activeEncounter!).latestRosterCheck!,
    /Birch · Perception · d20 5/,
  );
  assert.deepEqual(playerDisplay(renamed), playerDisplay(plan));
});
