import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ancestries, classes } from "../packages/content/creation.ts";
import { featureActions } from "../packages/content/guidance.ts";
import { conditions } from "../packages/content/play.ts";
import { actionList } from "../packages/domain/play.ts";
import { sample } from "../packages/test-fixtures/sample.ts";
import { repertoire } from "./imperial-sorcerer.ts";

// Keep scenario numbers usable in old reviews. Add new IDs after the last
// one in the series, even if the table is grouped by topic.
function cards(file: string, prefix: string, fields: number) {
  const content = readFileSync(
    new URL("../docs/" + file + "-ux.md", import.meta.url),
    "utf8",
  );
  const rows = content
    .split("\n")
    .filter(
      (line) =>
        line.startsWith("| " + prefix) && /^\| [A-Z]?\d{2,} \|/.test(line),
    )
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((x) => x.trim()),
    );
  const ids = new Set(rows.map((row) => row[0]));
  assert.equal(ids.size, rows.length, file + " contains duplicate IDs");
  for (const [i, row] of rows.entries()) {
    const id = prefix + String(i + 1).padStart(2, "0");
    assert.ok(ids.has(id), "Missing " + id);
    assert.equal(row.length, fields, row[0]);
    assert.ok(row.every(Boolean), "Incomplete " + row[0]);
  }
  return rows.map((row) => row[1]).sort();
}

test("The original creation briefs and the extended play challenges stay available", () => {
  assert.equal(cards("character-creation", "", 3).length, 48);
  assert.ok(cards("conditions", "E", 3).length >= 16);
  assert.ok(cards("imperial-sorcerer", "S", 3).length >= 24);
});

test("Each class and ancestry has an individual player challenge", () => {
  assert.deepEqual(
    cards("class-ancestry", "C", 8),
    Object.keys(classes).sort(),
  );
  assert.deepEqual(
    cards("class-ancestry", "A", 4),
    Object.keys(ancestries).sort(),
  );
});

test("Each shared action, condition and Imperial spell has a player challenge", () => {
  const actions = actionList(sample).filter((a) => !featureActions.has(a.name));
  assert.deepEqual(cards("actions", "X", 4), actions.map((a) => a.name).sort());
  assert.deepEqual(cards("conditions", "K", 4), [...conditions.keys()].sort());
  assert.deepEqual(
    cards("imperial-sorcerer", "P", 4),
    [...repertoire.flat(), "Ancestral Memories"].sort(),
  );
});
