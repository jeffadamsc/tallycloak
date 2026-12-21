import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "../packages/domain/engine.ts";
import { batch, frame, type State, type Op } from "../packages/domain/model.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";
import { strikes } from "../packages/domain/strikes.ts";

const run = (s: State, ...ops: Op[]) => act(s, batch.parse(ops)).state;
function equipped(weapon = "Crossbow") {
  const s = rangerSample();
  s.items = [
    { label: weapon, category: "Weapons", equipped: true, quantity: 1 },
    { label: "Bolts", category: "Ammunition", equipped: false, quantity: 10 },
  ];
  return run(s, { kind: "mode", mode: "Encounter" });
}
const shot = {
  kind: "check",
  label: "Strike",
  modifier: 8,
  face: 1,
  dc: 24,
  ammo: { strike: 0, index: 1 },
} as const;
const fire = { ...shot, ammo: { strike: 0 } };
const load = { kind: "reload", strike: 0 } as const;
const strike = {
  kind: "activity",
  cost: 1,
  label: "Strike",
  attacks: 1,
} as const;

test("A miss unloads the crossbow. Reloading costs an action but no second bolt or attack", () => {
  const initial = equipped();
  const empty = run(initial, strike, shot);
  assert.equal(initial.items[0].reloadLeft, undefined);
  assert.equal(empty.items[1].quantity, 9);
  assert.equal(empty.items[0].reloadLeft, 1);
  assert.throws(() => run(empty, shot), /reload/i);
  assert.throws(() => run(empty, fire), /reload/i);
  const loaded = run(frame.parse(empty), load);
  assert.equal(loaded.items[1].quantity, 9);
  assert.equal(loaded.turn?.actions, 1);
  assert.equal(loaded.turn?.attacks, 1);
  assert.equal(loaded.items[0].reloadLeft, undefined);
  const last = run(loaded, strike, fire);
  assert.equal(last.items[1].quantity, 9);
  assert.equal(last.items[0].reloadLeft, 1);
  assert.throws(() => run(last, load), /enough actions/);
});
test("Heavy crossbow reloads together or in GM-approved steps across turns", () => {
  const empty = run(equipped("Heavy crossbow"), strike, shot);
  assert.equal(empty.items[0].reloadLeft, 2);
  const full = run(empty, load);
  assert.equal(full.turn?.actions, 0);
  assert.equal(full.items[0].reloadLeft, undefined);
  const partial = run(empty, { ...load, split: true });
  assert.equal(partial.items[0].reloadLeft, 1);
  assert.equal(partial.turn?.actions, 1);
  assert.throws(() => run(partial, shot), /reload/i);
  const next = run(partial, { kind: "nextTurn" }, load, strike, shot);
  assert.equal(next.turn?.actions, 1);
  assert.equal(next.items[1].quantity, 8);
  assert.equal(next.items[0].reloadLeft, 2);
});
test("Grabbed needs a DC 5 flat check, a disruption spends the action and Restrained prevents reloading", () => {
  const s = run(equipped("Sling"), fire, {
    kind: "condition",
    label: "Grabbed",
    value: 1,
    seconds: 0,
  });
  assert.throws(() => run(s, load), /flat check/);
  const fail = run(s, { ...load, face: 4 });
  assert.equal(fail.turn?.actions, 2);
  assert.equal(fail.items[0].reloadLeft, 1);
  const success = run(fail, { ...load, face: 5 });
  assert.equal(success.items[0].reloadLeft, undefined);
  assert.equal(success.turn?.actions, 1);
  assert.throws(
    () =>
      run(
        s,
        { kind: "condition", label: "Restrained", value: 1, seconds: 0 },
        load,
      ),
    /Restrained/,
  );
});
test("Reload profiles separate bows, thrown weapons and multi-shot exceptions from single-load weapons", () => {
  for (const weapon of [
    "Sling",
    "Hand crossbow",
    "Arbalest",
    "Flintlock musket",
    "Flintlock pistol",
    "Hand cannon",
    "Dueling pistol",
    "Arquebus",
    "Blunderbuss",
    "Harmona gun",
    "Jezail",
  ]) {
    const s = run(equipped(weapon), fire);
    assert.equal(s.items[0].reloadLeft, 1, weapon);
    assert.equal(run(s, load).items[0].reloadLeft, undefined);
  }
  for (const w of ["Shortbow", "Longbow", "Air repeater"]) {
    assert.equal(strikes(equipped(w))[0].reload, 0);
    assert.throws(() => run(equipped(w), load), /reload/i);
  }
  const bow = run(equipped("Shortbow"), fire, fire);
  assert.equal(bow.items[0].reloadLeft, undefined);
  for (const w of ["Dagger", "Pepperbox", "Double-barreled pistol"]) {
    assert.equal(strikes(equipped(w))[0].reload, undefined);
  }
  assert.throws(() => run(equipped(), { ...load, strike: 5 }), /reload/i);
  assert.throws(() => run(equipped(), { ...load, split: true }), /split/i);
  assert.throws(
    () => run(equipped(), { ...fire, ammo: { strike: 1 } }),
    /ammunition/,
  );
});

test("Double barrel can spend one or both loaded rounds, and reloads each barrel separately", () => {
  const s = equipped("Double-barreled pistol");
  s.items[1].label = "Firearm rounds";
  const both = { ...shot, ammo: { ...shot.ammo, both: true } } as const;
  assert.equal(strikes(s)[0].formula, "1d4");
  assert.equal(strikes(s, false, { both: true })[0].fatal, "1d10");
  assert.equal(strikes(s, false, { both: true })[0].formula, "1d6");
  const empty = run(s, strike, both);
  assert.equal(empty.items[1].quantity, 8);
  assert.equal(strikes(empty)[0].shots, 0);
  assert.throws(() => run(empty, shot), /reload/i);
  const one = run(frame.parse(empty), load);
  assert.equal(strikes(one)[0].shots, 1);
  assert.throws(() => run(one, both), /barrel|reload/i);
  assert.equal(strikes(run(one, load))[0].shots, 2);
  assert.equal(strikes(run(one, shot))[0].shots, 0);
  s.items[1].quantity = 1;
  assert.throws(() => run(s, both), /ammunition|rounds/i);
  assert.throws(() => run(equipped("Crossbow"), both), /barrel/i);
});
test("Pepperbox rotates or reloads with one Interact and cannot rotate an empty chamber into service", () => {
  const rotate = { ...load, rotate: true } as const;
  const s = run(equipped("Pepperbox"), fire);
  assert.equal(strikes(s)[0].shots, 2);
  assert.throws(() => run(s, fire), /reload/i);
  assert.equal(strikes(run(s, load))[0].shots, 3);
  const empty = run(s, rotate, fire, rotate, fire);
  assert.equal(strikes(empty)[0].shots, 0);
  assert.throws(() => run(empty, rotate), /rotate|chamber/i);
  assert.equal(strikes(run(empty, load))[0].shots, 1);
});
test("Repeating magazine lasts six shots, needs three separate Interacts and rejects ordinary rounds", () => {
  let s = equipped("Air repeater");
  s.items[1].label = "Firearm rounds";
  assert.throws(() => run(s, shot), /ammunition/);
  for (let i = 1; i <= 6; i++) {
    s = run(s, fire);
    assert.equal(strikes(s)[0].shots, 6 - i);
  }
  assert.throws(() => run(s, fire), /reload/i);
  for (let i = 1; i <= 3; i++) {
    s = run(frame.parse(s), load);
    assert.equal(s.turn?.actions, 3 - i);
    if (i < 3) assert.throws(() => run(s, fire), /reload/i);
  }
  assert.equal(strikes(s)[0].shots, 6);
  assert.equal(s.items[1].quantity, 10);
});
test("Thrown weapon leaves the hand even on a miss without deleting the physical item", () => {
  const thrown = { ...fire, ammo: undefined, thrown: 0 };
  const s = run(equipped("Dagger"), strike, thrown);
  assert.equal(s.items[0].equipped, false);
  assert.equal(s.items[0].quantity, 1);
  assert.equal(strikes(s)[0].name, "Fist");
  assert.throws(() => run(equipped("Longsword"), thrown), /throw/i);
  assert.throws(
    () => run(equipped("Dagger"), { ...shot, thrown: 0 }),
    /throw|ammunition/i,
  );
});
