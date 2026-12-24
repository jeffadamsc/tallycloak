import { test } from "node:test";
import assert from "node:assert/strict";
import {
  emptySession,
  planSlot,
  sessionSchema,
} from "../packages/domain/gm-session.ts";
import { beginEncounter, prepare } from "../packages/domain/encounter-plan.ts";
import {
  adjustCombatant,
  combatant,
  unverifiedStats,
} from "../packages/domain/battle.ts";
import {
  importCombatStats,
  reviewStats,
} from "../packages/domain/combat-stats.ts";
import { client, restoreCharacter } from "./http-fixture.ts";

const player = { id: "pc", name: "Cedar", level: 1 };
const stats = {
  hp: 20,
  maxHp: 20,
  tempHp: 0,
  ac: 15,
  perception: 6,
  fortitude: 7,
  reflex: 7,
  will: 4,
  speed: 25,
};
const shared = { ...player, stats };

test("Early sharing supplies real stats even when values match defaults, while late sharing keeps the original card for review", () => {
  const initial = emptySession();
  const early = beginEncounter(initial, prepare(initial, [shared], 1));
  const card = early.battle!.fighters[0];
  assert.equal(card.hp, 20);
  assert.equal(card.hpSource, "shared");
  assert.equal(card.ac, 15);
  assert.deepEqual(card.unverified, []);
  const late = beginEncounter(initial, prepare(initial, [player], 1));
  const provisional = late.battle!.fighters[0];
  assert.deepEqual(
    new Set(provisional.unverified),
    new Set(Object.keys(stats)),
  );
  const reloaded = sessionSchema.parse(JSON.parse(JSON.stringify(late)));
  const reinforced = beginEncounter(reloaded, prepare(reloaded, [shared], 1));
  assert.deepEqual(reinforced.battle!.fighters[0], provisional);
});

test("Deployment overrides and individual rulings verify just the entered fields", () => {
  const initial = emptySession();
  initial.slots.push(planSlot({ id: player.id, hp: 21, ac: 10 }));
  const deployed = beginEncounter(initial, prepare(initial, [player], 1));
  const battle = deployed.battle!;
  const ruled = adjustCombatant(
    battle,
    player.id,
    { hp: 14, fortitude: 5, reflex: 0 },
    "Injured at the gate",
  );
  assert.deepEqual(
    new Set(ruled.fighters[0].unverified),
    new Set(["tempHp", "perception", "reflex", "will", "speed"]),
  );
  assert.equal(battle.fighters[0].hp, 21);
  assert.equal(battle.fighters[0].hpSource, "ruling");
  assert.ok(battle.fighters[0].unverified?.includes("fortitude"));
});

test("Review imports only checked values, including unchanged defaults, and keeps overrides unchecked", () => {
  const state = emptySession();
  state.slots.push(planSlot({ id: player.id, ac: 10 }));
  const b = beginEncounter(state, prepare(state, [player], 1)).battle!;
  const [f] = b.fighters;
  assert.deepEqual(reviewStats(f, player), []);
  assert.deepEqual(reviewStats(f, { ...shared, id: "other" }), []);
  const npc = combatant({ ...player, kind: "npc" });
  assert.deepEqual(reviewStats(npc, shared), []);
  assert.deepEqual(unverifiedStats(npc), []);
  const legacy = { ...f, unverified: undefined };
  assert.ok(unverifiedStats(legacy).includes("ac"));
  assert.ok(reviewStats(legacy, shared).every((row) => !row.selected));
  const older = adjustCombatant(
    { ...b, fighters: [legacy] },
    f.id,
    { initiative: 18 },
    "Set initiative",
  );
  const partial = importCombatStats(older, f.id, { perception: 6 });
  assert.ok(
    reviewStats(partial.fighters[0], shared).every((row) => !row.selected),
  );
  const rows = reviewStats(f, shared);
  assert.deepEqual(
    rows.filter((row) => !row.selected).map((row) => row.key),
    ["ac"],
  );
  const imported = importCombatStats(b, player.id, {
    hp: 20,
    maxHp: 20,
    tempHp: 0,
    speed: 25,
  });
  const card = imported.fighters[0];
  assert.deepEqual([card.hp, card.maxHp, card.ac], [20, 20, 10]);
  assert.deepEqual(card.unverified, [
    "perception",
    "fortitude",
    "reflex",
    "will",
  ]);
  assert.ok(
    reviewStats(card, shared).every(
      (r) => !["hp", "maxHp", "speed", "tempHp"].includes(r.key),
    ),
  );
  const missing = { ...shared, stats: { ...stats, will: undefined } };
  assert.ok(!reviewStats(card, missing).some((row) => row.key === "will"));
  assert.equal(f.hp, 1);
  assert.throws(() => importCombatStats(b, player.id, { hp: 20 }), /exceeds/);
  assert.throws(() => importCombatStats(b, "other", { hp: 20 }), /deployed/);
  assert.throws(
    () => importCombatStats({ ...b, paused: true }, player.id, { hp: 20 }),
    /Resume/,
  );
});

test("A wounded PC keeps current HP, temporary HP, effects, and initiative during a stat import", () => {
  const state = emptySession();
  const b = beginEncounter(state, prepare(state, [player], 1)).battle!;
  const f = b.fighters[0];
  f.hp = 0;
  f.tempHp = 4;
  f.initiative = 17;
  f.effects = [{ label: "Dying", value: 1, timing: "manual", public: false }];
  const rows = reviewStats(f, shared);
  assert.ok(rows.find((r) => r.key === "hp")?.protectedHp);
  assert.equal(rows.find((r) => r.key === "tempHp")?.selected, false);
  const applied = importCombatStats(b, f.id, { maxHp: 20, ac: 15 });
  const card = applied.fighters[0];
  assert.deepEqual(
    [card.hp, card.maxHp, card.tempHp, card.ac, card.initiative],
    [0, 20, 4, 15, 17],
  );
  assert.deepEqual(card.effects, f.effects);
  assert.throws(
    () => importCombatStats(b, f.id, { hp: 20, maxHp: 20 }),
    /injury/,
  );
  const wounded = adjustCombatant(applied, f.id, { hp: 11 }, "Wounded");
  assert.throws(
    () => importCombatStats(wounded, f.id, { maxHp: 11 }),
    /injury/,
  );
});

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42602";
const { server } = await import("../apps/api/server.ts");

test("Late stat imports require a current GM, revision, seat, consent and reviewed values, and never edit private sheets", async () => {
  const gm = client(server, "127.0.0.1:42602");
  const owner = client(server, "127.0.0.1:42602");
  for (const [browser, username] of [
    [gm, "StatGM"],
    [owner, "StatOwner"],
  ] as const)
    await browser.send("register", {
      username,
      password: "isolated account password",
    });
  const [{ id, invite }] = (
    await gm.send("campaign", { action: "create", name: "Driftbell", level: 5 })
  ).body.managed;
  const actor = await restoreCharacter(owner);
  await owner.send("campaign", { action: "join", invite });
  const member = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member });
  await owner.send("campaign", { action: "choose", id, actor });
  const view = { action: "read", id, actor };
  const { selection } = (await owner.send("participation", view)).body;
  const share = async (enabled: boolean) => {
    const reply = await owner.send("participation", {
      ...view,
      action: "share",
      selection,
      enabled,
    });
    assert.equal(reply.body.shared, enabled);
  };
  const read = async () =>
    (await gm.send("gm-session", { action: "read", id })).body;
  const { state, party } = await read();
  const seat = party[0].id;
  const encounter = beginEncounter(state, prepare(state, party, 5));
  const battle = encounter.battle!;
  battle.order = [seat];
  battle.current = seat;
  battle.phase = "act";
  battle.fighters[0].initiative = 18;
  encounter.battle = adjustCombatant(
    battle,
    seat,
    { hp: 12, maxHp: 20, ac: 23 },
    "Armor ruling and injury",
  );
  const started = await gm.send("gm-session", {
    action: "save",
    id,
    revision: 0,
    state: encounter,
    reason: "Deploy",
  });
  assert.equal(started.status, 200, started.body.error);
  await share(true);
  const before = (await owner.send("backup?id=" + actor)).body;
  const { stats } = (await read()).party[0];
  const change = {
    action: "importStats",
    id,
    revision: 1,
    seat,
    values: { fortitude: stats.fortitude, perception: stats.perception },
  };
  assert.equal((await owner.send("gm-session", change)).status, 403);
  assert.equal(
    (await gm.send("gm-session", { ...change, values: { fortitude: 999 } }))
      .status,
    409,
  );
  assert.equal(
    (await gm.send("gm-session", { ...change, values: { heroPoints: 1 } }))
      .status,
    400,
  );
  assert.equal(
    (await gm.send("gm-session", { ...change, values: {} })).status,
    400,
  );
  assert.equal(
    (
      await gm.send("gm-session", {
        ...change,
        values: { hp: stats.hp, maxHp: stats.maxHp },
      })
    ).status,
    400,
  );
  await share(false);
  assert.equal((await gm.send("gm-session", change)).status, 409);
  assert.equal((await read()).party[0].stats, undefined);
  await share(true);
  const result = await gm.send("gm-session", change);
  assert.equal(result.status, 200, result.body.error);
  assert.equal((await gm.send("gm-session", change)).status, 409);
  await share(false);
  const saved = await read();
  const card = saved.state.battle.fighters[0];
  assert.deepEqual(
    [card.hp, card.maxHp, card.ac, card.initiative],
    [12, 20, 23, 18],
  );
  assert.equal(card.fortitude, stats.fortitude);
  assert.equal(card.perception, stats.perception);
  assert.ok(!card.unverified.includes("fortitude"));
  assert.ok(card.unverified.includes("will"));
  assert.equal(saved.party[0].stats, undefined);
  assert.doesNotMatch(JSON.stringify(saved), new RegExp(actor));
  const display = (await owner.send("participation", view)).body.display;
  assert.doesNotMatch(
    JSON.stringify(display),
    /unverified|fortitude|perception|Armor ruling|import/i,
  );
  const undone = await gm.send("gm-session", {
    action: "undo",
    id,
    revision: 2,
  });
  assert.deepEqual(undone.body.state, started.body.state);
  assert.deepEqual((await owner.send("backup?id=" + actor)).body, before);
  await share(true);
  await owner.send("campaign", { action: "choose", id, actor: null });
  await owner.send("campaign", { action: "choose", id, actor });
  assert.notEqual((await read()).party[0].id, seat);
  assert.equal(
    (await gm.send("gm-session", { ...change, revision: 3 })).status,
    409,
  );
});
