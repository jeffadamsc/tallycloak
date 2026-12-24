# Gameplay testing on lurch

Run one private Pathfinder 2e Remaster chapter against the revision under review. Use a GM on `gpt-6.1-terra` and a separate `gpt-6-luna` session for each player. The model sessions control independent Chromium contexts on lurch. The controller provides chat, private notes, and evidence capture. It uses no model credentials. Assign the seats to separate sessions in the orchestrator.

## Prepare the table

Use a fresh private directory on lurch. Copy only the build inputs in [the deployment guide](../deploy/README.md) and both `tools/playtest` and `tools/ask-rules.mjs` to its `app` subdirectory. Include any changes being tested and record the commit, patch, browser bundle hash, UTC start time, browser version, viewport, models and player count. Never mount a checkout with saves, secrets or backups. From the scratch directory, build with Node 24 and run in a container with no external network. The browser image should match Playwright in the lockfile. Build the [private rules library](rules-lookup.md) locally first. Place only the approved `library.jsonl` in the scratch directory outside the app. Record its SHA-256 and verify every seat can run `rules initiative ties` with the same nonzero passage count. No model server or network is required inside the container.

```sh
umask 077
export PLAYERS=2
mkdir records
export TABLE="tally-play-$(date +%s)"
docker run --rm --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -w /work -v "$PWD/app:/work" node:24-bookworm-slim \
  sh -ec 'npm ci --no-audit --no-fund && npm run build'
docker run -d --rm --init --name "$TABLE" --network none --shm-size=1g \
  --user "$(id -u):$(id -g)" -w /work \
  -v "$PWD/app:/work" -v "$PWD/records:/records" \
  -v "$PWD/library.jsonl:/library.jsonl:ro" -e TALLYCLOAK_RULES_FILE=/library.jsonl \
  -e HOME=/tmp -e TALLYCLOAK_DB=:memory: -e PLAYERS \
  mcr.microsoft.com/playwright:v1.66.0-noble \
  sh -ec 'node apps/api/server.ts & sleep 2; exec node tools/playtest/table.mjs'
docker logs "$TABLE"
```

Wait for READY. For a separate dry run, use `docker exec "$TABLE" node tools/playtest/smoke.mjs` on a fresh table. This checks the login screen, rules access, shared chat and isolation of notes for every seat. Stop that container and start a fresh one with an empty records directory before actual play. The GM uses `docker exec -i "$TABLE" node tools/playtest/player.mjs dm`. Players substitute `p1`, `p2` and so on. Use one persistent client per role. Give each session only its assigned client, brief, rulebook and own images. These trusted local clients share a private Unix socket. Do not expose Docker or the socket publicly.

## Give agents the same starting information

Start with the [Driftbell brief](../tools/playtest/BRIEF.md) or write another short hook with a level and party size. Give each participant their own searchable reference, including the Player Core and GM Core rules chapters. Keep book files private. Check a specific source before declaring a rule violation. Agents should use the [browser controls](../tools/playtest/controls.md) and their own screenshots. No API calls, fixture characters, rules-engine inspection or reading another seat’s records.

1. The GM privately writes two short scenes with stakes, an NPC, a small creature encounter appropriate for the party, an alternative to combat and a conclusion. Keep future discoveries and private rolls out of chat.
2. Everyone registers using a unique throwaway username and `pass`. Players introduce their concepts, coordinate different strengths, build from scratch and review their gear. The GM creates the campaign, clicks Copy link and sends `invite`. Each player follows with `join`, requests membership, waits for GM approval and saves a character. The GM checks the selections before narrating.
3. Resolve decisions through table chat and the UI. Exercise a skill check with consequences, initiative, shared turns, resources and a recorded outcome. Let actual rolls change the story. Check the owner’s consent before using shared stats. Vary the timing of that choice across runs. Compare private and public views without revealing hidden information. Separate the GM clock from individual sheet actions.
4. Each agent uses `log` for gameplay and `note` for private observations. Record expected and actual behavior, screen step, impact, recovery and whether the coordinator helped. Separate uncertain rule interpretations from confirmed failures. Use screenshots to check ambiguous layout. Repeat suspected controller problems with ordinary pointer or keyboard actions in a second disposable session.
5. The GM records the ruling, explains awards and sends offers. Each owner previews and confirms their own changes. Open History on both sides and expand the GM combat log. Save a short private debrief from every participant.

## Recheck the Driftbell findings

Use these cases as a regression pass after the open-ended chapter. Giving the answers in advance can hide discoverability problems. Keep the first attempt and any assisted retry in separate records.

| Situation | Evidence to compare |
| --- | --- |
| [A PC opts in after initiative setup](../tests/combat-stats.e2e.ts) | Compare the turn list and targets before and after import. Withdraw consent while the review is open, opt in again, preserve a ruling, then reopen the encounter. Also check an [injured PC](../tests/combat-stats.test.ts). |
| [The GM enters the player’s total while they submit it](../tests/campaigns.e2e.ts) | Keep the draft, reconcile it against the recorded value, and check that both sides distinguish initiative from round one. Verify that only a GM’s explicit reveal makes a hidden opponent’s name public. |
| [The helper has Cooperative Nature](../tests/use-action.e2e.ts) | Have the helper prepare and resolve Aid before the ally rolls. Compare the picker, roll explanation, copied result and saved history. Check the highest applicable circumstance bonus. |
| [The ranger uses the pack and Hunted Shot](../tests/use-action.e2e.ts) | Find the rope, check Bulk once, then compare both attacks, ammunition, combined damage and repeated warnings. |
| [Two threat bands share a budget](../tests/gm-console.e2e.ts) | Start with the simple creature. End during the first round. Explain the original award, correct it and compare History, the offer shortcut and both owners’ confirmed changes. Check [catch-up XP](../tests/aftermath.test.ts) separately. |
| [A player asks a rules question](../tests/rules.e2e.ts) | Compare the UI and controller citation for the same edition. Check a missing term, built-in-only mode, and the [expanded library](rules-lookup.md). |

## Verify and clean up

Collect `records/{chat,issues,events,actions,errors,controller,citations}.jsonl` when present, per-seat screenshots and visible text, the brief, original prep, debriefs, final histories and a prioritized review. Each batch has one final capture. Join records by seat and step and sort by UTC time. Keep corrections beside the original account. Compare HP, XP, ammunition, rolls, scene time and initiative across histories. Check each evidence link, exclude credentials, invitation tokens, profiles and book text, and verify the archive by extracting it and checking file hashes. Keep generated output under ignored `.data/playtests` or another private directory.

Stop the uniquely named test container with `docker stop "$TABLE"` after collection, or on an aborted run. This discards the in-memory accounts, campaign and characters. Verify its removal with `docker ps -a`. Delete only that run’s temporary files on lurch, leave the hosted service untouched and retain the cleanup record. Report any untested paths or intervention. AI playtests supplement sessions with people.
