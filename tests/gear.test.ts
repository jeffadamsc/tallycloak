import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stockByName,
  materials,
  bundledContents,
} from "../packages/content/gear.ts";
import { heldBulk } from "../packages/domain/market.ts";
import { rangerSample } from "../packages/test-fixtures/ranger.ts";

test("The adventurer’s pack lists its supplies without adding inventory rows or Bulk", () => {
  const s = rangerSample();
  const pack = s.items.find((item) => item.stockId === "Adventurer’s pack")!;
  s.items = [pack];
  const contents = bundledContents(pack)!;
  for (const part of [
    "backpack",
    "bedroll",
    "chalk",
    "flint and steel",
    "50 feet of rope",
    "2 weeks",
    "soap",
    "5 torches",
    "waterskin",
  ])
    assert.ok(contents.toLowerCase().includes(part), part);
  assert.equal(bundledContents({ ...pack, label: "My kit" }), contents);
  assert.equal(bundledContents({ label: "Adventurer's Pack" }), contents);
  assert.equal(bundledContents({ label: "Backpack" }), undefined);
  assert.equal(s.items.length, 1);
  assert.equal(heldBulk(s).light, 10);
});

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
