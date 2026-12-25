# Optional maps for encounters

Design proposal for Tallycloak · 25 December 2026

A GM builds a bank once. The party can visit during business hours, return after closing and interrupt a heist. Each encounter supplies the people, their starting positions and any changes to the building. The bank remembers what happened there.

## Decisions from the discussion

- Encounters work without maps. A GM can also start exploration without initiative.
- The map editor builds places. Player starts and NPC or creature placements belong to encounter setup. Every new figure represents a participant.
- An encounter can use a fresh map instance or share an existing one. Several encounters can be present together. The GM decides when each appears.
- The GM can place participants ahead of time or hold them in reserve for later.
- **Apply environmental changes once.** Changes persist in the instance. Ending an encounter preserves the current state of the location, including changes the party made.

## Approaches

An independent copy per encounter makes a fresh scene easy to prepare, but the GM would have to recreate earlier discoveries on a return visit. A single shared copy preserves exploration but makes it hard to reuse a building for an unrelated scene. Support both by letting the GM choose a new or existing instance when attaching a map.

Temporary changes would restore the previous state at the end of a shift. They could also undo a player's actions. The chosen approach applies only the changes the GM selected and leaves them in effect until someone changes them again.

## A day at the bank

| GM action                                | Who is there                                                          | What changes in the bank                                                      |
| ---------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Start Business Hours                     | Manager, tellers, customers and two guards                            | Unlock the front door. Place arriving players at the entrance.                |
| Replace Business Hours with Night Shift  | Staff and customers leave. The same guards take up their night posts. | Close and lock the front door. Keep the party where they are if still inside. |
| Add Midnight Heist alongside Night Shift | Both guards remain. Three thieves wait in reserve.                    | Leave the doors and vault alone.                                              |
| Bring in two thieves through the cellar  | Two thieves appear. The third stays in reserve.                       | The party unlocks the vault during play.                                      |
| Start a new day after the heist          | The GM brings back the day staff.                                     | Unlock the front door. The vault stays unlocked.                              |

If the morning plan explicitly says to lock the vault, the GM sees the current and proposed states and can skip that change. A different branch of the bank can use a fresh instance of the same design with its own vault and exploration history.

## Proposed GM workflow

The following details are recommendations for review.

### Prepare a location

**Maps** holds reusable designs with floors, furnishings, doors, links, discoveries and alternate looks. Remove the **Spawn** tool and figure editing from the design editor. Creating an instance copies the saved design at that revision. Later edits to the library leave existing instances and placements intact.

In an encounter, default to **No map**. **Attach map** offers **New instance** from a design or **Existing instance** from the campaign. Give each instance a name. Keep a single map in front of the players at a time. Switching locations saves the previous one, including its doors, positions, searches and each player's observations. The GM can prepare another location privately.

Keep standalone exploration available from **Maps**. The GM can place current players in the live instance without creating an encounter. To add a cast or save starts for reuse, attach an encounter. No map step is required for roster management, combat, outcomes or sheet play.

### Place participants

Open **Map setup** beside the encounter roster. Drag a participant onto a layer or select their card and tap a point. A GM can move a placement, clear it while keeping the participant, or return someone to reserve. A participant can stay off the board and still take part in the encounter.

- **Party.** Assign starts to selected characters or guests, or leave entry points unassigned for later. Use them for arrivals. When a party returns, offer **Use entry points** or **Resume positions**. Adding another encounter leaves people already on the map in place.
- **NPCs and creatures.** Use the campaign card's miniature and a public name. Allow an encounter-specific alias and appearance for disguises. Use distinct campaign individuals for multiple guards. A recurring individual keeps injuries, conditions and spent resources.
- **Reserves.** Use the roster's reserve setting during setup. Optionally mark an entry point. During play the GM can use that point or choose another. The GM alone sees waiting participants and planned positions. Deploying a figure and entering initiative remain separate decisions.

### Change the scene

Opening a plan to edit it has no effect on play. **Activate** offers to add the encounter alongside the current ones or replace selected encounters. Preview arrivals, departures, moves and environmental changes together. The GM can skip individual environmental changes and hold back arrivals. Apply the confirmed transition in one step so players never see an intermediate room.

| State     | Effect on the instance                                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Prepared  | Private setup only.                                                                                                                         |
| Active    | Deployed participants are present. Normal sight and concealment apply.                                                                      |
| Suspended | Save positions and remaining reserves. Withdraw figures unique to this encounter. Resume restores the cast without repeating setup changes. |
| Completed | Retire this occurrence. Keep the plan available to run again and preserve the location.                                                     |

Replacement suspends the outgoing encounters by default. To keep a departing NPC, include them in a continuing encounter or keep their encounter active. Starting a new shift from a suspended plan retires its previous occurrence after confirmation, uses the saved setup and previews its changes again. Reload, resume and retry never start a new occurrence. Editing a plan affects future starts. Live moves affect the current visit.

Keep one live figure per campaign individual in an instance. If a guard belongs to both shifts, offer **Keep position** or **Move to new post** in the preview. Keep the guard while any active encounter still needs them. Flag unavailable NPCs and obstructed starts for the GM to resolve or skip. Never revive a defeated NPC or relocate players automatically.

If two active plans disagree about a guard's role, the GM chooses which assignment governs that individual. Preview the differences in side, controller, arrival conditions and public appearance. Validate the chosen assignment as a whole. Save the choice for the current scene and leave both plans intact. Revisit the choice if the governing assignment leaves. A combatant already taking turns retains their combat state.

### Change the environment

Save only explicit instructions, such as “close and lock the front door”, “switch the lobby to Night”, “reveal the passage” or “arm the vault trap”. Omitted properties keep their current values. Resolve the chosen layer look first, then target objects within that look. Show any figures stranded by a change of look. Preserve each look's separate discoveries and door states.

Treat a trap's armed state as private GM information, independent of visibility and encounter XP. The GM rules on triggers and consequences. Rehiding a secret requires its search settings and invalidates old reveal permissions for it. Preserve what each player already remembers until they observe the area again.

### When a fight starts

Keep one initiative order. The GM can pick combatants from multiple active encounters at the location, then bring in reinforcements through the existing confirmation flow. Keep the plan that started the fight as the source of the objective and budget settings. Count each individual once. Respect signals, arrival rules and minion controllers. Preserve the full prepared rosters and any uninvolved bystanders. Track the source of each hazard so any credit goes back to the correct plan.

Starting initiative leaves a visible guard's miniature in place. The map shows only the public appearance within each player's sight. A hidden initiative entry stays off the public turn list. Use the disguise for an anonymous entry and require an explicit GM reveal before publishing a real name. Revealing a turn never reveals a location.

The GM may switch the displayed map or continue without one during combat. The fight keeps its original location, initiative and participants. The switch leaves figures where they were and does not recruit anyone from the destination. Finish the fight or resolve a combatant's departure before suspending their last active encounter. Finishing combat records the outcome once and leaves exploration running. Map actions never spend sheet resources or change a player's character.

## Implementation boundaries

- Keep the React setup tools in `apps/web`. Reuse the board, art catalogue and GM roster. Keep placement and transition rules in `packages/domain`. Use the authenticated web `api` helper and check campaign ownership for every GM operation in `apps/api`.
- Separate the plan open in the console from the encounters present in an instance. Keep instance data outside the size-limited GM snapshot. Persist map setup by campaign and plan. Store live occurrences, current positions and environmental state with the instance. An encounter copy gets independent setup and no live occurrence.
- Replace the single campaign map session with named instances and a current location. Scope observations by instance, current seat and layer. Recheck selection and access on every action. Reject requests from a prior visit or selection. Return only the server's `mapView` to each player. Keep private IDs, hidden figures, reserves and unseen changes out of player responses. Keep the projector on `playerDisplay`.
- Check plan and instance revisions together on confirmation. A stale preview requires review. Persist the transition and its receipt atomically so a lost response can be retried safely. Keep GM combat undo separate from subsequent movement and exploration.
- Preserve existing saves. Retain the running map, paused state, checks and observations as an instance. Preserve older design placements separately for GM review. Offer to import linked starts and NPCs into a plan, and to link unassigned figures to campaign individuals or omit them. Leave the original recoverable. Keep existing live figures usable through the transition.

The builder chooses schema names, component boundaries and board gestures within existing conventions. Automatic scheduling, patrol simulation, lighting rules and automatic combat triggers are outside this proposal.

## Acceptance checks

1. Run a mapless encounter and standalone exploration independently. Verify that editing a design or preparing a scene changes neither live play nor player views.
2. Run the bank example across saves, reloads, a lost activation response and a stale preview. Verify that the vault stays unlocked and each guard appears once.
3. Start two encounters together, resolve competing guard assignments, bring in reserves with and without planned points, and start one fight with a subset. Switch the displayed location during combat. Verify disguises, hidden turns, roster membership, initiative, combat history and awards.
4. Revisit two instances made from the same design. Check that each retains its own state and that a changed character selection inherits no previous seat's memory.
5. Check a hidden trap, a changed look, a remembered door and a reserve using separate GM and player sessions. Check that a second campaign cannot access any setup or live state.
6. Upgrade a saved design and a paused map containing linked and standalone figures. Verify recovery, then test placement and activation on desktop and phone.
