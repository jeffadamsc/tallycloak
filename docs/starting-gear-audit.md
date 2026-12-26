# Starting equipment audit

26 December 2026 · Built-in catalog · Level 3 · Standard starting wealth

## Finding an item

Open **Equipment → Buy additional equipment**. Combine category, potency, maximum item level and **Affordable only** with a name, alias or trait. **Reset filters** clears these filters. A search for a known higher-level item, service or unpriced special item explains its restriction. **Choose permanent items** has its own search, category and potency controls. Filtering keeps existing picks visible in their slots.

Try **Magic & spell gear** in either list, the shop or Inventory. It includes the Magic category, runes, scrolls, wands, staves and magical gear filed elsewhere. At level 3 this finds **55** options through item level 2. Of those, 42 fit the original 25 gp and 13 more can use a permanent slot. The narrower **Magic** category has 427 entries, of which 7 fit the cash budget, 12 need a slot and 408 exceed the level limit. The groups overlap and do not grant access or change prices.

**Potency** runs from 0 to +3 on applicable equipment. A loose rune must be etched, a template needs a base item, and handwraps need investment. A rating describes the item. Check the sheet for the bonus currently in effect. Search groups also include **Potions & oils**, **Talismans**, **Alchemical gear** and **Invested items**.

A fresh level 3 character has 25 gp and, with GM approval, one permanent item up to level 2 and two up to level 1. A weapon potency +1 rune costs 35 gp. Take it in **Choose permanent items → Item 1** to keep the 25 gp. The rune stays loose until etched. From Inventory, manage a compatible weapon and choose **Use owned rune**. This option appears when the loose rune fits an empty family. Confirming uses one rune. Upgrading an existing rune uses the price difference instead.

Set a location for each stack under **What you wear and carry**. Equipping a new suit moves the previous suit into carried gear. Wear your pack and stow tools inside it to see the change in Bulk. Review shows effective AC, Speed, encumbrance and first attacks. The [starting gear tests](../tests/starting.test.ts) reproduce the playtest AC change from 16 while encumbered to 21 with splint mail equipped.

## Core source comparison

The three [approved source indexes](content-licenses.md#builder-and-equipment-sources) were checked against catalog families and the builder on 25 December. A listing counts once per heading and book, even when reprinted. Each row below uses the most accessible matching grade for a Medium character with untouched funds and empty permanent slots. **Slot** means no matching grade fits the cash budget and an eligible permanent item is available. **Level** means all listed grades exceed the level 2 purchase ceiling. **Special** has no list price. **Reference** leads to a rule or action.

| Source and heading | Positions | Buy | Slot | Level | Service | Special | Reference | Absent |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Player Core](https://2e.aonprd.com/Sources.aspx?ID=216) equipment | 79 | 67 | 0 | 5 | 7 | 0 | 0 | 0 |
| Player Core weapons | 88 | 86 | 0 | 0 | 0 | 0 | 2 | 0 |
| Player Core armor | 13 | 11 | 1 | 0 | 0 | 0 | 1 | 0 |
| Player Core shields | 4 | 4 | 0 | 0 | 0 | 0 | 0 | 0 |
| [Player Core 2](https://2e.aonprd.com/Sources.aspx?ID=227) equipment | 172 | 55 | 1 | 114 | 0 | 2 | 0 | 0 |
| Player Core 2 weapons | 16 | 16 | 0 | 0 | 0 | 0 | 0 | 0 |
| [GM Core](https://2e.aonprd.com/Sources.aspx?ID=218) equipment | 347 | 52 | 9 | 274 | 0 | 12 | 0 | 0 |
| **All positions** | **719** | **291** | **11** | **393** | **7** | **14** | **3** | **0** |

702 names match after case, apostrophe, whitespace and parenthetical grade normalization. Another 14 match aliases or grouped names. These include Meals, Blasting Stone, the horseshoes spelling difference, both potency families, scroll and wand ranks and seven graded materials. The three reference entries are Unarmored, Fist and Alchemical Bomb. See [core lookup checks](core-index.md#lookup-checks). The comparison measures reachable families. Grade coverage, exact prices against errata and individual effects require separate checks.

## Which stock entries can be selected

The stock table includes separate grades, ammunition lots, spell ranks and gear beyond the three books. The audit attempts a separate purchase of every stock entry using the actual creation function.

| Level 3 outcome | Stock entries |
| --- | ---: |
| Affordable with 25 gp | 313 |
| Above budget but eligible for a permanent slot | 14 |
| Above budget and ineligible for permanent slots | 3 |
| Above item level 2 | 887 |
| Services available after creation | 30 |
| **Total** | **1,247** |

The three budget-only exclusions are a pavilion tent at 40 gp and the silver and cold iron ingots at 100 gp each. The 330 entries within the level and service limits include 8 tools, 19 Magic entries and one rune. All 53 wands and 55 staves exceed the level limit. The 14 unpriced special items sit outside stock and require a GM decision. Fitted Large armor and prior purchases can change affordability.

## Remaining gaps

- The [wider publication audit](rulebook-inventory.md#category-totals) recorded 1,994 unmatched equipment positions in 36 additional sections and 959 in seven earlier or parallel sections. Those remain unverified leads. The fresh comparison above covers only the three core indexes.
- Twelve generic Magic Weapon and Magic Armor grades are records without a base weapon attack or armor profile. Only Magic Weapon (+1) meets the level 3 ceiling. Pick a specific weapon or suit and apply the rune in Inventory to calculate bonuses. Special effects of other magic items still require table review. See [rules gaps](rules-gaps.md).
- All six common grades of [Handwraps of Mighty Blows](https://2e.aonprd.com/Equipment.aspx?ID=3086) now apply the listed potency and striking dice to unarmed attacks when equipped and invested. Invest after creation. Property rune changes to handwraps remain manual. New purchases use the listed negligible Bulk. Existing saves retain their recorded Bulk.
- Rarity, access, crafting, transfer costs, available hands, and situational effects remain GM decisions. Automatic Bonus Progression can replace the effect of an etched fundamental rune.

## Reproduce the comparison

Run `node tools/audit-starting-gear.mjs` for the offline catalog, level, pricing, grant and template checks. The [audit script](../tools/audit-starting-gear.mjs) uses an in-memory fighter and checks both successful and rejected purchases. Run `node --test tests/starting.test.ts tests/gear-browser.test.ts tests/market.test.ts tests/strikes.test.ts` and `npm run e2e -- tests/starting.e2e.ts` for placement and rune behavior.

To repeat the book check, collect only the names from the seven linked sections into a private JSON array. Each group has a `source` book name, `section` heading, `expected` integer from the section count and `labels` array of names in listing order. Pass the array on standard input with `node tools/audit-starting-gear.mjs --sources -`. Keep the upstream listings and any local copies out of Git. Inspect aliases and unresolved names individually before updating the table.
