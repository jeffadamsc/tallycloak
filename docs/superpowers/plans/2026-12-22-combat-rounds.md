# Optional combat rounds implementation plan

**Goal** — Let one player see what changes each round while counting their own actions at the table.

**Architecture** — Keep one encounter per character in the existing TypeScript state. Use the existing Zod commands, clock, review and SQLite history. React renders the active round and the effects due at its boundary.

## Design and constraints

Offer **Track rounds** beside **Start encounter**. Both begin at round 1 without spending time. Each confirmed advance represents six seconds, including a round spent under Time Shield. Ending returns to exploration and leaves ordinary timed effects on the character. Keep the full action budget in the existing encounter option. A second independent clock could advance effects twice. A shared initiative order is outside the scope of this single-character tracker.

## Review focus

- Old saves must retain their existing action limits.
- Time Shield can skip a turn while a round passes.
- Indefinite effects and separate sources must keep their own lifetimes.
- Saves and damage may need separate reviews before advancing.
- Cancellation, undo, reload and ending must agree with the character's clock.

## Domain

- [x] Exercise manual actions, timing, conditions and persistence in `tests/turn.test.ts`. Run `node --test tests/turn.test.ts` before and after the change.
- [x] In `packages/domain/model.ts`, `turn.ts` and `engine.ts`, add the optional tracking choice and use the existing `nextTurn` transition for both modes. Preserve automatic attack penalties and condition restrictions.

## Player controls

- [x] Add desktop and phone cases in `tests/rounds.e2e.ts` and run `npm run e2e -- tests/rounds.e2e.ts` before and after implementation.
- [x] Update the Overview turn bar, effect countdowns and action guidance in `apps/web`. Show the current round, upcoming changes and prompts. Reuse the existing save and damage forms.
- [x] Document controls in `README.md` and limits in `docs/player-rules-audit.md`. Verify with the Node, browser and rules checks in `AGENTS.md`.
