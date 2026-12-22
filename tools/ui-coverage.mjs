import { SourceMap } from "node:module";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pages, panels } from "../apps/web/navigation.ts";
const root = process.argv[2] ?? "test-results";
const reports = readdirSync(root, { recursive: true })
  .filter((x) => x.endsWith("/visited.json"))
  .map((x) => JSON.parse(readFileSync(join(root, x), "utf8")));
for (const project of ["desktop", "phone"]) {
  const runs = reports.filter((x) => x.project === project);
  for (const [kind, expected] of Object.entries({ pages, panels })) {
    const found = new Set(runs.flatMap((x) => x[kind]));
    const missing = expected.filter((name) => !found.has(name));
    console.log(
      project,
      kind,
      expected.length - missing.length + "/" + expected.length,
      missing.length ? "Missing " + missing.join(", ") : "reached",
    );
    if (missing.length) process.exitCode = 1;
  }
}

// Translate executed production code to the original web sources. Lines with
// no mappings (types, comments, whitespace) are outside this denominator.
const code = readFileSync("dist/main.js", "utf8");
const bundle = createHash("sha256").update(code).digest("hex");
const hits = new Uint8Array(code.length);
for (const report of reports) {
  if (report.bundle !== bundle)
    throw Error("Bundle changed. Rerun the full browser suite.");
  for (const [start, end] of report.executed) hits.fill(1, start, end);
}
const map = new SourceMap(JSON.parse(readFileSync("dist/main.js.map", "utf8")));
const byFile = new Map();
let row = 0,
  col = 0;
for (let i = 0; i < code.length; i++, col++) {
  if (code[i] === "\n") {
    row++;
    col = -1;
    continue;
  }
  const entry = map.findEntry(row, col);
  if (
    entry.generatedColumn !== col ||
    entry.generatedLine !== row ||
    !entry.originalSource?.includes("apps/web/")
  )
    continue;
  const key = entry.originalSource.split("/").at(-1);
  if (!byFile.has(key)) byFile.set(key, new Map());
  const lines = byFile.get(key);
  lines.set(entry.originalLine, !!hits[i] || !!lines.get(entry.originalLine));
}
let total = 0,
  covered = 0;
const showMissing =
  process.env.TALLYCLOAK_MISSING ?? process.env.WAYFINDER_MISSING;
for (const [file, lines] of [...byFile].sort()) {
  const count = [...lines.values()].filter(Boolean).length;
  total += lines.size;
  covered += count;
  console.log(
    file,
    count + "/" + lines.size,
    ((100 * count) / lines.size).toFixed(2) + "%",
  );
  if (showMissing === file || showMissing === "all") {
    const missing = [...lines]
      .filter(([, hit]) => !hit)
      .map(([line]) => line + 1)
      .sort((a, b) => a - b);
    console.log("Unreached mapped lines", missing.join(", "));
  }
}
if (!total) throw Error("The bundle contains no web source mappings.");
console.log(
  "Mapped UI lines reached",
  covered + "/" + total,
  ((100 * covered) / total).toFixed(2) + "%",
);
