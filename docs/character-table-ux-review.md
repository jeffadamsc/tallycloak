# Table play UX review

**22 December 2026 · Tallycloak `1ec6e26`** · [Scenario library](character-play-ux.md) · [Earlier automated review](character-play-ux-review.md) · [Creation field notes](character-creation-ux-review.md)

**Follow-up** · [Fixes and regression checks](#fixes-and-regression-checks) cover both reviews. The field notes below describe the original build.

**The imported Staff of Air could be consumed like a potion.** Both agents canceled. On separate disposable copies the staff disappeared after confirmation and reload. At level 5, adding a new spell before adding its pool also allowed repeated casts without spending a slot. These are the two most consequential results for the imported Imperial sorcerer.

## Coverage

Two agents attempted the [five planned sessions](character-play-ux.md#two-agent-sessions) independently using Chromium. They tested 46 distinct cards, ten on both layouts. Each worked in a private temporary roster with the [fictional Reed export](../tests/imperial-sorcerer.ts). The desktop used a mouse at 1366 × 900. The phone emulated touch at 390 × 844 without a native keyboard. These are agent observations from one run per assignment.

| Layout | Attempts | Direct | With friction | Blocked |
| --- | --- | --- | --- | --- |
| Desktop | 28 | 18 | 8 | 2 |
| Phone | 28 | 15 | 12 | 1 |
| Both | 56 | 33 | 20 | 3 |

Direct means the player completed the brief without a reported detour. Friction includes a workaround, missing explanation or unexpected manual step. Blocked means the intended result could not be reached. Manual table rulings are normal in some scenarios. A missing automatic result alone does not establish a rules error.

The agents covered 21 of the 37 sorcerer and spell cards. I ran the [other 16](#additional-sorcerer-checks) as scripted observer checks on both layouts. Together these cover all 24 S cards and all 13 P cards, with 62 unique scenarios across this sweep. The rest of the 289-card library was outside this pass.

The separate observer run exercised 28 checks on each layout, including the 16 additional scenarios and targeted reproductions. I also compared the two Defend paths on each layout. A completed reproduction can confirm a bug. These checks are excluded from the agent totals.

Local evidence is in `test-results/table-sweep/report.html`. Search by ID or filter by layout and result. The gallery includes 221 distinct captures from the players and follow-ups. Generated files are outside Git. The findings and per-attempt records below stand on their own.

## What to fix first

### 1. Protect equipment during activation · S20

Both agents stopped when **Use Staff of Air** offered to consume the last copy. On a separate disposable character, I confirmed the action. The preview showed **Staff of Air 1 → 0** and one used investment slot. After reload the item was gone from Inventory on both layouts. Undo restored it. Changing its category from Other to Staves first also failed with “Keep the staff’s original category.”

**To keep the staff**, open Inventory, manage the staff and turn on **Track item charges**. Enter the counts agreed with the GM. Testing with two charges, I spent one, reloaded and found one charge and the staff intact. Undo restored the charge. This supplies a counter only. Preparation and the list of spells still require manual tracking.

Import a staff and use it from Overview. A normal activation should preserve the item and its investment, with any cost charged to the selected spell or item resource. Include an unsupported staff and an actual single-use potion as controls.

### 2. Explain what reviewing an imported character enables · S02, S14, S19, S24

The phone agent started from the imported sheet. Build showed spell attack +9 and spell DC 19. Overview showed “Arcana —” and “Reflex DC —”. The cast dialog omitted the DC. The profile prompt explicitly said “Skip this if you manage levels in Pathbuilder.” The desktop agent reviewed immediately and never encountered the discrepancy. I reproduced it on both layouts. Confirming the profile under **Build → Review current level** restored both Arcana +9 and DC 19.

That review did not expose signature controls. Force Barrage stayed at rank 1 on the imported character. A newly built level 3 Imperial sorcerer selected it as a signature and cast it at rank 2 without spending rank 1. On the import, advancing to level 5 showed **4 / 4 / 3** daily slots in the level form. The saved sheet still showed capacities of 4 and 3 with no rank 3 group. Cantrips heightened to rank 3. Familiar defenses changed, but maximum HP stayed at 15.

On fresh copies of the level 5 import, I used Add spell, chose rank 3, entered Fireball and left the suggested **No tracked cost**. Review omitted the rank and cost. The saved group said “No slot cost.” Both devices accepted a fourth cast despite the three slots in the level plan.

**To track the new rank manually**, open Overview and expand Resources. Edit the rank 2 maximum separately from its remaining uses. Create a daily resource named `Sorcerer 1 · R3` with the agreed maximum and remaining counts. Choose it under Cost per cast when adding each new spell. On both layouts a rank 3 cast went from 3/3 to 2/3 while both lower ranks remained at 3/4. Undo restored only rank 3. Edit familiar also allowed a separate maximum. Changing it to 25 in this example kept current HP at 15.

Compare a fresh import, a reviewed import and the guided version. Before spending a slot, make clear which values are awaiting confirmation. Verify signature selection, the new rank, spent slots and a wounded familiar through advance, reload and undo. Include a user who chooses to keep managing levels elsewhere.

### 3. Match spell guidance to the selected targets · P01, P09, P13

Electric Arc describes one or two targets. **Check limits** showed one target, distance and one save result. A second save selection replaced the first. The desktop agent tracked separate outcomes manually. Force Barrage accepted two targets and recorded two in review, but the cast screen still said all three shards went to one target. The player split damage in a note.

Ancestral Memories’ **Enemy save** option described a −1 penalty to one enemy’s next save. The only self-tracking option put a generic reminder on the caster. Electric Arc asked for the same Reflex DC 19 before and after expiry. The unchanged DC is appropriate for a penalty to the enemy’s roll. The player still needed to remember the penalty, recipient and whether it had already been used.

Select two targets with opposite outcomes. Check the per-target record or explicit manual instructions, then change target count. Verify that costs are paid once. Test an early use and an unused expiry of the enemy-save benefit separately.

### 4. Make custom reminders distinguishable before confirmation · K18

The phone agent entered “fear” with value 2. I repeated the comparison on both layouts. The app saved a manual marker, left Arcana at +9 and kept the marker after two turns. Using **Frightened** with value 2 produced +7 immediately, +8 after one turn and +9 after two. Reload preserved both behaviors.

During entry, distinguish an unrecognized label from a named condition and offer likely matches without preventing a custom effect. Include the same condition entered in lowercase, a custom name and a canceled turn advance.

### 5. Connect action entries to related workflows · X63, X60, E07, S22

- **Defend.** The phone agent entered combat and found no additional AC. I compared both paths with a fighter carrying a steel shield. The standalone Defend action advanced time but left AC at 18 throughout. Under Travel & hazards, one minute of Defend raised AC to 20 and the encounter preview explicitly ended it at the start of turn one, returning to 18. Test the effect **before** the first turn. Raising a shield separately is a different action.
- **Learn a Spell.** A successful check did not add the scroll to the wizard’s book. Using Record spell separately worked. Make the handoff visible on success and check that a retry cannot add the same spell twice.
- **Repeat saves.** The desktop player’s custom poison needed a manual save before resolving fire. The UI asks the GM to track the interval for a custom affliction. I repeated the challenge with a scheduled Petrify save and persistent fire. The save resolved on turn 1 at 30 HP. The next confirmation applied 3 damage, cleared the fire and advanced to turn 2 exactly once. Reload retained 27 HP. Undo returned to turn 1 at 30 HP.
- **Snaptongue.** Overview gave generic guidance. Reference explained that the tongue can deliver touch spells and simple Interact actions but cannot hold objects or perform checks. Direct players to that entry before asking them to supply a custom cost.

### Controls worth retaining

- **S01 and S02.** Confirming the current profile on a separately tested wounded import kept 19/30 HP, familiar 11/15, daily slots 2/4 and 1/3 and zero focus. Undo removed the calculated action DC without refilling anything.
- **S06, S09, K11 and K42.** Canceling a potion kept both the item and the damage. Undo restored the dose. Blindness and fear ended independently. A second knockout while wounded increased Dying.
- **C03 and C04.** An already spent reaction prevented a second Nimble Dodge. Refocus restored Force Bolt without changing either prepared copy of Fear.

## Agent attempts

These notes preserve each player’s route and reported outcome. The checks above include follow-up evidence collected separately.

### Bring a character to the table

| ID | Layout | Outcome | Evidence |
| --- | --- | --- | --- |
| S01 | Desktop | Direct | Import review let me set current HP and pools separately. Reload showed 19/30, R1 2/4, R2 1/3, Focus 0/1. Companions showed Midge 11/15. Inventory held five torches, ten chalk, a staff and three potions. |
| S01 | Phone | Direct | Expected separate starting pools. Review accepted 19/30 HP, Midge 11/15, 2/4 and 1/3 slots, 0/1 focus. All matched on reload. Inventory had 5 torches, 10 chalk, 3 potions, staff, backpack and 2 gp 4 sp. |
| S02 | Desktop | Direct | Full fresh import, Build → Review current level → confirm. Reload showed Reed, level 3 Imperial Snaptongue Tripkee, Scholar (Occultism), HP 30, AC 17, Fort +6, Reflex +7, Will +7, Arcana Expert +9, spell attack +9 and DC 19. Croak Talker, Familiar, Bon Mot, Assurance and Toughness matched. Midge 15/15 had Amphibious and Darkvision. |
| S02 | Phone | Friction | Full import had 30 HP, AC 17, saves +6/+7/+7 and Midge 15/15 with Amphibious and Darkvision. Expected expert Arcana and spell DC in actions, initially both — while Build said +9/DC 19. “Skip this if you manage levels in Pathbuilder” obscured that Review current level unlocked both after confirmation and reload. Level 3 Snaptongue Tripkee, Scholar (Occultism), Imperial, Assurance, Croak Talker, Bon Mot, Familiar and Toughness matched. |
| S19 | Desktop | Blocked | Expected a signature choice. Reviewed imported character lists Signature Spells, but Spells offers Cast and Remove, casting fixes rank 1, and Add spell at R2 only offers a separate entry. Did not fake the signature or spend a slot. |
| S14 | Desktop | Direct | New Imperial Tripkee Ripple. Review explicitly directed me to Spells. Marked Force Barrage ☆ Signature and selected Cast rank 2. Two actions rolled 4 damage. Reload showed R1 4/4, R2 2/3. Undo restored R2 3/3. |
| S20 | Desktop | Blocked | Expected daily preparation and casting. Staff arrived as invested Other. Manage → Staves → Review item rejected it with “Keep the staff’s original category.” Overview offered “Consumes 1 · 1 left” with no staff spells. Cancelled before consuming it. |
| S20 | Phone | Blocked | Expected preparation and spell charges. Imported Staff of Air was Equipped, Invested, Other. Changing to Staves failed “Keep the staff’s original category.” Spells had no staff option. Use said “Consumes 1 · 1 left” so I canceled. |
| S23 | Desktop | Direct | Inventory showed “Invested · 2 active · 2 / 10 today.” Manage Torch → Split off 1 → Carried left four in Backpack, one carried. Undid it. |
| S23 | Phone | Direct | Wallet showed 2 active, 2/10 today. Manage Torch → Carried and Split off 1 gave the expected 4 in Backpack and 1 Carried after reload. Undo reunited all 5. |
| S22 | Phone | Friction | Expected retrieval under Snaptongue. Got “Recorded feat” and Choose cost. Reference described simple Interact. Logged pulling a light key into hand via Interact, 1 action, survived reload. Croak Talker allowed a spoken question to amphibian with “No separate action cost” at table. |
| S12 | Phone | Direct | Expected 1 action to grant 2. In encounter Companions → Command Midge took Reed 3→2, Midge 0→2. Move, reload, Move gave 1 then 0 left. Undo restored 1. |

### Fight across a flooded bridge

| ID | Layout | Outcome | Evidence |
| --- | --- | --- | --- |
| S10 | Desktop | Direct | Inspected Spell attack and Enemy save. Selected Spell attack and checked Apply to me. Focus 1 → 0, actions 3 → 2 → 0 with Electric Arc. Its Reflex DC stayed 19. The manual timer expired next turn. |
| S10 | Phone | Direct | Inspected +1 next spell attack and −1 enemy save. Checked Apply to me for attack mode, paid 1 focus and 1 action. Electric Arc spent remaining 2, still Reflex DC 19 as expected, failure rolled 6. Reload showed memory timer still present and focus 0/1. |
| P01 | Desktop | Friction | “One or two targets” but Check limits said “1 target” and only offered distance. One Reflex outcome. Recorded opposite saves manually from 8 damage as 8 and 4. A third foe in notes passed review, so I removed it via Edit. |
| S15 | Desktop | Direct | Three successive turns using Actions to spend showed 1d4+1, 2d4+2, 3d4+3. Actions left 2, 1, 0 and R1 4 → 3 → 2 → 1. |
| P09 | Desktop | Friction | The three-action cast accepted Number of targets 2, still said “all 3 shards to one target.” Split the rolled 6 as 4 and 2 manually in Target or outcome. |
| S17 | Desktop | Direct | Guard Will Failure, Track Sustain, R2 3 → 2, two actions. Used named Sustain next turn for one action. Skipping it let the timer expire at turn 8. |
| S17 | Phone | Direct | Guard failed Will, noted slowed 1 and no reactions. Checked Track Sustain, spent 2 actions and R2 3→2. Used named Sustain for 1 next turn. Reload kept reminder. Skipping next sustain expired it on turn 4. |
| K37 | Desktop | Direct | Stupefied 2 gated Electric Arc on DC 7. Entered 5. Review marked Disrupted and spent two actions, one left after reload. Undid cast then condition. |
| P06 | Phone | Friction | Expected an image timer and disbelief on touch. Text explained “Touch or Seek allows disbelief.” Checked “Apply to me” to time a door image, recorded pursuer disbelieved at table (20 vs 19). Spent 2 actions and one R1, 100 rounds on reload. Undid. |
| S18 | Phone | Direct | Figment Sound and Grease Surface → Item changed instructions. Canceled both, still had all 3 actions and 4 R1. Cast Thunderstrike instead in P07. |
| P07 | Phone | Direct | Expected separate rolls. Metal armor prompt −1 made 19 fail vs DC 19. Rolled 10 electricity and 4 sonic. Applied 2 sonic resistance and clumsy 1 at table, recorded note, paid 2 actions and R1 4→3 on reload. Undid. |
| K18 | Phone | Friction | Typed “fear” and 2. Stayed “fear 2 Manual tracking” across two turns and reload, Arcana +9. Re-entered as “Frightened” to get expected 2→1 (+8 Arcana after reload)→removed (+9). |

### Survive the aftermath

| ID | Layout | Outcome | Evidence |
| --- | --- | --- | --- |
| S06 | Desktop | Direct | Damage 11. Cancel preserved HP 19 and the potion. Reopened and entered 6 under physical total, then Roll. Confirm spent the potion. Reload HP 25. Undo returned HP 19 and the item. |
| S06 | Phone | Direct | Took 11. Cancel left HP 19/30 and one minor potion. Entered physical total 6 and tapped Roll. Reload showed 25 HP and no potion. Undo restored both, Redo reapplied. |
| E06 | Desktop | Direct | Persistent fire 1d8 then 2d4 prompted “The GM chose the new amount.” As GM chose 2d4. Only that fire entry remained. |
| E07 | Desktop | Friction | Used a one-round poison interval per GM. Next turn prompted only for fire. Cancelled, opened the stage 1 affliction manually, saved 22 vs 15 to end it, then Next turn dealt 5 and ended fire on 18. HP 25, turn 2. |
| K11 | Desktop | Direct | Lethal 25 at 25 HP gave Dying 1, prone, unconscious and dropped staff. Reload confirmed 0 HP. Fresh full import critical 30 at 30 HP gave Dying 2. Undid both. |
| S04 | Desktop | Friction | After one R1 and focus cast, Refocus restored only focus in ten minutes. Long Rest was a GM override with preparations and clock off by default. Checked both, eight hours plus one hour. Reload showed R1 4/4 and focus 1/1, still Day 1 at 17:10 from 08:10. |
| S04 | Phone | Direct | Force Barrage spent R1 and Ancestral Memories spent focus. Refocus added 10 minutes and restored only focus. Moved to evening, 8-hour Overnight rest healed 3 and left R1 3/4. One-hour Daily preparations restored 4/4 and 3/3 on Day 2 after reload. |
| S24 | Desktop | Friction | Used two GM milestones on the reviewed import. At 5, “Daily slots by rank · 4 / 4 / 3” but only free text for spells. Entered Haste and Fireball, exchanged Wis for Str. Level 5, 51 HP, notes and boosts persisted. No castable new spells or rank 3 pool. Only R1 4/4 and R2 3/3. Review explicitly required manual reconciliation. |
| S24 | Phone | Friction | Plan ahead was projection only. Used milestones for 4 and 5, added Mirror Image separately at 4, typed Fireball, Haste, Slow and changed Wisdom boost to Strength. Choices stayed as notes. At 5 expected advertised 4/4/3 slots, got 4/3 and no R3. Review cautioned manual reconciliation. Edited R2, added daily Sorcerer 1 · R3 in Resources and added all three spells individually. Reload then showed 4/4/3 and casting controls. |
| S08 | Phone | Friction | Applied Invisibility, R2 2→1. Expected a 10-minute break to advance time. Short Rest default explicitly kept timers unchanged. Ticked Advance game clock. Reload 08:10:42 with no effect. First Undo restored 08:00:42 and Invisible, second restored slot and cleared effect. |
| S09 | Phone | Direct | Canceled Next turn preview. Frightened 2, Blinded and Arcana +7 stayed. Confirmed next turn, reloaded with Frightened 1 and +8, blindness gone. Second turn cleared both as expected. |
| K42 | Phone | Direct | 25 damage to zero gave Dying 1. Heal 6 removed Dying and Unconscious, added Wounded 1. Another 6 damage before treatment gave Dying 2 on reload. Undid all three. |

### Build a second character

| ID | Layout | Outcome | Evidence |
| --- | --- | --- | --- |
| 02 | Desktop | Direct | Class browser mentioned sneak attacks for Rogue. Tripkee was described as small. Chose Scout, Thief and suggested gear. Saved Small, +7 Stealth and Thievery, Sneak, Escape and Pick a Lock with thieves’ toolkit. |
| C03 | Desktop | Direct | Used Nimble Dodge as the reaction against an attack of 19, applying the stated +2 to AC 18 for that hit at the table. Attempting it again said “Reaction spent” and disabled Review. |
| A02 | Desktop | Friction | Armored Forge Dwarf, Fire 1. Travel & hazards → Weather and exposure required a GM category. Used Severe heat for 60 minutes in a breastplate. Entered 5 fire, lost 4. No visible adjustment guidance for heritage or armor in this panel. |
| X39 | Desktop | Friction | Use Steal provided Thievery +7 and explained Perception DC. Entered 12 vs 15, success at 19. I named the merchant key in notes, ruled it unnoticed and found no new key in Inventory. |
| X57 | Desktop | Friction | Expected lock progress and a broken pick. Three Pick a Lock rolls at DC 15 logged 19 success, natural 1 critical failure, 20 success, two actions each. I recorded two required successes and a spare pick in notes. Reload showed the log, toolkit still intact. |
| 13 | Phone | Direct | Battle Magic selected. In Review replaced Force Barrage with Fear. Reload showed Copy 1 of 2 and Copy 2 of 2, Breathe Fire 1/1 curriculum, Shield and other cantrips, Force Bolt, and Alarm available via Prepare in Spellbook. |
| C04 | Phone | Direct | Used the same Umbral Gnome wizard. Force Bolt hit automatically for 5, focus 1→0. Refocus advanced 08:00→08:10. Reload showed 1/1 focus and both Fear copies still prepared. |
| A04 | Phone | Friction | Expected daylight hiding guidance and underground vision. Heritage help described changing colors to match surroundings and Umbral darkvision. Selected Umbral and verified Darkvision. Chameleon Reference said only “Gnome heritage”, leaving Hide mechanics to the GM. |
| X60 | Phone | Friction | Used a fictional GM-granted rare rank 1 Bridge Echo scroll and supplied materials. Learn a Spell asked for time and DC, 60 minutes and Arcana 13+7 vs 15 succeeded. Spellbook stayed 17. Separately used Record spell. Reload showed 18 and Bridge Echo available to Prepare. Rarity and costs left to table. |
| X63 | Phone | Friction | Equipped 2 gp steel shield. One minute Defend then encounter left AC 15 and no shield effect. Undid encounter entry. Used Raise a Shield separately before entering. Reload showed AC 17, +2 for one round and all three actions. |

### Carry on with a new group

| ID | Layout | Outcome | Evidence |
| --- | --- | --- | --- |
| C24 | Desktop | Direct | Dwarf magus combined Longsword and Telekinetic Projectile. Attack 19, damage 8 + 8, two actions and two attacks counted. Next turn showed “Spellstrike expended” with a Recharge button. Spent one action, repeated for 9 + 8 and ended with none left. |
| C26 | Desktop | Direct | Chose The Silent Whisper and Daze for a gnome psychic. Failed Will saves on successive turns. Normal 2 mental damage, Amped 3, each two actions. Both showed 1d6. Only Amp spent focus, 2 → 1 after reload. |
| A17 | Desktop | Direct | Coral Athamaru with natural armor AC 18. Travel & hazards → Movement gave Stride 20 feet and Swim 25. Applied aquatic defenses on entering water, removed them manually when leaving. |
| X52 | Desktop | Direct | Ready Step with “Alarm sounds” spent two actions and ended the turn. On trigger, Readied action spent the reaction and ended Step. Second Ready with no trigger expired on next turn. Three actions and reaction available. |
| E14 | Desktop | Direct | Downloaded after Step on turn 3. Restore copy preserved two actions after reload. Undo and another reload showed three actions and “Undid · Step.” Switched back to original and verified it still had two. |
| E14 | Phone | Direct | Downloaded Tide’s backup with 1 action left. Restored separate copy with four events. Reload kept the round. Undo reversed Stride and reload showed 2 actions on copy. Switched to original and reloaded, still 1 action. |
| C28 | Phone | Friction | Halfling Summoner spent 1 action on Boost Eidolon for one round. Expected a companion Strike, found only primary trait assignment and shared HP controls. Used Custom action with attack trait, GM attack 12+7 vs 15, recorded +2 for a single damage die. Spent another action. Beast took 5 and both sheets showed 12/17 after reload. Undo restored 17. |
| C29 | Phone | Friction | Leshy Thaumaturge Diverse Lore said −2 outside specialty. Recall Knowledge → Esoteric Lore still said “GM rolls Esoteric Lore +7”. Logged adjusted +5 vs DC 15 for an obscure gear trap, 1 action. Reload retained the secret-check instruction. GM resolved the hazard manually. |
| A20 | Phone | Friction | Reef Merfolk Build details listed Swim 25 ft, Hydration at 24/48 hours, Amphibious. Overview showed 5 ft and Poison 1. Swim required a roll, used Athletics 19 vs DC 15 in surf. Logged 25 ft then Stride 5 ft onto dry dock and a manual hydration reminder. Reload showed 1 action left. |
| X84 | Phone | Direct | Reed’s Force Barrage preview changed from 1 shard 1d4+1 to 3 shards 3d4+3. Cast for 11 damage. Reload showed R1 3/4 and no actions. Undo brought back slot and all three actions. |

## Additional sorcerer checks

Each row below was inspected on both layouts. Verified means the checked behavior matched the brief. Manual means a player or GM supplies part of the result. A gap marks missing or ambiguous guidance. These scripted cases are separate from the agents’ attempts.

| ID | Result | What happened |
| --- | --- | --- |
| S03 | Verified | Cast all 13 spells. Daily counters reached 0/4 and 0/3 and focus reached 0/1. After reload, undo reopened focus alone and redo closed it. Electric Arc remained usable. |
| S05 | Verified | Assurance succeeded against DC 15 without a die. Bon Mot at DC 35 with a natural 1 showed a −2 penalty for the caster. Reload retained the effect and two actions. Undo removed it and returned the action. |
| S07 | Manual | Preview showed 30 → 38 HP and 17 → 18 AC. It warned about armor caps, subclass exceptions and spell pools. Level 4 persisted. Undo returned level 3 and all 13 spells. |
| S11 | Verified | Inspected every spell from Overview and closed each without casting. After reload, three actions and all three resource pools were intact. |
| S13 | Verified | Gecko Potion added five minutes of climbing help. Shared Memories spent a dose without a second timer. Two undos restored the doses in reverse order and removed the benefit. |
| S16 | Verified | A natural 20 plus 9 against DC 15 was too weak for rank 6. Correcting the rank to 4 changed the same roll to Counteracted. One slot was spent and undo restored it. |
| S21 | Gap | Neither passive appeared in action search. Reference gave related entries for Blood Magic and no entries for Sorcerous Potency. A two-action Force Barrage displayed 2d4+2 and spent one rank 1 slot without explaining either benefit. The player could not tell what to add. |
| P02 | Manual | The spell described light Bulk, 30-foot range and 20-foot movement. A heavy chest is outside that guidance. The GM tracks the object. Sustain cost one action, skipping it ended the timer and undo restored it. |
| P03 | Manual | Chose Sound for footsteps. The dialog described a wordless sound, +2 to Create a Diversion and disbelief. Confirming the basic cast logged Figment without adding a condition. Resolving the sentry was left to the table. |
| P04 | Manual | Warming food and making a trinket share one description. Applying the effect added a ten-minute manual timer. A second cast left one generic timer. The player must remember what each cast did. |
| P05 | Verified | Detect Magic showed a 30-foot emanation and the option to ignore known effects. After casting and reloading, the daily pool remained full. Identifying the item is a separate decision. |
| P08 | Verified | Surface failure showed Prone. Switching to Item removed it and explained the held-item penalty. Confirmed the item result, checked 3/4 after reload and undid it. |
| P10 | Manual | A successful save and a critical failure both showed an upkeep timer. The latter added Prone to review. The GM tracks the target’s actions and reactions. Letting upkeep lapse cleared the reminder and undo restored it. |
| P11 | Manual | Leaving Apply to me off spent a slot and left the caster visible after reload. The casting instructions explained hostile actions. The ally or GM has to end the effect early on the ally’s sheet. |
| P12 | Manual | Dispel Magic described ten minutes of suppression for an unattended item. A roll of 29 counteracted a rank 2 effect. The confirmation recorded the counteract result without distinguishing the item from a spell or starting a suppression timer. |
| P13 | Gap | Enemy save described a −1 on one enemy’s next save. Apply to me put a generic one-round reminder on the caster. Electric Arc asked for Reflex DC 19 on both turns with no penalty reminder. The marker remained after the first save and disappeared on Next turn. The player has to tell the GM when it applies. |

## Fixes and regression checks

**22 December 2026 · Follow-up to both play reviews.** The rows below describe the changes. The original player results and workaround notes above remain as observed. These are automated retests using fictional characters. A new blind session would measure whether players still take the same detours.

| Cases | Player workflow after the fix | Regression checks |
| --- | --- | --- |
| S02, S07, S14, S19, S24 | Review an import to enable calculated checks and DCs. Select a signature from the correct numbered source. Advance through levels 4 and 5, fill new ranks now or later, and keep spent slots and familiar wounds. A new ranked spell requires a resource or explicit at-will confirmation. | [Imported casting](../tests/imported-spells.e2e.ts), [pool isolation](../tests/imported-spells.test.ts), [Imperial checkpoints](../tests/imperial-sorcerer.e2e.ts) |
| S20 | Prepare the Staff of Air, cast from its list and spend charges. An older copy under Other can be prepared or reclassified. Manual counters remain separate. Single-use gear must be identified as consumable. | [Staff handling](../tests/staves.test.ts), [unlisted staff](../tests/staves.e2e.ts), [custom equipment](../tests/market.test.ts), [S20 on both layouts](../tests/imperial-sorcerer.e2e.ts) |
| S10, S15, S21, P01, P07, P09, P13 | Choose an Imperial defense when eligible. Check which formulas include Sorcerous Potency. Split Force Barrage shards or resolve two Electric Arc saves with one cost. Name the enemy affected by Ancestral Memories and record use or let the reminder expire. | [Targeting and reminders](../tests/spell-targets.e2e.ts), [bonus calculations](../tests/spell-targets.test.ts) |
| S17, P02–P04, P06, P10–P12 | Track a named object, illusion, ally or suppressed item. Choose spell variants and distinguish multiple timers. Use the named Sustain once. Critical success against Laughing Fit skips upkeep. | [Spell workflows](../tests/spell-targets.e2e.ts), [S17](../tests/imperial-sorcerer.e2e.ts) |
| S21, S22, A04 | Find Blood Magic, Sorcerous Potency, Snaptongue and Chameleon in Reference or on a character who has them. Open Interact from Snaptongue. | [Reference and actions](../tests/table-benefits.test.ts), [search](../tests/imperial-sorcerer.e2e.ts) |
| S04, S08, S09, K18 | See when timers stay active or daily uses stay spent. Choose to advance time. Keep a custom marker or accept the suggestion to use Frightened without retyping its value. | [Clock, cancellation and decay](../tests/imperial-sorcerer.e2e.ts) |
| E07 | Set a fixed save interval on a custom affliction. At the turn boundary resolve the save, then persistent fire. Reload and undo the single advance. | [Repeated stages](../tests/afflictions.test.ts), [turn order](../tests/table-play.e2e.ts) |
| X39, X57, X60, X63 | Add an item after Steal, track successes by lock and replace a broken pick, record a learned spell once, and use Defend through either route before combat. | [Action results](../tests/use-action.e2e.ts), [lock progress](../tests/play.test.ts) |
| S12, C28, C29 | Check the familiar action count, Strike with a boosted eidolon using shared actions and attack penalties, and apply Diverse Lore to a secret or public check outside its specialty. | [Minions](../tests/minions.e2e.ts), [eidolon and lore](../tests/use-action.e2e.ts), [attack math](../tests/companions.test.ts) |
| A02, A20 | See worn armor and Forge Dwarf guidance before choosing the heat category. Swim using the listed Speed, optionally roll, and track time out of water with a Fortitude penalty at 24 hours and a suffocation prompt at 48. | [Environment workflows](../tests/table-play.e2e.ts), [hydration thresholds](../tests/table-benefits.test.ts) |

See the [player audit](player-rules-audit.md#table-play-follow-up) for the decisions that still need a player or GM and the [repeatable commands](character-play-ux.md#repeat-the-automated-checks) for running the checks again.

### Automated retest

The working tree passed TypeScript, formatting, 902 Node tests and 30 DOM tests. Node coverage reached 99.79% of lines, 98.32% of branches and 99.01% of functions. The action audit, rule queue and player audit completed successfully.

All 898 discovered Chromium cases had a matching pass on the same production bundle. Three independent in-memory servers split the main run. One phone case timed out waiting for Build during the Orc heritage change. It passed in isolation. The unlisted-staff case ran separately on both layouts. The combined coverage check reached all 7 pages and 52 panels on each layout and 24,883 of 27,062 mapped UI lines (91.95%).

The build generator checked 40,832 level 1 defaults, 638 commoner transitions and 87 Stamina and Mythic progressions. It completed 4,004 level 1–20 plans in each of three configurations and 812 dual-class pairings each with default and combined options.

The retest covers both layouts and the permanent regression suite. It does not count as a second blind playthrough of the 289 scenario cards.
