// This checks local consistency. Published rule examples live in tests/.
import {
  classes,
  ancestries,
  paths,
  backgrounds,
} from "../packages/content/creation.ts";
import { PlayerCatalog } from "../packages/storage/reference.ts";
import { Store } from "../packages/storage/store.ts";
import { allowedKeys } from "../packages/domain/builder.ts";
import {
  recommend,
  assemble,
  secondClass,
  nextLevel,
  propose,
} from "../packages/domain/planner.ts";
import { outfit, suggestions } from "../packages/domain/starting.ts";
import { frame } from "../packages/domain/model.ts";
import { suggestMagic } from "../packages/domain/spells.ts";
import { act } from "../packages/domain/engine.ts";
import assert from "node:assert/strict";
const db = new Store(":memory:");
const catalog = new PlayerCatalog(db.db);
const records = catalog.allRecords;
console.log(
  "Local reference records. Feats include separate class and archetype combinations.",
);
for (const [kind, group] of Object.entries(
  Object.groupBy(records, (x) => x.kind),
)) {
  const indexed = Array.from(
    { length: Math.ceil(group.length / 20) },
    (_, page) => catalog.browse("", kind, page).items,
  ).flat();
  assert.deepEqual(indexed, group, kind);
  console.log(kind, group.length);
}
db.close();
console.log("Total searchable", records.length);
let starts = 0;
const failures = new Map();
function report(where, error) {
  const reason = String(error).slice(0, 160);
  if (!failures.has(reason)) failures.set(reason, { first: where, count: 0 });
  failures.get(reason).count++;
}
for (const role of Object.keys(classes))
  for (const ancestry of Object.keys(ancestries))
    for (const background of Object.keys(backgrounds)) {
      try {
        const state = assemble(
          recommend({ role, ancestry, background, name: "Fixture" }),
          [],
        );
        const key = state.progress.key;
        const max =
          background === "Feral Child" &&
          !backgrounds[background].options.includes(key)
            ? 3
            : 4;
        assert.equal(state.progress.attributes[key], max);
        starts++;
      } catch (error) {
        report({ role, ancestry, background }, error);
      }
    }
console.log("Level 1 defaults with highest eligible key modifier", starts);
for (const mode of ["standard", "Free Archetype", "combined variants"]) {
  const freeArchetype = mode !== "standard",
    extra = mode === "combined variants";
  let plans = 0;
  for (const role of Object.keys(classes))
    for (const path of paths[role] ?? [""])
      for (const key of allowedKeys(role, path))
        for (const ancestry of Object.keys(ancestries)) {
          let level = 1;
          try {
            const origin = recommend({
              name: "Fixture",
              role,
              path,
              key,
              ancestry,
              freeArchetype,
              gradual: extra,
              paragon: extra,
              automaticBonus: extra,
              mythic: extra,
              withoutLevel: extra,
            });
            let state = assemble(origin, []);
            for (level = 2; level <= 20; level++)
              state = nextLevel(state, propose(state));
            level = 20;
            state = outfit(state, {
              funds: "standard",
              purchases: suggestions(origin).map((x) => x.label),
            });
            const ranks = suggestMagic(state);
            if (ranks.length)
              state = act(state, [{ kind: "spellPlan", ranks }]).state;
            frame.parse(state);
            plans++;
          } catch (error) {
            report({ role, path, key, ancestry, level, freeArchetype }, error);
          }
        }
  console.log(
    "Complete level 1–20 plans including suggested spells and gear",
    mode,
    plans,
  );
}
for (const combined of [false, true]) {
  let pairs = 0;
  for (const role of Object.keys(classes))
    for (const other of Object.keys(classes)) {
      if (role === other) continue;
      let level = 1;
      try {
        let state = assemble(
          recommend({
            name: "Fixture",
            role,
            dual: secondClass(other),
            ...(combined
              ? {
                  mythic: true,
                  paragon: true,
                  freeArchetype: true,
                  gradual: true,
                  withoutLevel: true,
                  automaticBonus: true,
                }
              : {}),
          }),
          [],
        );
        for (level = 2; level <= 20; level++)
          state = nextLevel(state, propose(state));
        level = 20;
        const ranks = suggestMagic(state);
        if (ranks.length)
          state = act(state, [{ kind: "spellPlan", ranks }]).state;
        frame.parse(state);
        pairs++;
      } catch (error) {
        report({ role, other, level, combined }, error);
      }
    }
  console.log(
    combined
      ? "Dual class pairs with all variants through 20"
      : "Default dual class pairs to level 20 including spell choices",
    pairs,
  );
}
if (failures.size) {
  console.error(JSON.stringify([...failures]));
  process.exitCode = 1;
} else
  console.log(
    "All local checks passed. This measures supported combinations, not rules completeness.",
  );
