import { test } from "node:test";
import assert from "node:assert/strict";
import { createHero } from "../packages/domain/builder.ts";
import { act } from "../packages/domain/engine.ts";
import {
  ancestries,
  classes,
  backgrounds,
} from "../packages/content/creation.ts";
import type { Creation } from "../packages/domain/progression.ts";
import { Store } from "../packages/storage/store.ts";
import { randomUUID } from "node:crypto";
process.env.WAYFINDER_DB = ":memory:";

test("the default example has a complete, editable level 1–5 build and usable inventory", async () => {
  const { api } = await import("../apps/api/server.ts");
  const params = new URLSearchParams();
  const roster = (await api("roster", params, {})) as {
    roster: { id: string }[];
  };
  params.set("id", roster.roster[0].id);
  const { state } = (await api("view", params, {})) as ReturnType<
    Store["view"]
  >;
  assert.equal(state.progress?.journal.length, 4);
  assert.equal(state.progress?.origin?.role, "Ranger");
  assert.equal(state.progress?.attributes.Dex, 4);
  assert.ok(state.items.every((i) => i.price !== undefined));
  assert.ok(state.items.some((i) => i.category === "Armor" && i.equipped));
  assert.ok(state.spells.some((x) => x.cost === "Focus Points"));
  assert.equal(state.hp, state.build.maxHP);
});
test("class and background suggestions produce legal first levels with no unresolved blanks", async () => {
  const { recommend } = await import("../packages/domain/planner.ts");
  for (const role of Object.keys(classes))
    for (const ancestry of Object.keys(ancestries)) {
      const input = recommend({ name: "Hero", role, ancestry });
      const hero = createHero(input);
      assert.equal(hero.build.role, role);
      assert.ok(hero.progress!.attributes[input.key] >= 2);
      assert.equal(hero.progress!.feats.length >= 2, true);
    }
  for (const background of Object.keys(backgrounds)) {
    const hero = createHero(recommend({ name: "Hero", background }));
    assert.equal(hero.progress?.background, background);
  }
});
test("level groups can be edited without changing the wallet, clock, damage or other characters", async () => {
  const { recommend, propose, assemble } =
    await import("../packages/domain/planner.ts");
  const origin: Creation = recommend({ name: "Hero" });
  const first = createHero(origin);
  const second = propose(first);
  const full = assemble(origin, [second]);
  assert.equal(full.build.level, 2);
  assert.equal(
    full.progress?.journal[0].selection?.choices.Class,
    second.choices.Class,
  );
  const db = new Store(":memory:");
  const one = db.create(
    act(full, [
      { kind: "damage", amount: 4 },
      { kind: "shop", lines: [{ id: "Torch", quantity: 2, mode: "list" }] },
    ]).state,
    "",
  );
  const two = db.create(full, "");
  const change = {
    ...origin,
    choices: { ...origin.choices, Class: "Vicious Swing" },
  };
  const preview = db.preview(
    one.id,
    one.revision,
    [{ kind: "rebuild", origin: change, levels: [second], reviewed: true }],
    "ui",
  );
  assert.equal(
    db.view(one.id).state.progress?.origin?.choices.Class,
    origin.choices.Class,
  );
  const changed = db.execute(preview.id);
  assert.equal(changed.state.copper, 1498);
  assert.equal(changed.state.time, one.state.time);
  assert.equal(changed.state.hp, changed.state.build.maxHP - 4);
  assert.equal(changed.state.progress?.origin?.choices.Class, "Vicious Swing");
  assert.deepEqual(db.view(two.id).state, two.state);
  assert.deepEqual(
    db.reverse(one.id, changed.revision, "undo", randomUUID()).state,
    one.state,
  );
  db.close();
});
test("no default class plan gets blocked by its own prerequisites, bonus feats or duplicate suggestions", async () => {
  const { recommend, propose, assemble, nextLevel } =
    await import("../packages/domain/planner.ts");
  const problems: string[] = [];
  for (const role of Object.keys(classes)) {
    let s = assemble(recommend({ name: "Default plan", role }), []);
    try {
      while (s.build.level < 20) {
        const choices = propose(s);
        s = nextLevel(s, choices);
      }
    } catch (e) {
      problems.push(
        role + " " + (s.build.level + 1) + " " + (e as Error).message,
      );
    }
  }
  assert.deepEqual(problems, []);
});
test("ancestry defaults do not run out before the final ancestry slot at level 17", async () => {
  const { recommend, propose, assemble, nextLevel } =
    await import("../packages/domain/planner.ts");
  for (const ancestry of Object.keys(ancestries)) {
    let s = assemble(recommend({ name: "Default plan", ancestry }), []);
    while (s.build.level < 17) s = nextLevel(s, propose(s));
    assert.equal(
      s.progress!.feats.filter((f) => f.kind === "Ancestry").length,
      5,
      ancestry,
    );
  }
});
test("Versatile Human and General Training each provide a general feat", async () => {
  const { recommend, firstChoices } =
    await import("../packages/domain/planner.ts");
  const origin = recommend({ name: "Liam", heritage: "Versatile Human" });
  const chosen = firstChoices({
    ...origin,
    choices: { ...origin.choices, Ancestry: "General Training" },
  });
  const hero = createHero(chosen);
  assert.equal(
    hero.progress!.feats.filter((f) => f.kind.toLowerCase().includes("general"))
      .length,
    2,
  );
});
test("reassigning boost sources with the same totals produces a reviewable change", async () => {
  const { recommend } = await import("../packages/domain/planner.ts");
  const origin = recommend({ name: "Arden", ancestry: "Human" });
  const hero = createHero({
    ...origin,
    ancestryBoosts: ["Str", "Dex"],
    backgroundBoosts: ["Str", "Con"],
  });
  const result = act(hero, [
    {
      kind: "rebuild",
      origin: {
        ...origin,
        ancestryBoosts: ["Str", "Con"],
        backgroundBoosts: ["Str", "Dex"],
      },
      levels: [],
      reviewed: true,
    },
  ]);
  assert.deepEqual(
    result.state.progress!.attributes,
    hero.progress!.attributes,
  );
  assert.ok(result.changes.some((x) => x.field.includes("Ancestry boosts")));
});
test("starting funds, optional gear, and higher-level creation use the same preview and save", async () => {
  const { api } = await import("../apps/api/server.ts");
  const { recommend, propose, nextLevel } =
    await import("../packages/domain/planner.ts");
  const data = recommend({ name: "Lyn" });
  let s = createHero(data);
  const levels = [];
  for (let i = 2; i <= 5; i++) {
    const step = propose(s);
    levels.push(step);
    s = nextLevel(s, step);
  }
  const p = new URLSearchParams();
  const preview = (await api("build", p, {
    data,
    levels,
    starting: { funds: "standard", purchases: [] },
  })) as typeof s;
  assert.equal(preview.wallet!.gp, 50);
  const req = {
    data,
    levels,
    starting: { funds: "lump", purchases: ["Longsword", "Breastplate"] },
  };
  const full = (await api("build", p, req)) as typeof s;
  assert.equal(full.copper, 26100);
  assert.equal(full.items.length, 2);
  assert.ok(full.items.every((i) => i.equipped));
  assert.ok(full.build.AC! > preview.build.AC!);
  const saved = (await api("build", p, {
    ...req,
    key: randomUUID(),
    confirm: true,
  })) as ReturnType<Store["view"]>;
  // The HTTP preview and SQLite snapshot both omit undefined optional fields.
  assert.deepEqual(saved.state, JSON.parse(JSON.stringify(full)));
  await assert.rejects(async () =>
    api("build", p, {
      ...req,
      starting: { funds: "lump", purchases: ["made up"] },
    }),
  );
});
