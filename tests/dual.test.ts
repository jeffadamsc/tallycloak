import test from "node:test";
import assert from "node:assert/strict";
import {
  recommend,
  assemble,
  propose,
  nextLevel,
  secondClass,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import { training, startingMods } from "../packages/domain/builder.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { suggestMagic } from "../packages/domain/spells.ts";
const start = (role: string, other: string) =>
  assemble(recommend({ name: "Reed", role, dual: secondClass(other) }), []);
test("dual class takes the better HP, attacks and saves, grants each class feat and shares skills", () => {
  let s = start("Wizard", "Fighter");
  const origin = s.progress!.origin!;
  assert.equal(s.progress!.hpPerLevel, 10);
  assert.equal(strikes(s)[0].rank, 2);
  assert.equal(training("Wizard", s.progress!, 1, 1), 2);
  assert.ok(s.progress!.skills.Arcana);
  assert.ok(s.progress!.skills.Athletics || s.progress!.skills.Acrobatics);
  assert.ok(s.progress!.feats.some((x) => x.kind === "Second class"));
  assert.equal(
    startingMods(origin).Str,
    startingMods({ ...origin, dual: undefined }).Str + 1,
  );
  for (let n = 2; n <= 20; n++) {
    const step = propose(s);
    if (n % 2 === 0)
      assert.ok(step.choices.Class && step.choices["Second class"]);
    assert.equal(step.boosts.length, n % 5 === 0 ? 4 : 0);
    s = nextLevel(s, step);
  }
  assert.equal(s.build.level, 20);
  assert.throws(() => start("Wizard", "Wizard"), /different/);
});
test("dual spellcasters keep separate repertoire, school slots, preparation and focus", () => {
  const s = start("Bard", "Wizard");
  const ranks = suggestMagic(s);
  const next = act(s, [{ kind: "spellPlan", ranks }]).state;
  assert.ok(next.spells.find((x) => x.source === "Bard" && !x.prepared));
  const index = next.spells.findIndex(
    (x) => x.cost === "Wizard · Rank 1" && x.prepared,
  );
  assert.ok(index >= 0);
  assert.equal(next.spellbook!.length, 18);
  const cast = act(next, [{ kind: "cast", index }]).state;
  assert.equal(cast.pools.find((x) => x.label === "Bard · Rank 1")?.current, 2);
  assert.equal(
    cast.pools.find((x) => x.label === "Wizard · Rank 1")?.current,
    1,
  );
  assert.ok(cast.pools.find((x) => x.label === "Focus Points")!.max >= 2);
  assert.equal(suggestMagic(cast).length, 0);
});
test("the second class receives level-specific choices and rogue training on odd and even levels", () => {
  for (const other of [
    "Rogue",
    "Monk",
    "Thaumaturge",
    "Psychic",
    "Swashbuckler",
    "Kineticist",
    "Druid",
    "Animist",
  ]) {
    let s = start("Fighter", other);
    for (let n = 2; n <= 20; n++) {
      const d = propose(s);
      if (other === "Rogue") {
        assert.ok(d.choices.Skill);
        assert.ok(d.skills.length);
      }
      if (other === "Monk" && n === 7) assert.ok(d.perfection);
      s = nextLevel(s, d);
    }
    assert.equal(s.build.level, 20, other);
  }
});

test("secondary spell features use the chosen options, including a Witch familiar", () => {
  const cleric = assemble(
    recommend({
      name: "Jo",
      role: "Fighter",
      dual: secondClass("Cleric"),
      font: "Harm",
    }),
    [],
  );
  assert.ok(
    cleric.spells.some((x) => x.label === "Harm" && x.cost === "Divine font"),
  );
  const witch = assemble(
    recommend({
      name: "Jo",
      role: "Rogue",
      dual: secondClass("Witch"),
      hex: "Patron’s Puppet",
    }),
    [],
  );
  assert.ok(witch.spells.some((x) => x.label === "Patron’s Puppet"));
  assert.ok(witch.familiar);
});
test("secondary martial specialization and proficiency match regardless of order", () => {
  for (const [a, b] of [
    ["Fighter", "Wizard"],
    ["Wizard", "Fighter"],
  ]) {
    let s = start(a, b);
    for (let i = 2; i <= 7; i++) s = nextLevel(s, propose(s));
    assert.match(
      strikes(s)[0].damage,
      new RegExp("1d4 \\+ " + (s.progress!.attributes.Str + 2) + " "),
    );
  }
});

test("combined variants can train Lore when every standard skill is trained", () => {
  let state = assemble(
    recommend({
      name: "Jules",
      role: "Investigator",
      dual: secondClass("Rogue"),
      freeArchetype: true,
      paragon: true,
      gradual: true,
      mythic: true,
      automaticBonus: true,
      withoutLevel: true,
    }),
    [],
  );
  for (let i = 2; i <= 20; i++) state = nextLevel(state, propose(state));
  assert.equal(state.build.level, 20);
});
