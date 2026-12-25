# GM audit of NPCs, creatures and combat

Updated 25 December 2026. The [GM guide](gm-automation.md) explains the current controls. The [baseline](#original-sample-at-c98bf71) below preserves the evidence that led to these changes. Existing customized cards retain their saved actions. Preview a new card to compare generated links, triggers and presets before editing a recurring NPC.

The [roster checks](../tests/encounter-roster.test.ts) cover private skill and saving rolls, condition penalties, manual adjustments and reloads. These rolls leave actions and resources unchanged. [Combat selection](../tests/combat-staging.test.ts) covers selected combatants, group initiative and controller assignments.

[Location combat tests](../tests/location-combat.test.ts) cover a shared guard, selected responders, independent alarms, linked companions, hidden turns and reinforcements. Staging preserves existing combatants' conditions and the initiative order. Placing a miniature spends no resources.

## Current results

The [combat probe](../tools/probe-gm-combat.mjs) checks 16 outcomes. All 14 original discrepancies are covered alongside the two controls. The [combat regressions](../tests/gm-combat.test.ts) also cover interruption, reload, misses, resource costs and later turns.

| Baseline finding | Current handling |
| --- | --- |
| Exceptional effects | A [GM ruling](gm-rulings.md) can replace a single target’s effect even on immunity or a miss, restore the saved result, or replace the entire pending action. Spent costs remain. The [tests](../tests/combat.test.ts) check unaffected targets, riders and temporary HP. |
| Split damage | Force Barrage allocates shards, distance and damage per recipient. Review assignments before rolling. |
| Damage before its trigger | Glimpse Weakness places a private mark. A successful allied Strike consumes it and includes precision damage. |
| Shield Block | The damage button and interrupt use the same shield and Hardness checks. For a PC with no shield on the encounter card, the damage button accepts owner-confirmed shield HP and Hardness before resolving a physical hit. Confirm eligibility and raised AC at the table. The interrupt can itself be disrupted. [Reaction and reload tests](../tests/combat.test.ts) cover the encounter change. The owner records the block separately. |
| Lethal intent | A changed declaration adjusts the attack and uses the selected lethality for defenses and knockout. |
| Duration after departure | Skipped initiative positions process expiry. An absent source after redeployment gets a review on the recipient’s turn. |
| Restrictions on casting | Restrained and Paralyzed restrict attacks and manipulation. Ember bloom checks spell penalties and Stupefied. |
| Immunities | Cold immunity suppresses the Frostbite rider. Knockout respects listed Prone and Unconscious immunities. |
| Swarm Mind | The Biting swarm distinguishes fixed-target mental effects from areas. |
| Damaging Heal and Harm | The chosen action count uses the listed resource. Weak and Elite modifiers apply to damage without adjusting healing. |

### Driftbell additions

The Driftbell census added 26 **Simple creature** cards to the original comparison, one per supported level. Each has one editable Strike and no role-specific reaction. The original sample below remains comparable across revisions.

### Rill domain grants

The [Domain Initiate fix](../tests/domains.test.ts) adds Pushing Gust to the generated Cloistered Cleric sample at levels 1–20. Across 4,472 cards the new census counts 77,000 entries, 621 distinct ability or spell names, 4,858 reactions with trigger text and zero cards at the action limit. The full inventory contains 2,378 rows.

### Inventory after the fixes

| Same 4,446 sample cards | Original | Current |
| --- | ---: | ---: |
| Listed action entries | 74,544 | 76,974 |
| Distinct ability or spell names | 613 | 620 |
| Cards at the action limit | 338 of 4,446 at 40 | 0 of 4,446 at 100 |
| Reaction entries without trigger text | 4,672 | 0 |
| Special entries leaving the test target’s HP and conditions unchanged | 41,456 | 43,393 |

The larger cards expose 2,430 more choices, including utility magic. All 4,858 reaction entries now carry reminders. The GM decides whether a reaction qualifies. The inventory groups the entries into 2,377 rows. Its `Special (prompt)` label measures only the test target’s immediate HP and conditions. It includes useful effects on the actor such as Rage and Reload, and the manual choice for Spellstrike. See the [ability tests](../tests/gm-combat.test.ts) for the linked choices.

### Other changes

- The card editor supports explicit Strike links, reaction reminders, shield statistics, fast healing, condition riders, recharge and six creature presets. It rejects incompatible costs and triggers. The 100-action card limit matches the live tracker.
- The tracker handles loaded weapons, paired attacks against one target, Hunt Prey, Flurry penalties, Spellstrike, Channel Smite, Rage, Courageous Anthem, Haste, Elemental Blast, two damage types on generated spells and selected spell sequences. The [guide](gm-automation.md#activities-and-responses) lists their limits.
- A companion can act on an independent NPC’s turn. Troops have standard segment thresholds. Review stage and interval for afflictions, and mark aura immunity per source.
- The console estimates deployment size before initiative and offers removal and undo for unused cards and templates. [Aftermath checks](../tests/aftermath.test.ts) cover recharge, suppression and spending when a card changes between encounters.

### Optional maps

A GM can use an NPC card's name for a [map token](maps.md). Placing, moving, spawning or withdrawing that token leaves the card, its abilities and the encounter unchanged. Confirm combat range and area membership at the table.

### Decisions for the GM

Review trigger eligibility, position, area membership, weapon and class choices, and exceptions on each stat block. The creature examples are starting points. Engulf needs air, escape and damage rulings, and troops need a formation. Utility magic, separate saves for Spellstrike, shared eidolon HP and unusual class resources can require manual tracking. For a Special prompt, use the combat controls to apply the remaining results. A card replay test checks spending and persistence. It cannot establish that every effect matches the rulebook.

## Original sample at `c98bf71`

The following counts, examples, workarounds and priorities describe the original revision. Use the current results above for play.

| Source | Builds exercised | What reached combat |
| --- | ---: | --- |
| [Seven roles](../packages/content/npcs.ts) | 182 | Three actions on each card, including one reaction |
| [17 class examples](../packages/content/npc-starters.ts) | 442 | 26 action entries per level across the examples |
| [Seven creature examples](../packages/domain/npc-starters.ts) | 182 | Eight action entries per level across the examples |
| [29 classes built with PC rules](../packages/domain/npc-builder.ts) | 3,640 | All 182 class, path and key attribute combinations at levels 1–20, with the 22 ancestries rotated |
| **Total** | **4,446** | **74,544 action entries, 613 distinct ability or spell names** |

Every role and example was generated at **each level from −1 through 24**. Each PC build used the recommended choices, Automatic Bonus Progression, standard level-based proficiency and the default font. Separate checks cover the Harm font and adjustments. This is a sample of ancestry combinations. Local packs, arbitrary edits and every possible gear, feat and spell selection fall outside the count.

The [ability inventory](../tools/audit-gm-abilities.mjs) deployed each card, tried every listed action from a fresh turn or interrupt window, serialized the pending decision and compared the resumed result with uninterrupted resolution. It checked action and reaction costs, limited uses, tracked ammunition and the return to the triggering action. All entries replayed consistently. These checks deliberately supply a target and a response opportunity. They establish what the default controls do, leaving eligibility and special circumstances for separate review.

**How much needs a ruling?** Of 74,544 entries, 42,693 defaulted to Special. In 41,456 of those cases the target's HP and conditions stayed unchanged. These include useful prompts, utility magic and abilities that need another roll. Treat this as a measure of what the GM sees. Whether the result is correct depends on the ability.

**Reading the inventory.** The 2,347 rows group entries by source, name, default resolution, cost, trigger presence and resource. Repeated levels and spell ranks can share a row. The level and path columns are independent observations. The final columns show one actual example. There are 1,502 rows marked Special (prompt), 422 Strikes, 317 saves, 70 spell attacks, 14 healing entries, 13 direct damage entries and nine Special rows for Haste. A roll can resolve only part of an ability.

## Original combat discrepancies

The [combat examples](../tools/probe-gm-combat.mjs) yielded 14 differences and two matching controls. The rows below group related cases. Each uses a fresh level 5 encounter, fixed rolls and the saved battle format. The last column gives a way to run the ability while the issue is open.

| Finding and reproduction | Why it happens and what to verify after a fix | At the table |
| --- | --- | --- |
| **Split damage doubles.** A rank 1, two-action [Force Barrage](https://2e.aonprd.com/Spells.aspx?ID=1536) totaling 6 deals 6 to one target. Select two targets and both lose 6. | [Combat](../packages/domain/combat.ts) stores one rolled amount and scales it independently for each result. Allocate shards first, combine per recipient and then apply each defense. Preserve assignments through reload and overrides. | Roll each shard separately. Override each target's damage before defenses. Spend the cast once. |
| **Damage happens before its trigger.** A level 5 Infinite Eye Psychic's [Glimpse Weakness](https://2e.aonprd.com/Spells.aspx?ID=2550) removes 4 HP immediately, even if no ally ever hits. | [Spell conversion](../packages/domain/npc-builder.ts) treats the precision formula as direct damage. The first successful allied Strike should deliver it once. Verify a miss, expiry, precision immunity and a second hit. | Change **Resolve as** to **Special**. Record the effect. Add precision to the qualifying Strike and remove the effect. |
| **Two Shield Block controls disagree.** With 50 HP, a 20 HP shield, Hardness 5 and an incoming 10 physical damage, the dedicated button leaves 45/15. Selecting the Fighter's [Shield Block](https://2e.aonprd.com/Feats.aspx?ID=5212) reaction leaves 40/20 and consumes the reaction. | The [response picker](../apps/web/combat.tsx) offers a Special entry separately from [blockAttack](../packages/domain/combat.ts). Both routes should use the same legality, damage and shield checks. Verify the reaction is spent once. | Confirm the shield is raised and usable in the damage preview. Use the adjacent **Shield Block** button. |
| **A lethal fist still knocks out.** Clear **Nonlethal** for a PC-built Fighter's Fist. The attack takes −2 but the pending result still says nonlethal. | [Strike generation](../packages/domain/npc-builder.ts) sets both the weapon property and a trait. [Result calculation](../packages/domain/combat.ts) reads the original trait again. Verify both directions of [changing lethality](https://2e.aonprd.com/Rules.aspx?ID=2311) at 0 HP and against nonlethal immunity. | Use a generic Strike with the same statistics. Check **Weapon has nonlethal trait**, clear **Nonlethal**, and verify the penalty and preview. |
| **A one-round effect can last indefinitely.** Succeed against [Slow](https://2e.aonprd.com/Spells.aspx?ID=1677), then kill the caster before its next turn. The target receives two actions again in round 2. No expiration prompt appears. | [Turn ownership](../packages/domain/initiative.ts) follows the source for start and Sustain effects, while the next-actor search skips participants who are out. Keep an expiry point for a departed source. Test defeat, an ended summon and [history](../packages/domain/aftermath.ts) without that source. | Check source-linked effects when anyone leaves. Remove them at the appropriate time under **HP, actions and conditions**. |
| **Restrictions on casting are incomplete.** A [Restrained](https://2e.aonprd.com/Conditions.aspx?ID=90) or [Paralyzed](https://2e.aonprd.com/Conditions.aspx?ID=85) attacker can deal 6 with [Ignition](https://2e.aonprd.com/Spells.aspx?ID=1565), which requires manipulation. A Stupefied 2 quick caster's Ember bloom succeeds on a flat 1. | [Declaration](../packages/domain/combat.ts) blocks movement and Strikes but leaves spell attacks available. Ember bloom describes an arcane spell yet lacks a spell marker. Check attack and manipulate actions, retain Escape, Force Open and GM-approved mental exceptions, and apply [Stupefied](https://2e.aonprd.com/Conditions.aspx?ID=94) before resolution. | Check action legality before declaring. For Ember bloom, account for the spell DC penalty and casting check. Disrupt a failed cast, keeping its cost. |
| **Immunities disagree across effects.** A cold-immune target critically failing [Frostbite](https://2e.aonprd.com/Spells.aspx?ID=1539) gains weakness 3. At 0 HP a significant Biting swarm gains Prone and a nonlethally hit Cave ooze gains Unconscious despite their listed immunities. | [Combat](../packages/domain/combat.ts) exempts energy tags from some effect checks. [Knockout](../packages/domain/battle-damage.ts) directly sets conditions. Apply [immunities](https://2e.aonprd.com/Rules.aspx?ID=2313) consistently to automatic riders and knockout, preserving unaffected components and GM exceptions. | Review conditions as well as HP. Remove the inapplicable effect and adjudicate incapacitation separately. |
| **Swarm Mind needs a targeting distinction.** The Biting swarm takes Frightened 2 from a failed save against single-target Fear. | The starter reminds the GM to check [Swarm Mind](https://2e.aonprd.com/MonsterAbilities.aspx?ID=78). [Creature rules](../packages/domain/creature-rules.ts) lack a way to distinguish a fixed number of mental targets from everyone in an area for that ability. Verify both cases. | Exclude the swarm from fixed-target mental effects when Swarm Mind applies. Blanket mental immunity would also suppress eligible areas. |
| **Weak and Elite damage disappears.** A level 5 Harm-font Cleric's rank 3 card reads `3d8-4` or `3d8+4`. Both give `3d8` when selected against the living. | [Adjustment](../packages/domain/npcs.ts) changes the card. [cardAction](../packages/domain/combat.ts) rebuilds Heal and Harm from rank. Carry the offensive adjustment into damage only, including mixed groups. Check [Weak](https://2e.aonprd.com/Rules.aspx?ID=3265) and [Elite](https://2e.aonprd.com/Rules.aspx?ID=3264) separately. | Correct the damage formula before rolling for a damaging cast. For mixed targets keep the healing roll separate from the damage adjustment. |

## Original creation options

### Quick roles

Each [role](../packages/content/npcs.ts) supplies a Strike, a signature action, a reaction, skills and an opening suggestion. The [combat converter](../packages/domain/combat.ts) can borrow the first appropriate Strike when it recognizes wording in an effect. Changing that wording can change how an action resolves. Nine of the 21 role entries default to prompts.

| Role | Rolls and costs supplied | What the GM must handle |
| --- | --- | --- |
| Guard | Polearm Strike with 10-foot reach. Guard the gap uses that Strike as a reaction. | Check the moving enemy and reach. Bar the way spends one action. Mark the difficult square and expiry. |
| Brute | Maul Strike. Shoulder check includes a Strike for two actions. | Decide the size limit and move the target on a hit. Dig in shortens a push manually. |
| Scout | Spear Strike. | Trail call needs an audible warning and a situational Seek bonus. Slip past needs an eligible Step and new position. |
| Archer | Bow Strike with a 60-foot increment. Sighted shot includes the Strike for two actions. | Omit intervening-creature lesser cover yourself. Entering it still increases AC by 1. Apply Duck back's cover manually. Set an ammunition count if wanted. |
| Caster | Staff Strike. Ember bloom has a one-use basic Reflex burst. | Review spell checks above. Ash veil spends a reaction. Correct the original attack's AC before resolving. |
| Magical striker | Rune blade Strike. Arc flash has a one-use basic Reflex cone. | Choose affected creatures and review Grounding rune's resistance against that one hit. |
| Specialist | Cane Strike. | False opening defaults to Special. Switch to Skill and enter Deception and the opposing Perception DC. Limit off-guard to the eligible hit. Spot the feint requires a manual DC change. |

### Creature examples

The [starter catalog](../packages/content/npc-starters.ts) covers seven original examples. The dragon alone has a second action. None has a listed reaction. The [GM Core trait guidance](https://2e.aonprd.com/Rules.aspx?ID=2918) describes common patterns and exceptions. Copy the actual stat block's special cases when using an example as a template.

| Creature | Supplied on the card | Remaining work |
| --- | --- | --- |
| Hunting animal | Jaws, scent, low-light vision, Survival and scout Speed | Decide whether scent locates the target. Add any pack tactics or follow-up attacks. |
| Flying dragon | Jaws, Large size, darkvision, Fly 40, one Storm breath with a 30-foot cone and basic Reflex saves | Set height, reach, flight and targets. The single use has no automatic recharge. Add other attacks, auras and reactions for a particular dragon. |
| Clockwork sentinel | Hammer fist, Construct, Mindless, listed immunities including spirit, destruction at 0 HP | Resolve repairs and exceptions. Adding the Construct trait alone to a custom card does not copy the starter's spirit immunity. |
| Restless dead | Claw, Undead, Unholy, darkvision, void healing, listed immunities, destruction at 0 HP | Choose intelligence and any further traits. Add disease, paralysis or energy drain if appropriate. |
| Cave ooze | Pseudopod, doubled moderate HP, low AC, Speed 15, motion sense, no vision, critical-hit and precision immunities | Rule on detection and vision. Check the knockout issue above. Add engulfing or splitting separately. |
| River elemental | Wave, darkvision, Swim 40 and listed elemental immunities | Set the water environment separately. The opening advice to pull intruders has no pull action or displacement. |
| Biting swarm | Swarming bites, basic Reflex in shared space, physical resistance, area and splash weaknesses, listed immunities | Select occupants and tag damage correctly. Review Swarm Mind and Prone above. |

The GM can edit traits and defenses for other families. A trait name alone supplies few rules beyond those in [creature-rules.ts](../packages/domain/creature-rules.ts). There is no printed bestiary picker or troop formation model. Groups deploy separate individuals. The biggest opportunities for reusable abilities are follow-up attacks such as Grab and Knockdown, auras with per-creature immunity windows, breath recharge, staged afflictions, and shared-space abilities such as Engulf. Keep the GM in charge of reach, routes, size and area inclusion.

### Quick class examples

The 17 [class examples](../packages/domain/npc-starters.ts) follow the [GM Core road maps](https://2e.aonprd.com/Rules.aspx?ID=2919). All lack a card reaction. A recommendation in the opening text does not grant an executable ability.

| Examples | Actual actions | Review before deployment |
| --- | --- | --- |
| Alchemist | Thrown bomb | Set stock, splash and continuing damage. |
| Barbarian | Maul Strike and Strike during Rage | Apply the correct Rage state and instinct. |
| Bard, Cloistered cleric, Druid, Oracle, Sorcerer, Witch, Wizard | Staff Strike and Example spell | Replace the shared one-use burst with appropriate spells, casting statistics, resources and class abilities. |
| Warpriest | Rune blade Strike and Example spell | Review weapon, font, shield and spell. The burst description inherits the magical striker's range. |
| Champion, Fighter | Polearm Strike | Add the chosen defensive or offensive reactions. |
| Investigator, Monk, Ranger | Cane Strike, Fist or Bow Strike respectively | Review strategy, Flurry or hunter's edge. The example Fist lacks the PC build's agile and nonlethal flags. |
| Rogue, Swashbuckler | Spear Strike | Choose an eligible weapon before applying precision. Review racket or style and resource requirements. |

### NPCs built with PC rules

The [builder](../packages/domain/npc-builder.ts) advances an in-memory character and saves an editable card. The following counts use **card entries**, including repeats across levels and paths. A **prompt** here means a Special entry that left the test target's HP and effects unchanged. Costs and uses can still be spent. A non-prompt can also require manual work, including extra damage, movement, secondary checks or shared resources.

| Class | Cards | Entries | Prompts | Example to review |
| --- | ---: | ---: | ---: | --- |
| Alchemist | 80 | 602 | 245 | Alchemist's fire has direct damage and stock. Add splash and persistent fire separately. |
| Animist | 80 | 1,716 | 772 | Echoing Channel and apparition effects need rulings. |
| Barbarian | 120 | 1,359 | 850 | Rage does not grant temporary HP or switch Strike damage automatically. |
| Bard | 80 | 2,414 | 1,284 | Apply Courageous Anthem bonuses to the affected allies. |
| Champion | 280 | 2,386 | 1,703 | Configure the cause's reaction and adjudicate Divine Grace. |
| Cleric | 40 | 1,136 | 672 | Font uses are shared. Link Channel Smite to its Strike and spell expenditure manually. |
| Commander | 20 | 176 | 113 | Plant Banner and tactics need affected allies and responses. |
| Druid | 140 | 4,047 | 2,001 | Set up companions and substitute the Untamed Form statistics. |
| Exemplar | 40 | 381 | 253 | Track the active ikon and the consequences of transcendence. |
| Fighter | 40 | 424 | 246 | Reactive Strike can roll. Review Shield Block, Swipe, bonus reactions and movement during Sudden Charge. |
| Guardian | 20 | 188 | 140 | Taunting Strike and Retaliating Rescue require manual resolution. |
| Gunslinger | 100 | 1,069 | 645 | Crossbow spends bolts. Track loading, Running Reload and extra damage. |
| Inventor | 60 | 603 | 456 | Set the innovation and resolve Megaton Strike and unstable checks. |
| Investigator | 80 | 757 | 559 | Retain the Devise a Stratagem result and use it on the eligible attack. |
| Kineticist | 120 | 1,785 | 1,366 | Channel Elements with Elemental Blast spends one action but leaves the attack count unchanged. Enter the attack and damage from the text. |
| Magus | 400 | 10,404 | 5,775 | Resolve Spellstrike, expenditure and recharge together. Thunderous Strike also needs a separate Strike. |
| Monk | 40 | 301 | 241 | Flurry of Blows needs two attacks and one activity cost. Track stance changes. |
| Necromancer | 80 | 2,025 | 1,240 | Create Thrall and Thrall Charge have no linked thrall roster. |
| Oracle | 160 | 5,303 | 2,870 | Track curse progression and the use of Forestall Curse or similar abilities. |
| Psychic | 240 | 7,110 | 3,739 | Check amps and the timing of Glimpse Weakness. |
| Ranger | 120 | 1,605 | 1,066 | Hunt Prey is a prompt. Apply the edge and resolve each Hunted Shot attack. |
| Rogue | 140 | 1,152 | 810 | Confirm eligibility for Sneak Attack. Add deadly dice and adjust AC for Nimble Dodge. |
| Runesmith | 20 | 219 | 170 | Track rune location, invocation and expiry, including Engraving Strike. |
| Sorcerer | 200 | 6,399 | 2,889 | Check blood magic, spell variants and shared repertoire pools. |
| Summoner | 360 | 8,913 | 5,316 | The [eidolon's shared HP and actions](https://2e.aonprd.com/Classes.aspx?ID=77) need separate tracking. |
| Swashbuckler | 120 | 1,295 | 918 | Track panache, finishers and subsequent attack limits. |
| Thaumaturge | 180 | 1,210 | 763 | Supply implement and vulnerability effects, including Twin Weakness. |
| Witch | 140 | 3,758 | 1,925 | Handle familiar position, Phase Familiar and hex limits. |
| Wizard | 140 | 4,377 | 2,195 | Review Force Barrage, Chain Lightning and the attack followed by a save for Disintegrate. |

## Original encounter behavior

| Stage | Working behavior | Gaps and decisions |
| --- | --- | --- |
| Library and deployment | Numbered copies, templates, group copies, recurring individuals, alternate levels, specialties and snapshots. [Replanning](../packages/domain/encounter-plan.ts) preserves committed actors. | The [card editor](../apps/web/npcs.tsx) accepts a trigger on a two- or three-action activity. The [action picker](../apps/web/combat.tsx) hides it on the turn and no response mode accepts it. Validate combinations before saving. Fast healing and shield HP/Hardness require live combat rulings. |
| Threat and engagement | Party size, relative level, solo budgets, mixed parties, alternative responders, reserves and arrival waves. The [North Gate tests](../tests/north-gate.test.ts) exercise both alarm outcomes. | XP uses level. Synergy, depleted resources, allied NPC help and customized powers need review. Proficiency without Level changes encounter prices independently of card statistics. Check the roster and active threat separately. |
| Initiative and turns | Separate initiative, shared dice, early reactions, tie order, Delay, Ready, Stunned, Slowed, recovery and a six-second round clock. | Start and end triggers have reminders. The [response picker](../apps/web/combat.tsx) opens on pending actions. Track exceptional timing, restricted extra actions such as Haste, and additional reactions manually. |
| Attacks and movement | Multiple attack penalties, agile, range, reach, flanking, cover, visibility checks, mounted attack count, special Speeds, water, breath and falls. | The GM supplies geometry and decides legality. The form supplies one distance for all chosen targets. A generated Gunslinger fired its Reload 1 crossbow three times in three actions, reducing ammunition from 10 to 7. Spend [reload actions](https://2e.aonprd.com/Rules.aspx?ID=2196) and track the loaded state separately. |
| Reactions and interrupts | Saved declaration, check and damage windows, nested responses, disruption, Ready's stored penalty and critical Reactive Strike against manipulation. | All **4,672 PC-built reaction entries**, covering **51 names**, lacked a structured trigger. Many have useful text. The [review screen](../apps/web/combat.tsx) lists reminders only for entries with a trigger. Reactions remain selectable. Review the pending roll manually after bonuses or penalties change. |
| Spells and resources | The [18 helpers](../packages/domain/battle-magic.ts) cover selected attacks, saves, recovery and conditions. Other card spells can still roll attacks, damage or saves. Prepared uses, common pools and ammunition persist. | Listed Heal and Harm use a fixed cost. Choosing [another action count](https://2e.aonprd.com/Spells.aspx?ID=1554) through Spell helper needs a separate slot adjustment. Chain Lightning needs successive saves and a stop decision. Card conversions can omit secondary damage, follow-up rolls and variant effects. |
| Minions and hazards | A linked companion, mount, familiar or summon uses a PC controller's turn. Simple hazards have no turn. Complex hazards get Stealth initiative and routine actions. Hardness and breakage are supported. | An NPC cannot control a linked minion. Make a separate card and reconcile turns manually. [Hazard routines](../packages/domain/hazards.ts) are text, so choose attacks, DCs, targets, disabling and reset timing. |
| Defeat, recovery and aftermath | Ordinary and significant NPCs differ at 0 HP. Supports Heroic Recovery, persistent damage, fast healing, regeneration, saved injuries, resources, morale, XP and history. | Check source-linked effects, affliction stages, refreshed uses and elapsed recovery. [History](../packages/domain/aftermath.ts) carries a creature's effects but drops regeneration suppression. Review ongoing suppression when two encounters immediately follow one another. |
| Player view and changes | [Player projection](../packages/domain/participation.ts) selects public fields. [Server checks](../apps/api/gm-session.ts) cover campaign ownership, selection, stale revisions and undo. Owner preview and confirmation remain separate. | The GM chooses public names and effects. Linked minions have no separate initiative row in the player projection. The GM needs to announce their actions. Preserve private DCs, rolls and sheet ownership when expanding automation. |

### Card and storage limits

- **338 cards reached 40 actions**, across Wizard, Cleric, Druid, Bard, Witch, Oracle, Sorcerer and Psychic. The builder puts overflow and slow or unsupported casts into the same private note. A full card does not establish how many entries were omitted. It also filters variable costs and some timing categories before that step. Give the GM a list of omitted choices and a way to swap them onto the card.
- The [session schema](../packages/domain/gm-session.ts) allows 500 NPCs, 100 NPC templates and 500 deployment slots. The [server](../apps/api/gm-session.ts) also limits the saved encounter to 3 MiB. With 200 numbered level 5 Wizard copies and short synthetic IDs, the plan occupied 1,828,755 JSON bytes. Starting initiative increased it to 3,706,203, above the limit even before history and the server's selection data. The library has edit and duplicate controls. Removing a group template or history entry leaves the individual NPC library intact. Estimate size before deployment and provide removal or archiving for unused individuals and NPC templates.
- Weak and Elite keep custom text for review. The underlying build notes can still describe the old level. Named pools are tracked through per-action spending. Review the pool balance if a spent entry is removed between encounters.

## Original priorities

1. **Correct silent outcomes.** Start with Force Barrage, Glimpse Weakness, Shield Block, lethal intent and duration cleanup. Add regression cases for actual HP, reaction and resource spending, the next turn, reload and undo. Keep the single-target and dedicated-button cases as controls.
2. **Apply conditions consistently.** Share the attack, manipulation and immunity checks across generated actions, helpers, reactions and knockout. Keep GM rulings available for exceptions. Check Heal and Harm against both living and undead targets after adjustment.
3. **Make the division of work visible.** Before spending, show which parts will roll, which effects will apply and which steps need the GM. Preserve reaction triggers, expose omitted actions and flag unusable custom entries. Link each activity to the chosen Strike explicitly so a text edit cannot change the roll.
4. **Expand recurring mechanics.** Start with multi-Strike costs, reload and recharge, NPC-controlled companions, and common creature abilities. Add tests that advance beyond the first turn, interrupt a follow-up, reload, and redeploy a surviving NPC. Keep template edits and player sheets independent of active combat.

## Reproduce the review

Run these from the root with Node 24.12 or newer. The tools use synthetic data in memory. The inventory command writes a tab-separated file under ignored test output.

```sh
node tools/audit-gm-rules.mjs
mkdir -p test-results/gm-review
node tools/audit-gm-abilities.mjs --list --summary > test-results/gm-review/abilities.tsv
node tools/probe-gm-combat.mjs
```

The [original GM audit](gm-rules-audit.md) checks card openings, adjustments, budgets, awards and 848 resumed casts. The new inventory checks every action on the sampled cards. The combat probe prints expected and observed values. A row marked `review` makes the probe exit with a failure.
