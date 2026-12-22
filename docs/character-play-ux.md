# Character workflow test library

**289 scenarios** cover the trip from character idea to the next adventuring day. The original briefs, observed attempts and fixes are preserved below. Use the IDs in findings and regression tests.

| Start here | Scenarios | Goal |
| --- | --- | --- |
| [Creation](character-creation-ux.md) | 01–48 · 48 | Go from an empty roster to a playable, editable character. |
| [Imperial sorcerer](imperial-sorcerer-ux.md) | S01–S24 · 24 | Import a level 3 Snaptongue Tripkee, play an encounter, rest, manage gear and level twice. |
| [Spell challenges](imperial-sorcerer-ux.md#one-challenge-for-each-spell) | P01–P13 · 13 | Exercise a different choice or edge case for each spell in that repertoire. |
| [First sessions](class-ancestry-ux.md) | C01–C29 · 29 | Create each class, find a defining ability and use it under pressure. |
| [Ancestry](class-ancestry-ux.md#ancestry-challenges) | A01–A22 · 22 | Compare heritage, senses, movement and ancestry-specific choices. |
| [Shared actions](actions-ux.md) | X01–X95 · 95 | Test encounter actions, reactions, activities, exploration, automatic prompts and downtime. |
| [Conditions](conditions-ux.md) | K01–K42 · 42 | Follow the person, object or observer affected and check what ends the condition. |
| [Effects](conditions-ux.md#effects-and-interruptions) | E01–E16 · 16 | Combine modifiers, durations, damage, saves, rest, recovery, copies and account changes. |

Read the [creation field notes and fixes](character-creation-ux-review.md), [automated play checks](character-play-ux-review.md) and [two-agent table play review](character-table-ux-review.md) **after** a blind attempt. The reviews distinguish what ran in a browser, what ran below the UI and what still needs a player. The class and ancestry pairings are examples. They do not cover the full cross product.

## Two-agent sessions

Start with the first row. Stop between rows for a debrief. Repeat a shared case independently to separate layout trouble from a universal problem. Stage the same map and GM rulings on both devices. Use a 1366 × 900 desktop and a 390 × 844 touch viewport. Swap devices for a second attempt at a blocker.

| Session | Desktop | Phone |
| --- | --- | --- |
| Bring a character to the table | S01, S02, S19, S14, S20, S23 | S01, S02, S22, S12, S20, S23 |
| Fight across a flooded bridge | S10, P01, S15, P09, S17, K37 | S10, P06, S18, P07, S17, K18 |
| Survive the aftermath | S06, E06, E07, K11, S04, S24 | S06, S08, S09, K42, S04, S24 |
| Build a second character | 02, C03, A02, X39, X57 | 13, C04, A04, X60, X63 |
| Carry on with a new group | C24, C26, A17, X52, E14 | C28, C29, A20, X84, E14 |

For remaining cards work through each series in batches of about five attempts per agent. Assign odd IDs to desktop and even IDs to phone, skipping completed attempts unless retesting. Swap the assignment for the next pass. Use fresh copies when a card conflicts with the previous state.

### Give each agent this brief

You are a player at the table. Use only visible controls and in-app help. Explain your first choice, then try to achieve the goal without coaching. Ask the GM for rulings when necessary. Before confirming a change say what you expect it to cost. Show the changed character, reload and verify it. When safe, undo and check that you got the original state back. Capture the first surprise before working around it. Stop after two distinct unsuccessful approaches and report what blocked you.

### Keep these notes with the observer

- Supply the character, scenario ID and player challenge. Hide the feature name, action label, expected result and earlier findings. Give later twists only after the earlier choice.
- Use different local test accounts and a temporary database. Give the player only fictional material. Keep exports, credentials, backups, traces and generated screenshots out of Git. Record the build and viewport. A script can prove a state change but cannot establish whether someone can find it unaided.
- Record direct completion, completion with friction, blocked or unattempted. Note manual resolution separately. For each problem capture the shortest steps, expectation, observed text, cost or lost state, workaround and device. Use the [creation severity scale](character-creation-ux.md). Prioritize a wrong saved result over a cosmetic detour.
- Append a dated result to the review. Give fixes named regression checks. Preserve IDs when adding a new card. The catalog test checks the class, ancestry, action, condition and repertoire lists against the scenarios.

| Build and case | Layout | Outcome | Before → after → reload → undo | First detour and proof | Follow-up |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Repeat the automated checks

Use the Node version and Chromium setup from [the README](../README.md). Run from the repository root. Each browser command uses a distinct output directory to preserve earlier field notes.

```sh
npm run check
npm run test:coverage
node tools/audit-actions.mjs
npm run e2e -- --output=test-results/play-ux character-workflows.e2e.ts imperial-sorcerer.e2e.ts
npm run e2e -- --output=test-results/play-fixes imported-spells.e2e.ts spell-targets.e2e.ts table-play.e2e.ts staves.e2e.ts use-action.e2e.ts minions.e2e.ts
npm run e2e -- --output=test-results/play-coverage catalog.e2e.ts rounds.e2e.ts automation.e2e.ts spells.e2e.ts
npm run e2e -- --output=test-results/play-staff play.e2e.ts --grep "Buy, equip, prepare and cast"
```

The normal browser tests import the [fictional build](../tests/imperial-sorcerer.ts). The [condition tests](../tests/condition-workflows.test.ts) use a fresh owner-scoped in-memory store per case. The [scenario checks](../tests/character-workflows.test.ts) run with the regular Node suite.
