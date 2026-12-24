# GM rulings

## Static audit, 24 December 2026

The goal is a one-off call at the table. The next action should still follow the ordinary rules. A GM controls the campaign and encounter cards. Only a player can accept a change to their private sheet.

| Area reviewed | Starting behavior | Gap to address |
| --- | --- | --- |
| [GM console](../apps/web/gm-console.tsx) and [session](../apps/api/gm-session.ts) | Saves require campaign ownership, the current revision and a valid session. Undo restores a prior GM snapshot. | No single place for a private story exception without creating a challenge, sending an announcement or editing a card. |
| [Action declaration](../packages/domain/combat.ts) and [turns](../packages/domain/initiative.ts) | Helpers enforce reach, movement, terrain, eligible actors, costs, recharge and reactions. Counters, effects and the card editor are separate. | A blocked declaration has no result to override. An improvised move, a waived cost, an extra action or an exceptional recovery can require several edits. |
| [Pending results](../apps/web/combat.tsx) and [damage](../packages/domain/battle-damage.ts) | Check modifier, DC, degree and amounts can change. Roll and costs are already committed. | Missed and immune results hide the form. Defenses still modify a manual amount. Setting damage to zero can leave a secondary effect. A failed casting check has no target editor. |
| [Challenges](../packages/domain/gm-challenges.ts) | A GM can select a degree, adjust points, record outcomes or finish early. | Advancing at a cost requires awarding unearned points. Infiltration can lock the next obstacle at alarm. Other tracks have no direct correction for the current state. |
| [Outcome](../packages/domain/aftermath.ts) | The GM can choose opponents overcome, negotiation, awards and corrections. | A trap resolved before initiative or an opening truce forces artificial initiative rolls to reach History. |
| [Initiative](../apps/web/initiative.tsx) | The GM can enter a total or break ties. | Moving one person ahead of a higher roll requires changing a total. |
| [NPCs](../apps/web/npcs.tsx) and [offers](../apps/web/table.tsx) | Editable stats, custom actions, individual effects and offers already exist. | Keep these paths. A story ruling must never publish a motive, skip consent, reassign a seat or silently edit a template. |

The rules remain the default. Retain checks on identity, participant references, numeric bounds, pending decisions and stale revisions. Treat dice already shown as evidence. Record how the GM resolved the exception and let the existing undo history reverse it.

## Changes after inspection

| Situation | What the GM can do | Limits |
| --- | --- | --- |
| A relationship settles a question | Open **GM ruling → Story**, write the decision and save. | Only the GM sees the explanation. Tell the table the consequence. |
| A declaration is blocked or an action is improvised | Use **Make a GM ruling** by the action or **GM ruling** from any tab. Set position, HP, actions, attacks, reaction, order, countdown or a private condition together. | The GM adjudicates any costs for an undeclared action. The action engine still enforces normal eligibility. A private condition label does not implement a new rules subsystem. |
| Two characters trade their opening | Choose a participant and **Initiative order → Swap with**. Use **Move before** to insert a participant ahead of someone else. | The original totals remain in place. During play, turns already taken and the current turn remain unchanged. |
| A saved roll gives the wrong result for this situation | Revise the normal check or set a final amount. The latter bypasses mitigation and replaces secondary effects on just that participant. Restore the result before resolving if necessary. | A changed amount still interacts with temporary HP and the encounter’s HP limits. An effect unrelated to that target may still apply. Use full replacement to cancel the whole action. |
| A failed spell or a reaction needs an entirely different outcome | Check **Replace … entirely** in an encounter ruling. The current pending action is removed with its costs paid. Its suspended trigger resumes if present. | One participant can be edited per save. Resolve an outstanding Heroic Recovery decision and resume paused play first. |
| The party falls short of a chase or infiltration goal | Enter the bargain and check **Pass obstacle**. The private log keeps the score at passage. | Alarm and awareness can be changed independently. A duel can be finished directly through the challenge panel. |
| The party resolves first contact peacefully | Select **Finish without initiative** in outcome review, choose the actual participants overcome and confirm awards. | Later arrivals and reserves do not earn automatic credit. |
| The party wipes during testing | Use **Return to play** on each defeated creature. Confirm HP and any lingering effects before continuing. | This only changes encounter state. Sheet recovery remains with the owner. |

The console keeps the latest 100 general rulings with the scene and round when available. Per-target changes go to the private combat log. Challenge adjustments also appear in the private challenge log. Undo restores the last console save. A ruling does not change the next declaration’s rules or publish the note. The resulting public state can still change, for example the order, countdown or visible position.

[Domain tests](../tests/gm-rulings.test.ts) check state and privacy. [Combat tests](../tests/combat.test.ts) check original dice, effects, multiple targets and temporary HP. [Outcome tests](../tests/aftermath.test.ts) cover early finishes. [Browser tests](../tests/gm-console.e2e.ts) cover reload, undo, the visible Save button on phone and desktop, replacement and a chase with no earned points.

## Lantern Court playtest

The GM and two independent players completed [four scenes](../tools/playtest/lantern-court.md) on the 24 December build. Both players asked to keep the fight light. The GM used the console through a separate browser seat. The counts below include clicks, selections and field entries for the ruling itself. They exclude inspecting a screen, chat, waits, ordinary resolution and controller errors. They measure this run with a GM who knew where to look. They do not establish first-time discoverability.

| Decision | Inputs | Evidence from the run |
| --- | ---: | --- |
| Accept proof instead of requiring a check | 3 | Open, write, save. Private text stayed out of the player views. |
| Accept a lost shield for passage | 4 | Two failed checks remained on record at 0/3. The next obstacle opened. |
| Exchange two nonadjacent positions | 8 across two saves | The first version lost the change on **Begin initiative**. Undo and exchanging the totals let the story continue. |
| Keep a successful hit harmless | 1 | The pending 13 + 9 against 18 still appeared after reload. HP stayed at 20 instead of falling to 11. Resolving spent one action. |
| Allow a fourth action | 4 | The dialog opened on the actor. Changing the count, adding a reason and saving gave four actions. Spending one left three. |
| Close the hearing before a turn | 2 to open review | **Review outcome → Finish without initiative** opened the normal award controls. Both owners later confirmed 50 XP once across three events. |

The failed initiative exchange exposed a second sort during confirmation. The fix preserves an explicit order through save, reload and start. A single **Swap with** selection replaces the two moves. The [browser regression](../tests/gm-console.e2e.ts) repeated the three totals on desktop and phone. The participant with 10 went first, the guard with 20 stayed second and the participant with 26 went last. This verification used isolated tests after the live session.

The party survived. The lethal shortcut and revival are covered by automated tests. No player needed revival in this chapter. The GM did have to mark separate player proposals reviewed in the inbox after accepting the plans in chat. A sheet modifier for the towline needed manual arithmetic and the owner used storage to account for a lost shield. Those workarounds are recorded in the original transcript and seat notes.

## Changes after Lantern Court

- **Combat** and **History** show pending player decisions. The GM can choose **Mark reviewed** beside the proposal after ruling in chat. Acknowledging one proposal leaves the others and the action count alone. Players see **Awaiting GM inbox review** until then.
- Players can opt into **Share combat stats** below the selected character. A [sheet check](../tests/play.e2e.ts) can include a typed adjustment and a private source. The roll keeps its die while the total updates.
- In **Inventory**, **Drop** releases a held shield. Its owner can pick it up or choose **Mark lost** and confirm removal without a sale. Only the owner changes their inventory.
- The shared rules search now distinguishes the [Disarm action](https://2e.aonprd.com/Actions.aspx?ID=2383) from the weapon trait. The [controller](../tools/playtest/controls.md) stops stale dialog commands and pauses outgoing player chat when a new GM line arrives.
