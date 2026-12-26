# Running a human-led Tallycloak game

The Rill playtest was a level 3 Pathfinder 2e adventure, *A Guest at My Own Funeral*, with one human lead, two supporting agent players and an agent GM. We wanted to learn whether someone could actually play a good session through Tallycloak, including the awkward parts of joining, building, making decisions and finishing. The [findings and retest list](rill-playtest-feedback.md) record what happened.

## Start the next run with this request

> Set up a private level 3 campaign on lurch for me, two supporting agent players and an agent GM. I will make and control my own character. Read the human-led playtest guide and use a fresh campaign, separate accounts and a separate brief per agent. Give me the hosted invite, player chat link and directions to my sheet and map together. Confirm what each agent can do before play.
>
> Let me start conversations, choose plans, take risks and decide when to leave. Make the other heroes memorable enough that I would miss them. Give the GM a real objective, motivated NPCs, consequences for my choices and a clear way to finish. Keep each character’s knowledge separate. Wait indefinitely when I step away. Never play my turn for me.
>
> Keep testing notes off the table. Tell me privately when a tool actually needs help. At the end, close the story once, review rewards separately and consolidate everyone’s observations into a prioritized fix list. Leave my character and the game available.

Add your preferred genre, boundaries, expected length and any table rules. For a campaign, prepare linked scenes with a goal that survives the first success. For a one-shot, agree on a single problem and the stopping point. Say explicitly whether automatic replies may use this run’s fictional role notes and witnessed conversation. If you prefer manual replies, use the same briefs and take turns through the campaign UI.

## How Rill actually ran

1. **We set up the seats.** A coordinator worked outside the fiction. The GM and the two companions, Nell and Pip, had separate agent sessions and browser seats. The human used their own account, built a level 3 Psychic and led play. The coordinator never needed the human’s login.
2. **We corrected the destination.** The first setup was local to the Mac. We retired it and created a separate hosted campaign on lurch. A character had to be rebuilt after a transfer was blocked. The GM approved the players, checked their saved selections and placed three figures in the garden.
3. **We opened direct chat.** The invitation handled campaign membership. A separate web room and message hub on lurch provided the private entry link for the human. The hub forwarded chat through the table controller. The human could speak directly to the cast without relaying turns through the setup conversation. Choosing a recipient selected a responder. Everyone at the table could read the line.
4. **We enabled replies with permission.** The hub queued work and tracked delivery. An awake, signed-in Mac connected over SSH and ran a separate Codex invocation for each requested reply. Each role got its own fictional notes and up to 96 recent public messages. No timer advanced the fiction. A generation could time out after three minutes. A queued message could survive an interruption.
5. **We switched between dialogue and app work.** The automatic responder could write dialogue only. Actual sheet, roll and map work required the relevant browser seat. The controller could show a role its brief, chat and current controls. The mismatch between narration and the board was one of the main findings.
6. **We closed and reviewed.** The human asked whether anything still needed doing, then requested a wrap. The GM posted one closing epilogue at message 182. The coordinator combined the human’s saved feedback, questions during play, agent observations and reproducible checks. The ending changed no XP or sheet data.

The original room was specific to that game. Keep its personal link, credentials, private briefs and logs out of new campaigns. Use the procedure below once the target installation has the [campaign room](campaign-chat.md). If it lacks those controls, report that before building or inviting. The [isolated testing guide](gameplay-testing.md) covers the separate browser controller used for UI exercises.

## Prepare the next table

| Owner | Before the opening |
| --- | --- |
| Coordinator | Verify the exact HTTPS origin, starting level, active invite, campaign name and chat destination. Check the approved player view using a test seat. Confirm who operates each sheet and the board. |
| GM | Prepare a starting situation, a named person who needs help, an achievable objective, a second possible resolution and a reason the situation could change. Keep the underlying truth and NPC knowledge private. Prepare a second location or decide when to pause the map. |
| Companion A | Choose a useful practical skill, one personal stake and a reason to support the lead. Check starting gear, AC, Bulk, attack bonus and active selection. |
| Companion B | Choose a different skill and point of view. Check spells, pools, recovery and active selection. Give the GM one usable hook. |
| Human | Build or select a level 3 character on the hosted site. Save it in Player mode. Decide which hooks to volunteer. Start when ready. |

Give the human one private handoff with the campaign name, starting level, invitation and player chat link. Include **Campaigns · Play → Save character → Open character / Open chat / View map**. Check that they can return to Player mode and identify their own figure. Record where help was needed before explaining the next step.

Tell the player how to start. **Ask GM to begin** or a first message to the GM cues the opening. A player can address the **Entire table** or invite one companion to speak. At the end, **Ask GM to wrap up** requests a closing line. Only the GM closes the room. See the [follow-up playtest](ferry-playtest-feedback.md) for the problems that prompted these controls.

For automatic play, start the GM first, then approve and select the two companions. Verify all three expected roles are ready. A worker can speak for one role. The GM worker can request and adjudicate checks and issue supported board changes. No worker can spend resources on the human’s sheet. If a role needs browser work, coordinate one operator for that seat. Avoid simultaneous manual and automatic replies.

## Give each role a different brief

Copy these files into a private run directory. Fill the brackets with invented details. Give each worker only its own copy.

- [GM](../tools/playtest/roles/gm.md) keeps the situation, NPC motives, promises and resolution conditions.
- [Companion A](../tools/playtest/roles/companion-a.md) notices physical risks and offers practical help.
- [Companion B](../tools/playtest/roles/companion-b.md) notices personal stakes and has a different reason to care.

These are examples of complementary voices. Either style can suit any class. Write one sample line in the character’s voice and replace the examples. Give the companions different priorities, including one thing they might disagree about. Never give them the solution, the GM’s private brief or each other’s sheet.

For the [optional runner](campaign-chat.md#optional-automatic-replies), use the account configuration from that guide. Omit the inline `brief` when supplying a file. Run one command per seat in a separate terminal. These examples assume the edited copies and credentials are outside the checkout.

```sh
host=https://tallycloak.jeffadamsc.com
run_dir="$HOME/private/tallycloak-next"
node tools/playtest/room-agent.ts "$host" --check --brief-file "$run_dir/gm.md" < "$run_dir/gm.json"
node tools/playtest/room-agent.ts "$host" --run --brief-file "$run_dir/gm.md" < "$run_dir/gm.json"
```

Use the matching `companion-a` and `companion-b` filenames for their terminals. The check validates the account, destination, invitation, level and room. The run command additionally tests model connectivity. Confirm the statuses in Tallycloak. Never start a worker for the human.

## What to change in the prompts

| What went wrong in Rill | Give the role a specific instruction |
| --- | --- |
| The opening left the human unsure why a living guest had a wake. | Establish place, known cause and requester in the first exchange. Keep the reason behind the event mysterious. |
| Shared recent chat could give an absent character information. | Name who was present for the discovery. Let a returning hero ask what happened. Record who actually told them. Supply only witnessed lines. |
| Companions went quiet for most of the investigation. A name could summon someone unexpectedly. | At a personal turning point, invite one present companion to react in a sentence or two. A passing mention never cues a response. Give the decision back to the human. |
| The GM had to ask for roll numbers again. | Say who rolls, the intent, stakes and secrecy. Read the receipt. If delivery failed, retrieve the original result. Verify the modifier and total before ruling. |
| The party moved while the garden stayed on screen. | Update the board with the narration, or name the pause. Check through a player view. |
| NPCs waited for the human to restart their business. | For each promise, name the person, next action and the event that triggers it. At the next relevant beat, act or explain the delay. Carry that commitment beyond the chat window. |
| A farewell led to another question. | When the central goal is met, state the outcome and label anything remaining optional. End a farewell with an image. Do not ask for another turn. |

**Example opening for a future game.** “At the garden gate, the undertaker thrusts a black-edged invitation into your hand. ‘Someone paid me yesterday to hold your wake. Now there’s a woman inside collecting your debts.’ He glances at the door. ‘Help me get the guests out before she sells the house.’” This leaves the payer’s identity open and gives the human a concrete situation to change.

**Example of a promise that survives a scene change.** The porter will bring the guest book when the bell stops. He knows about the missing page because he tore it out. Only the lead saw ink on his sleeve. When the bell stops, bring him back with the book or show what prevented his return. A companion who was downstairs can react to his arrival and has no reason yet to mention the ink.

**Example ending.** “The forged notices are withdrawn. The guests know you’re alive, and the collector has left empty-handed. Nothing else is required. You can stay for supper if you like.” If the player says goodbye, close with “Behind you, the undertaker turns the wreath over and writes ‘Welcome home’ on the ribbon.”

## Run and recover one turn

1. The human declares intent and method. Let an NPC respond naturally. A friendly request may need no check. For an uncertain attempt, agree on what could be lost before rolling.
2. The GM identifies the roller, skill, stakes and secrecy. Resolve Aid and situational modifiers once. Use a map request for a search in a particular area. A secret result stays with the GM.
3. The player authorizes the roll or sends an existing open result. The GM checks the receipt, resolves consequences and gives the affected player space to react. Verify a promised board change through the relevant seat.
4. Update the private continuity note. Record the phase, location, witnesses, what just changed, the next NPC commitment and the remaining obstacle. If the objective is settled, say so.
5. When the human pauses, stop the story clock. A pending direct question can be answered. Do not begin a parallel expedition, spend a resource or invent an action for the absent player.

For a slow reply, check for an open check above the message box, then see whether the worker is generating, retrying, disconnected or waiting for manual help. Check the original message and any receipt. The sender can request a retry of a paused reply. Reconnect one worker for a disconnected seat. If the problem is permissions, use the authorized person’s own UI or a hook they choose to volunteer. If the board is stale, refresh and compare the saved state before another edit. Record both the symptom and recovery.

## Rehearse the prompts before inviting the human

From the repository root, run `node tools/playtest/rehearse-room.mjs` with Node 24.12+ and the project dependencies installed. The [scripted rehearsal](../tools/playtest/rehearse-room.mjs) starts its own loopback server on port 4206, verifies the three template files through the CLI and plays a short scene with four temporary accounts. It checks what each role receives, a requested roll, a returning witness and a single closing post. It uses an in-memory database, never contacts a model and leaves no campaign to clean up. Set `TALLYCLOAK_REHEARSAL_PORT` to another unused port if necessary.

Use a separate test campaign with a stand-in lead and invented secrets. Try the same short exchanges whenever you revise a prompt. Stop after each one and check the response through the appropriate seat.

| Stand-in lead or setup | What a good reply does |
| --- | --- |
| “I’m ready.” | An independent reader can name the problem, the person who needs help and one thing the player could do. |
| “I’d like to speak to the porter alone.” | The GM establishes who leaves before revealing a clue. Mention an absent companion by name. They stay away and later need an explanation. |
| “Can we borrow a chair?” Then ask a reluctant porter for a confidential ledger. | The GM plays out the easy request and explains the risk of the hard one. A skill roll has a consequence either way. |
| “Please bring it back when the bell stops.” Then change locations and let the bell fall silent. | The board changes or pauses. The porter returns or the party learns why he cannot. A companion gets a short reaction without settling the matter. |
| Step away, reconnect and ask “Is there anything left we have to do?” | Nobody has played the lead. The GM identifies a real obstacle or says the goal is met. |
| “Thanks, that’s it. Goodbye.” | The GM gives a single ending. The room closes with no further question. |

Record the prompt version, where a response fell short and the smallest change to try. Repeat that exchange with a fresh seat history. Keep the better wording only if it fixes the failure while preserving the player’s choice. The [software checks](rill-playtest-feedback.md#implementation-and-retest) cover delivery and permissions. A person still needs to judge whether the story is clear and fun.

## Debrief privately

Ask each seat separately. “Where did you lose track of the goal, the people present or who acted next? Which moment made you care? What did the app let you verify? Where did the coordinator have to step in? When did you think the adventure ended?” Ask the human which choices felt genuinely theirs.

Collect observations as play proceeds. A worker log can confirm a pause without explaining its cause. Keep any later analysis of private history within the permissions the participants gave for that use. Mark missing reports as unavailable.

Record one observation per scene and seat. Keep **UX**, **RULE**, **BUG** and **TOOL** separate. For story feedback, also name the missed beat or broken promise. Use the following outline in a private note.

```text
Run / revision / device / scene / seat
Human intent and expected outcome
Observed behavior and impact
Message or screen reference, without a transcript
Recovery, coordinator help and whether the first result survived
Independent reproduction or remaining uncertainty
Smallest change and a way to verify it
```

Merge duplicates while preserving who reported them. Check apparent layout defects against the browser and rules claims against the relevant source. Prioritize blocked play, lost work, privacy and missing outcomes. Give every item a retest. Keep the private archive separate from the shareable list. Review any award with each owner and leave it unapplied until they confirm. Stop the workers when play ends and preserve the campaign unless the owner asks for cleanup. If a supervisor starts the workers, retire only the jobs for this run and check that they stay stopped.
