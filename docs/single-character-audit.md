# Single-character rules audit

December 22, 2026 · Remaster · local player sheets

**The original four prerequisite failures are fixed.** [The audit](../tools/audit-player-rules.mjs) now checks 4,004 recommended plans through level 20, including the six additional ancestries. The audit found no recommendations that violated the seven requirements below. Across 80,080 character levels all 227 distinct class-granted names returned a spell guide. The selected sheet calculations below now have executable expectations. All 806 Node tests, 30 DOM tests and 658 browser cases passed. See the [verification snapshot](player-rules-audit.md#single-character-review) for the build matrix, browser settings and coverage.

The [publication inventory](rulebook-inventory.md) compares headings across the [rules index](https://2e.aonprd.com/Rules.aspx). This report tracks specific player-facing mechanics and [errata](https://paizo.com/pathfinder/faq). The [chapter audit](player-rules-audit.md) and [individual review queue](rules-gaps.md) identify the remaining verification work. A successful build can still have an untested rule interaction.

## Invalid advancement suggestions

The original matrix had 272 affected standard plans among 2,912. Counts below refer to that baseline. The [progression regressions](../tests/advancement.test.ts) cover allowed and rejected paths, recommendations, direct eligibility and prior selections. Open the saved plan and review the flagged level before replacing a selection. Existing journal history stays intact.

| When | Suggested feat | Required check the planner missed | Affected plans |
| --- | --- | --- | ---: |
| Rogue 10 | [Methodical Debilitations](https://2e.aonprd.com/Feats.aspx?ID=4961) | Only Mastermind qualifies. The planner chose it for Thief, Ruffian and Scoundrel. | 80 |
| Bard 16 | [Courageous Onslaught](https://2e.aonprd.com/Feats.aspx?ID=4628) | Check for both Courageous Advance and Courageous Assault. | 64 |
| Monk 16 | [Master of Many Styles](https://2e.aonprd.com/Feats.aspx?ID=4850) | The Monk prerequisite is Reflexive Stance. The Fighter branch has a different prerequisite. | 32 |
| Ranger 20 | [Legendary Shot](https://2e.aonprd.com/Feats.aspx?ID=4912) | Far Shot is required even if Perception is legendary. | 96 |

The planner also screens [Return Fire](https://2e.aonprd.com/Feats.aspx?ID=6004), [Clever Counterspell](https://2e.aonprd.com/Feats.aspx?ID=5041) and [Knowledge of Shapes](https://2e.aonprd.com/Feats.aspx?ID=6061). The [eligibility code](../packages/domain/decisions.ts) resolves supported combinations of requirements, alternative feats, subclasses, training, attributes and class features. The report records how often each feat was suggested. In this run, 44 Mastermind plans selected Methodical Debilitations. The default plans skipped the other six feats. The positive and negative [advancement tests](../tests/advancement.test.ts) exercise all seven directly, including the paired requirements for Return Fire and Clever Counterspell and both alternatives for Knowledge of Shapes.

A second matrix found eight dual-class plans that chose the same untrained skill twice at level 17. [Gate junction selection](../tests/kineticist.test.ts) now considers training received earlier in the same level. The editor, recommender and advancement validator all use those ranks.

## Reproduced sheet errors

| Rule | Corrected result | Regression |
| --- | --- | --- |
| [Stunned](https://paizo.com/pathfinder/faq), Player Core p. 446 | Stride, then gain Stunned 1 on your turn. One action remains. The next turn starts with three. Off-turn applications, durations and unspent values have separate paths. | [Turn rules](../tests/turn.test.ts) and [desktop and phone](../tests/player-rules.e2e.ts) |
| [Champion](https://2e.aonprd.com/Classes.aspx?ID=58) and [Ranger](https://2e.aonprd.com/Classes.aspx?ID=36) | Lay on Hands uses Charisma, DC 13 on the level 1 sample. Gravity Weapon uses Wisdom, DC 20 at level 5. The source sets the statistics even when no save is required. | [Casting](../tests/spellcasting.test.ts) |
| [Innate spells](https://2e.aonprd.com/Rules.aspx?ID=2232) | The level 1 Mountainkeeper Tengu Fighter uses Charisma and trained proficiency for Vitality Lash, DC 13. | [Casting](../tests/spellcasting.test.ts) |
| [Animist](https://2e.aonprd.com/Classes.aspx?ID=64) | Both highest ranks keep one apparition slot. Starting at 10, lower ranks have two. The audit checks all 200 rank cells including absent ranks. | [Player audit](../tools/audit-player-rules.mjs) |
| [Oracle](https://2e.aonprd.com/Classes.aspx?ID=61) | Two uses of Nudge the Scales reach the starting limit. A third fails. Refocus reduces the curse even with a full Focus pool. | [Cursebound](../tests/oracle.test.ts) |
| [Monk Qi Spells](https://2e.aonprd.com/Feats.aspx?ID=5981) | Choose tradition and spells, cast using Wisdom and spend Focus Points. Another selection can grant a different spell. | [Qi](../tests/qi.test.ts) |
| [Cantrip Connection](https://2e.aonprd.com/Familiars.aspx?ID=130) and [Spell Battery](https://2e.aonprd.com/Familiars.aspx?ID=137) | Cantrip capacity rises from five to six for a level 1 Witch. Rank-one capacity rises from three to four for a Witch with rank-four slots. | [Familiar magic](../tests/familiar-magic.test.ts) |
| [Magic wand](https://2e.aonprd.com/Equipment.aspx?ID=3050) | A new rank 5 wand costs 1,400 gp with ordinary resale at 700 gp. Historical prices remain on existing items. | [Market](../tests/market.test.ts) |

## Spells granted outside the catalog

The first pass over 633 presets missed 52 names present on actual characters. The table records the original gaps. The [grant catalog](../packages/content/spell-grants.ts) adds those 52, 15 on alternative paths and another five for [Howl of the Wild](https://2e.aonprd.com/Sources.aspx?ID=226). The [guide tests](../tests/spell-grants.test.ts) include amp variants, focus, heightened effects and conflux recharge. The [coverage guide](spell-coverage.md) distinguishes the 705 presets, repeat events and manual controls.

| Class | Names without guides | Examples |
| --- | ---: | --- |
| Psychic | 29 | [Imaginary Weapon](https://2e.aonprd.com/Spells.aspx?ID=2559), [Frozen Fog](https://2e.aonprd.com/Spells.aspx?ID=2506) |
| Magus | 12 | [Thunderous Strike](https://2e.aonprd.com/Spells.aspx?ID=2885), [Force Fang](https://2e.aonprd.com/Spells.aspx?ID=2878) |
| Necromancer | 7 | [Create Thrall](https://2e.aonprd.com/Spells.aspx?ID=2895), [Thrall Charge](https://2e.aonprd.com/Spells.aspx?ID=2911) |
| Summoner | 3 | [Boost Eidolon](https://2e.aonprd.com/Spells.aspx?ID=2913), [Evolution Surge](https://2e.aonprd.com/Spells.aspx?ID=2915) |
| Animist | 1 | [Garden of Healing](https://2e.aonprd.com/Spells.aspx?ID=2166) |

## Class actions and equipment

Open **Overview → Resources** for the controls tied to the current class. Confirm target facts, triggers and equipment at the table. Review the proposed change, then confirm or use Undo.

| Area | What to do | What the sheet tracks |
| --- | --- | --- |
| [Oracle](https://2e.aonprd.com/Classes.aspx?ID=61) | Use a cursebound action. Refocus between encounters. Mark magical healing when using the manual Heal control for Life. | Cursebound rises to a limit of 2, 3 at level 11 and 4 at level 17. The sheet shows the mystery drawback and handles selected check penalties, weaknesses, suppression, persistent fire, healing and Forestall Curse. Confirm forced movement, linguistic restrictions and unusual interactions. |
| [Swashbuckler](https://2e.aonprd.com/Classes.aspx?ID=63) | Resolve a qualifying bravado action or record an external result. Choose Confident Finisher on an eligible Strike. | [Panache](../tests/panache.test.ts) persists on success and lasts through the next turn on failure. Finishers spend it, use scaled precision dice and block further attacks that turn. Resolve style-specific movement, target immunity and subordinate attacks with the table. |
| [Alchemist](https://2e.aonprd.com/Classes.aspx?ID=56) | Review the suggested formula book. Make an Advanced Alchemy batch during preparations. For Quick Alchemy confirm the toolkit and free hand. | [Infused lots](../tests/alchemy.test.ts) have a separate daily allowance, vial cost and expiry. Quick vials can be used as bombs. Extra Alchemy and Extra Vial use familiar choices. The sheet caps supported quick drink durations. Other long-lasting effects require a ten-minute cap at the table. |
| [Kineticist](https://2e.aonprd.com/Classes.aspx?ID=23) | Choose elements, impulses and later gate options. Channel Elements, optionally with a blast or stance. | [Aura and gate](../tests/kineticist.test.ts) track eligible impulses, action costs, blast damage and attack count, overflow, selected junctions, Reflow, Final Gate and Kinetic Pinnacle. Confirm daily Reflow eligibility, infusions, positioning, critical riders and individual impulse effects. |
| [Runesmith](https://2e.aonprd.com/Classes.aspx?ID=76) | Choose a repertoire, then name the bearer. Etch in a batch with tools, or Trace Rune for one or two actions. Invoke up to two runes within range. | [Runic magic](../tests/runic.test.ts) tracks 44 [runes](https://2e.aonprd.com/RunesmithRunes.aspx), level gates, capacity, expiry, linked diacritics and special cooldowns. Tracing needs no toolkit under [Impossible Magic errata](https://paizo.com/pathfinder/faq). Confirm bearer eligibility, duplicate effects, passive modifiers and invocation results. |
| [Companions](https://2e.aonprd.com/Rules.aspx?ID=2112) | Command a minion from Companions. Set the inventory location to Companion for carried gear. | [Commands](../tests/minions.test.ts) spend owner actions and track available minion actions, support, independent actions, barding and selected evolutions. The position of a mount, equipment exceptions and some eidolon combat statistics still require review. |

**Equipment.** [Carrying limits](../tests/bulk.test.ts) use the same thresholds for inventory and encumbrance, including Ant Haul, Cognitive Mutagen and size. Select [size](https://2e.aonprd.com/Rules.aspx?ID=2163) and [quality](https://2e.aonprd.com/Rules.aspx?ID=2162) in the cart. Shoddy gear has reduced durability and cannot be sold. The sheet applies selected weapon and armor penalties, with an exception for personal Junk Tinker work. Apply penalties on improvised tool checks and unusual DCs separately. Confirm custom and precious material pricing.

**Permanent equipment runes.** In Manage item, use **Transfer or swap runes** for a [transfer between items](https://2e.aonprd.com/Rules.aspx?ID=3161). Confirm eligibility and the Crafting result. The [transfer tests](../tests/rune-transfer.test.ts) cover costs, work days, discounts, swaps, failure, dormant properties and item values. Excess properties become dormant in inventory order. Confirm the desired order and special requirements. Use the owned rune flow for a separate purchased rune. Hiring fees and exceptions need manual entry. The [supply tests](../tests/supplies.test.ts) and [staff tests](../tests/magic-items.test.ts) cover selected ammunition and staff permissions.

**Character options.** Start as a [commoner or apprentice](campaign.md#level-0-commoners-and-apprentices), with Stamina at first level or higher, or use independent [Mythic Trials](https://2e.aonprd.com/Rules.aspx?ID=3343). [Tests](../tests/roster-variants.test.ts) cover promotion, equipment, pools and trial progression. The [apprentice checks](../tests/apprentice.test.ts) exercise 150 class and path choices. The catalog has no eligible level 0 consumables. The Alchemist apprentice’s starter recipes require GM approval. Agree on a replacement benefit for a Kineticist apprentice.

**Optional content.** [Howl of the Wild](https://2e.aonprd.com/Sources.aspx?ID=226) adds six ancestries, 29 heritages and 126 feats. The [tests](../tests/wild-feats.test.ts) cover guided builds, selected training, innate grants and natural attacks. Track situational anatomy, hydration, mounted positioning, overlapping sense choices and natural armor runes separately. Grafts and other supplemental boons may require custom effects. Three unverified names and one playtest option remain readable on earlier sheets and are excluded from new suggestions. See [feat sources](feat-coverage.md#open-questions).

### Still needs verification

The [movement and checks review](verification-movement.md) covers split exposures, active Speeds, interrupted travel benefits, suffocation, skill substitutions, fortune, mixed damage and linked conditions. The [chapter audit](player-rules-audit.md) and [handoff](rulebook-handoff.md) retain questions about individual feat prerequisites, context-dependent checks, weapon hand use, material exceptions, staff permissions, sustained effects and other supplements. These are review questions until a rule and an example establish a defect.

### What stays at the table

A GM can supply a ruling, degree, DC, exposure, distance or target eligibility while Tallycloak applies the cost and result to the current character. Leave secret information, adjudication, enemy decisions, world and NPC state, shared initiative, map geometry, party totals and synchronization between rosters outside this work. A manual control alone is not evidence of a defect.

## Class table cross-check

For each of the 29 entries in the [class directory](https://2e.aonprd.com/Classes.aspx), follow its individual page using the `bookId` in [creation data](../packages/content/creation.ts). Compare the published advancement and spell tables with an ordinary recommended human progressing from 1 through 20. The external comparison uses the entries available on December 22, 2026. The [class regression tests](../tests/creation.test.ts) preserve those expectations and check a recommended Human of each class at all 20 levels. They also flag new classes missing a comparison. Neither the tests nor the player audit download the tables. Check for errata when the books change.

| Independent comparison | Result |
| --- | --- |
| Starting HP per level, additional trained skill count, Perception and three starting save ranks | The 29 HP values, 29 additional skill counts and 116 ranks agreed. The listed class-wide increases in the four rank tracks also matched the base training arrays. Verify doctrine, perfection and feat overrides separately. |
| Timing of regular feat slots and skill increases | All 580 class-level rows agreed for skill increases and regular class, general and skill slots. The 551 post-creation ancestry checks agreed. Count the [Summoner’s initial evolution selection](https://2e.aonprd.com/Classes.aspx?ID=77) as its level 1 slot. This tests timing only. |
| Base daily slots for the 12 classes with slot tables | 2,360 rank cells agreed, including unavailable ranks as zero. The 240 base cantrip counts reconciled after accounting for Cantrip Expansion on the recommended Wizard and Sorcerer from level 2. Special casting restrictions, granted spells and secondary pools need their own checks. |
| Additional apparition slots | The first review found 11 discrepancies. The corrected rank checks agree with all 200 cells, including unavailable ranks. |

## Repeat the local checks

With Node 24.12+ and installed dependencies, run these commands from the repository root.

```sh
node tools/audit-actions.mjs
npm run rules:gaps
node tools/audit-player-rules.mjs
npm run coverage
npm run check
npm run test:coverage
npm run test:ui
npm run e2e
npm run e2e:coverage
```

See the [DOM and Chromium prerequisites](../README.md#dom-tests). The [CI workflow](../.github/workflows/check.yml) includes the player audit. It writes `test-results/player-rules-review.json` before checking its assertions. The report includes suggestion counts and failures for the seven eligibility checks, the first build for each missing guide and the sheet examples. It uses the default background for every guided ancestry, class, path and key combination. Other backgrounds, manual feat paths, secondary classes and installed packs can produce different results. The [verification snapshot](player-rules-audit.md#verification-snapshot) records the suite results.
