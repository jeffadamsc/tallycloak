# Saving throws during play

Open **Incoming effect** to resolve a spell or custom save. Enter the DC, or leave it blank and select the degree the GM reports **before** automatic save benefits. The preview shows the adjusted result and damage. In **Adjustments & rules**, turn off **Use automatic save benefits** if the GM already applied them. Review numeric bonuses separately under **Roll details & adjustments**. Afflictions and falling objects use the same save rules with their own outcomes.

These calculations apply to Remaster sheets. Legacy and Variant sheets retain manual save handling. A [dual-class](https://2e.aonprd.com/Rules.aspx?ID=1328) Remaster sheet can use features from either class. The stronger benefit for a given save applies once. Recorded Monk paths and each Cleric's own doctrine determine their exceptions. A proficiency increase alone, including Canny Acumen, grants no degree adjustment.

## Degrees and damage

The [check rules](https://2e.aonprd.com/Rules.aspx?ID=2278) apply natural faces first. Tallycloak checks the resulting roll against each applicable feature. The percentages below apply to basic saves. Other effects use their listed outcome, including custom damage scaling for supported spells.

| Rolled degree | Ordinary basic save | Success upgrade | Greater benefit |
| --- | --- | --- | --- |
| Critical failure | Double | Double | Failure, full damage |
| Failure | Full | Full | Failure, half damage |
| Success | Half | Critical success, none | Critical success, none |
| Critical success | None | None | None |

For example, a 13th-level Swashbuckler rolling a failure against a 23-damage Fireball takes 11 before other defenses. A rolled critical failure becomes a failure and deals 23. Halving uses the rolled failure. That distinction also applies to Assured Evasion, Fortress of Will and other features whose name does not include “Greater.”

[Incapacitation](https://2e.aonprd.com/Traits.aspx?ID=631) automatically improves a save against a listed spell when the target's level exceeds twice the casting rank. Check non-spell sources, caster checks and overlapping adjustments with the GM. The default compares upgrades against the same roll, including a single step when both incapacitation and another improvement apply. Opposing changes from incapacitation and Dragon's Presence on a failure cancel. The GM can choose another order.

## Class references

Each number is the first level that changes a success to a critical success on that save. A second number after an arrow marks the greater benefit. A dash means no unconditional upgrade from the class. The table concerns the player's own incoming saves.

| Class | Fortitude | Reflex | Will |
| --- | --- | --- | --- |
| [Alchemist](https://2e.aonprd.com/Classes.aspx?ID=56) | 11 | 15 | — |
| [Animist](https://2e.aonprd.com/Classes.aspx?ID=64) | — | — | 13 |
| [Barbarian](https://2e.aonprd.com/Classes.aspx?ID=57) | 7 → 13 | — | 15 |
| [Bard](https://2e.aonprd.com/Classes.aspx?ID=32) | — | — | 9 → 17 |
| [Champion](https://2e.aonprd.com/Classes.aspx?ID=58) | 9 | — | 11 |
| [Cleric](https://2e.aonprd.com/Classes.aspx?ID=33) | [Warpriest](https://2e.aonprd.com/Doctrines.aspx) 15 | — | 9 |
| [Commander](https://2e.aonprd.com/Classes.aspx?ID=66) | — | 15 | 11 |
| [Druid](https://2e.aonprd.com/Classes.aspx?ID=34) | — | — | 11 |
| [Exemplar](https://2e.aonprd.com/Classes.aspx?ID=65) | 15 | — | 7 → 13 |
| [Fighter](https://2e.aonprd.com/Classes.aspx?ID=35) | 9 | 15 | 3 against fear |
| [Guardian](https://2e.aonprd.com/Classes.aspx?ID=67) | 9 | 19 with Guardian Mastery | 17 |
| [Gunslinger](https://2e.aonprd.com/Classes.aspx?ID=20) | 17 | 11 | — |
| [Inventor](https://2e.aonprd.com/Classes.aspx?ID=19) | 17 | — | 11 |
| [Investigator](https://2e.aonprd.com/Classes.aspx?ID=59) | — | 15 | 11 → 17 |
| [Kineticist](https://2e.aonprd.com/Classes.aspx?ID=23) | 7 → 15 | 11 | — |
| [Magus](https://2e.aonprd.com/Classes.aspx?ID=74) | 15 | — | 9 |
| [Monk](https://2e.aonprd.com/Classes.aspx?ID=60) | Chosen path | Chosen path | Chosen path |
| [Necromancer](https://2e.aonprd.com/Classes.aspx?ID=75) | 11 → 17 | — | 3 with Mental Wards |
| [Oracle](https://2e.aonprd.com/Classes.aspx?ID=61) | — | — | 7 → 17 |
| [Psychic](https://2e.aonprd.com/Classes.aspx?ID=68) | — | — | 11 → 17 |
| [Ranger](https://2e.aonprd.com/Classes.aspx?ID=36) | 11 | 7 → 15 | — |
| [Rogue](https://2e.aonprd.com/Classes.aspx?ID=37) | 9 | 7 → 13 | 17 |
| [Runesmith](https://2e.aonprd.com/Classes.aspx?ID=76) | 11 | — | — |
| [Sorcerer](https://2e.aonprd.com/Classes.aspx?ID=62) | — | — | 17 |
| [Summoner](https://2e.aonprd.com/Classes.aspx?ID=77) | 11 | — | 15 |
| [Swashbuckler](https://2e.aonprd.com/Classes.aspx?ID=63) | — | 7 → 13 | 17 |
| [Thaumaturge](https://2e.aonprd.com/Classes.aspx?ID=69) | 15 | — | 7 → 13 |
| [Witch](https://2e.aonprd.com/Classes.aspx?ID=38) | — | — | 17 |
| [Wizard](https://2e.aonprd.com/Classes.aspx?ID=39) | — | — | 17 |

- Monks choose one save at level 7 and a different one at 11. Their level 15 choice gives the greater benefit to one of those two saves.
- Mental Wards requires `mental` or `possession` and a source marked `undead` or `haunt`. Bravery upgrades Will against fear and reduces suggested Frightened from incoming spells by 1, including on dual builds with a stronger Will feature.
- On guided sheets, use **Reflex modifier** for an incoming save to avoid damage. [Full plate](https://2e.aonprd.com/Armor.aspx?ID=50) offers [Bulwark](https://2e.aonprd.com/Traits.aspx?ID=549) at +3 in place of Dexterity. It defaults on for basic saves and guides with a damage formula. At level 19 a Guardian wearing armor can instead choose Guardian Mastery to use the armor's AC item bonus, plus 1 for Bulwark, and upgrade a success. [Armor potency](https://2e.aonprd.com/Equipment.aspx?ID=2785) contributes to that item bonus. [Automatic Bonus Progression](https://2e.aonprd.com/Rules.aspx?ID=2741) contributes its normal AC potency separately. Check alternate armor, item exceptions and mixed effects manually.

## Conditional features

Use comma-separated entries in **Effect traits**. Tags are case-insensitive. The sheet also accepts the following source and condition descriptions when the GM confirms them. The affliction tracker supplies only Poison, Disease or Curse. Adjust the roll manually for extra context there.

- [Fear](https://2e.aonprd.com/Traits.aspx?ID=598) implies [emotion](https://2e.aonprd.com/Traits.aspx?ID=590), which implies mental. [Forlorn](https://2e.aonprd.com/Feats.aspx?ID=4408) and [Undaunted](https://2e.aonprd.com/Feats.aspx?ID=4499) add a circumstance bonus and upgrade success. [Gutsy Halfling](https://2e.aonprd.com/Heritages.aspx?Ancestry=63) and [Irrepressible](https://2e.aonprd.com/Feats.aspx?ID=4469) together also convert a critical failure to failure. [Dragonblood](https://2e.aonprd.com/Ancestries.aspx?ID=86) upgrades fear successes. [Dragon's Presence](https://2e.aonprd.com/Feats.aspx?ID=5613) also worsens a fear failure. Confirm its heritage prerequisite. [Stone Face](https://pathdb.net/feat/stone-face) adds a fear bonus.
- [Death Warden Dwarf](https://2e.aonprd.com/Heritages.aspx?Ancestry=59) checks `void` or an `undead` source. [Grave Orc](https://2e.aonprd.com/Heritages.aspx?Ancestry=66) checks `death` or `void`. [Jinxed Tengu](https://2e.aonprd.com/Heritages.aspx?Ancestry=83) checks `curse` or `misfortune`. [Unwavering Mien](https://2e.aonprd.com/Feats.aspx?ID=4411) improves saves against `sleep` by one degree.
- For poison or disease, [Sewer Rat](https://2e.aonprd.com/Heritages.aspx?Ancestry=82) and [Affliction Resistance](https://pf2e.fyi/feat/affliction-resistance) upgrade success. With another applicable success upgrade, they also convert critical failures to failures without granting half damage. [Lab Rat](https://pathdb.net/feat/lab-rat) upgrades success. All three and [Thickskin Tripkee](https://2e.aonprd.com/Heritages.aspx?Ancestry=84) grant a circumstance bonus. [Poison Resistance](https://2e.aonprd.com/Feats.aspx?ID=4719) adds a status bonus against poison.
- [Irongut Goblin](https://2e.aonprd.com/Heritages.aspx?Ancestry=62) requires `ingested` plus `affliction`, `poison`, `disease`, `curse` or `sickened`. The bonus applies to eligible saves, with the success upgrade limited to Fortitude. [Breath Control](https://2e.aonprd.com/Feats.aspx?ID=5129) checks `inhaled`.
- [Ancestral Suspicion](https://2e.aonprd.com/Feats.aspx?ID=4413) checks `controlled`. [Haughty Obstinacy](https://2e.aonprd.com/Feats.aspx?ID=4477) checks `mental` with `controlled` or `direct control`. [Unfettered Halfling](https://2e.aonprd.com/Feats.aspx?ID=4463) checks `grabbed`, `immobilized` or `restrained`. [Rock Dwarf](https://2e.aonprd.com/Heritages.aspx?Ancestry=59) checks `prone` or `forced movement`.
- [Trap Finder](https://2e.aonprd.com/Feats.aspx?ID=4919) checks `trap`. [Illusion Sense](https://2e.aonprd.com/Feats.aspx?ID=4428) checks Will against `illusion`. [Reflexive Shield](https://2e.aonprd.com/Feats.aspx?ID=4803) uses an active Raised shield's circumstance bonus on Reflex saves. The earlier [Death's Drums](https://pf2e.fyi/feat/deaths-drums) feat checks for Wounded or persistent damage when recorded on a Remaster sheet.
- [Soothe](https://2e.aonprd.com/Spells.aspx?ID=1678) checks `mental`. Confirm that a `visual` effect requires looking at the source before using [Avert Gaze](https://2e.aonprd.com/Actions.aspx?ID=2309). [Bloodline Resistance](https://2e.aonprd.com/Feats.aspx?ID=6104), [Lucky Keepsake](https://2e.aonprd.com/Feats.aspx?ID=4505) and the selected [Call on Ancient Blood](https://2e.aonprd.com/Heritages.aspx?ID=234) reaction recognize listed spells. Magical tags such as `magical` or `arcane` identify custom magical sources. Confirm possession of the keepsake and handle later reaction benefits manually.

- [Orc Superstition](https://2e.aonprd.com/Feats.aspx?ID=4516) and [Leshy Superstition](https://2e.aonprd.com/Feats.aspx?ID=4496) can spend a reaction for a circumstance bonus against a magical effect. [Raise Symbol](https://2e.aonprd.com/Feats.aspx?ID=4658) gives a temporary +2 circumstance bonus to saves and upgrades successes against vitality and void effects.
- Against a critical weapon hit, [Cringe](https://2e.aonprd.com/Feats.aspx?ID=5612) reduces a single damage total by level plus 2. Confirm awareness of the attacker and check that attacker’s 24-hour immunity. Multi-part damage needs manual review. The [feat browser tests](../tests/feats.e2e.ts) exercise reaction use.

## Verification and limits

The [domain matrix](../tests/save-benefits.test.ts) exercises automatic degree changes at levels 1–20 for 29 individual profiles and 812 ordered dual-class pairs, three saves and four degrees. That gives 201,840 cases using controlled role and level inputs. Separate tests exercise actual Monk advancement, conditional features, armor substitutions, non-basic scaling, manual totals and edition boundaries. The [browser workflow](../tests/save-benefits.e2e.ts) uses a guided dual build to check private results, the override, damage preview, confirmation, reload, undo and an initial poison exposure.

This review covers save adjustments in [Incoming effect](../apps/web/incoming.tsx), [afflictions](../apps/web/affliction.tsx) and [falling objects](../apps/web/environment.tsx). Ordinary check logs, actions with their own saves, enemy attack rolls, companion turns and other forms of condition entry have separate paths. Verify feat legality, source-specific immunities, conflicting adjustments, unusual damage tables, durations, later saves such as Stubborn, effects on allies, eidolon effects and specialized reactions with the GM. See [content and license notes](content-licenses.md) and the [wider audit](player-rules-audit.md).
