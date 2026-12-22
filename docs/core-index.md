# Comparison with the core source indexes

The [expanded publication inventory](rulebook-inventory.md) covers all 46 sections linked by the rules index. The [single-character review](single-character-audit.md) checks mechanical behavior and options granted outside the catalog.

This snapshot compares the Archives of Nethys book indexes with the 7,410 rows in the [local review queue](rules-gaps.md) on December 21, 2026. The two player books have matches for all 630 spell positions, 32 rituals, 1,855 feat positions and 64 backgrounds. These are name matches. Use the [chapter audit](player-rules-audit.md) for the mechanics, remaining exceptions and test results.

## Reading the counts

Each position in a source heading counts once, including a repeated name. A match can be a reference entry, a choice in Build or a playable action. Names were compared after normalizing Unicode, case, whitespace and apostrophes. Ancestry lookups include versatile heritage records. Archetypes use the dedication name. Feats include class, ancestry, skill, general, mythic and archetype rows. Equipment includes special items and matches the base name before the final parenthesized qualifier. Trait names omit parenthesized categories. Familiar abilities ignore the index’s master or familiar suffix. The comparison does not infer errata, printing, prerequisites, effect automation or class ownership from a name.

## [Player Core](https://2e.aonprd.com/Sources.aspx?ID=216)

| Heading | Positions | Matches | Unmatched |
| --- | ---: | ---: | ---: |
| Ancestries | 12 | 12 | 0 |
| Ancestry Heritages | 49 | 49 | 0 |
| Backgrounds | 40 | 40 | 0 |
| Classes | 8 | 8 | 0 |
| Archetypes | 8 | 8 | 0 |
| Armor | 13 | 13 | 0 |
| Shields | 4 | 4 | 0 |
| Weapons | 88 | 88 | 0 |
| Equipment | 79 | 78 | 1 |
| Feats | 853 | 853 | 0 |
| Spells | 472 | 472 | 0 |
| Rituals | 19 | 19 | 0 |
| Conditions | 42 | 42 | 0 |
| Companions | 16 | 16 | 0 |
| Familiar Abilities | 41 | 41 | 0 |
| Domains | 37 | 37 | 0 |
| Deities | 22 | 22 | 0 |
| Languages | 23 | 23 | 0 |
| Lessons | 10 | 10 | 0 |
| Arcane Schools | 7 | 7 | 0 |
| Doctrines | 2 | 2 | 0 |
| Druidic Orders | 4 | 4 | 0 |
| Hunter's Edges | 3 | 3 | 0 |
| Muses | 4 | 4 | 0 |
| Patron Themes | 7 | 7 | 0 |
| Rackets | 4 | 4 | 0 |
| Animal Companions - Advancement Options | 2 | 2 | 0 |
| Animal Companions - Specialized Options | 6 | 6 | 0 |
| Animals (Rentals/Sales) | 10 | 10 | 0 |
| Arcane Thesis | 5 | 5 | 0 |
| Class Kits | 8 | 8 | 0 |
| Skills | 17 | 17 | 0 |
| Skills (General) | 6 | 6 | 0 |
| Traits | 173 | 173 | 0 |

- The equipment heading Meals uses singular item names in the shop.

Reference includes direct entries for [Unarmored](https://2e.aonprd.com/Armor.aspx?ID=38), [Fist](https://2e.aonprd.com/Weapons.aspx?ID=356) and [Alchemical Bomb](https://2e.aonprd.com/Weapons.aspx?ID=431). These point to the default defense, the unarmed Strike and the specific thrown items. Searching for Meals returns individual meal options.

Headings outside this comparison include Class Sample Builds (15), Monsters (1), Rules (9).

## [Player Core 2](https://2e.aonprd.com/Sources.aspx?ID=227)

| Heading | Positions | Matches | Unmatched |
| --- | ---: | ---: | ---: |
| Ancestries | 11 | 11 | 0 |
| Ancestry Heritages | 57 | 57 | 0 |
| Backgrounds | 24 | 24 | 0 |
| Classes | 8 | 8 | 0 |
| Archetypes | 43 | 43 | 0 |
| Weapons | 16 | 16 | 0 |
| Equipment | 172 | 170 | 2 |
| Feats | 1002 | 1002 | 0 |
| Spells | 158 | 158 | 0 |
| Rituals | 13 | 13 | 0 |
| Familiar Abilities | 18 | 18 | 0 |
| Familiars (Specific) | 7 | 7 | 0 |
| Languages | 2 | 2 | 0 |
| Bloodlines | 10 | 10 | 0 |
| Champion Causes | 7 | 7 | 0 |
| Instincts | 6 | 6 | 0 |
| Methodologies | 4 | 4 | 0 |
| Mysteries | 8 | 8 | 0 |
| Research Fields | 4 | 4 | 0 |
| Swashbuckler Styles | 6 | 6 | 0 |
| Class Kits | 8 | 8 | 0 |
| Traits | 33 | 33 | 0 |

- Equipment has unmatched names including Blasting Stone, Dragonhide.

Blasting Stone resolves through the existing Thunderstone stock identifier in [bombs](../packages/domain/bombs.ts). Dragonhide is sold in graded forms including objects, armor and shields.

Headings outside this comparison include Class Sample Builds (15), Rules (1).

## [GM Core](https://2e.aonprd.com/Sources.aspx?ID=218)

| Heading | Positions | Matches | Unmatched |
| --- | ---: | ---: | ---: |
| Equipment | 347 | 336 | 11 |
| Curses | 16 | 14 | 2 |
| Diseases | 14 | 14 | 0 |
| Languages | 9 | 9 | 0 |
| Hazards | 32 | 32 | 0 |
| Item Curses | 7 | 7 | 0 |
| Relic Gifts | 72 | 72 | 0 |
| Planes | 24 | 24 | 0 |
| Vehicles | 23 | 23 | 0 |
| Traits | 50 | 50 | 0 |

- Equipment has unmatched names including Adamantine, Alacritous Horsehoes, Armor Potency, Cold Iron, Dawnsilver, Duskwood, Magic Scroll, Magic Wand, Orichalcum, Silver, Weapon Potency.
- Curses has unmatched names including Cowards's Roots, Sellswords's Folly.

The materials have specific object, chunk, ingot or equipment records. Potency is tiered. Scrolls and wands are organized by rank. The index spelling of Alacritous Horseshoes differs from the stock label. The two curse names have spelling aliases in [affliction profiles](../packages/content/affliction-guides.ts).

Headings outside this comparison include Rules (6).

## Lookup checks

The [source-name tests](../tests/reference.test.ts) search for every exception above after a catalog refresh. They check the three base rule links and the results for the 16 family names or spelling differences. The [browser workflow](../tests/equipment-effects.e2e.ts) uses the kind filter and checks selected player and GM entries. Inventory and affliction records retain their existing identifiers. The counts in the tables use names, so aliases and grouped results remain visible as differences.
