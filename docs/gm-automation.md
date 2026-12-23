# Running a fight with the GM helpers

Open **GM mode → Run encounters**. You can play both sides on one account or add a guest for a paper character. All of these controls are optional. The encounter keeps its own HP, effects, resources and clock. Players review changes to their sheets separately.

## Make a rival

Under **NPCs**, use a role for a quick stat block from level −1 through 24. For a rival with class abilities, select **Build with PC rules**, pick a level from 1 through 20, choose a class, ancestry and available class options, then open **Preview combat card**. Both methods support numbered copies and reusable templates.

The [class builder](../packages/domain/npc-builder.ts) advances an in-memory character through the player builder’s suggested choices. The result is an editable GM card with defenses, skills, Strikes, class abilities, gear notes and suggested spells. This follows the [GM Core option to build an NPC using PC rules](https://2e.aonprd.com/Rules.aspx?ID=2919). It creates no roster entry.

- Automatic Bonus Progression starts checked. If you turn it off, review permanent items and their bonuses. Proficiency without Level changes the build’s statistics. Set the corresponding XP variant in **Encounter** too.
- Review feats, equipment and spells before play. The card holds up to 40 actions. The notes list additional choices and slow casts. Create companions separately. Rebuilding by role replaces the class statistics.
- Set current HP, spell DC, spell attack modifier and any special Speeds that are missing under **Combat cards and GM rulings**. Enter a reason and apply the ruling.

## Run a turn

**Declare action** spends the cost and saves the rolls. Review the result, resolve any responses and choose **Resolve action**. The preview shows the expected HP and conditions. You can correct a degree before resolution. Disruption cancels an effect while keeping its cost.

| Situation | What to enter | What happens |
| --- | --- | --- |
| An opponent is hard to see | Set detection for each observer. Mark **Concealed** if applicable. Confirm the guessed space for an undetected foe. | A targeted action checks [concealment](https://2e.aonprd.com/Conditions.aspx?ID=62) or [hidden status](https://2e.aonprd.com/Conditions.aspx?ID=79). An unseen attacker can catch a target off-guard. Area effects skip this targeting roll. |
| Casting under pressure | Record [Grabbed](https://2e.aonprd.com/Conditions.aspx?ID=77) or [Stupefied](https://2e.aonprd.com/Conditions.aspx?ID=94). Include the manipulate trait when applicable. | The console uses the highest applicable flat check DC. Failure spends the action and prevents its effects. [Incapacitation](https://2e.aonprd.com/Traits.aspx?ID=631) shifts the result against a sufficiently high-level target. |
| A trained attacker has an opening | Choose a Strike, then **Strike feats and precision**. Confirm feat ownership and weapon eligibility. | [Sneak Attack](https://2e.aonprd.com/Classes.aspx?ID=37) checks off-guard and adds level-based precision dice. [Vicious Swing](https://2e.aonprd.com/Feats.aspx?ID=4775) uses two actions and the weapon die, and counts as two attacks. |
| A foe triggers a reaction | Confirm timing and reach, then choose **Reactive Strike** on the responding card. Check the melee weapon. | A [Reactive Strike](https://2e.aonprd.com/Actions.aspx?ID=2256) ignores the multiple attack penalty. A critical hit disrupts the triggering manipulate action. Other suspended actions remain in order. |

### Spell examples

Select a listed spell under **Combat action** to spend its use. Repertoire spells can share a pool. For a cast outside the card use **Spell helper** and track the slot separately. Choose the rank, targets and any required DC. The helper offers 18 spells, with heightening and limits from the [player guides](../packages/content/spell-guides.ts).

- **Heal a mixed group.** Choose [Heal](https://2e.aonprd.com/Spells.aspx?ID=1554), rank 3 and three actions. Select willing living recipients and affected undead in the area. A single roll of 12 restores 12 HP to each living recipient, up to their maximum. An undead creature that fails its basic Fortitude save takes 12 vitality damage before defenses. [Harm](https://2e.aonprd.com/Spells.aspx?ID=1552) reverses the usual recipients. The two-action version adds 8 per rank to healing only. Enter the dice total before this bonus.
- **Control the next turn.** [Fear](https://2e.aonprd.com/Spells.aspx?ID=1524), Slow, Haste, Enfeeble, Daze, Dizzying Colors and Void Warp apply their supported conditions after responses. [Frostbite](https://2e.aonprd.com/Spells.aspx?ID=1539) can add temporary bludgeoning weakness. [Soothe](https://2e.aonprd.com/Spells.aspx?ID=1678) also improves saves against mental effects. Check the permitted use of an extra action and decide movement for a fleeing creature.
- **Deal damage.** Electric Arc, Breathe Fire, Fireball and Lightning Bolt share a damage roll across the chosen targets. Hydraulic Push needs a ruling on movement. Critical hits with [Ignition](https://2e.aonprd.com/Spells.aspx?ID=1565) or [Needle Darts](https://2e.aonprd.com/Spells.aspx?ID=1375) queue persistent damage for turn end. Ignition starts with the ranged dice. Change the formula to d6s when using the melee version in reach. For competing persistent effects with different dice, review the log and keep the stronger one.

The GM still checks target eligibility, spell variants, additional costs, special responses, multi-stage abilities and any effect described only in the card text. Use **Extra damage and traits** for materials or extra components. Add other effects under **HP, actions and conditions**.

## Creature traits and recovery

Enter comma-separated traits on the card. [Construct](https://2e.aonprd.com/Traits.aspx?ID=563) and [undead](https://2e.aonprd.com/Traits.aspx?ID=722) affect healing, damage and destruction at 0 HP. Mindless gives mental immunity. Use **void healing** for other creatures with that ability. Check the stat block for exceptions and enter additional immunities, weaknesses and resistances.

Set **Fast healing**, **Regeneration** and **Regeneration disabled by** on the combat card. For a troll susceptible to fire and acid, enter `fire, acid`. Damage of a listed type that gets through defenses suppresses regeneration through the end of the creature’s next turn. [Regeneration](https://2e.aonprd.com/MonsterAbilities.aspx?ID=72) and fast healing use separate amounts.

For a companion, mount or familiar, choose its PC under **Deployment → Minion controller**. Its [recovery checks](gm-turn-audit.md#a-dying-companion) appear on that PC’s turn. Set Toughness and Diehard on the relevant creature and Hero Points on the PC. Confirm or decline [Heroic Recovery](gm-turn-audit.md#heroic-recovery) when prompted. A shared pool can save one creature at a time.

## Water, breath and falls

1. Set **Combat environment** on each affected card. Enter swim Speed or check Underwater Marauder if appropriate. The console handles [aquatic combat](https://2e.aonprd.com/Rules.aspx?ID=2438) modifiers, fire and acid resistance, underwater range increments and fire restrictions. At the surface, specify whether an attack passes through water.
2. When a creature loses access to air, open **Breath and falls**. Choose the creature, enter its Constitution modifier and any [Breath Control](https://2e.aonprd.com/Feats.aspx?ID=5129), or enter its remaining rounds. Choose **Hold breath**. Attacks, casts and critical outcomes affect the supply. Mark silent casts and record other speech. Turn end prompts [suffocation checks](https://2e.aonprd.com/Rules.aspx?ID=2439). Choose **Restore access to air** when it can breathe.
3. For a [fall](https://2e.aonprd.com/Rules.aspx?ID=2352), resolve reactions first. Enter the distance at landing, soft surface or water depth, intentional dive and [Cat Fall](https://2e.aonprd.com/Feats.aspx?ID=5131) rank. Choose any creature struck below. Review damage and resolve the landing, including the second creature’s Reflex save.

The table supplies positions, routes, elevation, reach, line of effect, areas and cover. The tracker uses those measurements without requiring a map.

## Finish the encounter

**Review outcome** shows the base XP and which participating characters qualify for [double XP](https://2e.aonprd.com/Rules.aspx?ID=2653) below the encounter’s party level. **History** records each amount. Under **Table**, select the recipient and **XP**. The latest matching award can fill the amount. Review it before sending. The recipient decides whether to apply it. Resolve missed sessions and separate challenge rewards at the table.
