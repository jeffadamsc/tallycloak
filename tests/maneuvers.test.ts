import { test } from "node:test";
import assert from "node:assert/strict";
import { act } from "../packages/domain/engine.ts";
import { frame, type State, type Op } from "../packages/domain/model.ts";
import { strikes } from "../packages/domain/strikes.ts";
import { heldBulk } from "../packages/domain/market.ts";
import {
  maneuverWeapons,
  maneuverDefense,
  checkInfo,
  castingInfo,
  outcomeEffect,
  selfEffect,
} from "../packages/domain/play.ts";
import { spellGuide, actionOutcome } from "../packages/content/guidance.ts";
import {
  maneuverGuide,
  maneuverResult,
} from "../packages/content/maneuvers.ts";
import { spellResult } from "../packages/content/degree-effects.ts";
import { degrees } from "../packages/domain/dice.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

const apply = (s: State, ...ops: Op[]) => act(s, ops).state;
const start = () =>
  apply(
    rangerSample(),
    { kind: "equip", index: 5 },
    { kind: "mode", mode: "Encounter" },
  );
const grip = (
  action: "Loosen" | "Drop" | "Pick up" | "Regrip",
  index = 0,
  face?: number,
): Op => ({ kind: "grip", action, index, face });
const condition = (label: string): Op => ({
  kind: "condition",
  label,
  value: 1,
  seconds: 0,
});

test("Disarm weakens one weapon until release or Interact and never reduces damage", () => {
  const s = start();
  const weak = apply(s, grip("Loosen"), grip("Loosen"), { kind: "nextTurn" });
  const [bow, dagger, fist] = strikes(
    frame.parse(JSON.parse(JSON.stringify(weak))),
  );
  assert.deepEqual(bow.attacks, [12, 7, 2]);
  assert.equal(bow.formula, "2d6");
  assert.deepEqual(dagger.attacks, [13, 9, 5]);
  assert.deepEqual(fist.attacks, [13, 9, 5]);
  assert.equal(checkInfo(weak, "Athletics").total, 9);
  assert.equal(castingInfo(weak)?.attack, castingInfo(s)?.attack);
  assert.equal(strikes(apply(weak, condition("Prone")))[0].attacks[0], 12);
  const fixed = apply(weak, grip("Regrip"));
  assert.equal(fixed.turn?.actions, 2);
  assert.equal(fixed.turn?.attacks, 0);
  assert.equal(strikes(fixed)[0].attacks[0], 14);
  assert.throws(() => apply(fixed, grip("Regrip")), /weakened/i);
  const stowed = apply(
    weak,
    { kind: "equip", index: 0 },
    { kind: "equip", index: 0 },
  );
  assert.equal(strikes(stowed)[0].attacks[0], 14);
  const thrown = apply(s, grip("Loosen", 5), {
    kind: "check",
    label: "Dagger",
    face: 12,
    modifier: 11,
    dc: 20,
    thrown: 1,
  });
  assert.equal(thrown.items[5].grip, undefined);
});

test("A dropped weapon ceases to be carried and requires pickup before use", () => {
  const s = start();
  const dropped = apply(s, grip("Loosen"), grip("Drop"));
  assert.deepEqual(
    strikes(dropped).map((x) => x.name),
    ["Dagger", "Fist"],
  );
  assert.equal(heldBulk(dropped).light, heldBulk(s).light - 10);
  assert.equal(dropped.turn?.actions, 3);
  assert.equal(dropped.items[0].equipped, false);
  assert.throws(() => apply(dropped, { kind: "equip", index: 0 }), /pick up/i);
  assert.throws(() => apply(dropped, grip("Loosen")), /held/i);
  assert.throws(() => apply(s, grip("Drop", 1)), /held/i);
  assert.throws(() => apply(s, grip("Loosen", 2)), /held/i);
  assert.throws(() => apply(s, grip("Pick up")), /dropped/i);
  const picked = apply(dropped, grip("Pick up"));
  assert.equal(picked.turn?.actions, 2);
  assert.deepEqual(picked.items[0], s.items[0]);
  assert.equal(strikes(picked)[0].attacks[0], 14);
});

test("A saved grip must refer to a single item with consistent equipment and storage state", () => {
  for (const fields of [
    { grip: "dropped" },
    { grip: "loose", equipped: false },
    { grip: "loose", quantity: 2 },
    { grip: "dropped", equipped: false, location: "Storage" },
  ]) {
    const s = start();
    Object.assign(s.items[0], fields);
    assert.equal(frame.safeParse(s).success, false, JSON.stringify(fields));
  }
});

test("A Disarm mishap lasts independently of other sources of off-guard", () => {
  const s = apply(start(), condition("Off-guard"));
  const miss = outcomeEffect(s, "Disarm", "Critical failure")!;
  assert.equal(miss?.origin, "Disarm");
  const exposed = apply(
    s,
    { kind: "condition", ...miss },
    { kind: "condition", label: "Off-guard", seconds: 0, value: 0 },
  );
  assert.equal(
    exposed.effects.find((x) => x.label === "Off-guard")?.origin,
    "Disarm",
  );
  assert.ok(
    !apply(exposed, { kind: "nextTurn" }).effects.some(
      (x) => x.label === "Off-guard",
    ),
  );
});

test("Regrip and pickup enforce Interact restrictions, including spending on disruption", () => {
  const weak = apply(start(), grip("Loosen"));
  assert.throws(
    () => apply(weak, condition("Restrained"), grip("Regrip")),
    /Restrained/,
  );
  assert.throws(
    () =>
      apply(weak, { kind: "activity", label: "Wait", cost: 3 }, grip("Regrip")),
    /actions/,
  );
  const grabbed = apply(weak, condition("Grabbed"));
  assert.throws(() => apply(grabbed, grip("Regrip")), /flat check/);
  const failed = apply(grabbed, grip("Regrip", 0, 4));
  assert.equal(failed.turn?.actions, 2);
  assert.equal(strikes(failed)[0].attacks[0], 12);
  const picked = apply(failed, grip("Drop"), grip("Pick up", 0, 5));
  assert.equal(picked.turn?.actions, 1);
  assert.equal(strikes(picked)[0].attacks[0], 14);
});

test("Dropping a raised shield ends its AC adjustment", () => {
  const s = start();
  const shield = apply(
    s,
    {
      kind: "shop",
      lines: [{ id: "Steel shield", quantity: 1, mode: "free" }],
    },
    { kind: "equip", index: s.items.length },
  );
  const raised = apply(shield, {
    kind: "condition",
    ...selfEffect(shield, "Raise a Shield")!,
  });
  assert.equal(raised.effects.at(-1)?.label, "Raised shield");
  const dropped = apply(raised, grip("Drop", s.items.length));
  assert.equal(
    dropped.effects.some((x) => x.label === "Raised shield"),
    false,
  );
  assert.equal(selfEffect(dropped, "Raise a Shield"), undefined);
});

test("Physical and telekinetic maneuvers give the same four outcomes, including movement limits", () => {
  for (const [name, dc, results] of [
    [
      "Disarm",
      "Reflex",
      [
        /off-guard.*start/,
        /unchanged/,
        /\+2 circumstance.*−2 circumstance.*Interact/,
        /falls.*space/,
      ],
    ],
    [
      "Trip",
      "Reflex",
      [/You fall prone/, /upright/, /Target falls prone/, /1d6 bludgeoning/],
    ],
    [
      "Shove",
      "Fortitude",
      [
        /You fall prone/,
        /in place/,
        /5 feet away.*Stride.*same direction/,
        /up to 10 feet away/,
      ],
    ],
    [
      "Reposition",
      "Fortitude",
      [
        /target can move you up to 5 feet.*reach/,
        /in place/,
        /up to 5 feet.*reach.*obstacles/,
        /up to 10 feet.*reach.*obstacles/,
      ],
    ],
  ] as const) {
    const guide = spellGuide("Telekinetic Maneuver", 2, 2, name)!;
    assert.equal(guide.attackDC, dc);
    assert.equal(guide.actions, 2);
    for (const [i, grade] of degrees.entries()) {
      assert.match(actionOutcome(name, grade)!, results[i]);
      assert.match(
        spellResult("Telekinetic Maneuver", grade, name)!,
        results[i],
      );
    }
  }
  const s = start();
  const miss = outcomeEffect(s, "Disarm", "Critical failure")!;
  const off = apply(s, { kind: "condition", ...miss });
  assert.ok(off.effects.some((x) => x.label === "Off-guard"));
  assert.ok(
    !apply(off, { kind: "nextTurn" }).effects.some(
      (x) => x.label === "Off-guard",
    ),
  );
});

test("Incoming maneuvers distinguish the defender's outcome from the attacker's mishap at every degree", () => {
  for (const [name, dc, results] of [
    [
      "Disarm",
      "Reflex",
      [
        /attacker becomes off-guard.*their next turn/,
        /Grip unchanged/,
        /weakened grip.*you Interact.*let go/i,
        /ground in your space/,
      ],
    ],
    [
      "Trip",
      "Reflex",
      [
        /attacker falls prone/,
        /You stay upright/,
        /^You fall prone$/,
        /You fall prone and take 1d6 bludgeoning/,
      ],
    ],
    [
      "Shove",
      "Fortitude",
      [
        /attacker falls prone/,
        /Stay in place/,
        /You are pushed 5 feet away.*attacker can Stride/,
        /You are pushed up to 10 feet.*same direction/,
      ],
    ],
    [
      "Reposition",
      "Fortitude",
      [
        /You can move the attacker up to 5 feet within your reach/,
        /Stay in place/,
        /attacker can move you up to 5 feet within the attacker’s reach/,
        /attacker can move you up to 10 feet.*obstacles/,
      ],
    ],
  ] as const) {
    const ordinary = maneuverGuide(name);
    assert.equal(ordinary.actions, 1);
    assert.equal(ordinary.attackDC, dc);
    for (const [i, degree] of degrees.entries()) {
      assert.match(maneuverResult(name, degree, true), results[i]);
      if (name === "Trip")
        assert.equal(ordinary.effects!(degree).length, i >= 2 ? 1 : 0);
    }
  }
});

test("Gecko Potion improves only the DC against Disarm and respects other item bonuses", () => {
  const s = apply(start(), condition("Gecko Potion"));
  assert.equal(maneuverDefense(s, "Disarm").dc, 24);
  assert.equal(maneuverDefense(s, "Trip").dc, 23);
  assert.equal(maneuverDefense(s, "Shove").dc, 21);
  const better = apply(s, {
    kind: "condition",
    label: "Charm",
    value: 1,
    seconds: 60,
    adjustment: { amount: 2, type: "item", targets: ["Reflex"] },
  });
  assert.equal(maneuverDefense(better, "Disarm").dc, 25);
});

test("A critical Trip at low HP applies the knockout, gear drop and Prone exactly once", () => {
  const s = start();
  s.temp = 0;
  s.hp = 3;
  const hit = spellGuide("Telekinetic Maneuver", 2, 2, "Trip")!;
  const effects = hit.effects!("Critical success");
  const result = act(s, [
    { kind: "damage", amount: 4, impact: "critical" },
    ...effects.map((x) => ({ kind: "condition" as const, ...x })),
  ]);
  assert.equal(result.state.hp, 0);
  assert.equal(result.state.effects.find((x) => x.label === "Dying")?.value, 2);
  assert.equal(result.state.items[0].grip, "dropped");
  assert.equal(
    result.state.effects.filter((x) => x.label === "Prone").length,
    1,
  );
  assert.equal(result.changes.filter((x) => x.field === "Prone").length, 1);
});

test("Only an eligible weapon contributes potency or grip to the selected Athletics action", () => {
  const s = start();
  const index = s.items.length;
  const armed = apply(
    s,
    {
      kind: "shop",
      lines: [
        {
          id: "Main-gauche",
          quantity: 1,
          mode: "free",
          runes: ["Weapon potency +1"],
        },
        { id: "Spiked Chain", quantity: 1, mode: "free" },
      ],
    },
    { kind: "equip", index },
    { kind: "equip", index: index + 1 },
  );
  const weak = apply(armed, grip("Loosen", index));
  assert.deepEqual(
    maneuverWeapons(weak, "Disarm").map((x) => x.name),
    ["Main-gauche", "Spiked Chain"],
  );
  assert.deepEqual(
    maneuverWeapons(weak, "Trip").map((x) => x.name),
    ["Spiked Chain"],
  );
  assert.deepEqual(maneuverWeapons(weak, "Shove"), []);
  const w = maneuverWeapons(weak, "Disarm")[0];
  assert.equal(checkInfo(weak, "Athletics", w.modifiers).total, 8);
  assert.equal(
    checkInfo(weak, "Athletics", [
      ...w.modifiers,
      { source: "Tools", type: "item", value: 2 },
    ]).total,
    9,
  );
  assert.equal(w.agile, true);
  assert.equal(
    maneuverWeapons(apply(weak, grip("Drop", index)), "Disarm").length,
    1,
  );
});

test("Additional Disarm bonus competes with other spell attack circumstance bonuses", () => {
  const s = apply(start(), {
    kind: "condition",
    label: "Aim",
    value: 1,
    seconds: 60,
    adjustment: { amount: 1, type: "circumstance", targets: ["Spell attacks"] },
  });
  const magic = castingInfo(s, undefined, [
    { source: "Weakened grip", type: "circumstance", value: 2 },
  ]);
  assert.equal(magic?.attack, castingInfo(start())!.attack + 2);
});
