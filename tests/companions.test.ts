import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import {
  sheet,
  petDefaults,
  companions,
} from "../packages/domain/companions.ts";
const make = (role: string, path: string) =>
  assemble(recommend({ name: "Tester", role, path }), []);
test("an Animal druid's companion keeps its own wounds and advances through specialization", () => {
  let s = make("Druid", "Animal");
  let pet = companions(s)[0];
  assert.equal(pet.template, "Wolf");
  assert.equal(sheet(s, pet).max, 14);
  s = act(s, [
    {
      kind: "companion",
      index: 0,
      data: { ...pet, name: "River", template: "Bear", wounds: 4 },
    },
  ]).state;
  const hp = s.hp;
  assert.equal(sheet(s, companions(s)[0]).hp, 12);
  for (let n = 2; n <= 14; n++) {
    const d = propose(s);
    const feat = (
      {
        4: "Mature Animal Companion",
        8: "Incredible Companion",
        14: "Specialized Companion",
      } as Record<number, string>
    )[n];
    if (feat) d.choices.Class = feat;
    s = nextLevel(s, d);
  }
  const bear = sheet(s, companions(s)[0]);
  assert.equal(bear.max, 8 + 14 * 10);
  assert.equal(bear.hp, bear.max - 4);
  assert.match(bear.attacks[0].damage, /3d8/);
  assert.ok(s.hp > hp);
  assert.equal(companions(s)[0].name, "River");
  assert.throws(
    () => act(s, [{ kind: "companion", index: 0, data: null }]),
    /build/,
  );
});
test("eidolon shares HP and a prototype construct has a separate pool", () => {
  let s = make("Summoner", "Beast");
  s = act(s, [{ kind: "damage", amount: 5 }]).state;
  assert.equal(sheet(s, companions(s)[0]).hp, s.hp);
  const t = make("Inventor", "Construct");
  assert.equal(sheet(t, companions(t)[0]).max, 18);
});
test("custom pets preserve local names and validate HP before saving", () => {
  const s = make("Fighter", "");
  const dog = petDefaults("Custom", "Pip");
  const withPet = act(s, [{ kind: "companion", index: 0, data: dog }]).state;
  assert.equal(companions(withPet)[0].name, "Pip");
  assert.equal(companions(s).length, 0);
  assert.throws(
    () =>
      act(s, [{ kind: "companion", index: 0, data: { ...dog, wounds: 50 } }]),
    /HP/,
  );
  assert.deepEqual(
    companions(
      act(withPet, [{ kind: "companion", index: 0, data: null }]).state,
    ),
    [],
  );
});
test("import familiar ability objects and several distinct pets without conflating owner HP", async () => {
  const { readBuild } = await import("../packages/importers/pathbuilder.ts");
  const { state } = readBuild(
    JSON.stringify({
      build: {
        name: "Import",
        level: 4,
        class: "Ranger",
        ancestry: "Elf",
        maxHP: 40,
        familiars: [
          { name: "Finch", abilities: [{ name: "Speech" }, "Flier"] },
        ],
        pets: [
          {
            name: "Rowan",
            type: "Animal Companion",
            animalType: "Wolf",
            hp: 11,
            maxHP: 38,
          },
          { name: "Petal", maxHP: 6 },
        ],
      },
    }),
  );
  assert.equal(state.familiar?.abilities, "Speech, Flier");
  assert.equal(state.familiar?.max, 20);
  assert.equal(companions(state).length, 2);
  assert.equal(sheet(state, companions(state)[0]).hp, 11);
  assert.equal(state.hp, 0);
});

test("Eidolon wound edits cannot drift away from the summoner's HP", () => {
  const owner = assemble(recommend({ name: "Rin", role: "Summoner" }), []);
  const pet = companions(owner)[0];
  assert.equal(pet.template, "Eidolon");
  const s = act(owner, [{ kind: "damage", amount: 3 }]).state;
  assert.equal(sheet(s, pet).hp, s.hp);
  assert.throws(
    () =>
      act(s, [{ kind: "companion", index: 0, data: { ...pet, wounds: 1 } }]),
    /shared HP/,
  );
  assert.throws(
    () =>
      act(make("Fighter", ""), [{ kind: "companion", index: 0, data: pet }]),
    /shared HP/,
  );
});

test("A saved eidolon suppresses the generated default for a Summoner", () => {
  const owner = make("Summoner", "Beast");
  owner.companions = [petDefaults("Eidolon", "Wisp")];
  assert.deepEqual(
    companions(owner).map((x) => x.name),
    ["Wisp"],
  );
});
