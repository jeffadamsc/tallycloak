import { adjustCombatant } from "../packages/domain/battle.ts";
import { importCombatStats } from "../packages/domain/combat-stats.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aftermathSchema,
  applyHistory,
  availableNpc,
  cancelEncounter,
  correctAward,
  finishEncounter,
  recordedUses,
  reviewEncounter,
  saveNpcRecord,
  restoreNpc,
  saveFaction,
} from "../packages/domain/aftermath.ts";
import { combatant, newBattle } from "../packages/domain/battle.ts";
import {
  emptySession,
  planSlot,
  sessionSchema,
} from "../packages/domain/gm-session.ts";
import { northGate } from "../packages/domain/engagement.ts";
import {
  applyResponses,
  buildBattle,
  prepare,
} from "../packages/domain/encounter-plan.ts";

function gate() {
  const state = emptySession();
  const { value, npcs } = northGate(state.engagement, [], "hero");
  const [mara, partner] = npcs;
  value.signals[0].sent = { round: 1, heard: [partner.id] };
  value.signals[1].cut = true;
  state.engagement = value;
  state.npcs = npcs;
  state.guests = [{ id: "hero", name: "Ivy", level: 5 }];
  state.scene.name = "Gate";
  state.partyLevel = 9;
  state.pwl = true;
  state.original = { level: 5, pwl: false, participants: [], expected: 40 };
  state.hazards = [
    {
      id: "bell",
      name: "Bell trap",
      level: 5,
      kind: "simple",
      routine: "Alarm",
    },
  ];
  state.slots = ["hero", mara.id, partner.id, "bell"].map((id) =>
    planSlot({ id }),
  );
  const battle = newBattle([
    combatant({ ...state.guests[0], kind: "pc" }),
    combatant({
      id: mara.id,
      name: "Mara",
      kind: "npc",
      level: 3,
      hp: 12,
      maxHp: 45,
      position: "Cells",
      delayed: true,
      effects: [{ label: "Wounded", reviewed: true }],
      spent: [0, 1],
      ammo: 0,
    }),
    combatant({
      id: partner.id,
      name: "Partner",
      kind: "npc",
      level: 3,
      hp: 0,
      out: true,
      effects: [{ label: "Dead" }],
      acted: 1,
    }),
    combatant({ ...state.hazards[0], acted: 1, out: true }),
    combatant({ id: "fake", name: "Dud", kind: "simple", level: 5 }),
    combatant({
      id: npcs[2].id,
      name: "Patrol",
      kind: "npc",
      level: 3,
      reserve: true,
    }),
    combatant({ id: "late", name: "Slow", kind: "pc", level: 5, arrival: 4 }),
  ]);
  battle.phase = "act";
  battle.order = ["hero", "late"];
  battle.seconds = 6;
  battle.round = 2;
  state.battle = battle;
  return { state, battle, mara, partner };
}

test("Only actual arrivals count. A solo Moderate challenge awards four-PC XP.", () => {
  const { state, mara, partner } = gate();
  assert.deepEqual(aftermathSchema.parse({}), state.aftermath);
  const review = reviewEncounter(state, [mara.id]);
  assert.deepEqual(
    review.arrivals.map((f) => f.id),
    ["hero", mara.id, partner.id, "bell"],
  );
  assert.equal(review.cost, 20);
  assert.equal(review.suggested, 80);
  const before = structuredClone(state);
  const result = finishEncounter(state, {
    outcome: "Negotiation",
    overcome: [mara.id],
    recovery: 10,
    exploration: 5,
    treasure: "Key",
    consequences: "Escaped",
    changes: [{ id: mara.id, status: "Surrendered", morale: "Shaken" }],
  });
  assert.deepEqual(state, before);
  const saved = sessionSchema.parse(JSON.parse(JSON.stringify(result)));
  assert.equal(saved.battle, undefined);
  assert.equal(saved.original, undefined);
  assert.equal(saved.scene.name, "");
  assert.deepEqual(saved.slots, [state.slots[0]]);
  assert.deepEqual(saved.engagement.routes, state.engagement.routes);
  assert.equal(saved.engagement.target, "");
  assert.deepEqual(saved.guests, state.guests);
  const { aftermath } = saved;
  assert.equal(aftermath.elapsedSeconds, 906);
  const [entry] = aftermath.history;
  assert.equal(entry.xp, 80);
  assert.equal(entry.treasure, "Key");
  assert.equal(entry.consequences, "Escaped");
  assert.equal(entry.alerts.length, 2);
  assert.match(entry.alerts[0], /Bell heard by 1 · Partner/);
  assert.equal(saved.npcs[0].location, "Cells");
  assert.equal(aftermath.roster[0].morale, "Shaken");
  assert.equal(aftermath.roster[0].status, "Surrendered");
  assert.equal(availableNpc(aftermath, partner.id), false);
  const fresh = combatant({
    id: mara.id,
    name: "Mara",
    kind: "npc",
    level: 3,
    maxHp: 45,
    position: "Gate",
    initiative: 23,
    arrival: 3,
  });
  const returned = applyHistory(aftermath, fresh);
  assert.equal(returned.hp, 12);
  assert.equal(returned.ammo, 0);
  assert.deepEqual(returned.spent, [0, 1]);
  assert.equal(returned.effects[0].label, "Wounded");
  assert.equal(returned.effects[0].reviewed, undefined);
  assert.equal(returned.position, "Gate");
  assert.equal(returned.initiative, 23);
  assert.equal(returned.arrival, 3);
  assert.equal(returned.delayed, false);
});

test("Recurring records keep stable identity, faction and recovery choices", () => {
  const { state, mara } = gate();
  const result = finishEncounter(state, { outcome: "Escape", overcome: [] });
  const moved = saveNpcRecord(result, mara.id, {
    status: "Missing",
    location: "Tower",
    allegiance: "Rebels",
    name: "Mara Swift",
    notes: "Keeps watch.",
  });
  assert.equal(availableNpc(moved.aftermath, mara.id), false);
  assert.equal(moved.npcs[0].id, mara.id);
  assert.equal(moved.npcs[0].location, "Tower");
  assert.equal(moved.npcs[0].notes, "Keeps watch.");
  const allied = saveFaction(moved, {
    name: "Rebels",
    disposition: "Friendly",
    response: "Share reports",
  });
  assert.equal(allied.aftermath.factions[0].response, "Share reports");
  const recovered = restoreNpc(allied, mara.id);
  assert.ok(availableNpc(recovered.aftermath, mara.id));
  assert.equal(recovered.aftermath.roster[0].hp, mara.hp);
  assert.equal(recovered.npcs[0].name, "Mara Swift");
  assert.deepEqual(recovered.aftermath.roster[0].effects, []);
});

test("Spent uses follow an ability when the library changes during or after combat", () => {
  const { state, battle, mara } = gate();
  const flare = { name: "Flare", cost: 1 as const, uses: 1, effect: "Light" };
  const ward = { ...flare, name: "Ward" };
  battle.fighters[1].abilities = [flare, ward];
  // Edit the library while the combat card still has Ward in slot two.
  mara.actions = [ward, flare];
  const saved = sessionSchema.parse(
    JSON.parse(
      JSON.stringify(
        finishEncounter(state, { outcome: "Victory", overcome: [] }),
      ),
    ),
  );
  function deploy(next: typeof state) {
    const planned = { ...next, slots: [planSlot({ id: mara.id })] };
    return buildBattle(planned, prepare(planned, [], 5)).fighters.find(
      (f) => f.id === mara.id,
    )!;
  }
  assert.deepEqual(deploy(saved).spent, [1]);
  const edited = saveNpcRecord(saved, mara.id, { notes: "Exhausted" });
  assert.deepEqual(edited.aftermath.roster[0].spent, [1]);
  edited.npcs[0].actions = [flare, { ...flare, name: "Blast" }, ward];
  assert.deepEqual(deploy(edited).spent, [0, 0, 1]);
  const refreshed = saveNpcRecord(edited, mara.id, { spent: [] });
  assert.deepEqual(deploy(refreshed).spent, []);
  edited.npcs[0].actions = [flare];
  assert.deepEqual(deploy(edited).spent, []);
  assert.deepEqual(
    saveNpcRecord(edited, mara.id, { notes: "Retired" }).aftermath.roster[0]
      .spent,
    [],
  );
});

test("Removing a duplicate and renaming the survivor preserves its spent uses", () => {
  const { state, battle, mara } = gate();
  const fighter = battle.fighters[1];
  fighter.abilities = mara.actions
    .slice(0, 2)
    .map((a) => ({ ...a, name: "Ward", uses: 1 }));
  fighter.spent = [0, 1];
  const saved = sessionSchema.parse(
    finishEncounter(state, { outcome: "Victory", overcome: [] }),
  );
  for (const name of ["Ward", "Final ward"]) {
    const remaining = { ...fighter.abilities[1], name };
    assert.deepEqual(
      applyHistory(saved.aftermath, { ...fighter, abilities: [remaining] })
        .spent,
      [1],
    );
  }
});

test("Abilities with matching names keep independent spent uses by occurrence", () => {
  const { state, battle } = gate();
  const flare = { name: "Flare", cost: 1 as const, uses: 4, effect: "Light" };
  const ward = { ...flare, name: "Ward" };
  const fighter = battle.fighters[1];
  fighter.abilities = [flare, ward, flare];
  fighter.spent = [1, 0, 3];
  const saved = finishEncounter(state, { outcome: "Victory", overcome: [] });
  assert.deepEqual(
    applyHistory(saved.aftermath, {
      ...fighter,
      abilities: [ward, flare, flare],
    }).spent,
    [0, 1, 3],
  );
});

test("An old record with only spent indices adopts the current card on its next save", () => {
  const { state, mara, battle } = gate();
  const flare = { name: "Flare", cost: 1 as const, uses: 1, effect: "Light" };
  const ward = { ...flare, name: "Ward" };
  mara.actions = [flare, ward];
  const saved = finishEncounter(state, {
    outcome: "Negotiation",
    overcome: [],
  });
  delete saved.aftermath.roster[0].abilityKeys;
  const legacy = sessionSchema.parse(saved);
  assert.deepEqual(
    recordedUses(legacy.aftermath.roster[0], mara.actions),
    [0, 1],
  );
  const updated = saveNpcRecord(legacy, mara.id, { notes: "Changed post" });
  assert.deepEqual(
    recordedUses(updated.aftermath.roster[0], [ward, flare]),
    [1],
  );
  assert.deepEqual(
    applyHistory(updated.aftermath, {
      ...battle.fighters[1],
      abilities: [ward, flare],
    }).spent,
    [1],
  );
  const firstSave = saveNpcRecord(legacy, state.npcs[3].id, { notes: "Fresh" });
  assert.deepEqual(firstSave.aftermath.roster[0].spent, []);
});

test("Finishing clears conditional responses without losing ordinary player assignments", () => {
  const { state } = gate();
  const guest = { id: "late", name: "Slow", level: 5 };
  state.guests.push(guest);
  const slot = planSlot({
    id: guest.id,
    position: "Inn",
    batch: "Guests",
    hp: 43,
    ac: 21,
  });
  const absent = planSlot({ id: "away", absent: true });
  state.slots.push(slot, absent);
  const pending = applyResponses(state, [
    {
      id: guest.id,
      round: 3,
      reserve: true,
      awaitingSignal: true,
      exclusive: "Backup",
      reason: "If bell sounds",
    },
  ]);
  assert.ok(!prepare(pending, [], 5).party.some((p) => p.id === guest.id));
  const next = finishEncounter(pending, { outcome: "Escape", overcome: [] });
  assert.deepEqual(
    next.slots.find((s) => s.id === guest.id),
    slot,
  );
  assert.deepEqual(
    next.slots.find((s) => s.id === absent.id),
    absent,
  );
  const pc = buildBattle(next, prepare(next, [], 5)).fighters.find(
    (f) => f.id === guest.id,
  )!;
  assert.equal(pc.arrival, 1);
  assert.equal(pc.reserve, false);
  assert.equal(pc.hp, 43);
});
test("Only cancel before starting and finish after starting", () => {
  const { state, battle } = gate();
  const finish = () =>
    finishEncounter(state, { outcome: "Victory", overcome: [] });
  assert.throws(() => cancelEncounter(state));
  battle.paused = true;
  assert.throws(finish);
  battle.paused = false;
  battle.pending = {
    actor: "hero",
    action: "Hit",
    trigger: "Move",
    cost: 1,
    attack: false,
    eligible: [],
    results: [],
  };
  assert.throws(finish);
  delete battle.pending;
  battle.phase = "initiative";
  assert.throws(finish);
  const cancelled = cancelEncounter(state);
  assert.equal(cancelled.battle, undefined);
  assert.equal(cancelled.original, undefined);
  assert.deepEqual(cancelled.slots, state.slots);
});

test("Editing ongoing injuries never rewrites an NPC's maximum HP or templates", () => {
  const { state, mara, partner, battle } = gate();
  assert.throws(() => saveNpcRecord(state, mara.id, { hp: 1 }), /Finish/);
  const saved = finishEncounter(state, {
    outcome: "Victory",
    overcome: [mara.id, partner.id],
  });
  const wound = saveNpcRecord(saved, mara.id, {
    hp: 7,
    tempHp: 6,
    ammo: 4,
    effects: [],
  });
  assert.equal(wound.npcs[0].hp, mara.hp);
  assert.equal(wound.aftermath.roster[0].hp, 7);
  assert.equal(wound.aftermath.roster[0].ammo, 4);
  assert.equal(wound.aftermath.roster[0].tempHp, 6);
  assert.deepEqual(wound.aftermath.roster[0].effects, []);
  const fallen = saveNpcRecord(wound, partner.id, { hp: 0, status: "Dead" });
  assert.equal(fallen.npcs[1].hp, partner.hp);
  const healed = restoreNpc(fallen, partner.id);
  assert.ok(availableNpc(healed.aftermath, partner.id));
  assert.equal(healed.aftermath.roster[0].hp, partner.hp);
  assert.throws(
    () => saveNpcRecord(healed, mara.id, { hp: mara.hp + 1 }),
    /exceeds/,
  );
  assert.throws(() => restoreNpc(healed, "missing"), /Choose/);
  const weakened = applyHistory(wound.aftermath, {
    ...battle.fighters[1],
    maxHp: 5,
  });
  assert.equal(weakened.hp, 5);
  const pc = { ...battle.fighters[0], id: mara.id };
  assert.deepEqual(applyHistory(wound.aftermath, pc), pc);
  assert.equal(applyHistory(wound.aftermath, battle.fighters[5]).hp, 1);
});

test("Challenge cost excludes allies, duplicates, absent PCs and untriggered hazards", () => {
  const { state, battle, mara, partner } = gate();
  battle.fighters[2].side = "party";
  assert.equal(reviewEncounter(state, [mara.id, mara.id]).cost, 20);
  for (const id of [
    "hero",
    partner.id,
    "fake",
    "late",
    battle.fighters[5].id,
  ]) {
    assert.throws(() => reviewEncounter(state, [id]), /Choose/);
  }
  assert.throws(
    () =>
      finishEncounter(state, {
        outcome: "Party defeat",
        overcome: [],
        changes: [{ id: "hero", status: "Dead" }],
      }),
    /Only change/,
  );
  const trap = reviewEncounter(state, ["bell"]);
  assert.equal(trap.cost, 8);
  assert.equal(trap.suggested, 0);
  const mixed = { outcome: "Victory" as const, overcome: ["bell", mara.id] };
  assert.equal(reviewEncounter(state, mixed.overcome).suggested, undefined);
  assert.throws(() => finishEncounter(state, mixed), /reviewed XP/);
  assert.equal(
    finishEncounter(state, { ...mixed, xp: 110 }).aftermath.history[0].xp,
    110,
  );
  battle.fighters[1].level = 20;
  assert.equal(reviewEncounter(state, [mara.id, "bell"]).cost, undefined);
  assert.equal(reviewEncounter(state, [mara.id]).suggested, undefined);
  battle.order = [];
  assert.equal(reviewEncounter(state, ["bell"]).suggested, undefined);
  assert.throws(() => cancelEncounter(emptySession()), /no encounter/);
});

test("Review resolves matching party budgets and leaves tied small-party budgets open", () => {
  const { state, battle, mara, partner } = gate();
  function join(id: string, level = 5) {
    battle.fighters.push(combatant({ id, name: id, kind: "pc", level }));
    battle.order.push(id);
  }
  join("second");
  assert.equal(reviewEncounter(state, [mara.id]).suggested, undefined);
  join("third");
  join("fourth");
  assert.equal(reviewEncounter(state, [mara.id, partner.id]).suggested, 0);
  battle.fighters.push(
    combatant({
      id: "pit",
      name: "Pit",
      level: 5,
      kind: "complex",
      arrival: 2,
      acted: 2,
    }),
  );
  assert.equal(reviewEncounter(state, ["pit", "bell"]).suggested, 48);
  join("fifth");
  const review = reviewEncounter(state, [mara.id, partner.id, "pit"]);
  assert.equal(review.cost, 80);
  assert.equal(review.suggested, 60);
  join("strong", 7);
  assert.equal(reviewEncounter(state, [mara.id]).extra, 1);
  delete state.original;
  state.partyLevel = null;
  assert.equal(reviewEncounter(state, [mara.id]).cost, 26);
  state.partyLevel = 6;
  assert.equal(reviewEncounter(state, [mara.id]).extra, 0);
});

test("Archive bounds retain the latest decisions and elapsed time over repeated encounters", () => {
  const { state, battle, mara } = gate();
  battle.log = Array.from({ length: 61 }, (_, i) => i + "x".repeat(700));
  state.engagement.signals[1].cut = false;
  state.npcs = state.npcs.slice(0, 1);
  let latest = state;
  for (let i = 0; i < 42; i++) {
    latest = finishEncounter(
      { ...latest, battle: { ...battle, id: "encounter-" + i } },
      {
        outcome: "Surrender",
        overcome: [],
        changes:
          i === 0
            ? [
                {
                  id: mara.id,
                  location: "Inn",
                  allegiance: "Rebels",
                  morale: "Shaken",
                  status: "Surrendered",
                },
              ]
            : [],
      },
    );
  }
  assert.equal(latest.aftermath.history.length, 40);
  assert.equal(latest.aftermath.elapsedSeconds, 42 * 6);
  const [first] = latest.aftermath.history;
  assert.equal(first.id, "encounter-41");
  assert.equal(latest.aftermath.history.at(-1)?.id, "encounter-2");
  assert.equal(first.log.length, 60);
  assert.equal(first.log[0].length, 500);
  assert.equal(first.log[0][0], "1");
  assert.equal(first.arrivals[1].status, "Surrendered");
  assert.equal(first.arrivals[1].morale, "Shaken");
  assert.equal(first.arrivals[1].allegiance, "Rebels");
  assert.equal(latest.aftermath.roster.length, 1);
  assert.ok(sessionSchema.safeParse(latest).success);
  assert.throws(() =>
    aftermathSchema.parse({ history: [...latest.aftermath.history, first] }),
  );
  assert.throws(() =>
    aftermathSchema.parse({
      roster: [...latest.aftermath.roster, ...latest.aftermath.roster],
    }),
  );
});

test("Faction responses can be revised at capacity and remain private campaign data", () => {
  const state = emptySession();
  const faction = {
    name: "Wardens",
    disposition: "Hostile" as const,
    response: "Call backup",
  };
  state.aftermath.factions = Array.from({ length: 100 }, (_, i) => ({
    ...faction,
    name: "Guild " + i,
  }));
  assert.throws(() => saveFaction(state, faction), /100 factions/);
  const changed = saveFaction(state, {
    name: "Guild 8",
    disposition: "Helpful",
    response: "Offer supplies",
  });
  assert.equal(changed.aftermath.factions.length, 100);
  assert.equal(changed.aftermath.factions[0].response, "Offer supplies");
  assert.throws(() => aftermathSchema.parse({ factions: [faction, faction] }));
});

test("a specialist can be overcome at the relevant noncombat level without duplicate XP", () => {
  const { state, battle, mara } = gate();
  const npc = battle.fighters[1];
  npc.noncombatLevel = 6;
  npc.specialty = "Negotiation";
  assert.equal(reviewEncounter(state, [mara.id]).cost, 20);
  assert.equal(reviewEncounter(state, [mara.id, mara.id], [mara.id]).cost, 60);
  assert.throws(() => reviewEncounter(state, [], ["hero"]), /specialty/);
  const result = finishEncounter(state, {
    outcome: "Negotiation",
    overcome: [mara.id],
    specialties: [mara.id],
    xp: 60,
  });
  const entry = sessionSchema.parse(result).aftermath.history[0];
  assert.deepEqual(entry.specialties, [mara.id]);
  assert.equal(entry.arrivals.find((f) => f.id === mara.id)?.level, 3);
  assert.equal(entry.arrivals.find((f) => f.id === mara.id)?.noncombatLevel, 6);
});

test("companion deployment and wounds persist while temporary summons start fresh", () => {
  const { state, battle, mara, partner } = gate();
  const companion = { controller: "hero", bond: "Companion" as const },
    summon = { ...companion, bond: "Summon" as const };
  Object.assign(battle.fighters[1], companion, {
    delayed: false,
    side: "party",
  });
  Object.assign(battle.fighters[2], summon, { side: "party" });
  state.slots[1].minion = companion;
  state.slots[2].minion = summon;
  const result = finishEncounter(state, { outcome: "Victory", overcome: [] });
  assert.deepEqual(
    result.slots.find((s) => s.id === mara.id)?.minion,
    companion,
  );
  assert.equal(
    result.slots.find((s) => s.id === partner.id),
    undefined,
  );
  assert.equal(result.aftermath.roster.find((r) => r.id === mara.id)?.hp, 12);
  assert.equal(
    result.aftermath.roster.find((r) => r.id === partner.id),
    undefined,
  );
  assert.equal(
    applyHistory(result.aftermath, { ...battle.fighters[1], ...summon, hp: 45 })
      .hp,
    45,
  );
});

test("History gives double the reviewed award only to participating PCs behind the encounter's party level", () => {
  const { state, mara } = gate();
  state.battle!.fighters.push(
    combatant({ id: "behind", kind: "pc", level: 4, name: "Mika" }),
  );
  state.battle!.order.push("behind");
  const finished = finishEncounter(state, {
    outcome: "Victory",
    overcome: [mara.id],
    xp: 65,
  });
  const [entry] = sessionSchema.parse(JSON.parse(JSON.stringify(finished)))
    .aftermath.history;
  assert.deepEqual(
    entry.arrivals
      .filter((f) => f.award !== undefined)
      .map((f) => [f.name, f.award]),
    [
      ["Ivy", 65],
      ["Mika", 130],
    ],
  );
});

test("Restoring an NPC keeps fast healing and deactivation types, retaining immediate regeneration suppression and clearing breath checks", () => {
  const { state, mara } = gate();
  const f = state.battle!.fighters.find(
    (candidate) => candidate.id === mara.id,
  )!;
  f.fastHealing = 3;
  f.regeneration = 10;
  f.deactivatedBy = "acid, fire";
  f.regenerationSuppressed = "untilStart";
  f.air = { rounds: 2, saves: 0 };
  const saved = sessionSchema.parse(
    JSON.parse(
      JSON.stringify(
        finishEncounter(state, { outcome: "Escape", overcome: [], xp: 0 }),
      ),
    ),
  );
  const fresh = applyHistory(
    saved.aftermath,
    combatant({ id: mara.id, name: "Mara", kind: "npc", level: 3, maxHp: 45 }),
  );
  assert.equal(fresh.fastHealing, 3);
  assert.equal(fresh.regeneration, 10);
  assert.equal(fresh.deactivatedBy, "acid, fire");
  assert.equal(fresh.regenerationSuppressed, "untilStart");
  assert.equal(
    restoreNpc(saved, mara.id).aftermath.roster[0].regenerationSuppressed,
    undefined,
  );
  assert.equal(fresh.air, undefined);
});
test("Removing a spent ability from a card preserves the remaining shared pool balance", () => {
  const { state, mara } = gate();
  const f = state.battle!.fighters.find((p) => p.id === mara.id)!;
  f.abilities = ["first", "second"].map((id) => ({
    id,
    name: id,
    cost: 1,
    uses: 3,
    pool: "Focus",
    effect: "",
  }));
  f.spent = [2, 0];
  const saved = finishEncounter(state, {
    outcome: "Escape",
    overcome: [],
    xp: 0,
  });
  const restored = applyHistory(saved.aftermath, {
    ...f,
    abilities: f.abilities.slice(1),
  });
  assert.deepEqual(restored.spent, [2]);
});
test("Breath recharge survives immediate redeployment, action reordering and elapsed exploration", () => {
  const { state, mara } = gate();
  const b = state.battle!;
  const f = b.fighters.find((p) => p.id === mara.id)!;
  f.abilities = [
    { id: "breath", name: "Breath", cost: 2, effect: "", recharge: 4, uses: 1 },
    { id: "hit", name: "Hit", cost: 1, effect: "" },
  ];
  f.spent = [1];
  f.recharges = [{ ability: 0, round: b.round + 2 }];
  for (const exploration of [0, 1]) {
    const saved = sessionSchema.parse(
      JSON.parse(
        JSON.stringify(
          finishEncounter(state, {
            outcome: "Escape",
            overcome: [],
            xp: 0,
            exploration,
          }),
        ),
      ),
    );
    const restored = applyHistory(
      saved.aftermath,
      combatant({
        id: f.id,
        name: "Mara",
        kind: "npc",
        level: 3,
        maxHp: 45,
        abilities: f.abilities.toReversed(),
      }),
    );
    assert.equal(restored.spent[1] ?? 0, exploration ? 0 : 1);
    assert.deepEqual(
      restored.recharges ?? [],
      exploration ? [] : [{ ability: 1, round: 3 }],
    );
  }
});

test("Driftbell award corrections preserve the original ruling and individual awards", () => {
  const { state, battle, mara } = gate();
  battle.fighters[0].level = 4;
  const completed = finishEncounter(state, {
    outcome: "Victory",
    overcome: [mara.id],
    xp: 40,
  });
  const id = completed.aftermath.history[0].id;
  const revised = correctAward(completed, id, 30, "Rescue accomplishment");
  const entry = sessionSchema.parse(revised).aftermath.history[0];
  assert.equal(entry.xp, 30);
  assert.equal(entry.arrivals.find((a) => a.kind === "pc")?.award, 60);
  assert.deepEqual(entry.corrections, [
    { previous: 40, reason: "Rescue accomplishment" },
  ]);
  assert.equal(completed.aftermath.history[0].xp, 40);
  assert.throws(() => correctAward(completed, id, 30, "  "));
  assert.throws(() => correctAward(completed, id, -1, "Invalid"));
  assert.throws(() => correctAward(completed, "missing", 30, "Invalid"));
  assert.equal(
    correctAward(revised, id, 0, "Trivial").aftermath.history[0].arrivals[0]
      .award,
    0,
  );
});

test("PC health verification survives review, GM rulings and serialization", () => {
  const { state, battle } = gate();
  const hero = battle.fighters[0];
  hero.unverified = ["hp", "maxHp", "ac"];
  const outcome = () =>
    sessionSchema.parse(
      finishEncounter(state, { outcome: "Victory", overcome: [] }),
    ).aftermath.history[0].arrivals[0];
  assert.deepEqual(outcome().unverified, ["hp", "maxHp", "ac"]);
  state.battle = adjustCombatant(
    battle,
    hero.id,
    { hp: 1, maxHp: 1, unverified: [] },
    "Confirmed one HP",
  );
  assert.equal(outcome().hpSource, "ruling");
  state.battle = importCombatStats(battle, hero.id, { hp: 16, maxHp: 22 });
  assert.equal(outcome().hpSource, "shared");
  assert.deepEqual(outcome().unverified, ["ac"]);
});

test("Encounter notices expire on finish or cancellation, campaign messages stay", () => {
  const { state, battle } = gate();
  state.sharedItems = "Pass with Tavi";
  state.announcements = ["Key with Edda"];
  state.encounterAnnouncements = ["Two drops left"];
  assert.deepEqual(playerDisplay(state).events, [
    "Key with Edda",
    "Two drops left",
  ]);
  const done = finishEncounter(state, { outcome: "Victory", overcome: [] });
  assert.deepEqual(playerDisplay(done).events, ["Key with Edda"]);
  assert.equal(playerDisplay(done).sharedItems, "Pass with Tavi");
  assert.deepEqual(done.encounterAnnouncements, []);
  battle.phase = "initiative";
  assert.deepEqual(cancelEncounter(state).encounterAnnouncements, []);
});

test("An explicit review before initiative includes the disabled trap and first contact only", () => {
  const { state, battle } = gate();
  battle.phase = "initiative";
  battle.order = [];
  battle.seconds = 0;
  battle.round = 1;
  battle.fighters[3].hazardResult = "Disabled";
  const result = finishEncounter(state, {
    beforeInitiative: true,
    outcome: "Negotiation",
    overcome: ["bell"],
    xp: 8,
  });
  assert.equal(result.battle, undefined);
  const entry = result.aftermath.history[0];
  assert.equal(entry.seconds, 0);
  assert.deepEqual(
    entry.arrivals.map((a) => a.name),
    ["Ivy", "Mara", "Partner", "Bell trap"],
  );
  assert.equal(entry.arrivals[0].award, 8);
  assert.ok(result.hazards.find((h) => h.id === "bell")?.credited);
  assert.deepEqual(battle.order, []);
});
