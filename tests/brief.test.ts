import assert from "node:assert/strict";
import { test } from "node:test";
import { alignments, alignmentCues } from "../packages/content/alignments.ts";
import { tableBriefs, issueCategory } from "../tools/playtest/brief.ts";

test("Salt Ledger isolates player cues and gives the GM all assignments and four encounters", () => {
  const briefs = tableBriefs({ CHAPTER: "salt-ledger" });
  assert.deepEqual([...briefs.keys()], ["dm", "p1", "p2", "p3"]);
  const gm = briefs.get("dm")!;
  assert.match(gm, /secret.*Perception/i);
  assert.match(gm, /poll /);
  assert.equal(gm.match(/^## \d\./gm)?.length, 4);
  for (const [role, alignment] of [
    ["p1", "Lawful Good"],
    ["p2", "Chaotic Neutral"],
    ["p3", "Neutral Good"],
  ] as const) {
    const player = briefs.get(role)!;
    assert.match(player, /level 3/);
    assert.match(player, /name .*before/i);
    assert.match(player, /wait.*Aid/i);
    assert.match(player, /vote /);
    assert.ok(player.includes(role + " · " + alignment));
    assert.ok(gm.includes(role + " · " + alignment));
    assert.doesNotMatch(
      player,
      /Private GM|Verrin|Influence challenge|The rising cage/,
    );
    for (const name of alignments)
      assert.equal(player.includes(alignmentCues[name]), name === alignment);
  }
});

test("Driftbell keeps the two-player default and accepts explicit assignments across the matrix", () => {
  const original = tableBriefs({});
  assert.deepEqual([...original.keys()], ["dm", "p1", "p2"]);
  assert.match(original.get("p1")!, /last low tide/);
  const all = tableBriefs({
    PLAYERS: "9",
    ALIGNMENTS: alignments.join(", ").toLowerCase(),
  });
  alignments.forEach((name, index) => {
    assert.ok(all.get("p" + (index + 1))!.includes(alignmentCues[name]));
  });
  assert.throws(() => tableBriefs({ PLAYERS: "0" }), /PLAYERS/);
  assert.throws(() => tableBriefs({ CHAPTER: "typo" }), /CHAPTER/);
  assert.throws(() => tableBriefs({ ALIGNMENTS: "Lawful Good" }), /per player/);
  assert.throws(
    () => tableBriefs({ ALIGNMENTS: "Lawful Good,unknown" }),
    /Expected/,
  );
});

test("issue labels separate UX, rules, product bugs and controller problems while keeping plain notes", () => {
  assert.deepEqual(
    ["UX unclear", "rule check", "BUG duplicate", "TOOL stale", "Debrief"].map(
      issueCategory,
    ),
    ["UX", "RULE", "BUG", "TOOL", "OTHER"],
  );
});
