import { test } from "node:test";
import assert from "node:assert/strict";
import { act, stats } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/turn.ts";
import { recoveryInfo } from "../packages/domain/knockout.ts";
import { type State, type Op } from "../packages/domain/model.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { investments } from "../packages/domain/market.ts";
const run = (s: State, ...ops: Op[]) => act(s, ops).state;
const encounter = { kind: "mode", mode: "Encounter" } as const;
const next = { kind: "nextTurn" } as const;
const regen = {
  kind: "condition",
  label: "Regeneration",
  value: 15,
  seconds: 60,
} as const;
const start = { ...sample, hp: 2, temp: 0 };
test("Session awards and expiration are independent of rests, time and mythic points", () => {
  const t = run(sample, { kind: "session", phase: "end" });
  assert.equal(recoveryInfo(t).points, 0);
  const u = run(t, { kind: "session", phase: "start" });
  assert.equal(u.time, sample.time);
  assert.equal(recoveryInfo(u).points, 1);
  assert.equal(
    recoveryInfo(
      run(
        { ...u, pools: u.pools.filter((p) => p.label !== "Hero Points") },
        { kind: "session", phase: "start" },
      ),
    ).points,
    1,
  );
  assert.throws(
    () =>
      run(
        {
          ...sample,
          pools: [
            { label: "Mythic Points", max: 3, current: 2, recovery: "Manual" },
          ],
        },
        { kind: "session", phase: "start" },
      ),
    /Mythic/,
  );
});
test("Investment slots are spent even after stowing or selling, renewed in daily preparations", () => {
  const item = { label: "Ring", quantity: 1, equipped: true, invested: true };
  const s = run(
    { ...sample, items: [item, { ...item }] },
    { kind: "equip", index: 0 },
  );
  assert.deepEqual(investments(s), { active: 1, used: 2, limit: 10 });
  const sold = run(s, { kind: "dispose", index: 1, quantity: 1, mode: "drop" });
  assert.equal(investments(sold).used, 2);
  const day = run(sold, {
    kind: "longRest",
    prepare: true,
    advance: false,
    healing: 0,
  });
  assert.equal(investments(day).used, 0);
  const full = run({ ...s, spentInvestments: 9 }, { kind: "equip", index: 0 });
  assert.throws(
    () =>
      run(full, {
        kind: "manage",
        index: 0,
        category: "Other",
        label: "Ring",
        location: "Carried",
        notes: "",
        invested: true,
      }),
    /10/,
  );
});
test("Regenerate heals on the turn boundary, protects against lethal HP loss until suppressed, then recovers", () => {
  const s = run(start, encounter, regen, { kind: "damage", amount: 1000 });
  assert.equal(recoveryInfo(s).dying, 1);
  const capped = run(
    s,
    { kind: "damage", amount: 1, impact: "critical" },
    { kind: "damage", amount: 1 },
  );
  assert.equal(recoveryInfo(capped).dying, 3);
  const t = run(capped, next);
  assert.equal(t.hp, 15);
  assert.equal(active(t, "Wounded")?.value, 1);
  const u = run(t, { kind: "damage", amount: 3, types: ["fire"] }, next);
  assert.equal(u.hp, 12);
  assert.equal(run(u, next).hp, 27);
  const lethal = run(u, { kind: "damage", amount: 1000 });
  assert.equal(active(lethal, "Dying"), undefined);
  const other = run(
    start,
    encounter,
    { ...regen, suppressors: "cold" },
    { kind: "damage", amount: 1, types: ["acid"] },
    next,
  );
  assert.equal(other.hp, 16);
  assert.equal(
    run(
      start,
      encounter,
      regen,
      { kind: "persistent", label: "acid", formula: "1" },
      {
        kind: "nextTurn",
        rolls: [{ label: "acid", face: 15, dc: 15, faces: [] }],
      },
    ).hp,
    1,
  );
});
test("Regeneration wakes a stable character at zero without adding Wounded", () => {
  const s = run(start, encounter, regen, {
    kind: "damage",
    amount: 3,
    impact: "nonlethal",
  });
  assert.ok(active(s, "Unconscious"));
  const t = run(s, next);
  assert.equal(t.hp, 15);
  assert.equal(active(t, "Unconscious"), undefined);
  assert.equal(active(t, "Wounded"), undefined);
});
test("Fast healing wakes at turn start. Doomed and wounded limit regeneration", () => {
  const fast = run(
    start,
    { ...regen, label: "Fast Healing", value: 3 },
    encounter,
  );
  assert.equal(fast.hp, 5);
  const s = run(
    start,
    encounter,
    regen,
    { ...regen, label: "Doomed", value: 1 },
    { ...regen, label: "Wounded", value: 3 },
    { kind: "damage", amount: 4 },
  );
  assert.equal(recoveryInfo(s).dying, 2);
  const t = run(s, next);
  assert.equal(active(t, "Wounded")?.value, 4);
  assert.ok(active(t, "Unconscious"));
  assert.equal(t.hp, 15);
});
test("Broken armor retains the AC bonus with a status penalty by weight", () => {
  const s = rangerSample();
  s.items = [
    {
      label: "Breastplate",
      stockId: "Breastplate",
      category: "Armor",
      equipped: true,
      quantity: 1,
      durability: { max: 20, bt: 10, hardness: 5 },
    },
  ];
  const broken = run(s, { kind: "itemHP", index: 0, delta: -10 });
  assert.equal(stats(broken, "AC").total, stats(s, "AC").total! - 2);
  assert.equal(
    stats(run(broken, { ...regen, label: "Frightened", value: 1 }), "AC").total,
    stats(s, "AC").total! - 2,
  );
});
test("Uninvested magic armor keeps its base protection and suspends resilient saves", () => {
  const s = rangerSample();
  const armor = {
    label: "Breastplate",
    stockId: "Breastplate",
    category: "Armor" as const,
    equipped: true,
    quantity: 1,
    runes: ["Armor potency +1", "Resilient"],
    invested: false,
  };
  s.items = [armor];
  const edit = {
    kind: "manage" as const,
    index: 0,
    category: "Armor" as const,
    location: "Carried",
    label: "Breastplate",
    notes: "",
    invested: true,
  };
  const t = run(s, edit);
  assert.equal(t.build.AC, s.build.AC);
  assert.equal(t.build.Reflex, s.build.Reflex! + 1);
  assert.equal(
    run(t, { ...edit, invested: false }).build.Reflex,
    s.build.Reflex,
  );
});

test("Encumbrance from gear does not stack with a recorded Encumbered condition", () => {
  const s = rangerSample();
  s.items.push({
    label: "Spare equipment",
    quantity: 1,
    equipped: false,
    bulk: 100,
  });
  const speed = stats(s, "Speed").total;
  assert.equal(speed, s.build.Speed! - 10);
  const t = run(s, {
    kind: "condition",
    label: "Encumbered",
    value: 1,
    seconds: 0,
  });
  assert.equal(stats(t, "Speed").total, speed);
});
