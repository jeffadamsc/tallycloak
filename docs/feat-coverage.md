# Using feats during play

Select a feat in **Build**. In **Overview**, search by its name or use **Actions → Action type → Benefits**. A benefit opens a reminder. A separate ability such as **Wave Fan** appears under its own name. Choose **Reactions** for a trigger that spends a reaction. If an item, attack or spell is required, confirm that the character has it ready.

## What the action audit measures

Run `npm run rules:gaps` for the review table and JSON report. The [fact table](../packages/content/feat-facts.ts) points to the individual rules checked for timing. Multiple class entries can share a name. For example, [druids](https://2e.aonprd.com/Feats.aspx?ID=322) and [rangers](https://2e.aonprd.com/Feats.aspx?ID=4879) have different level gates for Mature Animal Companion. The generator compares the appropriate source level with every local feat record.

| Type | Builder records | Additional granted actions |
| --- | ---: | ---: |
| Single action | 365 | 7 |
| Activity | 180 | 6 |
| Reaction | 151 | 0 |
| Free action | 81 | 0 |
| Exploration | 18 | 0 |
| Downtime | 5 | 0 |
| Benefit or separate grant | 1,376 | 0 |
| Total | 2,176 | 13 |

`node tools/audit-actions.mjs` checks that selected feats have reachable guidance. It simulates the 813 activations on a fixture, including time categories, action and reaction costs, frequency markers and Mythic Point expenditure where configured. It supplies prerequisites such as an earlier attack for Press. This leaves legal character construction, the full trigger, subordinate actions and individual effect exceptions to check separately.

The counts include 1,940 feat rows and 236 directly profiled archetype entries. Many other archetype routes point to an existing ability. The [additional feat profiles](../packages/content/core-feats.ts) supply timing, traits, level and available prerequisite or roll hints. The sheet tracks a frequency for 131 profiles. Reference shows the timing, available checks and granted actions before a feat is selected. Review the linked rule for restrictions that depend on the target or situation.

## What changes on the sheet

- [Superstition](https://2e.aonprd.com/Instincts.aspx?ID=13) increases Rage damage and adds a status bonus on saves against magic. When you gain the temporary HP, you can also regain that many HP once per 10 minutes. Mark a witnessed spellcaster separately for each Strike. From level 9, mark a spell cast using one of your two chosen traditions to apply [Raging Resistance](https://2e.aonprd.com/Classes.aspx?ID=57). Remember your traditions separately. Track the frightened minimum for willingly accepted magic manually. Add a custom **Broken anathema** effect if you lose the instinct’s benefits and remove it after a day of re-centering.
- Variable activities such as One-Inch Punch, To Battle!, Furious Sprint and Doctor’s Visitation offer their action counts in Overview. Check subordinate rolls and movement against the selected mode.

- [Assurance](https://2e.aonprd.com/Feats.aspx?ID=5121) uses 10 plus proficiency on the chosen skill. The option hides the die and ignores other modifiers. [Halfling Luck](https://2e.aonprd.com/Feats.aspx?ID=4458) keeps the second die on eligible failed checks. [Cat’s Luck](https://2e.aonprd.com/Feats.aspx?ID=5544) keeps the higher die on a failed Reflex save. Review both rolls before confirming. The engine checks for conflicts with Hero Points, Sure Strike and Rewrite Fate.
- [Bon Mot](https://2e.aonprd.com/Feats.aspx?ID=6466) uses Diplomacy against the target’s Will DC. Its critical failure can apply a timed penalty to this character. A later success removes it. [Quick Jump](https://2e.aonprd.com/Feats.aspx?ID=5196) shortens High Jump and Long Jump. [Natural Medicine](https://2e.aonprd.com/Feats.aspx?ID=5182) adds Nature to the Treat Wounds roll choices.
- Track yourself or enter a patient’s name for [Treat Wounds](https://2e.aonprd.com/Actions.aspx?ID=2399). The one-hour immunity starts when treatment begins. With [Continual Recovery](https://2e.aonprd.com/Feats.aspx?ID=5137), ten minutes of care cover the entire immunity. [Battle Medicine](https://2e.aonprd.com/Feats.aspx?ID=5125) tracks one day for each patient on this healer’s sheet. Confirm exceptions and other healers separately.
- See [defensive reactions](save-benefits.md) for Cringe, magical saves and Raise Symbol. Confirm the trigger before spending a reaction.
- [Double Slice](https://2e.aonprd.com/Feats.aspx?ID=4769) checks the second weapon for agile. [Paired Shots](https://2e.aonprd.com/Feats.aspx?ID=8672) checks both loads. Choose which Strike receives eligible precision damage. [Double Shot](https://2e.aonprd.com/Feats.aspx?ID=4788) applies −2 to both attacks against different targets. [Twin Takedown](https://2e.aonprd.com/Feats.aspx?ID=494) and [Twin Feint](https://2e.aonprd.com/Feats.aspx?ID=4921) advance the attack penalty between rolls. Use the target’s off-guard AC for Twin Feint’s second attack. See the [weapon guide](weapons.md) for ammunition and conditional damage.
- The [single-Strike routes](../packages/domain/strike-feats.ts) cover Combat Grab, Intimidating Strike, Head Stomp, Parting Shot, Lunge, Skirmish Strike, Mug, Disrupt Prey and Mythic Strike. The attack, ammo and activity appear together in review. [Intimidating Strike](https://2e.aonprd.com/Feats.aspx?ID=4782) shows frightened only as a target instruction. The player checks whether damage was dealt.
- [Rage and Quick-Tempered](https://2e.aonprd.com/Classes.aspx?ID=57) check fatigue and existing Rage. Quick-Tempered also checks the opening turn, encumbrance and armor. Opt into applicable [instinct damage](https://2e.aonprd.com/Instincts.aspx) in the dialog. Losing consciousness, ending combat or reaching a minute ends Rage. Its remaining temporary HP expire with it. Another source’s temporary HP stay in place. Rage can restart during the following minute without a fresh HP grant.
- [Cat Nap](https://2e.aonprd.com/Feats.aspx?ID=5543) proposes ten minutes of sleep and an hour of temporary HP. [Tough Cookie](https://2e.aonprd.com/Feats.aspx?ID=7866) checks current HP against the reduced maximum. Confirm replacement explicitly if the character already has temporary HP.
- [Orc Ferocity](https://2e.aonprd.com/Feats.aspx?ID=4514) is available in **Incoming effect** when the final damage would drop the character to zero. It spends the reaction and use, leaves 1 HP and increases wounded. Incredible Ferocity changes its recovery to one hour. Undying Ferocity grants temporary HP.
- Feats with an individual clock reset as time passes. Daily uses reset at [daily preparations](https://2e.aonprd.com/Rules.aspx?ID=2443), including a GM-declared night with preparations and a paused clock. Ending an encounter clears stances. A six-second turn advances timed effects. An elapsed round is an approximation for triggers tied to another creature’s turn.
- Mythic feat choices are read from advancement history. Fifteen [point costs](../packages/domain/feat-rules.ts) spend a point on confirmation. Triggers, external targets, special movement, immunities and outcomes still need individual resolution.

## Open questions

The following four labels are excluded from new recommendations and choices. Three names retained for existing sheets have no verified individual entry yet. **Eat Anything**, **Hurried Retreat** and **Tengu Mariner** display the uncertainty and possible, separately named options to check. **Flowing Kinetics** has a [playtest source](https://downloads.paizo.com/PZO2113_KineticistClassPlaytest.pdf#page=11). Verify its use at the table. The [Legendary Negotiation](https://2e.aonprd.com/Feats.aspx?ID=804) entry accepts the older local label in play.

A source link or a reminder does not establish that every benefit has been applied. Verify grants on familiars, action compression, casting and impulse variants, passive bonuses, eligibility, special ammunition, party targets, additional daily activations and conflicting triggers against each entry. Check individual prerequisites and errata before relying on imported choices. See [the full review queue](rules-gaps.md).

## Regression tests

- [Feat rules](../tests/feat-rules.test.ts), [paired weapons](../tests/paired.test.ts), [Mythic progression](../tests/mythic.test.ts), [weapon profiles](../tests/strikes.test.ts) and [ancestries](../tests/heritage-benefits.test.ts)
- [Catalog routing on desktop and phone](../tests/library.e2e.ts), [feat workflows](../tests/feats.e2e.ts), [weapon workflows](../tests/weapons.e2e.ts) and [travel](../tests/environment.e2e.ts)
