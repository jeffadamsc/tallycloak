import { test } from "node:test";
import assert from "node:assert/strict";
import { amount, change, coinsText } from "../packages/domain/economy.ts";

test("Optional platinum conversion preserves copper value across denomination boundaries", () => {
  assert.deepEqual(change(2345, true), { pp: 2, gp: 3, sp: 4, cp: 5 });
  assert.equal(coinsText(change(2345)), "23 gp 4 sp 5 cp");
  for (const n of [0, 9, 10, 99, 100, 999, 1000, 1001, 1_000_000]) {
    assert.equal(amount(change(n, true)), n);
    assert.equal(amount(change(n)), n);
  }
});
