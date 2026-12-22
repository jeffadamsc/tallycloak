import { readFileSync } from "node:fs";
import { validateBackup } from "../packages/storage/store.ts";
import { readBuild } from "../packages/importers/pathbuilder.ts";
import { compareBuild } from "../packages/domain/compare.ts";
const [local, exported] = process.argv.slice(2);
if (!local || !exported)
  throw new Error(
    "Use npm run compare -- tallycloak-backup.json pathbuilder.json",
  );
const data = validateBackup(JSON.parse(readFileSync(local, "utf8")));
const report = readBuild(readFileSync(exported, "utf8"));
const rows = compareBuild(data.events.at(-1).state, report);
const different = rows.filter((x) => x.changed);
if (different.length)
  console.table(
    different.map(({ field, current, incoming, estimated }) => ({
      field,
      current,
      incoming,
      estimated,
    })),
  );
console.log(
  rows.length,
  "comparable fields ·",
  different.length,
  "differences ·",
  report.unknown.length,
  "unmapped keys",
);
for (const warning of report.warnings) console.warn(warning);
console.log(
  "Only values supported by the export adapter are compared. A match does not certify the build.",
);
if (different.length) process.exitCode = 1;
