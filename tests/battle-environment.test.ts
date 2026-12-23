import assert from "node:assert/strict";
import { test } from "node:test";
import {
  battleSchema,
  combatant,
  newBattle,
  type Battle,
  type Combatant,
} from "../packages/domain/battle.ts";
import {
  applyDamage,
  healBattle,
  resolveHeroicRecovery,
} from "../packages/domain/battle-damage.ts";
import {
  breathSaves,
  changeAir,
  exertAir,
  fallResult,
  holdBreath,
  loseAir,
  resolveFall,
  saveBreath,
} from "../packages/domain/battle-environment.ts";
import { canAct } from "../packages/domain/combat.ts";
import { effectValue } from "../packages/domain/creature-rules.ts";
import { breathRounds } from "../packages/domain/environment.ts";
import {
  advancePhase,
  beginInitiative,
  delayTurn,
  readyAction,
  removeEffect,
  returnFromDelay,
} from "../packages/domain/initiative.ts";

const actor = (id = "a", overrides: Partial<Combatant> = {}) =>
  combatant({
    id,
    name: id,
    kind: "pc",
    level: 5,
    initiative: id === "a" ? 20 : 10,
    hp: 30,
    maxHp: 30,
    fortitude: 10,
    ...overrides,
  });
const begin = (...fighters: Combatant[]) =>
  beginInitiative(newBattle(fighters.length ? fighters : [actor()]));
const act = (...fighters: Combatant[]) => advancePhase(begin(...fighters));
const reload = (b: Battle) => battleSchema.parse(JSON.parse(JSON.stringify(b)));
const endNextRound = (b: Battle) =>
  advancePhase(advancePhase(advancePhase(advancePhase(b))));

test("Air is optional, private, and restricted to deployed creatures", () => {
  const b = act(
    actor(),
    actor("h", { kind: "complex" }),
    actor("c", { traits: "construct" }),
    actor("r", { reserve: true }),
    actor("u", { traits: "Undead" }),
  );
  assert.equal(breathRounds(2, true), 175);
  assert.equal(breathRounds(-6), 0);
  assert.equal(breathRounds(1), 6);
  for (const id of ["missing", "h", "c", "r", "u"])
    assert.throws(() => holdBreath(b, id, 5));
  assert.throws(() => holdBreath({ ...b, paused: true }, "a", 5), /resume/);
  assert.throws(() => holdBreath(b, "a", -1), /rounds/);
  assert.throws(() => changeAir(b, "a", "Recover"), /tracking/);
  const a = holdBreath(b, "a", 1);
  assert.throws(() => holdBreath(a, "a", 2), /rounds/);
  assert.equal(b.fighters[0].air, undefined);
  const knocked = changeAir(a, "a", "Lose");
  assert.equal(knocked.fighters[0].actions, 0);
  assert.equal(knocked.fighters[0].reaction, false);
  assert.equal(canAct(knocked, knocked.fighters[0]), false);
  assert.ok(knocked.fighters[0].effects.every((e) => !e.public));
  assert.throws(() => removeEffect(knocked, "a", 0), /Restore/);
  assert.throws(() => changeAir(knocked, "a", "Lose"), /Already/);
  assert.throws(() => saveBreath(knocked, "a", 20), /due/);
  const healed = healBattle(applyDamage(knocked, "a", 2, "cold"), "a", 1);
  assert.equal(effectValue(healed.fighters[0], "Unconscious"), 1);
  const awake = changeAir(healed, "a", "Recover");
  assert.equal(effectValue(awake.fighters[0], "Unconscious"), 0);
  assert.equal(effectValue(awake.fighters[0], "Prone"), 1);
  assert.equal(awake.fighters[0].air, undefined);
});

test("A previous unconscious condition survives restored air, and a new timed one can expire separately", () => {
  for (const timing of ["manual", "start"] as const) {
    const b = begin(
      actor("a", {
        effects: [{ label: "Unconscious", timing, value: 1, public: false }],
      }),
    );
    const out = changeAir(holdBreath(b, "a", 4), "a", "Speak");
    assert.deepEqual(
      changeAir(out, "a", "Recover").fighters[0].effects.map((e) => e.timing),
      [timing, "manual"],
    );
  }
});

test("End of turn charges each controller and companion separately, including Ready and off-turn attacks", () => {
  let b = act(
    actor(),
    actor("b"),
    actor("m", {
      kind: "npc",
      controller: "a",
      bond: "Companion",
      initiative: null,
    }),
  );
  for (const id of ["a", "b", "m"]) b = holdBreath(b, id, 5);
  for (const f of b.fighters.slice(1)) exertAir(b, f);
  exertAir(b, b.fighters[2]);
  loseAir(b, b.fighters[1]);
  assert.deepEqual(
    reload(readyAction(b, "Strike", "Movement")).fighters.map(
      (f) => f.air?.rounds,
    ),
    [4, 4, 3],
  );
  assert.deepEqual(
    advancePhase(advancePhase(advancePhase(advancePhase(b)))).fighters.map(
      (f) => f.air?.rounds,
    ),
    [4, 3, 3],
  );
  exertAir(b, b.fighters[1], true);
  assert.equal(b.fighters[1].air?.rounds, 0);
});

test("Delay loses one round, then charges only extra effort upon returning", () => {
  const b = delayTurn(holdBreath(begin(actor(), actor("b")), "a", 5));
  const returned = returnFromDelay(advancePhase(advancePhase(b)), "a");
  assert.equal(advancePhase(returned).fighters[0].air?.rounds, 4);
  exertAir(returned, returned.fighters[0]);
  assert.equal(advancePhase(returned).fighters[0].air?.rounds, 3);
  const delayed = delayTurn(holdBreath(begin(actor(), actor("b")), "a", 1));
  assert.equal(delayed.phase, "end");
  assert.equal(breathSaves(delayed).length, 1);
  assert.throws(() => advancePhase(delayed), /suffocation/);
});

test("Suffocation saves persist across reloads, scale on every check and apply status penalties", () => {
  const b = act(
    actor("a", {
      effects: [
        { label: "Drained", value: 2, timing: "manual", public: false },
      ],
    }),
  );
  const end = advancePhase(holdBreath(b, "a", 1));
  assert.throws(() => saveBreath(end, "a", 21), /d20/);
  assert.throws(() => saveBreath(end, "a", 11, 12), /1d10/);
  const saved = reload(saveBreath(end, "a", 12));
  assert.equal(saved.fighters[0].hp, 30);
  assert.throws(() => saveBreath(saved, "a", 20), /due/);
  const second = saveBreath(endNextRound(saved), "a", 16, 12);
  assert.equal(second.fighters[0].hp, 18);
  assert.match(second.log.join(" "), /24 vs DC 25 · Failure.*2d10/);
  assert.equal(endNextRound(second).fighters[0].air?.saves, 2);
  const failed = saveBreath(endNextRound(second), "a", 1);
  assert.equal(failed.fighters[0].out, true);
  assert.equal(effectValue(failed.fighters[0], "Dead"), 1);
  assert.equal(breathSaves(failed).length, 0);
  const rolled = saveBreath(end, "a", 11);
  assert.ok(rolled.fighters[0].hp >= 20 && rolled.fighters[0].hp < 30);
  assert.equal(saveBreath(end, "a").fighters[0].air?.saves, 1);
});

test("A failed save can trigger Heroic Recovery while critical failure causes direct death", () => {
  const end = advancePhase(
    holdBreath(act(actor("a", { heroPoints: 2, hp: 3 })), "a", 0),
  );
  const damage = saveBreath(end, "a", 7, 4);
  assert.equal(damage.fighters[0].heroicRecovery, 1);
  assert.throws(() => changeAir(damage, "a", "Recover"), /decision/);
  const stable = resolveHeroicRecovery(reload(damage), "a", true);
  assert.equal(
    effectValue(changeAir(stable, "a", "Recover").fighters[0], "Unconscious"),
    1,
  );
  assert.equal(
    effectValue(healBattle(stable, "a", 5).fighters[0], "Unconscious"),
    1,
  );
  const death = saveBreath(end, "a", 1);
  assert.equal(death.fighters[0].heroicRecovery, undefined);
  assert.equal(death.fighters[0].hp, 0);
  assert.equal(death.fighters[0].out, true);
});

test("Soft landings, Cat Fall and defenses reduce damage before checking Prone", () => {
  const b = act(actor("a", { resistances: "physical 5" }));
  const f = b.fighters[0];
  for (const input of [
    { feet: -2 },
    { feet: 20, depth: -1 },
    { feet: 10, catRank: 5 },
    { feet: 10, struck: "a" },
  ])
    assert.throws(() => resolveFall(b, "a", input), /landing/);
  assert.equal(fallResult(f, { feet: 2000 }).damage, 750);
  assert.equal(fallResult(f, { feet: 60, depth: 25 }).damage, 20);
  assert.equal(fallResult(f, { feet: 60, depth: 25, dive: true }).damage, 17);
  assert.equal(fallResult(f, { feet: 60, depth: 100, dive: true }).damage, 15);
  assert.equal(fallResult(f, { feet: 60, depth: 25, catRank: 2 }).damage, 7);
  for (const input of [
    { feet: 60, catRank: 4 },
    { feet: 60, catRank: 3 },
    { feet: 5 },
    { feet: 30, depth: 20 },
  ])
    assert.deepEqual(resolveFall(b, "a", input).fighters[0], f);
  const crash = resolveFall(b, "a", { feet: 30 });
  assert.equal(crash.fighters[0].hp, 20);
  assert.equal(effectValue(crash.fighters[0], "Prone"), 1);
  assert.equal(f.hp, 30);
});

test("Falling on another creature uses mitigated damage, Reflex degree, critical air loss and both Heroic Recovery decisions", () => {
  const b = holdBreath(
    act(
      actor("a", { resistances: "physical 5", hp: 3, heroPoints: 1 }),
      actor("b", { hp: 8, heroPoints: 2 }),
    ),
    "b",
    2,
  );
  const fall = (reflex: number) =>
    resolveFall(b, "a", { feet: 30, struck: "b", reflex });
  for (const [face, hp] of [
    [20, 8],
    [15, 6],
    [10, 3],
    [1, 0],
  ])
    assert.equal(fall(face).fighters[1].hp, hp);
  const crash = reload(fall(1));
  assert.deepEqual(
    crash.fighters.map((f) => f.heroicRecovery),
    [1, 2],
  );
  assert.equal(crash.fighters[1].air?.rounds, 1);
  assert.equal(b.fighters[1].air?.rounds, 2);
});
