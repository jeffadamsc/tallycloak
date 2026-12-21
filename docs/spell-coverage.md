# Local spell coverage

The [builder list](../packages/content/spells.ts) contains 633 spells. Each has a named prompt and an individual Archives of Nethys link in the [casting rules](../packages/content/spell-rules.ts). Both casting and incoming effects use the [same guides](../packages/content/spell-guides.ts). The individual entries were checked for base rank and traditions. The review corrected 39 tradition assignments and moved [Cleanse Affliction](https://2e.aonprd.com/Spells.aspx?ID=1467) to rank 2. It can reduce a stage before it gains counteracting at rank 3.

| What the guide supplies | Local spells |
| --- | ---: |
| Initial damage formula in the default mode | 120 |
| Healing amount or dice in the default mode | 17 |
| Spell use menu | 55 |
| Damage formula selected by degree in the default mode | 4 |
| Variable action cost | 17 |
| Default mode retains manual resolution controls | 353 |
| Damage amount or dice in at least one use | 135 |
| Healing amount or dice in at least one use | 18 |
| Conditions by degree in at least one use | 136 |
| Persistent damage in at least one use | 17 |
| Recipient effect or timer in at least one use | 250 |
| Caster Sustain reminder in at least one use | 39 |
| Manual controls in at least one use | 355 |

These counts overlap. A manual control supports a choice, another roll or a table ruling. A guide without that control can still require checking triggers, targets and exceptions. Each resolution handles one recipient or event.

The [catalog workflows](../tests/catalog.e2e.ts) check all 633 incoming presets on desktop and phone. The [effect workflows](../tests/spell-guides.e2e.ts) exercise target selection, defense changes, Mirror Image, Sure Strike, battle form replacement, mixed damage and undo. The [action audit](action-audit.md) separately checks resource use and timing. Run `npm run rules:gaps` for the per-rank, per-mode formulas and outcomes in `test-results/spell-review.json`. A spell attack uses the attacker’s result. A save uses the recipient’s result.

The [expanded catalog](../packages/content/core-spells.ts) covers the additional names and [selected outcomes](../packages/content/core-outcomes.ts) from both player books. The audit counts 280 detailed defaults and 6,089 combinations of rank, use and casting cost. The [degree rules](../packages/content/degree-effects.ts) distinguish the four results after natural faces, defensive training and applicable incapacitation adjustments. The per-use report checks which conditions the app can record. A clock can still require applying a situational bonus, selecting an eligible target or moving a token at the table.

## Follow-up saves

When an incoming spell imposes an ongoing condition, confirm the suggested effect. The sheet can remember the spell rank, source and save DC with the condition. Choose **Next turn** to resolve a pending save before refreshing your actions. If another effect still needs a roll, choose **Next turn** again after confirming the first one. If a DC is private, report the displayed total to the GM and select the announced degree.

- [Petrify](https://2e.aonprd.com/Spells.aspx?ID=1628) and Stone Bullet prompt for Fortitude after an initial failure or critical failure. The repeated save has incapacitation. Success reduces this source of Slowed by 1. Failure adds 1 and critical failure adds 2. Reaching zero ends the spell. Losing all your normal actions to this source petrifies you. Other sources of Slowed stay separate.
- [Confusion](https://2e.aonprd.com/Spells.aspx?ID=1471) allows a Will save at turn end on a failure. Critical failure removes that opportunity. The duration still runs down. After damage from an attack or spell, **Incoming effect** separately offers the [DC 11 recovery check](https://2e.aonprd.com/Conditions.aspx?ID=63). Leave the die blank to decline. A success ends Confused while preserving any source tied to an ongoing affliction stage.
- [Dominate](https://2e.aonprd.com/Spells.aspx?ID=1501) offers a Will save at turn end on a failure. After a critical failure, choose **Order against my nature** on the condition when that trigger occurs. Rank 10 can outlast daily preparations.

The [repeat save tests](../tests/repeat-saves.test.ts) cover overlapping sources, Quickened, expiry, rank and incapacitation. [Browser tests](../tests/automation.e2e.ts) also check reload and undo. Effects saved before this change may lack the initial degree. Those still need a manual check.

## Timed benefits

For an eligible [sustained spell](https://2e.aonprd.com/Actions.aspx?ID=2317) on the caster’s sheet, choose **Sustain** under **Actions** on the following turn. The action extends the effect within its duration. If another character cast the spell, that caster handles Sustain. Check secondary effects such as commanding a summon or moving an area separately. Daily preparations clear qualifying daily effects even when using a rest override.

## Playing a spell

- A focus spell heightens with character level. Choose a pool that recovers on Refocus for a ranked focus spell. A focus cantrip costs no points. Base rank and minimum casting level still matter.

- Choose the appropriate **Spell use** before resolving. For [Disintegrate](https://2e.aonprd.com/Spells.aspx?ID=1492), resolve the attack and Fortitude save together, enter the GM’s final damage or select the save mode for a known hit. For a critical hit the save mode takes the original degree and worsens it once for damage. Spend the cast once.
- Resolve [Field of Life](https://2e.aonprd.com/Spells.aspx?ID=1526) and [Regenerate](https://2e.aonprd.com/Spells.aspx?ID=1648) at turn start. Apply [Wall of Thorns](https://2e.aonprd.com/Spells.aspx?ID=1752) on qualifying movement. For [Spirit Link](https://2e.aonprd.com/Spells.aspx?ID=1686), the healing amount is a ceiling. Deduct the actual transfer from the caster separately. [Revival](https://2e.aonprd.com/Spells.aspx?ID=1654) grants temporary HP to qualifying dead targets. Track those separately.
- [Spider Sting](https://2e.aonprd.com/Spells.aspx?ID=1684) uses a single dialog for piercing damage and the Fortitude save. Track [venom stages](afflictions.md#what-a-player-still-decides) separately from the alchemical item. [Volcanic Eruption](https://2e.aonprd.com/Spells.aspx?ID=1746) adds heat even on a critical save success. Apply each independent portion once. For [Falling Stars](https://2e.aonprd.com/Spells.aspx?ID=1521) choose the energy and whether the target is in a center. Use one save even in overlapping bursts.
- [Bless](https://2e.aonprd.com/Spells.aspx?ID=1451), [Bane](https://2e.aonprd.com/Spells.aspx?ID=1447) and [Calm](https://2e.aonprd.com/Spells.aspx?ID=1458) can adjust attack rolls. Remove the effect early if the recipient leaves the aura or the spell ends. [Tangle Vine](https://2e.aonprd.com/Spells.aspx?ID=1713) can adjust Speed and apply Immobilized. On a successful Escape, the sheet removes both effects from that source. An ordinary hit can also be escaped.

## Persistent damage

The [persistent damage rules](https://2e.aonprd.com/Rules.aspx?ID=2306) apply at turn end. [Ignition](https://2e.aonprd.com/Spells.aspx?ID=1565), [Needle Darts](https://2e.aonprd.com/Spells.aspx?ID=1375) and [Caustic Blast](https://2e.aonprd.com/Spells.aspx?ID=1461) trigger only at the relevant critical degree. [Gouging Claw](https://2e.aonprd.com/Spells.aspx?ID=1546) and [Grim Tendrils](https://2e.aonprd.com/Spells.aspx?ID=1548) double fixed bleed at the critical degree. For [Divine Immolation](https://2e.aonprd.com/Spells.aspx?ID=1496), choose fire or spirit with the GM. A critical failure [doubles the rolled total](https://2e.aonprd.com/Rules.aspx?ID=2307).

- [Acid Grip](https://2e.aonprd.com/Spells.aspx?ID=1436) imposes a −10-foot status penalty to Speed while its acid persists. Recovering or replacing that damage ends the penalty.
- [Phantom Pain](https://2e.aonprd.com/Spells.aspx?ID=1632) damage ends on recovery from its Sickened condition or after one minute. A partial reduction of Sickened leaves the damage in place. Other sources keep their own timers.
- [Scar-Thick Skin](https://2e.aonprd.com/Feats.aspx?ID=4523) sets the bleed recovery DC to 10. Select **Especially effective help** when appropriate for DC 5.
- [Divine Wrath](https://2e.aonprd.com/Spells.aspx?ID=1499) ends its Slowed when its Sickened clears. [Vision of Death](https://2e.aonprd.com/Spells.aspx?ID=1742) ends its Fleeing with its Frightened. Resolve instant death and exceptions with the GM.
- [Ill Omen](https://2e.aonprd.com/Spells.aspx?ID=1566) uses the lower of two dice on the next attack roll or skill check, or all such rolls for a round on a critical failure. [Fortune and misfortune](https://2e.aonprd.com/Rules.aspx?ID=2278) cancel when Sure Strike and Ill Omen apply to the same attack. Check additional competing effects and substitutions with the GM.

### Counteracting a condition

For [Sound Body](https://2e.aonprd.com/Spells.aspx?ID=1679) and [Clear Mind](https://2e.aonprd.com/Spells.aspx?ID=1469), choose an eligible target on the sheet before rolling. A known spell DC and rank fill in automatically. On suppression, the source and its linked conditions and persistent damage pause for one round. **Next turn** or six seconds of elapsed time resumes them. For an incoming cast, confirm the caster’s result. Track differing initiative counts, suppression of poison stages, and natural states separately. Unrelated effects with identical source names need distinct labels.

## Default modes with manual controls

The examples below illustrate manual resolution. The generated [review table](rules-gaps.md) lists every guide that retains it. Several now affect the sheet directly. The links lead to the individual rules checks. Select **Apply to me** on outgoing casts only for your own character. Temporary HP remain linked to their source until replaced or removed.

| Spell | Sheet behavior and remaining decisions |
| --- | --- |
| [Detect Magic](https://2e.aonprd.com/Spells.aspx?ID=1485), [Read Aura](https://2e.aonprd.com/Spells.aspx?ID=1646), [Know the Way](https://2e.aonprd.com/Spells.aspx?ID=1582) | Rank changes what can be sensed, the number of objects or how long ago you visited. The GM supplies hidden auras, illusions and directions. |
| [Prestidigitation](https://2e.aonprd.com/Spells.aspx?ID=1639), [Figment](https://2e.aonprd.com/Spells.aspx?ID=1528) | Choose the minor effect or illusion and a legal object or location. Resolve disbelief and diversion checks per observer. |
| [Summon Animal](https://2e.aonprd.com/Spells.aspx?ID=1694), [Summon Construct](https://2e.aonprd.com/Spells.aspx?ID=1696), [Summon Plant or Fungus](https://2e.aonprd.com/Spells.aspx?ID=1705), [Phantasmal Minion](https://2e.aonprd.com/Spells.aspx?ID=1631) | Check the guide’s level limit where applicable. The player selects the creature and tracks its actions, placement and Sustain. |
| [Stabilize](https://2e.aonprd.com/Spells.aspx?ID=1689) | On a dying recipient at 0 HP remove Dying and process Wounded. Check vitality eligibility and consciousness separately. |
| [Sure Strike](https://2e.aonprd.com/Spells.aspx?ID=1709) | Apply on the caster. The next sheet Strike or spell attack rolls twice, consumes the effect and starts immunity. Check competing fortune or misfortune and manually rolled attacks. |
| [Illusory Object](https://2e.aonprd.com/Spells.aspx?ID=1569), [Illusory Scene](https://2e.aonprd.com/Spells.aspx?ID=1570), [Illusory Creature](https://2e.aonprd.com/Spells.aspx?ID=1567) | Choose size, detail and senses. The creature’s Strike has a separate attack mode. The GM handles disbelief, terrain, observers and restoration of illusory damage. |
| [Illusory Disguise](https://2e.aonprd.com/Spells.aspx?ID=1568), [Humanoid Form](https://2e.aonprd.com/Spells.aspx?ID=1560) | Track duration. Apply the conditional Deception bonus only to maintaining the selected identity. Check vision, size and impersonation limits. |
| [Runic Weapon](https://2e.aonprd.com/Spells.aspx?ID=1658), [Ghostly Weapon](https://2e.aonprd.com/Spells.aspx?ID=1544) | Select a uniquely named equipped weapon. Temporary runes improve its attack and dice without changing gear. Ghost touch is a reminder for attacks against incorporeal creatures. End the marker when changing or renaming gear. |
| [Runic Body](https://2e.aonprd.com/Spells.aspx?ID=1657), [Enlarge](https://2e.aonprd.com/Spells.aspx?ID=1514) | Track unarmed potency and dice, or Clumsy and the melee damage bonus. For Enlarge, choose size at rank 6 or higher and check actual reach and space. |
| [Mystic Armor](https://2e.aonprd.com/Spells.aspx?ID=1611), [Energy Aegis](https://2e.aonprd.com/Spells.aspx?ID=1512) | Apply unarmored bonuses or energy defenses until sheet preparations. If another caster’s preparations occur first, remove their spell then. Verify the Dexterity cap on manual baselines. |
| [Pest Form](https://2e.aonprd.com/Spells.aspx?ID=1626), [Animal Form](https://2e.aonprd.com/Spells.aspx?ID=1440), [Insect Form](https://2e.aonprd.com/Spells.aspx?ID=1575), [Aerial Form](https://2e.aonprd.com/Spells.aspx?ID=1437), [Elemental Form](https://2e.aonprd.com/Spells.aspx?ID=1510), [Plant Form](https://2e.aonprd.com/Spells.aspx?ID=1637), [Monstrosity Form](https://2e.aonprd.com/Spells.aspx?ID=1608), [Avatar](https://2e.aonprd.com/Spells.aspx?ID=1446), [Nature Incarnate](https://2e.aonprd.com/Spells.aspx?ID=1612), [Primal Herd](https://2e.aonprd.com/Spells.aspx?ID=2014) | Replace AC, provide temporary HP where granted and apply common skill floors. Pest and herd set Speed. Choose the actual shape, element or deity. Use the listed form attacks instead of normal Strikes. Resolve special movement, size, immunities and abilities separately. |
| [Protector Tree](https://2e.aonprd.com/Spells.aspx?ID=2015), [Wall of Stone](https://2e.aonprd.com/Spells.aspx?ID=1751), [Wall of Force](https://2e.aonprd.com/Spells.aspx?ID=1749) | Compute the tree’s or wall section’s HP from rank. The GM places it, tracks structural damage and resolves overflow or destruction. |
| [Dispel Magic](https://2e.aonprd.com/Spells.aspx?ID=1493), [Clear Mind](https://2e.aonprd.com/Spells.aspx?ID=1469), [Sound Body](https://2e.aonprd.com/Spells.aspx?ID=1679), [Cleanse Affliction](https://2e.aonprd.com/Spells.aspx?ID=1467) | Use the caster’s counteract check and the target’s rank. Choose a confirmed eligible effect on the recipient. See [condition suppression](#counteracting-a-condition). Track item magic separately. Cleanse tracks its one reduction per case independently of later cures. |
| [Darkness](https://2e.aonprd.com/Spells.aspx?ID=1480), [Mist](https://2e.aonprd.com/Spells.aspx?ID=1606) | Use the area and rank for line of sight. The GM determines which senses and light sources apply to each observer. |
| [Resist Energy](https://2e.aonprd.com/Spells.aspx?ID=1651), [Oaken Resilience](https://2e.aonprd.com/Spells.aspx?ID=1617), [Flicker](https://2e.aonprd.com/Spells.aspx?ID=1532), [Mountain Resilience](https://2e.aonprd.com/Spells.aspx?ID=1610) | Choose the energy or check the damage type and material. Resistance and weakness expire with the spell. Incoming bludgeoning, piercing and slashing attacks shorten Mountain Resilience once per hit, including hits fully resisted. Save-only damage leaves the timer unchanged. Resolve random teleportation separately. |
| [Mirror Image](https://2e.aonprd.com/Spells.aspx?ID=197) | Legacy entry. Incoming AC attacks roll for remaining images and consume one when appropriate. Bypass when the attacker ignores the illusion. |
| [Telekinetic Maneuver](https://2e.aonprd.com/Spells.aspx?ID=1717) | Choose a maneuver. Attack against the corresponding DC. Trip applies Prone and rolls damage on a critical hit. Resolve forced movement and held items on the map. |
| [Speak with Animals](https://2e.aonprd.com/Spells.aspx?ID=1680), [Bind Undead](https://2e.aonprd.com/Spells.aspx?ID=1449), [Dream Message](https://2e.aonprd.com/Spells.aspx?ID=1503) | The GM determines responses, eligibility, sleep and when control breaks. Check communication and creature limits at the chosen rank. |
| [Safe Passage](https://2e.aonprd.com/Spells.aspx?ID=1659), [Hypercognition](https://2e.aonprd.com/Spells.aspx?ID=1563) | Confirm hazard and path coverage before applying defenses. For knowledge checks, choose the skills and let the GM handle secret results. |
| [Translocate](https://2e.aonprd.com/Spells.aspx?ID=1724), [Scouting Eye](https://2e.aonprd.com/Spells.aspx?ID=1661), [Project Image](https://2e.aonprd.com/Spells.aspx?ID=1640) | Verify visibility, displacement, plane and the spell’s point of origin. Heightened Translocate can track immunity. |
| [Dreaming Potential](https://2e.aonprd.com/Spells.aspx?ID=1504), [Retrocognition](https://2e.aonprd.com/Spells.aspx?ID=1652), [Quandary](https://2e.aonprd.com/Spells.aspx?ID=1644) | Verify uninterrupted sleep before crediting retraining. The GM supplies past scenes and trauma DCs or tracks progress and resets in the puzzle room. |
| [Moon Frenzy](https://2e.aonprd.com/Spells.aspx?ID=1609) | Apply temporary HP, silver weakness and Speed. Check moonlight, special Strikes and restrictions separately. A successful incoming escape save ends the effect. |
| [Disintegrate](https://2e.aonprd.com/Spells.aspx?ID=1492), [Massacre](https://2e.aonprd.com/Spells.aspx?ID=1596), [Cataclysm](https://2e.aonprd.com/Spells.aspx?ID=1460) | Resolve the follow-up save, wave or five damage groups respectively. Check objects, death, whether backlash triggers, position and shared defenses. |
| [Mislead](https://2e.aonprd.com/Spells.aspx?ID=1605), [Truesight](https://2e.aonprd.com/Spells.aspx?ID=1727), [Foresight](https://2e.aonprd.com/Spells.aspx?ID=1537) | Resolve deception, secret counteracts and reaction triggers with the GM. Foresight adjusts initiative. Check the source of off-guard and whose die is affected. |
| [Moment of Renewal](https://2e.aonprd.com/Spells.aspx?ID=1607), [Divine Inspiration](https://2e.aonprd.com/Spells.aspx?ID=1497) | Apply known HP and condition recovery or select a qualifying spell or slot. Verify other detrimental durations, unusual pools and prior use. Neither advances the clock. |
| [Metamorphosis](https://2e.aonprd.com/Spells.aspx?ID=1599), [Freeze Time](https://2e.aonprd.com/Spells.aspx?ID=1538), [Remake](https://2e.aonprd.com/Spells.aspx?ID=1649), [Indestructibility](https://2e.aonprd.com/Spells.aspx?ID=1573) | Check form history and remaining duration, separate time for the caster, the object’s identity and value or exceptions for extraordinary powers. The sheet tracks the transformation’s temporary HP and the protection timer. |

## Caster features and verification

The [passive caster reminders](../packages/content/caster-benefits.ts) cover 112 entries. The [feat index](../packages/content/feat-facts.ts) identifies their individual sources. Autonomic Psychic Action comes from [Paizo’s FAQ](https://paizo.com/pathfinder/faq/). Reminders include choices and triggered abilities that still need the table. [Healing Hands](https://2e.aonprd.com/Feats.aspx?ID=4646) and [Harming Hands](https://2e.aonprd.com/Feats.aspx?ID=4645) change only the caster’s dice. The [caster tests](../tests/spell-caster.test.ts) also cover list eligibility, conditional cleric effects, Refocus and resistance. See [content review](content-licenses.md) for source-use limits.

Run `node --test tests/{guidance,spell-caster,spell-effects,spell-guides,action-rules,play,persistent,counteract}.test.ts` from the root with Node 24. The [guide tests](../tests/guidance.test.ts) exercise available variants, ranks, action costs and degrees. [Spell regressions](../tests/spell-guides.test.ts) check specific numerical results, the builder’s tradition filters and timed effects. The [browser cases](../tests/spell-guides.e2e.ts) cover incoming and outgoing resolutions.
