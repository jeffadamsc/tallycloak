import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assemble,
  recommend,
  propose,
  nextLevel,
} from "../packages/domain/planner.ts";
import { outfit } from "../packages/domain/starting.ts";
test("starting treasure enforces each level ceiling separately from purchased lots and cash", () => {
  let s = assemble(recommend({ name: "Test" }), []);
  while (s.build.level < 5) s = nextLevel(s, propose(s));
  const grants = {
    funds: "standard",
    permanent: ["Full plate", "", "", "", "Full plate", ""],
    purchases: [],
    extras: ["Arrows", "Arrows"],
  };
  const out = outfit(s, grants);
  assert.equal(out.items.filter((x) => x.label === "Full plate").length, 2);
  assert.equal(out.items.find((x) => x.label === "Arrows")?.quantity, 20);
  assert.equal(out.copper, 4980);
  assert.throws(() => outfit(s, { ...grants, funds: "lump" }));
  assert.throws(() => outfit(s, { ...grants, permanent: ["Torch"] }));
  assert.throws(() =>
    outfit(s, { ...grants, permanent: ["", "", "", "", "Striking"] }),
  );
  assert.throws(() =>
    outfit(s, { ...grants, permanent: ["", "", "", "", "", "", "Full plate"] }),
  );
  assert.throws(() =>
    outfit(s, { ...grants, extras: ["Magic wand · rank 8"] }),
  );
});
