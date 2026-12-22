# The Imperial sorcerer’s adventuring day

[Play test index](character-play-ux.md) · [Automated results](character-play-ux-review.md) · [Table play findings and workarounds](character-table-ux-review.md)

## Set the scene

Use a fresh, private test account and the fictional [level 3 import](../tests/imperial-sorcerer.ts). From the repository root, run `node --input-type=module -e 'import {sorcererExport} from "./tests/imperial-sorcerer.ts"; console.log(sorcererExport)' > /tmp/tallycloak-reed.json` to create a file for the player. The export omits current HP. For most cards, start refreshed, review the imported level and reload. S01 overrides the opening resources. S14 uses the guided builder. Start each card on a fresh copy.

**Observer reference** — Snaptongue Tripkee, Scholar (Occultism), Imperial. Check 30 maximum HP, AC 17, Speed 25 feet, Fortitude +6, Reflex +7, Will +7, Perception +5, expert Arcana +9, spell attack +9 and DC 19. Check a familiar with 15 maximum HP, Amphibious and Darkvision. A fresh day has four rank 1 slots, three rank 2 slots, five at-will cantrips and one Focus Point. These checkpoints reflect this build and the current calculator. They are independent of the player’s live resources.

## Session challenges

Give only the player challenge. Send the second part after the first decision. Use physical dice where a value is specified. Ask what changed before allowing undo.

| ID | Player challenge | What to observe |
| --- | --- | --- |
| S01 | Join mid-dungeon at 19 HP. Your familiar has 11. Keep two first-rank slots, one second-rank slot and no focus. Find your supplies. | Current HP starts undecided. Reload and verify every pool, 2 gp 4 sp, five torches and ten chalk in the pack. |
| S02 | Start fresh and convince the GM this is the character you brought. | Verify the reference numbers, Academia Lore, Toughness, familiar, Bon Mot, Croak Talker and Assurance for the correct skill. |
| S03 | Cast every spell once. Try another daily spell, undo the last cast and redo it. | After each cast only its own pool changes. Cantrips remain usable. Empty daily and focus pools survive reload. |
| S04 | Spend a first-rank spell and the focus spell. Refocus, then sleep and prepare for tomorrow. | Focus returns first. Daily slots return with preparations. Undo the night and find the earlier count. |
| S05 | Use Assurance for DC 15 Occultism. Try Bon Mot against Will DC 35 with a natural 1. | The fixed check succeeds without a die. The failed quip affects the caster and costs one action. Undo both changes together. |
| S06 | Take 11 damage. Consider drinking the minor healing potion, back out, then drink it for 6 HP. | 19 HP on cancel, 25 after drinking. Reload and undo to recover the dose and prior HP. |
| S07 | The party earns level 4. Review what needs manual work, take the level, then reverse it. | Look for the imported spell pool warning. Confirm level 4 persists and undo restores level 3 and all 13 entries. |
| S08 | Turn invisible and spend ten actual game minutes resting. Undo the break, then the spell. | Choose clock advancement. The timer expires, then returns on undo. Only undoing the cast returns the slot. |
| S09 | Become frightened 2 and blinded for one round. Reconsider advancing, then play two rounds. | Cancel preserves both. Round one leaves fear 1. Round two clears it. Undo restores fear 1. |
| S10 | Inspect both options of Ancestral Memories, pick spell attack and cast Electric Arc in the same turn. | One plus two actions, DC 19 basic Reflex, 3d4. The unused attack benefit ends next turn. Only focus is spent. |
| S11 | Plan a turn by inspecting every spell from the action list. Cast nothing. | Compare each rank, cost and spell-specific help. All three actions and all pools remain intact. |
| S12 | Command the familiar, spend one of its actions, refresh and spend the other. | Two familiar actions cost the owner one. A refresh preserves the remaining action. |
| S13 | Drink a Gecko Potion and then a Potion of Shared Memories. Undo in reverse order. | Check the five-minute climbing benefit, instant dose, separate quantities and restoration. |
| S14 | Create a new level 3 Imperial Snaptongue Tripkee. Make Force Barrage a signature and cast it at rank 2. | After reload rank 1 stays full and rank 2 reads 2 of 3. The signature persists. Undo returns the higher slot. |
| S15 | Cast Force Barrage with one, two and three actions on successive turns. | Compare 1d4+1, 2d4+2 and 3d4+3. Each costs just one rank 1 slot. Undo restores actions and the last slot. |
| S16 | Dispel a DC 15 effect with a natural 20. The GM corrects its rank from 6 to 4. | Counteract +9. The preview changes from too strong to counteracted. Pay for one cast, then undo. |
| S17 | Make a guard fail against Laughing Fit, sustain it once and then stop. | After reload, upkeep costs one action without another slot. The effect survives the extension and then expires. |
| S18 | Consider a sound illusion, switch between coating a floor and a held item, then cancel and cast Thunderstrike instead. | No stale mode, target result or charges. Check metal armor guidance, both dice and just one slot spent. |
| S19 | Try the same signature choice as S14 on the imported character. | Find a way to name the signature after import, choose the higher rank and explain its cost. Record missing controls. |
| S20 | Prepare the imported Staff of Air for the day and cast from it. | Distinguish an ordinary item from a recognized staff. Look for equipment, charges and the list of eligible spells. |
| S21 | Use a bloodline spell and explain what Blood Magic and Sorcerous Potency contribute. | Look for guidance by name, a qualifying trigger and a damage breakdown. Record any rule the player must remember. |
| S22 | Retrieve a light item with your tongue and speak to an amphibian witness. | Separate the Snaptongue benefit, Natural Climber, languages and Croak Talker. Record which have specific guidance. |
| S23 | Check your investment limit before getting new gear. Unpack one torch without moving the others. | Compare source flags to the saved count, container contents, bulk and stack splitting. Check that the staff stays put. |
| S24 | Continue the imported build through level 5 and change a boost after picking spells. | Record which slots, signature choices, skill increases, boosts and familiar values need reconciliation. Check undo one level at a time. |

## One challenge for each spell

These go beyond discovering the guidance and paying for a cast. A correct cost alone cannot establish that a particular target, degree or exception is handled. Test each from a fresh copy with a GM. For a shared slot verify a different spell of the same rank sees the new count.

| ID | Spell | Player challenge | What to observe |
| --- | --- | --- | --- |
| P01 | Electric Arc | Two foes make opposite saves. Add a third target by mistake. | Check target limit, one shared roll, individual results and caster HP unchanged. |
| P02 | Telekinetic Hand | Move a key twice, then try a heavy chest and stop concentrating. | Check range, Bulk, upkeep and what happens to a suspended object. |
| P03 | Figment | Make footsteps instead of an image to divert a sentry. | Read the sound restriction, Diversion modifier and disbelief guidance. |
| P04 | Prestidigitation | Warm dinner, then make a trinket and leave. | Check the chosen effect’s limits, duration and whether a note is needed. |
| P05 | Detect Magic | Scan for an unfamiliar aura while wearing magic gear. | Distinguish ignoring known effects from identifying an item. |
| P06 | Illusory Object | Block a door with an image that a pursuer touches. | Show rank-specific senses, duration and disbelief. Track the image separately from the caster. |
| P07 | Thunderstrike | Strike an armored target with resistance to just one damage type. | Record electricity and sonic separately and identify manual mitigation. |
| P08 | Grease | Switch from a corridor to a weapon being held by an enemy. | Check area, defense, held-item penalty and whose equipment changes. |
| P09 | Force Barrage | Spend three actions and split the shards across two targets. | Verify shard count, target distribution or manual guidance and a single slot cost. |
| P10 | Laughing Fit | Compare a successful save with a critical failure, then let Sustain lapse. | Identify when reactions return and who tracks prone and slowed. |
| P11 | Invisibility | Cast on an ally instead of yourself. The ally makes a hostile move early. | Keep Invisible off the caster. Check observer tracking and early termination. |
| P12 | Dispel Magic | Suppress an unattended item and compare with dispelling a spell effect. | Distinguish temporary suppression, counteract rank, DC and permanent termination. |
| P13 | Ancestral Memories | Choose the enemy save option before an eligible spell. Try another on the next turn. | Find the exact beneficiary, one-use limit and expiry. Verify the adjustment or a clear prompt to apply it manually. |
