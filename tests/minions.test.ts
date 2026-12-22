import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import {
  companions,
  sheet,
  petDefaults,
} from "../packages/domain/companions.ts";
import { createHero } from "../packages/domain/builder.ts";
import { recommend } from "../packages/domain/planner.ts";
import { minionInfo } from "../packages/domain/minions.ts";
import { heldBulk } from "../packages/domain/market.ts";
import type { Op, State } from "../packages/domain/model.ts";

const hero = (role: string, path?: string) =>
  createHero(recommend({ name: "Iris", role, path }));
const encounter: Op = { kind: "mode", mode: "Encounter" };
const next: Op = { kind: "nextTurn" };
const apply = (s: State, ...ops: Op[]) => act(s, ops).state;
type Action = Extract<Op, { kind: "minion" }>["action"];
const pet = (action: Action): Op => ({
  kind: "minion",
  actor: "companion",
  action,
});
const familiar = (action: Action): Op => ({
  kind: "minion",
  actor: "familiar",
  action,
});
function add(s: State, ...names: string[]) {
  for (const label of names)
    s.progress!.feats.push({ label, level: 1, kind: "Class" });
}

test("Commands cost one action, never repeat in a turn and enforce Support's move restriction in either order", () => {
  const s = hero("Druid", "Animal");
  assert.throws(() => apply(s, pet("Command")), /Unavailable/);
  const first = apply(s, encounter);
  assert.throws(() => apply(first, pet("Strike")), /Unavailable/);
  const t = apply(first, pet("Command"));
  assert.deepEqual([t.turn!.actions, t.turn!.companion?.left], [2, 2]);
  assert.throws(() => apply(t, pet("Command")), /Unavailable/);
  const support = apply(t, pet("Support"));
  assert.throws(() => apply(support, pet("Strike")), /Unavailable/);
  assert.throws(() => apply(t, pet("Strike"), pet("Support")), /Unavailable/);
  assert.equal(apply(support, pet("Move")).turn!.companion!.left, 0);
  const u = apply(t, pet("Move"), pet("Support"));
  assert.equal(u.turn!.companion!.left, 0);
  assert.throws(() => apply(u, pet("Move")), /Unavailable/);
  assert.equal(apply(u, next).turn!.companion, undefined);
  assert.throws(
    () =>
      apply(
        u,
        next,
        { kind: "activity", label: "Run", cost: 3 },
        pet("Command"),
      ),
    /Not enough actions/,
  );
});

test("Mature animals and advanced constructs may act once independently. A downed minion cannot act", () => {
  for (const construct of [true, false]) {
    const s = construct
      ? hero("Inventor", "Construct")
      : hero("Druid", "Animal");
    add(
      s,
      construct ? "Advanced Construct Companion" : "Mature Animal Companion",
    );
    const t = apply(s, encounter, pet("Strike"));
    assert.deepEqual([t.turn!.actions, t.turn!.companion!.left], [3, 0]);
    assert.throws(() => apply(t, pet("Command")), /Unavailable/);
    const u = apply(t, next, pet("Command"), pet("Other"), pet("Strike"));
    assert.equal(u.turn!.actions, 2);
    const companion = companions(s)[0];
    const downed = apply(s, {
      kind: "companion",
      index: 0,
      data: { ...companion, wounds: sheet(s, companion).max },
    });
    assert.throws(
      () => apply(downed, encounter, pet("Command")),
      /Unavailable/,
    );
  }
});

test("Independent and commanded familiars share one allowance. Familiar Focus takes two minion actions once per day", () => {
  const s = hero("Witch");
  s.familiar!.abilities = "Independent, Familiar Focus, Restorative Familiar";
  const fp = s.pools.find((x) => x.recovery === "Refocus")!;
  assert.ok(!minionInfo(s, "familiar").options.includes("Familiar Focus"));
  fp.current = 0;
  const t = apply(s, encounter, familiar("Other"));
  assert.throws(() => apply(t, familiar("Command")), /Unavailable/);
  assert.throws(
    () => apply(t, next, familiar("Familiar Focus")),
    /Unavailable/,
  );
  const u = apply(t, next, familiar("Command"), familiar("Familiar Focus"));
  assert.deepEqual([u.turn!.actions, u.turn!.familiar!.left], [2, 0]);
  assert.equal(u.pools.find((p) => p.label === fp.label)!.current, 1);
  u.pools.find((p) => p.label === fp.label)!.current = 0;
  assert.throws(
    () => apply(u, next, familiar("Command"), familiar("Familiar Focus")),
    /Unavailable/,
  );
  assert.equal(
    apply(u, next, familiar("Command"), familiar("Restorative Familiar")).turn!
      .familiar!.left,
    0,
  );
  assert.equal(
    apply(s, familiar("Familiar Focus")).pools.find(
      (x) => x.label === fp.label,
    )!.current,
    1,
  );
});

test("Recall uses three owner actions, and Share Senses ends and becomes available on separate timers", () => {
  const s = hero("Witch");
  s.familiar!.abilities = "Recall Familiar, Share Senses";
  const t = apply(s, encounter, familiar("Recall Familiar"));
  assert.equal(t.turn!.actions, 0);
  assert.throws(
    () => apply(t, next, familiar("Recall Familiar")),
    /Unavailable/,
  );
  const u = apply(t, next, familiar("Share Senses"));
  assert.equal(u.turn!.actions, 2);
  assert.ok(
    u.effects.some(
      (e) => e.label === "Share Senses" && e.until === u.time + 60,
    ),
  );
  assert.ok(
    u.effects.some(
      (e) => e.label === "Used · Share Senses" && e.until === u.time + 600,
    ),
  );
});

test("Assigning barding transfers carried Bulk and applies armor, Dexterity cap, Speed and check penalties", () => {
  const s = hero("Druid", "Animal");
  const wolf = companions(s)[0];
  const original = sheet(s, wolf);
  const label = "Barding (Heavy; Small or Medium)";
  const t = apply(s, {
    kind: "shop",
    lines: [{ id: label, quantity: 1, mode: "free" }],
  });
  assert.equal(heldBulk(t).light, 40);
  const u = apply(t, {
    kind: "manage",
    index: 0,
    label,
    category: "Adventuring gear",
    bulk: 40,
    location: "Companion",
    invested: false,
    notes: "",
  });
  assert.equal(heldBulk(u).light, 0);
  assert.throws(() => apply(u, { kind: "equip", index: 0 }), /companion/);
  const armored = sheet(u, wolf);
  assert.equal(armored.ac, original.ac! + 3);
  assert.equal(armored.speed, "30 ft");
  assert.equal(armored.checks.Acrobatics, original.checks.Acrobatics - 3);
  assert.equal(sheet(u, petDefaults("Construct")).barding, undefined);
  u.items[0].stockId = "Barding (Light; Small or Medium)";
  assert.equal(sheet(u, wolf).speed, "35 ft");
  assert.equal(sheet(u, petDefaults("Bear")).speed, "35 ft");
  assert.equal(sheet(u, petDefaults("Bear")).ac, 16);
  u.items[0].broken = true;
  assert.equal(sheet(u, wolf).ac, original.ac);
});

test("Eidolon evolution choices follow the relevant feats and do not alter shared HP", () => {
  const s = hero("Summoner");
  s.progress!.feats = [];
  const data = {
    ...companions(s)[0],
    weaponry: { attack: "Primary" as const, trait: "grapple" as const },
    heart: { attack: "Ranged" as const, type: "fire" as const },
    ranged: "piercing" as const,
  };
  const update: Op = { kind: "companion", index: 0, data };
  assert.throws(() => apply(s, update), /evolution/);
  add(s, "Advanced Weaponry", "Energy Heart");
  assert.throws(() => apply(s, update), /evolution/);
  add(s, "Ranged Combatant");
  const before = sheet(s, companions(s)[0]);
  assert.equal(before.evolutions?.length, 3);
  const u = apply(s, update);
  const after = sheet(u, companions(u)[0]);
  assert.match(
    after.evolutions!.join(" "),
    /Primary gains grapple.*fire · resistance 1.*1d4 fire/,
  );
  assert.equal(after.hp, u.hp);
});
