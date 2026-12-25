import { test } from "node:test";
import assert from "node:assert/strict";
import { outfit, suggestions } from "../packages/domain/starting.ts";
import { assemble, recommend } from "../packages/domain/planner.ts";
test("An earlier starter kit can be retained without allowing arbitrary gear or incompatible armor", () => {
  const d = recommend({ name: "Willow", role: "Ranger", key: "Dex" });
  const s = assemble(d, []);
  const items = ["Longsword", "Breastplate"];
  assert.ok(!suggestions(d).some((x) => x.label === "Breastplate"));
  const kept = outfit(s, { funds: "standard", purchases: items });
  assert.equal(kept.copper, 600);
  assert.deepEqual(
    kept.items.filter((x) => x.equipped).map((x) => x.label),
    items,
  );
  assert.throws(
    () => outfit(s, { funds: "standard", purchases: ["Torch"] }),
    /Choose gear/,
  );
  assert.ok(
    !suggestions({ ...d, heritage: "Hardshell Surki" }, items).some(
      (x) => x.category === "Armor",
    ),
  );
});
test("Starter kits follow class paths, with a simple fallback and an explicit spell for scrolls", () => {
  const d = recommend({ name: "Bryn", role: "Magus", path: "Starlit Span" });
  assert.ok(suggestions(d).some((x) => x.label === "Shortbow"));
  assert.ok(
    suggestions({ ...d, role: "Cleric", path: "Warpriest" }).some(
      (x) => x.label === "Chain mail",
    ),
  );
  assert.deepEqual(
    suggestions({ ...d, role: "Third-party class" }).map((x) => x.label),
    ["Adventurer’s pack", "Dagger"],
  );
  const raw = {
    funds: "standard",
    purchases: [],
    extras: ["Scroll · rank 1"],
  };
  const s = assemble(d, []);
  assert.throws(() => outfit(s, raw), /Choose the spell/);
  const next = outfit(s, { ...raw, spells: { buy0: "Force Barrage" } });
  assert.ok(next.items.some((x) => x.label.includes("Force Barrage")));
});

import { act, stats } from "../packages/domain/engine.ts";
import {
  carryLimits,
  encumbered,
  heldBulk,
} from "../packages/domain/market.ts";
import { nextLevel, propose } from "../packages/domain/planner.ts";
import { strikes } from "../packages/domain/strikes.ts";

function fighter() {
  let s = assemble(recommend({ name: "Kestrel", role: "Fighter" }), []);
  while (s.build.level < 3) s = nextLevel(s, propose(s));
  return s;
}
test("Starter loadout applies the sheet's armor, Bulk, Speed and strike rules before confirmation", () => {
  const s = fighter();
  const cart = {
    funds: "standard",
    purchases: ["Adventurer’s pack"],
    extras: [
      "Splint mail",
      "Longsword",
      "Healer’s toolkit",
      "Steel shield",
      "Battle axe",
      "Battle axe",
    ],
    permanent: ["Weapon potency +1"],
  };
  const carried = outfit(s, cart);
  assert.equal(carryLimits(carried).threshold, 9);
  assert.equal(heldBulk(carried).light, 100);
  assert.ok(encumbered(carried));
  assert.equal(stats(carried, "AC").total, 16);
  assert.equal(stats(carried, "Speed").total, 15);
  const worn = outfit(s, {
    ...cart,
    locations: { "0:Splint mail": "Equipped" },
  });
  assert.equal(heldBulk(worn).light, 90);
  assert.equal(encumbered(worn), false);
  assert.equal(stats(worn, "AC").total, 21);
  assert.equal(stats(worn, "Speed").total, 20);
  const packed = outfit(s, {
    ...cart,
    locations: {
      "0:Splint mail": "Equipped",
      "0:Longsword": "Equipped",
      "0:Adventurer’s pack": "Equipped",
      "0:Healer’s toolkit": "Adventurer’s pack",
      "1:Battle axe": "Equipped",
    },
  });
  assert.equal(heldBulk(packed).light, 80);
  assert.equal(
    packed.items.find((x) => x.stockId === "Healer’s toolkit")?.location,
    "Adventurer’s pack",
  );
  assert.deepEqual(
    packed.items.filter((x) => x.label === "Battle axe").map((x) => x.equipped),
    [false, true],
  );
  assert.equal(
    strikes(packed).find((x) => x.name === "Longsword")?.attacks[0],
    11,
  );
  assert.equal(packed.copper, 50);
  assert.deepEqual(s.items, []);
  const etched = act(packed, [
    {
      kind: "etch",
      index: 2,
      rune: "Weapon potency +1",
      mode: "owned",
      owned: 7,
    },
  ]).state;
  assert.deepEqual(etched.wallet, packed.wallet);
  assert.equal(
    etched.items.some((x) => x.category === "Runes"),
    false,
  );
  assert.equal(strikes(etched)[0].attacks[0], 12);
});
test("Kit, purchased and permanent items share stacking, armor slot and container validation", () => {
  const s = fighter();
  const cart = {
    funds: "standard",
    purchases: ["Breastplate", "Longsword"],
    permanent: ["Splint mail"],
    extras: ["Torch", "Torch", "Dagger", "Backpack"],
  };
  const worn = outfit(s, {
    ...cart,
    locations: {
      "0:Splint mail": "Equipped",
      "0:Torch": "Backpack",
      "0:Dagger": "Equipped",
      "0:Longsword": "Carried",
    },
  });
  assert.deepEqual(
    worn.items.filter((x) => x.equipped).map((x) => x.label),
    ["Dagger", "Splint mail"],
  );
  assert.equal(worn.items.find((x) => x.location === "Backpack")?.quantity, 2);
  assert.throws(
    () =>
      outfit(s, {
        ...cart,
        locations: { "0:Splint mail": "Equipped", "0:Breastplate": "Equipped" },
      }),
    /current armor/,
  );
  assert.throws(
    () => outfit(s, { ...cart, locations: { "0:Torch": "Storage" } }),
    /container/,
  );
  assert.throws(
    () => outfit(s, { ...cart, locations: { "0:Backpack": "Backpack" } }),
    /contain itself/,
  );
  assert.throws(
    () =>
      outfit(s, {
        ...cart,
        locations: { "0:Splint mail": "Backpack", "0:Breastplate": "Backpack" },
      }),
    /capacity/,
  );
  assert.throws(
    () =>
      outfit(s, {
        ...cart,
        permanent: ["Weapon potency +1"],
        locations: { "0:Weapon potency +1": "Equipped" },
      }),
    /cannot be equipped/,
  );
  const earlier = assemble(s.progress!.origin!, []);
  assert.throws(
    () => outfit(earlier, { ...cart, permanent: ["Weapon potency +1"] }),
    /allowed number/,
  );
  assert.ok(
    outfit(
      earlier,
      { ...cart, permanent: ["Weapon potency +1"] },
      3,
    ).items.some((x) => x.category === "Runes"),
  );
});
