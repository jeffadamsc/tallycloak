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
process.env.TALLYCLOAK_DB = ":memory:";

test("the default example has a complete, editable level 1–5 build and usable inventory", async () => {
  const { api: dispatch } = await import("../apps/api/server.ts");
  const api = dispatch.bind(null, {
    id: "tester",
    name: "Tester",
    managePacks: true,
  });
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
  const { api: dispatch } = await import("../apps/api/server.ts");
  const api = dispatch.bind(null, {
    id: "tester",
    name: "Tester",
    managePacks: true,
  });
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

test("Revising Initiate Warden reconciles focus resources and preserves custom pools", async () => {
  const { recommend, assemble } = await import("../packages/domain/planner.ts");
  const original = recommend({
    name: "Warden",
    role: "Ranger",
    reviewed: true,
  });
  const change = {
    ...original,
    choices: { ...original.choices, Class: "Initiate Warden" },
  };
  const op = {
    kind: "rebuild" as const,
    origin: change,
    levels: [],
    reviewed: true as const,
  };
  const start = assemble(original, []);
  const focus = act(start, [op]).state;
  assert.ok(focus.spells.some((x) => x.label === "Gravity Weapon"));
  assert.equal(focus.pools.find((x) => x.label === "Focus Points")?.current, 1);
  const undo = { ...op, origin: original };
  const ordinary = act(focus, [undo]).state;
  assert.equal(
    ordinary.pools.some((x) => x.label === "Focus Points"),
    false,
  );
  focus.pools.find((x) => x.label === "Focus Points")!.max = 2;
  const custom = act(focus, [undo]);
  assert.equal(
    custom.state.pools.find((x) => x.label === "Focus Points")?.max,
    2,
  );
  assert.ok(custom.warnings.some((x) => x.includes("Custom focus")));
});
test("Starting kits distinguish gunslinger weapons and high-level permanent item grants", async () => {
  const { itemGrants, suggestions } =
    await import("../packages/domain/starting.ts");
  const { recommend } = await import("../packages/domain/planner.ts");
  const d = recommend({ role: "Gunslinger" });
  assert.equal(itemGrants(1), "");
  assert.equal(itemGrants(3), "1 × level 2, 2 × level 1");
  assert.equal(
    itemGrants(9),
    "1 × level 8, 2 × level 7, 1 × level 6, 2 × level 5",
  );
  assert.ok(
    suggestions({ ...d, path: "Drifter" }).some((x) => x.label === "Rapier"),
  );
  assert.ok(
    suggestions({ ...d, path: "Pistolero" }).some((x) => x.label === "Dagger"),
  );
});

test("A rebuild previews both values of a changed level feature", async () => {
  const { recommend, assemble, propose } =
    await import("../packages/domain/planner.ts");
  const origin = recommend({ role: "Exemplar", name: "Sky" });
  const second = propose(assemble(origin, []));
  const third = propose(assemble(origin, [second]));
  const s = assemble(origin, [second, third]);
  const replacement = {
    ...third,
    features: { ...third.features, "Root epithet": "The Radiant" },
  };
  const { changes } = act(s, [
    { kind: "rebuild", origin, levels: [second, replacement], reviewed: true },
  ]);
  const change = changes.find((x) => x.field === "Level 3 Root epithet");
  assert.equal(change?.before, third.features!["Root epithet"]);
  assert.equal(change?.after, "The Radiant");
});

test("Editing keeps original advancement rules, pending boosts and zero HP", async () => {
  const { recommend, propose, nextLevel, rebuild } =
    await import("../packages/domain/planner.ts");
  const origin = recommend({
    name: "Lea",
    role: "Fighter",
    ancestry: "Human",
    alternate: true,
  });
  const s = createHero(origin);
  const edit = (d: Creation) => rebuild(s, d, [], () => {}, []);
  assert.throws(() => edit({ ...origin, role: "Wizard" }), /current class/);
  assert.throws(
    () => edit({ ...origin, automaticBonus: true }),
    /original variant/,
  );
  assert.throws(
    () => edit({ ...origin, freeArchetype: true }),
    /original archetype/,
  );
  const levels = [];
  let pc = createHero(origin);
  pc.xp = 1000;
  assert.equal(propose(pc).method, "xp");
  delete pc.xp;
  for (let i = 2; i <= 5; i++) {
    const step = propose(pc);
    levels.push(step);
    pc = nextLevel(pc, step);
  }
  pc.hp = 0;
  const changes = new Map<string, [unknown, unknown]>();
  rebuild(pc, origin, levels, (k, a, b) => changes.set(k, [a, b]), []);
  assert.equal(pc.hp, 0);
  assert.deepEqual(changes.get("Str"), ["4 pending", "4 pending"]);
});

test("Earlier guided saves without an origin still level up and flag customized Wizard pools", async () => {
  const { assemble, recommend, propose } =
    await import("../packages/domain/planner.ts");
  const s = assemble(recommend({ name: "Lumen", role: "Wizard" }), []);
  delete s.progress!.origin;
  const slot = s.pools.find((p) => p.label === "Wizard · Rank 1")!;
  slot.max = 5;
  const next = act(s, [{ kind: "levelUp", data: propose(s) }]);
  assert.ok(
    next.warnings.some((x) => x.includes("custom pool for Wizard · Rank 1")),
  );
  assert.deepEqual(
    next.state.pools.find((p) => p.label === slot.label),
    slot,
  );
  assert.equal(next.state.build.level, 2);
});

test("Tripkee darkvision, voluntary flaws and an automatically chosen Human bonus slot survive creation", async () => {
  const { assemble, recommend, firstChoices } =
    await import("../packages/domain/planner.ts");
  const tripkee = recommend({ name: "Rain", ancestry: "Tripkee" });
  tripkee.choices.Ancestry = "Nocturnal Tripkee";
  assert.ok(
    assemble(tripkee, []).progress?.feats.some(
      (x) => x.label === "Nocturnal Tripkee",
    ),
  );
  const human = firstChoices({
    ...recommend({ name: "Neve", role: "Fighter" }),
    choices: {},
  });
  assert.equal(human.choices.Ancestry, "Natural Ambition");
  assert.ok(human.choices["Bonus class"]);
  const pc = assemble({ ...human, flaws: ["Wis"] }, []);
  const revision = act(pc, [
    {
      kind: "rebuild",
      origin: { ...human, flaws: ["Cha"] },
      levels: [],
      reviewed: true,
    },
  ]);
  assert.deepEqual(
    revision.changes.find((x) => x.field === "Voluntary flaws"),
    { field: "Voluntary flaws", before: "Wis", after: "Cha" },
  );
});
test("The planner offers training for empty sheets and a new Lore when every skill is at its cap", async () => {
  const { assemble, recommend, propose } =
    await import("../packages/domain/planner.ts");
  const { skillKey } = await import("../packages/content/creation.ts");
  const s = assemble(recommend({ name: "Brook", role: "Rogue" }), []);
  s.progress!.skills = {};
  assert.ok(propose(s).skills.includes("Medicine"));
  s.progress!.skills = Object.fromEntries(
    Object.keys(skillKey).map((k) => [k, 4]),
  );
  assert.ok(propose(s).skills.includes("Regional Lore"));
  const stylish = assemble(
    recommend({ name: "Pip", role: "Swashbuckler" }),
    [],
  );
  stylish.build.level = 2;
  stylish.progress!.skills = { Acrobatics: 2, Performance: 2 };
  assert.equal(propose(stylish).skills.at(-1), "");
});

test("A missing Swashbuckler style skill can be trained at the Stylish Tricks milestone", async () => {
  const { assemble, recommend, nextLevel, propose } =
    await import("../packages/domain/planner.ts");
  const start = assemble(recommend({ name: "Vale", role: "Swashbuckler" }), []);
  const second = nextLevel(start, propose(start));
  second.progress!.skills.Acrobatics = 2;
  delete second.progress!.skills.Performance;
  assert.equal(propose(second).skills.at(-1), "Performance");
});
