// Run against a throwaway table before collecting evidence for a playtest.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { tableBriefs } from "./brief.ts";
const root = process.env.TALLYCLOAK_PLAYTEST_DIR ?? "/records";
const run = (seat, command) =>
  execFileSync(process.execPath, ["tools/playtest/player.mjs", seat], {
    input: command + "\n",
    encoding: "utf8",
    timeout: 15000,
  });
const briefs = tableBriefs(process.env);
const roles = [...briefs.keys()];
assert.match(run("dm", "scene 1"), /Recording scene 1/);
assert.match(run("p1", "scene 2"), /Unknown command/);
const passageCounts = new Set();
for (const role of roles) {
  const brief = run(role, "brief dm");
  assert.ok(brief.includes(briefs.get(role)));
  if (role !== "dm") assert.doesNotMatch(brief, /Private GM brief|Verrin/);
  const reply = run(
    role,
    "look\nrules initiative ties\nsay Ready " +
      role +
      "\nnote UX PRIVATE " +
      role +
      "\nlog CHECK " +
      role,
  );
  assert.match(reply, /Create account/);
  assert.match(reply, /Rules.aspx\?ID=2423/);
  const count = reply.match(/([1-9]\d*) imported passages/);
  assert.ok(count);
  passageCounts.add(count[1]);
}
assert.equal(passageCounts.size, 1);
assert.match(run("dm", "look 123|Create account"), /Create account/);
for (const role of roles) {
  const chat = run(role, "chat");
  for (const name of roles) assert.ok(chat.includes("Ready " + name));
  assert.doesNotMatch(
    chat,
    /PRIVATE|CHECK|passages|private role|Private GM brief|Recording scene/,
  );
}
for (const stream of ["chat", "issues", "events", "citations"]) {
  const lines = readFileSync(root + "/" + stream + ".jsonl", "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.ok(lines.every((l) => l.scene === "1"));
  if (stream === "events") assert.equal(lines.shift().text, "Begin scene 1");
  if (stream === "issues") assert.ok(lines.every((l) => l.category === "UX"));
  assert.deepEqual(
    lines.map((l) => l.role),
    roles,
  );
}
assert.match(run("dm", "fill 4 Wrong field"), /not a text field/);
assert.match(run("dm", "opts 1"), /not a select/i);
assert.match(run("dm", "select 1 0"), /not a select/i);
assert.match(
  run("dm", "look;; click 4 Next turn"),
  /expected.*Next turn.*Create account/i,
);
assert.match(run("dm", "look;; click 4"), /specify.*label/i);
assert.match(run("dm", "click 4 Create account"), /Create account/);
assert.match(run("dm", "click 4"), /Screen changed/);
assert.match(run("dm", "home"), /New to Tallycloak/);
assert.match(run("p1", "name Mara Venn"), /Mara Venn/);
if (roles.includes("p2"))
  assert.match(run("p2", "name mara  venn"), /already.*p1/);
assert.match(run("p1", "poll Test"), /Unknown command/);
assert.match(run("dm", "poll Where next?"), /Where next/);
for (const role of roles.slice(1)) {
  const reply = run(role, "vote dock-" + role);
  if (role !== roles.at(-1)) {
    assert.doesNotMatch(reply, /dock-/);
    assert.doesNotMatch(run("dm", "chat"), /dock-/);
    assert.match(run(role, "vote pier"), /already voted/i);
  }
}
const closed = run("dm", "chat");
for (const role of roles.slice(1))
  assert.ok(closed.includes(role + " · dock-" + role));
assert.match(run("p1", "vote late"), /no open poll/i);
assert.match(run("dm", "poll Again?\npoll cancel"), /cancelled/i);
const line = "long ".repeat(100);
run("p1", "log " + line + "one\\\n" + line + "two\\\n" + line + "three");
const last = JSON.parse(
  readFileSync(root + "/events.jsonl", "utf8")
    .trim()
    .split("\n")
    .at(-1),
);
assert.equal(last.text, line + "one " + line + "two " + line + "three");
for (const [query, url] of [
  ["Disarm Athletics", "Actions.aspx?ID=2383"],
  ["Disarm weapon trait", "Traits.aspx?ID=577"],
]) {
  const first = run("p1", "rules " + query).split("[2]")[0];
  assert.ok(first.includes(url), first);
}
run("dm", "say The bell sounds.");
const pause = run("p1", "say Before the bell");
assert.match(pause, /Message not sent/);
assert.match(pause, /The bell sounds/);
assert.doesNotMatch(run("dm", "chat"), /Before the bell/);
run("p1", "say I heard it.");
assert.match(run("dm", "chat"), /I heard it/);

const control = (screen, pattern) => {
  const match = screen.match(pattern);
  assert.ok(match, screen);
  return match[1];
};
function register(role, name) {
  const enter = control(run(role, "look"), /\[(\d+)\] Create account/);
  const form = run(role, `click ${enter} Create account`);
  const username = control(form, /Username \[(\d+)\]/);
  const password = control(form, /Password \[(\d+)\]/);
  const submit = control(form, /\[(\d+)\] Create account/);
  let roster = run(
    role,
    `fill ${username} ${name};; pass ${password};; click ${submit} Create account`,
  );
  for (
    let attempt = 0;
    attempt < 12 && !roster.includes("Create character");
    attempt++
  )
    roster = run(role, "look");
  assert.match(roster, /Create character/);
  return roster;
}
const roster = register("p1", "SmokePlayer");
const create = control(roster, /\[(\d+)\] Create character/);
const dialog = run(
  "p1",
  `click ${create} Create character;; fill ${create} Wrong screen`,
);
assert.match(dialog, /Screen changed/);
assert.match(dialog, /Character name/);
assert.doesNotMatch(dialog, /Wrong screen/);
const gm = register("dm", "SmokeGuide");
const maps = control(gm, /\[(\d+)\] Maps/);
const campaign = run("dm", `click ${maps} Maps`);
const title = control(campaign, /Campaign name\s*\[(\d+)\]/);
const save = control(campaign, /\[(\d+)\] Create campaign/);
const library = run(
  "dm",
  `fill ${title} Smoke;; click ${save} Create campaign`,
);
const add = control(library, /\[(\d+)\] New map/);
const editor = run("dm", `click ${add} New map`);
const fit = control(editor, /\[(\d+)\] Fit map\s*$/m);
assert.doesNotMatch(
  run("dm", `click ${fit} Fit map`),
  /Expected|Screen changed/,
);
assert.match(run("dm", "tile 0 4"), /outside the board/i);
const example = control(editor, /\[(\d+)\] Use example/);
const archive = run("dm", `click ${example} Use example`);
const store = control(archive, /\[(\d+)\] Save map/);
const saved = run("dm", `click ${store} Save map`);
const start = control(saved, /\[(\d+)\] Start map/);
run("dm", `click ${start} Start map`);
assert.match(run("dm", "tile 5 4"), /Blocked by Wall/);
console.log(
  "Private briefs, scenes, guarded clicks and chat, map tiles, categorized notes and citations (" +
    [...passageCounts][0] +
    " passages) passed for " +
    roles.join(", "),
);
