import assert from "node:assert/strict";
import { test } from "node:test";
import {
  combatant,
  newBattle,
  battleSchema,
  type Battle,
  type BattleEffect,
  type Combatant,
} from "../packages/domain/battle.ts";
import {
  applyDamage,
  deathThreshold,
  healBattle,
  recoverBattle,
  recoveryDC,
  resolveHeroicRecovery,
} from "../packages/domain/battle-damage.ts";
import { resolveAction } from "../packages/domain/combat.ts";
import {
  sortInitiative,
  initiativePenalty,
  setInitiative,
  commandMinion,
  canDelayOrReady,
  canReact,
  rollInitiative,
  moveTie,
  beginInitiative,
  startTurn,
  advancePhase,
  delayTurn,
  returnFromDelay,
  nextActor,
  moveBefore,
  adjustCounters,
  readyAction,
  useReady,
  suggestArrival,
  admitReserve,
  confirmHazard,
  effectPrompt,
  resolveEffect,
  addEffect,
  removeEffect,
  regenerate,
  regenerationDue,
  recoveryDue,
  minionRecoveries,
  sustainEffect,
} from "../packages/domain/initiative.ts";

const hero = (id = "p", overrides: Partial<Combatant> = {}) =>
  combatant({
    id,
    name: id,
    kind: "pc",
    level: 5,
    initiative: 20,
    hp: 30,
    maxHp: 30,
    ...overrides,
  });
const guard = (id = "g", overrides: Partial<Combatant> = {}) =>
  hero(id, { kind: "npc", initiative: 10, perception: 6, ...overrides });
const minion = (id = "m", overrides: Partial<Combatant> = {}) =>
  guard(id, {
    initiative: null,
    side: "party",
    controller: "p",
    bond: "Companion",
    ...overrides,
  });
const effect = (
  label: string,
  fields: Partial<BattleEffect> = {},
): BattleEffect => ({
  label,
  value: 1,
  timing: "manual",
  public: false,
  ...fields,
});
const actor = (b: Battle, id = b.current) =>
  b.fighters.find((f) => f.id === id)!;
const resume = (b: Battle) => battleSchema.parse(JSON.parse(JSON.stringify(b)));
const turn = (b: Battle) => advancePhase(advancePhase(advancePhase(b)));

test("Shared NPC rolls skip PCs, reserves, simple hazards, out fighters and physical rolls", () => {
  const initial = newBattle([
    hero("p", { initiative: null }),
    guard("a", { initiative: null, batch: "watch" }),
    guard("b", { initiative: null, batch: "watch" }),
    guard("c", { initiative: null, kind: "complex" }),
    guard("r", { reserve: true }),
    guard("s", { kind: "simple" }),
    guard("o", { out: true }),
    guard("g"),
  ]);
  let rolls = 0;
  const b = rollInitiative(initial, undefined, () => ++rolls);
  assert.equal(rolls, 2);
  assert.equal(actor(b, "a").initiative, 7);
  assert.equal(actor(b, "b").initiative, 7);
  assert.equal(actor(b, "c").initiative, 8);
  assert.equal(actor(b, "g").initiative, 10);
  assert.equal(actor(initial, "a").initiative, null);
  assert.throws(() => beginInitiative(b), /initiative/i);
  assert.throws(() => rollInitiative(b, "r"));
  assert.throws(() => rollInitiative(b, "o"));
  assert.throws(() => rollInitiative(b, "s"));
  assert.throws(() => rollInitiative(b, "x"));
  assert.throws(() => rollInitiative(b, "p", () => 21));
  const set = setInitiative(b, "p", {
    skill: "Stealth",
    bonus: 11,
    total: 25,
    reaction: true,
  });
  assert.equal(actor(set, "p").reaction, true);
  assert.equal(
    actor(
      rollInitiative(set, "p", () => 12),
      "p",
    ).initiative,
    23,
  );
  const started = beginInitiative(set);
  assert.deepEqual(started.order, ["p", "g", "c", "a", "b"]);
  assert.equal(started.current, "p");
  assert.equal(started.phase, "start");
  assert.throws(() => rollInitiative(started, "p"));
  assert.throws(() => beginInitiative(started));
  assert.throws(() => sortInitiative(started));
  const skill = hero("rogue", {
    skill: "Stealth",
    skills: [{ name: "Stealth", modifier: 9 }],
  });
  assert.equal(
    actor(
      rollInitiative(newBattle([skill]), "rogue", () => 2),
      "rogue",
    ).initiative,
    11,
  );
});

test("Opposition wins default ties, tied players set their order", () => {
  const b = sortInitiative(
    newBattle([
      hero("p"),
      hero("q"),
      guard("g", { initiative: 20 }),
      guard("x"),
    ]),
  );
  assert.deepEqual(b.order, ["g", "p", "q", "x"]);
  assert.deepEqual(beginInitiative(moveTie(b, "q", "p")).order, [
    "g",
    "q",
    "p",
    "x",
  ]);
  assert.throws(() => moveTie(b, "x", "p"));
  assert.throws(() => moveTie(b, "p", "p"));
  assert.throws(() => moveTie(beginInitiative(b), "q", "p"));
});

test("Minions occupy their controller's turn, including late arrivals, without rolling or delaying independently", () => {
  const initial = newBattle([
    hero(),
    minion("dog", { actions: 2, attacks: 2, reaction: true }),
    minion("fox", { bond: "Familiar", arrival: 2 }),
    guard("g", { initiative: null }),
  ]);
  const rolled = rollInitiative(initial, undefined, () => 7);
  assert.deepEqual(rolled.order, ["p", "g"]);
  assert.equal(actor(rolled, "dog").initiative, null);
  assert.throws(() => rollInitiative(rolled, "dog"));
  assert.throws(() =>
    setInitiative(rolled, "dog", {
      skill: "Perception",
      total: 19,
      reaction: false,
    }),
  );
  const start = beginInitiative(rolled);
  assert.equal(actor(start, "fox").reserve, false);
  assert.equal(actor(start, "dog").actions, 0);
  assert.equal(actor(start, "dog").attacks, 0);
  assert.equal(actor(start, "dog").reaction, false);
  assert.equal(canReact(actor(initial, "dog")), false);
  assert.equal(canDelayOrReady(actor(start, "dog")), false);
  assert.throws(() => commandMinion(start, "dog", "command"));
  const act = advancePhase(start);
  assert.throws(() => commandMinion(act, "fox", "independent"));
  const commanded = commandMinion(act, "dog", "command");
  assert.equal(actor(commanded).actions, 2);
  assert.equal(actor(commanded, "dog").actions, 2);
  assert.equal(actor(commanded, "dog").acted, 1);
  assert.equal(actor(commanded, "dog").reaction, false);
  assert.throws(() => commandMinion(resume(commanded), "dog", "command"));
  const end = advancePhase(commanded);
  assert.equal(actor(end, "dog").actions, 0);
  const other = advancePhase(end);
  assert.throws(() => commandMinion(advancePhase(other), "dog", "command"));
  const round2 = startTurn(turn(other));
  assert.throws(() => rollInitiative(round2, "fox"));
  assert.throws(() => admitReserve(round2, "fox", 2));
  const independent = commandMinion(advancePhase(round2), "fox", "independent");
  assert.equal(actor(independent, "fox").actions, 1);
  assert.equal(actor(independent).actions, 3);
  assert.throws(() => commandMinion(independent, "fox", "command"));
  const again = commandMinion(independent, "dog", "command");
  assert.equal(actor(again, "dog").actions, 2);
  assert.equal(actor(again).actions, 2);
  assert.equal(again.seconds, 6);
});

test("A command requires a capable controller with an action and an available minion", () => {
  const act = (changes: Partial<Combatant> = {}) =>
    advancePhase(
      beginInitiative(
        newBattle([hero(), hero("q"), minion("m", changes), guard()]),
      ),
    );
  const b = act();
  for (const f of [
    { hp: 0 },
    { out: true },
    { reserve: true },
    { controller: "q" },
    { effects: [effect("Petrified")] },
    { effects: [effect("Unconscious")] },
  ])
    assert.throws(() => commandMinion(act(f), "m", "command"));
  assert.throws(() => commandMinion({ ...b, paused: true }, "m", "command"));
  assert.throws(() => commandMinion(b, "g", "command"));
  assert.throws(() => commandMinion(b, "m", "summoned"));
  assert.throws(() =>
    commandMinion(addEffect(b, "p", effect("Unconscious")), "m", "independent"),
  );
  assert.throws(() =>
    commandMinion(
      adjustCounters(b, "p", { actions: 0 }, "Cast"),
      "m",
      "command",
    ),
  );
  const held = act({ reserve: true, initiative: 16 });
  assert.throws(() => admitReserve(held, "m", 1));
  assert.throws(() => rollInitiative(held, "m"));
  assert.equal(actor(b).actions, 3);
});

test("Mounted companions share attacks and minion conditions apply when actions are granted", () => {
  const b = advancePhase(
    beginInitiative(
      newBattle([
        hero(),
        minion("m", {
          bond: "Mounted companion",
          effects: [effect("Stunned"), effect("Slowed"), effect("Quickened")],
        }),
      ]),
    ),
  );
  const commanded = commandMinion(
    adjustCounters(b, "p", { attacks: 1, actions: 2 }, "Strike"),
    "m",
    "command",
  );
  assert.equal(actor(commanded, "m").attacks, 1);
  assert.equal(actor(commanded, "m").actions, 2);
  assert.equal(actor(commanded, "m").effects.length, 2);
  const stunned = addEffect(commanded, "m", effect("Stunned"));
  assert.equal(actor(stunned, "m").actions, 1);
  assert.equal(actor(stunned).actions, 1);
});

test("Summons act immediately after casting, then require Sustain and expire without it even on Ready", () => {
  const act = advancePhase(
    beginInitiative(newBattle([hero(), minion("spirit", { bond: "Summon" })])),
  );
  assert.throws(() => commandMinion(act, "spirit", "command"));
  const cast = adjustCounters(act, "p", { actions: 0 }, "Cast");
  const summoned = commandMinion(cast, "spirit", "summoned");
  assert.equal(actor(summoned, "spirit").actions, 2);
  assert.equal(actor(summoned).actions, 0);
  const next = advancePhase(
    startTurn(advancePhase(advancePhase(resume(summoned)))),
  );
  assert.throws(() => commandMinion(next, "spirit", "summoned"));
  assert.throws(() => commandMinion(next, "spirit", "independent"));
  const sustained = commandMinion(next, "spirit", "command");
  assert.equal(actor(sustained).actions, 2);
  assert.equal(actor(sustained, "spirit").actions, 2);
  assert.equal(actor(advancePhase(sustained), "spirit").out, false);
  assert.equal(actor(advancePhase(next), "spirit").out, true);
  assert.equal(actor(readyAction(next, "Strike", "Moves"), "spirit").out, true);
  assert.equal(actor(advancePhase(act), "spirit").out, false);
});

test("A GM can resolve a companion’s recovery without using its controller’s recovery check", () => {
  const start = beginInitiative(
    newBattle([
      hero(),
      minion("m", {
        hp: 0,
        effects: [effect("Unconscious"), effect("Dying")],
      }),
    ]),
  );
  assert.equal(recoveryDue(start), 0);
  assert.deepEqual(minionRecoveries(start), [{ name: "m", id: "m", dc: 11 }]);
  assert.throws(() => advancePhase(start), /recovery/i);
  assert.throws(() => delayTurn(start), /recovery/i);
  const stabilized = recoverBattle(start, 11, undefined, "m");
  assert.equal(stabilized.recovered, undefined);
  assert.equal(actor(stabilized, "m").recovered, true);
  assert.deepEqual(actor(stabilized, "m").effects, [
    effect("Unconscious"),
    effect("Wounded"),
  ]);
  assert.deepEqual(minionRecoveries(stabilized), []);
  assert.equal(actor(stabilized, "m").hp, 0);
  assert.throws(() => commandMinion(advancePhase(stabilized), "m", "command"));
  const healed = healBattle(stabilized, "m", 4);
  const ready = commandMinion(advancePhase(resume(healed)), "m", "command");
  assert.equal(actor(ready, "m").actions, 2);
  assert.equal(actor(ready, "m").effects[0].label, "Wounded");
  assert.deepEqual(actor(ready).effects, []);
  assert.equal(actor(ready).hp, 30);
});

test("Recovery checks follow the controller and persist independently across reloads", () => {
  const down = { hp: 0, effects: [effect("Dying")] };
  const b = beginInitiative(
    newBattle([
      hero("p", down),
      minion("fox", {
        ...down,
        bond: "Familiar",
        effects: [
          ...down.effects,
          effect(" dying ", { value: 2 }),
          effect("Wounded"),
        ],
      }),
      minion("mare", { ...down, bond: "Mounted companion", toughness: true }),
      minion("reserve", { ...down, reserve: true }),
      minion("future", { ...down, arrival: 2 }),
      minion("out", { ...down, out: true }),
      minion("dead", { ...down, effects: [...down.effects, effect("Dead")] }),
      minion("summon", { ...down, bond: "Summon", acted: 1 }),
      hero("q"),
      minion("other", { ...down, controller: "q" }),
    ]),
  );
  assert.deepEqual(minionRecoveries(b), [
    { id: "fox", name: "fox", dc: 12 },
    { id: "mare", name: "mare", dc: 10 },
  ]);
  for (const id of [
    "reserve",
    "future",
    "out",
    "dead",
    "summon",
    "other",
    "q",
    "missing",
  ])
    assert.throws(() => recoverBattle(b, 10, undefined, id));
  for (const face of [0, -1, 21, 1.5])
    assert.throws(() => recoverBattle(b, face, 10, "mare"));
  for (const dc of [0, 201, 1.5])
    assert.throws(() => recoverBattle(b, 10, dc, "mare"));
  assert.throws(() => recoverBattle({ ...b, paused: true }, 10, 10, "mare"));
  const fox = resume(recoverBattle(b, 20, undefined, "fox"));
  assert.equal(
    actor(fox, "fox").effects.find((e) => e.label === "Wounded")?.value,
    2,
  );
  assert.ok(actor(fox, "fox").effects.some((e) => e.label === "Unconscious"));
  assert.equal(recoveryDue(fox), 1);
  const controller = resume(recoverBattle(fox, 6));
  assert.equal(controller.recovered, true);
  assert.throws(() => recoverBattle(controller, 20));
  assert.throws(() => advancePhase(controller), /recovery/i);
  const mare = resume(recoverBattle(controller, 10, 11, "mare"));
  assert.match(mare.log.at(-1)!, /mare.*10 vs DC 11.*Failure/);
  assert.throws(() => recoverBattle(mare, 10, undefined, "mare"));
  assert.deepEqual(minionRecoveries(mare), []);
  const q = turn(mare);
  assert.deepEqual(
    minionRecoveries(q).map((f) => f.id),
    ["other"],
  );
  const next = startTurn(turn(recoverBattle(q, 11, undefined, "other")));
  assert.equal(recoveryDue(next), 2);
  assert.deepEqual(
    minionRecoveries(next).map((f) => f.id),
    ["mare", "future"],
  );
  const automatic = recoverBattle(next, undefined, undefined, "mare");
  assert.match(
    automatic.log.at(-1)!,
    /mare.*recovery (?:[1-9]|1\d|20) vs DC 11/,
  );
  assert.throws(() => recoverBattle(resume(automatic), 20, undefined, "mare"));
});

test("Delay resolves linked recovery before harmful effects and skips a second roll on return", () => {
  const start = beginInitiative(
    newBattle([
      hero(),
      minion("m", {
        hp: 0,
        significant: true,
        effects: [
          effect("Dying"),
          effect("Frightened"),
          effect("Burning", { timing: "persistent", damageType: "fire" }),
        ],
      }),
      guard(),
    ]),
  );
  const waiting = delayTurn(recoverBattle(start, 8, undefined, "m"));
  const fire = effectPrompt(waiting)!;
  const burned = resolveEffect(waiting, "m", fire.index, "damage", 1);
  assert.equal(
    actor(burned, "m").effects.find((e) => e.label === "Dying")?.value,
    3,
  );
  const guardTurn = advancePhase(
    resolveEffect(burned, "m", effectPrompt(burned)!.index, "flat", 20),
  );
  const back = returnFromDelay(
    advancePhase(advancePhase(resume(guardTurn))),
    "p",
  );
  assert.equal(back.phase, "act");
  assert.throws(() => recoverBattle(back, 20, undefined, "m"));
  const end = advancePhase(back);
  assert.equal(effectPrompt(end)?.effect.label, "Frightened");
  const next = startTurn(
    advancePhase(resolveEffect(end, "m", effectPrompt(end)!.index, "tick")),
  );
  const again = turn(next);
  assert.deepEqual(minionRecoveries(again), [{ name: "m", id: "m", dc: 13 }]);
  const dead = recoverBattle(again, 5, undefined, "m");
  assert.equal(actor(dead, "m").out, true);
  assert.equal(actor(dead, "m").effects.at(-1)?.label, "Dead");
  assert.deepEqual(minionRecoveries(dead), []);
  assert.equal(actor(advancePhase(dead)).actions, 3);
});

test("Diehard, Toughness and Doomed affect different recovery limits, including later damage", () => {
  const b = beginInitiative(
    newBattle([
      hero("p", {
        diehard: true,
        toughness: true,
        hp: 0,
        effects: [effect("Dying", { value: 3 })],
      }),
    ]),
  );
  assert.equal(recoveryDC(actor(b)), 12);
  assert.equal(deathThreshold(actor(b)), 5);
  const success = recoverBattle(b, 12);
  assert.equal(actor(success).effects.at(-1)?.value, 2);
  const failed = recoverBattle(b, 9);
  assert.equal(actor(failed).effects.at(-1)?.value, 4);
  assert.equal(actor(failed).out, false);
  assert.equal(actor(applyDamage(failed, "p", 2, "fire")).out, true);
  const doomed = addEffect(failed, "p", effect("Doomed"));
  assert.equal(actor(doomed).out, true);
  assert.equal(
    actor(doomed).effects.some((e) => e.label === "Doomed"),
    false,
  );
  assert.equal(
    actor(recoverBattle(addEffect(b, "p", effect("Doomed")), 9)).out,
    true,
  );
  const instant = addEffect(
    beginInitiative(newBattle([hero("p", { heroPoints: 2 })])),
    "p",
    effect("Doomed", { value: 4 }),
  );
  assert.equal(actor(instant).out, true);
  assert.equal(actor(instant).hp, 0);
  assert.throws(() => resolveHeroicRecovery(instant, "p", true));
});

test("Heroic Recovery can stabilize at turn start or after a failed check without adding Wounded", () => {
  const b = beginInitiative(
    newBattle([
      hero("p", {
        hp: 0,
        heroPoints: 3,
        effects: [
          effect("Dying", { value: 2 }),
          effect("Wounded"),
          effect("Prone"),
        ],
      }),
    ]),
  );
  assert.throws(() => resolveHeroicRecovery(b, "p", false));
  const pending = resume(recoverBattle(b, 1));
  assert.equal(actor(pending).heroicRecovery, 4);
  assert.equal(actor(pending).out, false);
  assert.equal(actor(pending).heroPoints, 3);
  assert.throws(() => advancePhase(pending), /Heroic Recovery/);
  assert.throws(() => recoverBattle(pending, 20));
  assert.throws(() => healBattle(pending, "p", 4));
  assert.throws(() => applyDamage(pending, "p", 1, "fire"));
  assert.throws(() =>
    resolveHeroicRecovery({ ...pending, paused: true }, "p", true),
  );
  const dead = resolveHeroicRecovery(pending, "p", false);
  assert.equal(actor(dead).out, true);
  assert.equal(actor(dead).heroPoints, 3);
  assert.throws(() => resolveHeroicRecovery(dead, "p", true));
  for (const choice of [b, pending, recoverBattle(b, 12)]) {
    const stable = resume(resolveHeroicRecovery(choice, "p", true));
    assert.equal(actor(stable).hp, 0);
    assert.equal(actor(stable).heroPoints, 0);
    assert.equal(actor(stable).heroicRecovery, undefined);
    assert.deepEqual(actor(stable).effects, [
      effect("Wounded"),
      effect("Prone"),
      effect("Unconscious"),
    ]);
    assert.equal(recoveryDue(stable), 0);
    assert.equal(actor(advancePhase(stable)).actions, 0);
    assert.throws(() => resolveHeroicRecovery(stable, "p", true));
  }
  assert.equal(actor(b).heroPoints, 3);
});

test("A PC can spend the encounter pool once for a linked familiar or companion after simultaneous damage", () => {
  const b = beginInitiative(
    newBattle([
      hero("p", { heroPoints: 2 }),
      minion("cat", { bond: "Familiar", significant: true }),
      minion("horse", { bond: "Mounted companion", significant: true }),
      guard("g", { initiative: 30, heroPoints: 2, significant: true }),
    ]),
  );
  const guarding = advancePhase(b);
  const hit = (b: Battle, id: string) =>
    applyDamage(b, id, 30, "fire", { critical: true });
  assert.equal(actor(hit(guarding, "g")).heroicRecovery, undefined);
  const down = resume(hit(hit(hit(guarding, "p"), "cat"), "horse"));
  assert.equal(actor(down, "p").heroicRecovery, 2);
  assert.equal(actor(down, "cat").heroicRecovery, 2);
  assert.equal(actor(down, "horse").heroicRecovery, 2);
  assert.throws(() => resolveHeroicRecovery(down, "g", true));
  const saved = resume(resolveHeroicRecovery(down, "cat", true));
  assert.equal(actor(saved, "p").heroPoints, 0);
  assert.equal(actor(saved, "g").heroPoints, 2);
  assert.deepEqual(actor(saved, "cat").effects, [
    effect("Unconscious"),
    effect("Prone"),
  ]);
  assert.equal(actor(saved, "horse").effects.at(-1)?.value, 2);
  assert.equal(actor(saved, "p").effects.at(-1)?.value, 2);
  assert.ok(saved.fighters.every((f) => !f.heroicRecovery));
  assert.throws(() => resolveHeroicRecovery(saved, "horse", true));
  const declined = ["p", "cat", "horse"].reduce(
    (state, id) => resolveHeroicRecovery(state, id, false),
    down,
  );
  const next = startTurn(advancePhase(advancePhase(declined)));
  assert.equal(next.current, "p");
  const mount = resolveHeroicRecovery(next, "horse", true);
  assert.equal(actor(mount, "p").heroPoints, 0);
  assert.equal(recoveryDue(mount), 2);
  assert.deepEqual(
    minionRecoveries(mount).map((f) => f.id),
    ["cat"],
  );
  assert.equal(actor(mount, "horse").recovered, true);
  assert.throws(() => resolveHeroicRecovery(mount, "cat", true));
});

test("A lethal increase pauses a resumed interrupt, while instant death bypasses Heroic Recovery", () => {
  const b = advancePhase(
    beginInitiative(newBattle([hero("p", { heroPoints: 1 }), guard()])),
  );
  const down = resolveHeroicRecovery(
    applyDamage(b, "p", 30, "fire", { critical: true }),
    "p",
    false,
  );
  const worse = applyDamage(down, "p", 1, "fire", { critical: true });
  const response = resume({
    ...worse,
    pending: {
      actor: "g",
      action: "Strike",
      trigger: "movement",
      cost: 1,
      attack: true,
      eligible: [],
      results: [],
    },
  });
  assert.throws(() => resolveAction(response));
  const spent = resolveHeroicRecovery(response, "p", true);
  assert.equal(resolveAction(spent).pending, undefined);
  assert.equal(actor(spent).out, false);
  for (const lost of [
    applyDamage(b, "p", 60, "cold"),
    applyDamage(b, "p", 30, "cold", { traits: "death" }),
  ]) {
    assert.equal(actor(lost).out, true);
    assert.equal(actor(lost).heroicRecovery, undefined);
    assert.throws(() => resolveHeroicRecovery(lost, "p", true));
  }
});

test("Regeneration suppression lasts through the next full turn and survives reload and Delay", () => {
  const healing = { regeneration: 5, hp: 16, deactivatedBy: "fire, acid" };
  const start = beginInitiative(
    newBattle([hero("p", healing), minion("m", healing), guard()]),
  );
  const hurt = applyDamage(start, "p", 1, "fire");
  assert.equal(actor(hurt).regenerationSuppressed, "untilStart");
  assert.throws(() => regenerate(hurt));
  const before = turn(hurt);
  assert.equal(actor(before, "m").hp, 21);
  const burned = applyDamage(before, "m", 2, "acid");
  const blocked = startTurn(turn(resume(burned)));
  assert.deepEqual(regenerationDue(blocked), []);
  assert.equal(actor(blocked).regenerationSuppressed, "untilEnd");
  assert.throws(() => regenerate(blocked, "m"));
  const guardTurn = delayTurn(blocked);
  const back = returnFromDelay(advancePhase(advancePhase(guardTurn)), "p");
  assert.equal(actor(back, "m").regenerationSuppressed, "untilEnd");
  const fresh = turn(startTurn(advancePhase(advancePhase(resume(back)))));
  assert.deepEqual(
    regenerationDue(fresh).map((f) => f.id),
    ["p", "m"],
  );
  const linked = resume(regenerate(fresh, "m"));
  assert.equal(actor(linked, "m").hp, 24);
  assert.throws(() => regenerate(linked, "m"));
  assert.equal(actor(regenerate(linked)).hp, 20);
  const lost = startTurn(turn(guardTurn));
  assert.equal(actor(lost).regenerationSuppressed, undefined);
  const refreshed = applyDamage(blocked, "p", 1, "fire");
  assert.equal(
    actor(startTurn(turn(turn(refreshed)))).regenerationSuppressed,
    "untilEnd",
  );
});

test("Suppression precedes a lethal hit or a recovery failure and regeneration may resolve before linked recovery", () => {
  const dying = {
    hp: 0,
    significant: true,
    regeneration: 5,
    deactivatedBy: "fire",
    effects: [effect("Dying", { value: 3 }), effect("Unconscious")],
  };
  const b = beginInitiative(newBattle([hero(), minion("m", dying)]));
  assert.equal(actor(applyDamage(b, "m", 1, "fire"), "m").out, true);
  assert.equal(actor(applyDamage(b, "m", 1, "cold"), "m").out, false);
  const heal = regenerate(b, "m");
  assert.deepEqual(minionRecoveries(heal), []);
  assert.deepEqual(actor(heal, "m").effects, [effect("Wounded")]);
  assert.equal(actor(heal, "m").hp, 5);
  const suppressed = beginInitiative(
    newBattle([
      hero(),
      minion("m", { ...dying, regenerationSuppressed: "untilStart" }),
    ]),
  );
  assert.equal(
    actor(recoverBattle(suppressed, 5, undefined, "m"), "m").out,
    true,
  );
});

test("Fast healing resolves once with or without active regeneration and cannot prevent death", () => {
  const healing = {
    hp: 10,
    fastHealing: 2,
    regeneration: 5,
    deactivatedBy: "acid",
  };
  const b = beginInitiative(
    newBattle([hero("p", healing), minion("m", healing), guard()]),
  );
  const hit = applyDamage(b, "m", 1, "acid");
  const act = advancePhase(hit);
  assert.equal(actor(act).hp, 17);
  assert.equal(actor(act, "m").hp, 11);
  const chosen = regenerate(hit);
  assert.equal(actor(advancePhase(resume(chosen))).hp, 17);
  const delayed = delayTurn(hit);
  assert.equal(actor(delayed, "p").hp, 17);
  assert.equal(actor(delayed, "m").hp, 11);
  const back = returnFromDelay(advancePhase(advancePhase(delayed)), "p");
  assert.equal(actor(back).hp, 17);
  const down = beginInitiative(
    newBattle([
      hero("p", {
        hp: 0,
        fastHealing: 3,
        effects: [effect("Dying", { value: 3 })],
      }),
    ]),
  );
  assert.equal(actor(regenerate(down)).hp, 3);
  const dead = advancePhase(recoverBattle(down, 1));
  assert.equal(actor(dead).hp, 0);
  assert.equal(actor(dead).out, true);
});

test("Combat card immunities block matching conditions regardless of capitalization", () => {
  const b = newBattle([
    hero("p", { immunities: "Sickened, grabbed" }),
    guard("g", { traits: "construct" }),
  ]);
  assert.throws(() => addEffect(b, "p", effect(" sickened ")), /immune/);
  assert.throws(() => addEffect(b, "g", effect("Doomed")), /immune/);
  assert.equal(
    actor(addEffect(b, "p", effect("Frightened")), "p").effects.length,
    1,
  );
});

test("Linked durations and persistent damage use the controller's timing and the minion's HP", () => {
  let b = beginInitiative(
    newBattle([
      hero("p", { effects: [effect("Frightened")] }),
      minion("m", {
        effects: [
          effect("Frightened", { value: 2 }),
          effect("Burning", { timing: "persistent", damageType: "fire" }),
        ],
      }),
      guard("g", {
        effects: [effect("Mark", { timing: "start", source: "m", rounds: 2 })],
      }),
    ]),
  );
  assert.equal(effectPrompt(b)?.target.id, "g");
  b = resolveEffect(b, "g", 0, "tick");
  b = advancePhase(advancePhase(b));
  b = resolveEffect(b, "p", 0, "tick");
  assert.throws(() => resolveEffect(b, "m", 0, "tick"));
  b = resolveEffect(b, "m", 1, "damage", 3);
  b = resolveEffect(b, "m", 1, "flat", 12);
  b = resolveEffect(b, "m", 0, "tick");
  assert.equal(actor(b).hp, 30);
  assert.equal(actor(b, "m").hp, 27);
  assert.equal(actor(b, "m").effects[0].value, 1);
  b = startTurn(turn(advancePhase(b)));
  assert.equal(effectPrompt(b)?.effect.label, "Mark");
  b = resolveEffect(b, "g", 0, "tick");
  assert.equal(
    effectPrompt(advancePhase(advancePhase(b)))?.effect.label,
    "Burning",
  );
});

test("A minion spends its own granted action to Sustain and gets only one chance after Delay", () => {
  const prepared = newBattle([
    hero(),
    minion(),
    guard("g", {
      effects: [effect("Mist", { source: "m", timing: "sustain" })],
    }),
  ]);
  const waiting = delayTurn(beginInitiative(prepared));
  assert.equal(effectPrompt(waiting)?.effect.label, "Mist");
  const guardTurn = advancePhase(resolveEffect(waiting, "g", 0, "expire"));
  const back = returnFromDelay(advancePhase(advancePhase(guardTurn)), "p");
  const commanded = commandMinion(back, "m", "command");
  assert.throws(() => commandMinion(commanded, "m", "independent"));
  const created = addEffect(
    commanded,
    "g",
    effect("Glow", { source: "m", timing: "sustain" }),
  );
  const end = advancePhase(created);
  assert.equal(effectPrompt(end), undefined);
  const next = advancePhase(turn(startTurn(advancePhase(end))));
  assert.equal(next.current, "p");
  assert.throws(() => sustainEffect(next, "g", 0));
  const sustained = sustainEffect(commandMinion(next, "m", "command"), "g", 0);
  assert.equal(actor(sustained, "m").actions, 1);
  assert.equal(actor(sustained).actions, 2);
  assert.equal(effectPrompt(advancePhase(sustained)), undefined);
});

test("Shared initiative rolls keep individual status penalties and preserve physical totals", () => {
  const make = (id: string, skill: string, ...effects: BattleEffect[]) =>
    guard(id, {
      skill,
      effects,
      initiativeBonus: 10,
      initiative: null,
      batch: "gate",
    });
  const sick = effect("Sickened", { value: 2 });
  const clumsy = effect("Clumsy", { value: 3 });
  const dazed = effect("Stupefied", { value: 4 });
  const deafened = effect("Deafened");
  const b = newBattle([
    make("a", "Perception", effect("Frightened"), sick, clumsy),
    make("b", "stealth", clumsy, dazed, sick),
    make("c", "Athletics", effect("Enfeebled"), dazed),
    make("d", "Underworld Lore", dazed, sick),
    make("e", "Deception", dazed, clumsy),
    make("f", "Perception", dazed, deafened),
    make("g", "Perception", deafened),
    make("h", "Stealth", deafened),
    make("i", "Perception", effect("Unconscious")),
    make("j", "House skill", effect("Fascinated")),
    make("k", "Perception", dazed),
  ]);
  const entered = setInitiative(b, "k", {
    skill: "Perception",
    total: 20,
    reaction: true,
  });
  let rolls = 0;
  const rolled = rollInitiative(entered, undefined, () => ++rolls + 9);
  assert.equal(rolls, 1);
  assert.equal(initiativePenalty(actor(rolled, "g"), "Perception", false), 0);
  assert.deepEqual(
    rolled.fighters.map((f) => f.initiative),
    [18, 17, 19, 16, 16, 16, 18, 20, 16, 18, 20],
  );
  assert.equal(actor(rolled, "a").initiativeBonus, 10);
  const reserve = make("replacement", "Perception", deafened);
  reserve.reserve = true;
  const active = beginInitiative(newBattle([hero(), reserve]));
  const late = rollInitiative(active, reserve.id, () => 11);
  assert.equal(actor(resume(late), reserve.id).initiative, 19);
  assert.equal(suggestArrival(late, reserve.id), 1);
});

test("Start effects use creator, counters refresh last, and six seconds elapse once per completed round", () => {
  const initial = newBattle([
    hero("p", {
      regeneration: 5,
      hp: 29,
      attacks: 2,
      effects: [
        effect("Quickened"),
        effect("Slowed", { value: 2 }),
        effect("Stunned"),
      ],
    }),
    guard("g", {
      effects: [
        effect("A", { timing: "start", source: "p", rounds: 2 }),
        effect("B", { timing: "start", rounds: 1 }),
      ],
    }),
  ]);
  initial.countdown = 1;
  let b = beginInitiative(initial);
  assert.equal(actor(b).actions, 0);
  assert.equal(nextActor(b)?.id, "g");
  assert.equal(effectPrompt(b)?.effect.label, "A");
  assert.throws(() => advancePhase(b), /effect/i);
  assert.throws(() => resolveEffect(b, "g", 1, "tick"));
  b = resolveEffect(b, "g", 0, "tick");
  assert.equal(actor(b, "g").effects[0].rounds, 1);
  assert.equal(actor(b, "g").effects[1].rounds, 1);
  b = regenerate(b);
  assert.equal(actor(b).hp, 30);
  assert.throws(() => regenerate(resume(b)));
  b = advancePhase(b);
  assert.equal(actor(b).actions, 2);
  assert.equal(actor(b).attacks, 0);
  assert.equal(actor(b).reaction, true);
  assert.equal(actor(b).effects.length, 2);
  assert.throws(() => delayTurn(b));
  assert.throws(() => regenerate(b));
  assert.throws(() => startTurn(b));
  b = advancePhase(advancePhase(b));
  assert.equal(b.current, "g");
  assert.equal(b.seconds, 0);
  assert.equal(actor(b, "p").actions, 0);
  b = resolveEffect(b, "g", 1, "tick");
  assert.equal(actor(b).effects.length, 1);
  b = turn(b);
  assert.equal(b.current, null);
  assert.equal(b.phase, "arrivals");
  assert.equal(b.seconds, 6);
  assert.equal(b.round, 2);
  assert.equal(b.countdown, 0);
  assert.equal(startTurn(b).current, "p");
  assert.equal(advancePhase(b).current, "p");
  assert.equal(initial.fighters[0].hp, 29);
});

test("Stunned drains over turns, timed stun persists, unconscious and dying cannot act", () => {
  let b = advancePhase(
    beginInitiative(
      newBattle([hero("p", { effects: [effect("Stunned", { value: 4 })] })]),
    ),
  );
  assert.equal(actor(b).actions, 0);
  assert.equal(actor(b).reaction, false);
  assert.equal(actor(b).effects[0].value, 1);
  b = advancePhase(startTurn(advancePhase(advancePhase(b))));
  assert.equal(actor(b).actions, 2);
  assert.equal(actor(b).reaction, true);
  for (const effects of [
    [effect("Stunned", { rounds: 2, timing: "end" })],
    [effect("Unconscious")],
    [effect("Dying")],
  ]) {
    const s = beginInitiative(newBattle([hero("p", { effects })]));
    assert.throws(() => delayTurn(s));
    if (effects[0].label === "Dying")
      assert.throws(() => advancePhase(s), /recovery/i);
    const a = advancePhase({ ...s, recovered: true });
    assert.equal(actor(a).actions, 0);
    assert.equal(actor(a).reaction, false);
  }
});

test("Valued Stunned spends remaining actions immediately and carries only the excess", () => {
  const acting = advancePhase(beginInitiative(newBattle([hero(), guard()])));
  const slowed = addEffect(acting, "p", effect("Slowed"));
  const hasted = addEffect(slowed, "p", effect("Quickened"));
  assert.equal(actor(hasted).actions, 3);
  const shaken = addEffect(hasted, "p", effect("Stunned"));
  assert.equal(actor(shaken).actions, 2);
  assert.equal(actor(shaken).effects.length, 2);
  assert.equal(actor(shaken).reaction, true);
  let b = addEffect(shaken, "p", effect("Stunned", { value: 4 }));
  assert.equal(actor(b).actions, 0);
  assert.equal(actor(b).effects.at(-1)!.value, 2);
  b = addEffect(b, "g", effect("Stunned"));
  b = advancePhase(advancePhase(advancePhase(resume(b))));
  assert.equal(actor(b).actions, 2);
  b = advancePhase(startTurn(advancePhase(advancePhase(b))));
  assert.equal(actor(b).actions, 2);
  assert.deepEqual(
    actor(b).effects.map((e) => e.label),
    ["Slowed", "Quickened"],
  );
});

test("Losing actions reduces overlapping Stunned values together without stacking them", () => {
  const stunned = (value: number) => effect("Stunned", { value });
  const start = beginInitiative(
    newBattle([
      hero("p", {
        effects: [stunned(1), stunned(2), effect("Slowed")],
      }),
    ]),
  );
  const act = advancePhase(start);
  assert.equal(actor(act).actions, 1);
  assert.deepEqual(
    actor(act).effects.map((e) => e.label),
    ["Slowed"],
  );
  const timed = addEffect(
    start,
    "p",
    effect("Stunned", { timing: "end", rounds: 2 }),
  );
  const lost = advancePhase(timed);
  assert.equal(actor(lost).actions, 0);
  assert.equal(actor(lost).reaction, false);
  assert.deepEqual(
    actor(lost).effects.map((e) => e.label),
    ["Slowed", "Stunned"],
  );
});

test("Confused blocks Delay, Ready and reactions, including after Ready was declared", () => {
  const b = beginInitiative(newBattle([hero(), guard()]));
  const confused = addEffect(b, "p", effect(" confused "));
  assert.throws(() => delayTurn(confused), /Delay/);
  assert.throws(
    () => readyAction(advancePhase(confused), "Strike", "Moves"),
    /Ready/,
  );
  const ready = advancePhase(readyAction(advancePhase(b), "Strike", "Moves"));
  for (const label of ["Confused", "No reactions", "Petrified"]) {
    const blocked = addEffect(ready, "p", effect(label));
    assert.throws(() => useReady(resume(blocked), "p"), /reaction/);
    assert.equal(
      actor(useReady(removeEffect(blocked, "p", 0), "p"), "p").reaction,
      false,
    );
  }
});

test("Complex hazards follow their routine and cannot be used for creature Delay triggers", () => {
  const trap = guard("trap", {
    kind: "complex",
    skill: "Stealth",
    initiative: null,
    routineActions: 2,
    skills: [{ name: "Stealth", modifier: 9 }],
  });
  const rolled = rollInitiative(
    newBattle([hero(), trap, guard()]),
    "trap",
    () => 9,
  );
  const start = delayTurn(beginInitiative(rolled));
  assert.equal(start.current, "trap");
  assert.equal(actor(start).initiative, 18);
  assert.throws(() => delayTurn(start), /Delay/);
  const active = advancePhase(resume(start));
  assert.equal(actor(active).actions, 2);
  assert.throws(() => readyAction(active, "Strike", "Moves"), /Ready/);
  const end = advancePhase(active);
  assert.throws(() => returnFromDelay(end, "p"), /creature/);
  const after = returnFromDelay(
    advancePhase(advancePhase(advancePhase(end))),
    "p",
  );
  assert.deepEqual(after.order, ["trap", "g", "p"]);
  assert.equal(after.seconds, 0);
});

test("Ready ends the turn, uses the saved MAP and a reaction once, expires next turn", () => {
  let b = advancePhase(beginInitiative(newBattle([hero(), guard()])));
  b = adjustCounters(b, "p", { attacks: 1, actions: 2, hp: 25 }, "Strike");
  assert.throws(() => readyAction(b, " ", "foe flees"));
  assert.throws(() => readyAction(b, "Strike", ""));
  assert.throws(() =>
    readyAction(
      adjustCounters(b, "p", { actions: 1 }, "Step"),
      "Strike",
      "foe flees",
    ),
  );
  b = readyAction(b, "Strike", "foe flees");
  assert.equal(b.phase, "end");
  assert.equal(actor(b).actions, 0);
  assert.equal(actor(b).ready?.attacks, 1);
  b = advancePhase(b);
  const used = useReady(b, "p");
  assert.equal(actor(used, "p").reaction, false);
  assert.equal(actor(used, "p").ready, undefined);
  assert.equal(used.current, "g");
  assert.deepEqual(used.order, b.order);
  assert.throws(() => useReady(used, "p"));
  assert.equal(actor(startTurn(turn(b))).ready, undefined);
  assert.throws(() => readyAction(b, "Strike", "foe flees"));
  assert.throws(() => adjustCounters(b, "p", { hp: 31 }, "Too much"));
  assert.throws(() => adjustCounters(b, "p", { hp: 9 }, ""));
});

test("Delay leaves the order independently and returns only after another turn", () => {
  const initial = beginInitiative(
    newBattle([
      guard("a", { batch: "watch" }),
      guard("b", { batch: "watch" }),
      guard("c"),
    ]),
  );
  const delayed = delayTurn(initial);
  assert.deepEqual(delayed.order, ["b", "c"]);
  assert.equal(actor(delayed, "a").reaction, false);
  assert.equal(delayed.current, "b");
  assert.throws(() => returnFromDelay(delayed, "a"));
  assert.throws(() =>
    adjustCounters(delayed, "a", { reaction: true }, "Recall"),
  );
  const end = advancePhase(advancePhase(delayed));
  assert.throws(() => returnFromDelay(end, "c"));
  const back = returnFromDelay(resume(end), "a");
  assert.deepEqual(back.order, ["b", "a", "c"]);
  assert.equal(back.current, "a");
  assert.equal(back.phase, "act");
  assert.equal(actor(back).actions, 3);
  assert.equal(actor(back).reaction, true);
  assert.equal(advancePhase(advancePhase(back)).current, "c");
  assert.deepEqual(initial.order, ["a", "b", "c"]);
});

test("Delays can span a round, expire at their original slot and survive other moves", () => {
  const b = beginInitiative(newBattle([hero(), guard("a"), guard("b")]));
  const after = delayTurn(delayTurn(turn(b)));
  assert.equal(after.round, 2);
  assert.deepEqual(after.order, ["p"]);
  const end = advancePhase(advancePhase(startTurn(after)));
  const back = returnFromDelay(end, "b");
  assert.equal(back.current, "b");
  const lost = advancePhase(advancePhase(back));
  assert.equal(lost.current, "a");
  assert.deepEqual(lost.order, ["p", "b", "a"]);
  assert.equal(turn(lost).round, 3);
  const first = advancePhase(end);
  assert.equal(first.current, "a");
  assert.equal(actor(first).delayed, false);
  assert.equal(turn(first).current, "b");
  moveBefore(after, "a", "p");
  assert.equal(actor(after, "a").delayed, false);
  assert.deepEqual(after.order, ["a", "p"]);
  assert.equal(startTurn(after).current, "p");
});

test("Knockout moves immediately before this turn and cannot confer an extra turn", () => {
  const b = beginInitiative(newBattle([hero(), guard(), guard("z")]));
  moveBefore(b, "g", "p");
  assert.deepEqual(b.order, ["g", "p", "z"]);
  assert.equal(nextActor(b)?.id, "z");
  assert.equal(turn(b).current, "z");
  moveBefore(b, "p", "p");
  moveBefore(b, "p", "absent");
  moveBefore(b, "u", "p");
  assert.deepEqual(b.order, ["g", "p", "z"]);
  assert.equal(startTurn(turn(turn(b))).current, "g");
});

test("Reinforcements are confirmed once and existing initiative, including moved actors, stays intact", () => {
  const initial = newBattle([
    hero(),
    guard(),
    guard("a", { arrival: 2, initiative: 30 }),
    guard("x", { reserve: true, exclusive: "route", initiative: null }),
    guard("y", { reserve: true, exclusive: "route" }),
    guard("z", { reserve: true, initiative: 4 }),
  ]);
  let b = beginInitiative(initial);
  assert.equal(actor(b, "a").scheduled, true);
  assert.equal(actor(b, "a").reserve, true);
  assert.throws(() => admitReserve(initial, "z", 1));
  assert.throws(() => admitReserve(b, "a", 1));
  assert.throws(() => admitReserve(b, "g", 1));
  assert.throws(() => admitReserve(b, "x", 1));
  assert.throws(() => admitReserve(b, "z", 3));
  b = rollInitiative(b, "x", () => 20);
  assert.equal(suggestArrival(b, "x"), 2);
  b = admitReserve(b, "x", 2);
  assert.deepEqual(b.order, ["x", "p", "g"]);
  assert.throws(() => admitReserve(b, "x", 1));
  assert.throws(() => admitReserve(b, "y", 1));
  assert.equal(suggestArrival(b, "z"), 1);
  b = admitReserve(b, "z", 1);
  assert.equal(turn(b).current, "g");
  b = turn(turn(turn(b)));
  assert.equal(suggestArrival(b, "a"), 2);
  b = admitReserve(b, "a", 2);
  assert.equal(startTurn(b).current, "a");
  assert.equal(actor(b, "a").reserve, false);
  assert.equal(actor(b, "a").arrival, 2);
  assert.deepEqual(b.order, ["a", "x", "p", "g", "z"]);
});

test("Simple hazards resolve once without a turn, complex hazards take turns and out actors are skipped", () => {
  const initial = newBattle([
    guard("s", { kind: "simple" }),
    guard("c", { kind: "complex" }),
    hero(),
  ]);
  let b = beginInitiative(initial);
  assert.deepEqual(b.order, ["p", "c"]);
  assert.throws(() => confirmHazard(b, "c"));
  b = confirmHazard(b, "s");
  assert.equal(actor(b, "s").acted, 1);
  assert.equal(actor(b, "s").out, true);
  assert.throws(() => confirmHazard(b, "s"));
  b = adjustCounters(b, "c", { out: true }, "Disabled");
  assert.equal(turn(b).round, 2);
  const empty = beginInitiative(newBattle([guard("s", { kind: "simple" })]));
  assert.equal(empty.phase, "arrivals");
  assert.equal(startTurn(empty).round, 2);
});

test("Sustain, persistent damage, flat checks, afflictions and frightened resolve in order", () => {
  const effects = [
    effect("Frightened", { value: 2 }),
    effect("Venom", { timing: "save", dc: 20 }),
    effect("Fire", { timing: "persistent", damage: "1d6", damageType: "fire" }),
    effect("Light", { timing: "sustain" }),
    effect("Glow", { timing: "end", rounds: 1 }),
  ];
  let b = advancePhase(
    beginInitiative(
      newBattle([
        hero("p", { effects }),
        guard("g", {
          effects: [effect("Fog", { timing: "sustain", source: "p" })],
        }),
      ]),
    ),
  );
  b = sustainEffect(b, "g", 0);
  assert.equal(actor(b).actions, 2);
  assert.throws(() => sustainEffect(b, "g", 0));
  assert.throws(() => sustainEffect(b, "p", 1));
  b = advancePhase(b);
  assert.equal(effectPrompt(b)?.effect.label, "Light");
  assert.throws(() => returnFromDelay(b, "g"));
  b = resolveEffect(b, "p", 3, "expire");
  b = resolveEffect(b, "p", 3, "tick");
  assert.equal(effectPrompt(b)?.effect.label, "Fire");
  assert.throws(() => resolveEffect(b, "p", 2, "flat", 18));
  assert.throws(() => resolveEffect(b, "p", 2, "damage", -1));
  b = resolveEffect(b, "p", 2, "damage", 6);
  assert.equal(actor(b).hp, 24);
  assert.throws(() => resolveEffect(resume(b), "p", 2, "damage", 6));
  assert.throws(() => resolveEffect(b, "p", 2, "flat", 21));
  b = resolveEffect(b, "p", 2, "flat", 14);
  assert.equal(effectPrompt(b)?.effect.label, "Venom");
  b = resolveEffect(b, "p", 1, "keep");
  b = resolveEffect(b, "p", 0, "tick");
  assert.equal(actor(b).effects[0].value, 1);
  assert.equal(effectPrompt(b), undefined);
  assert.equal(actor(b, "g").effects.length, 1);
  b = advancePhase(b);
  b = startTurn(turn(b));
  b = advancePhase(advancePhase(b));
  b = resolveEffect(b, "g", 0, "expire");
  b = resolveEffect(b, "p", 2, "damage", 0);
  b = resolveEffect(b, "p", 2, "flat", 15);
  b = resolveEffect(b, "p", 1, "expire");
  b = resolveEffect(b, "p", 0, "tick");
  assert.deepEqual(actor(b).effects, []);
});

test("Delay resolves harmful effects immediately and does not repeat them on returning", () => {
  let b = delayTurn(
    beginInitiative(
      newBattle([
        hero("p", {
          effects: [
            effect("Acid", { timing: "persistent" }),
            effect("Disease", { timing: "save", rounds: 2 }),
          ],
        }),
        guard(),
      ]),
    ),
  );
  assert.equal(b.phase, "end");
  assert.throws(() => advancePhase(b));
  b = resolveEffect(b, "p", 0, "damage", 2);
  b = resolveEffect(b, "p", 0, "flat", 3);
  b = resolveEffect(b, "p", 1, "tick");
  b = advancePhase(b);
  assert.equal(b.current, "g");
  b = returnFromDelay(advancePhase(advancePhase(b)), "p");
  b = advancePhase(b);
  assert.equal(actor(b).effects[1].rounds, 1);
  assert.equal(effectPrompt(b), undefined);
  assert.equal(advancePhase(b).round, 2);
});

test("Delay does not shed Frightened before acting, and one decrease affects all values", () => {
  const effects = [effect("Frightened"), effect("Frightened", { value: 2 })];
  const b = beginInitiative(newBattle([hero("p", { effects }), guard()]));
  const waiting = delayTurn(b);
  assert.equal(waiting.current, "g");
  const back = returnFromDelay(advancePhase(advancePhase(waiting)), "p");
  assert.deepEqual(actor(back).effects, effects);
  const end = advancePhase(back);
  const prompt = effectPrompt(end)!;
  assert.equal(prompt.effect.value, 2);
  const reduced = resolveEffect(end, "p", prompt.index, "tick");
  assert.equal(effectPrompt(reduced), undefined);
  assert.deepEqual(
    actor(reduced).effects.map((e) => e.value),
    [1],
  );
});

test("Independent start and end effects allow a choice while damage, saves and fear stay ordered", () => {
  const effects = [
    effect("Stance", { timing: "start", rounds: 2 }),
    effect("Frost", { timing: "start", rounds: 1 }),
    effect("Ward", { timing: "end" }),
    effect("Fire", { timing: "persistent", damageType: "fire" }),
    effect("Venom", { timing: "save" }),
    effect("Frightened"),
  ];
  let b = beginInitiative(newBattle([hero("p", { effects })]));
  b = resolveEffect(b, "p", 1, "tick");
  assert.equal(effectPrompt(b)?.effect.label, "Stance");
  b = resolveEffect(b, "p", 0, "tick");
  b = advancePhase(advancePhase(b));
  assert.throws(() => resolveEffect(b, "p", 3, "keep"));
  b = resolveEffect(b, "p", 2, "damage", 3);
  assert.equal(actor(b).hp, 27);
  assert.throws(() => resolveEffect(b, "p", 3, "keep"));
  b = resolveEffect(resume(b), "p", 2, "flat", 5);
  assert.throws(() => resolveEffect(b, "p", 4, "tick"));
  b = resolveEffect(b, "p", 3, "keep", 2);
  b = resolveEffect(b, "p", 4, "tick");
  assert.equal(effectPrompt(b)?.effect.label, "Ward");
  assert.equal(effectPrompt(resolveEffect(b, "p", 1, "tick")), undefined);
});

test("Manual conditions retain their targets and can be ended without advancing", () => {
  let b = advancePhase(beginInitiative(newBattle([hero(), guard()])));
  b = addEffect(b, "g", effect("Cloud", { source: "p", timing: "sustain" }));
  b = addEffect(b, "g", effect("Slowed", { source: "p" }));
  assert.equal(actor(b, "g").effects.length, 2);
  assert.equal(effectPrompt(advancePhase(b)), undefined);
  assert.throws(() => addEffect(b, "p", effect("bad", { source: "unknown" })));
  assert.throws(() => removeEffect(b, "g", 2));
  assert.equal(actor(removeEffect(b, "g", 0), "g").effects[0].label, "Slowed");
  assert.equal(actor(b, "g").effects[0].label, "Cloud");
});

test("Pending interrupts, pauses and stale transitions block progression", () => {
  const b = beginInitiative(newBattle([hero(), guard()]));
  const pending = {
    actor: "p",
    action: "Strike",
    trigger: "movement",
    cost: 1,
    attack: true,
    eligible: ["g"],
    results: [],
  };
  for (const change of [{ paused: true }, { pending }]) {
    const frozen = resume({ ...b, ...change });
    assert.throws(() => advancePhase(frozen));
    assert.throws(() => delayTurn(frozen));
    assert.throws(() =>
      adjustCounters(frozen, "p", { actions: 1 }, "Override"),
    );
  }
  assert.throws(() => advancePhase({ ...b, current: null }));
  assert.throws(() => startTurn(b));
});

test("Persistent damage is simultaneous even across a reload and increases Dying only once", () => {
  const fire = effect("Flames", { timing: "persistent", damageType: "fire" });
  const acid = effect("Acid", { timing: "persistent", damageType: "acid" });
  const b = beginInitiative(
    newBattle([hero("p", { hp: 2, effects: [fire, acid] })]),
  );
  assert.throws(
    () =>
      addEffect(
        b,
        "p",
        effect("More", { timing: "persistent", damageType: "Fire" }),
      ),
    /persistent/i,
  );
  const first = resolveEffect(
    advancePhase(advancePhase(b)),
    "p",
    0,
    "damage",
    3,
  );
  assert.equal(actor(first).hp, 2);
  assert.equal(effectPrompt(first)?.effect.label, "Acid");
  assert.throws(() => removeEffect(first, "p", 1), /simultaneous/);
  assert.throws(() => resolveEffect(first, "p", 1, "expire"), /simultaneous/);
  assert.throws(() => resolveEffect(first, "p", 0, "damage", 7));
  assert.throws(() => resolveEffect(first, "p", 1, "keep"), /flat check/);
  assert.throws(() => resolveEffect(first, "p", 1, "tick"), /countdown/);
  const second = resolveEffect(resume(first), "p", 1, "damage", 2);
  assert.equal(actor(second).hp, 0);
  assert.equal(
    actor(second).effects.find((e) => e.label === "Dying")?.value,
    1,
  );
  const cleared = resolveEffect(
    resolveEffect(second, "p", 0, "flat", 18),
    "p",
    0,
    "flat",
    20,
  );
  assert.equal(effectPrompt(cleared), undefined);
});

test("New checks, batch choices and affliction intervals validate manual inputs", () => {
  const initial = newBattle([
    hero("p", { skill: "Underworld Lore", initiative: null }),
    guard("g", { batch: "watch", initiative: null }),
    guard("z", { batch: "watch", initiative: null }),
  ]);
  assert.throws(() => rollInitiative(initial, "p", () => 12), /modifier/i);
  const check = setInitiative(initial, "p", {
    skill: "Perception",
    total: 16,
    reaction: false,
    batch: "",
  });
  const b = rollInitiative(check, "z", () => 12);
  assert.equal(actor(b, "g").initiative, 18);
  assert.equal(actor(b, "z").initiative, 18);
  assert.throws(() =>
    setInitiative(beginInitiative(b), "p", {
      skill: "Stealth",
      total: 7,
      reaction: false,
    }),
  );
  const afflicted = addEffect(
    beginInitiative(b),
    "g",
    effect("Disease", { timing: "save" }),
  );
  const end = advancePhase(advancePhase(afflicted));
  assert.throws(() => resolveEffect(end, "g", 0, "keep", 0));
  const later = resolveEffect(end, "g", 0, "keep", 3, "Failure, stage 2");
  assert.equal(actor(later, "g").effects[0].rounds, 3);
  assert.match(later.log.at(-1)!, /stage 2/);
});

test("Manual condition names use the same spelling as recovery and damage", () => {
  const b = addEffect(
    beginInitiative(newBattle([hero()])),
    "p",
    effect(" dying "),
  );
  assert.equal(actor(b).effects[0].label, "Dying");
  assert.throws(() => advancePhase(b), /recovery/i);
});

test("Recovery uses the highest dying value and never blocks dead or disabled actors", () => {
  const initial = beginInitiative(
    newBattle([
      hero("p", {
        effects: [effect("Dying"), effect(" dying ", { value: 2 })],
      }),
      guard(),
    ]),
  );
  assert.equal(recoveryDue(initial), 2);
  assert.equal(recoveryDue({ ...initial, paused: true }), 0);
  assert.equal(recoveryDue({ ...initial, recovered: true }), 0);
  assert.equal(recoveryDue(newBattle([hero()])), 0);
  const dead = addEffect(initial, "p", effect("Dead"));
  assert.equal(recoveryDue(dead), 0);
  assert.equal(turn(dead).current, "g");
  const out = adjustCounters(initial, "p", { out: true }, "Left combat");
  assert.equal(recoveryDue(out), 0);
  assert.equal(turn(out).current, "g");
  const trap = beginInitiative(
    newBattle([
      guard("trap", {
        kind: "complex",
        effects: [effect("Dying")],
      }),
    ]),
  );
  assert.equal(recoveryDue(trap), 0);
  assert.equal(turn(trap).round, 2);
});

test("Manual tie rulings survive rolling and saving other totals, reactions and reloads", () => {
  const b = sortInitiative(
    newBattle([
      hero("p"),
      hero("q"),
      guard("g", { initiative: null }),
      guard("h"),
    ]),
  );
  const tied = moveTie(b, "q", "p");
  const rolled = rollInitiative(tied, "g", () => 14);
  assert.deepEqual(rolled.order, ["g", "q", "p", "h"]);
  const ruling = moveTie(rolled, "q", "g");
  const saved = setInitiative(ruling, "h", {
    skill: "Perception",
    total: 25,
    reaction: true,
  });
  assert.deepEqual(saved.order, ["h", "q", "g", "p"]);
  const changed = setInitiative(saved, "p", {
    skill: "Perception",
    total: 20,
    reaction: true,
  });
  assert.deepEqual(beginInitiative(resume(changed)).order, [
    "h",
    "q",
    "g",
    "p",
  ]);
  assert.deepEqual(tied.order, ["q", "p", "h", "g"]);
});

test("Manual Dead immediately cancels actions, reactions and Ready, even at positive HP", () => {
  const start = beginInitiative(
    newBattle([
      hero("p", { effects: [effect("Light", { timing: "sustain" })] }),
      guard(),
    ]),
  );
  const dead = addEffect(start, "p", effect("DEAD"));
  assert.equal(actor(dead).out, true);
  assert.throws(() => delayTurn(dead));
  const skipped = advancePhase(dead);
  assert.equal(actor(skipped).actions, 0);
  assert.equal(actor(skipped).reaction, false);
  const acting = advancePhase(start);
  const defeated = addEffect(acting, "p", effect("Dead"));
  assert.equal(actor(defeated).actions, 0);
  assert.equal(actor(defeated).reaction, false);
  assert.throws(() => readyAction(defeated, "Strike", "Moves"));
  assert.throws(() => sustainEffect(defeated, "p", 0));
  const waiting = readyAction(acting, "Strike", "Moves");
  const ended = addEffect(waiting, "p", effect("Dead"));
  assert.equal(actor(ended).ready, undefined);
  assert.equal(actor(ended).reaction, false);
  const edited = adjustCounters(
    ended,
    "p",
    { reaction: true, actions: 3, out: false },
    "Adjust",
  );
  assert.equal(actor(edited).out, true);
  assert.equal(actor(edited).actions, 0);
  assert.equal(actor(edited).reaction, false);
  const next = advancePhase(resolveEffect(ended, "p", 0, "expire"));
  assert.throws(() => useReady(next, "p"));
  assert.equal(startTurn(turn(next)).current, "g");
  assert.equal(actor(acting).actions, 3);
});
