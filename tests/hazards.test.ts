import assert from "node:assert/strict";
import { test } from "node:test";
import {
  emptySession,
  planSlot,
  sessionSchema,
} from "../packages/domain/gm-session.ts";
import { hazardSchema, resolveHazard } from "../packages/domain/hazards.ts";
import {
  beginEncounter,
  prepare,
  currentThreat,
} from "../packages/domain/encounter-plan.ts";
import {
  beginInitiative,
  initiativeBonus,
} from "../packages/domain/initiative.ts";
import {
  reviewEncounter,
  finishEncounter,
} from "../packages/domain/aftermath.ts";

function gate() {
  const state = emptySession();
  state.guests = [{ id: "hero", name: "Aster", level: 5 }];
  state.hazards = [
    hazardSchema.parse({
      id: "pit",
      name: "Pit",
      kind: "simple",
      level: 5,
      routine: "Step onto the lid",
      detection: 21,
      disable: "Thievery DC 19",
      reset: "Close lid",
    }),
    hazardSchema.parse({
      id: "runes",
      name: "Runes",
      kind: "complex",
      level: 3,
      routine: "Target nearest enemy",
      stealth: 11,
      routineActions: 2,
      ac: 18,
      fortitude: 9,
      hp: 40,
      breakThreshold: 20,
      hazardHardness: 5,
      immunities: "critical hits",
    }),
  ];
  state.slots = state.hazards.map((h) => planSlot({ id: h.id }));
  return beginEncounter(state, prepare(state, [], 5));
}

test("Hazards preserve missing statistics, Stealth, Hardness, routine and private instructions", () => {
  const state = sessionSchema.parse(JSON.parse(JSON.stringify(gate())));
  const [, pit, runes] = state.battle!.fighters;
  assert.deepEqual(pit.hazardStats, []);
  assert.match(pit.notes, /DC 21/);
  assert.match(pit.notes, /Thievery DC 19/);
  assert.match(pit.notes, /Close lid/);
  assert.equal(runes.skill, "Stealth");
  assert.equal(initiativeBonus(runes), 11);
  assert.equal(runes.routineActions, 2);
  assert.deepEqual(runes.hazardStats, ["ac", "hp", "fortitude"]);
  assert.equal(runes.maxHp, 40);
  assert.equal(runes.hazardHardness, 5);
  assert.equal(runes.breakThreshold, 20);
  assert.equal(runes.immunities, "critical hits");
  assert.throws(() =>
    hazardSchema.parse({ ...state.hazards[1], breakThreshold: 40 }),
  );
  assert.throws(() =>
    hazardSchema.parse({ ...state.hazards[1], hp: undefined }),
  );
  assert.throws(() =>
    hazardSchema.parse({ ...state.hazards[1], routineActions: 0 }),
  );
});

test("Avoided and disabled hazards are worth XP once even if reset and encountered again", () => {
  const state = gate();
  const original = state.battle!;
  const [hero] = original.fighters;
  hero.initiative = 19;
  const disabled = resolveHazard(original, "runes", "Disabled");
  assert.equal(original.fighters[2].out, false);
  state.battle = beginInitiative(resolveHazard(disabled, "pit", "Avoided"));
  assert.deepEqual(state.battle.order, ["hero"]);
  assert.equal(currentThreat(state.battle, 5, false).expected, 0);
  assert.equal(reviewEncounter(state, ["runes", "pit"]).cost, 28);
  const after = finishEncounter(state, {
    outcome: "Victory",
    overcome: ["runes", "pit"],
    xp: 80,
  });
  const saved = sessionSchema.parse(JSON.parse(JSON.stringify(after)));
  assert.deepEqual(
    saved.aftermath.history[0].arrivals.slice(1).map((f) => f.hazardResult),
    ["Avoided", "Disabled"],
  );
  saved.slots = state.slots;
  assert.equal(prepare(saved, [], 5).last.expected, 28);
  const reset = beginEncounter(saved, prepare(saved, [], 5));
  reset.battle!.fighters[0].initiative = 20;
  reset.battle = beginInitiative(
    resolveHazard(
      resolveHazard(reset.battle!, "pit", "Avoided"),
      "runes",
      "Disabled",
    ),
  );
  assert.equal(reviewEncounter(reset, ["runes", "pit"]).cost, 0);
});

test("Late hazards, incompatible alternatives, paused games and active interrupts cannot be bypassed", () => {
  const b = gate().battle!;
  assert.throws(() => resolveHazard(b, "hero", "Disabled"));
  assert.throws(() => resolveHazard({ ...b, paused: true }, "pit", "Avoided"));
  assert.throws(() =>
    resolveHazard(
      { ...b, pending: {} as NonNullable<typeof b.pending> },
      "pit",
      "Avoided",
    ),
  );
  const pit = b.fighters[1];
  pit.arrival = 2;
  assert.throws(() => resolveHazard(b, pit.id, "Disabled"));
  pit.arrival = 1;
  pit.exclusive = b.fighters[2].exclusive = "door";
  pit.reserve = b.fighters[2].reserve = true;
  const next = resolveHazard(b, pit.id, "Disabled");
  assert.throws(() => resolveHazard(next, pit.id, "Disabled"));
  assert.throws(() => resolveHazard(next, "runes", "Avoided"));
  assert.equal(next.fighters[1].reserve, false);
});
