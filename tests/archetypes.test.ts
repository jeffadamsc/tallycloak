import { test } from "node:test";
import assert from "node:assert/strict";
import { classes } from "../packages/content/creation.ts";
import {
  archetypes,
  archetypeEntry,
  dedicationOptions,
} from "../packages/domain/archetypes.ts";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { companions, sheet } from "../packages/domain/companions.ts";
import type { State } from "../packages/domain/model.ts";
function hero(role = "Fighter") {
  return assemble(recommend({ role, name: "Sage", freeArchetype: true }), []);
}
function take(s: State, label: string) {
  const d = propose(s);
  d.choices.Archetype = label;
  return nextLevel(s, d);
}
test("every guided role has a dedication and avoids self-dedication", () => {
  for (const role of Object.keys(classes)) {
    const s = hero(role);
    assert.ok(
      archetypes.some((x) => x.role === role),
      role,
    );
    assert.ok(
      !dedicationOptions(role, s.progress!, 2).includes(role + " Dedication"),
    );
  }
  const s = hero();
  assert.ok(
    dedicationOptions("Fighter", s.progress!, 2).includes(
      "Exemplar Dedication",
    ),
  );
  assert.throws(() => take(s, "Necromancer Dedication"), /Int/);
});
test("medic requires Battle Medicine and promotes Medicine, then allows Doctor’s Visitation", () => {
  let s = hero();
  s.progress!.skills.Medicine = 1;
  const d = propose(s);
  d.choices.Archetype = "Medic Dedication";
  d.choices.Skill = "Cat Fall";
  s.progress!.skills.Acrobatics = 1;
  assert.throws(() => nextLevel(s, d), /Battle Medicine/);
  s.progress!.feats.push({ level: 1, kind: "Skill", label: "Battle Medicine" });
  s = nextLevel(s, d);
  assert.equal(s.progress!.skills.Medicine, 2);
  s = nextLevel(s, propose(s));
  assert.ok(archetypeEntry("Doctor’s Visitation"));
  s = take(s, "Doctor’s Visitation");
  assert.equal(s.build.level, 4);
});
test("Blessed One focus, Acrobat scaling and Beastmaster growth update the sheet", () => {
  const blessed = take(hero(), "Blessed One Dedication");
  assert.ok(blessed.spells.some((x) => x.label === "Lay on Hands"));
  const s = hero();
  s.progress!.skills.Acrobatics = 1;
  let acro = take(s, "Acrobat Dedication");
  while (acro.build.level < 15) acro = nextLevel(acro, propose(acro));
  assert.equal(acro.progress!.skills.Acrobatics, 4);
  s.progress!.skills.Nature = 1;
  let ranger = take(s, "Beastmaster Dedication");
  ranger = nextLevel(ranger, propose(ranger));
  ranger = take(ranger, "Mature Beastmaster Companion");
  assert.equal(sheet(ranger, companions(ranger)[0]).stage, "Mature · Wolf");
});
