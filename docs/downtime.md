# Work, upkeep and repairs

On a Remaster sheet, go to **Overview**, filter **Actions** and select **Downtime**. Find **Repair** under **Exploration**. The sheet rolls with your skill modifier, or you can enter a physical d20. Clear the DC and select the result the GM announced if the DC is private. Check the clock, wallet, effects and items in **Review**. **Confirm** records the changes together and **Undo** reverses the whole entry.

## Checks and time

- The [GM difficulty guide](https://2e.aonprd.com/Rules.aspx?ID=2627) inside roll details calculates simple, level and spell rank DCs with difficulty and rarity adjustments. Choosing a suggestion is optional. [Proficiency without Level](https://2e.aonprd.com/Rules.aspx?ID=2762) uses the variant simple DCs and subtracts the corresponding level from level-based DCs.
- [Downtime checks](https://2e.aonprd.com/Rules.aspx?ID=2604) use sustained modifiers. Check temporary effects and any permitted rerolls with the GM. [Assurance](https://2e.aonprd.com/Feats.aspx?ID=5121) uses just 10 plus proficiency when the feat is recorded for that skill.
- Whole downtime days advance the clock without counting the day as continuous exploration. Resolve sleep, healing, preparations and other scheduled events separately. For longer projects, enter up to 365 days at a time.

## Income and expenses

Ask which jobs are available. For [Earn Income](https://2e.aonprd.com/Actions.aspx?ID=2364), enter the task level, skill and number of days approved by the GM. Optional preparation adds unpaid time. The first check determines the daily rate for this task. A failure can shorten the job and a critical failure ends it on the first day. If the GM allows continuing work, choose the previous result in **Preparation or continuing work**. Check the old rank and rate in **History** if your training has changed.

Earn Income and Craft can include [living expenses](https://2e.aonprd.com/Rules.aspx?ID=2218) in the same transaction. Select the exact number of weeks, months or years the GM charged. No daily rate is inferred.

## Crafting

[Craft](https://2e.aonprd.com/Actions.aspx?ID=2385) uses the item’s level for the DC and your level for daily progress. A formula reduces setup from two days to one. The GM confirms tools, access, special materials, feats and other item requirements. [GM Core](https://2e.aonprd.com/Rules.aspx?ID=3157) also calls for a formula for uncommon or rarer items. At item level 16, the Craft action permits master proficiency and GM Core requires legendary. The sheet asks for a ruling in that case. Both sources require legendary for levels 17 and above.

Select the item or enter a name, level and price in copper. Confirm rarity under **Rarity and materials**. Batches use the listed ammunition lot or up to four matching consumables. Verify [magical](https://2e.aonprd.com/Feats.aspx?ID=5178) and [alchemical](https://2e.aonprd.com/Feats.aspx?ID=5117) requirements. Handle spell slots and casting costs for [scrolls](https://2e.aonprd.com/Rules.aspx?ID=3197), special ingredients, [alchemical mishaps](https://2e.aonprd.com/Rules.aspx?ID=3180), rune transfers and upgrades separately.

The wallet pays for raw materials. The minimum rounds up to a whole copper piece. A critical failure loses 10% of the supplied materials, rounded down to whole copper. A successful project can be finished immediately or discounted with extra work. Days stop when the remaining cost reaches zero.

To pause, clear **Finish now after these days**. On your next visit to **Craft**, select **Resume** beside the saved item and balance. The sheet carries over the original success, quantity, item details and remaining copper. It skips the check, setup and initial payment. Enter more days to lower the balance or finish it immediately. The project closes when the item enters Inventory. Abandoning a project does not refund its materials. For older saves without a project, use **Resume a project** and the balance and result from History. Confirm the daily rate if your level or rank changed.

Checking **I have the formula** records a formula on confirmation. **Known formulas** lets you reuse or forget it. The sheet recognizes matching catalog grades and potency upgrades of the same category and checks the selected rarity. Check [item types and upgrades](https://2e.aonprd.com/Rules.aspx?ID=3157) with the GM for custom items, unusual variants or different rarities. Record acquisition costs, copies and physical books separately.

## Transfer or swap equipment runes

Choose **Inventory → Manage item → Transfer or swap runes**. Pick the receiving item and, for a swap, the rune coming back. Confirm the prerequisites and the Crafting result. Review the time, cost and changes to each item before confirming. The [transfer tests](../tests/rune-transfer.test.ts) cover payment, additional work days, failure and swaps. Record any fee for hiring someone separately.

Moving a potency rune can leave an item with more properties than it can use. The sheet keeps the excess runes on the item and treats them as dormant in inventory order. Review the active properties on both items. [Runesmith magic](single-character-audit.md#class-actions-and-equipment) uses a separate repertoire and time limits.

## Repairs, shelter and treatment

- [Repair](https://2e.aonprd.com/Actions.aspx?ID=2384) updates one carried item or records an outside object in History. Verify [object HP, Hardness and broken threshold](https://2e.aonprd.com/Rules.aspx?ID=2160) with the GM. Critical failure applies Hardness to 2d6 damage. [Quick Repair](https://2e.aonprd.com/Feats.aspx?ID=5198) shortens ordinary repairs to a minute, then to three actions at master or one at legendary.
- [Subsist](https://2e.aonprd.com/Actions.aspx?ID=2368) uses Survival in the wild or Society in a settlement. Enter up to eight exploration hours already on the clock. A failure adds fatigue. Only clear fatigue if food and shelter resolve it. A critical failure creates a week-long circumstance penalty specific to Subsist. Resolve starvation, adverse weather and additional trouble with the GM.
- [Treat Disease](https://2e.aonprd.com/Actions.aspx?ID=2397) uses Medicine for at least eight hours. Choose an active disease when treating yourself. The next save for that disease applies the circumstance modifier and clears the treatment. For other patients, tell the player the result and wait for their next save before attempting treatment again.

[Domain tests](../tests/downtime.test.ts) and [browser scenarios](../tests/downtime.e2e.ts) cover the calculations and confirmation flows.

## Secret checks

[Create Forgery](https://2e.aonprd.com/Actions.aspx?ID=2402) calculates the Society modifier and inspection DC, including the GM’s circumstance bonus for a familiar document. A specific handwriting sample uses the ordinary modifier. The GM rolls in secret unless they delegate the roll to the player.
