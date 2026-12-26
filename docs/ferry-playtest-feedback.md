# Ferry playtest follow-up

26 December 2026 · Level 3 · One human, two supporting players and a GM

The campaign ended with a single closing message. The saved game remains available. Closing the chat left player sheets and rewards unchanged.

The player’s questions and saved feedback, observed room state and worker logs informed these changes. The GM log confirmed one manual handoff. It did not identify the cause. Neither companion log reported an error. No separate post-game interview was available. The checks below use synthetic accounts and scripted replies.

## Observations by scene

| Scene | Kind | Observation | Change and retest |
| --- | --- | --- | --- |
| Building | UX | Magic items were spread over multiple lists. Permanent slots were hard to search. | Search categories and potency in each list. Change the filter after choosing an item and verify the selection survives. |
| Building | RULE | Level, price, eligibility for a slot and the applied bonus were easy to confuse. | Check the [stock audit](starting-gear-audit.md). Pick a loose +1 rune, then etch it once. Compare the attack bonus and cash before and after reloading. |
| Joining | UX | The right chat link opened a silent room. | Look for **Ask GM to begin**. Opening the room alone still leaves the lead in control of when play starts. |
| Conversation | UX | The player could not tell who was writing or address everyone together. | Verify the typing indicator near the composer, expiry, and a single GM cue from **Entire table**. Check that a returning seat misses lines spoken while away. |
| Conversation | TOOL | Supporting players needed a way to react without interrupting the lead. | Give the GM a count of recent GM replies since each ready companion spoke. Disconnect a companion during generation and verify the GM can still post. |
| Resolution | UX | The first goal was settled early. Optional conversation made the stopping point hard to recognize. | Distinguish the agreed campaign scope from an individual scene in the [GM brief](../tools/playtest/roles/gm.md). Name remaining work or mark the epilogue optional. Let the lead request a wrap and the GM close. Story pacing still needs human judgment. |
| Farewell | TOOL | A reply paused with a roll still waiting for a ruling. The original result survived a manual intervention. | Show open checks above the composer. Let the sender retry a paused reply. Record a short failure category without logging the content. |
| Farewell | BUG | In a scripted reproduction, a premature ending could block the receipt behind it. A rejected post or a concurrent edit could also leave the worker paused. | Keep checks open, process the original receipt and require a ruling on that specific check. Recompose once after a validation rejection. Reload changed scenes and reuse the same payload after uncertain delivery. |

## Repeat the checks

Run `node --test tests/campaign-room.test.ts tests/gear-browser.test.ts`, `node tools/playtest/rehearse-room.mjs`, `node tools/audit-starting-gear.mjs` and `npm run e2e -- tests/campaign-room.e2e.ts tests/starting.e2e.ts`. Use the [human-led runbook](rill-playtest-method.md) to evaluate the next opening, companion reactions and the ending in play.
