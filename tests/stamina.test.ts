import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { currentMaxHP, hpAfterDamage } from "../packages/domain/health.ts";
import { adjustStamina, staminaLimits } from "../packages/domain/stamina.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { staminaRequirement } from "../packages/domain/builder.ts";
import { propose } from "../packages/domain/planner.ts";
import type { State, Op } from "../packages/domain/model.ts";
const enable = {
  kind: "staminaRules",
  enabled: true,
  stabilize: true,
} as const;
const breather = { kind: "stamina", action: "Take a Breather" } as const;
const night = { kind: "longRest", advance: false, prepare: false } as const;
const hit = (amount: number) => ({ kind: "damage", amount }) as const;
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
test("Variant splits class and Constitution HP but preserves ancestry and extra HP. Damage spends temp, SP and HP in order", () => {
  const s = run(rangerSample(), enable);
  assert.equal(s.build.maxHP, 71);
  assert.equal(currentMaxHP(s), 36);
  assert.equal(s.hp, 36);
  assert.deepEqual(staminaLimits(s), { max: 35, resolve: 4 });
  let t = run(s, { kind: "temp", amount: 5 }, hit(39));
  assert.equal(t.hp, 36);
  assert.equal(t.stamina!.current, 1);
  t = run(t, hit(6));
  assert.equal(t.hp, 31);
  assert.equal(t.stamina!.current, 0);
  t = run(t, { kind: "heal", amount: 10 });
  assert.equal(t.hp, 36);
  assert.equal(t.stamina!.current, 0);
  assert.equal(
    run(t, { kind: "shortRest", advance: false, healing: 1 }).stamina!.current,
    0,
  );
  const rest = run(t, breather);
  assert.equal(rest.stamina!.resolve, 3);
  assert.equal(rest.stamina!.current, 35);
  assert.equal(rest.time, s.time);
  assert.equal(run(t, { ...breather, advance: true }).time, s.time + 600);
  assert.equal(run(rest, night).stamina!.resolve, 4);
  const normal = run(t, { kind: "staminaRules", enabled: false });
  assert.equal(normal.hp, 36);
  assert.equal(currentMaxHP(normal), 71);
  assert.throws(() => run(sample, enable), /Build/);
});
test("No-limit breathers do not cost Resolve and switching variants cannot heal a wounded character", () => {
  const t = run(rangerSample(), hit(12), { ...enable, unlimited: true });
  assert.equal(t.stamina!.current, 23);
  assert.equal(run(t, { kind: "staminaRules", enabled: false }).hp, 59);
  assert.equal(run(t, breather).stamina!.current, 35);
  assert.throws(
    () => run(t, { kind: "stamina", action: "Steel Your Resolve" }),
    /feat|limit/,
  );
});
test("Resolve stabilization marks Wounded, waits one turn and cancels on fresh damage", () => {
  const dying = run(
    rangerSample(),
    enable,
    { kind: "mode", mode: "Encounter" },
    hit(71),
  );
  const stable = run(dying, { kind: "stamina", action: "Stabilize" });
  assert.equal(stable.hp, 0);
  assert.equal(stable.stamina!.resolve, 3);
  assert.ok(stable.effects.some((e) => e.label === "Wounded"));
  assert.equal(run(stable, { kind: "nextTurn" }).hp, 1);
  const again = run(stable, hit(1), { kind: "nextTurn" });
  assert.equal(again.hp, 0);
  assert.ok(again.effects.some((e) => e.label === "Dying" && e.value === 2));
});
test("Stamina adjusts with level and Rally failures stop at zero, never spilling into HP", () => {
  const s = run(rangerSample(), enable);
  const next = run(s, { kind: "levelUp", data: propose(s) });
  assert.equal(next.stamina!.current, 42);
  const t = run(s, hit(33), {
    kind: "stamina",
    action: "Receive Rally",
    grade: "Critical failure",
    amount: 8,
  });
  assert.equal(t.stamina!.current, 0);
  assert.equal(t.hp, 36);
  assert.equal(
    run(t, {
      kind: "stamina",
      action: "Receive Rally",
      grade: "Success",
      advance: true,
    }).time,
    t.time + 600,
  );
  assert.equal(
    run(t, {
      kind: "stamina",
      action: "Receive Rally",
      grade: "Critical success",
      advance: true,
    }).time,
    t.time + 60,
  );
});
test("Encouraging Words limits and immunity, Steel Your Resolve action and breathers", () => {
  const setup = rangerSample();
  setup.progress!.feats.push({
    kind: "General",
    label: "Steel Your Resolve",
    level: 3,
  });
  const s = run(setup, enable, hit(32), { kind: "mode", mode: "Encounter" });
  const steel = run(s, { kind: "stamina", action: "Steel Your Resolve" });
  assert.equal(steel.turn!.actions, 2);
  assert.equal(steel.stamina!.current, 20);
  assert.equal(steel.stamina!.resolve, 3);
  const words = {
    kind: "stamina",
    action: "Receive Encouraging Words",
    amount: 8,
    grade: "Success",
  } as const;
  const t = run(steel, words);
  assert.equal(t.stamina!.current, 28);
  assert.throws(() => run(t, words), /immune/);
  assert.throws(() => run(t, breather), /encounter/);
  assert.throws(() => run(s, { ...words, amount: 30 }), /total/);
  const fresh = run(
    t,
    { kind: "mode", mode: "Exploration" },
    breather,
    hit(10),
    words,
  );
  assert.equal(fresh.stamina!.current, 33);
});

test("Level-up offers Stamina feats only with the variant and the proper skill, level and Resolve option", () => {
  const base = rangerSample();
  const train = (hero: State, slot: "Skill" | "General", label: string) => {
    const data = propose(hero);
    data.choices[slot] = label;
    return run(hero, { kind: "levelUp", data });
  };
  const words = "Encouraging Words";
  const steel = "Steel Your Resolve";
  base.progress!.skills.Diplomacy = 0;
  assert.throws(() => train(base, "Skill", words), /Stamina/);
  const variant = run(base, enable);
  assert.throws(() => train(variant, "Skill", words), /Diplomacy/);
  variant.progress!.skills.Diplomacy = 1;
  assert.throws(() => train(variant, "Skill", steel), /General/);
  const next = train(variant, "Skill", words);
  assert.ok(next.progress!.feats.some((f) => f.label === words));
  const unlimited = run(
    next,
    { kind: "staminaRules", enabled: false },
    { ...enable, unlimited: true },
  );
  assert.throws(() => train(unlimited, "General", steel), /Resolve/);
  const seventh = train(next, "General", steel);
  assert.ok(seventh.progress!.feats.some((f) => f.label === steel));
});

test("Damage previews agree with confirmed health across temporary HP, Stamina and the ordinary pool", () => {
  for (const hero of [rangerSample(), run(rangerSample(), enable)]) {
    const s = run(hero, { kind: "temp", amount: 3 });
    for (const n of [1, 3, 5, 38, 39, 74, 80])
      assert.equal(hpAfterDamage(s, n), run(s, hit(n)).hp);
  }
});
test("Stamina guards full pools, expired options, spent Resolve, preconditions and loss of consciousness", () => {
  const base = rangerSample();
  assert.throws(() => run(base, breather), /Enable/);
  const s = run(base, enable);
  assert.throws(() => run(s, enable), /selected/);
  assert.throws(() => run(s, breather), /full/);
  assert.throws(
    () => run(s, { kind: "stamina", action: "Stabilize" }),
    /dying/,
  );
  assert.throws(
    () => run(s, { kind: "stamina", action: "Receive Rally" }),
    /result/,
  );
  assert.throws(
    () =>
      run(s, {
        kind: "stamina",
        action: "Receive Rally",
        grade: "Critical failure",
        amount: 9,
      }),
    /damage/,
  );
  assert.throws(
    () =>
      run(
        s,
        { kind: "mode", mode: "Encounter" },
        { kind: "staminaRules", enabled: false },
      ),
    /outside/,
  );
  let t = s;
  for (let i = 0; i < 4; i++) t = run(t, hit(5), breather);
  assert.equal(t.stamina!.resolve, 0);
  assert.throws(() => run(t, hit(1), breather), /No Resolve/);
  assert.throws(
    () => run(t, { kind: "staminaRules", enabled: false }),
    /Restore/,
  );
  assert.throws(() => run(t, hit(71), breather), /conscious/);
  const manual = run(s, hit(20), {
    kind: "stamina",
    action: "Receive Encouraging Words",
    grade: "Critical success",
    tier: 2,
    amount: 18,
  });
  assert.equal(manual.stamina!.current, 33);
  const restored = run(manual, night);
  assert.equal(restored.stamina!.immune, undefined);
  assert.equal(
    run(restored, {
      kind: "stamina",
      action: "Receive Encouraging Words",
      grade: "Failure",
    }).stamina!.immune,
    true,
  );
});
test("Resolve growth preserves expenditure when the key modifier changes", () => {
  const hero = run(rangerSample(), enable, hit(8), breather);
  const was = staminaLimits(hero);
  hero.progress!.attributes[hero.progress!.key]++;
  adjustStamina(hero, was, () => {}, false);
  assert.equal(hero.stamina!.resolve, 4);
});

test("Standard Stamina omits Stabilize. A new cap cannot grant unconscious Stamina or eliminate the remaining HP pool", () => {
  const s = run(rangerSample(), { kind: "staminaRules", enabled: true });
  assert.equal(s.stamina!.stabilize, false);
  s.progress!.feats.push({
    label: "Steel Your Resolve",
    kind: "General",
    level: 3,
  });
  assert.throws(
    () => run(s, { kind: "stamina", action: "Steel Your Resolve" }),
    /full/,
  );
  const impaired = run(rangerSample(), {
    kind: "condition",
    label: "Drained",
    value: 8,
    seconds: 0,
  });
  assert.throws(() => run(impaired, enable), /reduced maximum/);
  const down = run(s, hit(71));
  const caps = staminaLimits(down);
  down.build.level++;
  adjustStamina(down, caps, () => {}, true);
  assert.equal(down.stamina!.current, 0);
});

test("Encouraging Words fits mental skill lessons and Diplomacy style tricks, but cannot fill ancestry or level one slots", () => {
  const check = (
    slot: Parameters<typeof staminaRequirement>[1],
    style = "Diplomacy",
    level = 2,
  ) =>
    staminaRequirement(
      "Encouraging Words",
      slot,
      level,
      { Diplomacy: 1 },
      style,
    );
  assert.ok(check("Ancestry"));
  assert.ok(check("Skill", "Diplomacy", 1));
  assert.ok(check("Stylish tricks", "Athletics"));
  assert.equal(check("Stylish tricks"), undefined);
  assert.equal(check("Skillful lesson"), undefined);
  assert.ok(staminaRequirement("Steel Your Resolve", "General", 2, {}));
});
