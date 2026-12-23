import { test } from "node:test";
import assert from "node:assert/strict";
import { emptySession, sessionSchema } from "../packages/domain/gm-session.ts";
import {
  buildBattle,
  engagementPlan,
  currentThreat,
} from "../packages/domain/encounter-plan.ts";
import { northGate, raiseSignal } from "../packages/domain/engagement.ts";
import {
  setInitiative,
  beginInitiative,
  advancePhase,
  admitReserve,
  delayTurn,
  returnFromDelay,
} from "../packages/domain/initiative.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import type { Battle } from "../packages/domain/battle.ts";

for (const alarm of [false, true])
  test(
    "North Gate from first contact through round three with the bell " +
      (alarm ? "ringing" : "silenced"),
    () => {
      const state = emptySession();
      const party = ["Ivy", "Leon", "Dax", "Wren"].map((name) => ({
        id: name,
        name,
        level: 5,
      }));
      const { value, npcs } = northGate(state.engagement, [], "Ivy");
      state.engagement = value;
      state.npcs = npcs;
      const [mara, partner, first, second, captain] = npcs;
      const [bell, signal] = value.signals;
      const plan = () => engagementPlan(state, party, 5);
      if (alarm)
        state.engagement = raiseSignal(value, plan().contacts, bell.id, 1);
      else bell.cut = true;
      const opening = plan();
      assert.equal(opening.preview.last.worst, alarm ? 120 : 40);
      let b: Battle = buildBattle(opening.projected, opening.preview);
      function set(id: string, total: number) {
        b = setInitiative(b, id, {
          skill: "Perception",
          reaction: false,
          total,
        });
      }
      set(mara.id, 31);
      set(partner.id, 30);
      for (const [i, p] of party.entries()) set(p.id, 21 - i);
      b = beginInitiative(b);
      assert.equal(currentThreat(b, 5, false).expected, 40);
      assert.equal(b.current, mara.id);
      b = delayTurn(b);
      assert.equal(b.current, partner.id);
      b = advancePhase(advancePhase(b)); // Partner finishes a full turn.
      b = returnFromDelay(b, mara.id);
      assert.equal(b.current, mara.id);
      assert.equal(b.phase, "act");
      b = advancePhase(advancePhase(b));
      assert.equal(b.current, "Ivy");
      function finish() {
        const seen = new Set();
        if (!b.current) b = advancePhase(b);
        while (b.current) {
          assert.ok(!seen.has(b.current), "duplicate turn");
          seen.add(b.current);
          b = advancePhase(advancePhase(advancePhase(b)));
        }
        return seen.size;
      }
      assert.equal(finish(), 4);
      assert.equal(b.seconds, 6);
      state.battle = b;
      if (alarm) {
        for (const guard of [first, second]) {
          set(guard.id, 15);
          b = admitReserve(b, guard.id, 2);
        }
        state.battle = b;
        state.engagement = raiseSignal(
          state.engagement,
          plan().contacts,
          signal.id,
          2,
        );
        const next = plan();
        b = buildBattle(next.projected, next.preview);
        assert.equal(currentThreat(b, 5, false).expected, 80);
      }
      const resumed = sessionSchema.parse(
        JSON.parse(JSON.stringify({ ...state, battle: b })),
      );
      b = resumed.battle!;
      assert.equal(playerDisplay(resumed).battle!.order.length, 4);
      assert.equal(finish(), alarm ? 8 : 6);
      assert.equal(b.round, 3);
      if (alarm) {
        set(captain.id, 25);
        b = admitReserve(b, captain.id, 3);
        assert.throws(() => admitReserve(b, captain.id, 3));
      }
      assert.equal(currentThreat(b, 5, false).expected, alarm ? 120 : 40);
      assert.equal(finish(), alarm ? 9 : 6);
      assert.equal(b.seconds, 18);
    },
  );
