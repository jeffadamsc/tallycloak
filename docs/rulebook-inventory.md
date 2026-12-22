# Pathfinder 2e publication audit

On December 22, 2026, the [Archives of Nethys rules index](https://2e.aonprd.com/Rules.aspx) listed **700 linked headings in 46 source sections**. This pass followed each section to its source listing and compared character options with Tallycloak’s [review queue](rules-gaps.md). See the [single-character audit](single-character-audit.md) for reproduced behavior, including errors in builds that passed the local checks.

## What the index misses

The index links rules topics. It does not list every publication or every rule nested in a topic. For example, three Magus spells that the builder grants come from [Tian Xia Character Guide](https://2e.aonprd.com/Sources.aspx?ID=230) and [Rival Academies](https://2e.aonprd.com/Sources.aspx?ID=235). Neither book has its own section in this index. The [class-grant check](single-character-audit.md#spells-granted-outside-the-catalog) found them by starting with generated sheets. The two additional sources are excluded from the 46-section totals.

There are three useful conclusions for a single-character builder.

- **Core options** have good name coverage. All 630 spell, 32 ritual, 64 background and 1,855 feat positions in the two player books matched. A match alone gives no assurance that prerequisites, durations, actions or effects work.
- **Later character options** have substantial gaps even where a class exists. In the 36 additional sections, unmatched positions include 18 distinct ancestry names, 190 background names, 105 heritage names, 2,680 feat names, 768 spell names and 81 ritual names after normalization. These are leads to review. A reprint, alias, NPC option, item family or granted ability can look missing under its indexed name.
- **Campaign material** can be split. A player can keep a personal boon, cost, wound, spell, condition or movement allowance on the sheet. Decisions about enemies, world state, other sheets and shared clocks can stay at the table.

### Changes since the first comparison

The original 7,410-row review left 7,987 unmatched positions in the 36 additional sections and 2,513 in the seven earlier or parallel sections. Reusing the same source listings with the expanded catalog matched another 249 and 28 positions respectively. A single entry can match several listings. The [new grant and ancestry checks](single-character-audit.md#spells-granted-outside-the-catalog) exercise a subset of the actual mechanics.

## How to read the comparison

Each fraction is **unmatched positions / listed positions**. A dash means no positions in that category. Spells and feats in the source table are subsets of its compared positions. Repeated positions count each time, including older versions of the same option. The groups are for comparison only.

| Group | Sources | Indexed headings | Positions across all categories | Positions compared |
| --- | ---: | ---: | ---: | ---: |
| Core comparison, Player Core, Player Core 2 and GM Core | 3 | 156 | 4,352 | 4,200 |
| Additional sections, including setting, adventure, creature and player material of mixed dates | 36 | 306 | 10,884 | 8,683 |
| Earlier core books and parallel printings | 7 | 238 | 6,574 | 5,819 |
| **All sections** | **46** | **700** | **21,810** | **18,702** |

The seven sections kept separate are Core Rulebook, Bestiary, Gamemastery Guide, Advanced Player's Guide and the listings for Guns & Gears, Dark Archive and Treasure Vault without the Remastered suffix. Older rules can still matter for imported sheets and supported variants. The 36 additional sections include Secrets of Magic and Impossible Magic, for example, so Magus and Summoner appear twice. Do not sum these figures into a completion percentage.

### Match method

1. Run `npm run rules:gaps`. Use the local names, kinds and source links in `test-results/rules-review.json` from the same working tree. The refreshed snapshot has 7,659 rows.
2. For each index section, count the linked headings in the section. Use the linked book's own source page for the entry counts. The **Rules** heading on that page usually lists fewer chapter links than the main index. Use declared category counts for the position total, including spoiler-hidden creature entries.
3. Compare the 30 categories below, checking that each listing has the declared number of entries. A match needs a corresponding local kind with the same entry link or normalized label. Normalize case, apostrophes, HTML entities and whitespace. Account for parenthetical categories on traits and familiar abilities and strip a terminal parenthetical qualifier from equipment family names on either side.
4. Include versatile heritages when looking up ancestries, dedications for archetypes, all feat families and archetype rows for feats, both shop and special items for equipment, and afflictions for diseases and curses. Spell and ritual comparisons use their own catalog entries. A grant recorded only on a sheet is outside those lists.
5. Review aliases and the underlying mechanics separately. The nine core discrepancies here cover Unarmored, Alchemical Bomb, Fist, Blasting Stone, two potency families, Magic Wand and two curse spellings. All have [lookup paths](core-index.md#lookup-checks). The older name-only pass used different family matching. The wand price issue demonstrates why lookup tests alone are insufficient.

The other 47 category types (3,108 positions) were counted only. Examples include subclasses, deity intercessions, sample builds, monster and NPC entries, specialized class resources and kingdom structures. Some have separate checks in the [core comparison](core-index.md) or [class audit](single-character-audit.md#class-table-cross-check). No external source text or live roster is stored in this report.

### Category totals

| Category | Core | Additional | Earlier and parallel |
| --- | ---: | ---: | ---: |
| Classes | 0/16 | 0/15 | 0/20 |
| Ancestries | 0/23 | 18/36 | 5/20 |
| Ancestry Heritages | 0/106 | 105/176 | 12/64 |
| Backgrounds | 0/64 | 190/194 | 42/104 |
| Archetypes | 0/51 | 121/137 | 29/83 |
| Feats | 0/1,855 | 2,795/3,421 | 743/2,235 |
| Spells | 0/630 | 953/1,056 | 277/757 |
| Rituals | 0/32 | 94/94 | 22/44 |
| Familiar Abilities | 0/59 | 49/55 | 5/41 |
| Familiars (Specific) | 0/7 | 17/18 | 1/3 |
| Companions | 0/16 | 45/45 | 2/18 |
| Equipment | 4/598 | 1,994/2,013 | 959/1,367 |
| Weapons | 2/104 | 194/226 | 107/210 |
| Armor | 1/13 | 27/27 | 21/33 |
| Shields | 0/4 | 12/12 | 12/16 |
| Domains | 0/37 | 45/45 | 0/37 |
| Deities | 0/22 | 564/588 | 3/25 |
| Hazards | 0/32 | 122/122 | 39/70 |
| Vehicles | 0/23 | 57/61 | 24/34 |
| Relic Gifts | 0/72 | 42/42 | 26/97 |
| Traits | 0/256 | 213/219 | 108/333 |
| Languages | 0/34 | 23/23 | 24/46 |
| Conditions | 0/42 | 14/14 | 1/42 |
| Skills | 0/17 | 16/16 | 0/17 |
| Curses | 2/16 | 18/18 | 8/24 |
| Diseases | 0/14 | 3/3 | 1/15 |
| Item Curses | 0/7 | — | 7/14 |
| Planes | 0/24 | 1/1 | 5/22 |
| Class Kits | 0/16 | — | 0/16 |
| Lessons | 0/10 | 6/6 | 2/12 |
| **All compared** | 9/4,200 | 7,738/8,683 | 2,485/5,819 |

### Every section in index order

The last column identifies a review topic or work that can stay outside Tallycloak. A section can raise a rules question even if none of its entries fall into the 30 categories.

| Source | Headings | All compared | Feats | Spells | Rituals | What to review |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| [Player Core](https://2e.aonprd.com/Sources.aspx?ID=216) | 78 | 3/2,034 | 0/853 | 0/472 | 0/19 | Base character, gear, spells and play |
| [GM Core](https://2e.aonprd.com/Sources.aspx?ID=218) | 73 | 5/594 | — | — | — | Character-facing GM rules, items and rewards |
| [Monster Core](https://2e.aonprd.com/Sources.aspx?ID=221) | 3 | 45/45 | — | — | 3/3 | Creature decisions deferred. Check effects received by PCs |
| [Player Core 2](https://2e.aonprd.com/Sources.aspx?ID=227) | 5 | 1/1,572 | 0/1,002 | 0/158 | 0/13 | Choices, gear, spells and snares |
| [NPC Core](https://2e.aonprd.com/Sources.aspx?ID=236) | 28 | 24/29 | — | 4/4 | — | NPC state deferred. Check companion effects on the PC |
| [Core Rulebook](https://2e.aonprd.com/Sources.aspx?ID=1) | 92 | 531/2,457 | 130/820 | 198/537 | 6/20 | Use for Legacy comparisons |
| [Bestiary](https://2e.aonprd.com/Sources.aspx?ID=2) | 3 | 56/66 | — | — | 3/3 | Creature decisions deferred |
| [World Guide](https://2e.aonprd.com/Sources.aspx?ID=6) | 1 | 157/159 | 54/54 | 9/9 | — | Minion options |
| [Character Guide](https://2e.aonprd.com/Sources.aspx?ID=12) | 2 | 204/272 | 163/205 | 3/3 | — | NPC templates deferred |
| [Gods & Magic](https://2e.aonprd.com/Sources.aspx?ID=17) | 6 | 294/307 | 12/15 | 63/66 | — | Belief and granted benefits |
| [Gamemastery Guide](https://2e.aonprd.com/Sources.aspx?ID=22) | 58 | 55/233 | 2/2 | 1/1 | — | Some variants still used. Check independently |
| [Advanced Player's Guide](https://2e.aonprd.com/Sources.aspx?ID=39) | 26 | 268/1,336 | 193/904 | 37/149 | 5/13 | Compare old and current variants by source |
| [Pathfinder #159: All or Nothing](https://2e.aonprd.com/Sources.aspx?ID=48) | 4 | 15/15 | 11/11 | — | — | Record personal stakes. Defer game outcomes |
| [Ancestry Guide](https://2e.aonprd.com/Sources.aspx?ID=74) | 2 | 383/477 | 316/374 | — | — | Ancestries, heritage rules and size |
| [Pathfinder #164: Hands of the Devil](https://2e.aonprd.com/Sources.aspx?ID=75) | 1 | 34/34 | 11/11 | 2/2 | — | Personal contract terms and consequences |
| [Pathfinder #166: Despair on Danger Island](https://2e.aonprd.com/Sources.aspx?ID=85) | 1 | 37/37 | 15/15 | 3/3 | — | Weapon adaptations |
| [Malevolence](https://2e.aonprd.com/Sources.aspx?ID=88) | 4 | 5/5 | — | 1/1 | 1/1 | Research actions and dream effects |
| [Pathfinder #169: Kindled Magic](https://2e.aonprd.com/Sources.aspx?ID=94) | 4 | 23/23 | — | 7/7 | 3/3 | Branch progression and benefits |
| [Secrets of Magic](https://2e.aonprd.com/Sources.aspx?ID=96) | 32 | 504/595 | 142/193 | 173/205 | 16/16 | Magic options, personal staves and flexible preparation |
| [Guns & Gears](https://2e.aonprd.com/Sources.aspx?ID=318) | 19 | 494/555 | 209/252 | — | — | Compare with the separate remastered listing |
| [Grand Bazaar](https://2e.aonprd.com/Sources.aspx?ID=100) | 13 | 317/342 | 55/66 | — | — | Assistive gear and companion options |
| [Pathfinder #176: Lost Mammoth Valley](https://2e.aonprd.com/Sources.aspx?ID=113) | 6 | 37/37 | 4/4 | 2/2 | — | Creature design deferred |
| [Book of the Dead](https://2e.aonprd.com/Sources.aspx?ID=118) | 17 | 204/204 | 114/114 | 4/4 | — | Undead PCs, companions, healing and defenses |
| [Knights of Lastwall](https://2e.aonprd.com/Sources.aspx?ID=123) | 1 | 132/134 | 65/67 | 20/20 | — | Divine combinations |
| [Dark Archive](https://2e.aonprd.com/Sources.aspx?ID=129) | 22 | 330/413 | 186/234 | 40/69 | 8/8 | Compare with the separate remastered listing |
| [Travel Guide](https://2e.aonprd.com/Sources.aspx?ID=141) | 3 | 84/84 | — | — | 1/1 | Housing expenses |
| [Kingmaker Adventure Path](https://2e.aonprd.com/Sources.aspx?ID=150) | 19 | 126/126 | 17/17 | — | — | Shared kingdom and army state deferred |
| [Kingmaker Companion Guide](https://2e.aonprd.com/Sources.aspx?ID=151) | 8 | 42/42 | 12/12 | 10/10 | 1/1 | Camping, meals and personal weather effects |
| [Impossible Lands](https://2e.aonprd.com/Sources.aspx?ID=146) | 1 | 264/264 | 146/146 | 16/16 | — | Wild magic triggers and outcomes |
| [Treasure Vault](https://2e.aonprd.com/Sources.aspx?ID=320) | 18 | 751/759 | 23/23 | 1/1 | — | Compare with the separate remastered listing |
| [Pathfinder #190: The Choosing](https://2e.aonprd.com/Sources.aspx?ID=198) | 7 | 25/25 | — | — | — | Fate choices and card effects |
| [Rage of Elements](https://2e.aonprd.com/Sources.aspx?ID=205) | 1 | 417/456 | 145/172 | 119/121 | 3/3 | Elemental companions, gates and impulses |
| [Howl of the Wild](https://2e.aonprd.com/Sources.aspx?ID=226) | 10 | 307/471 | 144/270 | 34/34 | — | Nonstandard sizes, movement, grafts and ancestry choices |
| [War of Immortals](https://2e.aonprd.com/Sources.aspx?ID=232) | 6 | 341/423 | 250/317 | 19/30 | 14/14 | Apparitions, ikons and mythic progression |
| [War of Immortals Alternate Mythic Rules](https://2e.aonprd.com/Sources.aspx?ID=233) | 3 | — | — | — | — | Mixed play and alternate mythic progression |
| [Divine Mysteries](https://2e.aonprd.com/Sources.aspx?ID=234) | 5 | 536/558 | 91/91 | 100/100 | — | Changing faith, favored weapons and domains |
| [Guns & Gears (Remastered)](https://2e.aonprd.com/Sources.aspx?ID=98) | 19 | 503/564 | 216/259 | — | — | Constructs, firearm customization, devices and gadgets |
| [Pathfinder #212: A Voice in the Blight](https://2e.aonprd.com/Sources.aspx?ID=255) | 1 | 12/12 | — | 2/2 | 1/1 | Heroic legacies |
| [Treasure Vault (Remastered)](https://2e.aonprd.com/Sources.aspx?ID=191) | 18 | 756/764 | 23/23 | 1/1 | — | Alternate crafting, spellguns and companion aids |
| [Battlecry!](https://2e.aonprd.com/Sources.aspx?ID=268) | 31 | 490/544 | 189/238 | 29/30 | 10/10 | Followers, personal tactics, banners and whetstones |
| [Pathfinder #217: Death Sails a Wine-Dark Sea](https://2e.aonprd.com/Sources.aspx?ID=273) | 9 | 12/15 | 3/6 | — | 1/1 | Defer shared cult statistics. Track personal mantles |
| [Pathfinder #218: Titanbane](https://2e.aonprd.com/Sources.aspx?ID=274) | 2 | 49/50 | 9/10 | — | 2/2 | Hero-god benefits |
| [Draconic Codex](https://2e.aonprd.com/Sources.aspx?ID=277) | 1 | 106/107 | 65/66 | 9/9 | — | Personal pact effects |
| [Dark Archive (Remastered)](https://2e.aonprd.com/Sources.aspx?ID=293) | 22 | 335/413 | 190/233 | 41/70 | 8/8 | Deviant abilities, contracts, psychic options and curses |
| [High Seas](https://2e.aonprd.com/Sources.aspx?ID=351) | 4 | 101/101 | 58/58 | 6/6 | — | Personal boarding actions. Defer ship and chase state |
| [Impossible Magic](https://2e.aonprd.com/Sources.aspx?ID=355) | 11 | 817/949 | 275/374 | 276/301 | 30/30 | Class grants, runes, eidolons, soulforging and spells |
