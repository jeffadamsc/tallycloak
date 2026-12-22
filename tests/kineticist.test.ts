import test from "node:test";
import assert from "node:assert/strict";
import { createHero } from "../packages/domain/builder.ts";
import { act, stats, penalties } from "../packages/domain/engine.ts";
import { kineticGate } from "../packages/domain/gates.ts";
import {
  effortlessChoices,
  reflowMethods,
  reflowOptions,
  kineticPlan,
  kineticChoices,
  impulseStats,
} from "../packages/domain/kineticist.ts";
import { recommend, propose, nextLevel } from "../packages/domain/planner.ts";
import { decisions, selectionOf } from "../packages/domain/decisions.ts";
import { mitigation } from "../packages/domain/damage.ts";
import { damageProfile } from "../packages/domain/spell-defense.ts";
import { impulses, elements } from "../packages/content/impulses.ts";
import type { State, Op } from "../packages/domain/model.ts";

function hero(path: string, level = 1) {
  let s = createHero(recommend({ role: "Kineticist", path, name: "Vine" }));
  while (s.build.level < level) s = nextLevel(s, propose(s));
  return s;
}
type Use = Extract<Op, { kind: "kinetic" }>;
const k = (label: string, opts: Partial<Use> = {}): Use => ({
  kind: "kinetic",
  label,
  ...opts,
});
const apply = (s: State, ...ops: Op[]) => act(s, ops).state;
const start: Op = { kind: "mode", mode: "Encounter" };
const next: Op = { kind: "nextTurn" };
const channel = k("Channel Elements");
const blast = k("Elemental Blast");
function learn(s: State, ...names: string[]) {
  for (const label of names)
    s.progress!.feats.push({ kind: "Class", label, level: s.build.level });
  return s;
}
test("All kinetic gates offer the complete impulse list and expand at the four thresholds", () => {
  assert.equal(impulses.size, 105);
  for (const element of elements) {
    const s = hero(element, 17);
    const gate = kineticGate(s)!;
    assert.deepEqual(gate.elements, [element]);
    assert.equal(gate.benefits.length, 5);
    assert.equal(new Set(gate.benefits).size, 5);
    assert.ok(gate.has(element, "Skill"));
    assert.ok(gate.known.length >= 6);
    assert.ok(
      gate.known.every((x) => impulses.get(x)!.elements.includes(element)),
    );
  }
});
test("A dual gate followed by Fork the Path learns a third element and rejects an unrelated impulse", () => {
  const d = recommend({ role: "Kineticist", path: "Air", name: "Tempest" });
  const features = { "Kinetic gate": "Dual gate", "Second element": "Fire" };
  d.features = selectionOf(decisions(d, 1, undefined, features));
  let s = createHero(d);
  assert.deepEqual(kineticGate(s)!.elements, ["Air", "Fire"]);
  assert.deepEqual(kineticGate(s)!.benefits, []);
  while (s.build.level < 4) s = nextLevel(s, propose(s));
  const advance = propose(s);
  advance.features = selectionOf(
    decisions(d, 5, s.progress, {
      "Gate’s threshold": "Fork the Path",
      "New element": "Water",
    }),
  );
  assert.throws(
    () =>
      nextLevel(s, {
        ...advance,
        features: { ...advance.features, "Gate impulse": "Tremor" },
      }),
    /Gate impulse/,
  );
  const t = nextLevel(s, advance);
  assert.deepEqual(kineticGate(t)!.elements, ["Air", "Fire", "Water"]);
  assert.ok(kineticChoices(t).includes("Extract Element"));
});
test("Channel Elements bundles a one-action blast, charges MAP and enforces the correct damage die", () => {
  const s = apply(hero("Fire"), start);
  assert.throws(() => apply(s, blast), /Channel Elements/);
  assert.throws(
    () => apply(s, k("Elemental Blast", { cost: 2, channel: true })),
    /one-action/,
  );
  const t = apply(s, k("Elemental Blast", { channel: true }));
  assert.deepEqual(
    [t.kineticAura, t.turn!.actions, t.turn!.attacks],
    [10, 2, 1],
  );
  assert.equal(impulseStats(t).attack, 2);
  const double = k("Elemental Blast", { cost: 2 });
  assert.match(kineticPlan(t, double).detail, /1d8\+4 fire/);
  assert.match(
    kineticPlan(t, { ...double, junction: false }).detail,
    /1d6\+4 fire/,
  );
  assert.throws(
    () => apply(t, { ...double, damageType: "acid" }),
    /damage type/,
  );
  assert.throws(() => apply(t, k("Four Winds")), /known impulse/);
  const u = apply(t, double);
  assert.equal(u.turn!.actions, 0);
  assert.equal(u.turn!.impulseJunction, true);
  assert.throws(() => apply(u, blast), /Not enough actions/);
  assert.deepEqual(impulseStats(apply(u, next)), {
    attack: 7,
    map: -0,
    dc: 17,
  });
});
test("Overflow deactivates a stance, leaves sustained effects and blocks a second Overflow after rechanneling", () => {
  const s = learn(hero("Earth", 5), "Tremor", "Calcifying Sand");
  const t = apply(s, start, k("Geologic Attunement", { channel: true }));
  assert.ok(t.effects.some((e) => e.label === "Geologic Attunement"));
  const u = apply(t, next, k("Tremor"), channel);
  assert.equal(u.kineticAura, 10);
  assert.equal(u.turn!.overflow, true);
  assert.equal(
    u.effects.some((e) => e.label === "Geologic Attunement"),
    false,
  );
  assert.throws(() => apply(u, k("Calcifying Sand")), /one Overflow/);
  const v = apply(u, next, k("Calcifying Sand"));
  assert.equal(v.turn!.reaction, false);
  assert.equal(v.kineticAura, undefined);
  const fire = learn(hero("Fire", 4), "Scorching Column");
  const w = apply(fire, channel, start, k("Scorching Column"));
  assert.ok(
    !w.kineticAura &&
      w.effects.some((e) => e.label === "Scorching Column" && e.sustainLimit),
  );
});
test("Earth and Wood junction effects expire next turn and a disabled kineticist loses the aura", () => {
  const s = apply(hero("Earth"), channel, start);
  const ac = stats(s, "AC").total!;
  const t = apply(s, k("Base Kinesis"));
  assert.equal(stats(t, "AC").total, ac + 1);
  assert.equal(stats(apply(t, next), "AC").total, ac);
  const wood = apply(hero("Wood"), channel, start, k("Base Kinesis"));
  assert.equal(wood.temp, 1);
  assert.equal(apply(wood, next).temp, 0);
  const dropped = apply(t, { kind: "damage", amount: t.hp });
  assert.equal(dropped.kineticAura, undefined);
});
test("Pinnacle permits a single extra Channel, stance or blast, and Final Gate works for free", () => {
  const s = apply(
    learn(hero("Air", 20), "Kinetic Pinnacle", "Aura Shaping"),
    start,
  );
  assert.equal(s.turn!.actions, 4);
  assert.equal(s.kineticAura, 10);
  assert.ok(s.turn!.finalGate);
  const t = apply(s, k("Elemental Blast", { channel: true, radius: 30 }));
  assert.equal(t.kineticAura, 30);
  assert.equal(t.turn!.actions, 4);
  assert.ok(t.turn!.pinnacle);
  const u = apply(t, k("Four Winds"), {
    kind: "activity",
    label: "Step",
    cost: 1,
  });
  assert.throws(
    () => apply(u, { kind: "activity", label: "Step", cost: 1 }),
    /Pinnacle/,
  );
  assert.equal(apply(u, blast).turn!.actions, 0);
  assert.equal(apply(s, k("Suppress Final Gate")).kineticAura, undefined);
});
test("A skill junction and elemental resistance follow the active aura", () => {
  const s = hero("Water", 17),
    t = apply(s, channel);
  assert.equal(
    penalties(t, "Str", "check", "Athletics").total,
    penalties(s, "Str", "check", "Athletics").total + 3,
  );
  assert.match(damageProfile(t).resistances ?? "", /fire 17/);
  assert.equal(mitigation(t, "fire", "").immune, undefined);
  assert.equal(mitigation(t, "piercing", "water").immune, "water effects");
  assert.doesNotMatch(damageProfile(s).resistances ?? "", /fire 17/);
});

test("Reflow changes one same-element impulse in its original slot and daily limits refresh", () => {
  const s = hero("Fire", 11);
  const old = reflowOptions(s)[0];
  const replacement = old.choices[0];
  const op: Op = {
    kind: "reflow",
    from: old.name,
    to: replacement,
    method: "Daily preparations",
  };
  assert.throws(
    () => apply(s, { ...op, to: "Ocean’s Balm" }),
    /single-element/,
  );
  const t = apply(s, op);
  assert.ok(kineticChoices(t).includes(replacement));
  assert.ok(!kineticChoices(t).includes(old.name));
  assert.deepEqual(reflowMethods(t), []);
  assert.ok(
    JSON.stringify([
      t.progress!.origin,
      t.progress!.journal.map((j) => j.selection),
    ]).includes(replacement),
  );
  const daily = apply(t, { kind: "longRest", prepare: true, advance: true });
  assert.deepEqual(reflowMethods(daily), ["Daily preparations"]);
});
test("Effortless Impulse sustains a previous Overflow even while the gate is shut", () => {
  const s = learn(hero("Fire", 12), "Scorching Column", "Effortless Impulse");
  const t = apply(s, channel, start, k("Scorching Column"), next);
  assert.deepEqual(effortlessChoices(t), ["Scorching Column"]);
  const op: Op = {
    kind: "activity",
    cost: 0,
    label: "Effortless Impulse",
    detail: "Scorching Column",
  };
  const u = apply(t, op);
  assert.equal(u.turn!.actions, 3);
  assert.throws(() => apply(u, op), /sustained impulse/);
});

test("Gate junction training uses the skills already gained at the same level", async () => {
  const { assemble, secondClass } =
    await import("../packages/domain/planner.ts");
  for (const [role, other] of [
    ["Wizard", "Kineticist"],
    ["Kineticist", "Wizard"],
  ]) {
    let s = assemble(
      recommend({
        name: "Gate",
        role,
        dual: secondClass(other),
        mythic: true,
        paragon: true,
        freeArchetype: true,
        gradual: true,
        withoutLevel: true,
        automaticBonus: true,
      }),
      [],
    );
    while (s.build.level < 20) {
      const d = propose(s);
      const training = Object.entries(d.features ?? {}).find(([key]) =>
        key.endsWith("Junction training"),
      )?.[1];
      if (training)
        assert.ok(
          !d.skills.includes(training),
          training + " was already chosen this level",
        );
      s = nextLevel(s, d);
    }
  }
});
