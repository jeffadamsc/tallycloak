import { test } from "node:test";
import assert from "node:assert/strict";
import { frame } from "../packages/domain/model.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { change } from "../packages/domain/economy.ts";

test("Reject inconsistent snapshot finances, spell resources, HP and expired effects", () => {
  const wallet = change(sample.copper + 1);
  assert.throws(
    () => frame.parse({ ...sample, wallet }),
    /Wallet total mismatch/,
  );
  assert.throws(
    () => frame.parse({ ...sample, hp: sample.build.maxHP + 1 }),
    /HP exceeds maximum/,
  );
  assert.throws(
    () => frame.parse({ ...sample, pools: [] }),
    /Missing spell resource/,
  );
  assert.throws(
    () =>
      frame.parse({
        ...sample,
        effects: [{ label: "Sickened", value: 1, until: sample.time }],
      }),
    /Expired condition/,
  );
});
