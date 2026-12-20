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
process.env.WAYFINDER_DB = ":memory:";
const { api } = await import("../apps/api/server.ts");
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
