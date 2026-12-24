import { lookupRules, localRulesFile } from "../packages/ai/rules.ts";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";

const file = localRulesFile();
if (!file)
  throw Error("Build the private library before testing its coverage.");
const inventory = JSON.parse(
  readFileSync(join(dirname(file), "inventory.json"), "utf8"),
);
if (
  inventory.checksum !==
  createHash("sha256").update(readFileSync(file)).digest("hex")
)
  throw Error("Library digest differs from inventory.");
console.log(
  Object.keys(inventory.books).length +
    " source sections · " +
    inventory.headings +
    " linked headings · " +
    inventory.sections +
    " total sections · " +
    inventory.empty.length +
    " without standalone text",
);
const cases = [
  ["What is the DC for Aid?", "Actions.aspx?ID=2292"],
  ["How does Cooperative Nature affect Aid?", "Feats.aspx?ID=4475"],
  ["Disarm Athletics", "Actions.aspx?ID=2383"],
  ["Do I need a free hand for Disarm?", "Actions.aspx?ID=2383"],
  ["Disarm weapon trait", "Traits.aspx?ID=577"],
  ["What are the rules for Hunted Shot?", "Feats.aspx?ID=4861"],
  ["How much rope is in my adventurer’s pack?", 2143],
  ["What if initiative is tied?", 2423],
  ["What XP does a moderate accomplishment grant?", 2648],
  ["Does the encounter budget change XP for two players?", 2716],
  ["How many actions do I have per turn?", 2268],
  ["What is my multiple attack penalty with an agile weapon?", 2289],
  ["What is the AC bonus for lesser cover?", 2372],
  ["What happens when I die?", 2329],
  ["What is a basic Reflex save?", 2297],
  ["How much do I heal after a night's rest?", 2443],
  ["How much damage do I take from falling?", 2352],
  ["When can I use Hero Points?", 2333],
  ["How do I counteract a spell?", 2250],
  ["How do recovery checks work?", 2326],
  ["How do I level up?", 2065],
  ["How does affliction progression work?", 2389],
  ["How does concealed work?", 2419],
  ["How do I build creatures?", 2874],
  ["How does the victory point subsystem work?", 3028],
  ["How do I cast spells from a staff?", 3212],
  ["How do I cast spells from a wand?", 3219],
  ["How do I level up my kingdom?", 1758],
  ["How does a mythic character handle death and dying?", 3328],
];
let first = 0,
  retrieved = 0;
for (const [q, want] of cases) {
  const { refs, passages } = await lookupRules({ question: q });
  if (
    passages !== inventory.passages ||
    refs.some((r) => r.edition === "Legacy")
  )
    throw Error("Library count or edition mismatch");
  const path = typeof want === "number" ? "Rules.aspx?ID=" + want : want;
  const rank =
    refs.findIndex((r) => r.url.split("&")[0].endsWith("/" + path)) + 1;
  if (rank === 1) first++;
  if (rank) retrieved++;
  if (rank !== 1)
    console.log(rank || "miss", q, "=>", refs.map((r) => r.title).join(" / "));
}
const old = await lookupRules({ question: "initiative", edition: "legacy" });
if (!old.refs.length || old.refs.some((r) => r.edition !== "Legacy"))
  throw Error("Legacy filter failed");
console.log(
  first +
    "/" +
    cases.length +
    " expected citation first · " +
    retrieved +
    "/" +
    cases.length +
    " in top five",
);
if (retrieved < cases.length) process.exitCode = 1;
