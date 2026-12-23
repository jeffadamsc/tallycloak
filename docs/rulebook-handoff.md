# Pathfinder 2e automation handoff

Start with the [updated single-character findings](single-character-audit.md). The four recommendation failures, three direct selections and eight reproduced sheet errors have regression checks. The [class tests](../tests/creation.test.ts) preserve the starting statistics, progression and spell slot checks for all 29 built-in classes. The [publication inventory](rulebook-inventory.md) distinguishes topic coverage from individual rule verification.

**Scope** — The original verification snapshot below is from December 21, 2026, commit `d9aaa7b`. Continue with Remaster player rules, including GM rules that change what a character can do, roll, spend, receive or recover. The tracker covers one local character at a time. Keep current state in **Overview** and permanent choices, advancement and base statistics in **Build**.

**Maneuver and recovery update** — The [player audit](player-rules-audit.md#maneuvers-and-held-items) now covers ordinary and telekinetic Disarm, Trip, Shove and Reposition in both directions. The [domain tests](../tests/maneuvers.test.ts) and [browser cases](../tests/maneuvers.e2e.ts) exercise item-specific grip, action costs, attack counts, resource use, damage, knockout drops and recovery. [Sleep tests](../tests/knockout.test.ts) distinguish the rank 4 exception from ordinary sleep.

**Spell update** — The [player audit](player-rules-audit.md#spell-resolution-and-remaining-exceptions) covers Grease on held, worn and dropped gear, durability, resurrection, spell targeting, Sustain, later events, summoning limits and additional forms. The [new tests](../tests/spell-resolutions.test.ts) include the interaction with Disarm and pickup after a failed check. Remaining decisions include untracked equipment, spatial placement and the actual trigger of an effect.

The checklist below combines known manual behavior and verification work. A checked-in rule name, a guide, an effect timer and a tested outcome establish different things. The [chapter audit](player-rules-audit.md) has the source links and existing behavior for each family.

## During play

- [ ] **Checks and rolls** — Verify proficiency gates, substitutions, alternate attributes, secret checks, conditional traits, circumstance and status stacking, conflicting fortune and misfortune, rerolls and degree adjustments across ordinary checks, skill actions, saves and reactions. Include Perception, initiative, Arcana and other Recall Knowledge skills. Compare paths that use separate save logic with [save benefits](save-benefits.md).
- [ ] **Actions and reactions** — Check triggers, reach, valid targets, action compression, subordinate attacks and their attack counts, delayed and readied actions, free actions, multiple reactions, uses per interval, and exceptions to movement and casting restrictions. Check stealth, surprise, initiative changes and scouting. Shared initiative order lives in the optional campaign console. See the [action audit](action-audit.md).
- [ ] **Damage and recovery** — Verify mixed damage, precision, splash per affected creature, critical-only components, rounding, immunity, weakness, resistance, materials, shield damage, non-shield objects and unusual repairs. Cover persistent damage replacement, linked effects and recovery exceptions. Check unusual grips and GM exceptions on indirect knockouts, alternate senses when waking, regeneration, massive damage, death effects, Heroic Recovery, resurrection and award timing. See [damage and reactions](damage-and-reactions.md).
- [ ] **Conditions and afflictions** — Check repeated grants from one source, overlapping sources, suppression, removal, resumption, stacking, expiry on another creature’s turn and lasting injuries. Verify unlisted afflictions, triggered and secondary saves, recurring disease, multiple healing restrictions and curse removal. Old saves may lack the initial degree, wake time or a record of manual HP changes. Check migrations before applying adjustments a second time. See [affliction exceptions](afflictions.md#decisions-that-still-need-context).
- [ ] **Spells and rituals** — Check all use modes, ranks, variable costs, attack plus save sequences, traditions, heightening, access, targets, areas, duration, Sustain, suppression, counteract eligibility, recurring saves and creature-specific exceptions. Include prepared copies, repertoires, signature spells, focus, granted casts, school and subclass choices. Check ritual participant requirements, money, components, interruption, lasting results and multiple recipients. See [spell coverage](spell-coverage.md) and [rituals](campaign.md#rituals).
- [ ] **Hands and equipment** — Verify grip, draw, stow, free hands, nested containers, partial loads, misfires, reload combinations, special ammunition, temporary and permanent runes, critical specialization and conditional weapon damage. Check activation traits, charges, investment eligibility and limits over time, attachments, batch affixing, poisons, infused item expiry, staves, catalysts, special materials, transfers, apex choices, artifacts, intelligent items, curses and relic gifts. All 382 consumables have a use path. Some record a cost or clock while the table resolves the outcome. See [weapons](weapons.md) and [consumables](consumables.md).
- [ ] **Movement, senses and hazards** — Check mixed movement, terrain, sizes, reach, mounts, special Speeds, falling reactions, breath, water crossings, light, hearing, detection per observer, hidden locations, cover, flanking and lines of effect. Check all hazard triggers, routines, follow-up saves, disabling, unusual DCs, exposure intervals, changing protection and natural disasters. See [travel and hazards](environment.md).
- [ ] **Exploration and rests** — Short and Long Rest overrides already work with a paused clock. Check interrupted or simultaneous activities, sleep exceptions, watches, navigation, fatigue, other healers’ immunity periods, multiple travelers, daily choices and reset exceptions. Verify that one override cannot give duplicate recovery or accidentally advance an unrelated timer. See [rest and recovery](../README.md#rest-and-recovery).
- [ ] **Downtime and wealth** — Check task-specific DCs, access and rarity, formulas, ingredients, materials, saved projects with multiple participants, treatment and party expenses, services, settlement availability, retraining eligibility and rewards. Verify payment, time, progress and rollback together. See [downtime](downtime.md).

## Character options and GM rules affecting players

- [ ] **Creation, advancement and imports** — Independently verify attributes, partial boosts, proficiency, saves, HP, class DCs, granted skills, feats, prerequisites, dedication limits and retraining through level 20. Check ancestry and heritage interactions, languages, size, religion, sanctification, edicts, anathema and deity benefits. Compare [imported characters](import-format.md) with independent examples, including gear and daily slots. Preserve confirmed baselines for Legacy and manually entered builds.
- [ ] **Class features and feats** — Check passive modifiers, triggered benefits, granted actions, bonus uses, eligibility and subclass resources such as infused items, cursebound, impulses and panache. The timing audit covers 1,376 benefits, 800 activations and 13 additional grants. Check the actual consequences for each. Retain compatibility for **Eat Anything**, **Hurried Retreat** and **Tengu Mariner** until their individual sources are verified. **Flowing Kinetics** has a playtest source. See [feat guidance](feat-coverage.md#open-questions).
- [ ] **Companions** — Verify commands, minion action exceptions, movement, equipment, support, specialization and additional profiles. Check familiar ability effects, eidolon evolutions and shared actions and HP.
- [ ] **Variants** — Check level 0, Stamina during creation, Resolve, mythic options, apex exceptions, variant combinations, mixed-tradition Dual Class and focus sharing. Validate against independent examples alongside the [generated build checks](rules-coverage.md#measured-coverage).
- [ ] **GM systems** — Check opposed and secret results, party distribution, planar effects and changed magic. For Victory Points, Influence, Research, Chases, Infiltration, Reputation, Leadership, Hexploration, Duels and Vehicles, verify player costs and consequences, thresholds, alternative routes, time, followers, crew, collisions and vehicle-specific exceptions. Shared scores, map positions and other characters’ state need explicit input. See [campaign activities](campaign.md#campaign-activities).
- [ ] **Publications** — Compare entries against book, edition, printing and current errata. The [core comparison](core-index.md) covers selected index headings. All 19 previous lookup exceptions are searchable. Group names and spelling aliases still need individual effect checks. Expand the inventory to omitted headings, supplements, organized play, setting and adventure options. Include unlimited magic, firearms, undead characters, alternate crafting, mythic variants, whetstones, deviant abilities, grafts, warfare, contracts and psychic duels. The local inventory cannot enumerate missing publications.

See [encounters](gm-encounters.md) for GM encounter design, NPC creation and linked groups. The [GM rules audit](gm-rules-audit.md) covers campaign challenges, custom hazard cards, turn timing and action resolution. The GM provides the hazard statistics and interprets the routine. Account and campaign sharing have a separate [roadmap](roadmap.md). Preserve private DCs, target positions, other creatures’ choices and GM rulings. When a DC is secret, support entering the announced result. When a rule, item or the character supplies a DC or modifier, show the source and fill it in.

## Rebuild the itemized queue

From a fresh checkout with Node 24.12 or newer, run the following at the repository root.

```sh
npm ci
node tools/audit-actions.mjs
npm run rules:gaps
```

Open `test-results/rules-review.md` to review entries by name. The [queue guide](rules-gaps.md) explains the 7,659 review rows in `test-results/rules-review.json`. These include 6,942 built-in entries plus checks for levels, actions, grants, feature prompts, campaign systems and Stamina. They include implemented behavior that needs independent verification. Installed packs and unlisted rules need separate review. Generated reports stay out of Git.

The expanded `test-results/spell-review.json` covers 705 spells and 7,789 combinations of rank, cost and use. Manual controls remain in 2,905 combinations across 339 spells. Some already apply a timed effect or part of the result. Check which decisions the player still has to make.

- **338 default uses** have manual controls. Of those, 333 list no defense. Check the other five. Review Disintegrate and Hand of the Apprentice for attack resolution, Massacre and Retributive Pain for Fortitude, and Cataclysm for Reflex. Verify secondary checks and special results independently.
- **26 spells** offer additional recipient events. Verify the trigger and use count, especially when one casting affects several sheets. Inspect rows marked `event` separately from casting costs.

To print the manual defaults followed by the additional recipient events, run this after regenerating the reports.

```sh
node --input-type=module <<'NODE'
import { readFileSync } from 'node:fs';
const read = name => JSON.parse(readFileSync(`test-results/${name}.json`, 'utf8'));
const rules = read('rules-review');
const spells = read('spell-review');
const defaults = new Set(rules.filter(row => row.manualDefault).map(row => row.name));
const extra = spells.filter(row => row.event);
console.log([...defaults].sort().join('\n'));
console.log([...new Set(extra.map(row => row.name + ' / ' + row.mode))]);
NODE
```

## Verification backlog

See the [single-character review](player-rules-audit.md#single-character-review) for the latest audit and browser results. The [earlier spell verification](player-rules-audit.md#earlier-spell-verification) records the previous run. The per-file counts below describe the earlier baseline.

The [verification snapshot](player-rules-audit.md#verification-snapshot) records the runs and retries at `d9aaa7b`. There were 637 passing Node tests, 30 DOM tests and 299 Chromium workflows passing on each of two viewports (598 cases). Both viewports reached all seven tabs and 50 dialog types. A visit can miss a control, conditional result or incorrect calculation.

**UI** — 20,020 of 21,773 mapped lines ran (91.95%). The 1,753 remaining lines are distributed across these 21 files under `apps/web/`. Start with action resolution, leveling, incoming effects, the action list, strikes and inventory. UI branch and function coverage remain unmeasured.

| File | Missed | File | Missed | File | Missed |
| --- | ---: | --- | ---: | --- | ---: |
| `use-action.tsx` | 337 | `builder.tsx` | 70 | `paired.tsx` | 15 |
| `plan.tsx` | 264 | `movement.tsx` | 70 | `environment.tsx` | 13 |
| `incoming.tsx` | 194 | `sheet.tsx` | 53 | `main.tsx` | 13 |
| `actions.tsx` | 192 | `characters.tsx` | 38 | `library.tsx` | 7 |
| `strike.tsx` | 170 | `travel.tsx` | 36 | `rolls.tsx` | 7 |
| `inventory.tsx` | 129 | `staves.tsx` | 33 | `spell-effects.tsx` | 5 |
| `downtime.tsx` | 83 | `packs.tsx` | 23 | `dropdown.tsx` | 1 |

**Node** — Loaded API and package sources reached 100% lines and functions and 99.87% branches. These 16 branch records had zero hits in the LCOV run. Check for subprocess boundaries, defensive fallbacks and unreachable paths before classifying them as missing behavior. Line numbers refer to the checkpoint.

| File | Lines |
| --- | --- |
| `apps/api/server.ts` | 24, 272 |
| `packages/content/consumable-effects.ts` | 370, 381, 450, 483, 525 |
| `packages/content/core-feats.ts` | 1187, 1199 |
| `packages/content/gear.ts` | 388 |
| `packages/content/spell-guides.ts` | 1025 |
| `packages/domain/engine.ts` | 2122 |
| `packages/domain/feat-rules.ts` | 170 |
| `packages/domain/play.ts` | 55 |
| `packages/domain/spell-effects.ts` | 177 |
| `packages/storage/reference.ts` | 430 |

Follow the [DOM setup](../README.md#dom-tests) and [Chromium setup](../README.md#running-chromium) before running the full checks. `npm run coverage` exercises the character matrix. Run the last command after a full browser run against the same build to list the missed UI lines. Results can vary with the run. Physical devices, other browser engines, desktop launchers and live external model responses need separate checks.

```sh
npm run check
npm run test:coverage
npm run coverage
npm run test:ui
npm run e2e
TALLYCLOAK_MISSING=all npm run e2e:coverage
```

## When to close a gap

Record the applicable source and edition. Derive expected values independently, then test each applicable degree of success, unavailable actions, resource limits, interactions and end conditions. Check the state transition in the domain and API. In the UI, compare the preview with the confirmed result, verify that cancelling spends nothing, and check the next turn, reload and Undo. Cover both incoming and outgoing uses where relevant. Update the chapter audit with the evidence and any remaining table decisions.
