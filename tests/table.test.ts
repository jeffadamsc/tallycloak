import { test } from "node:test";
import assert from "node:assert/strict";
import { client, restoreCharacter } from "./http-fixture.ts";
import { combatant, newBattle } from "../packages/domain/battle.ts";
import { initiative } from "../packages/domain/engine.ts";
import { Store } from "../packages/storage/store.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { playerDisplay } from "../packages/domain/participation.ts";
import {
  rollInitiative,
  setInitiative,
} from "../packages/domain/initiative.ts";
import { initiativeProposal } from "../packages/domain/table.ts";

process.env.TALLYCLOAK_DB = ":memory:";
process.env.PORT = "42816";
const { server } = await import("../apps/api/server.ts");
let number = 0;
async function account() {
  const player = client(server, "127.0.0.1:42816");
  const response = await player.send("register", {
    username: "Table" + ++number,
    password: "isolated player test",
  });
  assert.equal(response.status, 200, response.body.error);
  return player;
}
async function table(
  player: Awaited<ReturnType<typeof account>>,
  op: object,
  status = 200,
) {
  const result = await player.send("table", op);
  assert.equal(result.status, status, result.body.error || JSON.stringify(op));
  return result.body;
}
async function setup() {
  const gm = await account(),
    player = await account();
  const {
    body: {
      managed: [{ id, invite }],
    },
  } = await gm.send("campaign", { action: "create", name: "Gate", level: 5 });
  const actor = await restoreCharacter(player);
  await player.send("campaign", { action: "join", invite });
  const member = (await gm.send("campaigns")).body.managed[0].members[0].id;
  await gm.send("campaign", { action: "add", id, member });
  const choose = (actor: string | null) =>
    player.send("campaign", { action: "choose", id, actor });
  await choose(actor);
  const read = async () =>
    (await gm.send("gm-session", { action: "read", id })).body;
  const {
    party: [{ id: seat }],
    state,
  } = await read();
  const battle = newBattle([
    combatant({ id: seat, name: "Mira", kind: "pc", level: 5 }),
  ]);
  battle.secret = "ambush";
  battle.log = ["Secret strike 28"];
  battle.order = [seat];
  const change = async (revision: number, action = "save") => {
    const result = await gm.send("gm-session", {
      action,
      id,
      revision,
      reason: "First contact",
      state: { ...state, battle },
    });
    assert.equal(result.status, 200, result.body.error);
  };
  await change(0);
  const target = { id, actor };
  const inbox = () => table(gm, { action: "gmRead", id });
  const mine = () => table(player, { action: "playerRead", ...target });
  const view = async () => (await player.send("view?id=" + actor)).body;
  const offer = async (body: object, revision = 1) =>
    table(gm, {
      id,
      seat,
      action: "offer",
      key: crypto.randomUUID(),
      revision,
      body,
    });
  const preview = async (message: string, status = 200) =>
    table(player, { ...target, action: "preview", message }, status);
  const confirm = async (message: string, key: string, status = 200) =>
    table(
      player,
      { ...target, action: "confirm", message, key, confirm: true },
      status,
    );
  return {
    gm,
    player,
    id,
    actor,
    member,
    choose,
    read,
    seat,
    battle,
    change,
    target,
    inbox,
    mine,
    view,
    offer,
    preview,
    confirm,
  };
}

test("Player decisions stay private to the seat and GM, preserve rolls and never take a turn automatically", async () => {
  const {
    gm,
    player,
    id,
    actor,
    seat,
    target,
    inbox,
    mine,
    view,
    read,
    change,
  } = await setup();
  const other = await account();
  const stale = await mine();
  assert.deepEqual(Object.keys(stale).sort(), ["items", "stamp"]);
  const decide = {
    action: "decide",
    ...target,
    stamp: stale.stamp,
    key: crypto.randomUUID(),
    body: { kind: "initiative", skill: "Perception" },
  };
  await table(other, decide, 403);
  await table(player, { ...decide, actor: crypto.randomUUID() }, 409);
  await table(player, { action: "gmRead", id }, 403);
  const roll = await table(player, decide);
  const bonus = initiative((await view()).state, "Perception")!.total;
  assert.ok(roll.body.total > bonus && roll.body.total <= bonus + 20);
  assert.equal(roll.body.rolled, true);
  await table(player, decide, 409);
  assert.deepEqual((await mine()).items, [roll]);
  const physical = { kind: "initiative", skill: "Stealth", total: 24 };
  await table(player, { ...decide, key: crypto.randomUUID(), body: physical });
  for (const kind of ["reaction", "action", "alert", "join"])
    await table(player, {
      ...decide,
      key: crypto.randomUUID(),
      body: { kind, details: "I move." },
    });
  const decisions = await inbox();
  assert.equal(decisions.items.length, 6);
  assert.ok(
    decisions.items.every((item: { seat: string }) => item.seat === seat),
  );
  assert.deepEqual(decisions.items.at(-2).body, { ...physical, rolled: false });
  assert.doesNotMatch(
    JSON.stringify(decisions),
    new RegExp(actor + "|Ashfall|hp|bonus|events|modifier|notes|secret", "i"),
  );
  assert.doesNotMatch(
    JSON.stringify(await mine()),
    new RegExp(seat + "|ambush|Secret strike|revision|battle", "i"),
  );
  assert.equal((await read()).state.battle.fighters[0].initiative, null);
  assert.equal((await view()).revision, 1);
  const review = { id, action: "review", message: roll.id };
  await table(player, review, 403);
  await table(gm, review);
  await table(gm, review, 409);
  assert.equal((await mine()).items.at(-1).status, "reviewed");
  await table(
    player,
    {
      ...decide,
      key: crypto.randomUUID(),
      body: { kind: "initiative", skill: "Invented" },
    },
    400,
  );
  await change(1);
  await table(player, { ...decide, key: crypto.randomUUID() }, 409);
  assert.notEqual((await mine()).stamp, stale.stamp);
});

test("A table initiative adjustment applies only to a sheet roll and stays private", async () => {
  const { player, target, mine, view, inbox } = await setup();
  const body = { kind: "initiative", skill: "Perception", adjustment: 21 };
  const op = {
    action: "decide",
    ...target,
    stamp: (await mine()).stamp,
    key: crypto.randomUUID(),
    body,
  };
  await table(player, { ...op, body: { ...body, total: 22 } }, 400);
  const roll = await table(player, op);
  const bonus = initiative((await view()).state, "Perception")!.total;
  assert.ok(roll.body.total > bonus + 21 && roll.body.total <= bonus + 41);
  assert.deepEqual((await inbox()).items[0].body, {
    kind: "initiative",
    skill: "Perception",
    total: roll.body.total,
    rolled: true,
  });
});

test("Healing offers need fresh owner confirmation, respect the HP cap and apply once", async () => {
  const { offer, preview, confirm, view, inbox } = await setup();
  const hp = (await view()).state.hp;
  const hit = await offer({ kind: "damage", amount: 6 });
  const heal = await offer({ kind: "heal", amount: 24, magical: true });
  await preview(heal.id, 400);
  await confirm(hit.id, (await preview(hit.id)).key);
  const stale = await preview(heal.id);
  const extra = await offer({ kind: "damage", amount: 1 });
  await confirm(extra.id, (await preview(extra.id)).key);
  await confirm(heal.id, stale.key, 409);
  const plan = await preview(heal.id);
  assert.equal((await view()).state.hp, hp - 7);
  const updated = await confirm(heal.id, plan.key);
  assert.equal(updated.state.hp, hp);
  assert.deepEqual(await confirm(heal.id, plan.key), updated);
  assert.equal((await inbox()).items[1].status, "confirmed");
});

test("An inbox poll cannot refresh the decision stamp attached to an older display", async () => {
  const { player, mine, target, change, inbox, gm, id } = await setup();
  const display = async () =>
    (await player.send("participation", { action: "read", ...target })).body;
  const original = await display();
  assert.equal(original.stamp, (await mine()).stamp);
  await change(1, "undo");
  const refreshed = await mine();
  assert.notEqual(refreshed.stamp, original.stamp);
  const decision = {
    action: "decide",
    ...target,
    stamp: original.stamp,
    key: crypto.randomUUID(),
    body: { kind: "initiative", skill: "Stealth", total: 24 },
  };
  await table(player, decision, 409);
  assert.deepEqual((await inbox()).items, []);
  const current = await display();
  assert.equal(current.display.battle, undefined);
  assert.equal(current.stamp, refreshed.stamp);
  assert.equal(current.selection, original.selection);

  // Keep the early roll visible without attaching it to the next battle.
  const early = await table(player, {
    action: "decide",
    ...target,
    stamp: (await mine()).stamp,
    key: crypto.randomUUID(),
    body: { kind: "initiative", skill: "Perception", total: 18 },
  });
  assert.equal((await mine()).items[0].early, true);
  await change(2);
  assert.equal((await mine()).submitted, undefined);
  assert.equal((await mine()).items[0].early, true);
  assert.equal(
    (
      await gm.send("gm-session", {
        id,
        action: "accept",
        message: early.id,
        revision: 3,
      })
    ).status,
    409,
  );
});

test("A GM can keep a manually recorded total after a player submits, without changing the order or exposing the roll", async () => {
  const { gm, id, player, target, change, read, battle, inbox, mine } =
    await setup();
  const display = async () =>
    (await player.send("participation", { action: "read", ...target })).body;
  const send = async (body: object) =>
    table(player, {
      action: "decide",
      ...target,
      stamp: (await mine()).stamp,
      key: crypto.randomUUID(),
      body,
    });
  const first = await send({
    kind: "initiative",
    skill: "Perception",
    total: 16,
  });
  assert.equal((await mine()).submitted, first.id);
  assert.equal((await inbox()).items[0].round, null);
  const keep = { action: "keep", id, revision: 1, message: first.id };
  await table(gm, keep, 409);
  battle.fighters[0].initiative = 16;
  await change(1);
  assert.deepEqual((await display()).display.battle.order, [
    { name: "Mira", current: false, effects: [], initiativeRecorded: true },
  ]);
  await table(player, { ...keep, revision: 2 }, 403);
  await table(gm, keep, 409);
  assert.equal((await mine()).items[0].status, "pending");
  await table(gm, { ...keep, revision: 2 });
  await table(gm, { ...keep, revision: 2 }, 409);
  assert.equal((await mine()).submitted, undefined);
  assert.equal((await mine()).items[0].status, "reviewed");
  assert.equal((await display()).accepted, undefined);
  const other = await send({ kind: "action", details: "Stride" });
  await table(gm, { ...keep, revision: 2, message: other.id }, 409);
  battle.phase = "start";
  battle.current = battle.order[0];
  battle.fighters[0].initiative = 27;
  battle.fighters[0].skill = "Private skill";
  await change(2);
  const late = await send({
    kind: "initiative",
    skill: "Perception",
    total: 16,
  });
  const before = await read();
  await table(gm, { ...keep, revision: 3, message: late.id });
  assert.deepEqual(await read(), before);
  assert.equal((await mine()).items[0].status, "reviewed");
  const privateEntry = await display();
  assert.equal(privateEntry.accepted, undefined);
  assert.doesNotMatch(
    JSON.stringify(privateEntry.display.battle.order),
    /Private|27/,
  );
  assert.equal((await mine()).items[1].status, "pending");
});

test("Ending an encounter closes only its outstanding initiative proposals and undo restores them", async () => {
  const { gm, id, player, target, mine, inbox, read, change, offer } =
    await setup();
  const decide = async (body: object) =>
    table(player, {
      action: "decide",
      ...target,
      stamp: (await mine()).stamp,
      key: crypto.randomUUID(),
      body,
    });
  const proposed = await decide({
    kind: "initiative",
    skill: "Perception",
    total: 16,
  });
  await decide({ kind: "reaction", details: "Pass" });
  await offer({ kind: "xp", amount: 10 });
  const { state } = await read();
  delete state.battle;
  const finish = await gm.send("gm-session", {
    id,
    action: "save",
    revision: 1,
    reason: "Finish encounter",
    state,
  });
  assert.equal(finish.status, 200, finish.body.error);
  const statuses = (mail: { items: { status: string }[] }) =>
    mail.items.map((i) => i.status);
  assert.deepEqual(statuses(await mine()), ["pending", "pending", "closed"]);
  assert.deepEqual(statuses(await inbox()), ["pending", "pending", "closed"]);
  assert.equal((await mine()).submitted, undefined);
  await table(
    gm,
    { id, action: "keep", message: proposed.id, revision: 2 },
    409,
  );
  await change(2, "undo");
  assert.deepEqual(statuses(await mine()), ["pending", "pending", "pending"]);
  assert.equal((await mine()).submitted, proposed.id);
});

test("Only the GM can offer allowed operations at the current revision to an active seat in this campaign", async () => {
  const { gm, player, id, seat, inbox, target } = await setup();
  const op = {
    id,
    seat,
    action: "offer",
    revision: 1,
    key: crypto.randomUUID(),
    body: { kind: "damage", amount: 6 },
  };
  await table(player, op, 403);
  await table(gm, { ...op, revision: 0 }, 409);
  await table(gm, { ...op, seat: "0".repeat(32) }, 409);
  const {
    body: {
      managed: [{ id: second }],
    },
  } = await gm.send("campaign", { action: "create", name: "Second", level: 5 });
  await table(gm, { ...op, id: second, revision: 0 }, 409);
  for (const body of [
    { kind: "rest" },
    { kind: "heal", amount: 0 },
    { kind: "heal", amount: 12, impact: "critical" },
    { kind: "xp", amount: -12 },
    { kind: "damage", amount: 0 },
    { kind: "condition", label: "x".repeat(200), value: 1 },
    { kind: "damage", amount: 3, keepHeld: [1] },
  ])
    await table(gm, { ...op, body }, 400);
  await table(
    player,
    {
      ...target,
      action: "decide",
      key: op.key,
      body: op.body,
      stamp: "0".repeat(64),
    },
    400,
  );
  const offer = await table(gm, op);
  await table(gm, op, 409);
  assert.deepEqual((await inbox()).items, [offer]);
  await table(gm, { action: "review", id, message: offer.id }, 409);
  await table(gm, { action: "withdraw", id: second, message: offer.id }, 409);
});

test("Preview and confirmation stay bound to the exact offer, owner, selection and sheet revision, including retries", async () => {
  const {
    gm,
    player,
    actor,
    id,
    target,
    view,
    offer,
    inbox,
    preview,
    confirm,
  } = await setup();
  const { id: damage } = await offer({ kind: "damage", amount: 5 });
  const { id: reward } = await offer({ kind: "xp", amount: 80 });
  const initial = await view();
  const review = await preview(damage);
  assert.equal(review.summary, "Took 5 damage");
  assert.ok(review.changes.length);
  assert.equal((await view()).revision, initial.revision);
  assert.equal(
    (await player.send("confirm", { key: review.key, confirm: true })).status,
    400,
  );
  await table(gm, { action: "preview", ...target, message: damage }, 403);
  await table(
    player,
    { action: "confirm", ...target, message: damage, key: review.key },
    400,
  );
  await confirm(reward, review.key, 409);
  const newer = await preview(damage);
  await confirm(damage, review.key, 409);
  const award = await preview(reward);
  const updated = await confirm(damage, newer.key);
  assert.equal(updated.state.hp, initial.state.hp - 5);
  assert.deepEqual(await confirm(damage, newer.key), updated);
  await preview(damage, 409);
  await confirm(reward, award.key, 409);
  assert.equal((await inbox()).items[0].status, "pending");
  const renewed = await preview(reward);
  assert.equal((await confirm(reward, renewed.key)).state.xp, 80);
  const condition = await offer({
    kind: "condition",
    label: "Frightened",
    value: 2,
  });
  const applied = await confirm(
    condition.id,
    (await preview(condition.id)).key,
  );
  assert.equal(
    applied.state.effects.find(
      (e: { label: string }) => e.label === "Frightened",
    ).value,
    2,
  );
  assert.equal(applied.revision, initial.revision + 3);
  assert.ok(
    (await inbox()).items.every(
      (item: { status: string }) => item.status === "confirmed",
    ),
  );
  assert.doesNotMatch(
    JSON.stringify(await inbox()),
    new RegExp(
      actor + "|" + newer.key + "|Ashfall|changes|warnings|hp|events|notes",
      "i",
    ),
  );
  await table(player, { action: "dismiss", ...target, message: damage }, 409);
  await table(gm, { action: "withdraw", id, message: damage }, 409);
});

test("Dismissal, withdrawal, switching away and back, or removal invalidates outstanding reviews", async () => {
  const {
    player,
    gm,
    id,
    actor,
    member,
    choose,
    target,
    mine,
    view,
    offer,
    preview,
    confirm,
    inbox,
  } = await setup();
  const xp = { kind: "xp", amount: 50 };
  const dismissed = await offer(xp);
  const review = await preview(dismissed.id);
  await table(player, { ...target, action: "dismiss", message: dismissed.id });
  await confirm(dismissed.id, review.key, 409);
  const withdrawn = await offer(xp);
  const second = await preview(withdrawn.id);
  await table(gm, { id, action: "withdraw", message: withdrawn.id });
  await confirm(withdrawn.id, second.key, 409);
  assert.deepEqual(
    (await mine()).items.map((i: { status: string }) => i.status),
    ["withdrawn", "dismissed"],
  );
  const pending = await offer(xp);
  const token = await preview(pending.id);
  const stamp = (await mine()).stamp;
  const replacement = await restoreCharacter(player);
  await choose(replacement);
  await confirm(pending.id, token.key, 409);
  await choose(actor);
  assert.deepEqual((await inbox()).items, []);
  assert.notEqual((await mine()).stamp, stamp);
  await confirm(pending.id, token.key, 409);
  await gm.send("campaign", { action: "remove", id, member });
  await preview(pending.id, 403);
  await confirm(pending.id, token.key, 403);
  assert.equal((await view()).revision, 1);
});

test("Undo withdraws outstanding offers and requests corrections only for confirmations crossing the undone decision", async () => {
  const { gm, id, change, view, offer, inbox, preview, confirm, mine } =
    await setup();
  const xp = { kind: "xp", amount: 40 };
  const a = await offer(xp);
  await confirm(a.id, (await preview(a.id)).key);
  await change(1);
  const b = await offer(xp, 2);
  await confirm(b.id, (await preview(b.id)).key);
  const c = await offer(xp, 2);
  const token = await preview(c.id);
  await change(2, "undo");
  await confirm(c.id, token.key, 409);
  assert.deepEqual(
    (await inbox()).items.map((i: { status: string }) => i.status),
    ["withdrawn", "correction", "confirmed"],
  );
  await table(gm, { action: "resolve", id, message: b.id });
  const d = await offer(xp, 3);
  await change(3, "undo");
  assert.deepEqual(
    (await mine()).items.map((i: { status: string }) => i.status),
    ["withdrawn", "withdrawn", "resolved", "correction"],
  );
  await preview(d.id, 409);
  assert.equal((await view()).state.xp, 80);
});

test("Sheet execution rolls back a refused claim, keeps the preview available and does not repeat a successful claim", () => {
  const root = new Store(":memory:");
  try {
    const store = root.forOwner("owner");
    const actor = store.create(rangerSample(), "");
    const plan = store.preview(
      actor.id,
      actor.revision,
      [{ kind: "xp", amount: 20 }],
      "ui",
    );
    let calls = 0;
    const claim = () => {
      calls++;
    };
    assert.throws(
      () => root.forOwner("other").execute(plan.id, claim),
      /expired/,
    );
    assert.equal(calls, 0);
    assert.throws(
      () =>
        store.execute(plan.id, () => {
          store.db
            .prepare("UPDATE actors SET revision=9 WHERE id=?")
            .run(actor.id);
          throw new Error("Refused");
        }),
      /Refused/,
    );
    assert.equal(store.view(actor.id).revision, actor.revision);
    const next = store.execute(plan.id, claim);
    assert.equal(next.state.xp, 20);
    assert.deepEqual(store.execute(plan.id, claim), next);
    assert.equal(calls, 1);
  } finally {
    root.close();
  }
});

test("GM acceptance records the chosen total only in the matching battle and respects early reactions", () => {
  const b = newBattle([
    combatant({
      id: "pc",
      kind: "pc",
      level: 3,
      name: "Gale",
      reaction: true,
      perception: 6,
    }),
  ]);
  const msg = {
    id: crypto.randomUUID(),
    seat: "pc",
    battle: b.id,
    round: 1,
    status: "pending" as const,
    body: {
      kind: "initiative" as const,
      skill: "Stealth",
      total: 28,
      rolled: false,
    },
  };
  const acceptInitiative = (...args: Parameters<typeof initiativeProposal>) =>
    initiativeProposal(...args)?.();
  const next = acceptInitiative(b, msg)!;
  assert.deepEqual(next.order, ["pc"]);
  assert.equal(next.fighters[0].initiative, 28);
  assert.equal(next.fighters[0].skill, "Stealth");
  assert.equal(next.fighters[0].reaction, true);
  assert.equal(b.fighters[0].initiative, null);
  assert.equal(acceptInitiative(next, msg), undefined);
  assert.equal(acceptInitiative(undefined, msg), undefined);
  assert.equal(acceptInitiative({ ...b, paused: true }, msg), undefined);
  assert.equal(acceptInitiative({ ...b, phase: "start" }, msg), undefined);
  assert.equal(acceptInitiative(b, { ...msg, battle: "another" }), undefined);
  assert.equal(acceptInitiative(b, { ...msg, seat: "another" }), undefined);
  assert.equal(acceptInitiative(b, { ...msg, status: "reviewed" }), undefined);
  assert.equal(
    acceptInitiative(b, {
      ...msg,
      body: { kind: "action", details: "Stride" },
    }),
    undefined,
  );
  b.phase = "arrivals";
  b.fighters[0].reserve = true;
  assert.equal(acceptInitiative(b, msg)?.fighters[0].initiative, 28);
});

test("A solo GM plays only their own seat, even when they know another offer and its preview token", async () => {
  const { gm, id, player, target, read, offer, preview, mine } = await setup();
  const actor = await restoreCharacter(gm);
  await gm.send("campaign", { id, action: "play" });
  await gm.send("campaign", { id, actor, action: "choose" });
  const solo = { id, actor };
  const seats = (await read()).party;
  const first = await offer({ kind: "xp", amount: 60 });
  const plan = await preview(first.id);
  const second = await table(gm, {
    action: "offer",
    id,
    revision: 1,
    seat: seats[1].id,
    key: crypto.randomUUID(),
    body: { kind: "condition", label: "Frightened", value: 1 },
  });
  const messages = await table(gm, { action: "playerRead", ...solo });
  assert.deepEqual(
    messages.items.map((i: { id: string }) => i.id),
    [second.id],
  );
  assert.deepEqual(
    (await mine()).items.map((i: { id: string }) => i.id),
    [first.id],
  );
  await table(
    player,
    { action: "dismiss", ...target, message: second.id },
    409,
  );
  await table(gm, { action: "preview", ...solo, message: first.id }, 409);
  await table(
    gm,
    {
      action: "confirm",
      ...solo,
      message: first.id,
      key: plan.key,
      confirm: true,
    },
    409,
  );
  const apply = async (message: string) => {
    const preview = await table(gm, { action: "preview", ...solo, message });
    return table(gm, {
      action: "confirm",
      ...solo,
      message,
      key: preview.key,
      confirm: true,
    });
  };
  assert.ok((await apply(second.id)).state.effects.length);
  const remove = await table(gm, {
    action: "offer",
    id,
    revision: 1,
    seat: seats[1].id,
    key: crypto.randomUUID(),
    body: { kind: "condition", label: "Frightened", value: 0 },
  });
  assert.deepEqual((await apply(remove.id)).state.effects, []);
});

test("Outstanding decisions stay bounded and survive the recent history cutoff, independently of GM offers", async () => {
  const { gm, id, player, target, mine, offer, inbox, change } = await setup();
  await change(1, "undo");
  const stamp = (await mine()).stamp;
  const send = (status = 200) =>
    table(
      player,
      {
        action: "decide",
        ...target,
        stamp,
        key: crypto.randomUUID(),
        body: { kind: "reaction", details: "Pass" },
      },
      status,
    );
  const first = await send();
  for (let i = 1; i < 20; i++) await send();
  await send(400);
  const reward = await offer({ kind: "xp", amount: 5 }, 2);
  await table(player, { action: "dismiss", ...target, message: reward.id });
  const messages = await inbox();
  for (const item of messages.items.slice(1, -1))
    await table(gm, { id, action: "review", message: item.id });
  for (let i = 0; i < 13; i++) {
    const decision = await send();
    await table(gm, { id, action: "review", message: decision.id });
  }
  const kept = (await mine()).items;
  assert.equal(kept.length, 31);
  assert.equal(kept.at(-1).id, first.id);
});

test("Accepting initiative atomically checks the live seat, consumes the proposal and changes the encounter", async () => {
  const { gm, id, player, choose, mine, target, inbox, read } = await setup();
  const propose = async () =>
    table(player, {
      action: "decide",
      ...target,
      stamp: (await mine()).stamp,
      key: crypto.randomUUID(),
      body: { kind: "initiative", skill: "Stealth", total: 24 },
    });
  const accept = (message: string, revision = 1) =>
    gm.send("gm-session", { id, action: "accept", message, revision });
  const first = await propose();
  await table(gm, { action: "review", id, message: first.id });
  assert.equal((await accept(first.id)).status, 409);
  const second = await propose();
  assert.equal(
    (
      await player.send("gm-session", {
        id,
        action: "accept",
        message: second.id,
        revision: 1,
      })
    ).status,
    403,
  );
  assert.equal((await accept(second.id, 0)).status, 409);
  const accepted = await accept(second.id);
  assert.equal(accepted.status, 200, accepted.body.error);
  assert.equal(accepted.body.state.battle.fighters[0].initiative, 24);
  assert.equal(accepted.body.revision, 2);
  const { state, party } = await read();
  const owner = party[0].id;
  assert.equal(
    (await inbox()).items.find((i: { id: string }) => i.id === second.id)
      .status,
    "reviewed",
  );
  // The current receipt must survive the inbox's 30-message history limit.
  for (let i = 0; i < 30; i++) {
    const item = await propose();
    await table(gm, { action: "review", id, message: item.id });
  }
  assert.ok(
    !(await mine()).items.some((m: { id: string }) => m.id === second.id),
  );
  const { body: current } = await player.send("participation", {
    action: "read",
    ...target,
  });
  assert.deepEqual(current.accepted, { id: second.id, body: second.body });
  for (const viewer of [undefined, "other", owner])
    assert.ok(
      !JSON.stringify(playerDisplay(state, viewer)).includes(second.id),
    );
  assert.equal(
    setInitiative(state.battle, owner, {
      skill: "Perception",
      total: 30,
      reaction: false,
    }).fighters[0].initiativeMessage,
    undefined,
  );
  assert.equal(
    rollInitiative(
      {
        ...state.battle,
        fighters: [{ ...state.battle.fighters[0], initiativeBonus: 5 }],
      },
      owner,
      () => 10,
    ).fighters[0].initiativeMessage,
    undefined,
  );
  assert.equal((await accept(second.id, 2)).status, 409);
  const visibility = await gm.send("gm-session", {
    id,
    action: "save",
    revision: 2,
    reason: "Hide the participant",
    state: {
      ...state,
      battle: {
        ...state.battle,
        fighters: [{ ...state.battle.fighters[0], visibility: "hidden" }],
      },
    },
  });
  assert.equal(visibility.status, 200);
  const hidden = await player.send("participation", {
    action: "read",
    ...target,
  });
  assert.equal(hidden.body.accepted, undefined);
  assert.deepEqual(hidden.body.display.battle.order, []);
  const third = await propose();
  await choose(null);
  assert.equal((await accept(third.id, 3)).status, 409);
  assert.equal((await read()).revision, 3);
});

test("An optional XP reason is shown to its owner and never becomes a sheet instruction", async () => {
  const { offer, mine, preview, confirm } = await setup();
  const { id } = await offer({
    kind: "xp",
    amount: 90,
    reason: "Winch and lock",
  });
  assert.deepEqual((await mine()).items[0].body, {
    kind: "xp",
    amount: 90,
    reason: "Winch and lock",
  });
  const plan = await preview(id);
  const next = await confirm(id, plan.key);
  assert.equal(next.state.xp, 90);
});
