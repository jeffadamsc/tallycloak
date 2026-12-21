import { test } from "node:test";
import assert from "node:assert/strict";
import { stockByName, materials } from "../packages/content/gear.ts";

test("Shield material grades distinguish bucklers, full-size metal shields and wooden tower shields", () => {
  const list = (label: string) => materials(stockByName.get(label)!);
  const price = (label: string, material: string) =>
    list(label).find((x) => x.name === material)?.price;
  for (const [name, small, full] of [
    ["Silver · low", 3000, 3400],
    ["Cold iron · standard", 30000, 34000],
    ["Silver · high", 500000, 550000],
    ["Orichalcum · high", 1200000, 1320000],
    ["Dawnsilver · standard", 40000, 44000],
    ["Adamantine · high", 800000, 880000],
  ] as const) {
    assert.equal(price("Buckler", name), small);
    assert.equal(price("Steel shield", name), full);
    assert.equal(price("Tower shield", name), undefined);
  }
  assert.equal(price("Tower shield", "Duskwood · standard"), 56000);
  assert.equal(price("Tower shield", "Duskwood · high"), 1120000);
  assert.ok(list("Wooden shield").every((x) => x.name.startsWith("Duskwood")));
});
