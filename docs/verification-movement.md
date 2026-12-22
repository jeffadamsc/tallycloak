# Verification of movement, time and checks

Run `node --test tests/travel.test.ts tests/movement-effects.test.ts tests/skill-options.test.ts` with Node 24.12 or later. These checks exercise the current character's rules. The GM supplies terrain, target eligibility, applicable traits, exposure and rulings about interruptions.

## Movement and time

| Scenario | Expected result |
| --- | --- |
| Five squares including two diagonals, one difficult and one greater difficult | The path costs 45 feet. Ignoring one [terrain grade](https://2e.aonprd.com/Rules.aspx?ID=2366) reduces it to 35 feet. The [diagonal surcharge](https://2e.aonprd.com/Rules.aspx?ID=2345) applies independently. |
| Command a [horse companion](https://2e.aonprd.com/AnimalCompanions.aspx?ID=76) to support and move | The rider spends one action. The [companion](https://2e.aonprd.com/Rules.aspx?ID=2113) spends both of its actions and has its own 40-foot Speed. Confirm the rider’s position, distance moved before the Strike and support damage at the table. |
| A [Wetlander Lizardfolk](https://2e.aonprd.com/Heritages.aspx?ID=345) or [Riverside Tripkee](https://2e.aonprd.com/Heritages.aspx?ID=362) drinks [Sea Touch Elixir](https://2e.aonprd.com/Equipment.aspx?ID=2889) | Swim Speed changes from 15 feet to 20 until the dose expires. A faster Speed remains available. Use the action field for a conditional Speed, such as one from a particular surface or temporary form. |
| [Extreme cold](https://2e.aonprd.com/Rules.aspx?ID=2820) for 26 minutes, protected for the first 5 minutes 30 seconds | The first hit occurs after 15 minutes 30 seconds. The second occurs 10 minutes later. Resistance ending at 15 minutes 10 seconds protects against neither. Splitting the trip at minute 15 gives the same result. |
| [Suffocation](https://2e.aonprd.com/Rules.aspx?ID=2439) while an earlier unconscious effect is active | Access to air ends the suffocation at positive HP. An earlier effect keeps its original deadline. Holding breath blocks rest and travel. |
| [Rest and preparation](https://2e.aonprd.com/Rules.aspx?ID=2443) with the clock held | A GM-declared night with preparation clears ordinary travel fatigue and daily expenditure. It leaves a running hourly cooldown intact. Check interruptions and time already spent with the GM. |

## Checks and damage

- [Versatile Performance](https://2e.aonprd.com/Feats.aspx?ID=4578) offers Performance for Make an Impression, Demoralize and acting to Impersonate. The Performance rank can qualify the character for social skill feats. Actual skill ranks stay unchanged.
- A [Chirurgeon](https://2e.aonprd.com/ResearchFields.aspx?ID=6) can choose Crafting on a Medicine check and qualify with its rank. [Natural Medicine](https://2e.aonprd.com/Feats.aspx?ID=5182) offers Nature only for Treat Wounds. Confirm the wilderness circumstance bonus with the GM.
- [Fortune and misfortune](https://2e.aonprd.com/Rules.aspx?ID=2278) cancel on the same roll. A skill check under Ill Omen leaves Sure Strike available for an attack. The [degree tests](../tests/save-benefits.test.ts) check class changes alongside natural faces and incapacitation.
- The [current Player Core immunity, weakness and resistance text](https://2e.aonprd.com/Rules.aspx?ID=2312) includes the cold iron and repeated fire damage example. The regression applies each weakness once, includes separate physical and all-damage resistance assignments, checks the silver exception, removes precision and retains critical-only dice when doubling is prevented. Select the material and shared resistance assignments for the actual hit.
- [Arsenic](https://2e.aonprd.com/Equipment.aspx?ID=3322) blocks reducing Sickened while active. Ending the affliction leaves a separate Phantom Pain source. Removing that source ends its linked mental damage and preserves unrelated acid damage. See [affliction exceptions](afflictions.md#decisions-that-still-need-context) for mixed damage, triggers and special cures.
