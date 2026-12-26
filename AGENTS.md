# Repository Guidelines

Tallycloak is a local and self-hosted Pathfinder 2e player character builder and state tracker. Keep this guide current as the project changes.

Each signed-in player owns a private roster. Derive the player from the server session and use the owner-scoped `Store` for all character operations, including previews and retries. The empty owner is reserved for unclaimed legacy saves. Content packs are shared and only the pack manager may change them.

New accounts start empty. Keep sign-in and roster reads free of automatic character creation. Tests that need a populated sheet can restore a backup from `tests/roster-fixture.ts`.

Campaigns are optional. Keep solo play and each character’s campaign activities independent of membership. GM mode is a view available to every account. Check campaign ownership on the server for each management change. An invite requests membership. A GM can also play in their own campaign. Only active players may select their own characters at the starting level. Keep membership outside character snapshots. Share the selected character’s name, class and level with the GM by default. Only the optional `story.shared` field may accompany this summary. Keep `story.private` owner-only and both fields out of public displays, printed sheets and encounter snapshots. Keep NPC story notes on private GM cards. Additional combat stats require the owner's opt-in for that specific selection.

Keep unfinished builds in the owner’s revision-checked draft. Create a character and clear its confirmed draft in one transaction. Keep domain grants and starting equipment previews consistent with the finished sheet.

Keep [campaign chat](docs/campaign-chat.md) scoped to the active selection and its witnessed lines. Only the GM directs scenes or reads GM continuity. Keep check receipts private to the roller and GM, with secret dice visible only to the GM. Send only temporary typing activity to present seats. Keep drafts local. Route a player's whole-table cue through the GM once. Deduplicate posts and agent replies across retries. Commit any accompanying map order and GM reply together. Test with `node --test tests/campaign-room.test.ts` and `npm run e2e -- tests/campaign-room.e2e.ts`. Use fake replies and isolated accounts.

Keep [campaign maps](docs/maps.md) optional and independent of encounters and sheets. Authorize each GM operation and scope player actions to the current selection. Send only the server's `mapView` to that seat. Keep observations per seat and layer, with no live figures or unseen changes in remembered tiles. Keep campaign card IDs private. Save map designs independently of live sessions. Keep autosave retries revision-checked and temporary drafts scoped to the GM and campaign. Use the [art catalogues](docs/map-art.md) for miniatures and scenery. Save multi-tile objects once at the upper left. Use `occupiedTiles` for edits and `layerTiles` for rendering and play. Keep exterior defaults out of saved tiles. Use directional scenery views for rotation and clip each player's observations to the tiles they have seen. Keep [building and scene presets](packages/domain/map-presets.ts) editable as ordinary tiles and links. Keep multi-tile anchors at the upper left and stair landings aligned through rotation. Only fill gaps or voids when adding a roof or underground cover. Growing an edge must preserve every layer, look and link. Check every affected floor before placing the preset in one undo step. Test map changes with `node --test tests/maps.test.ts tests/map-play.test.ts tests/map-editor.test.ts` and `npm run e2e -- tests/maps.e2e.ts tests/map-editor.e2e.ts tests/map-selection.e2e.ts tests/map-npcs.e2e.ts tests/map-stairs.e2e.ts tests/map-paint.e2e.ts tests/map-autosave.e2e.ts`.

Keep new map designs free of figures. Preserve older placements for private GM import. Scope live play, occurrences and seat memory to a location. Preview and confirm encounter changes against both revisions. Keep starts, reserves, public appearances and scenery instructions with each optional encounter setup.

Keep named encounter plans private to the campaign GM. Reuse the campaign NPC library and keep scene, roster assignments and deployment settings with each plan. Starting initiative with a subset must preserve the rest of the plan.

Keep encounters optional. Authorize GM reads and changes on the server and reject stale revisions. Use opaque encounter seats tied to the current character selection. Build public responses through `playerDisplay` and keep hidden combatants, reserves, private effects, tactics, DCs and GM rolls out of player responses. Match an accepted initiative receipt to the owner's reviewed message for the same seat and battle. Keep the receipt out of the public display. Never change a player’s sheet through a GM save or undo. Apply sheet offers only after owner preview and confirmation. Keep encounter time separate from individual turns. Run the [North Gate tests](tests/north-gate.test.ts) when changing engagement, initiative or combat.

Keep [one-off GM rulings](docs/gm-rulings.md) private and reversible. Preserve rolled dice, resource costs and owner confirmation. Keep campaign challenges and their log private to the GM. Reuse project rules without spending a private character’s resources. Run `node tools/audit-gm-rules.mjs` for GM rules changes and update the [GM audit](docs/gm-rules-audit.md) when automation boundaries change.

Generate NPCs built with PC rules in memory and save only the editable GM card. Keep shared spell, dice and environment rules in the domain or content packages. Persist rolls and pending decisions before effects resolve. Verify [GM helpers](docs/gm-automation.md) across reloads and keep geometry and ability eligibility under GM control.

For GM card and combat changes, run `node tools/audit-gm-abilities.mjs` and `node tools/probe-gm-combat.mjs`. Keep the [ability audit](docs/gm-ability-audit.md) and GM helpers current when automation changes.

Keep GM grants in the character snapshot, separate from advancement choices. Use `playSpells(state)` for casting so GM spells share the same indices across the UI and engine. Limited grants refresh on full-night recovery independently of daily preparations.

Keep portraits in owner-scoped storage outside gameplay snapshots. The browser crops the image locally. Uploads and character backups use fixed-size RGBA pixels, and the server encodes the PNG.

Use the web `api` helper for authenticated changes. It sends `X-Tallycloak-Player` so the server can reject stale tabs after an account switch. Keep test servers on temporary or in-memory databases and use simulated Google responses in tests.

Keep the server bound to loopback. Hosted mode requires an explicit HTTPS `TALLYCLOAK_PUBLIC_ORIGIN` and a trusted local proxy. See `deploy/README.md` for the Cloudflare Tunnel on `lurch` and the read-only release check. Keep the hosted volume, local saves, OAuth secrets and tunnel credentials separate from release files.

Keep rules lookup independent of sheet state and the GM’s private session. The UI, CLI and gameplay agents share `packages/ai/rules.ts`. Keep source snapshots and generated libraries under ignored `.data/`, separate from release files. See [rules lookup](docs/rules-lookup.md) for the offline parser tests and citation benchmark. Use the [gameplay testing guide](docs/gameplay-testing.md) for isolated multi-agent runs and cleanup. Use the [Rill runbook and role prompts](docs/rill-playtest-method.md) for human-led games.

Keep alignment optional and descriptive. Preserve custom character text and keep NPC prompts private to the GM. Gameplay agents get assignments from their seat briefs, never from another player's sheet. Have players use both Backstory fields and the GM use shared hooks and private NPC story notes. Keep private text out of chat. Only explicitly chosen public labels may name situational adjustments in shared rolls. Keep free-text sources private. Record usability, rules, bug and controller observations separately by scene.

## Project Structure

Keep React UI in `apps/web`, HTTP handlers in `apps/api`, rules and state transitions in `packages/domain`, and the built-in catalog in `packages/content`. Shared configuration lives at the root. Use `docs/` for audits, `tools/` for build and verification scripts, and `tests/` for automated checks. Keep live rosters, imported backups, build outputs and generated reports out of Git.

## Build, Test, and Local Development

Use Node 24.12+ and `npm ci` from the root. Run `npm start` for the local app and `npm run build` for the browser bundle. See `README.md` for the macOS launcher, isolated DOM prerequisites and Chromium runtimes. Keep commands documented and verify setup changes in a clean checkout.

Run `git diff --cached --check` before committing to catch whitespace errors and conflict markers in staged changes.

## Coding Style and Naming

Use the language’s standard indentation and naming conventions. Commit any shared formatter or linter configuration alongside the code it applies to. For Markdown, use descriptive headings and backticks around commands and paths.

## Testing

Follow the test runner’s discovery rules. Mirror source module names in test filenames so contributors can locate related tests. Include a regression test for each bug fix. Run `npm run check` and `npm run test:coverage` for TypeScript, formatting and Node checks. Use `npm run test:ui`, `npm run e2e` and `npm run e2e:coverage` for browser changes. For rules work, run `node tools/audit-actions.mjs`, `npm run rules:gaps`, `node tools/audit-player-rules.mjs` and `npm run coverage`. Document remaining exceptions in the player audit. The package scripts and CI workflow specify coverage thresholds.

## Commits and Pull Requests

Use short, imperative commit subjects such as `Add local setup instructions`. In each pull request, explain the change, link relevant issues, and list the checks you ran. Include screenshots for visible interface changes.
