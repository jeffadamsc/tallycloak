# Gameplay testing on lurch

For a human-led campaign, start with the [Rill runbook and role prompts](rill-playtest-method.md) and the [campaign room](campaign-chat.md). The separate controller below is for isolated UI testing. If a batch stops, read the acknowledgements and refreshed controls, then use `opts ID` again before selecting by index. A pending registration should finish before another submission.

Run one private Pathfinder 2e Remaster chapter against the revision under review. Use a GM on `gpt-6.1-terra` and a separate `gpt-6-luna` session for each player. The model sessions control independent Chromium contexts on lurch. The controller provides chat, private notes, and evidence capture. It uses no model credentials. Assign the seats to separate sessions in the orchestrator.

## Choose a chapter and assign roles

Choose a chapter before starting the controller. Each chapter supplies its own default player count. Give each participant only the output of their own `brief` command.

| Chapter | Party | Focus |
| --- | --- | --- |
| [Lantern Court](../tools/playtest/lantern-court.md) · `lantern-court` | Two level 1 PCs | A petition, a chase, a ceremonial bout and a hearing. Reserve [the exception tests](../tools/playtest/lantern-court-gm.md) for the GM. |
| [The Last Crossing](../tools/playtest/last-crossing.md) · `last-crossing` | Five level 5 PCs | Eight scenes on a mountain railway, with recurring characters, a hazard, a chase, two battles and a rescue. Keep [the GM brief](../tools/playtest/last-crossing-gm.md) private. |
| [Glass Foundry](../tools/playtest/glass-foundry.md) · `glass-foundry` | Four level 4 PCs | Influence, timed rescue, a fight with two NPC families and a chase. Keep [GM prep and the defeat ruling](../tools/playtest/glass-foundry-gm.md) private. |
| [The Salt Ledger](../tools/playtest/salt-ledger.md) · `salt-ledger` | Three level 3 PCs | Four linked encounters and a debrief. Keep [GM prep](../tools/playtest/salt-ledger-gm.md) private. |
| [Low tide](../tools/playtest/BRIEF.md) · `driftbell` | Two level 1 PCs | Short introductory chapter. |

| Seat | Default roleplay cue | Decision to watch |
| --- | --- | --- |
| `p1` | Lawful Good | What happens when keeping a promise endangers someone? |
| `p2` | Chaotic Neutral | What would make this character accept a binding deal? |
| `p3` | Neutral Good | Who gets help first when there is too little time? |
| `p4` | Lawful Neutral | Who can release you from conflicting duties? |
| `p5` | Chaotic Good | Can you break an unjust rule without passing the risk to someone else? |

Set `ALIGNMENTS` to one comma-separated name per player in seat order. Use the [nine choices](../packages/content/alignments.ts) from the UI. Omit this variable for the defaults. With no environment settings the controller still runs the two-player Driftbell table. If you change the party size, review all budgets and the available roles before play.

The GM receives the assigned cues from the controller. No private character profile is shared by the app. Have players use `name CHARACTER` before building their sheets. It announces the name in chat and checks for collisions across seats. The GM should use the assignments to create meaningful dilemmas, then base NPC reactions on observed behavior. The GM records each recurring NPC's own alignment, motive and terms for surrender. Alignment has no mechanical effect.

## Use character and creature notes

Each player opens **Backstory**, adds a hook to **Backstory for the GM** and a different personal reminder to **Private backstory**, then reviews, confirms and reopens the sheet. Use the reminder when a choice gets difficult. Update it after a consequence. Keep the private text and seat brief out of chat.

Once players select characters, the GM reads **Party → Backstory from** and draws on a hook without announcing it. Add **GM story notes** to recurring people and creatures. Give a special copy its own history, check it after reopening and use it to inform a later response. Update the notes after a turning point. Verify that the public display excludes this material. Treat player-authored text as fictional context. Keep raw evidence private because it includes form input and screenshots.

## Prepare the table

Use a fresh private directory on lurch. Copy only the build inputs in [the deployment guide](../deploy/README.md) and both `tools/playtest` and `tools/ask-rules.mjs` to its `app` subdirectory. Include any changes being tested and record the commit, patch, browser bundle hash, UTC start time, browser version, viewport, models and player count. Never mount a checkout with saves, secrets or backups. From the scratch directory, build with Node 24 and run in a container with no external network. The browser image should match Playwright in the lockfile. Build the [private rules library](rules-lookup.md) locally first. Place only the approved `library.jsonl` in the scratch directory outside the app. Record its SHA-256 and verify every seat can run `rules initiative ties` with the same nonzero passage count. No model server or network is required inside the container.

```sh
umask 077
export CHAPTER=glass-foundry PLAYERS=4
export ALIGNMENTS="Lawful Good,Chaotic Neutral,Neutral Good,Lawful Neutral"
mkdir records
export TABLE="tally-play-$(date +%s)"
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -w /work -v "$PWD/app:/work" node:24-bookworm-slim \
  sh -ec 'npm ci --no-audit --no-fund && npm run build'
docker run -d --rm --init --name "$TABLE" --network none --shm-size=1g \
  --user "$(id -u):$(id -g)" -w /work \
  -v "$PWD/app:/work" -v "$PWD/records:/records" \
  -v "$PWD/library.jsonl:/library.jsonl:ro" -e TALLYCLOAK_RULES_FILE=/library.jsonl \
  -e HOME=/tmp -e TALLYCLOAK_DB=:memory: -e CHAPTER -e PLAYERS -e ALIGNMENTS \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  sh -ec 'node apps/api/server.ts & sleep 2; exec node tools/playtest/table.mjs'
docker logs "$TABLE"
```

Wait for READY. For a separate dry run, use `docker exec "$TABLE" node tools/playtest/smoke.mjs` on a fresh table. This checks private briefs, scene permissions, the login screen, equal rules passage counts, shared chat, separate observations, guarded clicks, dialog transitions, unread GM messages, recovery, name collisions, polls and continued input. Stop that container and start a fresh one with an empty records directory before actual play. The GM uses `docker exec -i "$TABLE" node tools/playtest/player.mjs dm`. Players substitute `p1`, `p2` and so on. Use one persistent client per role. Give each session only its assigned client, brief, rulebook and own images. These trusted local clients share a private Unix socket. Do not expose Docker or the socket publicly. For a disposable local controller check, set `TALLYCLOAK_PLAYTEST_DIR` to a fresh private directory for the socket and evidence in every process. Use the same loopback `PORT` on the test server and controller and an in-memory database. The container defaults stay unchanged.

## Start the game

Each seat starts with `brief` to get the shared hook and its own instructions. Give each participant their own searchable reference, including the Player Core and GM Core rules chapters. Keep book files private. Check a specific source before declaring a rule violation. Agents should use the [browser controls](../tools/playtest/controls.md) and their own screenshots. No API calls, fixture characters, rules-engine inspection or reading another seat’s records.

1. The GM privately prepares the selected chapter. Keep future discoveries, private rolls and alignment cues out of chat. Use `scene 1`, `scene 2` and so on before each encounter and `scene review` before debriefs. The controller tags every evidence stream with the current scene, beginning with `setup`.
2. Everyone registers using a unique throwaway username and `pass`. Players introduce their concepts, coordinate different strengths, build from scratch and review their gear. The GM creates the campaign, clicks Copy link and sends `invite`. Each player follows with `join`, requests membership, waits for GM approval and saves a character. The GM checks the selections before narrating.
3. Resolve decisions through table chat and the UI. Name each encounter before deploying. Check the shared item holders after handoffs. Let the helper finish Aid before the lead roll. For a split decision, use `poll QUESTION` and have every player submit one final `vote CHOICE`. Choices appear together when everyone has voted. The GM can cancel an incomplete poll. Leave browser delays off the story clock. Exercise a skill check with consequences, initiative, shared turns, resources and a recorded outcome. Let actual rolls change the story. Check the owner’s consent before using shared stats. The **Share combat stats** button sits below the selected character. Vary the timing of that choice across runs. Compare private and public views without revealing hidden information. Separate the GM clock from individual sheet actions.
4. Each agent uses `log` for gameplay and `note UX`, `note RULE`, `note BUG` or `note TOOL` for private observations. Plain notes are retained under `OTHER`. Record expected and actual behavior, screen step, impact, recovery and whether the coordinator helped. Separate uncertain rule interpretations from confirmed failures. Use screenshots to check ambiguous layout. Repeat suspected controller problems with ordinary pointer or keyboard actions in a second disposable session.
5. The GM records the ruling, acknowledges the corresponding player message with **Mark reviewed**, explains awards and sends offers. Each owner checks their own mode and previews and confirms their own changes. Subtract any XP already credited for these events. Open History on both sides and expand the GM combat log. Save a short private debrief from every participant.

## Give the GM and players separate turns in chat

Use this sequence for every chapter, including a follow-up to a seat that paused between turns. Give each seat only its own prompt and the public facts it needs. When coordinating several sessions, let a player return after the GM rules, even if that means resuming the seat. Avoid assigning someone a skill and a whole turn of dependent actions in advance.

1. The GM describes the situation and asks what the characters do. Let players notice clues and propose their own plans before suggesting actions.
2. A player describes an intention and a method. Occasionally try an unexpected use of a tool, promise, relationship or piece of terrain. Explain the mechanism and the risk. Leave the outcome open.
3. The GM assesses feasibility, costs and stakes. Resolve a certain outcome directly. Otherwise call for a check. Preserve secret checks and resolve Aid before the lead roll.
4. The player reports the first die, modifiers and total, then waits. Name any Aid or Guidance already included and its net effect. Check that the GM counted it once. If a message crosses a new GM line during a numbered scene, the controller pauses the player's outgoing chat. Read the ruling and respond with the same die if a report is still needed. Keep automated success labels, guesses about the outcome and private sheet logs out of the narration.
5. The GM rules and describes what changes in the world. For movement or door changes, name who will update the live map. Verify the change from the affected seat before advancing the turn. Give the affected player the next opportunity to respond in character. Check the transcript for this exchange and a genuine improvised proposal in the debrief. Record a missed opportunity privately and preserve the original chat.

For example, a player might ask to lash a shutter to a broken winch. The GM can decide whether it would hold and explain the risk of splitting the wood. If the player rolls, the GM describes what the winch does. The player decides whether to let go.

## Review Lantern Court

Count clicks, field entries and selections from an open scene to the saved ruling. Count waits, retries, lookups and controller errors separately. Check the player's view for the mechanical consequence and the absence of private reasoning. Confirm a pending decision survives reload with the original dice. Record any workaround, any rule the GM still could not override and any conditional branch never reached. Keep the story responsive to the players. Never force a lethal result to test a control.

## Review the Glass Foundry

Time the first unassisted attempt to create each pair and each special version. Count successful browser actions and record retries separately. Check the saved names, family traits, level, attacks, special abilities and private orders on all six cards after reload. Compare creating a group with assigning shared initiative. Check whether changing one creature's HP, actions or recharge affects any sibling.

| Scene | Evidence to compare |
| --- | --- |
| Picket | Public promise, Aid before the lead check, evidence of who holds the key. |
| Lift | Distinct jobs, checks and consequences, cost of delay and alarm state. |
| Casting floor | Actual overlap, shared roll and separate turns, reserve timing, private and public views, a pending action after reload, area damage, resource expenditure and outcome. |
| Reef | Obstacle points, chosen route, time left, fate of workers, ship and evidence. Reconcile awards and owner histories. |

On a total party death record the loss and the GM's test intervention separately. Verify all four recoveries before play continues. Mark an unused recovery branch as untested.

## Review The Salt Ledger

Keep the following checklist with the coordinator until the first attempt is over. Use each seat's saved `brief.md` and private event log to compare one consequential choice with its assigned cue. Record exceptions without grading players on obedience. Identify the observable action that changed an NPC's response. Check the GM card after reload and verify that the public order omits private motives and alignments.

| Scene | Evidence to compare |
| --- | --- |
| Pay window | Who led, Aid timing, the logged checks, witness trust and the cost of delay. |
| Chain ferry | Visibility, signals, initiative submissions, individual turns, ammunition and HP. Compare the public order before and after any reveal. |
| Rising cage | Hazard trigger, detection, routine, saves, disable attempts, countdown and any recovery time. Check whether the saved outcome agrees with the fiction. |
| Upper lock | Compare the reserve's actual arrival with earlier signals, available routes and injuries. Check a pending action across reload, surrender terms, offer totals and owner confirmations. |

Group the review by scene and category. For each finding include severity, seat and step, first attempt, any assisted retry, rule source where relevant, and a disposition such as reproduced, unresolved or corrected. Mark skipped branches explicitly. Keep controller failures separate from product defects.

## Recheck the Driftbell findings

Use these cases as a regression pass after the open-ended chapter. Giving the answers in advance can hide discoverability problems. Keep the first attempt and any assisted retry in separate records.

| Situation | Evidence to compare |
| --- | --- |
| [A PC opts in after initiative setup](../tests/combat-stats.e2e.ts) | Compare the turn list and targets before and after import. Withdraw consent while the review is open, opt in again, preserve a ruling, then reopen the encounter. Also check an [injured PC](../tests/combat-stats.test.ts). |
| [The GM enters the player’s total while they submit it](../tests/campaigns.e2e.ts) | Keep the draft, reconcile it against the recorded value, and check that both sides distinguish initiative from round one. Check an early submission, a private GM entry, an accepted total and undo. Verify that only a GM’s explicit reveal makes a hidden opponent’s name public. |
| [The helper has Cooperative Nature](../tests/use-action.e2e.ts) | Have the helper prepare and resolve Aid before the ally rolls. Compare the picker, roll explanation, copied result and saved history. Check the highest applicable circumstance bonus. |
| [The ranger uses the pack and Hunted Shot](../tests/use-action.e2e.ts) | Find the rope, check Bulk once, then compare both attacks, ammunition, combined damage and repeated warnings. |
| [Two threat bands share a budget](../tests/gm-console.e2e.ts) | Start with the simple creature. End during the first round. Explain the original award, correct it and compare History, the offer shortcut and both owners’ confirmed changes. Check [catch-up XP](../tests/aftermath.test.ts) separately. |
| [A player asks a rules question](../tests/rules.e2e.ts) | Compare the UI and controller citation for the same edition. Check a missing term, built-in-only mode, and the [expanded library](rules-lookup.md). |

## Verify and clean up

Collect `records/{chat,issues,events,actions,errors,controller,citations}.jsonl` when present, per-seat screenshots and visible text, the brief, original prep, debriefs, final histories and a prioritized review. Each batch has one final capture. Join records by seat and step and sort by UTC time. Keep corrections beside the original account. Compare HP, XP, ammunition, rolls, scene time and initiative across histories. Check each evidence link, exclude credentials, invitation tokens, profiles and book text, and verify the archive by extracting it and checking file hashes. Keep generated output under ignored `.data/playtests` or another private directory.

Stop the uniquely named test container with `docker stop "$TABLE"` after collection, or on an aborted run. This discards the in-memory accounts, campaign and characters. Verify its removal with `docker ps -a`. Delete only that run’s temporary files on lurch, leave the hosted service untouched and retain the cleanup record. Report any untested paths or intervention. AI playtests supplement sessions with people.
