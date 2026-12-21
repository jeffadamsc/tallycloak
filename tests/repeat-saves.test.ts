import { test } from "node:test";
import assert from "node:assert/strict";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { act } from "../packages/domain/engine.ts";
import { active } from "../packages/domain/health.ts";
import {
  pendingSave,
  repeatTiming,
  repeatOutcome,
} from "../packages/domain/repeat-saves.ts";
import { frame, type Op, type State } from "../packages/domain/model.ts";
import { dailyRecovery } from "../packages/domain/recovery.ts";
import { spellGuide } from "../packages/content/spell-guides.ts";
import { incomingSupply } from "../packages/content/consumable-effects.ts";
import type { Degree } from "../packages/domain/dice.ts";

function receive(
  origin: string,
  grade: Degree = "Failure",
  rank = 6,
  s = rangerSample(),
) {
  const guide = incomingSupply(origin) ?? spellGuide(origin, rank)!;
  const ops: Op[] = guide.effects!(grade).map((e) => ({
    kind: "condition",
    ...e,
    origin,
    sourceRank: rank,
    sourceDC: 28,
    repeat: repeatTiming(origin, e.label, grade),
  }));
  if (!s.turn) ops.unshift({ kind: "mode", mode: "Encounter" });
  return act(s, ops).state;
}
const end: Op = { kind: "nextTurn" };
function resolve(s: State, origin: string, grade: Degree | null) {
  return act(s, [{ kind: "repeatSave", origin, grade }]).state;
}
test("Petrify changes only its own slowed value before the next turn, and can't be rolled twice", () => {
  const s = receive("Petrify", "Critical failure");
  s.effects.push({
    label: "Slowed",
    origin: "Slow",
    value: 1,
    until: s.time + 60,
  });
  const task = pendingSave(s)!;
  assert.equal(task.sourceDC, 28);
  assert.equal(task.repeat, "Turn end");
  assert.throws(() => act(s, [end]), /Petrify/);
  assert.throws(() => resolve(s, "Petrify", null), /mandatory/);
  assert.throws(() => resolve(s, "Slow", "Failure"), /pending/);
  const less = resolve(s, "Petrify", "Critical success");
  assert.equal(active(less, "Slowed")?.value, 1);
  assert.equal(pendingSave(less), undefined);
  assert.throws(() => resolve(less, "Petrify", "Failure"), /pending/);
  const next = act(less, [end]).state;
  assert.equal(next.turn?.actions, 2);
  const cleared = resolve(next, "Petrify", "Success");
  assert.equal(active(cleared, "Slowed")?.origin, "Slow");
  assert.equal(pendingSave(cleared), undefined);
  assert.equal(pendingSave(receive("Petrify", "Success")), undefined);
});
test("Petrification uses the number of actions normally regained, including quickened", () => {
  const s = receive("Stone Bullet");
  const hit = resolve(s, "Stone Bullet", "Critical failure");
  assert.equal(active(hit, "Petrified")?.until, null);
  assert.equal(active(hit, "Slowed"), undefined);
  assert.equal(pendingSave(hit), undefined);
  s.effects.push({ label: "Quickened", value: 1, until: null });
  const quick = resolve(s, "Stone Bullet", "Critical failure");
  assert.equal(active(quick, "Slowed")?.value, 3);
  const last = act(quick, [end]).state;
  assert.equal(last.turn?.actions, 1);
  assert.ok(active(resolve(last, "Stone Bullet", "Failure"), "Petrified"));
});
test("Incapacitation applies to recurring Petrify saves and uses the rank of a Stone Bullet", () => {
  const s = receive("Petrify");
  s.build.level = 13;
  assert.equal(repeatOutcome(s, pendingSave(s)!, "Failure").grade, "Success");
  s.build.edition = "Legacy";
  assert.equal(repeatOutcome(s, pendingSave(s)!, "Failure").grade, "Failure");
  const bullet = receive("Stone Bullet");
  delete pendingSave(bullet)!.sourceRank;
  bullet.build.level = 13;
  assert.equal(
    repeatOutcome(bullet, pendingSave(bullet)!, "Failure").grade,
    "Success",
  );
});
test("Confusion and Dominate offer distinct optional saves and retain deadlines", () => {
  const s = receive(
    "Dominate",
    "Failure",
    6,
    receive("Confusion", "Failure", 4),
  );
  const a = resolve(s, "Confusion", null);
  assert.equal(pendingSave(a)?.origin, "Dominate");
  const b = resolve(a, "Dominate", "Failure");
  assert.ok(active(b, "Controlled"));
  const c = act(b, [end]).state;
  assert.equal(active(c, "Confused")?.until, s.time + 60);
  assert.equal(pendingSave(c)?.origin, "Confusion");
  assert.equal(
    active(resolve(c, "Confusion", "Critical success"), "Confused"),
    undefined,
  );
  dailyRecovery(c, () => {});
  assert.equal(active(c, "Controlled"), undefined);
  assert.equal(
    pendingSave(receive("Confusion", "Critical failure")),
    undefined,
  );
  const long = receive("Dominate", "Critical failure", 10);
  dailyRecovery(long, () => {});
  assert.equal(pendingSave(long), undefined);
  assert.equal(active(long, "Controlled")?.repeat, "Against nature");
  assert.equal(
    active(resolve(long, "Dominate", "Success"), "Controlled"),
    undefined,
  );
  assert.ok(active(resolve(long, "Dominate", "Failure"), "Controlled"));
  assert.equal(
    pendingSave(act(s, [{ kind: "mode", mode: "Exploration" }]).state),
    undefined,
  );
  assert.equal(frame.safeParse(s).success, true);
});
import {
  afflictionGuides,
  sourceFor,
} from "../packages/content/affliction-guides.ts";
import { confusionRecovery } from "../packages/domain/repeat-saves.ts";
test("Attack damage permits the independent DC 11 confusion check even when critical failure barred a Will save", () => {
  const s = act(receive("Confusion", "Critical failure", 4), [
    {
      kind: "affliction",
      source: sourceFor(afflictionGuides.get(3341)!),
      grade: "Critical failure",
      exposure: true,
    },
    { kind: "nextTurn" },
  ]).state;
  assert.equal(s.effects.filter((e) => e.label === "Confused").length, 2);
  assert.deepEqual(confusionRecovery(s, 0, 11), []);
  assert.deepEqual(confusionRecovery(s, 3, 10), []);
  const next = act(s, confusionRecovery(s, 3, 11)).state;
  assert.equal(active(next, "Confused")?.origin, "Mindfog Mist");
  assert.equal(next.effects.filter((e) => e.label === "Confused").length, 1);
  assert.equal(pendingSave(next), undefined);
});
