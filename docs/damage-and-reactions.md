# Damage, reactions and recovery

## One incoming effect

Choose **Overview → Incoming effect**. Use the attacker’s total, or give the GM the displayed save total and select the degree they announce. The [save reference](save-benefits.md) covers character-specific modifiers and degree changes. For a weapon, enter the damage type if known. Supply the amount before multiplying unless the GM already scaled it.

Use **Add damage type or dice total** for additional components of one effect. Match precision damage to its base type. Enter splash or critical-only dice as their own component. Thunderstrike, Invoke Spirits, an unholy target of Holy Light and the center of Falling Stars supply their second damage group automatically. Review each group before confirming.

- [Damage rolls](https://2e.aonprd.com/Rules.aspx?ID=2301) group matching damage. Precision immunity removes the precision part. The critical-only and splash components stay separate from the doubling step.
- [Immunities, weaknesses and resistances](https://2e.aonprd.com/Rules.aspx?ID=2312) apply before blocking and temporary HP. For example, 8 fire and 8 acid against fire resistance 4 and resistance 7 to all damage normally leave 4 fire and 1 acid. The selector lets the player assign the shared resistance to the other group.
- In **Character details**, enter defenses separated by commas or newlines. Examples include `fire 5`, `physical 3 (except silver)`, `all damage 2`, and `precision` under immunities. Put materials and effect traits under **Adjustments & rules**. Check unusual exceptions, incomplete source information and special immunities manually. A damage immunity and immunity to the entire effect have different scopes.

A critical miss deals no splash. For an ordinary weapon miss, mark **This weapon deals splash damage** if applicable and enter just the splash amount. The sheet keeps critical-only components out of the total if a changed attack roll turns a critical hit into a hit. Immunity to critical hits prevents doubling on attacks. It leaves extra critical-only dice and a critically failed basic save intact. See [Player Core, immunity](https://2e.aonprd.com/Rules.aspx?ID=2312).

## Knockouts and held gear

On a Remaster knockout, review the held items that will drop. For direct damage, check **Keep** beside any item the GM allows you to retain. Dropped items stay listed outside carried Bulk. Waking leaves them on the ground. After checking reach and hand availability, use **Pick up** for each Interact. [Sleep and waking](player-rules-audit.md#unconsciousness-and-sleep) explains when a character can attempt a noise check. If a critical Trip reduces HP to zero, the attack and knockout share one Prone condition.

## Bombs

Choose a carried bomb under **Overview → Equipment** to throw it, or enter its full name and grade under **Incoming effect** when targeted. Use the separate damage field for the initial amount before splash. For the 35 catalog bombs the sheet adds the listed splash automatically. It applies defenses to the combined amount for each type.

| Source | What to check |
| --- | --- |
| [Acid flask](https://2e.aonprd.com/Equipment.aspx?ID=3286) | Starts at 1 direct damage, with persistent dice that increase by grade. |
| [Alchemist’s fire](https://2e.aonprd.com/Equipment.aspx?ID=3287) | Direct fire dice, fixed persistent fire and splash. |
| [Bottled lightning](https://2e.aonprd.com/Equipment.aspx?ID=3290) | On a hit the target becomes off-guard. |
| [Frost vial](https://2e.aonprd.com/Equipment.aspx?ID=3293) | On a hit the target takes a status penalty to Speed. |
| [Blasting stone](https://2e.aonprd.com/Equipment.aspx?ID=3288) | The legacy shop label Thunderstone also works. Hits prompt a Fortitude save against the grade’s DC for Deafened. |

[GM Core, alchemical bombs and splash](https://2e.aonprd.com/Rules.aspx?ID=3180) and the [Alchemist](https://2e.aonprd.com/Classes.aspx?ID=56) supply throw and damage rules. A miss deals splash only to the intended target. A hit can splash nearby creatures. A critical hit doubles the initial and persistent damage while adding splash once. The player spends the item on every attempt. A held bomb takes one Strike. Drawing it normally adds an Interact action. [Quick Bomber](https://2e.aonprd.com/Feats.aspx?ID=5764) combines drawing and throwing, and [Far Lobber](https://2e.aonprd.com/Feats.aspx?ID=5763) increases the listed range increment. [Bomber discoveries](https://2e.aonprd.com/ResearchFields.aspx?ID=5) and [Expanded Splash](https://2e.aonprd.com/Feats.aspx?ID=5788) unlock target-only, Intelligence-based and wider splash options when applicable.

The app tracks its own character. Apply other creatures’ defenses separately. Check distance, cover, specialized bomb modifications, non-standard splash amounts, target immunities, a stone exploding against a surface and exact start or end boundaries on another actor’s turn with the GM. A one-round condition stands in for these boundaries. The item counter in Inventory outside encounters supports recording consumption separately.

## Elixirs and holy water

Choose **Overview → Equipment**. Check **Apply to me** when drinking an elixir. Leave it clear when administering to someone else. Either choice spends one dose on confirmation. Sickened prevents drinking. Protective effects use the game clock.

| Item | Effect on the current character |
| --- | --- |
| [Lesser antidote](https://2e.aonprd.com/Equipment.aspx?ID=3296) | +2 item bonus to Fortitude against poison for 6 hours. |
| [Lesser antiplague](https://2e.aonprd.com/Equipment.aspx?ID=3297) | +2 item bonus to Fortitude against disease for 24 hours. |
| [Elixir of life](https://2e.aonprd.com/Equipment.aspx?ID=3308) | Roll the grade’s healing and gain its item bonus to saves against poison and disease for 10 minutes. |

The highest matching item bonus applies, including a bonus from an invested resilient rune. Each dose keeps its own expiry time. Confirm that the incoming effect has the relevant poison or disease trait.

[Holy water](https://2e.aonprd.com/Equipment.aspx?ID=3001) uses a simple thrown Strike with a 20-foot range increment. Its 1d6 spirit damage and 1 splash damage affect only unholy creatures. When targeted, check **I have the unholy trait** only if it applies. When throwing, check the traits of the target and anyone in the splash area at the table. Custom items and exceptions to these traits require manual review.

[Unholy water](https://2e.aonprd.com/Equipment.aspx?ID=3006) uses the corresponding holy target check. The [consumables guide](consumables.md) covers other potions, oils, remedies, ammunition and poisons.

## Reactions and gear

An affixed Swift Block Cabochon can supply the trigger on a lowered, usable shield. Choose the block in **Incoming effect** and review the reaction, talisman, Hardness and HP changes together. The [equipment tests](../tests/automation.e2e.ts) include a hit for 16 against Hardness 10.

For an incoming item, enter its name. A printed DC can be filled in immediately. For example, Terrifying Ammunition calls for Will against DC 20. A failure or critical failure keeps Frightened at a minimum of 1. **Actions → Calm down** spends the required action so the condition can decrease again at turn end. Stone Bullet can start [repeat Fortitude saves](spell-coverage.md#follow-up-saves).

[Reactive Shield](https://2e.aonprd.com/Feats.aspx?ID=4772) is offered on a would-be melee hit with a known total. Confirm the attack is melee. The sheet raises the held shield and rechecks the hit with the new AC. [Quick Shield Block](https://2e.aonprd.com/Feats.aspx?ID=4816) and [Tactical Reflexes](https://2e.aonprd.com/Feats.aspx?ID=4830) add restricted reactions. A qualifying action spends the restricted reaction first. Other reactions can still spend the general reaction. Refresh them with **Next turn**.

[Shield Block](https://2e.aonprd.com/Feats.aspx?ID=5212) applies Hardness once. The shield takes the remainder even when temporary HP protect its wearer. At or below the [Broken Threshold](https://2e.aonprd.com/Conditions.aspx?ID=60), a shield loses its raised AC bonus. At zero HP it is destroyed. For example, a [steel shield](https://2e.aonprd.com/Shields.aspx?ID=19) blocking 15 damage loses 10 of its 20 HP and breaks.

The app recognizes [bucklers](https://2e.aonprd.com/Shields.aspx?ID=17), [wooden](https://2e.aonprd.com/Shields.aspx?ID=18), steel and [tower shields](https://2e.aonprd.com/Shields.aspx?ID=20) with the six [reinforcing rune](https://2e.aonprd.com/Equipment.aspx?ID=2811) tiers. For an unrecognized material or another object, select one item in **Inventory** and choose **Track object HP**. Use the final statistics after material and rune changes. Enter direct [item damage](https://2e.aonprd.com/Rules.aspx?ID=2160) before Hardness. **Repair with Crafting** opens the [repair workflow](downtime.md). A custom HP restoration records a result already settled at the table. The broken armor penalty uses the armor weight in the catalog.

[Investment](https://2e.aonprd.com/Rules.aspx?ID=3138) tracks both the active count and today’s total. Removing an investment does not release its daily slot. Daily preparations retain the active selection and release the spent slots. Check which worn items actually require investment. Review old saves whose armor or imports already include a magical save bonus.

## Persistent effects

For [persistent damage](https://2e.aonprd.com/Conditions.aspx?ID=86), enter one damage type and the formula for each source. A stronger amount replaces a weaker amount of that type. If the ranges overlap, confirm the GM’s choice. Eight [spells](spell-coverage.md) can supply the amount from the result. If the first hit is completely prevented, confirm whether its persistent damage still applies.

Choose **Next turn** in an encounter or **Resolve persistent damage** outside one. Roll all dice or enter physical totals and individual flat checks. Damage lands simultaneously, so multiple types can increase Dying only once. Each type ends independently. **Assist recovery** allows an additional attempt before turn end, usually with two actions from the person helping. Record a GM-approved automatic end using the remove button. Heal to full to end bleed.

[Fast healing and regeneration](https://2e.aonprd.com/Rules.aspx?ID=2319) work at turn start. [Regenerate](https://2e.aonprd.com/Spells.aspx?ID=1648) defaults to acid and fire suppression. **Damage** accepts the damage types when regeneration is active. For a different source, edit **Regeneration** and change the suppressing types. Enter **Fast Healing** as a condition with the HP per turn and duration. Time skips do not simulate every missed turn. Review off-turn timing and exceptional death, organ or limb effects with the GM.

[Hero Points](https://2e.aonprd.com/Rules.aspx?ID=2333) follow the real session. Use **Time & recovery → Activity → Start session** or **End session**. Record additional awards in Resources. Both actions leave the clock, preparation and sleep unchanged.

## Test evidence and remaining exceptions

[Bombs and holy water](../tests/bombs.test.ts), [elixirs](../tests/elixirs.test.ts), [damage](../tests/damage.test.ts), [durability](../tests/durability.test.ts), [turns](../tests/turn.test.ts), [session rules](../tests/session-rules.test.ts), [persistent damage](../tests/persistent.test.ts), [HTTP confirmation](../tests/api.test.ts) and [browser scenarios](../tests/play.e2e.ts) exercise these paths. Remaining exceptions include ambiguous overlapping defenses, automatic recognition of weapon materials and traits, custom splash areas, simultaneous reactions from multiple actors, alternate shield materials, damaged gear outside the tracked workflows, and source-specific turn boundaries. Legacy fixed-value persistent conditions lack damage types. Re-enter them as typed sources before using automatic resolution.
