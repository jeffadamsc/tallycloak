import test from "node:test";
import assert from "node:assert/strict";
import { assemble, recommend } from "../packages/domain/planner.ts";
import { actionList } from "../packages/domain/play.ts";
import { indexRecords } from "../packages/content/catalog.ts";

test("S21, S22 and A04 · passive reminders reach both Reference and the correct character's actions", () => {
  const imperial = actionList(
    assemble(
      recommend({
        name: "Reed",
        role: "Sorcerer",
        path: "Imperial",
        ancestry: "Tripkee",
        heritage: "Snaptongue Tripkee",
      }),
      [],
    ),
  );
  const rogue = actionList(
    assemble(
      recommend({
        name: "Moss",
        role: "Rogue",
        ancestry: "Gnome",
        heritage: "Chameleon Gnome",
      }),
      [],
    ),
  );
  const notes = indexRecords();
  for (const [name, hint] of [
    ["Sorcerous Potency", /spell.slot/i],
    ["Blood Magic", /granted spell/i],
    ["Snaptongue Tripkee", /Interact/],
    ["Chameleon Gnome", /\+2 circumstance.*Stealth/],
  ] as const) {
    const isGnome = name === "Chameleon Gnome";
    assert.match(notes.find((n) => n.name === name)?.detail ?? "", hint, name);
    const action = (isGnome ? rogue : imperial).find((a) => a.name === name);
    assert.equal(action?.benefit, true, name);
    assert.match(action!.hint, hint);
    assert.equal(
      (isGnome ? imperial : rogue).some((a) => a.name === name),
      false,
    );
  }
});

import { act, stats } from "../packages/domain/engine.ts";
test("A20 · time out of water affects Merfolk Fortitude at 24 hours and clears on return", () => {
  const hero = assemble(
    recommend({
      name: "River",
      role: "Fighter",
      ancestry: "Merfolk",
      heritage: "Reef Merfolk",
    }),
    [],
  );
  const shore = act(hero, [{ kind: "hydration", away: true }]).state;
  const fort = stats(hero, "Fortitude").total!;
  const hour = 3600;
  const day = act(shore, [{ kind: "advance", seconds: 24 * hour }]).state;
  assert.equal(stats(shore, "Fortitude").total, fort);
  assert.equal(stats(day, "Fortitude").total, fort - 1);
  const late = act(day, [{ kind: "advance", seconds: 24 * hour }]);
  assert.match(late.warnings.join(" "), /suffocat/i);
  const wet = act(late.state, [{ kind: "hydration", away: false }]).state;
  assert.equal(stats(wet, "Fortitude").total, fort);
});
