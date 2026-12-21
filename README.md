# Wayfinder

A local Pathfinder 2e character builder and state tracker for one player with any number of independently saved characters. Switch characters from the portrait or **Characters** menu. Each has its own session log, game clock, conditions, resources, inventory, spells, familiar and undo history.

## Start on this Mac

Double-click **Start Wayfinder.command**. Leave its Terminal window open during play. Press Control-C there to stop. The launcher selects Homebrew Node 24 when installed, builds the interface and opens [Wayfinder](http://127.0.0.1:4173/).

For a fresh checkout, use Node 24.12+ and npm. On this Mac, `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"` selects the installed LTS version.

```sh
npm ci
npm start
```

Open http://127.0.0.1:4173/ using that exact address. Override the port with `PORT=4180 npm start`. The server accepts only loopback requests with the expected host. Anyone using that local account can access every save. Keep the service private. Do not forward the port.

## First session

1. Select **Characters → New character → Build character** to start at levels 1–20. Choose **Blank sheet** to enter existing totals or **Characters → Import JSON** for a Pathbuilder file or pasted export. Mira Ashfall is a level 5 sample with an editable history. Earlier example saves remain available.
2. Review any unknown fields and enter confirmed totals from your sheet. Choose starting values or explicitly select full HP and resources. Each new import gets a separate save.
3. Use **Overview** to play with current HP, defenses, attributes, conditions and resources. Choose **Build → Edit baseline** for permanent totals. Build also holds character creation, advancement and future plans.
4. Click a resource name to edit its capacity or recovery policy. In **Spells → Add spell**, choose a rank to select its available pool. Check **Prepare one copy** for each daily preparation. Spontaneous casters can share a rank pool. Resolve eligibility and effects at the table.
5. Click the clock for time and recovery. The clock never advances from real time. The app tracks individual timelines. Rest and daily preparations are separate actions.
6. Use **Undo** and **Redo**, or ⌘/Ctrl Z and ⌘/Ctrl Shift Z outside inputs. A new action clears the redo branch. History retains prior events. A stale preview requires refreshing and reviewing again.

## Playing from Overview

- Search **Actions** by name or choose a filter. Select **Checks → Arcana** or click **Perception** to see the current modifier and its sources. Enter the d20 face or roll it in the app. Add a DC to see the degree of success. For **Roll dice**, damage and healing, enter a formula such as `2d6 + 1d4 + 3` or a physical total, then select **Roll** to include it in the record.
- Use **Start encounter** to track actions, reactions and successive attacks. **Next turn** advances six game seconds, refreshes the turn and updates timed effects. **End encounter** returns to exploration. You can use the same tools without turn tracking.
- Select a weapon. During an encounter the attack bonus already includes the current multiple attack penalty. Enter target AC if known, then roll or type the d20 face. If AC is private, tell the GM your total and select the result. A hit reveals the damage roll. Check **Roll details & adjustments** for the calculation and **Change ammunition** to change the source.
- **Spells** shows prepared copies and remaining uses. For a spell such as **Fear**, ask the target for the displayed save against your spell DC and record the result. **Equipment** shows carried items, quantities, charges and refill rules. For a healing potion, roll the healing or enter a total and choose **Apply to me** to update HP with the inventory change.
- Choose **Incoming effect** and type the name the GM announced. Listed spells start at their base rank, or rank 1 for a cantrip. Change the rank if heightened. **Fireball** selects your Reflex modifier. Enter the caster’s DC if known, roll and follow the damage prompt. If the GM keeps the DC private, report your total and select the result. **Fear** suggests conditions based on your Will save. For **Weapon attack**, enter the attacker’s total against your AC or select the GM’s result.
- When **Spell use** appears, choose what happened. For example, change **Heal** to **Undead target** to see the Fortitude save and vitality damage. Use **Custom effect** for an unlisted hazard or spell, **Damage** for an already resolved amount and **Custom action** for a custom cost, resource, check, dice or notes.
- **Review** shows rolls, costs and changes together. **Edit** returns to the inputs. **Confirm** saves the event, and **Undo** reverses it as a unit. Outgoing target effects are recorded in the log. Keep other creatures’ HP and conditions at the table.

Use **Actions → Action type** to find single actions, activities, free actions, exploration and downtime. Choose **Reactions** for triggers. Ready records the action and trigger. Delay pauses the turn until you return. The [action audit](docs/action-audit.md) lists tested rules and manual rulings.

## Building and advancing

Choose a class, ancestry and background from 29 classes, 16 ancestries and 55 backgrounds. Review the suggested boosts, skills and feats. Select a highlighted boost to move it within its column. Use **Starting level** to generate a plan, then open each level to override its suggestions. Select suggested gear or buy individual lots. At higher starting levels choose a budget and select permanent items by level. Wands and scrolls prompt for spells.

Review the sheet and confirm creation. **Build → Edit build** revisits guided choices while keeping your current class, ancestry and level. Selecting **Edit** on a level opens it directly. Review any later levels flagged by the change. Build shows the six modifiers, pending boosts and baseline checks. Selecting a check opens a roll with current effects included.

**Build → Edit details** records languages, senses, personal details, formulas and special abilities. Clear an override to restore its suggestion. **Overview → Roll initiative** starts with Perception and can use a different skill. Select **Show all** at the top of a long resource list for the full set.

For **Dual Class**, add the second class under **Character**, check both paths and agree on the second key boost with your GM. Review spell selections for each class separately. Use **Browse** to search long menus and inspect unavailable feats. **Rules & feats** offers Free Archetype, Ancestry Paragon, Gradual Attribute Boosts, Proficiency without Level, Automatic Bonus Progression and Mythic. Review access and exceptions with the GM.

To retrain, open **Build → Edit build**, change one feat, chosen skill or class feature at its original level, and select **Downtime retraining**. Enter days and an optional instructor fee in copper. Review and confirm. Undo reverses the training, payment and elapsed time together.

**Build → Plan ahead** stores future levels separately from the live sheet. Edit any saved level. **Level up** uses the next choice after review. Use **Character sheet** to view the full sheet and print or save a PDF through your system’s print dialog.

Review spell suggestions by rank before creating or leveling a caster. Wizard curriculum slots, daily preparations and additional spells learned by a Wizard, Magus or Witch have separate rows. Change individual entries or leave slots open. **Spells → Choose spells** fills remaining class choices. Select a rank pool for additional sources such as a curriculum or dedication. **Spellbook → Record spell** stores a known spell without preparing a copy. Select **Prepare** to assign it. Use **Signature** on supported spontaneous casters to change the cast rank.

Ranged Strikes offer carried ammunition. Choose **Track separately** for special ammunition. Use **Inventory** to equip a staff, prepare it and choose a spell. You can also prepare one while refreshing daily resources. Expended wands offer an overcharge check. Record a successful repair after resolving it at the table.

**Companions** tracks animal and construct companions, eidolons, custom companions and familiars. **Overview → Add condition** accepts custom modifiers with targets, types, signed amounts and a duration. A zero duration lasts until removed.

**Reference** searches the local catalog. Filter by source, category and level or rank, then use **Next** to see further matches. Apply a condition directly from a result. **Settings → Content packs** adds [original or authorized local options](docs/content-packs.md). Complete additional gear, spells, class exceptions and resources from your source. Check the [automation limits](docs/rules-coverage.md) before relying on a build.

For an existing character, select **Build → Set up leveling** and verify current modifiers, partial boosts, skills and feats. **XP** records awards or corrections. **Level up** spends 1,000 XP or records a GM milestone. Check the class link and the changes to HP, proficiencies and resources before confirming. Review manual exceptions and record them in the level notes. Choose a skill on the Build tab to roll it.

## Shopping and inventory

- Open **Inventory → Shop**. Filter by price affordability, category or level. Choose an item and expand **Customize gear** where available for material grades and runes. Select a price per lot, then review the cart. **Add item** supports custom purchases and loot.
- **Adjust coins** tracks platinum, gold, silver and copper. Spending makes change automatically. Exchange keeps the same total value. Set balance replaces the wallet.
- Select an item to edit value, Bulk, location or notes, split a stack, invest equipped gear, or buy a rune upgrade. Set its location to **Storage** to exclude its Bulk. **Sell** previews payment or lets you discard an item. **Use** spends one expendable unit. A recognized equipped weapon adds its attacks to Overview. Use **Overview → Equipment** for guided activations. Resolve unlisted effects at the table.
- To pack an item, open it and choose a container under **Container or location**. Review the capacity and Bulk on Inventory. A single item can track charges and optional daily refills. Wands track their own daily use.
- Switch from **Characters**. Wallets, gear, XP and history stay with the selected character. Accounts and shared campaign views are [deferred](docs/roadmap.md).

## Import and recovery

**Review import → Check against** compares supported fields with the active sheet without making changes. Estimates are marked. See the [adapter and comparison guide](docs/import-format.md).

An updated export can create a separate save or update the active non-sample character’s confirmed baseline. **Compare with …** retains current equipment, pools, spells, effects and the original export. Reconcile resource capacities manually. See [adapter coverage](docs/import-format.md).

**Settings → Download character backup** includes one save’s private import and complete event stream. Export local content separately in **Content packs**. **Restore backup** validates the file and creates a new copy. Keep backups private. If your save is very large, back up the database instead. The restore request limit is 64 MiB including JSON encoding.

To back up the whole roster, stop the server and copy the entire `.data/` directory, including SQLite sidecar files. To recover, stop the server, move the current directory aside and copy the saved directory back. The default database is `.data/wayfinder.sqlite`. Set `WAYFINDER_DB` to use another local database.

## Optional assistant

The sheet and local reference search work offline. Source links require a connection. No account or model is required. For local natural-language proposals, run Ollama on 127.0.0.1 port 11434 with an installed tool-capable local model. Start Wayfinder with `WAYFINDER_MODEL=your-installed-model npm start`. Omit this variable to disable the adapter.

**Send to model** sends the prompt, active character’s confirmed stats, HP, game time, mode, effects, resources and spells to that endpoint. Use a locally running model you trust. The adapter accepts a single structured routing call. It supports summaries, reference lookup and proposed HP, condition, pool, time, refocus and cast actions. Every mutation requires review. A model response never commits a change. Unsupported requests may need direct controls.

## Development

| Command | Purpose |
| --- | --- |
| `npm run dev` | Watch frontend and server source. Refresh the browser after changes. |
| `npm run build` | Bundle the UI and local artwork into `dist/`. |
| `npm run check` | Strict TypeScript and Prettier checks. |
| `npm run format` | Apply Prettier. |
| `npm test` | Run domain, importer, SQLite, HTTP handler and fake-provider tests. |
| `node tools/audit-actions.mjs` | Check action timing, class progressions, feats, conditions, spell routing and item use. |
| `npm run coverage` | Check catalog paging, starting attributes, builds through level 20, equipment and spell defaults in memory. |
| `npm run compare -- backup.json pathbuilder.json` | Read two local files and list supported field differences. |
| `npm run test:ui` | Test the built React bundle against isolated in-memory rosters using jsdom. |
| `npm run e2e` | Run Chromium at desktop and phone viewport sizes against an in-memory server on port 4182. |

### Running Chromium

For a desktop terminal, install the pinned browser with `npx playwright install --only-shell chromium`. Run `npm run e2e` for both sizes or `npm run e2e -- --project=phone` for the phone layout.

Some macOS shells cannot reach the launchd session. If `launchctl managername` fails, Chromium can exit at `MachPortRendezvousServer` with error 141 before opening a page. The test runner automatically uses local Docker in this case. Start Docker Desktop and pull the [official Playwright image](https://playwright.dev/docs/docker) matching the installed package once.

```sh
docker pull "mcr.microsoft.com/playwright:v$(node -p "require('playwright/package.json').version")-noble"
npm run e2e
```

The container has no external network or live character database access. It writes screenshots and failure traces to `test-results/docker/results/`. Set `WAYFINDER_E2E_RUNTIME=native` or `WAYFINDER_E2E_RUNTIME=docker` to select a runtime. Selecting a browser channel with `WAYFINDER_TEST_BROWSER` defaults to native execution.

### DOM tests

The optional DOM suite needs jsdom. Install it outside the workspace with the following commands. These tests exercise controls and API calls. Playwright checks browser layout, keyboard and pointer behavior separately.

```sh
ui_deps=$(mktemp -d)
npm install --prefix "$ui_deps" --ignore-scripts --no-save jsdom@20.0.3
NODE_PATH="$ui_deps/node_modules" npm run test:ui
```

See the [implementation plan](docs/superpowers/plans/2026-12-20-solo.md), [architecture decisions](docs/decisions/001-local-play.md), [automation limits](docs/rules-coverage.md), [source inventory](docs/content-licenses.md) and [artwork prompts](docs/artwork.md).
