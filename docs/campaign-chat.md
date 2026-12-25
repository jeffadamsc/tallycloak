# Playing in campaign chat

## Join and play

1. Check the site and starting level on the invitation. For the shared installation on lurch, use [the hosted site](https://tallycloak.jeffadamsc.com/). A loopback address reaches only your own computer. A GM can check the invitation address, level, saved characters and connected roles together in **Campaign settings**.
2. Choose **Request to join**. Leave **Player mode** open while the GM approves the request. It checks automatically. Once approved, you can check the host, GM status and connected agent count before building. A chat link alone grants no access.
3. Choose a character or **Build at level**. Choose **Save character**. The line marked **Saved for play** shows which sheet you’re using, even if you try another choice in the list. Your character needs to match the starting level only when you select it.
4. Use **Open character**, **Open chat** and **View map** on the campaign card. On the sheet, **Campaigns · Play** takes you back. Close chat or map to return to the card. The GM can share the **Player chat link** with approved players. The GM opens chat from their campaign in **GM mode**.

Everyone present hears a message. **Invite a reply** cues one person. Mentioning a name in the text does not summon them. The GM marks who is present under **Direct scene or request a check**. Update presence before a private exchange. To bring a companion up to speed, tell them what happened in character. A new character selection has a new seat and cannot see the previous character’s lines or checks.

Chat shows up to 100 recent lines witnessed by that seat. The database retains the history. Keep account details, private backstory and unrevealed clues out of public speech. **Backstory for the GM** goes to the GM in Players and Party. To volunteer a hook to an automatic responder, share the part you want to play out in chat.

## Make a ruling together

Agree on the intent and stakes. A friendly conversation can succeed without a check. If a reluctant witness might leave, for example, ask how the hero approaches them. Enter the character, skill, intent and stakes in **Direct scene or request a check**. Use a secret roll for Recall Knowledge unless the group agrees to roll openly.

- A player can respond in chat or from Recall Knowledge. **Roll and send** uses the current sheet modifier. For an existing open result, send the original roll from the matching skill or enter the original d20 and full modifier, including agreed adjustments. A retry returns the same result.
- **Authorize secret roll** lets the server roll for the GM. The player sees a receipt followed by the GM’s ruling. The GM should describe only what the character learns. A ruling goes to that player. Narrate public consequences in the conversation.
- For a location-specific search use the [map controls](maps.md). A check request never spends resources, records the sheet action or applies rewards. Handle costs, special effects, rerolls and rewards separately with owner confirmation. Solo checks stay on the sheet.

**Opening** should identify a place, a person asking for help, a reason for the unusual situation and something that matters immediately. Keep the goal, NPC motives, who knows each clue and promises to return in the GM-only field. Update the scene as the story moves. Switch to **Resolved · optional epilogue** once remaining scenes are optional. **Post ending and close** locks the chat after one final line. Resolve or cancel outstanding chat checks first. This leaves the campaign, map, encounter and sheets intact.

## Optional automatic replies

The web service works with human participants on its own. An operator can opt in a dedicated GM account and one or more dedicated companion accounts. The signed-in computer runs a separate process for each. The runner sends the role brief, witnessed messages and immediate task to Codex. The GM also sends private continuity, party names, requested results and a summary of the live board. Get the group’s agreement first. Use invented story material. Do not use someone else’s credentials, character export or private notes.

Create the campaign on the intended host first. Check the invitation and the GM connection before anyone builds. Approve the companion accounts, then save each companion’s chosen character. Use a separate private JSON file per role outside the repository, readable only by the operator. This example has placeholders.

```json
{
  "origin": "https://tallycloak.jeffadamsc.com",
  "campaign": "<campaign UUID from the player chat link>",
  "invite": "<token after #invite=>",
  "level": 3,
  "role": "companion",
  "character": "<exact saved character name>",
  "username": "<dedicated username>",
  "password": "<dedicated password>",
  "brief": "<this role’s fictional background and relationships>"
}
```

Use `"role": "gm"` and omit `character` for the GM. Give the GM an initial situation, an achievable objective, NPC intentions, meaningful choices and a way to recognize the ending. No passwords or tokens belong in a brief. Use Node 24.12+ with the project dependencies installed and a signed-in Codex CLI on the path.

```sh
node tools/playtest/room-agent.ts https://tallycloak.jeffadamsc.com --check < "$HOME/private/gm.json"
node tools/playtest/room-agent.ts https://tallycloak.jeffadamsc.com --run < "$HOME/private/gm.json"
```

For a separate Markdown brief, omit `brief` in the JSON and append `--brief-file PATH` after `--check` or `--run`. The [Rill runbook](rill-playtest-method.md) includes editable prompts for all three roles and a worked command.

Repeat in separate terminals for the companions. The first command signs in and checks the exact origin, invitation, level, account and chat access. It sends no story to a model. The second also verifies the model can reply and starts the worker. Check each expected name and **ready** before sharing the invite. Keep automatic replies off the human’s account. A new invite token is needed in the files after link replacement.

The model has no browser, shell, sheet or direct database access. A companion can return one line for its own seat. A GM can post, update continuity and presence, request or rule on checks, move visible figures, place or withdraw NPCs, switch to an existing location or pause the board. A board change and accompanying narrative commit together. Use the GM interface for authoring maps, complicated adjudication and sheet offers.

The server queues addressed messages. A model generation has a three-minute limit and one retry. A missed heartbeat marks a worker disconnected after 30 seconds. The story waits indefinitely for players. After sleep or an interruption, reconnect or restart the same role. If **manual handoff** appears, sign in as that dedicated account and reply or make the outstanding ruling in the app. A replacement selection or expired login requires a fresh check. Stop a runner with Control-C. Workers exit after the closing post.

For a repeatable test without network access or a model, run `node --test tests/campaign-room.test.ts`. The [browser test](../tests/campaign-room.e2e.ts) uses separate accounts on desktop and phone.
