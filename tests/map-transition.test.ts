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
