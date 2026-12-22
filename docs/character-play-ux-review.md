# Character workflow review

**22 December 2026 · Tallycloak `1ec6e26`** · [Scenario library](character-play-ux.md) · [Earlier creation review](character-creation-ux-review.md)

The [subsequent two-agent sweep](character-table-ux-review.md) covers all five table sessions. It includes a reproduction of the staff loss, a check of untracked rank 3 casts, and verified manual workarounds.

See the [fixes and regression checks](character-table-ux-review.md#fixes-and-regression-checks) for the follow-up.

The highest-priority gaps on the original build were in **continuing an imported sorcerer**. The imported sheet can spend and recover the correct slots for the current level. It has no visible signature selector. At level 5 the familiar still shows 15 maximum HP and the spell list still has no rank 3 group. Electric Arc also gives conflicting instructions about its second target.

This pass used scripted Chromium workflows and targeted inspection of the UI on a 1366 × 900 desktop and a 390 × 844 touch viewport. The earlier ten independent agent attempts are kept separately. Scripted success establishes that the interaction worked with the stated inputs. Discoverability and confusion still need blind player attempts.

## What ran

| Scope | Evidence | What the result establishes |
| --- | --- | --- |
| [S01–S13, S15–S18, S23–S24 and three grouped spell checks](../tests/imperial-sorcerer.e2e.ts) | 22 checks per layout on an isolated copy of the player's level 3 export, **44 passed**. Repeated with the [fictional import](../tests/imperial-sorcerer.ts), **44 passed**. | Import, current profile, play, gear, recovery, growth and undo. See the checkpoints below. The permanent fixture has fictional names and a subset of the gear. |
| [S14 guided comparison](../tests/character-workflows.e2e.ts) | **2 passed** | A guided level 3 Imperial Snaptongue Tripkee could designate and heighten Force Barrage. |
| [C01–C29](class-ancestry-ux.md) | **58 passed** plus two catalog checks | Built one character per class per layout, checked HP and Speed, created, reopened, found a class feature and opened its details. The deeper class challenges remain player assignments. |
| [A01–A22](class-ancestry-ux.md#ancestry-challenges) | **44 passed** | Selected all 128 ancestry-specific heritage options on each layout. For each ancestry, reviewed the final option, edited it to another, saved and verified the replacement after reload. Individual heritage mechanics need separate play. |
| [X01–X95](actions-ux.md) and [K01–K42](conditions-ux.md) | [Catalog browser checks](../tests/catalog.e2e.ts) and [action audit](../tools/audit-actions.mjs) passed | Verified action timing groups, cost labels, help and condition input modes on both layouts. The audit exercised shared actions, 580 class and level combinations, 42 conditions, 60 afflictions and 1,144 casting cases across 705 spell records. |
| K01–K42 on the fictional sorcerer | [42 storage checks](../tests/condition-workflows.test.ts) passed | Preview left the original alone. Commit, replay, undo, redo, restore and undo on a separate copy agreed. Knockout and healing supplied Dying, Unconscious and Wounded. Persistent fire used its own damage record. These checks cover storage, including markers for situations the GM adjudicates. |
| [Overlapping effects](conditions-ux.md#effects-and-interruptions) | 84 existing browser checks across [automation](../tests/automation.e2e.ts), [rounds](../tests/rounds.e2e.ts), [spells](../tests/spells.e2e.ts) and [catalog](../tests/catalog.e2e.ts), plus two [staff comparisons](../tests/play.e2e.ts) passed | Included incoming spell controls, expiry, repeat saves, persistent damage, dropped or spent resources, consumables and staff preparation. This overlaps the catalog row above. E01–E16 are separate player challenges. |

All imports went to disposable local databases. No live roster was used. The source lacked current HP. S01 explicitly supplied wounded totals and the remaining import checks used a fresh day. The private file, identifying fields and browser artifacts are excluded from the permanent test materials.

## Imperial sorcerer checkpoints

| Cases | Observed on both layouts |
| --- | --- |
| S01–S02 | Saved 19/30 HP, familiar 11/15, rank 1 at 2/4, rank 2 at 1/3 and no focus. Confirmed AC 17, Speed 25, Fortitude +6, Reflex +7, Will +7, Perception +5, expert Arcana +9, spell attack +9 and DC 19 on the fresh sheet. |
| S03, S11 | Inspected all 13 spell dialogs without spending an action. Separately cast all five cantrips, four rank 1 spells, three rank 2 spells and Ancestral Memories. Checked all pools after each cast, exhausted buttons after reload and the effect of undo and redo. |
| S04, S08–S10 | Refocus recovered focus without a daily slot. Daily preparations returned the slot. With clock advancement selected, ten minutes ended self Invisibility. Fear 2 and a one-round blindness expired separately. Ancestral Memories and Electric Arc consumed exactly one turn. |
| S05, S12 | Assurance succeeded against DC 15 without a d20. A critical Bon Mot failure applied the caster penalty and spent one action. Commanding the familiar cost one owner action and left two for the familiar, tracked across reload. |
| S06, S13, S23 | Damage reduced HP to 19. A canceled potion did nothing. Drinking it restored 6 HP and consumed one dose. Gecko Potion and Shared Memories had separate histories. One torch moved to the belt while four stayed packed. The six investment flags on the source were retained. |
| S07, S24 | Level 4 showed 38 maximum HP. After changing a level 5 boost from Wisdom to Strength, level 5 showed 51. A spent rank 1 slot remained spent across both advances and reversals. Undoing the original cast returned it. See the progression gap below. |
| S15–S18 | One, two and three actions changed Force Barrage dice without changing its one-slot cost. Changing a counteract target from rank 6 to 4 changed the preview. Laughing Fit survived one Sustain, then expired without a second slot. Switching Figment and Grease modes and canceling left Thunderstrike with separate electricity and sonic rolls. |
| P02, P04–P06, P09, P11, P13 | Out-of-range utility casts required correction or a GM override. Detect Magic used an emanation. Reducing Force Barrage actions rechecked the target count. An ally’s Invisibility stayed off the caster. The enemy-save option described its penalty and end of turn. |

The [spell challenges](imperial-sorcerer-ux.md#one-challenge-for-each-spell) describe additional table rulings. The checks above do not resolve every target, resistance, degree of success, hostile action or GM exception.

## Findings on the original build

Reproduce with the [fictional import](imperial-sorcerer-ux.md#set-the-scene) and confirm the current level first. Each observation was repeated on both layouts with the local export. The priorities below reflect impact at the table. These findings are outside the passing assertions.

| Priority and case | Shortest reproduction and evidence | What a successful retest should show |
| --- | --- | --- |
| High · S19 | Open Spells after import. There are zero Signature buttons. The guided S14 comparison offers Signature Force Barrage. The imported pool reads `Sorcerer 1 · R1`. The [signature eligibility check](../packages/domain/spells.ts) compares against a generated label such as `Sorcerer · Rank 1`. | An eligible import can choose its signature and spend a rank 2 slot on the heightened spell. Preserve separate caster pools. |
| High · S24 | Advance to 4 and then 5. Reopen Companions and Spells after each. Familiar HP stays at 15/15 both times. Level 5 still has the original 13 entries and no rank 3 region. The review explicitly asks the player to reconcile spell pools manually. It omits familiar HP. | Show what still needs manual work before the level is saved. Account for familiar growth, existing wounds, new ranks and already-spent slots. Check the restored level after undo. |
| High · P01 | Cast Electric Arc from Overview and open Check limits. The help says “One or two targets within 30 feet.” The summary says “1 target” and provides distance only. | Consistent guidance and limits for two targets, separate save results or an explicit table handoff, and two actions spent once for the entire cast. |
| Medium · S20 | Open the carried Staff of Air in Inventory. It has ordinary item editing and no staff preparation or charges. The separate Staff of healing (greater) comparison successfully equipped, prepared, cast and expired. | A recognized staff should show its eligible spells and charges. An unsupported staff should explain what needs manual tracking. |
| Medium · S21–S22 | Search Overview actions separately for Blood Magic and Sorcerous Potency. Each reports “No matching actions.” Snaptongue Tripkee opens generic recorded-feat guidance. Croak Talker has a specific benefit. | Players can locate triggers and passive benefits or see where to apply them by hand. The search result alone cannot establish whether a calculation elsewhere is correct. |
| Low · S12, S17 | Spend one familiar action or look for Laughing Fit upkeep. The UI says “1 actions left” and “Sustain · Sustaining Laughing Fit.” | Singular action count and one clear verb for upkeep. |
| Low · S08 | A short rest leaves a ten-minute timer unchanged when clock advancement is off. Selecting advancement expires the effect as expected. | During the next blind pass, observe whether a player notices the time choice before confirming. This is an optional clock setting. |

## Verification record

- 883 Node tests and 30 DOM tests passed. The [catalog guard](../tests/character-workflows.test.ts) checks the card IDs and the correspondence with built-in options.
- The new permanent Playwright files contributed **150 passing checks** across the two layouts, including the two catalog checks. The additional private runs and exploratory inspections are excluded from that count.
- UI coverage used the earlier full run on this same bundle plus the new browser runs. Two catalog checks do not open a page. All 7 pages and 52 panels were reached on both layouts, with 91.39% of mapped UI lines reached. Older bundle reports were excluded.
- The [first review](character-creation-ux-review.md) remains the record for the original player attempts and their 12 fixes. Use the [two-agent session list](character-play-ux.md#two-agent-sessions) for the next blind run.
