import { test } from "node:test";
import assert from "node:assert/strict";
import { recommend, propose, nextLevel } from "../packages/domain/planner.ts";
import { createHero } from "../packages/domain/builder.ts";
import { act, penalties } from "../packages/domain/engine.ts";
import { mitigation, damageParts } from "../packages/domain/damage.ts";
import { incomingCheck } from "../packages/domain/play.ts";
import type { Op, State } from "../packages/domain/model.ts";
import {
  oracleLimit,
  curseText,
  curseValue,
} from "../packages/domain/oracle.ts";
const oracle = (path = "Bones") =>
  createHero(recommend({ name: "Test", role: "Oracle", path }));
const start: Op = { kind: "mode", mode: "Encounter" };
const nudge: Op = { kind: "activity", label: "Nudge the Scales", cost: 1 };
const refocus: Op = { kind: "refocus", label: "Focus Points" };
test("Oracle totals follow the curse limit, survive rest, and allow Refocus at full Focus", () => {
  const s = act(oracle(), [start, nudge, nudge]).state;
  assert.equal(s.cursebound, 2);
  assert.throws(() => act(s, [nudge]), /Cursebound/);
  assert.equal(penalties(s, "Con", "Fortitude").total, -1);
  assert.throws(() => act(s, [refocus]), /encounter/);
  const ready = act(s, [
    { kind: "mode", mode: "Exploration" },
    { kind: "longRest", advance: true, prepare: true, healing: 0 },
  ]).state;
  assert.equal(ready.cursebound, 2);
  const once = act(ready, [refocus]).state;
  assert.equal(once.cursebound, 1);
  const again = act(once, [
    { kind: "shortRest", healing: 0, advance: false, focus: "Focus Points" },
  ]).state;
  assert.equal(again.cursebound, undefined);
  assert.throws(() => act(again, [refocus]), /full/);
  let hero = oracle();
  for (let i = 1; i <= 20; i++) {
    if (i > 1) hero = nextLevel(hero, propose(hero));
    assert.equal(oracleLimit(hero), i >= 17 ? 4 : i >= 11 ? 3 : 2);
  }
});
test("Forestall Curse protects only the next action. Disruption and different classes do not gain a curse", () => {
  const s = oracle();
  s.progress!.feats.push({
    label: "Forestall Curse",
    kind: "Class",
    level: 14,
  });
  const ward: Op = { kind: "activity", label: "Forestall Curse", cost: 0 };
  assert.equal(act(s, [start, ward, nudge, nudge]).state.cursebound, 1);
  assert.equal(
    act(s, [start, ward, { kind: "activity", label: "Stride", cost: 1 }, nudge])
      .state.cursebound,
    1,
  );
  assert.equal(
    act(s, [{ ...nudge, detail: "Disrupted" }]).state.cursebound,
    undefined,
  );
  assert.equal(
    act(createHero(recommend({ name: "F", role: "Fighter" })), [nudge]).state
      .cursebound,
    undefined,
  );
});
test("mystery drawbacks scale and do not disappear into ordinary resistance", () => {
  const cursed = (path: string, n = 2): State => ({
    ...oracle(path),
    cursebound: n,
  });
  for (const path of [
    "Ancestors",
    "Battle",
    "Bones",
    "Cosmos",
    "Flames",
    "Life",
    "Lore",
    "Tempest",
  ]) {
    const s = cursed(path, 4);
    assert.ok(curseText(s));
    assert.equal(curseValue(s, path), 4);
  }
  const bones = cursed("Bones");
  bones.profile = { resistances: "void 10", immunities: "vitality" };
  assert.equal(mitigation(bones, "void", "").resistance, 0);
  assert.equal(
    damageParts(bones, [{ type: "vitality", amount: 1 }], 1).final,
    3,
  );
  const battle = cursed("Battle");
  assert.equal(mitigation(battle, "cold", "spells").weakness, 2);
  assert.equal(
    incomingCheck(battle, "Will", "", "", true)!.total,
    incomingCheck(battle, "Will", "", "")!.total! - 1,
  );
  assert.equal(penalties(cursed("Ancestors"), "Dex", "AC").total, -2);
  assert.equal(penalties(cursed("Cosmos"), "Str", "damage").total, -2);
  assert.equal(penalties(cursed("Lore"), "Wis", "Will").total, -2);
  assert.equal(penalties(cursed("Tempest", 4), "Dex", "Speed").total, -10);
  assert.equal(mitigation(cursed("Tempest", 3), "electricity", "").weakness, 6);
  const life = cursed("Life");
  life.hp = 2;
  assert.equal(
    act(life, [{ kind: "heal", amount: 5, magical: true }]).state.hp,
    5,
  );
  assert.equal(act(life, [{ kind: "heal", amount: 5 }]).state.hp, 7);
  const flames = cursed("Flames");
  assert.equal(
    act(flames, [start, { kind: "nextTurn" }]).state.hp,
    flames.hp - 2,
  );
});
