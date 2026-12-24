import { readFileSync } from "node:fs";
import {
  alignments,
  alignmentCues,
  type Alignment,
} from "../../packages/content/alignments.ts";

const defaults: Alignment[] = [
  "Lawful Good",
  "Chaotic Neutral",
  "Neutral Good",
  "Lawful Neutral",
  "Chaotic Good",
  "True Neutral",
];

// Give the GM the same dilemmas as the players, without scripting a response.
const pressure: Record<Alignment, string> = {
  "Lawful Good":
    "Whose protection would justify breaking your word? How would you make it right?",
  "Neutral Good":
    "If you cannot save everyone, who goes first and what help can you recruit?",
  "Chaotic Good":
    "Can you break an unjust rule without shifting the risk to a bystander?",
  "Lawful Neutral":
    "Who can release you from a duty when your orders conflict?",
  "True Neutral":
    "What new evidence would make staying out of the dispute more costly than taking a side?",
  "Chaotic Neutral": "What freedom would you trade for an ally’s safe return?",
  "Lawful Evil":
    "Which concession would you make to keep your authority intact?",
  "Neutral Evil":
    "At what price does honoring a bargain become worth more than walking away?",
  "Chaotic Evil":
    "What credible threat or immediate reward would make you back down?",
};

function parseAlignment(input: string) {
  const name = alignments.find(
    (a) => a.toLowerCase() === input.trim().toLowerCase(),
  );
  if (!name) throw Error("Expected one of " + alignments.join(", "));
  return name;
}

function assignment(role: string, name: Alignment) {
  return (
    role + " · " + name + " — " + alignmentCues[name] + " " + pressure[name]
  );
}

const player = `Introduce yourself with name CHARACTER before building a new character in the guided UI. Agree on different strengths in chat. Mark your assigned alignment in Character details. Check it after reopening the sheet.

Wait for the final Aid result before rolling as the lead. Check the applicable bonus once. Keep the first die unless a rule or explicit GM correction allows a replacement. Check that the GM received your decisions. Use vote CHOICE for a final poll. At the end, check your own sheet mode and preview any XP balance before accepting.

Privately choose a promise, a line you won't cross and a reason to stay with this group. When the stakes change, use both your attitude to authority and whose welfare you put first. Make a concrete offer or objection and leave room to compromise. Use log to record a choice that cost you something and any exception to your usual approach. Never use the assignment as permission to sabotage another player.`;

const gm = `Use these assignments for prep. Give different approaches a fair chance. Put a duty, a personal interest and someone at risk in tension. NPCs can react only to what they witness or learn in play. Never announce a private assignment or infer one from a class.

Name each encounter in the app before deployment. Settle Aid before the lead roll. For secret checks such as Perception to detect a hazard, use only modifiers made available with consent. Agree and log a table ruling if a secret check is impractical. Keep browser delays off the story clock. For a split decision, use poll QUESTION and wait for all final votes before ruling.

Use the same matrix for recurring NPCs. Mark NPC alignment on each GM card and add a motive, opening position and surrender or bargaining threshold. Before a concession, pursuit or retreat, check the NPC's priorities and the party's past actions. Log what the NPC observed and why their response changed or held. Leave creatures without moral agency unmarked.`;

const evidence = `Play through your own browser and table chat only. Alignment guides choices and gives no mechanical bonuses or penalties. Keep feedback private. Use log for decisions, rolls and consequences. Use note UX, note RULE, note BUG or note TOOL with expected and actual behavior, impact, recovery and any help. Check rules with citations before calling a failure. End with a private debrief, including anything you could not test.`;

export function tableBriefs({
  CHAPTER = "driftbell",
  PLAYERS,
  ALIGNMENTS,
}: NodeJS.ProcessEnv) {
  if (CHAPTER !== "driftbell" && CHAPTER !== "salt-ledger")
    throw Error("CHAPTER must be driftbell or salt-ledger");
  const ledger = CHAPTER === "salt-ledger";
  const count = Number(PLAYERS ?? (ledger ? 3 : 2));
  if (!Number.isSafeInteger(count) || count < 1)
    throw Error("PLAYERS must be a positive integer");
  const choices = ALIGNMENTS?.split(",").map(parseAlignment);
  if (choices && choices.length !== count)
    throw Error("Set one ALIGNMENTS entry per player in seat order");
  const seats = Array.from({ length: count }, (_, i) => {
    const role = "p" + (i + 1);
    return {
      role,
      cue: assignment(role, choices?.[i] ?? defaults[i % defaults.length]),
    };
  });
  const shared =
    readFileSync(
      new URL(ledger ? "salt-ledger.md" : "BRIEF.md", import.meta.url),
      "utf8",
    ).trim() +
    "\n\nPlayer count · " +
    count;
  const prep = ledger
    ? readFileSync(new URL("salt-ledger-gm.md", import.meta.url), "utf8").trim()
    : "Prepare two scenes with a consequential check, a small creature encounter, a peaceful alternative and a conclusion.";
  const briefs = new Map<string, string>();
  briefs.set(
    "dm",
    [
      shared,
      "## Private GM brief",
      seats.map((s) => s.cue).join("\n\n"),
      gm,
      prep,
      evidence,
    ].join("\n\n"),
  );
  for (const { role, cue } of seats)
    briefs.set(
      role,
      [shared, "## Your private role", cue, player, evidence].join("\n\n"),
    );
  return briefs;
}

export function issueCategory(text: string) {
  return /^(UX|RULE|BUG|TOOL)\b/i.exec(text)?.[1].toUpperCase() ?? "OTHER";
}
