import { test } from "node:test";
import assert from "node:assert/strict";
import { assemble, recommend } from "../packages/domain/planner.ts";
import {
  act,
  stats,
  initiative,
  penalties,
  skillCheck,
} from "../packages/domain/engine.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { outfit } from "../packages/domain/starting.ts";
import type { Op } from "../packages/domain/model.ts";
const start = () => assemble(recommend({ name: "Jules", role: "Fighter" }), []);
function effect(
  label: string,
  targets: string[],
  amount: number,
  type: "status" | "circumstance" | "item" | "untyped" = "status",
): Op {
  return {
    kind: "condition",
    label,
    value: 1,
    seconds: 60,
    adjustment: { type, amount, targets },
  };
}
test("targeted effects stack by type, retain strongest signed amount, and expire", () => {
  const base = start();
  const { state: s, changes } = act(base, [
    effect("Bless", ["Attacks"], 1),
    effect("Heroism", ["Attacks", "Skills", "Saves", "Perception"], 2),
    effect("Aid", ["Athletics"], 1, "circumstance"),
    { kind: "condition", label: "Frightened", value: 1, seconds: 60 },
  ]);
  assert.ok(changes.some((x) => x.after.includes("+2 status")));
  assert.equal(strikes(s)[0].attacks[0], strikes(base)[0].attacks[0] + 1);
  assert.equal(stats(s, "Reflex").total, base.build.Reflex! + 1);
  assert.equal(stats(s, "AC").total, base.build.AC! - 1);
  assert.equal(
    skillCheck(s, "Athletics")!.total,
    skillCheck(base, "Athletics")!.total + 2,
  );
  assert.equal(initiative(s, "Perception")!.total, base.build.Perception! + 1);
  assert.equal(penalties(s, "Int", "Spell attacks").total, 1);
  assert.equal(penalties(s, "Int", "Spell DC").total, -1);
  const end = act(s, [{ kind: "advance", seconds: 60 }]).state;
  assert.deepEqual(strikes(end), strikes(base));
  assert.deepEqual(end.effects, []);
});
test("equipment and custom item bonuses do not double-count on guided characters", () => {
  const equipped = outfit(start(), {
    funds: "base",
    purchases: ["Breastplate"],
  });
  const s = act(equipped, [
    effect("Ward", ["AC"], 2, "item"),
    effect("Shield", ["AC"], 2, "circumstance"),
  ]).state;
  assert.equal(stats(s, "AC").total, equipped.build.AC! + 2);
  const revised = act(s, [effect("Shield", ["AC"], 3, "circumstance")]).state;
  assert.equal(stats(revised, "AC").total, equipped.build.AC! + 3);
  assert.equal(revised.effects.length, 2);
});
test("initiative, damage and untyped penalties have independent targets", () => {
  const base = start();
  const s = act(base, [
    effect("Early", ["Initiative"], 2, "circumstance"),
    effect("Rage", ["Strike damage"], 3),
    effect("A", ["Athletics"], -1, "untyped"),
    effect("B", ["Athletics"], -2, "untyped"),
  ]).state;
  assert.equal(initiative(s, "Perception")!.total, base.build.Perception! + 2);
  assert.equal(stats(s, "Perception").total, base.build.Perception);
  assert.equal(
    skillCheck(s, "Athletics")!.total,
    skillCheck(base, "Athletics")!.total - 3,
  );
  assert.equal(penalties(s, "Str", "damage").total, 3);
  assert.throws(() => act(s, [effect("X", ["whatever"], 2)]));
  assert.throws(() => act(s, [effect("X", ["AC"], 2, "untyped")]));
});

test("condition penalties distinguish Perception, initiative, skills and saves", () => {
  const base = start();
  const put = (label: string) => ({
    kind: "condition" as const,
    label,
    value: 1,
    seconds: 0,
  });
  const deaf = act(base, [put("Deafened")]).state;
  assert.equal(stats(deaf, "Perception").total, base.build.Perception);
  assert.equal(
    initiative(deaf, "Perception")?.total,
    base.build.Perception! - 2,
  );
  const more = act(deaf, [
    put("Fascinated"),
    put("Confused"),
    put("Prone"),
  ]).state;
  assert.equal(
    initiative(more, "Perception")?.total,
    base.build.Perception! - 2,
  );
  assert.equal(stats(more, "Will").total, base.build.Will);
  assert.equal(stats(more, "AC").total, base.build.AC! - 2);
  assert.equal(
    skillCheck(more, "Deception")!.total,
    skillCheck(base, "Deception")!.total - 2,
  );
});
