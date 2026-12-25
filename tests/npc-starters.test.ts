import assert from "node:assert/strict";
import { test } from "node:test";
import {
  classBuilds,
  creatureBuilds,
  starterNpc,
} from "../packages/domain/npc-starters.ts";
import { npcBenchmarks, npcSchema } from "../packages/domain/npcs.ts";
import { planSlot, emptySession } from "../packages/domain/gm-session.ts";
import { prepare, buildBattle } from "../packages/domain/encounter-plan.ts";
import { cardAction } from "../packages/domain/combat.ts";

test("Every class example and creature family produces an editable card at all 26 levels", () => {
  assert.equal(classBuilds.length, 17);
  assert.equal(creatureBuilds.length, 8);
  for (let level = -1; level <= 24; level++) {
    for (const build of [...classBuilds, ...creatureBuilds]) {
      const card = starterNpc(build, level, build);
      assert.equal(
        npcSchema.parse(JSON.parse(JSON.stringify(card))).level,
        level,
      );
      assert.ok(card.opening && card.actions[0].damage && card.skills.length);
    }
  }
  assert.throws(() => starterNpc("toString", 5, "id"), /Choose/);
});
test("Class benchmarks change statistics and leave specific abilities for the GM", () => {
  const create = (name: string) => starterNpc(name, 4, "n");
  const stats = npcBenchmarks(4);
  assert.equal(create("Alchemist").actions[0].range, 20);
  assert.equal(create("Champion").ac, stats.ac.extreme);
  assert.equal(create("Fighter").will, stats.save.low);
  assert.equal(create("Barbarian").actions[1].damage, stats.damage.extreme);
  assert.equal(create("Wizard").actions[1].dc, stats.dc.high);
  assert.equal(
    create("Rogue").skills.find((s) => s.name === "Thievery")?.modifier,
    stats.skill.high,
  );
  assert.equal(create("Cloistered cleric").ac, stats.ac.low);
  assert.equal(create("Warpriest").ac, stats.ac.high);
  assert.equal(create("Monk").actions[0].name, "Fist");
});
test("Creature characteristics and nonhuman attacks reach combat cards", () => {
  const state = emptySession();
  state.npcs = creatureBuilds.map((name) => starterNpc(name, 5, name));
  state.slots = state.npcs.map((n) => planSlot({ id: n.id }));
  const battle = buildBattle(state, prepare(state, [], 5));
  const actor = (name: string) => battle.fighters.find((f) => f.id === name)!;
  assert.match(actor("Clockwork sentinel").immunities, /mental/);
  assert.match(actor("Restless dead").notes, /void healing/);
  assert.match(actor("River elemental").notes, /Swim 40/);
  const cards = new Map(state.npcs.map((npc) => [npc.id, npc]));
  assert.equal(cards.get("River elemental")?.swimSpeed, 40);
  assert.equal(cards.get("Flying dragon")?.flySpeed, 40);
  assert.equal(cards.get("Biting swarm")?.actions[0].area, true);
  assert.equal(actor("Cave ooze").hp, 150);
  assert.equal(cardAction(actor("Flying dragon"), 1).uses, 1);
  assert.equal(cardAction(actor("Biting swarm"), 0).kind, "Save");
  assert.equal(actor("Biting swarm").resistances, "physical 4");
  assert.equal(
    actor("Hunting animal").abilities[0].attack,
    npcBenchmarks(5).attack.moderate,
  );
});

test("A simple creature starts with one editable melee attack and no guard abilities", () => {
  const n = starterNpc("Simple creature", -1, "crab");
  assert.equal(n.actions.length, 1);
  assert.equal(n.actions[0].reach, 5);
  assert.equal(n.actions[0].name, "Strike");
  assert.equal(n.traits, "");
  assert.equal(n.actions[0].attack, npcBenchmarks(-1).attack.moderate);
});

test("Every class and creature example has a matching miniature before customization", () => {
  for (const build of classBuilds)
    assert.equal(
      starterNpc(build, 1, "card").art,
      build === "Cloistered cleric" ? "cleric" : build.toLowerCase(),
    );
  assert.deepEqual(
    creatureBuilds.map((build) => starterNpc(build, 1, "card").art),
    [
      "beast",
      "wolf",
      "dragon",
      "clockwork",
      "zombie",
      "ooze",
      "water elemental",
      "swarm",
    ],
  );
});
