// Run against a throwaway table before collecting evidence for a playtest.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const run = (seat, command) =>
  execFileSync(process.execPath, ["tools/playtest/player.mjs", seat], {
    input: command + "\n",
    encoding: "utf8",
    timeout: 15000,
  });
const count = Number(process.env.PLAYERS ?? 2);
const roles = ["dm", ...Array.from({ length: count }, (_, i) => "p" + (i + 1))];
for (const role of roles) {
  const reply = run(
    role,
    "look\nrules initiative ties\nsay Ready " +
      role +
      "\nnote PRIVATE " +
      role +
      "\nlog CHECK " +
      role,
  );
  assert.match(reply, /Create account/);
  assert.match(reply, /Rules.aspx\?ID=2423/);
  assert.match(reply, /[1-9]\d* imported passages/);
}
for (const role of roles) {
  const chat = run(role, "chat");
  for (const name of roles) assert.ok(chat.includes("Ready " + name));
  assert.doesNotMatch(chat, /PRIVATE|CHECK|passages/);
}
for (const stream of ["chat", "issues", "events", "citations"]) {
  const lines = readFileSync("/records/" + stream + ".jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.deepEqual(
    lines.map((l) => l.role),
    roles,
  );
}
console.log(
  "Isolated seats, rules, shared chat, private notes and separate citation records passed for " +
    roles.join(", "),
);
