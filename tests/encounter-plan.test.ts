import {
  beginEncounter,
  engagementPlan,
  mergeThreat,
  updateLibrary,
  prepare,
  buildBattle,
  applyResponses,
  editSlot,
  initiativeGroups,
  currentThreat,
  trackDetection,
} from "../packages/domain/encounter-plan.ts";
import { northGate, raiseSignal } from "../packages/domain/engagement.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import {
  admitReserve,
  beginInitiative,
  setInitiative,
  rollInitiative,
} from "../packages/domain/initiative.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createNpc } from "../packages/domain/npcs.ts";
import {
  emptySession,
  planSlot,
  sessionSchema,
} from "../packages/domain/gm-session.ts";

const hero = { id: "first", name: "Hero", level: 5 };
const party = [hero, ...[2, 3, 4].map((i) => ({ ...hero, id: "p" + i }))];
function gate() {
  const state = emptySession();
  state.npcs = ["Mara", "Partner", "Guard 1", "Guard 2", "Captain"].map(
    (name, i) => createNpc("guard", i === 4 ? 5 : 3, name, name),
  );
  state.scene = {
    ...state.scene,
    objective: "Cross the gate",
    secret: "Keep the gate",
    countdown: 3,
  };
  return state;
}
const response = (id: string, round = 1, reserve = false) => ({
  id,
  round,
  reserve,
  reason: "Bell",
});
const guards = [response("Mara"), response("Partner")];
test("Sharing initiative for a group avoids unrelated rolls, absent members and minions", () => {
  const state = applyResponses(gate(), guards);
  state.engagement.groups.push({
    id: "g",
    name: "Watch",
    members: ["Mara", "Partner", "Guard 1", "Guard 2"],
    order: {
      kind: "none",
      ref: "",
      delay: 0,
      perception: "clear",
      exclusive: "",
      note: "",
    },
  });
  state.slots.push(
    planSlot({ id: "Captain", batch: "Watch" }),
    planSlot({ id: "Guard 1", absent: true }),
    planSlot({
      id: "Guard 2",
      minion: { controller: "Mara", bond: "Companion" },
    }),
  );
  const groups = (s: typeof state) => initiativeGroups(s, prepare(s, party, 5));
  const [group] = groups(state);
  assert.equal(group.shared, false);
  assert.equal(group.batch, "Watch 2");
  assert.deepEqual(
    group.members.map((n) => n.name),
    ["Mara", "Partner"],
  );
  const saved = sessionSchema.parse(group.assign());
  assert.equal(groups(saved)[0].shared, true);
  assert.deepEqual(saved.slots.slice(2), state.slots.slice(2));
  assert.equal(state.slots[0].batch, "");
  assert.deepEqual(groups(editSlot(state, "Partner", { absent: true })), []);
  const battle = buildBattle(saved, prepare(saved, party, 5));
  let rolls = 0;
  const rolled = rollInitiative(battle, "Mara", () => {
    rolls++;
    return 16;
  });
  assert.equal(rolls, 1);
  assert.deepEqual(
    rolled.fighters.filter((f) => f.initiative !== null).map((f) => f.name),
    ["Mara", "Partner"],
  );
  assert.deepEqual(groups({ ...saved, battle: rolled }), []);
});

test("NPC alignment stays on the GM side even after a name is revealed", () => {
  const state = applyResponses(gate(), guards);
  state.npcs[0].alignment = "Lawful Neutral";
  state.npcs[0].motive = "Protect the bell keeper";
  state.npcs[0].story = "Secret debt";
  const saved = sessionSchema.parse(JSON.parse(JSON.stringify(state)));
  const battle = buildBattle(saved, prepare(saved, party, 5));
  const mara = battle.fighters.find((f) => f.id === "Mara")!;
  assert.match(mara.notes, /Lawful Neutral/);
  assert.match(mara.notes, /Protect the bell keeper/);
  assert.equal(saved.npcs[0].story, "Secret debt");
  assert.doesNotMatch(JSON.stringify(battle), /Secret debt/);
  assert.equal(mara.traits, state.npcs[0].traits);
  mara.visibility = "named";
  battle.order = [mara.id];
  const shown = playerDisplay({ ...saved, battle }, hero.id);
  assert.equal(shown.battle!.order[0].name, "Mara");
  assert.doesNotMatch(
    JSON.stringify(shown),
    /Lawful Neutral|bell keeper|Secret debt/,
  );
});

test("Naming a guard in the library preserves the current turn and snapshot", () => {
  const state = applyResponses(gate(), guards);
  const current = beginEncounter(state, prepare(state, party, 5));
  const guard = current.battle!.fighters.find((f) => f.id === "Partner")!;
  guard.hp = 7;
  guard.initiative = 23;
  const scout = createNpc("scout", 3, "scout");
  const npcs = [
    ...state.npcs.with(1, { ...state.npcs[1], name: "Rowan", ac: 28 }),
    scout,
  ];
  const next = updateLibrary(current, npcs, [scout], true);
  assert.deepEqual(
    next.battle!.fighters.find((f) => f.id === guard.id),
    { ...guard, name: "Rowan" },
  );
  assert.equal(guard.name, "Partner");
  assert.equal(
    next.original!.participants.find((p) => p.id === guard.id)!.name,
    "Partner",
  );
  assert.equal(next.slots.at(-1)!.id, scout.id);
  assert.equal(next.slots.length, 3);
  const prep = updateLibrary(state, npcs, [], false);
  assert.deepEqual(prep.slots, state.slots);
  assert.equal(prep.battle, undefined);
});
test("North gate alarm plans, waves and live opposition stay separate", () => {
  const silent = applyResponses(gate(), guards);
  assert.equal(prepare(silent, party, 1).last.expected, 40);
  const alarm = applyResponses(silent, [
    ...guards,
    response("Guard 1", 2),
    response("Guard 2", 2),
    response("Captain", 3, true),
  ]);
  const plan = prepare(alarm, party, 1);
  assert.equal(plan.last.expected, 80);
  assert.equal(plan.last.worst, 120);
  const fight = buildBattle(alarm, plan);
  assert.equal(fight.fighters.length, 9);
  assert.equal(fight.objective, "Cross the gate");
  assert.equal(fight.secret, "Keep the gate");
  assert.equal(fight.countdown, 3);
  const mara = fight.fighters.find((f) => f.id === "Mara")!;
  assert.equal(mara.maxHp, alarm.npcs[0].hp);
  assert.equal(mara.hp, mara.maxHp);
  assert.ok(mara.abilities[0].attack);
  assert.equal(mara.arrival, 1);
  assert.equal(fight.fighters.at(-1)!.reserve, true);
  fight.order = ["Mara", "first", "Partner"];
  assert.equal(currentThreat(fight, plan.level, false).expected, 40);
  fight.fighters[0].hp = 0;
  mara.out = true;
  assert.equal(currentThreat(fight, 5, false).expected, 20);
});
test("Plans include guests, actual levels, an opt-in solo character and active PCs only once", () => {
  const state = gate();
  state.guests = [{ ...hero, id: "guest" }];
  state.partyLevel = -1;
  state.hazards = [
    { id: "pit", name: "Pit", level: 1, kind: "simple", routine: "Fall" },
  ];
  state.slots = [
    planSlot({ id: "first", ac: 22, hp: 50, position: "Roof", round: 2 }),
    planSlot({ id: "pit" }),
    planSlot({ id: "Partner", side: "party" }),
    planSlot({ id: "Mara", side: "neutral" }),
  ];
  const plan = prepare(state, [hero, hero], 1);
  assert.equal(plan.level, -1);
  assert.equal(plan.suggested, 5);
  assert.equal(plan.party.length, 2);
  assert.equal(plan.foes.length, 1);
  assert.equal(plan.last.expected, 16);
  const fight = buildBattle(state, plan);
  const f = fight.fighters.find((f) => f.id === "first")!;
  assert.equal(f.ac, 22);
  assert.equal(f.maxHp, 50);
  assert.equal(f.position, "Roof");
  assert.equal(f.arrival, 2);
  assert.equal(fight.fighters.find((f) => f.id === "pit")!.notes, "Fall");
  assert.equal(fight.fighters.find((f) => f.id === "Partner")!.side, "party");
  const solo = editSlot({ ...state, partyLevel: null }, "guest", {
    absent: true,
  });
  assert.equal(prepare(solo, [hero], 1).party.length, 1);
  assert.equal(prepare(solo, [], 7).level, 7);
  assert.equal(prepare(solo, [], 7).suggestedLevel, undefined);
  assert.equal(prepare(gate(), [hero], 1).suggestedLevel, 3);
  assert.equal(
    prepare(applyResponses(gate(), guards), [hero], 1).last.limits.Extreme,
    40,
  );
  assert.equal(
    prepare(applyResponses(gate(), guards), [hero], 1).suggestedLevel,
    undefined,
  );
  const linked = applyResponses(state, [
    response("first", 1),
    response("Mara", 2),
  ]);
  assert.equal(linked.slots.find((s) => s.id === "first")!.ac, 22);
  assert.equal(linked.slots.find((s) => s.id === "first")!.round, 1);
  assert.ok(linked.slots.some((s) => s.id === "pit"));
  assert.throws(() =>
    sessionSchema.parse({ ...state, slots: [state.slots[0], state.slots[0]] }),
  );
});
test("Changing an alarm updates only uncommitted arrivals, preserving individual turns, stats and spent resources", () => {
  const state = applyResponses(gate(), [
    ...guards,
    response("Guard 1", 2),
    response("Captain", 3, true),
  ]);
  const battle = buildBattle(state, prepare(state, [hero], 1));
  battle.order = ["first", "Mara", "Partner"];
  battle.current = "Mara";
  battle.phase = "act";
  battle.round = 2;
  const mara = battle.fighters.find((f) => f.id === "Mara")!;
  mara.hp = 3;
  mara.actions = 1;
  state.battle = battle;
  state.npcs[0].hp = 99;
  const revised = applyResponses(state, [...guards, response("Guard 2", 1)]);
  const merged = buildBattle(revised, prepare(revised, [hero], 1));
  assert.deepEqual(merged.order, battle.order);
  assert.deepEqual(
    merged.fighters.find((f) => f.id === "Mara"),
    mara,
  );
  assert.equal(merged.fighters.find((f) => f.id === "Guard 2")!.arrival, 2);
  assert.deepEqual(merged.fighters.map((f) => f.id).sort(), [
    "Guard 2",
    "Mara",
    "Partner",
    "first",
  ]);
  assert.equal(
    buildBattle({ ...state, battle: merged }, prepare(revised, [hero], 1))
      .fighters.length,
    4,
  );
  assert.notEqual(merged, battle);
});
test("Detection is per observer, and alternatives require a GM choice before joining", () => {
  const state = applyResponses(gate(), guards);
  state.slots = state.slots.map((s) => ({ ...s, exclusive: "patrol" }));
  const fight = buildBattle(state, prepare(state, party, 5));
  assert.ok(
    fight.fighters.filter((f) => f.kind === "npc").every((f) => f.reserve),
  );
  const sight = trackDetection(fight, "first", "Mara", "observed");
  const next = trackDetection(
    trackDetection(sight, "p2", "Mara", "undetected"),
    "first",
    "Mara",
    "hidden",
  );
  assert.equal(next.detection.length, 2);
  assert.equal(
    next.detection.find((x) => x.observer === "p2")!.state,
    "undetected",
  );
  assert.equal(fight.detection.length, 0);
});

test("Estimate early waves at the attending party’s level until the GM overrides it", () => {
  const state = applyResponses(gate(), [response("Mara")]);
  const split = party.map((p, i) => (i ? p : { ...p, level: 3 }));
  for (const p of split.slice(1))
    state.slots.push(planSlot({ id: p.id, round: 2 }));
  assert.deepEqual(
    prepare(state, split, 5).waves.map((w) => w.expected),
    [40, 20],
  );
  state.partyLevel = 5;
  assert.deepEqual(
    prepare(state, split, 5).waves.map((w) => w.expected),
    [20, 20],
  );
});
test("Live difficulty follows the PCs currently in initiative unless overridden", () => {
  const state = applyResponses(gate(), [response("Mara")]);
  const split = party.map((p, i) => (i ? p : { ...p, level: 3 }));
  const battle = buildBattle(state, prepare(state, split, 5));
  battle.order = ["Mara", "first"];
  assert.equal(currentThreat(battle, 5, false, true).expected, 40);
  assert.equal(currentThreat(battle, 5, false, false).expected, 20);
});

test("A real North Gate preview forecasts a silent bell, raised alarm and confirmed signal before merging", () => {
  const state = emptySession();
  const { value, npcs } = northGate(state.engagement, [], hero.id);
  state.npcs = npcs;
  state.engagement = value;
  const preview = () => engagementPlan(state, party, 5);
  const first = preview();
  assert.deepEqual(
    first.preview.waves.map((w) => [w.expected, w.worst]),
    [
      [40, 40],
      [40, 80],
      [40, 120],
    ],
  );
  const [bell, signal] = value.signals;
  bell.cut = true;
  assert.equal(preview().preview.last.worst, 40);
  bell.cut = false;
  state.engagement = raiseSignal(value, first.contacts, bell.id, 1);
  const next = preview();
  assert.equal(next.preview.last.expected, 80);
  state.battle = buildBattle(next.projected, next.preview);
  state.battle.order = [...party.map((p) => p.id), npcs[0].id, npcs[1].id];
  state.battle.round = 2;
  state.battle.phase = "arrivals";
  state.engagement = raiseSignal(
    state.engagement,
    first.contacts,
    signal.id,
    2,
  );
  const final = preview();
  assert.equal(final.preview.last.expected, 120);
  const merged = buildBattle(final.projected, final.preview);
  const arriving = merged.fighters.filter((f) => f.scheduled);
  assert.deepEqual(arriving.map((f) => f.name).sort(), [
    "Captain",
    "Patrol 1",
    "Patrol 2",
  ]);
  assert.ok(arriving.every((f) => f.reserve));
  assert.equal(merged.fighters.length, 9);
  assert.equal(merged.order.length, 6);
});

test("A potential signal contributes to worst overlap but cannot grant a combat turn until sent", () => {
  const state = emptySession();
  const { value, npcs } = northGate(state.engagement, [], hero.id);
  state.npcs = npcs;
  state.engagement = value;
  const start = engagementPlan(state, party, 5);
  const b = buildBattle(start.projected, start.preview);
  assert.deepEqual(
    b.fighters.filter((f) => f.kind === "npc").map((f) => f.name),
    ["Mara", "Partner"],
  );
  assert.equal(start.preview.last.worst, 120);
  state.engagement = raiseSignal(value, start.contacts, value.signals[0].id, 1);
  const raised = engagementPlan(state, party, 5);
  const active = buildBattle(raised.projected, raised.preview);
  assert.deepEqual(
    active.fighters.filter((f) => f.kind === "npc").map((f) => f.name),
    ["Mara", "Partner", "Patrol 1", "Patrol 2"],
  );
});

test("A guest awaiting a signal cannot supply actions or enlarge the party's budget", () => {
  const state = applyResponses(gate(), [
    ...guards,
    { ...response("first", 2, true), awaitingSignal: true },
  ]);
  const plan = prepare(state, party, 1);
  assert.equal(plan.party.length, 3);
  assert.equal(
    buildBattle(state, plan).fighters.some((f) => f.id === hero.id),
    false,
  );
});

test("Conditional PCs deploy without increasing the party budget until admitted", () => {
  const players = [hero, { ...party[1], level: 6 }, { ...party[2], level: 6 }];
  const state = applyResponses(gate(), [
    response("p2", 1, true),
    { ...response("p3"), exclusive: "bridge" },
  ]);
  const plan = prepare(state, players, 1);
  assert.equal(plan.level, 5);
  assert.deepEqual(
    plan.party.map((p) => p.id),
    ["first"],
  );
  assert.equal(plan.last.limits.Moderate, 20);
  const encounter = beginEncounter(state, plan);
  assert.deepEqual(
    encounter.original!.participants.map((p) => [p.id, p.reserve]),
    [
      ["first", false],
      ["p2", true],
      ["p3", true],
    ],
  );
  const roll = { skill: "Perception", total: 18, reaction: false };
  encounter.battle = beginInitiative(
    setInitiative(encounter.battle!, hero.id, roll),
  );
  assert.equal(mergeThreat(encounter, prepare(encounter, players, 1))!.pcs, 1);
  for (const id of ["p2", "p3"]) {
    encounter.battle = admitReserve(
      setInitiative(encounter.battle, id, roll),
      id,
      1,
    );
    const expected = id === "p2" ? 2 : 3;
    const next = prepare(encounter, players, 1);
    assert.equal(next.last.pcs, expected);
    assert.equal(mergeThreat(encounter, next)!.pcs, expected);
    assert.equal(currentThreat(encounter.battle, 5, false).pcs, expected);
  }
  assert.equal(encounter.original!.participants[1].reserve, true);
});

test("A closed route cannot remove a confirmed responder or count a defeated guard as an active threat", () => {
  const state = emptySession();
  const { value, npcs } = northGate(state.engagement, [], hero.id);
  state.npcs = npcs;
  const initial = engagementPlan({ ...state, engagement: value }, party, 5);
  state.engagement = raiseSignal(
    value,
    initial.contacts,
    value.signals[0].id,
    1,
  );
  const preview = engagementPlan(state, party, 5);
  const battle = buildBattle(preview.projected, preview.preview);
  battle.round = 3;
  battle.phase = "arrivals";
  battle.order = battle.fighters.map((f) => f.id);
  battle.fighters.find((f) => f.id === npcs[1].id)!.out = true;
  state.battle = battle;
  state.engagement.routes[0].open = false;
  const after = engagementPlan(state, party, 5);
  assert.equal(after.contacts.find((p) => p.id === npcs[2].id)?.arrived, 2);
  assert.equal(
    after.contacts.some((p) => p.id === npcs[1].id),
    false,
  );
  assert.equal(after.preview.last.expected, 60);
});

test("Adding a second fight preserves the first lineup and includes all current foes in the combined threat", () => {
  const state = applyResponses(gate(), guards);
  const original = beginEncounter(state, prepare(state, party, 5));
  assert.equal(original.original!.expected, 40);
  original.battle!.order = ["first", "Mara", "Partner"];
  original.battle!.phase = "act";
  original.battle!.current = "Mara";
  const changed = applyResponses(original, [response("Captain")]);
  const plan = prepare(changed, party, 5);
  const merged = beginEncounter(changed, plan);
  assert.deepEqual(merged.original, original.original);
  assert.equal(mergeThreat(changed, plan)!.worst, 80);
  assert.equal(merged.battle!.fighters.length, 7);
  assert.deepEqual(
    sessionSchema
      .parse(merged)
      .original!.participants.filter((p) => p.side === "opposition")
      .map((p) => p.name),
    ["Mara", "Partner"],
  );
});

test("Revising a partially rolled lineup preserves entered totals while adding and removing combatants", () => {
  const first = applyResponses(gate(), guards);
  const battle = buildBattle(first, prepare(first, [hero], 5));
  battle.order = ["Mara", "Partner", "first"];
  battle.fighters.find((f) => f.id === "Mara")!.initiative = 21;
  const revise = applyResponses({ ...first, battle }, [
    response("Mara"),
    response("Captain"),
  ]);
  const next = buildBattle(revise, prepare(revise, [hero], 5));
  assert.deepEqual(next.fighters.map((f) => f.id).sort(), [
    "Captain",
    "Mara",
    "first",
  ]);
  assert.equal(next.fighters.find((f) => f.id === "Mara")!.initiative, 21);
  assert.ok(next.order.includes("Captain"));
  assert.ok(!next.order.includes("Partner"));
});

test("Reinforcements during initiative preserve hidden and anonymous PCs, effects and GM rulings", () => {
  const players = party.slice(0, 2);
  const state = gate();
  state.battle = buildBattle(state, prepare(state, players, 5));
  const [hidden, masked] = state.battle.fighters;
  hidden.visibility = "hidden";
  hidden.position = "Behind the wall";
  hidden.notes = "Unseen";
  hidden.ac = 22;
  masked.visibility = "anonymous";
  masked.alias = "Rider";
  masked.effects = [
    { label: "Prone", public: true, value: 1, timing: "manual" },
  ];
  const revised = applyResponses(state, guards);
  const next = beginEncounter(revised, prepare(revised, players, 5));
  assert.deepEqual(playerDisplay(next).battle!.order, [
    { name: "Rider", current: false, effects: [{ label: "Prone", value: 1 }] },
  ]);
  assert.deepEqual(next.battle!.fighters.slice(0, 2), [hidden, masked]);
});

test("Rechecking a due reserve keeps its roll and card while updating arrival conditions", () => {
  const state = applyResponses(gate(), [response("Mara", 1, true)]);
  const battle = buildBattle(state, prepare(state, [hero], 5));
  battle.phase = "arrivals";
  battle.order = [hero.id];
  battle.round = 2;
  state.battle = setInitiative(battle, "Mara", {
    skill: "Stealth",
    total: 24,
    bonus: 8,
    reaction: true,
  });
  const mara = state.battle.fighters[1];
  mara.visibility = "anonymous";
  mara.alias = "Masked guard";
  mara.hp = 7;
  mara.notes = "Stay out of sight";
  const later = applyResponses(state, [response("Mara", 3)]);
  const revised = beginEncounter(later, prepare(later, [hero], 5));
  assert.deepEqual(revised.battle!.fighters[1], {
    ...mara,
    arrival: 3,
    scheduled: true,
  });
  const conditional = applyResponses(revised, [
    { ...response("Mara"), exclusive: "patrol" },
  ]);
  const next = buildBattle(conditional, prepare(conditional, [hero], 5));
  assert.deepEqual(next.fighters[1], {
    ...mara,
    arrival: 2,
    exclusive: "patrol",
  });
  assert.equal(mara.arrival, 1);
  assert.ok(admitReserve(next, "Mara", 2).order.includes("Mara"));
  const ally = editSlot(conditional, "Mara", {
    side: "party",
    batch: "escorts",
  });
  const plan = prepare(ally, [hero], 5);
  const joined = admitReserve(buildBattle(ally, plan), "Mara", 2);
  assert.equal(plan.last.worst, 0);
  assert.equal(currentThreat(joined, 5, false).expected, 0);
  const guard = joined.fighters.find((f) => f.id === "Mara")!;
  assert.equal(guard.side, "party");
  assert.equal(guard.batch, "escorts");
  assert.equal(guard.initiative, 24);
  assert.equal(guard.alias, "Masked guard");
  assert.equal(mara.side, "opposition");
});

test("Recurring groups keep injuries while missing and dead members stay out of the fight", () => {
  const state = applyResponses(gate(), [...guards, response("Captain")]);
  state.aftermath.roster = ["Mara", "Partner", "Captain"].map((id, i) => ({
    id,
    hp: i === 0 ? 7 : 0,
    tempHp: 0,
    shield: 0,
    hardness: 0,
    regeneration: 0,
    significant: i === 0,
    effects: [],
    spent: [1],
    ammo: 0,
    status: i === 0 ? "Available" : i === 1 ? "Missing" : "Dead",
    morale: "Avoid the bell",
  }));
  const plan = prepare(state, party, 5);
  assert.equal(plan.last.expected, 20);
  const next = buildBattle(state, plan);
  const restored = next.fighters.find((f) => f.id === "Mara")!;
  assert.equal(restored.hp, 7);
  assert.deepEqual(restored.spent, [1]);
  assert.equal(restored.ammo, 0);
  assert.equal(restored.acted, 0);
  assert.equal(
    engagementPlan(state, party, 5).contacts.some(
      (p) => p.id === "Partner" || p.id === "Captain",
    ),
    false,
  );
});

test("A companion deploys with its PC, survives a signal replan and adds no extra PC or opposing XP", () => {
  const state = editSlot(applyResponses(gate(), guards), "Partner", {
    minion: { controller: hero.id, bond: "Mounted companion" },
  });
  const saved = sessionSchema.parse(state);
  const plan = prepare(saved, [hero], 5);
  assert.equal(plan.last.expected, 20);
  assert.equal(plan.party.length, 1);
  assert.equal(plan.last.limits.Moderate, 20);
  assert.equal(
    engagementPlan(saved, [hero], 5).contacts.some((f) => f.id === "Partner"),
    false,
  );
  const b = buildBattle(saved, plan);
  const partner = b.fighters.find((f) => f.id === "Partner")!;
  assert.equal(partner.controller, hero.id);
  assert.equal(partner.bond, "Mounted companion");
  assert.equal(partner.side, "party");
  assert.equal(prepare(saved, [], 5).opposition.length, 1);
  b.order = [hero.id, "Mara"];
  b.current = hero.id;
  b.phase = "act";
  partner.hp = 7;
  const alarm = applyResponses({ ...saved, battle: b }, [response("Captain")]);
  const merged = beginEncounter(alarm, prepare(alarm, [hero], 5));
  assert.deepEqual(
    merged.battle!.fighters.find((f) => f.id === partner.id),
    partner,
  );
  assert.equal(merged.battle!.fighters.filter((f) => f.controller).length, 1);
  const reassigned = editSlot(saved, "Partner", {
    minion: { controller: "absent", bond: "Familiar" },
  });
  assert.equal(
    buildBattle(reassigned, prepare(reassigned, [hero], 5)).fighters.length,
    2,
  );
  assert.throws(() =>
    sessionSchema.parse({
      ...state,
      battle: { ...b, order: [hero.id, partner.id] },
    }),
  );
});

test("A delayed controller's minion never joins early or gains a reinforcement turn", () => {
  let state = editSlot(gate(), hero.id, { round: 3 });
  state = editSlot(state, "Mara", {
    minion: { controller: hero.id, bond: "Summon" },
  });
  const b = buildBattle(state, prepare(state, [hero], 5));
  assert.equal(b.fighters[1].arrival, 3);
  assert.equal(b.fighters[1].side, "party");
  b.phase = "arrivals";
  const updated = editSlot({ ...state, battle: b }, "Partner", {
    minion: { controller: hero.id, bond: "Companion" },
  });
  const next = buildBattle(updated, prepare(updated, [hero], 5));
  const added = next.fighters.find((f) => f.id === "Partner")!;
  assert.equal(added.controller, hero.id);
  assert.equal(added.reserve, false);
  assert.equal(added.arrival, 3);
});
