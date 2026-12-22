import { test } from "node:test";
import assert from "node:assert/strict";
import {
  recommend,
  assemble,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { act } from "../packages/domain/engine.ts";
import { spellChoices } from "../packages/domain/spells.ts";
import { stockByName } from "../packages/content/gear.ts";
process.env.TALLYCLOAK_DB = ":memory:";
const { api: dispatch } = await import("../apps/api/server.ts");
const api = dispatch.bind(null, {
  id: "tester",
  name: "Tester",
  managePacks: true,
});
const data = {
  format: "wayfinder-1",
  title: "Practice",
  revision: "1",
  source: "Original fixture",
  rights: "original",
  entries: [
    {
      kind: "Ancestry",
      name: "Brindle",
      hp: 10,
      speed: 30,
      heritages: ["Island"],
      feats: ["Strong Legs"],
    },
    { kind: "Spell", name: "Pink Ray", rank: 1, traditions: ["Arcane"] },
    {
      kind: "Equipment",
      name: "Signal Rock",
      price: 75,
      bulk: 1,
      category: "Tools",
      level: 0,
    },
    { kind: "Class feat", name: "Open Stance", role: "Fighter", level: 1 },
    { kind: "Rule", name: "Camp routine", description: "Take notes." },
  ],
};
const call = async (path: string, value: object = {}) =>
  api(path, new URLSearchParams(), value);
test("local pack activation is reviewed and reversible across all pickers and the index", async () => {
  const preview = (await call("review-pack", { data })) as { digest: string };
  assert.equal(stockByName.has("Signal Rock"), false);
  await assert.rejects(call("install-pack", { data, digest: preview.digest }));
  await assert.rejects(
    call("install-pack", {
      data: { ...data, title: "Different" },
      digest: preview.digest,
      confirm: true,
    }),
  );
  await call("install-pack", { data, digest: preview.digest, confirm: true });
  const d = recommend({
    name: "Visitor",
    ancestry: "Brindle",
    role: "Fighter",
  });
  d.choices.Class = "Open Stance";
  const s = assemble(d, []);
  assert.equal(s.build.Speed, 30);
  assert.ok(
    act(s, [
      {
        kind: "shop",
        lines: [{ id: "Signal Rock", quantity: 1, mode: "list" }],
      },
    ]).state.items.some((x) => x.label === "Signal Rock"),
  );
  const caster = assemble(recommend({ name: "M", role: "Wizard" }), []);
  assert.ok(JSON.stringify(spellChoices(caster, 1)).includes("Pink Ray"));
  const results = (await api(
    "catalog",
    new URLSearchParams("page=0&source=Practice"),
    {},
  )) as { total: number };
  assert.equal(results.total, 7);
  const level = propose(s);
  await call("toggle-pack", {
    digest: preview.digest,
    enabled: false,
    confirm: true,
  });
  assert.equal(stockByName.has("Signal Rock"), false);
  assert.throws(() => nextLevel(s, level), /content pack/i);
  await call("toggle-pack", {
    digest: preview.digest,
    enabled: true,
    confirm: true,
  });
  assert.equal(stockByName.has("Signal Rock"), true);
  assert.equal(nextLevel(s, level).build.level, 2);
});
test("packs cannot override the base rules, reference unknown classes or carry executable fields", async () => {
  for (const entry of [
    { ...data.entries[2], name: "Torch" },
    { ...data.entries[3], role: "???", name: "Seal" },
    { kind: "Rule", name: "Test", script: "bad" },
    { kind: "Ancestry", name: "__proto__" },
  ])
    await assert.rejects(
      call("review-pack", { data: { ...data, entries: [entry] } }),
    );
});

test("Supplementary rules register together, survive catalog reload and roll back invalid cross-references", async () => {
  const { Store } = await import("../packages/storage/store.ts");
  const { Catalog } = await import("../packages/content/catalog.ts");
  const { packStore } = await import("../packages/storage/packs.ts");
  const { classes, ancestries, backgrounds, generalFeats, skillFeats } =
    await import("../packages/content/creation.ts");
  const { weapons } = await import("../packages/domain/strikes.ts");
  const store = new Store(":memory:");
  const catalog = new Catalog(store.db);
  const pack = packStore(store, catalog);
  const caster = {
    kind: "Class",
    name: "Cloudwright",
    hp: 6,
    keys: ["Int"],
    skills: ["Arcana"],
    armor: 0,
    extra: 2,
    starter: ["Cloudburst"],
    training: Array.from({ length: 6 }, () => [1]),
    slots: 2,
    tradition: "Arcane",
    paths: ["Shower"],
  };
  const background = {
    kind: "Background",
    name: "Sky scribe",
    options: ["Dex", "Int"],
    skill: "Arcana",
    lore: "Forecast",
    feat: "Sign Clouds",
  };
  const tool = {
    ...data.entries[2],
    name: "Storm blade",
    category: "Weapons",
    weapon: { group: "Sword", die: 6, type: "slashing" },
  };
  const entries = [
    caster,
    background,
    tool,
    { kind: "Heritage", name: "Mist Human", ancestry: "Human" },
    {
      kind: "Ancestry feat",
      name: "Walk the wind",
      ancestry: "Human",
      level: 5,
    },
    { kind: "General feat", name: "Watch the sky", level: 3 },
    {
      kind: "Skill feat",
      name: "Sign Clouds",
      skill: "Arcana",
      rank: 1,
      level: 1,
    },
  ];
  const bundle = { ...data, title: "Weather", entries };
  try {
    const review = pack("review-pack", { data: bundle }) as {
      digest: string;
      data: unknown;
    };
    assert.equal(Object.hasOwn(classes, "Cloudwright"), false);
    const command = { ...review, confirm: true };
    pack("install-pack", command);
    assert.equal(classes.Cloudwright.slots, 2);
    assert.ok(ancestries.Human.heritages.includes("Mist Human"));
    assert.ok(generalFeats.includes("Watch the sky"));
    assert.equal(skillFeats["Sign Clouds"][0], "Arcana");
    assert.equal(backgrounds["Sky scribe"].lore, "Forecast");
    assert.equal(weapons.get("Storm blade")?.die, 6);
    const loaded = packStore(store, catalog);
    assert.ok(
      catalog.allRecords.some(
        (r) => r.name === "Storm blade" && r.page.includes("Weather"),
      ),
    );
    assert.throws(
      () =>
        loaded("toggle-pack", { ...command, confirm: false, enabled: false }),
      /Confirm/,
    );
    store.db.exec(
      "CREATE TEMP TRIGGER prevent_toggle BEFORE UPDATE ON content_packs BEGIN SELECT RAISE(ABORT, 'Simulated write failure'); END",
    );
    assert.throws(
      () => loaded("toggle-pack", { ...command, enabled: false }),
      /Simulated write failure/,
    );
    assert.ok(weapons.has("Storm blade"));
    assert.deepEqual(loaded("packs", {}), [
      { data: review.data, digest: review.digest, enabled: true },
    ]);
    assert.equal(
      store.db.prepare("SELECT enabled FROM content_packs").get()?.enabled,
      1,
    );
    store.db.exec("DROP TRIGGER prevent_toggle");
    loaded("toggle-pack", { ...command, enabled: false });
    assert.ok(!weapons.has("Storm blade"));
    assert.throws(
      () => loaded("review-pack", { data: bundle }),
      /Already installed/,
    );
    for (const entry of [
      { ...data.entries[0], boosts: ["Dex"] },
      { ...caster, slots: 1 },
      { ...background, lore: "Bad/Name" },
      { kind: "Heritage", name: "Rain", ancestry: "Unlisted" },
      { ...tool, category: "Tools" },
      { ...tool, weapon: { ...tool.weapon, group: "Unlisted" } },
    ])
      assert.throws(() =>
        loaded("review-pack", {
          data: { ...data, title: "Invalid", entries: [entry] },
        }),
      );
    assert.ok(!classes.Cloudwright);
  } finally {
    store.db.close();
  }
});

test("A pack can extend a class without paths and must validate related grants before anything becomes available", async () => {
  const { packSchema, activatePacks, resetPacks } =
    await import("../packages/content/packs.ts");
  const { classes, extraFeats, paths } =
    await import("../packages/content/creation.ts");
  const localClass = {
    kind: "Class",
    name: "Waywatcher",
    hp: 8,
    armor: 1,
    keys: ["Dex"],
    extra: 2,
    skills: ["Nature"],
    starter: ["Watch the pass"],
    training: Array.from({ length: 6 }, () => [1]),
  };
  const localFeat = {
    kind: "Class feat",
    name: "Cross the Ridge",
    role: localClass.name,
    level: 4,
  };
  const install = (entries: unknown[]) =>
    activatePacks([
      {
        data: packSchema.parse({ ...data, title: "Foothills", entries }),
        enabled: true,
        digest: "test",
      },
    ]);
  try {
    install([localFeat, localClass]);
    assert.deepEqual(paths.Waywatcher, []);
    assert.deepEqual(extraFeats.Waywatcher, [[localFeat.name, 4]]);
    assert.equal(classes.Waywatcher.sub, "");
    const bad = [
      [
        { ...data.entries[0], boosts: ["Str", "Dex"], flaw: "Str" },
        /separate flaw/,
      ],
      [{ ...localFeat, role: "Missing role" }, /Unknown class/],
      [{ ...data.entries[2], category: "Staves" }, /equipment category/],
      [
        {
          ...data.entries[2],
          armor: { weight: 2, bonus: 1, cap: 2, str: 2, penalty: 5 },
        },
        /equipment category/,
      ],
      [
        {
          kind: "Background",
          name: "Harbor guard",
          options: ["Str", "Dex"],
          skill: "Athletics",
          lore: "Bad!",
          feat: "Dive",
        },
        /Check Lore/,
      ],
      [{ ...localFeat, name: localClass.name }, /unique local name/],
    ] as const;
    for (const [entry, message] of bad) {
      assert.throws(() => install([localClass, entry]), message);
      assert.equal(Object.hasOwn(classes, localClass.name), false);
    }
  } finally {
    resetPacks();
  }
});

test("Toggling one of two packs leaves the other available", async () => {
  const { packStore } = await import("../packages/storage/packs.ts");
  const { Store } = await import("../packages/storage/store.ts");
  const { Catalog } = await import("../packages/content/catalog.ts");
  const { resetPacks } = await import("../packages/content/packs.ts");
  const db = new Store(":memory:");
  try {
    const change = packStore(db, new Catalog(db.db));
    const digests = ["Pine", "Cedar"].map((name) => {
      const bundle = {
        ...data,
        title: name,
        entries: [{ ...data.entries[2], name: name + " Token" }],
      };
      const preview = change("review-pack", { data: bundle }) as {
        digest: string;
      };
      change("install-pack", {
        data: bundle,
        digest: preview.digest,
        confirm: true,
      });
      return preview.digest;
    });
    change("toggle-pack", {
      digest: digests[0],
      enabled: false,
      confirm: true,
    });
    assert.equal(stockByName.has("Pine Token"), false);
    assert.equal(stockByName.has("Cedar Token"), true);
  } finally {
    resetPacks();
    db.db.close();
  }
});
test("Partial feat catalogs accept first supplemental feats, reject equipment with incompatible staff data and avoid internal weapon collisions", async () => {
  const { ancestryGates, extraFeats } =
    await import("../packages/content/creation.ts");
  const { suggestedFeats } = await import("../packages/domain/builder.ts");
  const { packSchema, activatePacks, resetPacks } =
    await import("../packages/content/packs.ts");
  const { indexRecords } = await import("../packages/content/catalog.ts");
  const { weapons } = await import("../packages/domain/strikes.ts");
  const fighter = extraFeats.Fighter,
    human = ancestryGates.Human;
  const install = (entries: unknown[]) =>
    activatePacks([
      {
        data: packSchema.parse({ ...data, entries }),
        digest: "partial",
        enabled: true,
      },
    ]);
  try {
    delete extraFeats.Fighter;
    delete ancestryGates.Human;
    assert.ok(indexRecords().some((x) => x.name === "Sudden Charge"));
    assert.ok(
      suggestedFeats("Ancestry", "Fighter", "Human", 1).includes(
        "Natural Skill",
      ),
    );
    install([
      data.entries[3],
      {
        kind: "Ancestry feat",
        ancestry: "Human",
        name: "Mountain Trails",
        level: 1,
      },
    ]);
    assert.deepEqual(extraFeats.Fighter, [["Open Stance", 1]]);
    assert.deepEqual(ancestryGates.Human, [["Mountain Trails", 1]]);
    assert.throws(
      () =>
        install([
          { ...data.entries[2], staff: [{ label: "Shield", rank: 0 }] },
        ]),
      /equipment category/,
    );
    assert.throws(
      () =>
        install([
          {
            ...data.entries[2],
            category: "Staves",
            pack: 2,
            staff: [{ label: "Shield", rank: 0 }],
          },
        ]),
      /equipment category/,
    );
    assert.ok(weapons.has("Fist"));
    assert.throws(
      () =>
        install([
          {
            ...data.entries[2],
            name: "Fist",
            category: "Weapons",
            weapon: { group: "Brawling", die: 6, type: "bludgeoning" },
          },
        ]),
      /Already defined/,
    );
  } finally {
    resetPacks();
    extraFeats.Fighter = fighter;
    ancestryGates.Human = human;
  }
});
