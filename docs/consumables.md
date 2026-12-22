# Using consumables during play

In **Overview → Equipment**, choose the item you intend to spend. Check the action cost, remaining stock and proposed changes in **Review**. Confirm to apply them together. Cancel leaves your inventory alone. **Undo** reverses the latest change, including the resources it spent.

For example, choose **Use Freezing Ammunition** with a loaded bow. The attack uses your weapon and attack count. Enter the opponent’s AC or the attack result. On a hit, tell the GM which save to roll and its DC, then enter their result. A critical failure shows Slowed 1 for a minute. The condition belongs to the target. If the ammunition hits you instead, enter **Freezing Ammunition** in **Incoming effect**. The sheet supplies the save and item DC and offers to apply the result to you.

## Alchemist preparations

Use **Overview → Resources** to review your formula book. Advanced Alchemy spends the daily allowance and adds infused items. For Quick Alchemy, confirm your toolkit and free hand. Creating a known consumable spends a versatile vial. A quick vial can be thrown as a bomb. Check the expiry before ending a turn or starting the next day’s preparations.

When drinking a quick item, check the duration shown in the preview. Limit any manually resolved long-lasting effect to ten minutes. See the [alchemy tests](../tests/alchemy.test.ts) for expiry, resource costs and familiar benefits.

## What each inventory option does

| Family | Entries | What to do |
| --- | ---: | --- |
| Healing and protective doses | 13 | Enter or roll healing. Choose **Apply to me** when you receive the dose. Some elixirs also protect against poison or disease. |
| Splash weapons | 37 | Make the Strike, check who is in the splash area and apply the target’s defenses. Includes 35 bombs and both kinds of sanctified water. |
| Other potions and elixirs | 109 | Check the benefit, target and duration. Make any requested choice, such as the energy in a potion. Some effects track time and display instructions only. |
| Snares | 27 | Enter the location, confirm the materials, then use the named action to trigger or disarm the snare. |
| Talismans | 53 | Attach to compatible gear. Trigger, remove or recover it from **Actions**. |
| Oils and salves | 24 | Pick eligible equipment, apply to yourself or resolve an off-sheet use. Check void healing before applying an Oil of Unlife to yourself. |
| Other supplies, scrolls, poisons and special ammunition | 119 | Follow the item prompt. Depending on the item, choose the spell, ammunition, attack, dose or target. Some items create objects or require the GM to resolve the scene. |

The [action audit](action-audit.md) checks that each of the 382 entries in the built-in Consumables category has exactly one inventory path. The categories above count each entry once, even where an item heals and grants protection. Check specific effects separately. The [generated review](rules-gaps.md) identifies 19 incoming item save presets in the supplies group. The snare and affliction profiles have separate save tables.

## Benefits that last past the action

- A [mutagen](https://2e.aonprd.com/Traits.aspx?ID=808) can change skills, defenses or Strikes. When a new dose competes with an existing mutagen, resolve the counteract roll. The inventory cost still applies if the existing mutagen stays in effect. Temporary HP from different sources do not add together.
- Some doses grant a new action. After an Energy Breath Potion, look under **Actions**. Resolving a breath tracks its recharge. Check the affected area and the targets with the GM.
- A temporary oil can change a weapon’s statistics without rewriting its permanent runes. The dialog filters eligible items by the available inventory data. Confirm missing properties and unusual materials at the table.
- If an ally can reach your [Salve of Antiparalysis](https://2e.aonprd.com/Equipment.aspx?ID=2940), choose **An ally applies this dose to me**. The ally spends the action. The sheet spends your dose. Greater salve also ends Petrified, independent of the paralysis roll.
- For a remedy, choose the source to counteract. When the sheet recorded the original DC and rank it can reuse them. For an external counteract check with a salve, solvent or talisman, enter the effect DC if known. If it is private, roll or enter your d20 and select the degree the GM announces. An unrelated source of the same condition remains in place.

## Items with a trigger

- [Affix a Talisman](https://2e.aonprd.com/Actions.aspx?ID=2632) spends the loose item and records the attachment. Removing an unused talisman returns it to inventory. The time depends on the character’s feats and proficiency, including [Rapid Affixture](https://2e.aonprd.com/Feats.aspx?ID=6497). Compatible attached items appear in **Actions**. For Swift Block Cabochon, use **Incoming effect** to review the reaction and shield damage together.
- [Snares](https://2e.aonprd.com/Rules.aspx?ID=3315) keep their location after placement. Search **Actions** for the location. Resolve the target’s save and damage, or disarm it when adjacent. The sheet does not decide when a creature enters the square. For a snare affecting your own character, use **Incoming effect** and check for a creator-specific DC.
- For an injury poison, choose a weapon when applying the dose. The attack tracks whether the coating remains. Use [afflictions](afflictions.md) to resolve a poison affecting your own character. Previewing an enemy’s stage leaves your HP and conditions alone.
- A scroll opens spell resolution. Confirm spell access, tradition and any extra components. For Spellstrike Ammunition, select a compatible weapon and eligible spell. Check the target requirements and any extra spell effects separately.

The sheet tracks one character. The table still decides who is in an area, who can see a target, whether a trigger happened, whether another creature is eligible and what happens to off-sheet targets. Check unusual hands, actions embedded in other actions, batch affixing, object placement and special ammunition exceptions against the item text. The [browser workflows](../tests/automation.e2e.ts) cover spending, triggering, recovery and undo.
