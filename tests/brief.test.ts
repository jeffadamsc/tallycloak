import assert from "node:assert/strict";
import { test } from "node:test";
import { alignments, alignmentCues } from "../packages/content/alignments.ts";
import { tableBriefs, issueCategory } from "../tools/playtest/brief.ts";

test("each chapter puts the GM's ruling between a player's roll and reaction and invites improvised plans", () => {
  for (const chapter of [
    "driftbell",
    "salt-ledger",
    "glass-foundry",
    "last-crossing",
    "lantern-court",
  ]) {
    const briefs = tableBriefs({ CHAPTER: chapter });
    const gm = briefs.get("dm")!;
    assert.match(gm, /Ask an open question/);
    assert.match(gm, /Before calling for a roll/);
    assert.match(gm, /After each roll.*narrate.*consequence/);
    assert.match(gm, /pause for the player to react in character/i);
    assert.match(gm, /unconventional approach/);
    assert.match(gm, /Mark reviewed/);
    assert.match(gm, /who will move each token/);
    assert.match(gm, /before asking players to submit initiative/);
    for (const [seat, brief] of briefs) {
      if (seat === "dm") continue;
      assert.match(brief, /intent.*method.*wait for the GM/i);
      assert.match(brief, /report only the die, modifiers and total/i);
      assert.match(brief, /Leave success, failure and consequences to the GM/);
      assert.match(brief, /After the GM narrates.*react in character/);
      assert.match(brief, /occasionally propose.*unexpected/i);
      assert.match(brief, /Situational adjustment/);
      assert.match(brief, /Shared adjustment label/);
      assert.match(brief, /Message not sent/);
    }
  }
});

test("The Last Crossing gives five players their own cues and reserves eight scenes and recovery for the GM", () => {
  const briefs = tableBriefs({ CHAPTER: "last-crossing" });
  assert.deepEqual([...briefs.keys()], ["dm", "p1", "p2", "p3", "p4", "p5"]);
  const gm = briefs.get("dm")!;
  assert.equal(gm.match(/^## \d\./gm)?.length, 8);
  assert.match(gm, /revive all five/);
  for (const [role, brief] of briefs) {
    if (role === "dm") continue;
    assert.match(brief, /level 5/);
    assert.match(brief, /Player count · 5/);
    assert.match(brief, /Private backstory/);
    assert.deepEqual(brief.match(/^p\d+ · /gm), [role + " · "]);
    assert.doesNotMatch(
      brief,
      /Brasswing|hidden siding|Sergeant Slate|revive all five|Private GM brief/,
    );
  }
});

test("Glass Foundry seats four and keeps variants, reinforcements and the wipe ruling with the GM", () => {
  const briefs = tableBriefs({ CHAPTER: "glass-foundry" });
  assert.deepEqual([...briefs.keys()], ["dm", "p1", "p2", "p3", "p4"]);
  const gm = briefs.get("dm")!;
  assert.match(gm, /120 XP/);
  assert.match(gm, /GM story notes/);
  assert.match(gm, /Backstory from/);
  assert.match(gm, /revive all four/i);
  assert.equal(gm.match(/^## \d\./gm)?.length, 4);
  for (const [seat, brief] of briefs) {
    if (seat === "dm") continue;
    assert.match(brief, /level 4/);
    assert.match(brief, /Backstory for the GM/);
    assert.match(brief, /Private backstory/);
    assert.doesNotMatch(brief, /GM story notes/);
    assert.match(brief, /Player count · 4/);
    const cue = brief.split("## Your private role\n\n")[1].split("\n\n")[0];
    assert.ok(cue.startsWith(seat + " · ") && gm.includes(cue));
    assert.doesNotMatch(brief, /Private GM|Emberjaw|round two|revive|120 XP/i);
    assert.equal(brief.match(/^p\d+ · /gm)?.length, 1);
  }
});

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

test("Lantern Court gives only the GM the override exercises", () => {
  const table = tableBriefs({ CHAPTER: "lantern-court" });
  assert.deepEqual([...table.keys()], ["dm", "p1", "p2"]);
  assert.match(table.get("dm")!, /Leave at 1 HP/);
  for (const role of ["p1", "p2"]) {
    assert.match(table.get(role)!, /Lantern Court/);
    assert.doesNotMatch(
      table.get(role)!,
      /Leave at 1 HP|Pass obstacle|private ruling/,
    );
  }
});
