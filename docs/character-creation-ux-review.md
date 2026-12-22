# Character creation UX review

**22 December 2026 · Tallycloak `1ab1bd3` · [Scenario plan](character-creation-ux.md)**

Two independent agents completed **10 attempts across 8 scenarios**. All ten characters matched the requested goals after reloading. Six attempts were completed directly and four required detours. The biggest risk was saving plausible defaults in place of choices the player had already made.

The [follow-up review](character-play-ux-review.md) covers first sessions for every class and the Imperial sorcerer workflows on the later build.

## Fixes and regression checks

The findings below describe the original build. The following checks cover the 12 issues from that review. The browser checks use the same desktop and phone layouts as the agents.

| Scenario | What the regression checks protect |
| --- | --- |
| 27 · Edit after review | Changing a name preserves daily preparations, curriculum spells, learned spells and open slots. Changing schools identifies invalid selections and leaves those slots open. |
| 26 · Change class | The elf keeps Diplomacy, the longsword, breastplate and 6 gp. A missing weapon or ammunition triggers a Hunted Shot reminder. A switch to natural armor explains the breastplate refund. |
| 37 · Import | Missing current HP requires an explicit choice. Choosing maximum HP leaves pools alone. Zero survives reload. Two torches count as two items in one stack. |
| 01 · Find gear | All five section buttons fit, including Equipment. The footer tells the player when no gear is selected. |
| 34 · Medic | Searching for Medic shows what counts, what is missing and how to return to level 1. Review and saved history omit empty Dedication rows. |
| 02 · Burglar | “Sneak” finds Rogue. With Quick Jump, both jumps cost one action and omit the run-up. Ordinary Long Jump keeps the run-up. |
| 08 · Swap skills | A missing Skilled Human target gets a warning. Restoring Medicine restores its level 5 upgrade, which appears in review. |
| 13 · Prepare twice | The builder points to spell choices in review. Overview labels both prepared copies individually. |
| 19 · Archer | Inventory identifies the bow that can use the arrows. Moving them to Storage removes that label. |

The focused rerun passed 13 checks per layout. The local report at `test-results/creation-ux/fixes.html` pairs the original screenshots with the retests. Each comparison names the regression check.

Run `npm run e2e -- --output=test-results/creation-retest --grep "Creation UX|Build manages the active|Ancestry boost alternatives|Builder guidance explains"` for the focused browser checks. Run `node --test tests/feat-rules.test.ts tests/pathbuilder.test.ts tests/archetypes.test.ts tests/starting.test.ts` for the action, import, prerequisite and gear checks. Save any earlier screenshots outside Playwright’s output directory before rerunning.

## What the agents achieved

| Scenario | Desktop | Phone | Verified after reload |
| --- | --- | --- | --- |
| 01 · First defender | Completed | Friction | Both Rowans had 20/20 HP, AC 18, a +9 first longsword attack and Shield Block. The phone agent tapped the exposed “E” of Equipment. |
| 02 · Burglar from a concept | — | Friction | Pip was a small Tripkee rogue with Stealth and Thievery +7, thieves’ tools, Scout and Pick a Lock. Finding a class took a second search. |
| 04 · Paper druid | Completed | — | Basalt matched all six modifiers, 21 HP, AC 15, five skills plus Cave Lore, Rock Runner and both Untamed spells. |
| 13 · Prepared wizard | Completed | Completed | Both Quills had Fear twice, Breathe Fire and Shield from the school, plus a spell saved for later. The desktop agent kept Alarm in the book and the phone agent chose Force Barrage. |
| 19 · Archer on 15 gp | — | Completed | Ash had a +7 first shortbow attack, ten arrows, leather armor and a dagger. The 5 gp 3 sp purchase left 9 gp 7 sp. |
| 26 · Change class | Friction | — | Willow kept the name and ancestry. The agent restored Diplomacy manually and selected a shortbow, ten arrows and leather armor. |
| 34 · Free Archetype | Friction | — | Fern had Medic Dedication at 2, Doctor’s Visitation at 4, Expert Medicine +9 and separate fighter feats. The agent had to revisit level 1. |
| 37 · Import mid-session | — | Completed | Mira was a level 3 bard with 19/29 HP, AC 19, 3 gp and two torches. The agent entered 19 HP manually. |

“Friction” means the agent completed the goal after a detour. A dash means that assignment went to the other agent. Observations from successful tasks are included below.

## High priority

### 1. A name correction replaces prepared spells

**27 · Additional review on both devices.** Choose a Battle Magic wizard. In review, change the two rank 1 preparations to Fear and Grease. Choose Edit, change only the surname and return to review. The list silently returns to Force Barrage and Fear. The counter still shows **2/2**. Confirming this version on desktop saved the replacements, which persisted after reload.

**Workaround** — Make all identity edits before choosing spells and recheck each rank after any edit. **Retest** — A name-only edit preserves daily spells, school slots and learned spells. If a change invalidates a selection, identify that selection before confirmation.

### 2. Changing class discards compatible choices

**26 · Desktop, reproduced on phone.** Make an elf fighter with Warrior, replace Society with Diplomacy and buy a longsword and breastplate. At review the character has AC 18 and 6 gp. Change only the class to Ranger. Society returns, Diplomacy disappears and only the sword remains. AC falls to 16 and the wallet goes to 14 gp. The review offers Hunted Shot with no ranged weapon. It gives no list of what changed.

**Workaround** — For an archer, choose Dexterity, restore Diplomacy and select bow equipment again. **Retest** — Retain compatible choices. Summarize losses and refunds, and flag a suggested feat without matching equipment while allowing an intentional gear-free start.

### 3. An omitted current HP value becomes zero

**37 · Phone preview, desktop confirmation.** Paste the [synthetic export](character-creation-ux.md#starting-materials) containing 29 maximum HP and no current HP. The form fills Current HP with 0. Accepting the defaults on desktop saved **0/29** and showed a message about when the character could wake up. The phone agent entered 19 and got the intended result.

**Workaround** — Set current HP explicitly. The full-health checkbox also fills resource pools. **Retest** — If current HP is missing, ask for a value or an explicit full-health choice. Keep an intentional zero available and independent of pool recovery.

## Medium priority

| Scenario and reproduction | Consequence and recovery | Suggested change |
| --- | --- | --- |
| **01 · Phone** — Open the builder at 390 px. The section strip ends with “E”. | Equipment is easy to miss. Tapping that letter or scrolling through the form reaches it. Gear starts unchecked even though other choices are filled. | Keep section names readable, for example by wrapping the row. Show a gear status such as “No gear selected” before review. |
| **34 · Both** — With Warrior and Free Archetype, search the level 2 archetype list for “Medic”. | “No matches for this level” appears even with Battle Medicine suggested in the adjacent level 2 skill slot. Choosing Field Medic at level 1 exposed Medic Dedication at level 2. | Display unavailable dedications with the missing earlier choices and a link back to the relevant level. Show which prerequisites already count. |
| **02 · Both** — Search for “sneak” in the class browser. | “No matches for this level” suggests a level restriction. Searching “rog” finds Rogue, whose description includes “sneak attacks”. | Match descriptions as well as names, or clearly distinguish an unmatched name from a level restriction. |
| **02 · Both** — Save a rogue with Quick Jump and search actions for “jump”. | Long Jump says both “Skip the initial Stride” and “Stride at least 10 feet”. The separate feat description resolves the contradiction. | Show one set of instructions reflecting the chosen feat for both High Jump and Long Jump. |
| **08 · Keyboard follow-up** — On a Skilled Human fighter, replace Medicine with Nature, then swap back. | Medicine is trained again, but the level 5 expert choice changes from Medicine to Stealth and stays there. The review lists skills without the future upgrade. | Flag a changed upgrade, include it in review and let the user restore the original target. |

## Lower priority

- **13 · Both** — Two prepared Fear rows on Overview each read “2/2 left”. Spells shows the shared total correctly. Show the rank total once or label each prepared copy. A cue before review would also help players find the editable spell choices.
- **19 · Phone** — The same ten arrows say “Stowed” in Inventory and “Carried” in Manage item, while the bow lists ten available. Explain whether the stack is available to the weapon.
- **34 · Desktop** — Review and the saved level history show a blank Dedication line below the chosen Medic Dedication. Omit the empty line.
- **37 · Phone** — The summary says “1 items” for two torches. The expanded list correctly shows “Torch × 2”. Label the summary “1 stack” or display the total quantity.

## What worked and how to repeat the review

Keep the live HP, AC and wallet feedback. The druid agent could see exactly when a boost change matched the paper sheet. On touch, tapping an unaffordable healer’s toolkit explained “You need 2 gp 5 sp more.” Keyboard focus explained which skills were required and which could be replaced. The Spells page clearly separated the spellbook, curriculum and daily casts.

The agents used Chromium 160, separate loopback servers with in-memory databases and a new disposable account for each task. They used screenshots, visible controls and browser accessibility text. The desktop viewport was 1366 × 900. The phone used 390 × 844 touch emulation. A physical phone, native soft keyboard, clipboard permissions, combat resolution and human completion times were outside this run. This sample cannot estimate how frequently players will encounter these issues.

Separate checks covered 08 with keyboard only, 20 with touch, 13 at a 683 × 450 layout with double pixel density to approximate 200% desktop zoom, and 27 on both devices. The enlarged layout allowed selecting, saving and verifying both Fear copies. These checks and cross-device reproductions are excluded from the ten agent attempts.

The original local evidence is under `test-results/creation-ux/`. Open `report.html` for the screenshot comparison, or see `desktop/notes.md` and `phone/notes.md` for the agents’ individual accounts. Copy the self-contained HTML elsewhere before clearing test output. Use [the scenario briefs](character-creation-ux.md) for another run.
