# Repository Guidelines

Tallycloak is a local and self-hosted Pathfinder 2e player character builder and state tracker. Keep this guide current as the project changes.

Each signed-in player owns a private roster. Derive the player from the server session and use the owner-scoped `Store` for all character operations, including previews and retries. The empty owner is reserved for unclaimed legacy saves. Content packs are shared and only the pack manager may change them.

New accounts start empty. Keep sign-in and roster reads free of automatic character creation. Tests that need a populated sheet can restore a backup from `tests/roster-fixture.ts`.

Keep GM grants in the character snapshot, separate from advancement choices. Use `playSpells(state)` for casting so GM spells share the same indices across the UI and engine. Limited grants refresh on full-night recovery independently of daily preparations.

Keep portraits in owner-scoped storage outside gameplay snapshots. The browser crops the image locally. Uploads and character backups use fixed-size RGBA pixels, and the server encodes the PNG.

Use the web `api` helper for authenticated changes. It sends `X-Tallycloak-Player` so the server can reject stale tabs after an account switch. Keep test servers on temporary or in-memory databases and use simulated Google responses in tests.

Keep the server bound to loopback. Hosted mode requires an explicit HTTPS `TALLYCLOAK_PUBLIC_ORIGIN` and a trusted local proxy. See `deploy/README.md` for the Cloudflare Tunnel on `lurch` and the read-only release check. Keep the hosted volume, local saves, OAuth secrets and tunnel credentials separate from release files.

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
