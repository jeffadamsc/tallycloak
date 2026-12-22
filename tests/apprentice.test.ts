import test from "node:test";
import assert from "node:assert/strict";
import { classes, paths } from "../packages/content/creation.ts";
import { act } from "../packages/domain/engine.ts";
import {
  apprentice,
  apprenticeBenefit,
} from "../packages/domain/apprentice.ts";
import {
  assemble,
  recommend,
  classOrigin,
} from "../packages/domain/planner.ts";
import { casting, levelStats } from "../packages/domain/builder.ts";
import { strikes, rankAt } from "../packages/domain/strikes.ts";
import { alchemyStock, alchemyLimit } from "../packages/domain/alchemy.ts";
import { frame, type State } from "../packages/domain/model.ts";

const origin = (role: string, path?: string) =>
  recommend({
    name: "Kit",
    levelZero: "Dagger",
    apprentice: apprentice(role, path),
  });
const make = (role: string) => assemble(origin(role), []);
const promote = (s: State) =>
  act(s, [
    {
      kind: "takeClass",
      origin: classOrigin(s.progress!.origin!),
      method: "milestone",
      reviewed: true,
    },
  ]).state;

test("All apprentice classes and paths keep class training and advance without getting full class resources early", () => {
  for (const role of Object.keys(classes))
    for (const path of paths[role]?.length ? paths[role] : [""]) {
      const d = origin(role, path),
        s = assemble(d, []);
      assert.equal(s.build.level, 0);
      assert.equal(s.copper, 500);
      assert.equal(s.progress!.attributes.Str, 3);
      assert.equal(s.pools.length, 1);
      assert.equal(s.spells.length, classes[role].slots ? 2 : 0);
      // Warrior and Commander both grant Warfare Lore, freeing one skill.
      assert.equal(
        d.trained.length,
        4 + d.classSkills.length + Number(role === "Commander"),
      );
      for (const k of d.classSkills) assert.equal(s.progress!.skills[k], 1);
      assert.ok(apprenticeBenefit(d.apprentice!));
      const hero = promote(s);
      assert.equal(hero.build.level, 1);
      assert.equal(hero.build.role, role);
      assert.equal(hero.progress!.path, path);
      assert.equal(hero.progress!.origin!.apprentice, undefined);
      assert.equal(hero.copper, 500);
      assert.ok(d.trained.every((k) => hero.progress!.skills[k] === 1));
      frame.parse(hero);
    }
});

test("Martial apprentices have light armor, all simple weapons and exactly one martial weapon", () => {
  const s = make("Fighter");
  const club = { simple: true, group: "Club", label: "Club" };
  const sword = { simple: false, group: "Sword", label: "Longsword" };
  assert.equal(rankAt(s, club, false), 1);
  assert.equal(rankAt(s, sword, false), 1);
  assert.equal(rankAt(s, { ...sword, label: "Greatsword" }, false), 0);
  const monk = make("Monk");
  assert.equal(rankAt(monk, club, false), 0);
  assert.equal(rankAt(monk, sword, false), 0);
  const suit: State["items"][number] = {
    label: "Leather armor",
    stockId: "Leather armor",
    quantity: 1,
    category: "Armor",
    equipped: true,
  };
  function ac(s: State) {
    return levelStats({ ...s, items: [suit] }, s.progress!, 0).AC;
  }
  assert.equal(ac(s) - ac(monk), 2);
  assert.match(strikes(monk)[0].damage, /1d6/);
  assert.match(strikes(s)[0].damage, /1d4/);
  const d = origin("Ranger");
  for (const weapon of ["Dagger", "Sawtooth Saber", undefined])
    assert.throws(
      () => assemble({ ...d, apprentice: { ...d.apprentice!, weapon } }, []),
      /martial weapon/,
    );
  assert.throws(
    () =>
      assemble(
        {
          ...origin("Monk"),
          apprentice: { ...apprentice("Monk"), weapon: "Longsword" },
        },
        [],
      ),
    /martial weapon/,
  );
  assert.throws(
    () =>
      assemble(
        { ...recommend({ name: "Al" }), apprentice: apprentice("Fighter") },
        [],
      ),
    /level 0/,
  );
});

test("Alchemist apprentices can create two daily items without vials or quick actions", () => {
  const s = make("Alchemist");
  assert.equal(alchemyLimit(s), 2);
  assert.ok(!s.pools.some((x) => x.label === "Versatile vials"));
  const brew = {
    kind: "alchemy" as const,
    method: "Advanced" as const,
    id: alchemyStock(s)[0].label,
  };
  for (const method of ["Quick", "Quick vial", "Extra Vial"] as const)
    assert.throws(
      () => act(s, [{ ...brew, method, toolkit: true }]),
      /only gain Advanced/,
    );
  const used = act(s, [{ ...brew, quantity: 2 }]).state;
  assert.equal(used.items.at(-1)?.quantity, 2);
  assert.throws(() => act(used, [brew]), /daily/);
  const next = act(used, [
    { kind: "longRest", advance: true, prepare: true },
    brew,
  ]).state;
  assert.equal(next.advancedUsed, 1);
  const hero = promote(used);
  assert.equal(hero.advancedUsed, 2);
  assert.ok(hero.formulas!.length > s.formulas!.length);
  assert.ok(hero.pools.some((x) => x.label === "Versatile vials"));
});

test("Apprentice cantrips use the right tradition and casting modifier, stay fixed across preparations, and carry into level one", () => {
  const s = make("Wizard");
  const cast = casting(s.build.role, s.progress!, 0, s.spells[0]);
  assert.equal(cast.attr, "Int");
  assert.equal(cast.dc, 12 + s.progress!.attributes.Int);
  assert.equal(s.spells[0].source, "Wizard · Arcane apprentice");
  assert.throws(() => act(s, [{ kind: "removeSpell", index: 0 }]), /granted/);
  const refreshed = act(s, [
    { kind: "cast", index: 0 },
    { kind: "longRest", advance: true, prepare: true },
  ]).state;
  assert.deepEqual(refreshed.spells, s.spells);
  const wizard = promote(refreshed);
  for (const x of s.spells)
    assert.ok(wizard.spellbook!.some((y) => y.label === x.label));
  const angel = assemble(origin("Summoner", "Angel"), []);
  assert.ok(angel.spells.every((x) => x.source.includes("Divine")));
  for (const cantrips of [
    ["Light", "Light"],
    ["Light", "Heal"],
    ["Light", "Divine Lance"],
  ])
    assert.throws(
      () =>
        assemble(
          {
            ...origin("Wizard"),
            apprentice: { ...apprentice("Wizard"), cantrips },
          },
          [],
        ),
      /cantrips/,
    );
  const psychic = origin("Psychic");
  psychic.apprentice!.attribute = "Cha";
  const cha = assemble(psychic, []);
  assert.equal(
    casting(cha.build.role, cha.progress!, 0, cha.spells[0]).attr,
    "Cha",
  );
});
