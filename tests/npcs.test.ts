import { test } from "node:test";
import assert from "node:assert/strict";
import {
  adjustNpc,
  copyNpcs,
  createNpc,
  npcArt,
  npcBenchmarks,
  maxNpcActions,
  npcRoles,
  npcSchema,
  npcWarnings,
  rebuildNpc,
  updateNpc,
} from "../packages/domain/npcs.ts";

test("Mara matches the level 3 soldier example, including the weaker save", () => {
  const mara = createNpc("guard", 3, "gate", "Mara");
  assert.equal(mara.name, "Mara");
  assert.equal(mara.level, 3);
  assert.equal(mara.hp, 45);
  assert.equal(mara.ac, 19);
  assert.equal(mara.perception, 9);
  assert.equal(mara.fortitude, 12);
  assert.equal(mara.reflex, 6);
  assert.equal(mara.will, 9);
  assert.equal(mara.speed, 25);
  assert.match(mara.opening, /bell/);
  const [strike] = mara.actions;
  assert.match(strike.name, /polearm/i);
  assert.equal(strike.attack, 12);
  assert.equal(strike.reach, 10);
  assert.equal(strike.damage, "1d10+6");
  assert.equal(strike.damageType, "slashing");
  assert.equal(npcBenchmarks(3).ac.high, mara.ac);
  assert.equal(npcBenchmarks(3).save.low, mara.reflex);
  assert.deepEqual(npcBenchmarks(3).hpRange.moderate, [42, 48]);
  assert.match(npcWarnings({ ...mara, hp: 60 }).join(" "), /HP/);
  assert.deepEqual(npcWarnings({ ...mara, hp: 59 }), []);
});

test("every role has independent JSON cards, a Strike, a tactic and a reaction at every supported level", () => {
  assert.deepEqual(npcRoles, [
    "guard",
    "brute",
    "scout",
    "archer",
    "caster",
    "specialist",
    "magical striker",
  ]);
  for (let level = -1; level <= 24; ++level) {
    const options = new Set<string>();
    for (const role of npcRoles) {
      const npc = createNpc(role, level, "new");
      assert.equal(npc.level, level);
      assert.ok(npc.goal && npc.opening && npc.skills.length);
      const [strike, option] = npc.actions;
      assert.ok(
        strike.attack && strike.damage && (strike.reach || strike.range),
      );
      assert.ok(npc.actions.some((a) => a.cost === "reaction" && a.trigger));
      options.add(option.name);
      assert.deepEqual(npcSchema.parse(JSON.parse(JSON.stringify(npc))), npc);
      assert.deepEqual(npcWarnings(npc), []);
      npc.actions[1].effect = "Changed";
      assert.notEqual(
        createNpc(role, level, "another").actions[1].effect,
        "Changed",
      );
    }
    assert.equal(options.size, 7);
    const hybrid = createNpc("magical striker", level, "blade");
    const stats = npcBenchmarks(level);
    assert.equal(hybrid.actions[0].attack, stats.attack.high);
    assert.equal(hybrid.actions[0].damage, stats.damage.high);
    assert.equal(hybrid.actions[1].dc, stats.dc.moderate);
    assert.equal(hybrid.actions[1].uses, 1);
  }
  assert.equal(createNpc("caster", -1, "a").actions[1].damage, "1d6");
  assert.equal(createNpc("caster", 24, "b").actions[1].dc, 48);
  assert.equal(createNpc("archer", 24, "c").actions[0].attack, 44);
  assert.equal(createNpc("brute", 24, "d").hp, 625);
  assert.ok(createNpc("scout", 5, "e").speed > 25);
});

test("quick adjustments use the starting level, including both low-level exceptions", () => {
  for (const [level, gain, loss] of [
    [-1, 10],
    [0, 10],
    [1, 10, 10],
    [2, 15, 10],
    [3, 15, 15],
    [4, 15, 15],
    [5, 20, 15],
    [6, 20, 20],
    [19, 20, 20],
    [20, 30, 20],
    [21, 30, 30],
    [23, 30, 30],
  ]) {
    const base = createNpc("guard", level, "guard");
    const elite = adjustNpc(base, "elite");
    assert.equal(elite.level, level + (level < 1 ? 2 : 1));
    assert.equal(elite.hp, base.hp + gain);
    assert.throws(() => adjustNpc(elite, "weak"), /rebuild/i);
    if (!loss) {
      assert.throws(() => adjustNpc(base, "weak"), /level 1/i);
      continue;
    }
    const weak = adjustNpc(base, "weak");
    assert.equal(weak.hp, base.hp - loss);
    assert.equal(weak.level, level === 1 ? -1 : level - 1);
  }
  assert.throws(() => adjustNpc(createNpc("guard", 24, "g"), "elite"), /24/);
});

test("adjustments preview each changed modifier, limited damage and fixed DCs without touching the original", () => {
  const npc = createNpc("caster", 3, "mage");
  npc.actions.push({
    name: "Trick",
    effect: "Distract an observer.",
    cost: 1,
    dc: 17,
    fixedDC: true,
    damage: "5",
  });
  npc.actions.push({ name: "Dart", effect: "", cost: 1, damage: "1d4-1" });
  const before = structuredClone(npc);
  const elite = adjustNpc(npc, "elite");
  assert.deepEqual(npc, before);
  for (const stat of [
    "perception",
    "ac",
    "fortitude",
    "will",
    "reflex",
  ] as const) {
    assert.equal(elite[stat], npc[stat] + 2);
  }
  assert.equal(elite.actions[0].attack, npc.actions[0].attack! + 2);
  assert.equal(elite.actions[0].damage, "1d6+7");
  assert.equal(elite.actions[1].dc, 22);
  assert.equal(elite.actions[1].damage, "4d6+4");
  assert.equal(elite.actions[3].dc, 17);
  assert.equal(elite.actions[3].damage, "7");
  assert.equal(elite.actions[4].damage, "1d4+1");
  assert.equal(elite.skills[0].modifier, npc.skills[0].modifier + 2);
  assert.match(npcWarnings(elite).join(" "), /fixed DC/i);
  const weak = adjustNpc(npc, "weak");
  assert.equal(weak.actions[1].damage, "4d6-4");
  assert.equal(weak.actions[0].attack, npc.actions[0].attack! - 2);
  assert.equal(weak.actions[4].damage, "1d4-3");
  assert.equal(
    adjustNpc(createNpc("guard", 0, "g"), "elite").actions[0].damage,
    "1d6+4",
  );
  assert.equal(
    adjustNpc(createNpc("caster", 1, "c"), "weak").actions[0].damage,
    "1d4",
  );
});

test("rebuild preserves the person's story and noncombat specialty while replacing combat choices", () => {
  const base = adjustNpc(createNpc("guard", 3, "gate", "Mara"), "weak");
  const story = {
    id: base.id,
    name: "Mara",
    location: "Gate",
    alignment: "Lawful Neutral" as const,
    allegiance: "Watch",
    goal: "Win time",
    motive: "Debt",
    orders: "Ring twice",
    surrender: "Under 10 HP",
    notes: "Secret",
    story: "Grew up above the smithy.\nOwes <Mira> a favor.",
    noncombatLevel: 10,
    specialty: "Diplomacy",
  };
  const mara = { ...base, ...story };
  const rebuilt = rebuildNpc(mara, "archer", 8);
  assert.deepEqual(rebuilt, { ...createNpc("archer", 8, "gate"), ...story });
  assert.equal(mara.role, "guard");
  assert.equal(mara.level, 2);
  assert.equal(
    rebuildNpc(base, "caster", 1).goal,
    createNpc("caster", 1, "new").goal,
  );
});

test("independent numbered people keep their IDs across promotion and template edits", () => {
  const template = createNpc("guard", 3, "t");
  const guards = copyNpcs(template, ["a", "b"]);
  assert.deepEqual(
    guards.map((g) => g.name),
    ["Guard 1", "Guard 2"],
  );
  const [solo] = copyNpcs(template, ["c"]);
  assert.equal(solo.name, "Guard");
  const renamed = updateNpc(guards, guards[1], { ...guards[1], name: "Mara" });
  assert.deepEqual(
    renamed.map((x) => [x.id, x.name]),
    [
      ["a", "Guard 1"],
      ["b", "Mara"],
    ],
  );
  assert.equal(guards[1].name, "Guard 2");
  template.actions[0].attack = 1;
  renamed[1].skills[0].modifier = 1;
  assert.equal(renamed[0].actions[0].attack, 12);
  assert.equal(solo.actions[0].attack, 12);
  assert.notEqual(renamed[0].skills[0].modifier, 1);
  assert.throws(() => updateNpc(renamed, guards[1], guards[1]), /changed/);
  assert.throws(() => updateNpc(guards, template, template), /changed/);
  assert.throws(() => updateNpc(guards, guards[0], guards[1]), /identity/);
  for (const ids of [[], ["a", "a"], ["t"]])
    assert.throws(() => copyNpcs(template, ids));
});

test("flag custom actions, handwritten DCs and extreme statistics", () => {
  const npc = createNpc("specialist", 3, "t");
  npc.ac = 22;
  npc.actions[1].effect = "DC 20 to escape.";
  npc.actions[0].attack = 14;
  npc.actions[0].damage = "4d12";
  npc.actions[1].dc = 25;
  npc.skills[0].modifier = 13;
  npc.hp = 300;
  const review = npcWarnings(npc).join(" ");
  for (const word of [
    "custom",
    "fixed DC",
    "AC",
    "attack",
    "damage",
    npc.skills[0].name,
    "HP",
  ])
    assert.ok(review.toLowerCase().includes(word.toLowerCase()), review);
});

test("reject out-of-range, oversized or unusable cards before persistence", () => {
  const npc = createNpc("scout", 1, "a");
  for (const level of [-2, 25, 1.2])
    assert.throws(() => createNpc("guard", level, "a"));
  for (const change of [
    { id: " " },
    { name: "" },
    { location: "x".repeat(101) },
    { hp: 0 },
    { noncombatLevel: 25 },
    { adjustment: { kind: "elite", from: 24 } },
    { adjustment: { kind: "weak", from: 0 } },
    { adjustment: { kind: "elite", from: 1 } },
    { actions: [] },
    { skills: Array(25).fill(npc.skills[0]) },
    { actions: Array(maxNpcActions + 1).fill(npc.actions[0]) },
    { actions: [{ ...npc.actions[0], damage: "infinite" }] },
    { actions: [{ ...npc.actions[0], cost: 4 }] },
    { actions: [{ ...npc.actions[0], uses: -1 }] },
    { immunities: "x".repeat(501) },
  ])
    assert.equal(npcSchema.safeParse({ ...npc, ...change }).success, false);
});

test("compare a save-based area spell to its limited damage benchmark", () => {
  const caster = createNpc("caster", 3, "c");
  assert.doesNotMatch(npcWarnings(caster).join(" "), /bloom damage/i);
  caster.actions[1].damage = "40d6";
  assert.match(npcWarnings(caster).join(" "), /bloom damage/i);
});

test("Older NPC cards get art from their name, traits and role, with manual choices taking priority", () => {
  const scout = createNpc("scout", 1, "old", "Mara");
  scout.notes = "A ghost guards the tower.";
  scout.story = "Reunite the vampire and the witch.";
  assert.equal(npcArt(scout), "scout");
  assert.equal(npcArt({ ...scout, name: "Blacksmith" }), "blacksmith");
  assert.equal(npcArt({ ...scout, name: "Giant crab 3" }), "giant crab");
  assert.equal(npcArt({ ...scout, name: "Cathedral keeper" }), "scout");
  assert.equal(
    npcArt({ ...scout, name: "Scout", traits: "Goblin, humanoid" }),
    "goblin",
  );
  assert.equal(npcArt({ ...scout, traits: "Tengu, humanoid" }), "tengu");
  assert.equal(
    npcArt({ ...scout, traits: "Elemental, water" }),
    "water elemental",
  );
  assert.equal(
    npcArt({ ...scout, traits: "Animal, swarm, Swarm Mind" }),
    "swarm",
  );
  assert.equal(npcArt({ ...scout, traits: "Undead, unholy" }), "skeleton");
  assert.equal(
    npcArt({ ...scout, traits: "Undead, unholy", art: "lich" }),
    "lich",
  );
  const original = { ...scout, art: "wizard" as const };
  assert.equal(copyNpcs(original, ["copied"])[0].art, "wizard");
  assert.equal(adjustNpc(original, "elite").art, "wizard");
});
