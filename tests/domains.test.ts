import assert from "node:assert/strict";
import test from "node:test";
import { domainOptions, domainSpell } from "../packages/content/domains.ts";
import { focusSpell } from "../packages/domain/spells.ts";
import { act } from "../packages/domain/engine.ts";
import {
  assemble,
  propose,
  recommend,
  nextLevel,
  secondClass,
} from "../packages/domain/planner.ts";
import type { State } from "../packages/domain/model.ts";

const cleric = recommend({
  name: "Pip",
  ancestry: "Halfling",
  role: "Cleric",
  deity: "Sarenrae",
  features: { Domain: "Healing" },
});
const focus = (s: State) => s.pools.find((x) => x.label === "Focus Points")!;

test("Domain Initiate restricts the offered domains and verifies the spell against the local catalog", () => {
  assert.deepEqual(domainOptions(" sarenrae ").options, [
    "Fire",
    "Healing",
    "Sun",
    "Truth",
  ]);
  assert.equal(domainOptions("Custom deity").options.length, 37);
  assert.deepEqual(domainOptions("Green Faith").missing, ["Metal", "Wood"]);
  for (const name of domainSpell.values()) assert.ok(focusSpell(name), name);
  assert.equal(cleric.deity, "Sarenrae");
  assert.equal(cleric.features?.Domain, "Healing");
  assert.throws(
    () => assemble({ ...cleric, features: undefined }, []),
    /domain/,
  );
  assert.throws(
    () => assemble({ ...cleric, features: { Domain: "Luck" } }, []),
    /domain/,
  );
  assert.throws(() => assemble({ ...cleric, deity: "Atheism" }, []), /domain/);
  const dual = assemble(
    recommend({
      name: "Ash",
      role: "Fighter",
      dual: secondClass("Cleric"),
      features: { Domain: "Healing" },
    }),
    [],
  );
  assert.equal(
    dual.spells.filter((x) => x.label === "Healer's Blessing").length,
    1,
  );
});
test("A level 3 Cloistered Cleric gets one heightened domain spell, spends a point and can Refocus", () => {
  let s = assemble(cleric, []);
  for (const level of [1, 2, 3]) {
    if (level > 1) s = nextLevel(s, propose(s));
    assert.deepEqual(
      s.spells.filter((x) => x.cost === "Focus Points"),
      [
        {
          label: "Healer's Blessing",
          source: "Cleric · Focus",
          rank: Math.ceil(level / 2),
          cost: "Focus Points",
          grant: "Class",
        },
      ],
    );
    assert.deepEqual(focus(s), {
      label: "Focus Points",
      current: 1,
      max: 1,
      recovery: "Refocus",
    });
  }
  const used = act(s, [
    {
      kind: "cast",
      index: s.spells.findIndex((x) => x.label === "Healer's Blessing"),
    },
  ]).state;
  assert.equal(focus(used).current, 0);
  assert.equal(
    focus(act(used, [{ kind: "refocus", label: "Focus Points" }]).state)
      .current,
    1,
  );
});
test("Rebuilding legacy clerics preserves manual domain spells and spent Refocus pools", () => {
  for (const label of ["Focus Points", "Manual Focus"]) {
    const s = assemble(cleric, []);
    delete s.progress!.origin!.features;
    const manual = s.spells.find((x) => x.cost === "Focus Points")!;
    delete manual.grant;
    manual.label = "Healer’s Blessing";
    manual.cost = label;
    focus(s).current = 0;
    focus(s).label = label;
    const rebuilt = act(s, [
      { kind: "rebuild", origin: cleric, levels: [], reviewed: true },
    ]).state;
    assert.deepEqual(
      rebuilt.pools.filter((x) => x.recovery === "Refocus"),
      [{ label, current: 0, max: 1, recovery: "Refocus" }],
    );
    assert.deepEqual(
      rebuilt.spells.filter((x) => x.label.includes("Blessing")),
      [manual],
    );
  }
});
test("A Warpriest can choose the feat at a later level and keep its domain", () => {
  const s = assemble(recommend({ ...cleric, path: "Warpriest" }), []);
  assert.equal(focus(s), undefined);
  const step = propose(s);
  step.choices.Class = "Domain Initiate";
  step.features = { Domain: "Sun" };
  const trained = nextLevel(s, step);
  const advanced = nextLevel(trained, propose(trained));
  assert.equal(
    advanced.spells.find((x) => x.label === "Dazzling Flash")?.rank,
    2,
  );
});
