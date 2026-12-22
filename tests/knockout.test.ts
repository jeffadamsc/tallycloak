import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats } from "../packages/domain/engine.ts";
import { recoveryInfo } from "../packages/domain/knockout.ts";
import { outcomeEffect } from "../packages/domain/play.ts";
import { active, unavailable } from "../packages/domain/turn.ts";
import type { Op, State } from "../packages/domain/model.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { degrees } from "../packages/domain/dice.ts";

const hit = { kind: "damage", amount: 1 } as const;
const heal = { kind: "heal", amount: 1 } as const;
const hero = { kind: "heroicRecovery" } as const;
const condition = (label: string, value: number): Op => ({
  kind: "condition",
  label,
  value,
  seconds: 0,
});
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
const down = run({ ...sample, hp: 1 }, hit);

test("Remaster knockout uses the final blow after temp HP, then applies Wounded once", () => {
  const s = run({ ...sample, hp: 1, temp: 1 }, condition("Wounded", 1), hit);
  assert.equal(s.hp, 1);
  assert.equal(recoveryInfo(s).dying, 0);
  const t = run(s, hit);
  assert.deepEqual(recoveryInfo(t), {
    dying: 2,
    threshold: 4,
    points: 2,
    dc: 12,
  });
  assert.ok(active(t, "Prone"));
  assert.ok(active(t, "Unconscious"));
  assert.equal(stats(t, "AC").total, 17);
  assert.match(unavailable(t, 1), /Unconscious/);
  assert.equal(unavailable(t, 0, "Recovery check", "Automatic"), "");
  assert.equal(recoveryInfo(run(t, hit)).dying, 3);
  const crit = act(t, [{ ...hit, impact: "critical" }]);
  assert.equal(recoveryInfo(crit.state).dying, 4);
  assert.match(crit.warnings.join(" "), /Death threshold/);
  const awake = run(t, heal);
  assert.deepEqual(awake.effects.map((e) => e.label).sort(), [
    "Prone",
    "Wounded",
  ]);
  assert.equal(active(awake, "Wounded")?.value, 2);
  assert.equal(awake.hp, 1);
});
test("All four recovery outcomes apply from dying 2. Stabilizing leaves the character unconscious until healed", () => {
  const s = run({ ...sample, hp: 1 }, { ...hit, impact: "critical" });
  for (const [i, grade] of degrees.entries()) {
    const effect = outcomeEffect(s, "Recovery check", grade)!;
    const t = run(s, { kind: "condition", ...effect });
    assert.equal(recoveryInfo(t).dying, [4, 3, 1, 0][i]);
    assert.equal(active(t, "Wounded")?.value, i === 3 ? 1 : undefined);
    assert.ok(active(t, "Unconscious"));
    assert.equal(active(run(t, heal), "Wounded")?.value, 1);
  }
  assert.equal(outcomeEffect(sample, "Recovery check", "Success"), undefined);
});
test("Heroic Recovery uses all available points, preserving existing Wounded and 0 HP", () => {
  const s = run(down, condition("Wounded", 2), hero);
  assert.equal(active(s, "Wounded")?.value, 2);
  assert.equal(s.hp, 0);
  assert.ok(active(s, "Unconscious"));
  assert.equal(recoveryInfo(s).dying, 0);
  assert.equal(recoveryInfo(s).points, 0);
  assert.throws(() => run(s, hero), /Hero Point/);
  assert.throws(() => run({ ...down, pools: [] }, hero), /Hero Point/);
  assert.throws(() => run(sample, hero), /Hero Point/);
  assert.throws(
    () => run({ ...down, build: { ...sample.build, edition: "Legacy" } }, hero),
    /Hero Point/,
  );
});
test("Toughness, Diehard, Doomed, nonlethal blows and manual exceptions", () => {
  const ranger = rangerSample();
  ranger.progress!.feats.push({
    ...ranger.progress!.feats[0],
    label: "Diehard",
  });
  const t = run({ ...ranger, hp: 1 }, hit, condition("Doomed", 2));
  assert.equal(recoveryInfo(t).threshold, 3);
  assert.equal(recoveryInfo(t).dc, 10);
  const nonlethal = run({ ...sample, hp: 1 }, { ...hit, impact: "nonlethal" });
  assert.equal(recoveryInfo(nonlethal).dying, 0);
  assert.ok(active(nonlethal, "Unconscious"));
  assert.equal(active(run(nonlethal, heal), "Wounded"), undefined);
  const manual = run({ ...sample, hp: 1 }, { ...hit, impact: "manual" });
  assert.deepEqual(manual.effects, []);
  const massive = act(sample, [{ ...hit, amount: 96 }]);
  assert.match(massive.warnings.join(" "), /Massive damage/);
  assert.equal(recoveryInfo(massive.state).dying, 0);
  const legacy = run(
    { ...sample, build: { ...sample.build, edition: "Legacy" }, hp: 1 },
    hit,
    heal,
  );
  assert.equal(legacy.hp, 1);
  assert.deepEqual(legacy.effects, []);
});

test("Hero rerolls spend one point and always score the second face, even if worse", () => {
  const roll = {
    kind: "check",
    label: "Reflex",
    heroReroll: 20,
    face: 1,
    modifier: 11,
    dc: 20,
  } as const;
  const t = act(sample, [roll]);
  assert.equal(recoveryInfo(t.state).points, 1);
  assert.match(t.summary, /Critical failure/);
  assert.ok(
    t.changes.some(
      (c) =>
        c.before.includes("First d20 · 20") &&
        c.after.includes("Keep second d20 · 1"),
    ),
  );
  assert.throws(() => run(sample, { ...roll, mythic: true }), /Mythic/);
  assert.throws(() => run(sample, { ...roll, heroReroll: 21 }));
  assert.throws(() => run(sample, roll, roll, roll), /Hero Points/);
  assert.equal(recoveryInfo(sample).points, 2);
});

test("A knockout supersedes timed unconsciousness and keeps an existing prone condition", () => {
  const sleeping = run({ ...sample, hp: 1 }, condition("Prone", 1), {
    kind: "condition",
    label: "Unconscious",
    value: 1,
    seconds: 6,
  });
  const result = act(sleeping, [hit]);
  assert.ok(
    result.changes.some(
      (c) =>
        c.field === "Unconscious" &&
        c.before === "Timed" &&
        c.after === "Active",
    ),
  );
  assert.equal(
    result.state.effects.filter((e) => e.label === "Prone").length,
    1,
  );
  assert.equal(
    active(run(result.state, { kind: "advance", seconds: 6 }), "Unconscious")
      ?.until,
    null,
  );
});

test("No air blocks natural waking and regeneration respects suppression and Wounded", async () => {
  const { canRecover, regenerating, wake } =
    await import("../packages/domain/knockout.ts");
  const stable = run({ ...sample, hp: 1 }, { ...hit, impact: "nonlethal" });
  assert.ok(canRecover(stable));
  assert.equal(canRecover({ ...stable, air: { rounds: 0, saves: 0 } }), false);
  const suffocating = {
    ...structuredClone(stable),
    hp: 1,
    air: { rounds: 0, saves: 0 },
  };
  wake(suffocating, () => assert.fail("No waking without air"));
  assert.ok(active(suffocating, "Unconscious"));
  const regen = { label: "Regeneration", value: 5, until: null };
  const healed = structuredClone(stable);
  healed.hp = 5;
  healed.effects.push(regen);
  assert.equal(regenerating(healed), regen);
  const suppressed = { ...regen, suppressedUntil: healed.time + 6 };
  healed.effects[healed.effects.indexOf(regen)] = suppressed;
  assert.equal(regenerating(healed), undefined);
  healed.time += 6;
  assert.equal(regenerating(healed), suppressed);
  const wounded = structuredClone(healed);
  wounded.effects.push({ label: "Wounded", value: 4, until: null });
  wake(
    wounded,
    () => assert.fail("Regeneration cannot wake this character"),
    true,
  );
  assert.ok(active(wounded, "Unconscious"));
  wake(healed, () => {}, true);
  assert.equal(active(healed, "Unconscious"), undefined);
});

test("A knockout drops held gear once, respects the GM's exceptions and never undresses the character", () => {
  const s = run(
    { ...rangerSample(), hp: 1 },
    { kind: "equip", index: 5 },
    { kind: "grip", action: "Loosen", index: 5 },
  );
  const t = run(s, { ...hit, keepHeld: [0] });
  assert.equal(t.items[0].equipped, true);
  assert.equal(t.items[1].equipped, true);
  assert.equal(t.items[5].grip, "dropped");
  assert.equal(run(t, hit).items[0].equipped, true);
  assert.equal(run(t, heal).items[5].grip, "dropped");
  assert.equal(
    run(s, { ...hit, impact: "nonlethal" }).items[0].grip,
    "dropped",
  );
  assert.equal(run(s, { ...hit, impact: "manual" }).items[0].grip, undefined);
  assert.equal(run({ ...s, temp: 1 }, hit).items[0].grip, undefined);
  const legacy = run({ ...s, build: { ...s.build, edition: "Legacy" } }, hit);
  assert.equal(legacy.items[0].grip, undefined);
  assert.equal(run(s, condition("Unconscious", 1)).items[0].grip, "dropped");
});

test("Sleep distinguishes a light sleep, the heightened spell and normal sleep after expiry", async () => {
  const { spellGuide } = await import("../packages/content/guidance.ts");
  const sleep = (rank: number, grade: (typeof degrees)[number]) =>
    spellGuide("Sleep", rank)!.effects!(grade).map((x) => ({
      kind: "condition" as const,
      ...x,
    }));
  const s = rangerSample();
  const base = stats(s, "Perception").total!;
  const saving = run(s, ...sleep(3, "Success"));
  assert.equal(stats(saving, "Perception").total, base - 1);
  assert.equal(
    stats(run(saving, { kind: "advance", seconds: 6 }), "Perception").total,
    base,
  );
  assert.equal(sleep(3, "Critical success").length, 0);
  const light = run(s, ...sleep(3, "Failure"));
  assert.equal(light.items[0].equipped, true);
  assert.ok(!active(light, "Prone"));
  assert.equal(stats(light, "Perception").total, base - 4);
  assert.ok(
    !active(run(light, { kind: "advance", seconds: 60 }), "Unconscious"),
  );
  assert.equal(
    active(run(s, ...sleep(1, "Critical failure")), "Unconscious")?.until,
    s.time + 3600,
  );
  const deep = run(s, ...sleep(4, "Failure"));
  assert.ok(active(deep, "Prone"));
  assert.equal(deep.items[0].grip, "dropped");
  assert.throws(() => run(deep, { kind: "noise", grade: "Success" }), /noise/i);
  const normal = run(deep, { kind: "advance", seconds: 6 });
  assert.equal(active(normal, "Unconscious")?.until, null);
  assert.ok(
    !active(run(normal, { kind: "noise", grade: "Success" }), "Unconscious"),
  );
  const long = run(s, ...sleep(6, "Critical failure"));
  assert.equal(active(long, "Unconscious")?.until, s.time + 60);
  assert.ok(!active(run(long, hit), "Unconscious"));
  assert.ok(
    !active(run(long, hit, { kind: "advance", seconds: 60 }), "Unconscious"),
  );
});

test("Noise checks use the announced degree, once per turn, and cannot wake a dying character", () => {
  const s = run(
    rangerSample(),
    { kind: "mode", mode: "Encounter" },
    condition("Unconscious", 1),
  );
  for (const grade of degrees) {
    const result = run(s, { kind: "noise", grade });
    assert.equal(!!active(result, "Unconscious"), grade.endsWith("ailure"));
    assert.equal(result.turn?.actions, 3);
    assert.throws(() => run(result, { kind: "noise", grade }), /noise/i);
  }
  const next = run(
    s,
    { kind: "noise", grade: "Failure" },
    { kind: "nextTurn" },
    { kind: "noise", grade: "Success" },
  );
  assert.ok(!active(next, "Unconscious"));
  assert.throws(
    () => run(down, { kind: "noise", grade: "Critical success" }),
    /noise/i,
  );
  assert.throws(
    () =>
      run(run(s, condition("Deafened", 1)), {
        kind: "noise",
        grade: "Success",
      }),
    /noise/i,
  );
});
