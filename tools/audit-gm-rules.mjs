// A read-only GM audit. The expected prices and outcomes here do not use
// the production budgeting and degree helpers to compute their answers.
import assert from "node:assert/strict";
import { ancestries, classes, paths } from "../packages/content/creation.ts";
import { allowedKeys } from "../packages/domain/builder.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import {
  battleSchema,
  combatant,
  newBattle,
} from "../packages/domain/battle.ts";
import {
  channel,
  combatSpell,
  minimumRank,
  spellChoices,
} from "../packages/domain/battle-magic.ts";
import { rollRange } from "../packages/domain/dice.ts";
import { adjustNpc, createNpc, npcRoles } from "../packages/domain/npcs.ts";
import {
  classBuilds,
  creatureBuilds,
  starterNpc,
} from "../packages/domain/npc-starters.ts";
import { budget, cost, quickGroups } from "../packages/domain/encounters.ts";
import { beginEncounter, prepare } from "../packages/domain/encounter-plan.ts";
import {
  emptySession,
  planSlot,
  sessionSchema,
} from "../packages/domain/gm-session.ts";
import {
  beginInitiative,
  advancePhase,
} from "../packages/domain/initiative.ts";
import {
  cardAction,
  declareAction,
  resolveAction,
} from "../packages/domain/combat.ts";
import { finishEncounter } from "../packages/domain/aftermath.ts";
import { playerDisplay } from "../packages/domain/participation.ts";

function restore(state) {
  return sessionSchema.parse(JSON.parse(JSON.stringify(state)));
}
let cards = 0,
  adjustments = 0,
  turns = 0,
  groups = 0;
function checkCard(npc) {
  cards++;
  for (const change of ["weak", "elite"]) {
    if (change === "weak" ? npc.level < 1 : npc.level === 24) {
      assert.throws(() => adjustNpc(npc, change));
      continue;
    }
    const next = adjustNpc(npc, change);
    assert.ok(next.level >= -1 && next.level <= 24 && next.hp > 0);
    assert.equal(next.ac, npc.ac + (change === "weak" ? -2 : 2));
    adjustments++;
  }
  const state = emptySession();
  const hero = {
    id: "hero",
    name: "Ivy",
    level: Math.min(20, Math.max(0, npc.level)),
  };
  state.guests = [hero];
  state.npcs = [npc];
  state.slots = [planSlot({ id: npc.id })];
  const started = beginEncounter(state, prepare(state, [], hero.level));
  const [pc, foe] = started.battle.fighters;
  pc.initiative = 10;
  pc.hp = pc.maxHp = 40;
  foe.initiative = 20;
  const action = cardAction(foe, 0);
  const save = action.kind === "Save";
  if (save) {
    assert.equal(action.save, "Reflex");
    assert.equal(action.basic, true);
    pc.reflex = action.dc - 10;
  } else {
    assert.equal(action.kind, "Strike");
    pc.ac = action.attack + 10;
  }
  // Physical rolls exactly meet AC or the basic save DC. The attack is
  // secret and paused between declaration and application of its damage.
  const acting = advancePhase(beginInitiative(started.battle));
  assert.equal(acting.current, foe.id);
  const pending = declareAction(acting, {
    action,
    targets: [{ id: hero.id, face: 10 }],
    rolled: 12,
  });
  assert.equal(pending.fighters[0].hp, 40);
  assert.equal(pending.fighters[1].actions, 3 - action.cost);
  pending.paused = true;
  const resumed = restore({ ...started, battle: pending });
  assert.deepEqual(
    playerDisplay(resumed).battle.order.map((r) => r.name),
    ["Ivy"],
  );
  resumed.battle.paused = false;
  const after = resolveAction(resumed.battle);
  assert.equal(after.fighters[0].hp, save ? 34 : 28);
  assert.equal(after.fighters[1].attacks, save ? 0 : 1);
  const handoff = advancePhase(advancePhase(after));
  assert.equal(handoff.current, hero.id);
  assert.equal(handoff.phase, "start");
  turns++;
}

assert.equal(npcRoles.length, 7);
assert.equal(classBuilds.length, 17);
assert.equal(creatureBuilds.length, 8);
for (let l = -1; l <= 24; l++) {
  for (const role of npcRoles) checkCard(createNpc(role, l, "foe"));
  for (const name of [...classBuilds, ...creatureBuilds])
    checkCard(starterNpc(name, l, "foe"));
}
assert.equal(cards, 832);
const basicCards = cards;
const origins = Object.keys(ancestries);
for (const role of Object.keys(classes)) {
  for (const path of paths[role] ?? [""]) {
    for (const key of allowedKeys(role, path)) {
      const ancestry = origins[(cards - basicCards) % origins.length];
      const npc = createClassNpc(
        { role, path, key, ancestry, automaticBonus: true },
        20,
        "foe",
      );
      assert.equal(npc.level, 20);
      assert.ok(npc.notes.includes("Feats · "));
      checkCard(npc);
    }
  }
}
assert.equal(turns, cards);

// At a net DC of 10 these faces exercise all four outcomes. Walk the
// supported ranks and action costs. A resumed cast must agree with the
// original, including any durations or persistent damage on the target.
let casts = 0;
const caster = combatant({
  id: "caster",
  name: "Caster",
  kind: "pc",
  level: 20,
  spellDC: 20,
  spellAttack: 10,
});
const target = combatant({
  id: "recipient",
  name: "Target",
  kind: "npc",
  level: 1,
  ac: 20,
  fortitude: 10,
  reflex: 10,
  will: 10,
  hp: 150,
  maxHp: 300,
});
const scene = newBattle([caster, target]);
scene.order = [caster.id, target.id];
scene.current = caster.id;
scene.phase = "act";
scene.fighters[0].actions = 3;
for (const spell of spellChoices) {
  for (let rank = minimumRank(spell); rank <= 10; rank++) {
    for (const cost of channel(spell) ? [1, 2, 3] : [2]) {
      const action = combatSpell(caster, spell, rank, cost);
      assert.equal(action.cost, cost);
      const rolled = action.damage ? rollRange(action.damage).max : undefined;
      for (const [i, face] of [1, 8, 11, 20].entries()) {
        const attack = action.kind === "Spell attack";
        const healing = spell === "Heal" || spell === "Soothe";
        const pending = declareAction(scene, {
          action,
          targets: [{ id: target.id, face }],
          rolled,
        });
        const resumed = battleSchema.parse(JSON.parse(JSON.stringify(pending)));
        const after = resolveAction(resumed);
        assert.deepEqual(after, resolveAction(pending));
        assert.equal(after.fighters[0].actions, 3 - cost);
        assert.equal(after.fighters[0].attacks, Number(attack));
        assert.equal(after.pending, undefined);
        const factor = attack ? [0, 0, 1, 2][i] : [2, 1, 0.5, 0][i];
        const change = healing
          ? rolled + (spell === "Heal" && cost === 2 ? rank * 8 : 0)
          : -Math.floor((rolled ?? 0) * factor);
        assert.equal(
          after.fighters[1].hp,
          Math.min(target.maxHp, Math.max(0, target.hp + change)),
          spell + " rank " + rank + " roll " + face,
        );
        casts++;
      }
    }
  }
}

const xp = [10, 15, 20, 30, 40, 60, 80, 120, 160];
for (let party = 0; party <= 20; party++) {
  for (let l = -1; l <= 24; l++) {
    const value = xp[l - party + 4];
    const hazard = l < party - 4 ? 0 : value;
    assert.equal(cost(l, party), value);
    assert.equal(cost(l, party, "complex"), hazard);
    assert.equal(
      cost(l, party, "simple"),
      hazard === undefined ? undefined : hazard / 5,
    );
  }
  for (const pwl of [false, true]) {
    const lineups = quickGroups(party, pwl);
    assert.equal(lineups.length, party === 0 ? 3 : party < 3 ? 4 : 7);
    for (const size of [1, 4, 6]) {
      for (const lineup of lineups) {
        const state = emptySession();
        state.pwl = pwl;
        state.guests = Array.from({ length: size }, (_, i) => ({
          id: "pc-" + i,
          name: "Hero " + i,
          level: party,
        }));
        state.npcs = lineup.levels.map((l, i) =>
          createNpc("guard", l, "npc-" + i),
        );
        state.slots = state.npcs.map((n) => planSlot({ id: n.id }));
        const values = pwl ? [18, 21, 26, 32, 40, 48, 60] : xp;
        const expected = lineup.levels.reduce(
          (sum, l) => sum + values[l - party + 4],
          0,
        );
        const plan = prepare(state, [], party);
        assert.equal(lineup.xp, expected);
        assert.equal(plan.last.expected, expected);
        assert.equal(plan.last.worst, expected);
        assert.equal(plan.last.limits.Moderate, 20 * size);
        assert.equal(plan.last.limits.Extreme, 40 * size);
        groups++;
      }
    }
  }
}
// Reconcile the standard Moderate award at exact budgets for different
// party sizes, keeping actual challenge cost in history for the GM.
for (const size of [1, 2, 3, 4, 5, 6]) {
  const state = emptySession();
  state.guests = Array.from({ length: size }, (_, i) => ({
    id: "pc-" + i,
    name: "Hero " + i,
    level: 5,
  }));
  state.npcs = state.guests.map((_, i) => createNpc("guard", 3, "npc-" + i));
  state.slots = state.npcs.map((n) => planSlot({ id: n.id }));
  const running = beginEncounter(state, prepare(state, [], 5));
  for (const f of running.battle.fighters)
    f.initiative = f.kind === "pc" ? 15 : 10;
  running.battle = beginInitiative(running.battle);
  const ended = restore(
    finishEncounter(running, {
      outcome: "Negotiation",
      overcome: state.npcs.map((n) => n.id),
    }),
  );
  const [entry] = ended.aftermath.history;
  assert.equal(entry.cost, budget(size).Moderate);
  // Award the four-PC amount for the same threat across party sizes.
  assert.equal(entry.xp, 80);
  for (const pc of entry.arrivals.filter((f) => f.kind === "pc"))
    assert.equal(pc.award, 80);
}
console.log(
  basicCards,
  "NPC cards across 26 levels and",
  cards - basicCards,
  "level 20 class builds,",
  adjustments,
  "weak or elite variants",
);
console.log(
  casts,
  "resumed casts across all ranks of",
  spellChoices.length,
  "spell helpers",
);
console.log(
  turns,
  "saved first actions with deterministic rolls, privacy checks and turn handoffs",
);
console.log(
  groups,
  "group plans for solo, four and six PCs, standard and variant prices",
);
console.log(
  "Creature and hazard costs for 21 party levels, Moderate awards for 1–6 PCs",
);
