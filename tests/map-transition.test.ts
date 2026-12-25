import { planSlot } from "../packages/domain/gm-session.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { bank } from "./bank-fixture.ts";
import {
  previewTransition,
  type Transition,
} from "../packages/domain/map-transition.ts";
import { directMap, mapView } from "../packages/domain/map-play.ts";
function fixture() {
  const b = bank();
  let current = b.location;
  function review(
    i: number,
    action: Transition["action"],
    extra: Partial<Transition> = {},
  ) {
    return previewTransition(current, b.state, b.party, b.setup(i), {
      action,
      plan: b.shifts[i],
      ...extra,
    });
  }
  function step(
    i: number,
    action: Transition["action"],
    extra: Partial<Transition> = {},
  ) {
    const p = review(i, action, extra);
    assert.ok(p.next, JSON.stringify(p.issues));
    current = p.next;
    return current;
  }
  return { ...b, review, step };
}
test("One guard, two assignments", () => {
  const { location, step, review, shifts, party } = fixture();
  const day = step(0, "start");
  assert.equal(location.run.plan.tokens.length, 0);
  assert.equal(
    mapView(day.run, party[0].id, {})!.tokens.some((t) => t.name === "Guest"),
    true,
  );
  const issue = review(1, "start");
  assert.equal(issue.next, undefined);
  const night = step(1, "start", {
    govern: [{ participant: "guard", plan: shifts[1] }],
    move: ["guard"],
  });
  const figures = night.run.plan.tokens;
  assert.equal(figures.filter((t) => t.npc === "guard").length, 1);
  assert.equal(figures.find((t) => t.npc)?.name, "Porter");
  assert.deepEqual(
    figures.find((t) => t.seat),
    day.run.plan.tokens.find((t) => t.seat),
  );
  assert.equal(
    step(1, "suspend").run.plan.tokens.find((t) => t.npc)?.name,
    "Bank guard",
  );
  assert.ok(!step(0, "complete").run.plan.tokens.some((t) => t.npc));
});
test("Resume versus a new shift", () => {
  const { step, at, shifts, review } = fixture();
  const night = step(1, "start");
  const token = night.run.plan.tokens.find((t) => t.npc)!;
  directMap(night.run, { action: "place", token: token.id, to: at(10) });
  const layer = night.run.plan.layers[0];
  directMap(night.run, { action: "unlock", layer: layer.id, x: 8, y: 4 });
  step(1, "suspend");
  const back = step(1, "resume");
  assert.equal(back.run.plan.tokens.find((t) => t.npc)?.x, 10);
  assert.equal(
    back.run.plan.layers[0].looks[0].tiles["8,4"].object!.locked,
    false,
  );
  step(1, "suspend");
  assert.equal(review(1, "start").next, undefined);
  assert.equal(
    step(1, "start", { restart: true }).run.plan.layers[0].looks[0].tiles["8,4"]
      .object!.locked,
    true,
  );
  step(2, "start");
  step(2, "deploy", { participant: "one" });
  const after = step(2, "deploy", { participant: "two", to: at(11) });
  assert.deepEqual(
    after.occurrences.find((o) => o.plan === shifts[2])!.reserves,
    ["three"],
  );
  assert.equal(
    step(0, "start", {
      replace: [shifts[1]],
      skip: ["lock"],
    }).run.plan.tokens.filter((t) => t.npc).length,
    3,
  );
});
test("Blocked arrivals and departed seats need review", () => {
  const { review, location, party, step } = fixture();
  location.run.plan.layers[0].looks[0].tiles["2,4"] = { floor: "void" };
  party.length = 0;
  assert.equal(review(0, "start").next, undefined);
  assert.equal(
    step(0, "start", { hold: ["guard", "a".repeat(32)] }).run.plan.tokens
      .length,
    1,
  );
});
test("A missing or dead guard cannot be restored, and an expired seat does not block another shift", () => {
  const { step, review, state, party } = fixture();
  const day = step(0, "start");
  party.length = 0;
  day.run.plan.tokens = day.run.plan.tokens.filter((t) => !t.seat);
  const live = step(2, "start");
  assert.ok(live.run.plan.tokens.every((t) => !t.seat));
  step(0, "suspend");
  state.aftermath.roster.push({
    id: "guard",
    status: "Dead",
    hp: 0,
    tempHp: 0,
    morale: "",
    shield: 0,
    hardness: 0,
    regeneration: 0,
    spent: [],
    effects: [],
    significant: false,
  });
  assert.equal(review(0, "resume").next, undefined);
  const back = step(0, "resume", { hold: ["guard", "a".repeat(32)] });
  assert.ok(!back.run.plan.tokens.some((t) => t.npc === "guard"));
});

test("Changing shifts never restores a manually released seat", () => {
  const { step, party } = fixture();
  const day = step(0, "start");
  directMap(day.run, {
    action: "assign",
    token: day.run.plan.tokens.find((t) => t.seat)!.id,
    seat: "",
  });
  const other = step(2, "start");
  assert.equal(
    other.run.plan.tokens.some((t) => t.seat === party[0].id),
    false,
  );
});
test("A removed guard and an absent party entry need a new decision", () => {
  const b = bank();
  const plan = b.shifts[0],
    day = b.state.savedEncounters!.find((p) => p.id === plan)!;
  day.slots[0].absent = true;
  const seat = b.party[0].id;
  day.slots.push(planSlot({ id: seat, absent: true }));
  const setup = b.setup(0);
  setup.placements[1] = { kind: "entry", id: "entry", at: b.at(4) };
  const run = (hold: string[] = []) =>
    previewTransition(b.location, b.state, b.party, setup, {
      plan,
      action: "start",
      entries: [{ entry: "entry", seat }],
      hold,
    });
  assert.deepEqual(
    run()
      .issues.map((i) => i.id)
      .sort(),
    [seat, "guard"].sort(),
  );
  const result = run([seat, "guard"]);
  assert.ok(result.next);
  assert.ok(result.next.run.plan.tokens.every((t) => !t.seat && !t.npc));
});
test("The current assignment and the new post are independent", () => {
  const { step, shifts } = fixture();
  step(0, "start");
  const night = step(1, "start", {
    move: ["guard"],
    govern: [{ participant: "guard", plan: shifts[0] }],
  });
  const guard = night.run.plan.tokens.find((t) => t.npc === "guard")!;
  assert.equal(guard.name, "Bank guard");
  assert.equal(guard.x, 3);
  const released = step(0, "withdraw", { participant: "guard" });
  assert.equal(released.run.plan.tokens.find((t) => t.npc === "guard")?.x, 3);
  assert.equal(
    step(1, "withdraw", { participant: "guard" }).run.plan.tokens.some(
      (t) => t.npc === "guard",
    ),
    false,
  );
});
test("The second shift keeps its posted guard after the first withdraws", () => {
  const { step, shifts } = fixture();
  step(0, "start");
  step(1, "start", { govern: [{ participant: "guard", plan: shifts[0] }] });
  const active = step(0, "withdraw", { participant: "guard" });
  assert.equal(
    active.run.plan.tokens.filter((t) => t.npc === "guard").length,
    1,
  );
});
test("A companion waits for an independent available controller", () => {
  for (const changes of [
    { awaitingSignal: true },
    { round: 4 },
    { reserve: true },
    { minion: { controller: "one", bond: "Companion" as const } },
    { absent: true },
  ]) {
    const b = bank();
    const plan = b.shifts[2];
    b.state.slots = [
      planSlot({ id: "one", minion: { controller: "two", bond: "Companion" } }),
      planSlot({ id: "two", ...changes }),
    ];
    const setup = b.setup(2);
    setup.placements = setup.placements.slice(0, 1);
    const review = previewTransition(b.location, b.state, b.party, setup, {
      action: "start",
      plan,
    });
    assert.ok(
      review.issues.some((i) => i.id === "one" && i.choices.includes("hold")),
      JSON.stringify(changes),
    );
    assert.ok(
      previewTransition(b.location, b.state, b.party, setup, {
        action: "start",
        plan,
        hold: ["one"],
      }).next,
    );
  }
});
test("Competing orders name controllers, signals, arrival rules and miniatures", () => {
  const b = bank();
  const plan = b.shifts[1];
  const night = b.state.savedEncounters!.find((p) => p.id === plan)!;
  night.slots[0] = planSlot({
    id: "guard",
    minion: { controller: b.party[0].id, bond: "Companion" },
    round: 3,
    awaitingSignal: true,
    exclusive: "Gate",
  });
  const day = previewTransition(b.location, b.state, b.party, b.setup(0), {
    action: "start",
    plan: b.shifts[0],
  }).next!;
  const setup = b.setup(1);
  setup.placements[0].art = "scholar";
  const issue = previewTransition(day, b.state, b.party, setup, {
    action: "start",
    plan,
  }).issues.find((i) => i.id === "guard")!;
  assert.doesNotMatch(issue.message, new RegExp(b.party[0].id));
  for (const detail of ["PC", "signal", "round 3", "Gate", "scholar"])
    assert.ok(issue.message.includes(detail), issue.message);
});
