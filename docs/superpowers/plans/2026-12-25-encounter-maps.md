# Optional Encounter Maps Implementation Plan

> **For agentic workers** — Use the required `superpowers:subagent-driven-development` or `superpowers:executing-plans` skill to implement this plan task by task. Steps use checkboxes (`- [ ]`) for tracking.

**Goal** — Let a GM stage encounters on optional new or shared maps, change shifts, deploy reserves and run one fight while preserving the consequences of play.

**Architecture** — SQLite stores named locations, one current location per campaign and private, versioned setups for named encounter plans. The domain previews a transition against a copy of the live location. The server rechecks and commits it once, and React reuses the board, roster and combat controls.

**Tech stack** — Node 24.12+, TypeScript, SQLite, Zod, React, Node test runner and Playwright.

**Spec** — [Optional maps for encounters](../specs/2026-12-25-encounter-maps-design.md). Read the bank example and acceptance checks alongside this plan.

## Global Constraints

- Keep **No map** the default. Preserve standalone exploration, mapless fights and private preparation. Opening an editor never activates a plan.
- Use the web `api` helper. Check campaign ownership and all referenced records server-side. Derive player access from the current selection.
- Send each seat only its `mapView`. Keep the projector on `playerDisplay`. Never put card IDs, waiting figures, GM checks, other seats' observations or unseen changes in either projection.
- Apply explicit changes once per new occurrence. Resume, retry, combat undo and plan edits never replay setup or rewind exploration. Map actions never mutate sheets.
- Keep the 1 MiB design, 100 live figures, 500 combatants and 3 MiB GM snapshot limits. Keep instance payloads outside GM snapshots.
- Use temporary databases, simulated accounts and both browser sizes. Leave scheduling, lighting, patrol simulation and automatic combat triggers out.

## Review Focus

1. A player returns to an identical room after switching locations. They recover their own memory and their old action stamp fails (tasks 1–2).
2. A copied look reuses a door ID. An order affects only the requested layer and look, and a prior search cannot reveal a newly hidden secret (task 4).
3. One guard has conflicting orders across shifts. A single complete assignment governs them even if the original shift leaves (task 5).
4. The GM loses confirmation, the party changes the vault, then the GM retries. The vault stays as the party left it (task 6).
5. Two plans have hazards with the same local ID. Awards and undo affect the right hazard once, even after switching maps (task 10).

---

## File structure and sequence

| Responsibility                           | Main files                                                                                          | Tasks |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------- | ----- |
| Current location, saves and observations | `apps/api/map-instances.ts`, `apps/api/maps.ts`, `apps/web/maps.tsx`                                | 1–2   |
| Encounter setup and private revisions    | `packages/domain/encounter-map.ts`, `apps/api/encounter-maps.ts`                                    | 3     |
| Environmental changes and participants   | `packages/domain/map-environment.ts`, `packages/domain/map-transition.ts`                           | 4–5   |
| Preview, confirmation and reserves       | `apps/api/map-transitions.ts`, `apps/web/map-transition.tsx`                                        | 6–7   |
| Placement, editing and legacy import     | `apps/web/encounter-map.tsx`, `apps/web/map-editor.tsx`, `apps/api/map-legacy.ts`                   | 7–8   |
| Initiative, reinforcements and outcomes  | `packages/domain/location-combat.ts`, `apps/web/combat-staging.tsx`, `packages/domain/aftermath.ts` | 9–10  |

Use one sequence because the editor replacement needs the new play path, and combat needs the same participant identities. Keep existing saves playable at every step. Within each task use the listed test command before and after implementation. Each commit step means stage only that task's paths, run `git diff --cached --check`, then commit with the given subject. Leave unrelated files out.

### Task 1 — Preserve live maps and observations

**Files** — Create `apps/api/map-instances.ts` and `tests/map-instances.test.ts`. Modify `apps/api/maps.ts` and `packages/domain/maps.ts`.

**Interfaces** — Keep `setupMaps(store: Store): void` and `campaignMap(store: Store, value: unknown)`. Export `MapInstance = { id: string, name: string, revision: number, paused: boolean, run: MapRun }` from the domain and `readLocation(store: Store, campaign: string, instance: string): MapInstance` from the new module.

- [ ] In **“Upgrade a paused archive twice”**, seed the old tables in a temporary file using the restart case in `tests/maps.test.ts`. Include a linked NPC, a standalone figure, a search and a shadow. Reopen twice. Assert `assert.equal(locations.length, 1)`, `assert.deepEqual(restored.run, oldRun)`, `assert.equal(restored.paused, true)` and `assert.deepEqual(resumed.view, oldView)`. A campaign with a null run stays empty.
- [ ] Run `node --test tests/map-instances.test.ts tests/maps.test.ts`. Expect the missing location storage to fail.
- [ ] Implement `migrateLocations(store: Store): void` in `map-instances.ts` under one `Store.write`. Create campaign-scoped instances, a current-instance pointer with a monotonic visit revision and observations keyed by instance and seat. Keep layer memory inside each observation. Copy the old revision, pause state, run and matching memory, rotate nonces and mark migration complete atomically. Preserve the source records for recovery. Keep the existing design library independent.
- [ ] Route existing start, pause, resume, order, view, play and finish through the new storage in `maps.ts`. Target the current instance only. Preserve the GM response fields and existing conflict behavior. Scope all reads and writes by campaign.
- [ ] Rerun the task command. Expect all persistence and access tests to pass.
- [ ] Commit `Preserve live maps as campaign locations`.

### Task 2 — Choose a location and explore without an encounter

**Files** — Modify `apps/api/{map-schema,map-instances,maps}.ts`, `packages/domain/{maps,map-play}.ts`, `apps/web/{maps,map-play}.tsx`, `tests/{map-instances,maps}.test.ts` and `tests/maps.e2e.ts`.

**Interfaces** — Extend `MapLibrary` with `locations: Pick<MapInstance, "id" | "name" | "revision" | "paused">[]`, `current?: string` and `visit: number`. Add GM operations `createInstance(map, revision, name)`, `inspectInstance(instance)` and `showInstance(instance, revision, visit)` to `mapRequest` as objects with `action` and campaign `id`. Creation and inspection return a `MapInstance`. Showing returns `MapLibrary`. Add `placePlayer(seat, to: MapPosition)` to `MapOrder`. Reuse the existing `view` and `play` protocol.

- [ ] In **“Two branches, one party”**, create A and B from one design. Inspect B privately, switch A → B → A, then change character. Check `assert.equal(b.view?.tiles["7,4"], undefined)`, `assert.deepEqual(back.view, a.view)`, `assert.throws(() => play(a.stamp, search), /changed/)` and `assert.equal(reselected.view, null)`. Verify foreign inspection fails and editing or deleting the design leaves both branches intact.
- [ ] Run `node --test tests/map-instances.test.ts` and `npm run e2e -- tests/maps.e2e.ts` with a new **“Place a player without an encounter”** case expecting `await expect(page.getByRole("button", {name:"Show location"})).toBeVisible()`. Expect missing controls and operations.
- [ ] Snapshot the selected design revision on create. Make inspection private. On show, check both visit and location revisions, change the pointer, renew seat nonces and observe only the newly presented location. Require matching instance, visit and revision on current-board GM mutations. Update callers and test requests together. Keep the player stamp dependent on seat, access nonce and visible view. Retire previous seats even in parked instances.
- [ ] Put the location picker in `GmMaps` even when no board is open. Add direct party placement in `GmMapPlay`. Reuse `MapBoard` and server-derived party names. Keep one figure per current seat. Allow leaving the board without deleting the location. Invalidate pending polls and selections on switch.
- [ ] Rerun both commands. Expect separate remembered tiles, stale-action rejection and successful standalone play on both viewports.
- [ ] Commit `Switch between persistent campaign locations`.

### Task 3 — Save private placements with the encounter plan

**Files** — Create `packages/domain/encounter-map.ts`, `apps/api/encounter-maps.ts` and `tests/encounter-map.test.ts`. Modify `packages/domain/{gm-session,encounter-book}.ts`, `apps/api/{gm-session,maps,map-schema}.ts` and `tests/encounter-book.test.ts`.

**Interfaces** — Export Zod schemas and inferred types `Placement = { id: string, kind: "seat" | "guest" | "npc" | "entry", participant?: string, at?: MapPosition, alias?: string, art?: MapMiniature, creature?: boolean }` and `EncounterSetup = { instance: string, placements: Placement[], changes: EnvironmentChange[] }`. Use `z.array(z.never())` for the empty changes array until task 4 supplies the union. Add optional `mapSetupId` to `encounterSchema`. Expose `readSetup(store: Store, campaign: string, plan: string): EncounterSetup | null` through a GM-only `maps` read. Add `saveSetup` to `gm-session` with plan ID, GM revision, setup or null and `reserveEdits: { participant: string, reserve: boolean }[]`, returning `GmSession`.

- [ ] In **“Copy a night shift”**, test `assert.deepEqual(copySetup, originalSetup)`, `assert.equal(freshSetup, null)` and `assert.deepEqual(afterUndo, originalSetup)`. Move the copy and switch plans. Check the source stays put, an unassigned entry works, and a foreign instance, duplicate NPC, unselected seat and stale save fail. Include a mapless legacy draft.
- [ ] Run `node --test tests/encounter-map.test.ts tests/encounter-book.test.ts tests/gm-session.test.ts`. Expect setup persistence to fail.
- [ ] Store immutable setup records outside `gm_sessions`. Resolve references through the campaign and named plan. Share immutable data on copy and issue a new ID on edit. Explicitly clear missing references in `activate` when switching plans. Preserve undo references. Reject arbitrary IDs on ordinary session saves. Use the existing GM write transaction. Keep ordinary mapless GM saves independent of instance tables.
- [ ] Validate current seats, guests and included campaign individuals against the server roster, plus layer, finite coordinates, art and unique identities. Only unassigned party entries lack an identity. Use roster `Slot.reserve` for planned reserves. Allow an omitted point. Save changes to reservation and placement together. Removing a placement leaves its roster slot. Recheck stale assignments at activation.
- [ ] Rerun the task command. Expect passing copy, detach, undo, isolation and validation tests.
- [ ] Commit `Store optional encounter placements with private plans`.

### Task 4 — Apply selected environmental changes

**Files** — Create `packages/domain/map-environment.ts` and `tests/map-environment.test.ts`. Modify `packages/domain/{encounter-map,maps,map-play}.ts` and `apps/api/encounter-maps.ts`.

**Interfaces** — Define `EnvironmentChange` in `encounter-map.ts` as a discriminated union. Every change has `id, layer, look`. A `look` operation selects that appearance. An `object` operation adds an object ID and explicit optional `open, locked, armed, discovery` values. Discovery is public, mystery or hidden with the existing search fields for the latter two. Export `changeEnvironment(run: MapRun, changes: EnvironmentChange[]): MapRun` from `map-environment.ts`.

- [ ] In **“Close the night entrance only”**, reuse an object ID across two looks. Check `assert.equal(night.locked, true)`, `assert.deepEqual(day, beforeDay)`, `assert.equal(vault.locked, false)` and `assert.throws(() => directMap(next, oldReveal), /discovery|successful/)`. Compare the original to its clone. Check a hidden armed trap is absent from `mapView` and a visible one has no `armed` property.
- [ ] Run `node --test tests/map-environment.test.ts tests/map-play.test.ts`. Expect the new import to fail.
- [ ] Parse and apply changes to a clone. Resolve looks first, then the unique object anchor within the layer and look. Reject missing targets, duplicate writes, invalid fields and open locked doors. Leave omitted state untouched. Use `occupiedTiles` for footprint validation and `layerTiles` for passage. Keep trap state GM-only. Invalidate prior reveal matches for just the changed discovery without removing rolled results or seat memory.
- [ ] Rerun the command. Expect both suites to pass, including a skipped change and invalid change batch.
- [ ] Commit `Apply encounter changes to selected scenery`.

### Task 5 — Preview overlapping shifts and reserves

**Files** — Create `packages/domain/map-transition.ts`, `tests/map-transition.test.ts` and `tests/bank-fixture.ts`. Modify `packages/domain/{maps,map-play}.ts` and `apps/api/map-instances.ts`.

**Interfaces** — Extend `MapInstance` with `occurrences: Occurrence[]` defaulting to empty. An `Occurrence` snapshots its ID, plan ID, status (active, suspended or completed), setup, assignments, remaining reserves and last positions. Snapshot the full deployment slots, hazard definitions and engagement rules. Keep seat IDs only for player bindings and never snapshot private player data. Prepared plans have no occurrence. Export `previewTransition(location: MapInstance, state: GmState, party: PartyMember[], setup: EncounterSetup, command: Transition): Preview` from `map-transition.ts`. `Transition` selects a plan and one of `start | resume | suspend | complete | deploy | withdraw`, plus applicable replacements, skipped changes, held arrivals, chosen assignments, destinations and party arrival mode. `Preview` has `changes: { id: string, before: string, after: string }[]`, `issues: { id: string, message: string, choices: string[] }[]` and `next?: MapInstance`. Unresolved choices omit `next`.

- [ ] Build the spec's bank using `blankMap`, `createEncounter`, `createNpc` and `planSlot`. In **“One guard, two assignments”** check `assert.equal(conflict.next, undefined)`, `assert.equal(figures.filter(t => t.npc === guard).length, 1)` and `assert.deepEqual(afterParty, beforeParty)`. Exercise controller or allegiance conflicts, changing the governing shift, a dead guard, an obstructed start, a guest and a late selection.
- [ ] In **“Resume versus a new shift”** check `assert.equal(resumedVault.locked, false)`, `assert.equal(restartedEntrance.locked, true)` and `assert.equal(heist.reserves.length, 1)` after two of three thieves deploy, one at a stored point and one manually. Assert preview leaves its inputs unchanged.
- [ ] Run `node --test tests/map-transition.test.ts tests/map-play.test.ts`. Expect missing preview support.
- [ ] Implement the pure transition. Only fresh starts call `changeEnvironment` with accepted instructions. Replacement suspends selected occurrences. Require confirmation to retire an older suspended occurrence. Resume uses its saved assignments, remaining reserves and positions. Keep deployed figures in `run.plan.tokens` and planned entries outside that list. On suspension capture current positions from the live figures, including GM moves. Use stable token IDs for movement and search history. Add a private guest reference for visible paper characters without granting seat access.
- [ ] Merge by individual, retaining active assignments for shared figures. Require a whole assignment choice on conflicts, separate from **Keep position** or **Move to new post**. Recheck availability, controllers, signals, party bindings and passage after look changes. Flag stranded figures. Preserve party positions on overlap. Require explicit **Use entry points** on return. Keep current combatants until their combat departure is resolved. No automatic relocation, initiative changes or resurrection.
- [ ] Rerun the command. Expect both suites to pass, including suspension of the last shift and preservation of an unrelated shift.
- [ ] Commit `Preview encounter arrivals and departures together`.

### Task 6 — Confirm a transition exactly once

**Files** — Create `apps/api/map-transitions.ts` and `tests/map-transitions.test.ts`. Modify `apps/api/{map-schema,maps,map-instances,gm-session}.ts`.

**Interfaces** — Extend `maps` with `previewTransition` and `confirmTransition`. Use `{ id, instance, command, requestId, gmRevision, instanceRevision, visit }` plus `action`. Return `Omit<Preview, "next">` with a review token binding the exact proposed changes and current selections. Confirmation supplies that token and returns `{ requestId: string, revision: number }`. Reload the location after acknowledgment.

- [ ] In **“Retry after players open the vault”** simulate a lost response. Check `assert.deepEqual(retry, receipt)`, `assert.equal(afterRetry.revision, afterOpen.revision)` and `assert.equal(vault.locked, false)`. Require `409` for a reused key with a different command or a stale preview, `403` for another account. Test a seat switch without a GM revision change. Verify no intermediate observations, partial placements or changed sheets on rejection.
- [ ] Run `node --test tests/map-transitions.test.ts tests/maps.test.ts`. Expect the operations to be unavailable.
- [ ] In the existing `campaignMap` transaction authorize the GM first. On confirmation check a campaign-scoped receipt before stale checks. For a new request reload the GM state, party, location and setup, validate all revisions and selections and recompute task 5's preview. Use the frozen setup for existing occurrences. Bind generated IDs to the request for deterministic retry. Reject changed or unresolved previews.
- [ ] Write the new location, revision and receipt together. Observe only the final visible state for current seats. Protect referenced instances from destructive finish. Block plan deletion or detachment that would orphan an active or suspended occurrence. Guard ordinary GM saves and undo too. Route managed figure deployment through this path. Reject legacy orders that bypass roster requirements. Keep legacy live orders available for migrated figures. Use task 5's combat guard for current fighters even before multi-plan staging ships.
- [ ] Rerun the command. Expect passing retry, rollback, stale state and authorization cases.
- [ ] Commit `Confirm map transitions once per GM decision`.

### Task 7 — Prepare and activate encounters on the board

**Files** — Create `apps/web/encounter-map.tsx`, `apps/web/map-transition.tsx`, `apps/web/encounter-map.css` and `tests/encounter-map.e2e.ts`. Modify `apps/web/{gm-console,encounter-book,encounter-roster,maps,map-board,map-play}.tsx`.

**Interfaces** — Mount `EncounterMap` with `{ id: string, session: GmSession, onSaved: (session: GmSession) => void }` beside the roster. Use `TransitionPanel` with `{ id: string, instance: string, plan: string, onConfirmed: () => void }` from encounter setup and GM play. Use the server actions from tasks 2, 3 and 6.

- [ ] In **“Business hours to midnight”** follow the spec table with separate GM and player contexts using `tests/browser.ts`. Assert `await expect(playerMap.getByText("Thief 3")).toHaveCount(0)` and `await expect(gmPanel.getByText("Vault · unlocked")).toBeVisible()` after a reload and a fresh morning. Verify mapless mode, private inspection, tap and drag, a hidden trap, a changed look, an unseen door and stale preview recovery. Inspect player responses for private IDs and reserve names.
- [ ] Run `npm run e2e -- tests/encounter-map.e2e.ts`. Expect **Attach map** to be missing.
- [ ] Offer **No map**, **New instance** and **Existing instance**. Use `MapBoard`, layer selection, miniature catalogue, roster cards and assigned or empty party starts. Support clearing, dragging, tap-to-place, aliases and an optional reserve point. Save environmental instructions separately from the design. Editing has no effect on the live board.
- [ ] Show all active shifts independently of which plan is open. Provide **Activate**, **Suspend**, **Resume** and **Complete** for eligible plans. Preview additions and replacements, differences between conflicting assignments, current and proposed object values, skips and arrival choices. Distinguish **Resume** from starting again. Reuse the same request ID after a lost response, discard stale previews and refresh on confirmation. Expose **Deploy** and **Withdraw** on the GM board without starting initiative.
- [ ] Rerun the command. Expect both viewports to pass. Capture setup, preview and private player views for review.
- [ ] Commit `Prepare and run encounters from the map board`.

### Task 8 — Retire editor spawns without losing older figures

**Files** — Create `apps/api/map-legacy.ts` and `tests/map-legacy.test.ts`. Modify `apps/api/{maps,map-schema,encounter-maps}.ts`, `apps/web/{maps,map-editor,map-editor-fields,encounter-map}.tsx`, `apps/web/{map-autosave,map-editor-tools}.ts`, `tests/{maps,map-editor}.test.ts`, `tests/{maps,map-editor,map-selection,map-npcs,map-autosave}.e2e.ts`, `docs/maps.md`, `docs/map-art.md`, `README.md` and `AGENTS.md`. Retire `apps/web/map-npcs.tsx` and its CSS after moving artwork selection into setup.

**Interfaces** — Add `splitLegacy(plan: MapPlan): { design: MapPlan, placements: MapToken[] }` and `validateDesign(value: unknown): MapPlan`. Keep `validateMap` for legacy and live data. New designs always have `tokens: []`. Add a private **Import placements** choice to task 3's setup save with source design ID, original revision and per-figure mapping or omission.

- [ ] Seed a pre-upgrade design and tab backup with starts, a missing card, an alias and a standalone reserve. In **“Recover the old cast”**, check `assert.deepEqual(design.tokens, [])`, `assert.deepEqual(placements, original.tokens)`, `assert.deepEqual(recovered, original)` and `await expect(button("Spawn")).toHaveCount(0)` inside the editor. Verify explicit mapping to distinct roster individuals, cancellation and repeat import without duplication.
- [ ] Run `node --test tests/map-legacy.test.ts tests/map-editor.test.ts tests/maps.test.ts` and `npm run e2e -- tests/map-npcs.e2e.ts tests/map-autosave.e2e.ts`. Expect old figures still in new designs.
- [ ] Preserve the full source under campaign, design and revision before first conversion. Give a recovered draft its own recovery ID so two tabs at the same revision cannot overwrite each other. Resolve the legacy ground floor before extracting starts. Recover scoped session drafts before autosave and keep the original until server acknowledgment. Offer the original layout as an instance for import so later resizing cannot shift old placements. Review current selections, public art, reserve flags and missing links. Require a link or explicit omission for standalone figures. Never infer identity by name.
- [ ] Remove figure authoring, token erasure, NPC fetching and card creation from the editor. Send only validated scenery on save and autosave. Preserve autosave conflict recovery. Keep live rendering and legacy movement. Update the Sunken Archive example and walkthrough to put players at the entrance during play and introduce the Archivist and sentinel via encounter setup.
- [ ] Port editor placement assertions to setup and legacy tests. Preserve scenery selection, resizing, undo, paired stairs, multi-tile art and autosave assertions. Update the guides and repository instructions for optional attachments and independent exploration.
- [ ] Rerun both commands plus `npm run e2e -- tests/maps.e2e.ts tests/map-editor.e2e.ts tests/map-selection.e2e.ts tests/map-stairs.e2e.ts tests/map-paint.e2e.ts`. Expect all desktop and phone runs to pass.
- [ ] Commit `Move saved figure placement out of map designs`.

### Task 9 — Stage one fight from several active plans

**Files** — Create `packages/domain/location-combat.ts` and `tests/location-combat.test.ts`. Modify `packages/domain/{gm-session,combat-staging,encounter-plan,map-transition}.ts`, `apps/api/{gm-session,map-transitions}.ts`, `apps/web/{gm-console,combat-staging,gm-groups}.tsx` and `tests/gm-console.e2e.ts`.

**Interfaces** — Export `locationRoster(state: GmState, location: MapInstance, party: PartyMember[], level: number): ReturnType<typeof combatRoster>` and `stageLocation(state: GmState, location: MapInstance, party: PartyMember[], level: number, selected: string[]): GmState`. Accept a GM-only `stageLocation` session operation with instance ID, instance revision, GM revision and selected IDs. Save optional `battleSource` alongside `battle` with initiating plan, location and a mapping from fight IDs to source plans and participant IDs. Keep geometry out of this record. Release tasks 9 and 10 together so new fights always have matching award and alias handling.

- [ ] In **“The guards interrupt the heist”**, select one guard and one thief. Check `assert.deepEqual(next.slots, before.slots)`, `assert.deepEqual(next.savedEncounters, before.savedEncounters)`, `assert.equal(next.battle?.objective, before.scene.objective)` and `assert.deepEqual(reinforced.battle?.order, currentOrder)` before insertion. Cover one shared guard, a linked minion, an unsent signal, a late arrival, a civilian and an uninvolved reserve.
- [ ] Run `node --test tests/location-combat.test.ts tests/combat-staging.test.ts tests/north-gate.test.ts`. Expect the location roster import to fail.
- [ ] Build a temporary roster from the initiating plan and active assignments in that instance. Apply the chosen assignment once per individual. Keep original NPC, guest and seat IDs. Scope group, signal, shared-roll, exclusive and hazard identities by source plan. Use stable fight IDs within existing length limits. Keep initiative selections independent of sight and deployment. Preserve the initiating plan's objective, level and budget rules.
- [ ] Use `combatPlan` and `beginStagedCombat` for a subset and the existing reinforcement merge for later additions. Carry over committed turns, signals, controllers, conditions and dice. Revalidate membership, source and revisions on the server before saving. Reject forged or changed battle sources in ordinary saves. Exclude unavailable NPCs and retired seats even when their assignments were frozen. Pin reinforcement choices to the original location even when another map is shown. Guard the last assignment of a current combatant until departure is resolved.
- [ ] Wire the encounter list, Combat and Deployment paths to the same selection logic. Preserve the original path without an attached active location. Add **“Changing location keeps the same fight”** in the GM browser test with `await expect(page.getByRole("button", {name:"Resume combat"})).toBeVisible()` after returning to the list.
- [ ] Rerun the command and `npm run e2e -- tests/gm-console.e2e.ts`. Expect unchanged turn order and no destination recruits.
- [ ] Commit `Stage combat across active encounters at one location`.

### Task 10 — Preserve aliases, awards and independent undo

**Files** — Modify `packages/domain/{location-combat,aftermath,participation}.ts`, `apps/web/{aftermath,participation}.tsx`, `tests/{location-combat,aftermath,participation}.test.ts`, `tests/encounter-map.e2e.ts`, `docs/gm-automation.md`, `docs/gm-ability-audit.md` and `docs/gm-rules-audit.md`.

**Interfaces** — Use task 9's `battleSource`. Add `hazardSource(state: GmState, fighter: string): { plan: string, hazard: string } | undefined` in `location-combat.ts`. Retain the public signatures of `reviewEncounter`, `finishEncounter`, `playerDisplay` and `mapView`.

- [ ] In **“Two vault alarms”**, give both plans hazard ID `alarm`. Resolve only the second. Check `assert.equal(day.credited, undefined)`, `assert.equal(night.credited, true)`, `assert.equal(repeated.cost, 0)` and `assert.deepEqual(afterUndo.run, afterMove.run)`. Include cancel, reload and a different displayed location.
- [ ] In **“A visible guard has a hidden turn”**, check `assert.deepEqual(hidden.battle?.order, [])`, `assert.equal(anonymous.battle?.order[0].name, "Porter")` and `assert.deepEqual(viewAfter, viewBefore)`. Verify a real name only after explicit reveal. Repeat the complete bank flow in the browser and check history appears once.
- [ ] Run `node --test tests/location-combat.test.ts tests/aftermath.test.ts tests/participation.test.ts`. Expect an incorrect credit or alias.
- [ ] Resolve credited flags through the source plan in both preview and finish. Update only participating NPC history and resolved hazards. Clear battle metadata on finish or cancellation. Keep map state outside combat undo. Seed anonymous combat aliases from public disguises, retain hidden defaults and require explicit naming. Keep both player projections independent.
- [ ] Rerun the command and `npm run e2e -- tests/encounter-map.e2e.ts`. Expect the bank, award and disclosure assertions to pass.
- [ ] Run `node tools/audit-gm-rules.mjs`, `node tools/audit-gm-abilities.mjs` and `node tools/probe-gm-combat.mjs`. Review results and update the GM guides with any changed automation boundaries.
- [ ] Run the final checks below. Commit `Keep encounter outcomes and public identities tied to their sources` when all checks pass.

## Final checks

Run from the repository root with Node 24.12+ and dependencies installed using `npm ci`. Use the isolated test runtimes in `README.md`. Each command must exit successfully. Review coverage against the configured thresholds and keep generated reports out of Git.

- [ ] `node --test tests/maps.test.ts tests/map-play.test.ts tests/map-editor.test.ts tests/north-gate.test.ts`
- [ ] `npm run e2e -- tests/maps.e2e.ts tests/map-editor.e2e.ts tests/map-selection.e2e.ts tests/map-npcs.e2e.ts tests/map-stairs.e2e.ts tests/map-paint.e2e.ts tests/map-autosave.e2e.ts tests/encounter-map.e2e.ts tests/gm-console.e2e.ts`
- [ ] `npm run check` and `npm run test:coverage`
- [ ] `npm run test:ui`, `npm run e2e` and `npm run e2e:coverage`
- [ ] `node tools/audit-actions.mjs`, `npm run rules:gaps`, `node tools/audit-player-rules.mjs` and `npm run coverage`. Record any remaining player-rule exceptions in `docs/player-rules-audit.md`.
