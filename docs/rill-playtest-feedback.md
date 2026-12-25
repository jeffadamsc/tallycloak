# Rill playtest fix list

25 December 2026 · *A Guest at My Own Funeral* · One human player, two agent players and an agent GM · Level 3

**Start with the route into play, then close the gap between narration and the app.** The player needed help finding the selected character, chat and map. Once play began, the GM could describe a change without seeing a roll or updating the board. The adventure reached a resolution, but the player had to ask twice whether it was over.

The GM posted a closing epilogue at table message 182. The story is complete. The campaign remains available in Tallycloak, with no changes to sheets or XP from the epilogue.

See [how we ran the game and what to prompt next time](rill-playtest-method.md) for the setup, reusable briefs, turn sequence and debrief.

## Implementation and retest

The [campaign room](campaign-chat.md) is part of Tallycloak. The original game and historical observations below are unchanged. Checked items have a repeatable software check. The remaining boxes call for a human-led replay or an operator check on the intended host. No replay with a live model or production deployment is implied.

| Area | Evidence from isolated accounts and fixtures |
| --- | --- |
| C1–C3, R1 | [Desktop and phone](../tests/campaign-room.e2e.ts) cover two approvals, rapid selections, Party, pending versus saved choices, a lost acknowledgement, the map and a secret ruling. The original open Recall Knowledge roll arrives at the GM as 17 + 9 = 26. |
| B1–B8 | [Builder](../tests/builder.e2e.ts), [draft isolation](../tests/build-draft.test.ts), [domains](../tests/domains.test.ts) and [profile tests](../tests/profile.test.ts) cover an invitation, a second account, spell selection, review blockers and a level 3 Healing cleric. Unknown spell details and the Metal and Wood domain gaps still require table review. |
| G1–G4 | The [gear audit](starting-gear-audit.md) classifies the three approved core indexes. [Reload and rune tests](../tests/starting.e2e.ts) reproduce AC 16 → 21, remove Encumbered and verify the owned rune increases the attack bonus once without spending cash. |
| R2, M1–M4 | [Map play](../tests/map-play.test.ts), [independent seats](../tests/maps.test.ts) and [browser recovery](../tests/maps.e2e.ts) cover the cellar transition, self markers, lighting, hidden results, cancellation and a 502 after a successful write. The GM sets each token’s vision. |
| R3, S1–S5, T1–T3 | [Scripted turns](../tests/campaign-room.test.ts) check witnessed lines, persistent GM commitments, explicit cues, social stakes, completion, host mismatches, sleep, retries and manual handoff. The [optional runner](../tools/playtest/room-agent.ts) uses a separate fictional brief per role. A scripted exchange cannot evaluate the quality of improvisation. |
| T4–T5 | [Controller checks](../tests/ui.test.mjs) cover replaced options, adjacent labels and registration pending until acknowledgement. See [controls](../tools/playtest/controls.md). |

The [level 3 rehearsal](../tools/playtest/rehearse-room.mjs) uses the real HTTP server, an in-memory database and four test accounts. The GM runner connected before character creation. A companion missed an exchange while away, another answered a direct cue, and the lead volunteered a hook. A Diplomacy check reached the GM as 17 + 9. The witness returned and the farewell closed the room once. Replies were scripted. No production account or model was involved.

### Acceptance goals

| Player outcome | Items | How to tell it works |
| --- | --- | --- |
| Join without losing a half-built character | B1–B3, C1–C2, T1 | A new player can get from the hosted invite to the right sheet, chat and map without coaching. |
| Resolve one check together | R1–R2, T2–T3 | The player and GM each know who acts next, including after a retry or a secret roll. |
| Finish one scene together | M1, S2–S5 | NPCs use only what they know, the map follows the party and the player can recognize the ending. |

## How to use this list

Each item retains the original report and a way to check the fix. **P1** covers blocked play, lost work, privacy concerns and missing outcomes. **P2** covers repeated friction and story quality. **P3** covers enhancements and investigation. These are proposed priorities.

`F01`–`F19` refer to the nonblank paragraphs in the player's local `tallycloak feedback.rtf`, in order. **Session** covers the player's questions and coordinator observations. **Nell**, **Pip** and **GM** identify the reporting seats. Message numbers refer to the private table log. Keep the original notes, transcript, invitations and screenshots out of Git.

## Joining the campaign

- [x] **C1 · P1 · Player mode** (F11, session, Nell). Give each campaign a clear sequence from request through approval, character selection and play. Mark the saved name, class and level separately from an unsaved selection. A new player should be able to choose or build at level 3, save, reload and open the right sheet without entering GM mode. Keep GM mode available to every account.
- [x] **C2 · P1 · Find chat and map** (F11, session, Nell). The invite handled membership. The player had to ask separately for the room and the board. Link the authorized room, sheet and live map from the player's campaign card, with a way back from each. Explain whether the player needs to save a character, wait for the GM to start a map or wait for a token. Verify the route on a phone as well as desktop.
- [x] **C3 · P2 · Party refresh** (GM, needs reproduction). Campaign settings showed both companions while Party briefly showed one. Test two approvals and rapid selections from separate accounts. Confirm the same selections appear after refresh, and distinguish selection from encounter attendance. No lost selection was confirmed.

## Building a character

- [x] **B1 · P1 · Recover unfinished builds** (F09, Nell). Opening an invite behind the builder forced Nell to close it. Reopening dropped the level to 1 and lost earlier choices. Autosave an owner-scoped draft, surface pending invites and offer resume or discard. Test a level 3 build across an invite, reload and account switch. Never create a roster entry until confirmation.
- [x] **B2 · P1 · Explain blocked review** (F06). The footer can show a problem, but the player missed it. Put the reason beside **Review build** and provide a direct jump to each unfinished field. Test a missing name, an unresolved earlier level and a budget overrun independently.
- [x] **B3 · P1 · Name the spell step** (F07). The player looked for spell choices before clicking **Review build**. Show **Choose spells** when choices remain, then **Review build** for final confirmation. Moving back must preserve choices. A noncaster should skip this step.
- [x] **B4 · P1 · Complete Domain Initiate** (Pip, reproduced in the domain). A Cloistered Cleric could reach review with the feat but no domain spell or Focus Points. Offer eligible domains and show the resulting spell, cost and pool. For the Healing choice, verify Healer's Blessing at rank 2 at level 3, one available point on a fresh build and recovery with Refocus. Do not duplicate a manually added spell or pool on rebuild.
- [x] **B5 · P2 · Explain character options** (F02). Put short effects, prerequisites and reasons for unavailable ancestry, class, skill and feat choices where the player compares them. Check mouse, keyboard and touch access to the [existing guidance](../apps/web/build-help.tsx).
- [x] **B6 · P2 · Explain spells and cantrips** (F08). Show a concise effect, actions, range, targets, save or attack, and cost before selection. Compare a cantrip with a ranked spell without leaving the builder. Reuse [spell guides](../packages/content/spell-guides.ts) and identify gaps.
- [x] **B7 · P2 · Backstory during creation** (F09, session). Bring **Backstory for the GM** and **Private backstory** into initial creation and point to them on the finished sheet. Explain each audience before saving. Verify only the shared field reaches the selected GM and neither appears on maps, in chat, on printouts or in encounter snapshots.
- [x] **B8 · P2 · Personal details and languages** (F10). Explain which choices follow from ancestry, background, class or attributes. Distinguish granted languages, remaining choices and optional suggestions. Preserve custom text when earlier choices change.

## Starting gear

- [x] **G1 · P2 · Browse by category** (F03). Combine category, item level and affordability filters with search. Show active filters, result counts and a clear reset. Test finding a tool, a magic item and a rune without knowing their exact names.
- [x] **G2 · P2 · Account for apparently missing gear** (F04). Compare approved source inventories against the catalog and builder. Classify absent entries separately from level exclusions, pricing, aliases and unsupported effects. Explain why a known item is unavailable and publish the remaining gaps.
- [x] **G3 · P2 · Show item ratings** (F05, Nell). Show mundane and +1, +2 and higher potency on applicable equipment, separate from item level. Distinguish an owned loose rune from an etched bonus. Prefer **Use owned rune** when compatible. Nell was offered another 35 gp purchase despite owning the rune. Check the wallet, rune count and effective bonus after reload.
- [x] **G4 · P1 · Review what is equipped** (Nell). Suggested gear was equipped while extra purchases were carried. Nell saw AC 16 and Encumbered until equipping splint mail, after which AC was 21 and the penalty cleared. Let the player equip armor and weapons, wear the pack and stow tools before confirmation. Compare review and the reopened sheet for AC, Bulk, penalties and attacks.

**Catalog check at `d6ddf92`.** The [stock list](../packages/content/gear.ts) contains 1,247 entries. At level 3, [starting gear search](../apps/web/plan.tsx) admits 330 before text and budget checks. It excludes services and items above level 2. Of 427 entries categorized as Magic, 19 pass that filter. One rune passes, weapon potency +1. No wands or staves pass. Coverage against published books still needs a separate audit.

**Cleric check at the same revision.** With Node 24 and no saved roster, use [recommend, propose and assemble](../packages/domain/planner.ts) for a halfling Cloistered Cleric of Sarenrae. At levels 1, 2 and 3, Domain Initiate was present with zero focus spells and no Focus Points pool. Pip worked around this in both builds by creating a Refocus resource and adding the spell manually. Check [path grants](../packages/domain/grants.ts) when addressing B4.

## The wake and investigation

- [x] **R1 · P1 · Hand off Recall Knowledge** (F17, GM, messages 13–20). The GM asked twice for the numbers. The reported 17 + 9 was a success against DC 18, despite an initial report of critical failure. Show who rolls and whether a result was sent, is awaiting a ruling or stays private. For an agreed open roll, deliver the original die, modifiers and total once. For a secret check, keep the die and degree private. There is no evidence the engine misgraded this roll.
- [x] **R2 · P1 · GM requests for map checks** (F15, GM, messages 56–57). The player could roll Perception without a request. Let the GM specify the character, area, skill and secrecy. Enable **Roll** or **Enter result** for that request, then return the ruling to the player. Test cancellation, retry, a changed selection and a secret search with no discovery. Preserve ordinary solo checks.
- [ ] **R3 · P2 · Social checks with stakes** (F18). When an NPC might resist, establish the player's intent and the consequence before calling for an appropriate Diplomacy, Deception or Intimidation check. Compare an uncertain request to a friendly conversation that needs no die. Play out the consequence either way.

## The garden and later locations

- [x] **M1 · P1 · Match narration to the map** (F14, F19, session). The GM introduced NPCs and moved the story beyond the garden while the board stayed behind. The automatic chat GM had no map controls. Give the GM a way to place or withdraw visible NPCs, change locations, or explicitly pause the map for a narrated scene. Check a garden-to-cellar transition through a player seat. Preserve fog, per-location memory and hidden identities.
- [x] **M2 · P2 · Distinguish player tokens** (F12, Nell). Player figures can share the same [fallback art](../apps/web/map-miniature.tsx) and names start hidden. Offer distinct, persistent player art and a recognizable self marker. Verify three heroes remain distinguishable with names off and without relying on color alone.
- [x] **M3 · P3 · Darkness and darkvision** (F01). Lighting and senses currently rely on GM adjudication. Test a dark room with ordinary sight, low-light vision, darkvision and a moving light. Use the server's view for each seat. Keep walls opaque and unseen changes out of remembered tiles.
- [x] **M4 · P2 · Recover from interrupted saves** (GM, session). The board briefly disappeared after a placement when the app received HTML during a tunnel interruption. The saved token and scenery survived. Handle non-JSON errors in the [web API helper](../apps/web/shared.tsx), retain the last view and reconcile revisions before retry. Test a 502 after the server accepts a placement. Expect one token and a useful recovery message.

## Story and party behavior

- [ ] **S1 · P2 · Orient the opening** (F13, session). Establish where the party is, why a living guest has a wake and which person is asking for help. Give the player a clear immediate concern while preserving the mystery. Test whether a new player can explain the situation after the opening exchange.
- [x] **S2 · P1 · Keep character knowledge separate** (F16, player report). The player noticed story bleed. Test a private GM fact, a public clue witnessed by only one PC and information later shared in character. Limit each reply to its own role and observations. Verify that no companion acts on the private fact or speaks for another character. No private sheet disclosure was established.
- [ ] **S3 · P2 · Keep companions present** (session, GM). Neither companion spoke in messages 28–169. A passing mention then brought Nell back without establishing where she was. Track who is present, distinguish mention from direct address and allow brief reactions at meaningful moments. The human still leads conversations, plans and decisions.
- [ ] **S4 · P2 · Give NPCs initiative** (session, GM). After the arrest, six GM replies passed without returning to the unresolved concern. Track NPC intentions and commitments across the recent chat window. When a player invites someone back, follow through or explain the delay. Let consequences emerge during play and keep the story clock stopped during real-world absences.
- [x] **S5 · P1 · Recognize the ending** (session, GM). The main conflict had a workable resolution by messages 157–163. A farewell at 176 led to another question at 177. State what is resolved, distinguish optional scenes from obligations and offer a short epilogue. Verify a farewell ends the adventure once. Review any earned rewards separately and require owner confirmation before changing a sheet.

## Table setup and reliability

These observations concern the hosted session, agent controls or operator workflow. Reproduce suspected app defects independently.

- [ ] **T1 · P1 · Verify the destination before inviting** (session, Pip). A local game was created first. Moving the party required a separate hosted campaign and one fresh build after a private backup transfer was blocked. Confirm the intended host, starting level, invitation, player chat and agent connectivity before building. Never move private notes as a shortcut.
- [x] **T2 · P1 · Make reply status truthful** (session). One GM response took 3 minutes 31 seconds and appeared once after a retry. Distinguish generation, timeout, retry and disconnection. Show when replies depend on the signed-in Mac. Test sleep, reconnection and a lost acknowledgement. Preserve the queued message and prevent duplicate turns without imposing a deadline on the player.
- [ ] **T3 · P2 · Clarify agent capabilities** (GM, session). The text responder could neither read a sheet roll nor change the board. Automatic review also blocked the GM's shared backstory control. Show the available capabilities before play, keep permission failures explicit and offer a safe manual handoff. Verify a shared hook can be volunteered without exposing private notes.
- [x] **T4 · P3 · Stabilize controller instructions** (Nell, GM). Changing ancestry, level or party composition can invalidate control numbers or option indices. Keep the stale-click guard. Show what was saved and refresh choices before continuing. Test a pending registration without a second submit.
- [x] **T5 · P3 · Separate adjacent labels** (Pip). The controller rendered rank 2 and 4/4 casts as “Rank 24 / 4”. Add separation in the [text capture](../tools/playtest/table.mjs) and compare with the rendered page before classifying this as a browser defect.

## Next human-led replay

Use a fresh private test campaign. Verify the exact hosted invitation, the level and the expected agent connections first. Ask the player to describe the opening in their own words. Try a friendly exchange and a resisted request, bring a promised witness back, and let one companion react without taking the lead. Try an unavailable role and a volunteered hook. Close with a farewell. Record any scene where the human needed help, a seat acted on unwitnessed knowledge or the GM left an obligation unclear.

## Regression route

1. Start a fresh level 3 caster on desktop and phone. Follow an invite halfway through, resume, finish spells and gear, and compare the saved sheet with review. See [builder](../tests/builder.e2e.ts) and [starting equipment](../tests/starting.test.ts).
2. Join with three independent accounts. Find the active character, chat and board without coaching. Switch one selection and recheck permissions, backstory audiences and map visibility. See [campaigns](../tests/campaigns.e2e.ts), [participation](../tests/participation.test.ts) and [map selection](../tests/map-selection.e2e.ts).
3. Play a short investigation with one secret check, one public roll, a resisted request, a location change, an interrupted reply and a clear ending. Check [actions](../tests/use-action.e2e.ts), [map play](../tests/map-play.test.ts) and the [table testing guide](gameplay-testing.md). Record each seat's observations separately. Mark items done only after the named behavior passes.
