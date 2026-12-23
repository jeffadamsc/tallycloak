import { test } from "node:test";
import assert from "node:assert/strict";
import {
  engagementSchema,
  northGate,
  preview,
  responses,
  canRaise,
  raiseSignal,
  resetEngagement,
  snapshotGroup,
  deployGroup,
  moveGroup,
  type Contact,
  type Engagement,
} from "../packages/domain/engagement.ts";
import { cost } from "../packages/domain/encounters.ts";
import { createNpc } from "../packages/domain/npcs.ts";

const empty = () => engagementSchema.parse({});
const rogue = { id: "pc", name: "Rogue", location: "Gate", pc: true };
function gate() {
  const { value, npcs } = northGate(empty(), [], rogue.id);
  const people = [rogue, ...npcs.map((n) => ({ ...n, pc: false }))];
  const [bell, signal] = value.signals;
  return { value, npcs, people, bell, signal };
}

test("North Gate lists only the actual sentries until warnings are sent, and budgets both possible waves", () => {
  const { value, people, npcs, bell, signal } = gate();
  const [mara, partner, first, second, captain, gaoler] = npcs;
  const plan = responses(value, people, 1);
  assert.deepEqual(
    plan.map(({ id, round, reserve }) => [id, round, reserve]),
    [
      ["pc", 1, false],
      [mara.id, 1, false],
      [partner.id, 1, false],
      [first.id, 2, true],
      [second.id, 2, true],
      [captain.id, 3, true],
    ],
  );
  assert.match(plan[0].reason, /Initiat/);
  assert.match(plan[1].reason, /Target/);
  assert.match(plan[2].reason, /see/i);
  const out = preview(value, people, 1).find(
    (row) => row.person.id === gaoler.id,
  )!;
  assert.equal(out.status, "Staying out");
  assert.match(out.reason, /barricade/i);
  function xp(state: Engagement, round: number) {
    return responses(state, people, round).reduce((acc, p) => {
      const n = npcs.find((n) => n.id === p.id);
      return (
        acc + (n && !p.reserve && p.round <= round ? cost(n.level, 5)! : 0)
      );
    }, 0);
  }
  assert.equal(xp(value, 1), 40);
  const silenced = structuredClone(value);
  silenced.signals[0].cut = true;
  assert.equal(responses(silenced, people, 1).length, 3);
  assert.throws(() => raiseSignal(silenced, people, bell.id, 1));
  assert.throws(() => raiseSignal(value, people, signal.id, 2));
  assert.throws(() => raiseSignal(value, people, "missing", 1));
  const rang = raiseSignal(value, people, bell.id, 1);
  assert.equal(bell.sent, undefined);
  assert.equal(xp(rang, 1), 40);
  assert.equal(xp(rang, 2), 80);
  assert.equal(xp(rang, 3), 80);
  assert.equal(canRaise(signal, responses(rang, people, 1), 1), false);
  assert.throws(() => raiseSignal(rang, people, bell.id, 2));
  assert.equal(preview(rang, people, 1)[3].status, "Approaching");
  const called = raiseSignal(rang, people, signal.id, 2);
  assert.equal(xp(called, 3), 120);
  assert.equal(preview(called, people, 3)[5].status, "Fighting now");
  assert.deepEqual(
    engagementSchema.parse(JSON.parse(JSON.stringify(called))),
    called,
  );
});

test("A warning survives cutting the rope and a closed route. Recheck movement by the fastest open detour", () => {
  const { value, people, bell, npcs } = gate();
  const route = value.routes[0];
  route.open = false;
  const rang = raiseSignal(value, people, bell.id, 1);
  assert.equal(preview(rang, people, 2)[3].status, "Alerted");
  assert.match(preview(rang, people, 2)[3].reason, /blocked/i);
  assert.equal(responses(rang, people, 2).length, 3);
  rang.signals[0].cut = true;
  rang.routes[0].sound = false;
  rang.routes.push(
    { ...route, from: "Gate", to: "Yard", open: true, rounds: 2 },
    { ...route, from: "Courtyard", to: "Yard", open: true, rounds: 1 },
  );
  const detour = responses(rang, people, 2);
  assert.equal(detour[3].round, 4);
  assert.equal(detour[4].reserve, false);
  assert.equal(detour[5].round, 5);
  rang.routes[0].open = true;
  assert.equal(responses(rang, people, 2)[3].round, 2);
  assert.match(responses(rang, people, 2)[3].reason, /Bell heard/);
  const quiet = raiseSignal({ ...value, routes: [] }, people, bell.id, 1);
  quiet.routes = rang.routes;
  assert.ok(!responses(quiet, people, 3).some((p) => p.id === npcs[2].id));
  assert.equal(preview(quiet, people, 3)[3].status, "Unaware");
  const reset = resetEngagement(rang);
  assert.deepEqual(responses(reset, people, 1), []);
  assert.deepEqual(reset.signals, value.signals);
  for (const key of ["groups", "overrides", "routes", "templates"] as const)
    assert.deepEqual(reset[key], rang[key]);
  assert.ok(rang.signals[0].sent);
});

const people: Contact[] = [
  rogue,
  ...["A", "B", "C", "D"].map((id) => ({
    id,
    name: id,
    pc: false,
    location: "Tower",
  })),
];
const bridge = {
  from: "Gate",
  to: "Tower",
  rounds: 1,
  sight: true,
  sound: true,
};
test("Isolating a target, direct group engagement and cycles never duplicate people or summon missing members", () => {
  const state = engagementSchema.parse({
    target: "pc",
    routes: [bridge],
    groups: [
      {
        id: "watch",
        name: "Watch",
        members: ["A", "B", "C", "missing"],
        order: { kind: "sight" },
      },
      {
        id: "reinforcements",
        name: "Relief",
        members: ["A", "B"],
        order: { kind: "noise", delay: 4 },
      },
    ],
    overrides: [
      { id: "C", order: { kind: "ally", ref: "D" } },
      { id: "D", order: { kind: "ally", ref: "C" } },
    ],
  });
  assert.deepEqual(
    responses({ ...state, linked: false }, people, 1).map((p) => p.id),
    ["pc"],
  );
  const response = responses(state, [...people, ...people], 1);
  assert.deepEqual(
    response.map((p) => p.round),
    [1, 2, 2],
  );
  assert.equal(preview(state, people, 1)[4].status, "Alerted");
  const engaged = { ...state, target: "", group: "watch", start: 3 };
  assert.deepEqual(
    responses(engaged, people, 3).map((p) => p.id),
    ["A", "B", "C", "D"],
  );
  assert.match(responses(engaged, people, 3)[3].reason, /C/);
  assert.deepEqual(responses({ ...engaged, group: "missing" }, people, 3), []);
  assert.deepEqual(responses({ ...state, target: "missing" }, people, 1), []);
  assert.deepEqual(
    responses({ ...state, initiator: "A", target: "" }, people, 1).map(
      (p) => p.id,
    ),
    ["A", "B"],
  );
});

test("Group defaults keep player choice independent and allow individual delays, alternatives, perception checks and refusals", () => {
  const state = engagementSchema.parse({
    target: "A",
    routes: [bridge],
    groups: [
      {
        id: "g",
        name: "G",
        members: ["pc", "B", "C", "D"],
        order: { kind: "join" },
      },
    ],
    overrides: [
      {
        id: "B",
        order: {
          kind: "noise",
          perception: "check",
          delay: 2,
          exclusive: "scout",
        },
      },
      { id: "C", order: { kind: "sight", perception: "missed" } },
      { id: "D", order: { kind: "hold" } },
    ],
  });
  const rows = preview(state, people, 1);
  assert.equal(rows[0].status, "Alerted");
  assert.match(rows[0].reason, /player/i);
  assert.equal(rows[2].response?.reserve, true);
  assert.equal(rows[2].response?.exclusive, "scout");
  assert.match(rows[2].reason, /check/i);
  assert.equal(rows[2].response?.round, 3);
  assert.equal(rows[3].status, "Unaware");
  for (const kind of ["flee", "negotiate", "neutral", "hold"] as const) {
    state.overrides[2].order.kind = kind;
    assert.equal(preview(state, people, 1)[4].status, "Staying out");
  }
  state.overrides = [];
  assert.deepEqual(
    responses(state, people, 1).map((p) => p.id),
    ["A", "B", "C", "D"],
  );
  state.overrides = engagementSchema.parse({
    overrides: [{ id: "pc", order: { kind: "join" } }],
  }).overrides;
  assert.equal(responses(state, people, 1).at(-1)?.id, "pc");
  state.routes[0].sound = false;
  state.routes[0].sight = false;
  state.overrides = [];
  assert.equal(preview(state, people, 1)[0].status, "Unaware");
});

test("Signal cycles require an actual sender. A later firm call takes priority over speculation", () => {
  const state = engagementSchema.parse({
    target: "pc",
    routes: [bridge],
    signals: [
      { id: "s", name: "Horn", sender: "A" },
      { id: "t", name: "Drum", sender: "B" },
      { id: "u", name: "Whistle" },
    ],
    groups: [
      {
        id: "a",
        name: "A",
        members: ["A"],
        order: { kind: "signal", ref: "t" },
      },
      {
        id: "b",
        name: "B",
        members: ["B"],
        order: { kind: "signal", ref: "s" },
      },
      {
        id: "c",
        name: "C",
        members: ["C", "D"],
        order: { kind: "signal", ref: "u" },
      },
      {
        id: "d",
        name: "D",
        members: ["D"],
        order: { kind: "noise", delay: 2 },
      },
    ],
  });
  const calls = responses(state, people, 1);
  assert.deepEqual(
    calls.map((p) => [p.id, p.round, p.reserve]),
    [
      ["pc", 1, false],
      ["C", 2, true],
      ["D", 4, false],
    ],
  );
  assert.equal(responses(state, people, 4)[1].round, 4);
  assert.equal(
    responses(raiseSignal(state, people, "u", 1), people, 1)[2].round,
    2,
  );
  state.routes[0].sound = false;
  assert.equal(responses(state, people, 1).length, 1);
  state.routes[0].sight = false;
  assert.equal(preview(state, people, 1)[1].status, "Unaware");
});

test("A reusable mixture snapshots statistics and orders. Bringing in the real group keeps identities and missing members", () => {
  const a = createNpc("guard", 2, "a");
  const b = createNpc("caster", 4, "b");
  const c = createNpc("scout", 1, "c");
  const state = engagementSchema.parse({
    groups: [
      {
        id: "group",
        name: "Watch",
        members: ["a", "b", "missing"],
        order: { kind: "ally", ref: "b" },
      },
    ],
    overrides: [
      { id: "a", order: { kind: "ally", ref: "b" } },
      { id: "c", order: { kind: "noise" } },
    ],
  });
  const saved = snapshotGroup(state, [a, b, c], "group", "Gate detail");
  a.actions[0].name = "Edited";
  assert.equal(state.templates.length, 0);
  const [template] = saved.templates;
  assert.equal(template.name, "Gate detail");
  assert.notEqual(template.npcs[0].actions[0].name, "Edited");
  b.location = "Last seen at the inn";
  const available = [a, c].map((n) => ({ ...n, pc: false }));
  const brought = moveGroup(saved, [a, b, c], "group", "Gate", available);
  assert.deepEqual(
    brought.map((n) => [n.id, n.location]),
    [
      ["a", "Gate"],
      ["b", "Last seen at the inn"],
      ["c", ""],
    ],
  );
  assert.equal(a.location, "");
  const fresh = deployGroup(saved, [a, c], template.id, "Tower");
  assert.deepEqual(
    fresh.npcs.map((n) => n.role),
    ["guard", "scout", "guard", "caster"],
  );
  const [, , guard, caster] = fresh.npcs;
  assert.equal(guard.location, "Tower");
  assert.equal(new Set([...fresh.npcs, b].map((n) => n.id)).size, 5);
  assert.deepEqual(fresh.value.groups[1].members, [guard.id, caster.id]);
  assert.equal(fresh.value.groups[1].order.ref, caster.id);
  assert.equal(fresh.value.overrides.at(-1)?.id, guard.id);
  assert.equal(fresh.value.overrides.at(-1)?.order.ref, caster.id);
  assert.equal(fresh.value.overrides.length, 3);
  guard.actions[0].name = "Independent";
  assert.notEqual(template.npcs[0].actions[0].name, "Independent");
  assert.throws(() => snapshotGroup(state, [c], "group", "Empty"));
  assert.throws(() => deployGroup(saved, [a], "absent", "Gate"));
  assert.throws(() => moveGroup(saved, [a], "absent", "Gate", available));
  assert.throws(() =>
    deployGroup(saved, Array(499).fill(a), template.id, "Gate"),
  );
});

test("Persisted settings bound lengths and identities, and reject broken templates", () => {
  const group = { id: "g", name: "Group", members: ["A"] };
  for (const invalid of [
    { groups: [group, group] },
    { groups: [{ ...group, members: ["A", "A"] }] },
    { routes: [{ ...bridge, rounds: -1 }] },
    {
      overrides: [
        { id: "p", order: { kind: "signal", ref: "long".repeat(100) } },
      ],
    },
    { templates: [{ id: "t", name: "Bad", npcs: [{}] }] },
  ])
    assert.equal(engagementSchema.safeParse(invalid).success, false);
  const { value, npcs } = northGate(empty(), []);
  assert.equal(
    responses(
      value,
      npcs.map((n) => ({ ...n, pc: false })),
      1,
    ).length,
    5,
  );
  assert.throws(() => northGate(value, Array(495).fill(npcs[0])));
});

test("Only unsent signals and their dependents wait for an alarm. Other reserves remain independent", () => {
  const state = engagementSchema.parse({
    target: "pc",
    routes: [bridge],
    signals: [{ id: "s", name: "Alarm" }],
    overrides: [
      { id: "A", order: { kind: "signal", ref: "s" } },
      { id: "B", order: { kind: "ally", ref: "A" } },
      { id: "C", order: { kind: "sight", perception: "check" } },
      { id: "D", order: { kind: "noise", exclusive: "branch" } },
    ],
  });
  const plan = responses(state, people, 1);
  assert.deepEqual(
    plan.filter((r) => r.awaitingSignal).map((p) => p.id),
    ["A", "B"],
  );
  assert.equal(plan.filter((r) => r.reserve).length, 4);
  const raised = responses(raiseSignal(state, people, "s", 1), people, 1);
  assert.ok(raised.every((r) => r.awaitingSignal === undefined));
  assert.deepEqual(
    raised.filter((r) => r.reserve).map((p) => p.id),
    ["C", "D"],
  );
  const gatePlan = gate();
  const bell = raiseSignal(
    gatePlan.value,
    gatePlan.people,
    gatePlan.bell.id,
    1,
  );
  assert.deepEqual(
    responses(bell, gatePlan.people, 1)
      .filter((r) => r.awaitingSignal)
      .map((p) => p.id),
    [gatePlan.npcs[4].id],
  );
});

test("Interrupted signals explain why the patrol and captain stay out, without suppressing a prior warning", () => {
  const { value, people, bell } = gate();
  const quiet = structuredClone(value);
  quiet.signals[0].cut = true;
  assert.match(preview(quiet, people, 1)[3].reason, /Bell.*silenced/);
  assert.match(preview(quiet, people, 1)[5].reason, /Patrol 1/);
  const missing = { ...value, signals: [] };
  assert.match(preview(missing, people, 1)[3].reason, /missing/);
  value.routes[0].sound = false;
  const unheard = raiseSignal(value, people, bell.id, 1);
  assert.match(preview(unheard, people, 1)[3].reason, /Bell.*not heard/);
  assert.equal(responses(unheard, people, 1).length, 3);
});

test("Reopening a route in round three starts travel then and does not backdate arrival or signaling", () => {
  const { value, people, bell, signal } = gate();
  value.routes[0].open = false;
  const rang = raiseSignal(value, people, bell.id, 1);
  const reopened = engagementSchema.parse({
    ...rang,
    routes: [
      { ...value.routes[0], open: true, opened: 3 },
      ...value.routes.slice(1),
    ],
  });
  const plan = responses(reopened, people, 3);
  assert.deepEqual(
    plan.map((p) => p.round),
    [1, 1, 1, 4, 4, 5],
  );
  assert.equal(canRaise(signal, plan, 3), false);
  assert.equal(canRaise(signal, plan, 4), true);
  const next = resetEngagement(reopened);
  assert.deepEqual(next.routes[0], { ...value.routes[0], open: true });
});

test("A confirmed patrol still signals after its old route is blocked", () => {
  const { value, npcs, people, bell, signal } = gate();
  const rang = raiseSignal(value, people, bell.id, 1);
  const [, , , , captain] = npcs;
  const patrol = new Set([npcs[2].id, npcs[3].id]);
  const contacts = people.map((p) =>
    patrol.has(p.id) ? { ...p, arrived: 2 } : p,
  );
  rang.routes[0].open = false;
  assert.equal(canRaise(signal, responses(rang, people, 3), 3), false);
  const plan = responses(rang, contacts, 3);
  assert.deepEqual(
    plan.filter((p) => patrol.has(p.id)).map((p) => [p.round, p.reserve]),
    [
      [2, false],
      [2, false],
    ],
  );
  assert.equal(canRaise(signal, plan, 3), true);
  const called = raiseSignal(rang, contacts, signal.id, 3);
  const response = responses(called, contacts, 3).find(
    (p) => p.id === captain.id,
  );
  assert.equal(response?.round, 4);
  assert.equal(response?.reserve, false);
});

test("Simultaneous independent checks beat unsent signals for a responder and its allies in either group order", () => {
  const signal = {
    id: "a",
    name: "Alarm",
    members: ["A"],
    order: { kind: "signal", ref: "horn" },
  };
  const lookout = {
    id: "b",
    name: "Lookout",
    members: ["A"],
    order: { kind: "sight", perception: "check" },
  };
  for (const groups of [
    [signal, lookout],
    [lookout, signal],
  ]) {
    const state = engagementSchema.parse({
      target: "pc",
      routes: [bridge],
      signals: [{ id: "horn", name: "Horn" }],
      groups,
      overrides: [{ id: "B", order: { kind: "ally", ref: "A" } }],
    });
    const plan = responses(state, people, 1);
    assert.deepEqual(
      plan.slice(1).map((p) => [p.id, p.round, p.reserve, p.awaitingSignal]),
      [
        ["A", 2, true, undefined],
        ["B", 3, true, undefined],
      ],
    );
    assert.match(plan[1].reason, /GM perception check/);
  }
});
