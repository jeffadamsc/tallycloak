# Solo rules coverage

The `solo-1` engine treats imported and manual sheet totals as confirmed baselines. Guided characters start from calculated values. Reference searches 2,904 local entries with category, level, rank and page controls. Legacy and manual variant profiles use explicit modifiers. Guided Remaster builds support the optional rules below.

| Area | Supported now | Manual or deferred |
| --- | --- | --- |
| HP | Final damage, temporary absorption and replacement, healing cap, warning at zero | Raw mitigation, dying, unconscious and wounded transitions |
| Checks | Physical or generated d20, DC thresholds, natural face adjustment, skills, saves, Perception, common weapon Strikes and [multiple attacks](https://2e.aonprd.com/Rules.aspx?ID=2289) | Contextual bonuses, alternate attack modes, critical effects, fortune and misfortune |
| Conditions | Selected Remaster penalties including Frightened, Sickened, [Clumsy](https://2e.aonprd.com/Conditions.aspx?ID=61), [Enfeebled](https://2e.aonprd.com/Conditions.aspx?ID=71), Off-guard and timers | Specific targets, turn boundaries and most actions caused by conditions |
| Spells | Suggested spells by rank, signature selection, prepared copies, class grants, separate daily pools, spellbooks and Psychic amps | Complete spell access, costs, special slots, targeting and individual effects |
| Equipment | Shop, custom orders, sale, investments, lots, storage, runes, material pricing, guided armor changes | Imported bonuses, exceptional armor penalties, unlisted magical item effects and container exceptions |
| Advancement | Levels 1–20, XP or milestone, staged boosts, skill ranks, selected feats, class choices and 29 class dedications, ten other archetypes, downtime retraining and seven variant options | Unlisted prerequisites, subclass effects, other archetypes and spell retraining |
| Time | Explicit seconds, standard one-point Refocus over ten minutes, GM-entered rest healing, separate Daily pool reset | Concurrent shared time, feat exceptions, Treat Wounds outcomes and initiative order |
| Companions | Familiar abilities, animal and construct progression, shared eidolon HP, attacks and saves | Remaining templates, trait effects, action limits and detailed eidolon choices |
| Assistant | Local structured proposals, fixed summaries, filtered lookup, confirmation and receipts | Broad compendium retrieval, multi-turn planning, live model validation |
| Roster | Independent solo saves and reversible runtime changes | Shared parties, GM permissions, mapless encounter automation |

For this tracker, rest starts must be at least 24 game hours apart. Preparations require a new rest and at least 24 game hours since the last preparation. These are local safeguards. Confirm actual recovery eligibility and amounts with the GM. Adjust individual pools manually for exceptions.

**Reference** contains 42 [conditions](https://2e.aonprd.com/Conditions.aspx) and 31 activity records, including [basic actions](https://2e.aonprd.com/Actions.aspx). Apply a condition from search or attach a typed modifier to one or more targets. The [stacking calculation](https://2e.aonprd.com/Rules.aspx?ID=2281) takes the strongest positive and negative of each type independently. Untyped penalties accumulate. Check bonuses already included in manually entered totals. Automatic triggers tied to a particular creature’s turn require manual handling. Use a zero duration for manually adjudicated effects. Updating an effect with the same name replaces that entry. Use distinct labels for separate manually tracked sources.

## Character creation and advancement

The [creation tables](../packages/content/creation.ts) cover 29 [class profiles](https://2e.aonprd.com/Classes.aspx), 16 ancestries and 55 selected backgrounds. Each class links to its advancement table using its Archives of Nethys ID. Compare the [creation steps](https://2e.aonprd.com/Rules.aspx?ID=2027), [starting funds](https://2e.aonprd.com/Rules.aspx?ID=2038) and [leveling procedure](https://2e.aonprd.com/Rules.aspx?ID=2065).

The planner groups initial choices and later changes by level. It tracks the sources of [attribute boosts](https://2e.aonprd.com/Rules.aspx?ID=2036), [voluntary flaws](https://2e.aonprd.com/Rules.aspx?ID=2033), alternate ancestry boosts and incomplete boosts. The [worked character example](https://2e.aonprd.com/Rules.aspx?ID=2060) is a regression test. Remaster [orcs](https://2e.aonprd.com/Ancestries.aspx?ID=66) have two free boosts.

A new high-level character can use the currency and item allowance, a GM-approved lump sum or the level 1 purse. See [Treasure for New Characters](https://2e.aonprd.com/Rules.aspx?ID=2662). Optional class gear suggestions buy individual lots at list price. Permanent slots filter by level and do not deduct from the currency budget. Paid extras use the same price and lot logic as Inventory. Confirm availability and any unfilled choices with the GM. Leveling or revising an existing character grants no new starting funds.

Level review calculates HP including retroactive Constitution, selected save and defense increases, partial boosts, skills and selected features such as [Skilled Human](https://2e.aonprd.com/Heritages.aspx?ID=261) and [Toughness](https://2e.aonprd.com/Feats.aspx?ID=5227). Guided builds grow base daily rank pools while preserving spent slots. [Prepared copies](https://2e.aonprd.com/Classes.aspx?ID=34) consume one use apiece. Add duplicates for multiple castings. Daily preparations restore the current list. Check spell lists, special slots, focus grants and class exceptions separately. Confirmed profiles preserve existing totals and require manual review of spell pools, armor caps and bonuses.

Class feature reminders identify milestones. Many effects still need manual resolution. Skill limits and selected feat prerequisites are enforced. Other choices, including free text, require player verification. A successful review cannot certify a legal build. Check apparent conflicts against the class table and your GM’s rules.

The [ancestry profiles](https://2e.aonprd.com/Ancestries.aspx) suggest size, vision and languages for guided builds. Check ancestry access, heritage exceptions and additional languages before play. **Edit details** keeps descriptive overrides on the character. Imported notes about immunities, resistances or weaknesses do not modify damage automatically.

The builder also lists 18 [versatile heritages](https://2e.aonprd.com/Ancestries.aspx?Versatile=true). [Aiuvarin](https://2e.aonprd.com/Ancestries.aspx?ID=69) and [Dromaar](https://2e.aonprd.com/Ancestries.aspx?ID=70) open the corresponding Elf or Orc ancestry choices. Verify access and specific benefits before play.

**Plan ahead** projects selected future levels separately from current HP, XP, spent slots and gear. The next confirmed advancement consumes the matching plan entry. Check subsequent levels after changing earlier choices.

The [general feat table](https://roll20.net/compendium/pf2/Chapter%205%20-%20Feats) supplies level gates and selected prerequisites. The engine applies chosen Canny Acumen proficiencies, Armor Proficiency, martial Weapon Proficiency and Untrained Improvisation to supported checks. Incredible Initiative affects initiative only. Confirm advanced weapon choices, armor exceptions and circumstance bonuses manually.

## Spellcasting and class choices

Review the suggested spells by rank during creation. **Spells** also shows secondary pools even when no spell uses them yet. Track special access separately. Examples include [Cleric fonts](https://2e.aonprd.com/Classes.aspx?ID=33), [Wizard curriculum](https://2e.aonprd.com/Classes.aspx?ID=39), [Bard signatures](https://2e.aonprd.com/Classes.aspx?ID=32), [Psychic amps](https://2e.aonprd.com/Classes.aspx?ID=68) and [Animist apparitions](https://2e.aonprd.com/Classes.aspx?ID=64). The [Magus](https://2e.aonprd.com/Classes.aspx?ID=74) and [Summoner](https://2e.aonprd.com/Classes.aspx?ID=77) use their current nine-rank tables. The local spellbook records known spells and can prepare copies. Verify learning costs, school access, daily preparation timing and remaining choices.

The six guided [wizard curricula](https://2e.aonprd.com/ArcaneSchools.aspx) offer an extra cantrip and ranked slots. Unified Magical Theory uses its own book allowance. The planner suggests initial and additional learning for [wizards](https://2e.aonprd.com/Classes.aspx?ID=39), [witch familiars](https://2e.aonprd.com/Classes.aspx?ID=38) and [magi](https://2e.aonprd.com/Classes.aspx?ID=74). Review choices after overrides. Additional learning, copying costs and school changes may require manual reconciliation.

The [multiclass planner](../packages/domain/archetypes.ts) accepts eligible [dedications](https://2e.aonprd.com/Rules.aspx?ID=2128) in class slots or separate [Free Archetype](https://2e.aonprd.com/Rules.aspx?ID=2751) slots. It checks selected attributes, skills and prior feats and tracks [spellcasting benefits](https://2e.aonprd.com/Rules.aspx?ID=2132). Verify subchoices, access and granted actions with your GM.

## Optional rules and companions

- [Dual-Class PCs](https://2e.aonprd.com/Rules.aspx?ID=1328) use both class choices and the better HP, saves, Perception, weapon ranks and AC. Shared boosts and skill increases apply once. Each class has independent spell slots. The builder defaults to an extra starting boost when the keys differ. Turn it off for a table using a single class boost. Review feat interactions, tradition access and overlapping class benefits.
- [Retraining](https://2e.aonprd.com/Rules.aspx?ID=2447) in the guided editor replaces a single feat, chosen skill or recorded feature. The editor replays the original levels. Adjust the default week and instructor fee with the GM. Repertoire swaps, dependent choices and unusual exceptions require manual review.
- [Gradual boosts](https://2e.aonprd.com/Rules.aspx?ID=1300), [Ancestry Paragon](https://2e.aonprd.com/Rules.aspx?ID=1336), [Proficiency without Level](https://2e.aonprd.com/Rules.aspx?ID=2762) and [Automatic Bonus Progression](https://2e.aonprd.com/Rules.aspx?ID=2741) affect guided calculations. Check combinations with the GM.
- [Mythic](https://2e.aonprd.com/Rules.aspx?ID=3320) gives three points in place of Hero Points. Choose a Calling, a feat at each even level and a [destiny](https://2e.aonprd.com/MythicDestinies.aspx) at 12. Rewrite Fate spends a point on a new skill or saving throw roll. With Proficiency without Level, this tool uses +10 for mythic proficiency. Confirm house rules, feat prerequisites and activation effects manually.
- [Animal companions](https://2e.aonprd.com/Rules.aspx?ID=2113), [constructs](https://2e.aonprd.com/Rules.aspx?ID=1600), [familiars](https://2e.aonprd.com/Rules.aspx?ID=2121) and [eidolons](https://2e.aonprd.com/Classes.aspx?ID=77) use separate profiles. Eight animal templates and a custom profile are available. Recheck HP and specialization choices after imports.

## Measured coverage

Run `npm run coverage` for counts derived from live tables and a temporary in-memory database. The [check workflow](../.github/workflows/check.yml) runs the same checks on pushes and pull requests. This checks consistency and reachability. It does not compare every choice against Pathbuilder.

| Local check | Cases |
| --- | ---: |
| Level 1 class, ancestry and background defaults with +4 in the key attribute | 25,520 |
| Standard levels 1–20 across ancestry, class, path and allowed key | 2,896 |
| Same paths with Free Archetype, including gear and spell suggestions | 2,896 |
| Same paths with six variants enabled together, excluding Dual Class | 2,896 |
| Ordered pairs of distinct classes with default paths through level 20, including suggested spells | 812 |
| Same ordered pairs with all seven variants enabled | 812 |

The search index includes 143 paths, 89 heritages, 555 class feat entries, 204 ancestry feat entries, 94 skill feats, 19 general feat choices including four Canny Acumen specializations, 187 spells, 865 archetype entries, 11 Mythic Callings, 26 mythic feats and 13 destinies. Counts include named combinations and repeated options across classes. The [source review](content-licenses.md) excludes unverified third-party packs. Full book coverage, all prerequisite interactions and real-export comparisons remain open.

## Equipment and money

The [local shop](../packages/content/gear.ts) has 242 base entries plus material and rune combinations. Purchases record the selected lot size and list value. The wallet stores [coin counts](https://2e.aonprd.com/Rules.aspx?ID=2144) and validates the total in copper. [Standard sales](https://2e.aonprd.com/Rules.aspx?ID=2146) use half price, with full value for raw materials and treasure. Fractional copper rounds down on the line total. Confirm unusual transactions and availability with the GM.

Overview uses [weapon data](../packages/domain/strikes.ts) for supported equipped weapons, including fundamental runes and the [shortbow](https://2e.aonprd.com/Weapons.aspx?ID=437). Selected adjustments include [Thief](https://2e.aonprd.com/Rackets.aspx) finesse damage, [Flurry](https://2e.aonprd.com/HuntersEdge.aspx) against hunted prey and [Gunslinger precision](https://2e.aonprd.com/Classes.aspx?ID=20). Check weapon familiarity, target immunity, conditional damage, firearm traits, reload and [magical ammunition](https://2e.aonprd.com/Rules.aspx?ID=3193) manually. On a Strike, bows, crossbows, slings and supported firearms offer to consume one matching carried round. Review [ordinary supplies](https://roll20.net/compendium/pf2/Adventuring%20Gear), [services](https://roll20.net/compendium/pf2/Services), [Bulk](https://2e.aonprd.com/Rules.aspx?ID=2154) and [coin Bulk](https://2e.aonprd.com/Rules.aspx?ID=2157) when accuracy is critical. Bulk is an estimate in tenths. Worn backpacks and [spacious pouches](https://2e.aonprd.com/Equipment.aspx?ID=3032) have capacity checks. Use distinct container names. A nested bag adds its own weight and any unreduced contents to the outer capacity. Keep extradimensional pouches separate. Guided characters apply encumbrance automatically. Unknown weights, size changes and partial stacks need review.

Material options use [carried armor Bulk](https://2e.aonprd.com/Rules.aspx?ID=3170), [shield variants](https://2e.aonprd.com/Rules.aspx?ID=3175) and [weapon or ammunition pricing](https://2e.aonprd.com/Rules.aspx?ID=3177). The shop supports [fundamental runes](https://2e.aonprd.com/Rules.aspx?ID=3167) and [shield reinforcement](https://2e.aonprd.com/Equipment.aspx?ID=2811). Selected property runes use potency limits. Elemental damage and [Shadow](https://2e.aonprd.com/Equipment.aspx?ID=2793) affect supported attacks and Stealth checks. [Wands](https://2e.aonprd.com/Rules.aspx?ID=3218) have a daily activation. Overcharging requires a DC 10 flat check after casting. A success breaks the wand and a failure destroys it. Recording a repair preserves the daily limit. A single item can track manual charges or a daily refill. Check material suitability, rarity, crafting requirements, transfer fees and remaining effects at the table.

[Staves](https://2e.aonprd.com/Rules.aspx?ID=3211) can be prepared during daily preparations or recorded separately once per 24 game hours. The app counts recognized ranked slots, supports one extra prepared slot, spontaneous slot substitution, cantrips and expiry. It includes four [staff of healing](https://2e.aonprd.com/Equipment.aspx?ID=3042) grades. Apply healing bonuses manually. Use an explicit charge counter for unrecognized spell sources or custom items.
