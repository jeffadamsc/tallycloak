# At the table

Run the client for your own seat. Start with `brief`. Keep your private instructions out of chat. Enter one line at a time. A dot on a line by itself ends each response. When several controls stay in place you can issue several actions on one line separated by `;;`. Use `pass` for the password manager. Bracketed numbers identify controls on the current page. A trailing exclamation mark means a disabled control. A pressed button shows `(selected)`.

A changed option list gets a new control number. Use `opts ID` again after changing level, ancestry or party. After `look` within a batch, use an expected button label or select by text. If the batch stops, check the completed controls, server acknowledgements and refreshed page before continuing. A pending registration is still in progress. Wait and use `look` to check the result.

```text
brief                    read the shared hook and your private instructions again
scene 1                  GM only, mark the next encounter in all logs
scene review             GM only, start the debrief
rules How do initiative ties work?    look up local rules with citations
rules --legacy QUESTION   search legacy rules only
look                     show visible page text/controls
look 60                  page text starting at line 60
look damage|attack       filter page by regex incl adjacent lines
click 4                  click visible control #4 (create account from initial screen)
click 24 End turn        click only if #24 still has the expected label
fill 1 DriftUser         fill text field #1 (pick unique username)
pass 2                   fill the password field via private password manager
fill 1 MyName;; pass 2;; click 5 Create account
opts 15 [filter]         see options in select 15, optional regex
select 15 Fighter        choose by label or unique substring
select 15 3              choose by option index (zero-based)
key Escape               press a key
scroll 600               scroll down, negative up
tile 5 4                 click the center of column 5, row 4 on the visible map
reload                   refresh whole page
home                     return to the application with the same sign-in
shot                     capture screen, return text
name Mara Venn           introduce a player character before building the sheet
say Hi there             send to table chat (no secrets, no QA notes)
poll Where next?         GM only, request one final choice from each player
vote Ferry               send your choice once, revealed with everyone else's
poll cancel              GM only, discard an incomplete poll
invite                   GM only AFTER clicking Copy link, shares link to chat
join                     player only, follows shared link after GM sends it
chat                     see full table chat
wait 15                  wait up to 15 seconds for new chat (then check again)
note UX ...              record a usability observation privately
note RULE ...            flag a rules question and cite the checked edition and source
note BUG ...             describe a suspected defect and steps to reproduce
note TOOL ...            separate a browser or controller problem from the game
log ...                  record a private play event, choice, roll or consequence
```

For backstory, find the text areas with `look Backstory` or `look GM story notes` and use `fill` with the current field number. Use the player’s private field for personal reminders and the GM field for a hook. Check the destination before filling it. Keep private notes out of `say`, public announcements and shared story items.

Use `look 80` for a line number or `look 20 damage|initiative` for a filter that starts with digits. End a line with `\` to continue a long command on the next line. The client joins the lines with a space. Keep each piece short and reserve `;;` for command breaks.

End a batch when a dialog opens or closes. Controls keep their numbers while they stay visible with the same label. A removed or relabeled control loses its number. The controller stops a stale batch and shows the current controls. Check which actions already succeeded. After a turn or dialog changes, use `look` and check the new numbers. A click after `look` in the same batch needs the exact label. For example, use `click 24 Fit map` when the line reads `[24] Fit map`. External links are blocked. Use `rules` for citations. If you lose the page, `home` opens the app again and drops unsaved form edits.

Count map columns and rows from 1 at the upper left. Check the active tool and layer before using `tile`. Verify the selected destination, occupants and obstacles before moving or placing a figure. Agree who updates the map, then check that the token and door state match the ruling.

Registration or a save can still be pending when a command returns. If the button is disabled, use `look` again before retrying. Check for **Sent to the GM** after sending a decision. **Use updated table** refreshes the view and leaves the draft unsent. Use `shot` before a note if the page has changed since your last action.

Record what you expected, what happened, impact, any help and how you recovered. Follow up with a correction if later evidence changes the finding. In each scene, log one decision your character made under pressure and what changed as a result. A decision that breaks a pattern is worth recording too.

### Checks in chat

Use `say` for what you want to try. Sometimes offer a surprising plan grounded in a detail the GM has already described. Wait for the GM to call for a roll. Report the numbers with `say`, including any bonus already counted, for example `say 10 + 4 = 14, includes Aid +1`. Use `wait 15` or check `chat` when resuming your seat. Let the GM describe what happened before you react in character. Keep automated verdicts in `log`.

During a numbered scene, a player’s `say` pauses when there is unread GM chat. **Message not sent** means the message stayed out of chat and the rest of that batch stopped. Read the GM line before sending a new reply. Preserve any roll already made.

As GM, invite plans before suggesting any checks. Give a ruling and narrate the result of each roll. Leave room for the character’s response before calling on the next player.
