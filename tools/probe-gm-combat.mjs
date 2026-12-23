// Deterministic reproductions from docs/gm-ability-audit.md.
import assert from "node:assert/strict";
import { battleSchema } from "../packages/domain/battle.ts";
import { applyDamage } from "../packages/domain/battle-damage.ts";
import { combatSpell } from "../packages/domain/battle-magic.ts";
import {
  blockAttack,
  cardAction,
  declareAction,
  interrupt,
  resolveAction,
} from "../packages/domain/combat.ts";
import { buildBattle, prepare } from "../packages/domain/encounter-plan.ts";
import { emptySession, planSlot } from "../packages/domain/gm-session.ts";
import {
  addEffect,
  advancePhase,
  beginInitiative,
  effectPrompts,
} from "../packages/domain/initiative.ts";
import { createClassNpc } from "../packages/domain/npc-builder.ts";
import { starterNpc } from "../packages/domain/npc-starters.ts";
import { adjustNpc, createNpc } from "../packages/domain/npcs.ts";

const rows = [];
function compare(example, expected, observed) {
  rows.push({
    example,
    expected,
    observed,
    result: expected === observed ? "match" : "review",
  });
}
const pcBuild = (role, options = {}) =>
  createClassNpc({ role, automaticBonus: true, ...options }, 5, "actor");
const guard = (id) => createNpc("guard", 5, id);
function scene(actor, target = guard("target")) {
  const state = emptySession();
  state.npcs = [actor, target, guard("other")];
  state.slots = state.npcs.map(({ id }) => planSlot({ id }));
  const battle = buildBattle(state, prepare(state, [], 5));
  battle.fighters.forEach((f, i) =>
    Object.assign(f, {
      hp: 50,
      maxHp: 50,
      initiative: 20 - i,
      reaction: true,
      ac: 20,
      fortitude: 10,
      will: 10,
      spellDC: 20,
      spellAttack: 10,
    }),
  );
  return advancePhase(beginInitiative(battle));
}
const reload = (battle) =>
  battleSchema.parse(JSON.parse(JSON.stringify(battle)));
const resolve = (battle) => resolveAction(reload(battle));
const choice = (f, name) =>
  cardAction(
    f,
    f.abilities.findIndex((a) => a.name === name || a.spell === name),
  );
const input = (action, rolled, face = 10, ids = ["target"]) => ({
  action,
  rolled,
  targets: ids.map((id) => ({ id, face })),
});
const cast = (b, spell, rank, face, rolled) =>
  resolve(
    declareAction(
      b,
      input(combatSpell(b.fighters[0], spell, rank), rolled, face),
    ),
  );
const condition = (b, label, value = 1) =>
  addEffect(b, "actor", { label, value, timing: "manual", public: false });

const wizard = scene(pcBuild("Wizard"));
const barrage = choice(wizard.fighters[0], "Force Barrage");
for (const ids of [["target"], ["target", "other"]]) {
  const after = resolve(declareAction(wizard, input(barrage, 6, 10, ids)));
  compare(
    "Force Barrage total against " + ids.length,
    6,
    after.fighters.slice(1).reduce((sum, f) => sum + 50 - f.hp, 0),
  );
}
const psychic = scene(pcBuild("Psychic", { path: "The Infinite Eye" }));
const glimpse = choice(psychic.fighters[0], "Glimpse Weakness");
compare(
  "Glimpse Weakness damage before a Strike",
  0,
  50 - resolve(declareAction(psychic, input(glimpse))).fighters[1].hp,
);

const armed = scene(guard("actor"), { ...pcBuild("Fighter"), id: "target" });
Object.assign(armed.fighters[1], { shield: 20, hardness: 5 });
const hit = declareAction(
  armed,
  input(choice(armed.fighters[0], "Polearm Strike"), 10),
);
const reaction = interrupt(hit, {
  actor: "target",
  mode: "Reaction",
  at: "Damage",
  input: input(choice(armed.fighters[1], "Shield Block"), undefined, 10, [
    "actor",
  ]),
});
const hp = (f) => [f.hp, f.shield].join("/");
compare(
  "Block button, HP/shield",
  "45/15",
  hp(resolve(blockAttack(hit, "target")).fighters[1]),
);
compare(
  "Block reaction, HP/shield",
  "45/15",
  hp(resolve(resolve(reaction)).fighters[1]),
);

const fighter = scene(pcBuild("Fighter"));
const fist = choice(fighter.fighters[0], "Fist");
const lethal = declareAction(fighter, input({ ...fist, nonlethal: false }, 5));
compare(
  "Lethal fist marked nonlethal",
  false,
  lethal.pending.results[0].nonlethal,
);

for (const kind of ["weak", "elite"]) {
  const card = adjustNpc(pcBuild("Cleric", { font: "Harm" }), kind);
  compare(
    kind + " Harm against living",
    card.actions.find((a) => a.spell === "Harm").damage,
    choice(scene(card).fighters[0], "Harm").damage,
  );
}
const swarm = scene(pcBuild("Wizard"), starterNpc("Biting swarm", 5, "target"));
compare(
  "Swarm Mind, targeted Fear conditions",
  0,
  cast(swarm, "Fear", 1, 6).fighters[1].effects.length,
);
swarm.fighters[1].significant = true;
const ooze = scene(guard("actor"), starterNpc("Cave ooze", 5, "target"));
for (const [battle, immune] of [
  [swarm, "Prone"],
  [ooze, "Unconscious"],
]) {
  const dropped = applyDamage(battle, "target", 60, "slashing", {
    nonlethal: battle === ooze,
  });
  assert.equal(dropped.fighters[1].hp, 0);
  compare(
    battle.fighters[1].name + " gained " + immune + " at 0 HP",
    false,
    dropped.fighters[1].effects.some((e) => e.label === immune),
  );
}
const cold = scene(pcBuild("Wizard"));
cold.fighters[1].immunities = "cold";
compare(
  "Cold immunity, Frostbite conditions",
  0,
  cast(cold, "Frostbite", 3, 1, 7).fighters[1].effects.length,
);

for (const label of ["Restrained", "Paralyzed"]) {
  const restricted = condition(wizard, label);
  let damage = 0;
  try {
    damage = 50 - cast(restricted, "Ignition", 3, 10, 6).fighters[1].hp;
  } catch (error) {
    assert.match(error.message, /cannot attack or manipulate/);
  }
  compare(label + " Ignition damage", 0, damage);
}
const caster = condition(
  scene(createNpc("caster", 5, "actor")),
  "Stupefied",
  2,
);
const bloom = declareAction(caster, {
  ...input(choice(caster.fighters[0], "Ember bloom"), 6),
  flat: 1,
});
compare("Ember bloom disrupted on flat 1", true, !!bloom.pending.failedCheck);

// A success vs Slow lasts one round. The other two actors stay in initiative.
let b = applyDamage(cast(wizard, "Slow", 3, 10), "actor", 50, "slashing");
for (let i = 0; i < 20; i++) {
  b = reload(advancePhase(b));
  if (
    effectPrompts(b).length ||
    (b.round === 2 && b.current === "target" && b.phase === "act")
  )
    break;
}
compare(
  "Slow reviewed or expired by second turn",
  true,
  effectPrompts(b).some((p) => p.effect.label === "Slowed") ||
    !b.fighters[1].effects.some((e) => e.label === "Slowed"),
);
console.table(rows);
if (rows.some((r) => r.result !== "match")) process.exitCode = 1;
