# GM encounters and turn-based combat

**Tallycloak · Pathfinder 2e Remaster**

The [GM helpers](gm-automation.md) cover class-based NPCs, creature traits, spell and Strike options, companion recovery, environmental damage and individual XP awards.

Open **Encounters** from the sheet, first-character screen or GM campaign settings. The [setup guide](../README.md#running-an-encounter) covers the controls. This guide explains the rules and choices behind them.

Start with one question a GM can ask about any character at the table. **If the rogue confronts this sentry, who gets involved and how dangerous does the fight become?** The GM should be able to try several answers, pick one, and start initiative with the same people and statistics.

Keep the existing solo sheet and [individual campaign activities](campaign.md) available independently. A GM running a solo campaign can take both sides on one device. A group can play with paper sheets, connected players, or a mix. No map or second login is required.

## Prepare several encounters

Choose **Create encounter**, give it a name and save. The list shows the party and planned NPCs, creatures and hazards for each encounter. Open a row to work on that plan. **Duplicate encounter** copies a lineup, scene, hazards, groups and deployment settings. Both plans refer to the same campaign characters. Editing a library card follows that character across plans. To make independent creatures, create numbered copies in **NPCs**.

**Encounter list** includes the selected roster. Click a save or skill for a private check. Use **More checks** for a physical die, DC or custom modifier. Select multiple cards, name the group and choose **Group selected** to give them a shared initiative die. Reserve the group together, or use **Groups** for routes, signals and conditional arrivals.

Use **Attach map** for [starting positions and return visits](maps.md#return-to-a-location). While the plan is active there, the combat selector includes participants from other active encounters at the same location. **Deployment** uses the same selector for reinforcements. Choose only the new arrivals.

For a fight involving just some of the people present, open **Combat** or go to **Turn-based combat** below the roster. Drag an individual or a group to **Combatants**, or use the add buttons. Controlled companions follow their controller. Remove anyone who stays out. **Start initiative** saves the chosen lineup. Roll NPCs, review PC totals and choose **Begin initiative**. Without an active location, **Deployment → Set initiative** uses the entire eligible plan. Check the names under **Joining combat** before confirming reinforcements later.

A campaign runs one battle at a time. Return to **Combat** to resume, or use **History** to cancel initiative before turns begin. Finish the current battle before switching plans. Named plans keep their assignments after review. Old working drafts keep their earlier cleanup behavior until you name them with **Rename encounter**.

## The North Gate encounter

Four level 5 PCs approach the north gate. The GM selects one sentry and chooses **Preview engagement**. The alarm and travel times below are choices the GM made for this location.

| Who | What brings them in | Earliest response | Added threat |
| --- | --- | --- | ---: |
| Mara, level 3 sentry | The rogue confronts her | Immediately | 20 XP |
| Her partner, level 3 | Can see the confrontation | Immediately | 20 XP |
| Courtyard patrol, two level 3 guards | Hears the bell and has an open route | Start of round 2 if the bell rings in round 1 | 40 XP |
| Captain, level 5 | Receives the patrol's signal | Start of round 3 if signaled in round 2 | 40 XP |
| Gaoler | Ordered to stay at the cells | Barricades the cells and stays there | 0 XP in this fight |

The two sentries together cost **40 XP**. If the patrol arrives while both are still fighting, that becomes **80 XP**, a Moderate encounter. If the captain joins all four guards, it reaches **120 XP**, Severe. The GM can see that cutting the bell rope prevents two possible arrivals. If the rogue is alone, show the danger to **one** PC until help arrives.

The most useful control here is **What changes if…**. Shut a door, move a lookout, intercept a messenger, or delay an arrival. Show which participants change, why, and the revised budget before committing. [GM Core, Combining and Separating Encounters](https://2e.aonprd.com/Rules.aspx?ID=2731) discusses the danger of combining nearby fights and the value of warning players while they can still retreat.

## 1. Create a combat-ready NPC in seconds

- **Quick create.** Choose a role, level and quantity. Allow an exact level, a level relative to the party, or a suggestion that fits the remaining XP. Offer an editable name and a short tactical goal. Save one person, several numbered copies, or a reusable template.
- **Provide useful defaults.** Choose a guard, brute, scout, archer, caster, magical striker or specialist. These roles use the [GM Core creature road maps](https://2e.aonprd.com/Rules.aspx?ID=2874) for combat statistics, with an attack, distinctive option, reaction and opening turn. The [class and creature examples](gm-rules-audit.md#people-and-creatures) give starting statistics for more specific opponents. Customize the abilities before play.
- **Generate the full combat card.** Include traits, size, senses, Perception, skills, Speed, AC, saves, HP, immunities, weaknesses, resistances, reach or range, attack modifiers, damage, action costs, triggers, spell DCs and limited uses where relevant. Put the common actions first. Show the underlying level benchmarks on demand.
- **Separate identity from statistics.** Promote “Guard 2” to a named recurring NPC mid-fight without losing initiative, damage or conditions. Track allegiance, location, orders, motive, surrender threshold and private notes. Add free-form **GM story notes** to the person or creature before or after duplication. Saved variants keep independent histories. A master negotiator can have a different [non-combat level](https://2e.aonprd.com/Rules.aspx?ID=2919) for diplomacy.
- **Tune difficulty.** Offer [Weak](https://2e.aonprd.com/Rules.aspx?ID=3265) and [Elite](https://2e.aonprd.com/Rules.aspx?ID=3264) adjustments with a before-and-after preview, including low-level exceptions. For larger changes, rebuild from the chosen role. Flag custom abilities, fixed DCs or extreme statistics for review. Never rewrite other copies or an active fight when editing a template.

**Example generated card · Mara, level 3 soldier.** Perception +9, AC 19, HP 45, Fortitude +12, Reflex +6, Will +9, Speed 25 feet. A two-handed polearm Strike at +12 deals 1d10+6 slashing damage. Her high AC and Fortitude make her good at holding the gate. Low Reflex gives the party another way past. Her opening priority is to reach the bell. These are illustrative choices using the GM Core tables for [Perception](https://2e.aonprd.com/Rules.aspx?ID=2882), [AC](https://2e.aonprd.com/Rules.aspx?ID=2889), [saves](https://2e.aonprd.com/Rules.aspx?ID=2890), [HP](https://2e.aonprd.com/Rules.aspx?ID=2891), [attacks](https://2e.aonprd.com/Rules.aspx?ID=2896) and [damage](https://2e.aonprd.com/Rules.aspx?ID=2897).

## 2. Estimate what the party can handle

Pathfinder uses **creature level** for an individual opponent and **threat** for the encounter. Use the [GM Core encounter budget and creature XP tables](https://2e.aonprd.com/Rules.aspx?ID=2716).

| Creature level relative to party | −4 | −3 | −2 | −1 | Equal | +1 | +2 | +3 | +4 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| XP cost per opponent | 10 | 15 | 20 | 30 | 40 | 60 | 80 | 120 | 160 |

| Threat | Four PCs | Adjust per extra or missing PC |
| --- | ---: | ---: |
| Trivial | 40 XP or less | 10 XP or less |
| Low | 60 XP | 20 XP |
| Moderate | 80 XP | 20 XP |
| Severe | 120 XP | 30 XP |
| Extreme | 160 XP | 40 XP |

1. **Choose who's present.** Start with the selected characters' current levels. Allow absences, guests, split parties and late arrivals. Count each participating PC once, including a GM's own PC. Keep companions tied to their controllers. For [mixed levels](https://2e.aonprd.com/Rules.aspx?ID=2653), explain the suggested party level and let the GM confirm it.
2. **Build in either direction.** Choose a target threat and ask for a patrol, boss with escorts, pair or mixed force. Alternatively, add NPCs and see the cost of each. With 40 XP remaining, suggest one equal-level opponent or two at party level −2. Show exactly how removing one foe or postponing a patrol changes the fight.
3. **Show opening, expected and worst plausible overlap.** Keep the original plan, current opposition, reserves and actual arrivals distinct. Compare each wave against the PCs present then. Exclude mutually exclusive responses from the same total. A lone level 5 PC has a Moderate budget of 20 XP. One level 3 guard fills it and two reach Extreme. Warn about concentrated attacks, incapacitation and having no one to provide aid.
4. **Expose uncertainty.** Show the nearest budgets when totals fall between them. Flag out-of-range levels and ambiguous small-party budgets for review. Include [simple and complex hazards](https://2e.aonprd.com/Rules.aspx?ID=2649) at their respective costs. Offer the [level 0 safety guidance](https://2e.aonprd.com/Rules.aspx?ID=2760) and use the [alternate XP table](https://2e.aonprd.com/Rules.aspx?ID=2763) for Proficiency without Level. Keep terrain, surprise, depleted resources and dangerous combinations visible as warnings. XP alone cannot predict a win probability.
5. **Inspect a matchup.** With manually entered or voluntarily shared defenses, show the odds for a particular attack or save. Against AC 20, Mara's first +12 Strike hits normally on 8–17 and critically on 18–20. That gives 50% ordinary hits and 15% critical hits before other effects. Against AC 22 those become 50% and 5%. Show the [degrees of success](https://2e.aonprd.com/Rules.aspx?ID=2286) for one roll at a time. Also flag tactical problems such as a flying archer facing a party without ranged attacks.

## 3. Decide who responds

**Group membership, responding together and sharing initiative are separate choices.** A guard can belong to the city watch, respond with the gate detail and take an individual turn.

Save “Gate detail” as a reusable mixture of roles. **Deploy a fresh group** creates independent individuals. **Bring in existing group** moves the actual guards, retaining injuries and missing members. Support the separate Pathfinder [Troop trait](https://2e.aonprd.com/Traits.aspx?ID=849) later for a formation with its own stat block.

| GM control | Behavior |
| --- | --- |
| **Engage one / Engage group** | Start with any PC, NPC or group. Identify who initiated the conflict and who was targeted. Add linked participants in one action or isolate a single individual. |
| **Locations and routes** | Connect named areas such as Gate, Courtyard and Cells. Give routes separate sight, sound and travel properties. A locked door might transmit a bell while blocking movement. No grid needed. |
| **Response rules** | Set a default per group with individual exceptions. Examples include defending a named ally, investigating a noise, joining on a signal, holding a post, fleeing, negotiating and remaining neutral. Let PCs choose how to respond when alerted. |
| **Preview with reasons** | List fighting now, alerted, approaching with an arrival time, unaware and staying out. Show each cause, such as “Bell heard → patrol arriving in round 2.” Make uncertain perception a GM check. Hearing trouble does not reveal a hidden attacker's location. |
| **Interrupt and reconsider** | If the bell never rings, cancel dependent arrivals. If it already rang, cutting the rope cannot erase the warning. Recheck the route when responders move. A blocked patrol can wait or take another route. |
| **Prevent duplicates** | One individual can answer several calls but enters the order once. Follow a chain only when its next trigger actually happens. Handle circular alerts, simultaneous calls and two fights merging. Show a warning before combining dangerous forces. |

The GM sets response rules and travel times. Sight and sound use direct connections. Travel can cross multiple open routes. The GM still resolves what each observer can detect under [Player Core, Perception and Detection](https://2e.aonprd.com/Rules.aspx?ID=2400) and decides how NPCs act based on [motivation](https://2e.aonprd.com/Rules.aspx?ID=2726) and [morale](https://2e.aonprd.com/Rules.aspx?ID=2727).

## 4. Run the fight from first contact to recovery

| Stage | How to run the encounter |
| --- | --- |
| Before combat | Capture marching order, exploration activities, cover, light, distance, positions, active effects and objectives. Let the GM set a secret objective or a visible countdown. |
| First contact | Prompt for initiative when timing matters. Declaring an attack gives no automatic free Strike. Offer Perception, Stealth for Avoid Notice, or an appropriate skill. Track detection per observer separately from turn order. Let the GM rule on reactions before the first turn. |
| Initiative | Roll all NPCs, accept player or physical rolls, and handle ties. Enemies normally win ties with PCs and tied PCs choose their order. Offer a shared roll for identical foes while retaining separate turns, HP, conditions and reactions. Warn about several enemies acting consecutively. |
| Start of turn | Focus on the current actor and show who's next. Prompt for creator-based durations, triggered abilities, recovery checks and regeneration. Regain the usual three actions and one reaction after start effects, accounting for slowed, stunned and quickened. |
| Take actions | Pick a target and show valid Strikes, movement, spells, skill actions and special abilities. Track range, reach, cover, flanking, multiple attack penalties, action costs, ammunition and uses. For areas, roll damage once where applicable and resolve saves and degrees of success per target. |
| Interrupts | Pause for eligible reactions, immunities and free actions at the relevant trigger. Resume the interrupted action or mark it disrupted. A readied action uses a reaction and keeps initiative. A delaying creature leaves the order, resolves applicable effects and can return after another turn. |
| Damage and defeat | Preview damage by type, resistance, weakness, temporary HP, shield effects and conditions. Distinguish ordinary foes, nonlethal knockouts and significant creatures using dying rules. Move a knocked-out PC immediately before the turn in which they fell. Keep recovery and wounded prompts visible. |
| End of turn | Review expiring effects and Sustain. Resolve persistent damage, its flat checks, due affliction saves and later condition changes in the proper sequence. Track effects by source and target so one actor's turn cannot expire everyone's conditions. |
| Reinforcements and round changes | Show due signals, arrivals, hazard routines and morale decisions at their scheduled point. Suggest a first turn for a newcomer and let the GM confirm it. Preserve existing initiative and prevent duplicate actions. Advance the encounter clock six seconds once per completed round. |
| End or pause | Allow victory, surrender, escape, negotiation, party defeat or a pause mid-turn. Save surviving NPCs, spent resources, outstanding effects, alerts and changed posts. Review XP for challenges overcome, treasure, recovery and exploration time. Keep party-size budget adjustments separate from XP awarded. |

Rules to keep beside the relevant prompts include [Starting the Encounter](https://2e.aonprd.com/Rules.aspx?ID=2539), [Initiative with Stealth](https://2e.aonprd.com/Rules.aspx?ID=2541), [Batch Initiative](https://2e.aonprd.com/Rules.aspx?ID=2542), [Encounter Mode](https://2e.aonprd.com/Rules.aspx?ID=2421), [Ready](https://2e.aonprd.com/Actions.aspx?ID=2299), [Delay](https://2e.aonprd.com/Actions.aspx?ID=2294), [Getting Knocked Out](https://2e.aonprd.com/Rules.aspx?ID=2324) and [Party Size](https://2e.aonprd.com/Rules.aspx?ID=2652).

## 5. Keep the table in control

- **GM view.** Keep initiative visible alongside the current combat card, target, pending decisions and next arrival. Allow manual roll entry, reasoned overrides, undo, pause and resume. A solo GM can switch between the hero and opposition without changing accounts.
- **Player view.** Reveal only permitted participants, names, effects and events. Keep hidden combatants, reserves, DCs, tactics and GM rolls out of player responses and logs. Use anonymous names until creatures are identified.
- **Private characters.** Start with the [current campaign summaries](../apps/api/campaigns.ts). Let a player opt into sharing additional combat values. Offer damage, healing, conditions and rewards for owner confirmation through the existing preview flow. Keep private sheets usable when disconnected.
- **One encounter record.** Save confirmed order, elapsed rounds, decisions and outstanding prompts on the server. Reject stale changes and duplicate submissions. Reuse [turn rules](../packages/domain/turn.ts) and [round reminders](../apps/web/rounds.tsx) while giving the shared encounter its own clock. An encounter undo should propose corrections to affected private sheets.

## What other apps do well

| Reference | Pattern worth adopting |
| --- | --- |
| [PF2E Monster Maker](https://foundryvtt.com/packages/pf2e-monster-maker) | Pick a creature role to populate benchmarks, then edit individual choices. |
| [PF2E Encounter Builder](https://github.com/rune-goblin/pf2e-encounter-builder) | Derive party size and level, adjust quantities or Weak/Elite, and save the planned roster directly into combat. |
| [Gatherune](https://gatherune.com/features/encounters) | Prepare waves in reserve and decide independently when participants enter and when players can see them. |
| [Foundry Combat Tracker](https://foundryvtt.com/article/combat/) | Roll NPC initiatives together, let players handle their turns, and show the current and upcoming actors. |
| [Squad Combat Initiative](https://foundryvtt.com/packages/squad-combat-initiative) | Save group presets, identify leaders and surface morale decisions when a leader falls. Use Pathfinder's own initiative rules. |
| [Prep n’ Pray](https://app.prepnpray.com/) | Carry encounters from campaign prep into a separate player-safe display. |

## Playing the North Gate

1. Add four level 5 heroes in **Party**. In **Groups**, use **Add North Gate example**. The example creates six people, a pair at the gate and a patrol, and connects their posts.
2. Compare **Silence Bell** to **Restore Bell**. The opening remains 40 XP. With the bell intact, both the patrol and captain are possible. **Raise Bell** records who actually heard the signal. The GM decides if the sender could act. Confirm the participants, review the waves, and set initiative.
3. Admit the patrol when it reaches the gate. In round 2, raise the patrol signal if appropriate. Apply participants and confirm reinforcements. The captain can join in round 3. If the route closes, review it again before admitting anyone else. Closing a route leaves confirmed arrivals in place.
4. To run solo, include one hero. Enter defenses under **Deployment** or share the selected character's stats from **Player mode**. Review the danger before starting. Even the two opening guards reach the solo Extreme budget. Isolate one if the other cannot respond.
5. After combat, use **History** to review the outcome and record what happened. Send any agreed XP as a separate offer in **Table**. A sheet owner chooses whether to accept it.

## At the table

**Combat** saves each confirmed step. Initiative, damage, reactions and turns are personal to each participant. A shared initiative roll does not pool actions. The encounter clock ticks once after the round. The GM can enter a physical total, inspect a check, adjust a result with a reason or spend an action manually. An interrupt can itself have a response. Resolve the most recent response first. Pausing preserves the pending decisions and dice.

**Table** provides a separate projection for the GM's second screen. Connected players select **View encounter** under **Player mode** to follow the order, send an initiative total or report an action, response or decision. Use **Accept initiative** to take a pending roll into the order. The GM reviews other messages and resolves them in combat. Messages can be reviewed even when the player has stopped sharing their stats.

The displayed turn and the inbox refresh independently. If a submission is temporarily disabled, wait for both to show the same turn or choose **Refresh inbox**. A draft started on an earlier turn needs review before sending. Each selection has its own sharing permission, even when a player switches back to the same character. Reload the encounter if the lineup changes during setup.

**Changing players during a fight** ends the old selection’s access and sharing. Combat cards already deployed, including reserves, remain snapshots under GM control. Review the lineup before admitting a reserve whose player has left. When the same character is selected again, their existing turn stays in place.

**Owner confirmation** keeps private sheets independent. The GM can offer damage, healing, a condition or XP. Pending offers appear oldest first. The owner’s sheet checks healing limits and any applicable magical healing adjustments. The player can dismiss the offer or preview the exact changes before confirming. If the GM undoes a related decision, pending offers are withdrawn and accepted ones prompt a correction. The owner checks their sheet history before correcting it. Changing the selected character retires the old seat and its messages.

**GM rulings** cover uncertain detection, an actor’s opportunity to signal, terrain, cover, special senses, legal reactions, the permitted use of a Quickened action, unusual damage exceptions, non-basic save effects, hazard routines and morale. Under **Extra damage and traits**, add up to eight components to a single blow. Check the [damage preview](gm-action-audit.md#a-worked-strike) before resolving. The tools use recorded positions and distances without simulating a map. Proficiency without Level uses its alternate creature XP table. Review proficiency adjustments on individual cards and the standard hazard costs separately.

**History** records the party’s outcome, who arrived, which challenges they overcame, treasure, elapsed time, alerts and consequences. The GM decides when abilities refresh and effects end. A missing or dead member stays on the group roster and keeps their last known post. The GM can restore an individual for future encounters. A new copy from a template starts fresh. Removing a history entry leaves accumulated time and NPCs intact. Each of the latest 40 entries includes up to 60 combat log lines.

## Verification

The [GM rules audit](gm-rules-audit.md) links the sources, table decisions and repeatable checks. The [turn audit](gm-turn-audit.md) covers linked creatures, recovery and effects. The [combat action audit](gm-action-audit.md) covers hit resolution, responses and defeat.

- [NPCs](../tests/npcs.test.ts) and [budgets](../tests/encounters.test.ts) cover role defaults, adjustment boundaries, waves, hazards, solo scaling and degree-of-success odds.
- [North Gate](../tests/north-gate.test.ts) runs the silent and raised alarm versions through round 3. [Engagement](../tests/engagement.test.ts) covers sight, alternate routes, interrupted signals and overlapping groups.
- [Initiative](../tests/initiative.test.ts), [combat actions](../tests/combat.test.ts) and [damage](../tests/battle-damage.test.ts) cover turn sequencing, interruptions, effects, recovery and defeat.
- [Deployment](../tests/encounter-plan.test.ts) and [aftermath](../tests/aftermath.test.ts) cover recurring NPCs, actual arrivals, rewards and the next encounter.
- [Session](../tests/gm-session.test.ts), [visibility](../tests/participation.test.ts) and [table](../tests/table.test.ts) tests cover privacy, competing changes, owner approval and undo. [Browser scenarios](../tests/gm-console.e2e.ts) run on desktop and phone.
