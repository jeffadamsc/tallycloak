# Campaign activities, rituals and Stamina

## Campaign activities

From **Overview → Activities**, name the person, objective, vehicle or journey. **Continue** opens a saved entry. Use the activity menu to switch steps. You can roll the selected skill or record a result the GM has already announced. Review the change before committing it. Finishing an entry removes it from Overview. History and Undo preserve the previous state.

Keep one sheet responsible for a shared total. Tallycloak stores each record on one character. It does not synchronize party members. The GM supplies hidden DCs, eligible skills, secret results, scene details and consequences. For example, if the party has 2 Chase Points and needs 3, a critical success finishes the obstacle. The next obstacle starts at zero.

| GM Core activity | What the sheet tracks | What to confirm at the table |
| --- | --- | --- |
| [Victory Points](https://2e.aonprd.com/Rules.aspx?ID=3028) | Gaining or defending a pool, changes for each degree and manual adjustments | Goals, opposing scores, milestones and special awards |
| [Influence](https://2e.aonprd.com/Rules.aspx?ID=3040) | A separate total for each NPC, degree changes and secret Discover guidance | Eligible checks, resistances, weaknesses, NPC information and rewards |
| [Research](https://2e.aonprd.com/Rules.aspx?ID=3045) | Total Research Points, a fixed cap per named source and remaining capacity | New sources, time per check, discoveries and consequences |
| [Chases](https://2e.aonprd.com/Rules.aspx?ID=3049) | Obstacle number, point threshold, overflow and next obstacle | Group size, alternative routes, opposition movement and special penalties |
| [Infiltration](https://2e.aonprd.com/Rules.aspx?ID=3059) | Infiltration Points, rounds, Edge, complications, Awareness thresholds and alarm | Which characters share a pool, eligible Edge, noise, custom thresholds, DC changes and specific complications |
| [Reputation](https://2e.aonprd.com/Rules.aspx?ID=3072) | Faction standings, size of a favor or disservice and whether it counts | Magnitude of contributions and consequences for the character |
| [Leadership](https://2e.aonprd.com/Rules.aspx?ID=3096) | Follower count, organization level and guidance on follower levels, lieutenants and a base | Recruitment, the actual roster and organization benefits |
| [Hexploration](https://2e.aonprd.com/Rules.aspx?ID=3103) | Activity budget from the slowest Speed, unfinished travel and survey work, roads, map and fortified camp | Terrain, navigation, encounter checks, the party map and shared activities. Starting a new expedition day does not trigger a rest. |
| [Duels](https://2e.aonprd.com/Rules.aspx?ID=3084) | Combat or spellcasting initiative, associated trained reactions, Change Tradition Focus, available class slots, prepared copies and counteract results | Opponent’s initiative, tradition, trigger, initiative order and effect on another combatant |
| [Vehicles](https://2e.aonprd.com/Rules.aspx?ID=3116) | Boarding, pilot control, Drive, Stop, Run Over, coasting, Hardness, damage, repairs, broken penalties and destruction | Custom stat blocks, crew, positioning, collision damage, special defenses and unusual break thresholds |

The vehicle setup offers 23 [GM Core stat blocks](../packages/content/gm-core.ts). Choose a valid piloting skill, confirm the pulling speed where relevant and check for situational DC adjustments. Set crew and position at the table.

In an encounter the sheet spends the actions and reactions used by the player. Passing a turn clears a combat duel’s initiative selection. A moving vehicle that did not move under pilot control can coast automatically. The player still needs to resolve anything in its path.

## Rituals

Open **Rituals** from Overview or Spells. Choose a ritual and a role. Confirm access before learning a ritual. The 32 [Player Core and Player Core 2 profiles](../packages/content/rituals.ts) link to their individual rules in the dialog and in the generated review table. The [ritual rules](https://2e.aonprd.com/Rules.aspx?ID=2255) govern casting time, participants, DCs and check adjustments.

- The primary caster chooses a legal rank, skill and any required target level. The sheet verifies level and proficiency. A secondary caster can help without learning the ritual or meeting the primary caster’s level requirement.
- Enter one result per required secondary check on the primary sheet. Some rituals need additional participants who make no check. Confirm attendance and special prerequisites with the group. Bonuses and penalties of the same type use the strongest applicable value. Each critical failure also lowers the primary result one degree.
- Use **GM adjustments** if the table changes the DC or the sustained skill modifier. Short-lived modifiers that expire during the casting time are omitted. Record the d20 face or roll in the dialog.
- Choose **Pay** only if your wallet supplies the components. Choose **Advance** to spend the casting hours. Handle overnight rest, interruption, changes of caster, additional spells and separately supplied components at the table.
- For [Rune Trap](https://2e.aonprd.com/Rituals.aspx?ID=124), enter the stored spell’s rank to calculate the cost and expend the actual spell separately. For [Resurrect](https://2e.aonprd.com/Rituals.aspx?ID=123), the caster can record a soul refusing to return. On the recipient’s sheet, confirm death and eligibility before choosing **Return to life** at 0 HP. This is distinct from stabilizing a dying creature.
- Receiving Resurrect applies HP, spell and pool changes and the relevant week-long effects. A critical failure of [Commune](https://2e.aonprd.com/Rituals.aspx?ID=114) tracks Stupefied. Protected penalties expire with the clock. Rest shortcuts that leave the clock unchanged cannot shorten them.

The check result gives guidance for other effects. Record summoned or created creatures, separate undead versions, terrain, social obligations, area effects, ongoing hazards and changes to other characters separately. Some ritual-specific eligibility and secondary roles require a table ruling. Additional rituals beyond these two books require manual resolution.

## Level 0 commoners and apprentices

Choose **Starting level → 0 · Commoner**. Leave **Apprentice class** at **None** for a commoner or choose the class the character is studying. Both start with 5 gp, ancestry HP plus Constitution and four free boosts. Neither receives a class boost until level 1. The [GM Core apprentice option](https://2e.aonprd.com/Rules.aspx?ID=2754) adds class skills and one set of benefits.

- Martial apprentices train in light armor, all simple weapons and a selected martial weapon. Confirm access to uncommon weapons. For a Kineticist, agree on an alternate benefit with the GM and record it in Notes.
- A Monk apprentice has Powerful Fist. A fist deals 1d6 damage and the character can deal lethal damage with a nonlethal unarmed attack without the usual penalty.
- An Alchemist apprentice can make two items during daily preparations with Advanced Alchemy. The local catalog has no qualifying level 0 items. Confirm the use of level 1 starter formulas with the GM. Quick Alchemy and versatile vials begin with the full class.
- A spellcasting apprentice chooses two different cantrips from the class tradition. The character uses trained proficiency and the spellcasting attribute. Both choices stay fixed through daily preparations. Continuing into the same class and path keeps those cantrips as part of its ordinary selection.

Choose **Level up** to review the full class. A milestone preserves XP, standard advancement costs 1,000 XP and fast advancement costs 800 XP. The promotion retains gear, cash, damage and earlier choices. Record additional treasure awarded during the prequel in Inventory.

## Stamina variant

The [Gamemastery Guide Stamina variant](https://2e.aonprd.com/Rules.aspx?ID=1378) is optional. During creation at level 1 or higher, choose **Optional rules → Start with Stamina** and select the Resolve rules agreed with the GM. For an existing character, open **Build → Stamina rules** with a confirmed class HP value and attributes. Switching preserves the current combined health and requires a conscious character out of combat. Restore spent Resolve before turning it off.

- Damage consumes temporary HP, Stamina Points and then HP. Normal healing restores HP. At 0 HP the usual unconsciousness and dying rules still matter. Build retains the ordinary base maximum so it can calculate the pools again after a level change.
- In Overview, open **Stamina actions** to **Take a Breather**, use **Rally**, record help received or use an eligible feat. A breather is a distinct 10-minute activity. The clock override leaves unrelated timers alone. A full night restores Stamina and Resolve.
- With the stabilization option enabled, spend Resolve at the start of a dying turn to stabilize. The sheet increases Wounded and schedules waking at 1 HP on the next turn. Taking damage and becoming dying again cancels that wake-up.
- At level-up, [Encouraging Words](https://pf2e.fyi/feat/encouraging-words) requires trained Diplomacy and an eligible slot from level 2. The recipient records temporary immunity even on failure. [Steel Your Resolve](https://pf2e.fyi/feat/steel-your-resolve) requires a general feat slot from level 3 and limited Resolve. Both use the Stamina activity menu.

Confirm ally eligibility, distance, communication, duration, special class powers, interactions with other variants and house rules at the table. The variant is configured on an existing sheet. The initial creation flow does not offer these optional feats.

## Verification

- [Campaign tests](../tests/campaign.test.ts) check point changes, obstacles, malformed backups, travel, vehicle state, duel actions and slot consumption.
- [Ritual tests](../tests/rituals.test.ts) check ranked profiles, eligibility, component costs, degree changes, revival, spell interactions and expiry. The [action audit](../tools/audit-actions.mjs) runs each listed skill at every legal rank through all four results with fixed dice.
- [Stamina tests](../tests/stamina.test.ts) check damage previews, pools, stabilization, recovery, feat eligibility and level changes.
- [Campaign](../tests/campaign.e2e.ts), [ritual](../tests/rituals.e2e.ts), [Stamina](../tests/stamina.e2e.ts) and [additional browser cases](../tests/subsystems.e2e.ts) exercise the player controls against disposable character copies.
