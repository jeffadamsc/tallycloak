import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { remedyTargets } from "../packages/domain/remedies.ts";
import type { State } from "../packages/domain/model.ts";

const serum = "Surging Serum (Major)";
const catharsis = "Bottled Catharsis (Greater)";
function remedy(
  s: State,
  label: string,
  results: { key: string; face: number; rank: number; dc: number }[],
) {
  const original = structuredClone(s);
  const index =
    original.items.push({
      label,
      quantity: 1,
      equipped: false,
      category: "Consumables",
    }) - 1;
  return act(original, [{ kind: "use", index, drink: { results } }]).state;
}
test("A remedy rolls once per source, checks recorded rank and DC, and ends related effects together", () => {
  const s = rangerSample();
  const fear = {
    origin: "Fear",
    value: 1,
    until: null,
    sourceRank: 3,
    sourceDC: 23,
  };
  s.effects = [
    { label: "Enfeebled", ...fear },
    { label: "Clumsy", ...fear },
    { label: "Clumsy", value: 1, until: null },
    { label: "Slowed", value: 1, until: null },
  ];
  s.persistent = [
    { origin: "Fear", label: "bleed", formula: "1d6" },
    { origin: "Ignition", label: "fire", formula: "1d4" },
  ];
  const sources = remedyTargets(s, serum);
  assert.deepEqual(
    sources.map((x) => x.label),
    ["Fear", "Clumsy"],
  );
  assert.equal(sources[0].effects.length, 2);
  const [first, other] = sources.map((x) => ({
    key: x.key,
    face: 20,
    rank: x.rank ?? 1,
    dc: x.dc ?? 20,
  }));
  assert.throws(() => remedy(s, serum, [first]), /once for each/);
  for (const wrong of [{ dc: 21 }, { rank: 5 }, { key: other.key }])
    assert.throws(
      () => remedy(s, serum, [{ ...first, ...wrong }, other]),
      /saved DC/,
    );
  const state = remedy(s, serum, [
    first,
    { ...other, rank: 20, dc: 60, face: 1 },
  ]);
  assert.deepEqual(
    state.effects.map((e) => e.label),
    ["Clumsy", "Slowed"],
  );
  assert.deepEqual(
    state.persistent?.map((e) => e.label),
    ["fire"],
  );
  s.persistent.pop();
  const cleared = remedy(s, catharsis, [first]);
  assert.equal(cleared.persistent, undefined);
  assert.deepEqual(cleared.effects, state.effects);
});
test("Panacea checks disease and magical blindness while preserving poison, locked conditions and mundane blindness", () => {
  const s = rangerSample();
  const common = {
    dc: 23,
    maxStage: 3,
    stage: 1,
    virulent: false,
    save: "Fortitude" as const,
  };
  s.afflictions = [
    { ...common, label: "Fever", type: "Disease" },
    { ...common, label: "Venom", type: "Poison" },
  ];
  const base = { value: 1, until: null };
  s.effects = [
    { label: "Enfeebled", origin: "Fever", ...base, stageBound: true },
    {
      label: "Blinded",
      origin: "Blindness",
      ...base,
      sourceRank: 3,
      sourceDC: 22,
    },
    { label: "Blinded", ...base },
    { label: "Stupefied", ...base },
    { label: "Enfeebled", origin: "Venom", ...base },
  ];
  const targets = remedyTargets(s, "Panacea");
  assert.deepEqual(
    targets.map((x) => x.label),
    ["Fever", "Blindness"],
  );
  assert.equal(remedyTargets(s, serum).length, 0);
  assert.deepEqual(
    remedyTargets(s, catharsis).map((x) => x.label),
    ["Stupefied"],
  );
  const next = remedy(
    s,
    "Panacea",
    targets.map((x) => ({
      key: x.key,
      rank: x.rank ?? 4,
      dc: x.dc!,
      face: 20,
    })),
  );
  assert.deepEqual(
    next.afflictions?.map((x) => x.label),
    ["Venom"],
  );
  assert.equal(next.effects.filter((x) => x.label === "Blinded").length, 1);
  assert.equal(
    next.effects.some((x) => x.origin === "Fever"),
    false,
  );
});
