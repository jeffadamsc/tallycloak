import assert from "node:assert/strict";
import { test } from "node:test";
import { act, skillCheck } from "../packages/domain/engine.ts";
import { castingInfo } from "../packages/domain/play.ts";
import { propose, nextLevel } from "../packages/domain/planner.ts";
import {
  canSign,
  suggestMagic,
  spellChoices,
} from "../packages/domain/spells.ts";
import { checkImport, readBuild } from "../packages/importers/pathbuilder.ts";
import type { State } from "../packages/domain/model.ts";
import { sorcererExport } from "./imperial-sorcerer.ts";

function imported(raw = sorcererExport) {
  const s = checkImport(readBuild(raw).state, raw);
  s.hp = 19;
  s.familiar!.hp = 11;
  for (const p of s.pools)
    if (p.recovery === "Daily") p.current = Math.max(0, p.max - 2);
  return s;
}
const review = (s: State) =>
  act(s, [{ kind: "foundation", data: s.candidate!, reviewed: true }]).state;
const slots = (s: State) =>
  s.pools
    .filter((p) => p.recovery === "Daily")
    .map((p) => [p.label, p.current, p.max]);

test("S02/S19 · reviewing a wounded import enables calculations without resetting the day", () => {
  const s = imported();
  assert.equal(castingInfo(s), undefined);
  assert.ok(!skillCheck(s, "Arcana"));
  const ready = review(s);
  assert.equal(castingInfo(ready)?.dc, 19);
  assert.equal(skillCheck(ready, "Arcana")?.total, 9);
  assert.deepEqual(ready.pools, s.pools);
  assert.deepEqual(ready.familiar, s.familiar);
  assert.equal(ready.hp, 19);
  const index = s.spells.findIndex((x) => x.label === "Force Barrage");
  assert.ok(canSign(ready, ready.spells[index]));
  const signed = act(ready, [{ kind: "signature", index }]).state;
  const cast = act(signed, [{ kind: "cast", index, rank: 2 }]).state;
  assert.deepEqual(slots(cast), [
    ["Sorcerer 1 · R1", 2, 4],
    ["Sorcerer 1 · R2", 0, 3],
  ]);
  assert.throws(
    () => act(cast, [{ kind: "cast", index, rank: 2 }]),
    /Sorcerer 1 · R2/,
  );
  assert.throws(
    () => act(cast, [{ kind: "cast", index, rank: 3 }]),
    /Unavailable/,
  );
  assert.ok(
    !canSign(ready, ready.spells.find((x) => x.cost === "Focus Points")!),
  );
  assert.ok(!canSign(ready, ready.spells[0]));
});

test("S19 · a numbered repertoire keeps its own signature, heightening costs and new slots", () => {
  const raw = JSON.parse(sorcererExport);
  const [caster] = raw.build.spellCasters;
  raw.build.spellCasters = [
    { ...caster, spellcastingType: "innate", perDay: [0, 1, 1, 1] },
    caster,
    {
      ...caster,
      name: "Wizard",
      spellcastingType: "prepared",
      prepared: caster.spells,
    },
  ];
  const s = review(imported(JSON.stringify(raw)));
  const index = s.spells.findIndex(
    (x) => x.label === "Force Barrage" && x.source === "Sorcerer 2",
  );
  for (const sp of s.spells.filter((x) => x.label === "Force Barrage"))
    assert.equal(canSign(s, sp), sp.source === "Sorcerer 2");
  const signed = act(s, [{ kind: "signature", index }]).state;
  assert.throws(
    () => act(signed, [{ kind: "cast", index, rank: 3 }]),
    /Unavailable/,
  );
  const cast = act(signed, [{ kind: "cast", index, rank: 2 }]).state;
  const fourth = nextLevel(cast, propose(cast));
  const fifth = nextLevel(fourth, propose(fourth));
  assert.deepEqual(
    slots(fifth).filter(([name]) => String(name).startsWith("Sorcerer 2")),
    [
      ["Sorcerer 2 · R1", 2, 4],
      ["Sorcerer 2 · R2", 1, 4],
      ["Sorcerer 2 · R3", 3, 3],
    ],
  );
  assert.deepEqual(
    fifth.pools.filter((p) => !p.label.startsWith("Sorcerer 2")),
    s.pools.filter((p) => !p.label.startsWith("Sorcerer 2")),
  );
});

test("S24 · level picks add castable spells and only the gains in daily capacity and familiar health", () => {
  const s = review(imported());
  assert.deepEqual(suggestMagic(s), []);
  const choices = (s: State) => suggestMagic(nextLevel(s, propose(s)), s);
  assert.deepEqual(
    choices(s).map((x) => [x.rank, x.labels.length]),
    [[2, 1]],
  );
  const fourth = nextLevel(s, {
    ...propose(s),
    magic: [{ rank: 2, labels: ["Mirror Image"] }],
  });
  assert.deepEqual(
    choices(fourth).map((x) => [x.rank, x.labels.length]),
    [[3, 3]],
  );
  const fifth = act(fourth, [
    {
      kind: "levelUp",
      data: {
        ...propose(fourth),
        magic: [{ rank: 3, labels: ["Haste", "Fireball", "Slow"] }],
      },
    },
  ]).state;
  assert.equal(fifth.familiar?.hp, 21);
  assert.equal(fifth.familiar?.max, 25);
  assert.equal(fifth.pools.find((p) => p.label === "Focus Points")?.current, 0);
  assert.deepEqual(slots(fifth), [
    ["Sorcerer 1 · R1", 2, 4],
    ["Sorcerer 1 · R2", 2, 4],
    ["Sorcerer 1 · R3", 3, 3],
  ]);
  assert.equal(spellChoices(fifth, 3).remaining, 0);
  const index = fifth.spells.findIndex((x) => x.label === "Fireball");
  assert.equal(fifth.spells[index].source, "Sorcerer 1");
  assert.equal(fifth.spells[index].cost, "Sorcerer 1 · R3");
  const cast = { kind: "cast" as const, index };
  const empty = act(fifth, [cast, cast, cast]).state;
  assert.equal(
    empty.pools.find((p) => p.label === "Sorcerer 1 · R3")?.current,
    0,
  );
  assert.throws(() => act(empty, [cast]), /Sorcerer 1 · R3/);
});

test("S24 · preserve custom pools, custom familiar HP, zero HP and Tough", () => {
  for (const [abilities, hp, max, after, capacity] of [
    ["", 10, 17, 10, 17],
    ["", 0, 15, 0, 20],
    ["Tough", 18, 21, 25, 28],
  ] as const) {
    const s = review(imported());
    Object.assign(s.familiar!, { abilities, hp, max });
    const pool = s.pools.find((p) => p.label === "Sorcerer 1 · R2")!;
    pool.max = 6;
    const next = act(s, [{ kind: "levelUp", data: propose(s) }]);
    assert.deepEqual(next.state.pools, s.pools);
    assert.equal(next.state.familiar?.max, capacity);
    assert.equal(next.state.familiar?.hp, after);
    assert.match(next.warnings.join(" "), /custom pool/i);
  }
});

test("S24 · Add spell needs an explicit exception to spend no slot and reviews rank and cost", () => {
  const s = review(imported());
  const spell = { label: "Fireball", rank: 3, cost: null, source: "Innate" };
  assert.throws(() => act(s, [{ kind: "spell", spell }]), /at.will/i);
  assert.throws(
    () => act(s, [{ kind: "spell", spell: { ...spell, rank: 0 } }]),
    /rank/i,
  );
  assert.throws(
    () =>
      act(s, [{ kind: "spell", spell: { ...spell, cost: "Sorcerer 1 · R1" } }]),
    /rank/i,
  );
  const free = act(s, [{ kind: "spell", spell, atWill: true }]);
  assert.equal(free.changes.find((x) => x.field === "Spell rank")?.after, "3");
  assert.match(
    free.changes.find((x) => x.field === "Cost per cast")!.after,
    /at will/i,
  );
  assert.deepEqual(
    act(free.state, [{ kind: "cast", index: free.state.spells.length - 1 }])
      .state.pools,
    s.pools,
  );
  const fourth = nextLevel(s, propose(s));
  const fifth = nextLevel(fourth, propose(fourth));
  const add = act(fifth, [
    {
      kind: "spell",
      spell: { ...spell, source: "Sorcerer 1", cost: "Sorcerer 1 · R3" },
    },
  ]);
  assert.equal(add.changes.find((x) => x.field === "Spell rank")?.after, "3");
  assert.match(
    add.changes.find((x) => x.field === "Cost per cast")!.after,
    /Sorcerer 1 · R3/,
  );
});

test("S19 · older numbered pools work and ambiguous repertoires never share a signature or level grant", () => {
  const legacy = review(imported());
  delete legacy.importedRepertoires;
  const index = legacy.spells.findIndex((x) => x.label === "Force Barrage");
  const signed = act(legacy, [{ kind: "signature", index }]).state;
  assert.deepEqual(slots(nextLevel(signed, propose(signed))), [
    ["Sorcerer 1 · R1", 2, 4],
    ["Sorcerer 1 · R2", 2, 4],
  ]);
  const raw = JSON.parse(sorcererExport);
  raw.build.spellCasters.push(raw.build.spellCasters[0]);
  const s = review(imported(JSON.stringify(raw)));
  const indices = s.spells.flatMap((x, i) =>
    x.label === "Force Barrage" ? [i] : [],
  );
  const both = act(
    s,
    indices.map((index) => ({ kind: "signature", index })),
  ).state;
  assert.deepEqual(
    both.spells.filter((x) => x.signature).map((x) => x.source),
    ["Sorcerer 1", "Sorcerer 2"],
  );
  const cast = act(both, [{ kind: "cast", index: indices[1], rank: 2 }]).state;
  assert.deepEqual(slots(cast), [
    ["Sorcerer 1 · R1", 2, 4],
    ["Sorcerer 1 · R2", 1, 3],
    ["Sorcerer 2 · R1", 2, 4],
    ["Sorcerer 2 · R2", 0, 3],
  ]);
  const fourth = act(cast, [{ kind: "levelUp", data: propose(cast) }]);
  assert.deepEqual(fourth.state.pools, cast.pools);
  assert.match(fourth.warnings.join(" "), /spell pools manually/);
});
