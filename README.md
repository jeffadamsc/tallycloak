# Tallycloak

A Pathfinder 2e character builder and state tracker you can run locally or host for a group. Each player has a private roster with any number of independently saved characters. Switch characters from the portrait or **Characters** menu. Each has its own session log, game clock, conditions, resources, inventory, spells, familiar and undo history.

## License

Tallycloak is source-available under the [Tallycloak Community License 1.0](LICENSE.md). You can download, modify and self-host it for free. You can share copies for free under the same terms if you keep the license and notices, credit the original work and identify material changes and unofficial releases.

**Paid games and leagues are welcome.** You can charge for GM sessions, event admission or league membership and let participants use Tallycloak during and between sessions. Access must be incidental to play. Selling copies, charging for software access or managed hosting, and bundling Tallycloak into a paid product or service require a [separate written agreement](LICENSE.md#commercial-offerings), even if you rename or reskin it.

See the [content inventory](docs/content-licenses.md) for Pathfinder material and the [third-party notices](THIRD_PARTY_NOTICES.txt) for bundled libraries. The community license grants no rights to Paizo’s reserved material or trademarks.

## Start on this Mac

Double-click **Start Tallycloak.command**. Leave its Terminal window open during play. Press Control-C there to stop. The launcher selects Homebrew Node 24 when installed, builds the interface and opens [Tallycloak](http://127.0.0.1:4173/).

For a fresh checkout, use Node 24.12+ and npm. On this Mac, `export PATH="/opt/homebrew/opt/node@24/bin:$PATH"` selects the installed LTS version.

```sh
npm ci
npm start
```

Open http://127.0.0.1:4173/ using that exact address. Override the port with `PORT=4180 npm start`. The server accepts only loopback requests with the expected host. Keep the service private. Do not forward the port. Anyone who can read the SQLite database can still read every save.

## Hosted access

Open [Tallycloak](https://tallycloak.jeffadamsc.com/) to play from another device. The hosted service on `lurch` has its own accounts and database. It requires an internet connection. Use character backups to move saves between installations. See [deployment and maintenance](deploy/README.md) for Cloudflare Tunnel, HTTPS, backups and Google sign-in.

## Player accounts

Select **Create account**. Choose a username of 3–40 letters (A–Z), digits, dots, underscores or hyphens and a password of 12–256 characters. Usernames are case-insensitive. Store the password somewhere safe. There is no password recovery service. Password sign-in works offline on local installations.

Use **Settings → Sign out** before another player uses this browser. Signing out ends this browser session across tabs. Sessions expire after seven days. The app remembers the active character separately for each player. Sign in with the same method each time. Password and Google accounts have separate rosters.

**Content packs** are shared across the installation. All players can use and export them. The player who claims an existing roster can install or toggle packs. On a fresh local installation this role goes to the first account. On a fresh hosted installation the server operator grants this role explicitly.

### Upgrading an existing Tallycloak or Wayfinder roster

Stop the old server and back up the entire `.data/` directory before upgrading. For a custom database include its SQLite sidecar files. Run `npm ci` to install the updated dependencies. The first start upgrades the database in place. Keep the backup if you need to return to an older version.

When the server finds unclaimed characters, it prints a **one-time roster claim code** in the terminal. Sign in to the account that should own the entire old roster, enter that code and select **Claim roster**. The code grants access to all existing characters, imports and history. Keep it private. Restarting the server replaces an unused code. Other players can select **Continue without claiming**. The owner can also use **Settings → Claim existing roster** later. Claiming preserves any new characters that account already created.

Use **Start Tallycloak.command** in your existing checkout. Tallycloak opens `.data/wayfinder.sqlite` in place if there is no `.data/tallycloak.sqlite`. If you have both, set `TALLYCLOAK_DB` to choose a database. Existing character backups and content packs still work. The app remembers the active character when you use the same browser and local address.

Existing `WAYFINDER_*` settings still work. A matching `TALLYCLOAK_*` setting takes precedence, including when you set it to an empty string. To update an older SSH checkout, run `git remote set-url origin git@github.com:jeffadamsc/tallycloak.git`.

### Optional Google sign-in

Create a [Google OAuth web application client](https://developers.google.com/identity/protocols/oauth2/web-server#creatingcred) and register `http://127.0.0.1:4173/v1/google/callback` as an authorized redirect URI. Match the port if you changed `PORT`. Set both variables in the server environment before starting it.

```sh
export GOOGLE_CLIENT_ID='your-web-client-id'
export GOOGLE_CLIENT_SECRET='your-web-client-secret'
npm start
```

The **Continue with Google** link appears only when both values are present. Keep the secret out of source control. Google sign-in needs internet access and requests identity and email only. Tallycloak uses the [Google account identifier](https://developers.google.com/identity/openid-connect/openid-connect#obtainuserinfo) to find the same roster if the email changes. Characters stay on the Tallycloak server. Keep Google sign-in configured to retain access to Google accounts.

## Optional campaigns and GM mode

From a character sheet or the first-character screen, choose **Campaigns** to find games you play in and games you run. **GM mode** opens campaign settings. **Encounters** and **Maps** go straight to those tools. Only the account that created a campaign can manage it.

If you run several campaigns, use **Manage campaign** to switch. Your tab remembers the last one you opened. Use **Edit campaign** for the name and starting level, **Campaign settings** for players and invitations, and **Back to characters** to return to a sheet.

**Playing solo?** Open a character and play as usual. **Overview → Activities** tracks that character’s [activities](#campaign-play-and-character-options) without any campaign setup. If you want a named campaign for solo play, create one and choose **Play in this campaign**. You can use your own character immediately with the same account.

1. Choose **GM mode**, then **New campaign** if you already run one. Enter a name and a starting level from 0 to 20, then choose **Create campaign**. Any account can run multiple campaigns and play in others.
2. For group play, choose **Copy link** and share it privately. Everyone needs an account on the same installation. A local `127.0.0.1` link works only on that device. Use a [hosted installation](deploy/README.md) to play across devices.
3. Open the link, sign in or register, review the campaign and choose **Request to join**. The GM sees your account name, which is your email address for Google sign-in.
4. In **GM mode**, choose **Refresh** to see requests, then **Add player** or **Decline**. **Replace link** invalidates the previous link and keeps existing players and requests. **Remove player** disconnects that player’s character and leaves their save intact. Rejoining requires approval again.
5. In **Player mode**, choose **Refresh** to check approval. Choose a character from your roster or use **Build at level** to start a new one. Choose **Save character**, then **Open character** to play. Each campaign has its own selection. You can switch characters or clear the selection.

The starting level applies when selecting a character. You can level up normally afterward. **Edit campaign** changes the name or starting level and keeps existing selections. The GM sees the selected character’s name, class, current level and any text you put in **Backstory for the GM**. Your sheet, history, portrait and other characters remain private. Campaign membership stays on the server and is separate from character backups.

Select **Backstory** beside your character’s name or open **Build → Edit details → Backstory & play notes**. Write a memory, a question for the campaign or a reminder of how you want to play. Each area takes up to 12,000 characters of plain text. Review and confirm your edits.

- **Backstory for the GM** appears in **Players** and **Party** for every campaign where you select this character. Clearing it or switching characters removes it from those views on refresh. This works independently of combat stat sharing.
- **Private backstory** stays on your own sheet. Both areas are omitted from the printed sheet and public display. Full character backups include both, so keep those files private.
- GMs can write **GM story notes** on any NPC or creature, including a quick creation or a named variant. Read them on the saved card or during that creature’s turn. They stay in the GM’s campaign.

### Optional maps

Open **Maps → New map** to paint a scene or choose **Use example** for the Sunken Archive. Choose [**Presets**](docs/maps.md#place-a-building-or-scene) to place a furnished building or scene. Rotate the preview in 90° steps. The entrance goes on the selected layer. The editor connects the floors, adds missing layers and covers buildings with a roof. **Undo** removes the whole placement in one step.

Tap **+** on any edge to grow the map there, or choose **Resize map** for exact dimensions. Use **Expand** for a full-window view. Choose **Object** to browse scenery by setting or search for a prop. Set **Width (tiles)** and **Height (tiles)** for a long table or a large tent. Use **Select** to move scenery. To connect floors, choose **Stairs & links → Up** or **Down** and click once. The editor places a return at the same spot and creates the next layer if needed. The [art library](docs/map-art.md) includes 128 miniatures for player starts, NPCs and creatures. Edits save automatically. Choose **Save map** and **Start map** to explore. Select a point to place a player. In **Encounters**, use **Attach map** to prepare optional player starts, NPCs, creatures, reserves and changes to the scenery. Prepare different shifts at one location or make independent locations from the same design. Players open **View map** in Player mode. Each character sees only their line of sight and a shadow of the places they remember. Use **Pause map** to save positions and continue without the board. Campaigns and encounters work with or without a map.

See the [map guide](docs/maps.md) for doors, discoveries, layers and room changes, and the [map tools comparison](docs/map-tools.md) for the design research.

### Running an encounter

Choose **Encounters → Create encounter**, enter a name and save. **Encounter list** shows every plan and its participants. Use **Create or edit NPCs** to build a creature, or **Add to encounter** to reuse one. Select cards and choose **Group selected** to share an initiative die. Each creature keeps its own modifier and turn.

When a fight breaks out, drag names or groups into **Combatants** or tap them. Choose **Start initiative**, then **Roll NPCs**. You can reach the same controls from **Combat**. Only the participants you picked join the fight. The full lineup stays available for later.

One account can run both sides with its own selected character. You can also use **Party → Add guest** for a paper character without creating a sheet.

1. Check attendance in **Party**. Choose **Deployment** for a late arrival, a starting position or manually entered HP and AC. Enter missing values before resolving damage. Unshared characters start with placeholder values of 1 HP and AC 10.
2. Use **NPCs** to create one opponent or numbered copies. Choose a role and level, or ask for a suggestion based on remaining XP. For a class-based rival, choose **Build with PC rules** and preview the suggested build. Save a template for future use. Adjustments to a template leave existing copies alone.
3. In **Groups**, try **Add North Gate example**. Compare **Silence Bell** with **Raise Bell**. An unsent signal can increase the worst-case estimate. Only a sent signal can bring those reinforcements into combat. Select **Apply participants** to send the result to **Deployment**.
4. In **Deployment**, check the budget for each wave, add hazards or suggested groups and choose **Set initiative**. During combat, use **Groups** to reconsider signals and travel, then apply the new participants and **Confirm reinforcements**. The current initiative order survives the merge.
5. In **Combat**, roll NPCs, accept physical totals and review turns. Use **Pause encounter** to stop mid-turn. Reopen the campaign to resume. The GM can undo up to 20 saved decisions. If a different tab has saved a newer revision, reload the encounter before making more changes.
6. Use **Table** to review the player display. NPCs start hidden. Select an anonymous alias or reveal a name and choose public effects. Use **Open player display in a new tab** for a second screen. The GM log stays private.
7. Choose **Review outcome** and mark the challenges the party overcame. Check XP per character, record treasure and consequences, and update NPCs’ posts and morale. **History** keeps the latest 40 encounters. In a later encounter the same NPCs retain injuries, ongoing effects and spent resources until the GM changes them.

In **Player mode**, choose **Share combat stats** under your selected character to let the GM use current, maximum and temporary HP, defenses, Perception and Speed. You can opt in before opening **View encounter**. Stopping sharing or changing characters ends future updates. Previously recorded encounter values can remain in GM history. Campaign turns and personal-sheet turns advance independently.

Players can submit initiative rolls and decisions through **View encounter**. The GM can acknowledge a proposal with **Mark reviewed** in **Combat**, **History** or **Table**. The GM still rules on the outcome and resolves any action costs. For a sheet roll, enter any extra initiative adjustment once. A physical total already includes it. The GM can send offers for damage, healing, conditions and XP from **Table**. Pending offers appear oldest first. Only the character’s owner can preview and confirm an offer. Undoing a GM decision withdraws related pending offers and flags confirmed changes for the owner to review.

**Challenges** runs independently of initiative. Start a negotiation, research project, chase, infiltration or another campaign activity. Record a result or roll a check, keep discoveries private and review XP when finishing. The GM tracks action costs and character resources separately.

For a companion, create its card in **NPCs**, then choose **Deployment → Minion controller**. Choose a deployed PC or independent NPC as controller and set the bond. Command the companion during the controller’s turn. For a summon, pay the spell cost first and use **After casting**. Sustain it on later turns.

See the [GM encounter guide](docs/gm-encounters.md) for the gate example. The [GM helpers](docs/gm-automation.md) walk through mixed-target spells, feat and creature rules, companion recovery, breath, falls and mixed-level XP. The [GM rules audit](docs/gm-rules-audit.md) lists the rulebook references and remaining table decisions. See the [ability audit](docs/gm-ability-audit.md) for the card inventory and results of the combat checks.

## First session

1. New password and Google accounts start with an empty roster. On **Your first character**, choose **Create character** to open the builder or **Import Pathbuilder 2e JSON** to upload a file or paste an export. You can also restore a Tallycloak backup.
2. Review your choices and select **Confirm & create** to save. For imports, check unknown fields and starting values from your sheet. Cancelling leaves your roster unchanged. To add another character, use **Build → Build character** or **Build → Import JSON**. Earlier saves, including any sample characters, remain available.
3. Use **Overview** to play with current HP, defenses, attributes, conditions and resources. Choose **Build → Edit baseline** for permanent totals. Build also holds character creation, advancement and future plans.
4. Click a resource name to edit its capacity or recovery policy. In **Spells → Add spell**, choose a rank to select its available pool. Check **Prepare one copy** for each daily preparation. Spontaneous casters can share a rank pool. Resolve eligibility and effects at the table.
5. Click the clock for time and recovery. The clock never advances from real time. The app tracks individual timelines. Use **Short Rest** or **Long Rest** when the GM declares a break. Daily preparations are optional.
6. Use **Undo** and **Redo**, or ⌘/Ctrl Z and ⌘/Ctrl Shift Z outside inputs. A new action clears the redo branch. History retains prior events. A stale preview requires refreshing and reviewing again.

## GM grants

In **Build → Add GM grant**, choose **Spell**, **Skill**, **Trait**, **Feat**, **Ability** or **Other**. Pick a suggestion or type a name. For a new Lore skill, include “Lore” in its name. Add notes and an optional HTTPS source link. Select **Review → Confirm**. Grants belong to this character, stay separate from level choices and travel with backups.

For [Eldritch Lance](https://app.demiplane.com/nexus/pathfinder2e/spells/eldritch-lance), you can also start from **Spells → Add GM grant**. Enter the spell name, check the casting attribute with your GM and leave **Limit uses** checked with **Uses per long rest** set to **1**. The spell heightens as a cantrip. Cast it from **Spells** or search **Actions** on Overview. Confirming spends one use even on a miss. It costs no spell slot or Focus Point.

Set a different number for other gifts, or uncheck **Limit uses** for an at-will spell or permanent benefit. **Long Rest** restores spent uses even with a paused clock and no daily preparations. Short rests and daily preparations alone leave the counter unchanged. To change or remove a grant, choose **Build → GM granted → Edit**. Use **Undo** to reverse an accidental use.

Permanent skill grants use the better training rank for checks. Permanent traits appear in character details and feats appear in Actions. For a limited non-spell gift, select **Use** to spend one use and resolve its effect at the table. See the [player rules audit](docs/player-rules-audit.md#gm-grants) for automation limits.

## Character portraits

Open a character and select the camera button beside the portrait or **Settings → Edit portrait**. Choose a PNG, JPEG or WebP file up to 10 MB. Zoom and drag the image to frame it, or focus the preview and use the arrow keys. Select **Save portrait**. Open the same editor to replace or remove it. Selecting the portrait itself still switches characters.

Your browser sends only the circular crop, without the original file or its metadata. Tallycloak stores a private 384 × 384 PNG for that character and shows it in the header, character list and printable sheet. Portrait changes stay separate from gameplay **Undo** and **Redo**. Each character backup includes the portrait that was current when you downloaded it.

## Rest and recovery

Use the buttons in **Overview → Session tools** or **Time & recovery**. Both are GM overrides. Neither moves the clock unless you check **Advance game clock**. Review the proposed changes, confirm once and use **Undo** to reverse the complete rest.

- **Short Rest** represents a ten-minute break. An eligible Remaster focus pool can regain one point through [Refocus](https://2e.aonprd.com/Actions.aspx?ID=2621). Uncheck it if you did something else. Enter any healing approved by the GM. A break alone grants no HP.
- **Long Rest** represents a [full night](https://2e.aonprd.com/Rules.aspx?ID=2443). The default healing is level times Constitution modifier, with a minimum multiplier of 1. [Fast Recovery](https://2e.aonprd.com/Feats.aspx?ID=5148) doubles it. Enter the GM’s total when the modifier is missing or the table uses a different amount. A full night reduces Drained and Doomed and ordinarily removes Fatigued. Select **Slept in armor** for poor rest.
- **Include daily preparations** resets daily pools, eligible focus pools, spent prepared copies and daily item uses. Previous staff charges expire. Leave this unchecked to prepare later from the clock. A declared night allows one preparation even when game time stays still. Short Rest never refreshes daily uses.
- A timed break advances 10 minutes. A timed night advances 8 hours, plus 1 hour for included preparations. The clock drives unrelated timers. Wounded clears after resting at full HP. For an entire day and night use **Actions → Downtime → Long-Term Rest**.

## Campaign play and character options

- **Overview → Activities** starts an activity for a named NPC, chase, research source, infiltration, faction, organization, duel, expedition, vehicle or Victory Point goal. Use **Continue** to resume and review the next roll, cost and change.
- **Overview → Rituals** or **Spells → Rituals** handles learning, casting, assisting and receiving Resurrect. Use the [campaign guide](docs/campaign.md) for participant checks, costs and rulings.
- **Build → Stamina rules** enables the optional Stamina and Resolve pools. Use **Stamina actions** on Overview for recovery, trained assistance, eligible feats and optional stabilization.
- **Craft** under Downtime saves unfinished items and confirmed formulas. Select a saved project to continue with the original result and balance. [Crafting details](docs/downtime.md#crafting)

## Incoming effects and recovery rolls

- Under **Time & recovery**, select **Start session** for the initial Hero Point or **End session** to clear unspent points. These controls work independently of rests.
- Choose **Add condition → Persistent Damage**. Enter a type and dice such as `1d6` or a fixed amount. **Next round** or **Next turn** resolves the damage and a separate flat check for each type. Outside combat, use **Resolve persistent damage**. The [damage guide](docs/damage-and-reactions.md) explains assisted recovery, mixed damage, regeneration, reactions and shield repairs.
- In **Incoming effect**, each [local spell](docs/spell-coverage.md) has a named guide. The [save guide](docs/save-benefits.md) explains degree changes, armor choices and conditional bonuses. Use **Add damage type or dice total** to split a hit before applying defenses.
- For [Disarm, Trip, Shove or Reposition](docs/player-rules-audit.md#maneuvers-and-held-items), use the action name or choose a **Telekinetic Maneuver** spell use. For an incoming Disarm, select the held item. Use **Regrip** or **Pick up** in Overview to spend an action and restore its use. To drop an item voluntarily, select **Release → Item to drop**.
- At 0 HP, review the knockout type. For Remaster characters the sheet tracks Unconscious, Prone, Dying and Wounded. Use the recovery check at turn start or **Heroic Recovery** when eligible. Confirm death, exceptions and initiative with the GM. When stable, choose **Wake at 1 HP** at the GM’s direction. Enter elapsed minutes only if the clock still needs to advance. For [sleep at positive HP](docs/player-rules-audit.md#unconsciousness-and-sleep), use **Wake to noise** when eligible at turn start.
- For a d20 check, **Reroll with 1 Hero Point** keeps the second roll and spends the point in the same confirmation. Check competing fortune effects first. A rest leaves Hero Points alone.
- In **Incoming effect** or **Track an affliction**, search for a poison, disease or curse. [60 profiles](docs/afflictions.md) supply the save, onset, dice and effects. Reopen an entry in **Conditions & effects** for its next roll. For an unknown source, enter the published stages or record the GM’s result against a private DC.
- Use **Track a separate source** when two effects grant the same condition. Their durations remain independent. The largest value applies while both are active. Select an entry to edit its duration or recovery DC. Retch and Escape use the chosen source and remember known DCs. [Spell effects and recovery](docs/spell-coverage.md#persistent-damage) explains damage, recovery and suppression.
- **Target visibility** on Strikes and spell attacks handles concealed and hidden targets. If you rely on vision, Dazzled and Blinded preselect the check. Confirm the target with your GM.
- Type **Fall**, **Falling object** or **Environmental damage** into **Incoming effect** for their specific rules. Resolve any reaction before entering a remaining fall distance.

See the [player rules audit](docs/player-rules-audit.md) for rule sources, test evidence and the remaining manual decisions.

## Optional combat rounds

In **Overview → Actions**, choose how to track combat for the active character. You can also leave both options off.

- **Track rounds** starts round 1. Count your own actions and reactions. Tallycloak shows how many actions you started with and still applies condition restrictions and multiple attack penalties to recorded actions.
- **Start encounter** also counts your remaining actions and reactions and enforces their costs.

Check **Before round** for effects due soon. For example, Frightened 2 normally falls to 1, a one-round effect expires and Prone stays until removed. **Conditions & effects** shows remaining durations and lets you edit each source.

Choose **Next round** (or **Next turn** with action tracking) once per turn of your character. Resolve any prompted saves and persistent damage. If another roll is due, choose the same button again. The review showing the clock change advances time by six seconds when confirmed. **Undo** reverses the last confirmation, including its effect changes. **End encounter** returns to exploration without advancing time.

## Playing from Overview

- Search **Actions** by name or choose a filter. Select **Checks → Arcana** or click **Perception** to see the current modifier and its sources. Enter the d20 face or roll it in the app. Add a DC to see the degree of success. For **Roll dice**, damage and healing, enter a formula such as `2d6 + 1d4 + 3` or a physical total, then select **Roll** to include it in the record.
- In **Conditions & effects**, choose **Add condition**. Blinded and Prone only need a duration. Select **Until removed** if there is no fixed end time. For a numbered condition like Frightened 2, enter 2. Stunned can cost a total number of actions or prevent acting for a duration. Each round on the game clock lasts six seconds.
- Select a weapon. During an encounter the attack bonus already includes the current multiple attack penalty. Enter target AC if known, then roll or type the d20 face. If AC is private, tell the GM your total and select the result. A hit reveals the damage roll. Check **Roll details & adjustments** for the calculation and **Change ammunition** to change the source.
- Use **Actions → Action type → Benefits** to find passive [feat guidance](docs/feat-coverage.md). Search for an ability by name to use it. Review the cost, modifiers, remaining uses and any target instructions before confirming.
- For **Treat Wounds** or **Battle Medicine**, choose yourself or enter the patient’s name to track immunity. Use the same name next time.
- Open **Travel & hazards** for [travel pace, movement, weather and underwater encounters](docs/environment.md).
- Single-shot weapons start loaded. If yours starts empty, choose **Load before firing**. After firing, select **Reload** where the attack buttons were. The [weapon guide](docs/weapons.md) covers action costs, interruptions, barrel counts and magazines.
- **Spells** shows prepared copies and remaining uses. For a spell such as **Fear**, ask the target for the displayed save against your spell DC and record the result. **Equipment** shows carried items, quantities, charges and refill rules. For a healing potion, roll the healing or enter a total and choose **Apply to me** to update HP with the inventory change.
- Under **Equipment**, [choose a consumable](docs/consumables.md) to apply a dose, make a Strike, set a snare or affix a talisman. Look under **Actions** for a later trigger. For antidotes, antiplague and elixirs of life, **Apply to me** starts the [timed save bonus](docs/damage-and-reactions.md#elixirs-and-holy-water). Leave it unchecked when administering a dose to someone else.
- Choose **Incoming effect** and type the name the GM announced. Advancing a round prompts for [recurring saves](docs/spell-coverage.md#follow-up-saves) when a supported effect requires one. The 32 GM Core hazard records include the printed save DC where applicable. Check the trigger and resolve secondary effects separately. **Activities → Vehicle** also has 23 stat blocks.
- Listed incoming spells start at their base rank, or rank 1 for a cantrip. Change the rank if heightened. **Fireball** selects your Reflex modifier. Enter the caster’s DC if known, roll and follow the damage prompt. If the GM keeps the DC private, report your total and select the result. **Fear** suggests conditions based on your Will save. For **Weapon attack**, enter the attacker’s total against your AC or select the GM’s result.
- When **Spell use** appears, choose what happened. For example, change **Heal** to **Undead target** to see the Fortitude save and vitality damage. Use **Custom effect** for an unlisted hazard or spell, **Damage** for an already resolved amount and **Custom action** for a custom cost, resource, check, dice or notes.
- **Review** shows rolls, costs and changes together. **Edit** returns to the inputs. **Confirm** saves the event, and **Undo** reverses it as a unit. Outgoing target effects are recorded in the log. Keep other creatures’ HP and conditions at the table.

Use **Actions → Action type** to find single actions, activities, free actions, exploration and downtime. Choose **Reactions** for triggers. Ready records the action and trigger. Delay pauses the turn until you return. The [action audit](docs/action-audit.md) lists tested rules and manual rulings.

[Downtime](docs/downtime.md) includes Earn Income, Craft, Subsist, Treat Disease and Create Forgery. Find Repair under Exploration or on a damaged item in Inventory. Review the wallet, elapsed time and resulting changes together.

## Building and advancing

Use **Build → Select character** to switch saves and stay on Build. **Build character** opens the guided builder for a new character. **Import JSON** opens the Pathbuilder 2e file and paste options. For a blank sheet, use **Characters → New character → Blank sheet**.

Hover over a **?**, focus it with the keyboard or tap it to see what a choice does. Press **Escape** or tap elsewhere to dismiss the explanation. Open the ancestry and heritage menus to compare lore, boosts and benefits before choosing. Dimmed boosts explain what fixes them in place. Use **Browse** to check why an unavailable feat is locked.

Choose a class, ancestry and background from 29 classes, 22 ancestries and 64 backgrounds. Start at [level 0](docs/campaign.md#level-0-commoners-and-apprentices) to play a commoner or apprentice. On the Overview tab, use **Resources** for the active character’s [class actions](docs/single-character-audit.md#class-actions-and-equipment). Review the suggested boosts, skills and feats. Select a highlighted boost to move it within its column. Use **Starting level** to generate a plan, then open each level to override its suggestions. Select suggested gear or buy individual lots. At higher starting levels choose a budget and select permanent items by level. Wands and scrolls prompt for spells.

Choose daily spells and spellbook entries in **Review build**. You can return to **Edit** without losing compatible spell choices. When you change classes during creation, check retained gear, remaining funds, skills and any warnings before confirming.

**Build → Edit build** revisits guided choices while keeping your current class, ancestry and level. Selecting **Edit** on a level opens it directly. Review any later levels flagged by the change. Build shows the six modifiers, pending boosts and baseline checks. Selecting a check opens a roll with current effects included.

**Build → Edit details → Roleplay** lets you mark an optional alignment. Pick one of nine prompts or enter your own wording. Select the same prompt again to clear it. After review and confirmation, click the label beside your class to edit it. The label stays on your private sheet, even when sharing combat stats. GMs can mark their own cards under **NPCs → NPC alignment**. Neither choice changes rolls, traits or available actions.

**Build → Edit details** records languages, senses, personal details, formulas and special abilities. Clear an override to restore its suggestion. **Overview → Roll initiative** starts with Perception and can use a different skill. Select **Show all** at the top of a long resource list for the full set.

For **Dual Class**, add the second class under **Character**, check both paths and agree on the second key boost with your GM. Review spell selections for each class separately. Use **Browse** to search long menus and inspect unavailable feats. **Rules & feats** offers Free Archetype, Ancestry Paragon, Gradual Attribute Boosts, Proficiency without Level, Automatic Bonus Progression and Mythic. Review access and exceptions with the GM.

To retrain, open **Build → Edit build**, change one feat, chosen skill or class feature at its original level, and select **Downtime retraining**. Enter days and an optional instructor fee in copper. Review and confirm. Undo reverses the training, payment and elapsed time together.

**Build → Plan ahead** stores future levels separately from the live sheet. Edit any saved level. **Level up** uses the next choice after review. Use **Character sheet** to view the full sheet and print or save a PDF through your system’s print dialog.

Review spell suggestions by rank before creating or leveling a caster. Wizard curriculum slots, daily preparations and additional spells learned by a Wizard, Magus or Witch have separate rows. Change individual entries or leave slots open. **Spells → Choose spells** fills remaining class choices. Select a rank pool for additional sources such as a curriculum or dedication. **Spellbook → Record spell** stores a known spell without preparing a copy. Select **Prepare** to assign it. Use **Signature** on supported spontaneous casters to change the cast rank. For a reviewed import with one recognized spontaneous class source, leveling updates standard slot capacities and offers new spells. If you have multiple sources for that class or custom capacities, check each pool separately. When adding a ranked spell, select its cost or explicitly confirm at-will casting.

Ranged Strikes offer carried ammunition. Choose **Track separately** for special ammunition. Use **Inventory** to equip a staff, prepare it and choose a spell. You can also prepare one while refreshing daily resources. For an unlisted staff, choose **Manage item → Track item charges** and agree on spells and charges with your GM. Custom items under **Other** are reusable. Mark single-use items as **Consumables**. Expended wands offer an overcharge check. Record a successful repair after resolving it at the table.

**Companions** tracks animal and construct companions, eidolons, custom companions and familiars. **Overview → Add condition** accepts custom modifiers with targets, types, signed amounts and a duration. A zero duration lasts until removed.

**Reference** searches the local catalog. Spell entries show their starting rolls and defenses. Feats show action costs or passive benefits, and equipment entries list supported uses and dice. Filter by **Trait** to check effects such as Incapacitation, or search a creature type for suggested Recall Knowledge skills. Look up a skill to see its key attribute and examples of actions, or select a class kit for its shopping list. Companion upgrades, familiars, deity choices, domains, wizard theses, witch lessons, languages and GM Core effects have source links. Filter by source, category and level or rank, then use **Next** to see further matches. Apply a condition directly from a result. **Settings → Content packs** adds [original or authorized local options](docs/content-packs.md). Complete additional gear, spells, class exceptions and resources from your source. Check the [automation limits](docs/rules-coverage.md) before relying on a build.

On **Spells**, each rank shows how many casts remain for that source. A Bard with three shared rank 1 slots can cast Fear once and Soothe twice. A prepared Wizard spends one prepared copy of the chosen spell. Cantrips and Focus Points have separate sections. Searching keeps the entire rank’s count visible. See the [spell slot rules](https://roll20.net/compendium/pf2/Spell%20Slots).

If you imported a character or filled out a blank sheet, **Build → Review current level** records the starting point for future level-ups in Tallycloak. Review also enables skill checks and casting DCs in Overview. You can keep managing levels in Pathbuilder and confirm the profile here for play. If you defer review, supply missing totals at the table. Check your current modifiers, partial boosts, skills and feats against the original sheet. Confirming preserves the current level, HP, defenses and spent resources. The form checks limits as you edit. Verify special grants and past feat prerequisites with your GM.

**XP** records awards or corrections. **Level up** spends 1,000 XP or records a GM milestone. Check the class link and the changes to HP, proficiencies and resources before confirming. Review manual exceptions and record them in the level notes. Choose a skill on the Build tab to roll it.

## Shopping and inventory

- Open **Inventory → Shop**. Filter by price affordability, category or level. Choose an item and expand **Customize gear** where available for material grades and runes. Select a price per lot, then review the cart. **Add item** supports custom purchases and loot.
- **Adjust coins** tracks platinum, gold, silver and copper. Spending makes change automatically. Exchange keeps the same total value. Set balance replaces the wallet.
- Select an item to edit value, Bulk, location or notes, split a stack, invest equipped gear, or buy a rune upgrade. Set its location to **Storage** to exclude its Bulk. **Sell** previews payment or lets you discard an item. **Use** spends one expendable unit. A recognized equipped weapon adds its attacks to Overview. Use **Overview → Equipment** for guided activations. Resolve unlisted effects at the table.
- To pack an item, open it and choose a container under **Container or location**. Review the capacity and Bulk on Inventory. A single item can track charges and optional daily refills. Wands track their own daily use.
- Switch from **Characters**. Portraits, wallets, gear, XP and history stay with the selected character. Switching sheets leaves your [campaign selections](#optional-campaigns-and-gm-mode) intact.

## Import and recovery

**Review import → Check against** compares supported fields with the active sheet without making changes. Estimates are marked. See the [adapter and comparison guide](docs/import-format.md).

An updated export can create a separate save or update the active non-sample character’s confirmed baseline. **Compare with …** retains current equipment, pools, spells, effects and the original export. Reconcile resource capacities manually. See [adapter coverage](docs/import-format.md).

**Build → Download backup** saves the active character’s portrait, private import and complete history. Choose **Build → Restore from backup** to review a Tallycloak backup, then **Restore copy** to add it as a separate character. The original stays intact. Both options are also available in **Settings**.

Keep backups private. Export local content separately in **Content packs**. If your save is very large, back up the database instead. The restore request limit is 64 MiB including JSON encoding.

To back up the whole roster, stop the server and copy the entire `.data/` directory, including SQLite sidecar files. To recover, stop the server, move the current directory aside and copy the saved directory back. The default database is `.data/tallycloak.sqlite`. Set `TALLYCLOAK_DB` to use another local database.

## Rules lookup and gameplay testing

Open **Ask about rules** in Reference, Assistant or Campaigns. Results include citations and an edition filter. Use `npm run rules:ask -- "Who wins an initiative tie?"` for the same lookup at the terminal. The [rules library guide](docs/rules-lookup.md) covers the optional private import, agent commands, local model summaries and measured gaps.

The [gameplay testing guide](docs/gameplay-testing.md) covers the original Driftbell session and **The Salt Ledger**, a four-encounter chapter for three level 3 characters. It explains seat assignments, private roleplay prompts, browser controls, evidence by scene and cleanup. Follow the [GM guide](docs/gm-automation.md#checking-the-table-during-play) for late stat sharing, initiative proposals and corrected XP.

## Optional assistant

The sheet and local reference search work offline. Source links require a connection. The model is optional. For local natural-language proposals, run Ollama on 127.0.0.1 port 11434 with an installed tool-capable local model. Start Tallycloak with `TALLYCLOAK_MODEL=your-installed-model npm start`. Omit this variable to disable the adapter.

**Send to model** sends the prompt, active character’s confirmed stats, HP, game time, mode, effects, resources and spells to that endpoint. Use a locally running model you trust. The adapter accepts a single structured routing call. It supports summaries, reference lookup and proposed HP, condition, pool, time, refocus and cast actions. Every mutation requires review. A model response never commits a change. Unsupported requests may need direct controls.

## Development

Continue the player automation work from the [rulebook handoff](docs/rulebook-handoff.md). It lists outstanding mechanics, verification gaps and commands for rebuilding the detailed review queue.

The [core book comparison](docs/core-index.md) lists source counts, name matches and exceptions. The [chapter audit](docs/player-rules-audit.md) separates automation from prompts and table rulings. Use `npm run rules:gaps` for the itemized [rules review queue](docs/rules-gaps.md). It writes `test-results/rules-review.json` and a readable `test-results/rules-review.md` with tables of affliction outcomes, manual spell defaults, consumables, shared actions, feature prompts, weapon loading, feat guidance and granted actions. The JSON also lists spell costs, variants, default formulas and individual source status. The [chapter audit](docs/player-rules-audit.md) separates installed content checks from missing options and player-facing GM rules.

| Command                                           | Purpose                                                                                                                                                                                                        |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run dev`                                     | Watch frontend and server source. Refresh the browser after changes.                                                                                                                                           |
| `npm run build`                                   | Bundle the UI and local artwork into `dist/` and copy the license and third-party notices.                                                                                                                     |
| `npm run check`                                   | Strict TypeScript and Prettier checks.                                                                                                                                                                         |
| `npm run format`                                  | Apply Prettier.                                                                                                                                                                                                |
| `npm test`                                        | Run domain, importer, SQLite, HTTP handler and fake-provider tests.                                                                                                                                            |
| `npm run test:coverage`                           | Run the Node suite with API and package coverage. CI checks minimums of 97% lines, 90% branches and 94% functions.                                                                                             |
| `node tools/audit-actions.mjs`                    | Check timing and resources for shared actions, class progression, feats, conditions, prepared and spontaneous casting, cantrips and item use.                                                                  |
| `node tools/audit-player-rules.mjs`               | Reproduce the [single-character audit](docs/single-character-audit.md) on generated builds. Review feat suggestions, spells without guides and sample sheet values in `test-results/player-rules-review.json`. |
| `npm run coverage`                                | Check catalog paging, starting attributes, builds through level 20, equipment and spell defaults in memory.                                                                                                    |
| `npm run compare -- backup.json pathbuilder.json` | Read two local files and list supported field differences.                                                                                                                                                     |
| `npm run test:ui`                                 | Test the built React bundle against isolated in-memory rosters using jsdom.                                                                                                                                    |
| `node tools/audit-gm-rules.mjs`                   | Check generated NPCs, opening actions, party budgets and XP with synthetic encounters.                                                                                                                         |
| `node tools/audit-gm-abilities.mjs`               | Replay every listed action on the [audited GM cards](docs/gm-ability-audit.md). Add `--list` for a tab-separated ability inventory.                                                                            |
| `node tools/probe-gm-combat.mjs`                  | Compare expected and observed results for specific GM combat decisions. A mismatch prints `review` and fails the check.                                                                                        |
| `npm run e2e`                                     | Run Chromium at desktop and phone viewport sizes against an in-memory server on port 4182.                                                                                                                     |
| `npm run e2e:coverage`                            | After the full browser run, check all declared tabs and dialogs in both viewports and report mapped UI line coverage.                                                                                          |

### Running Chromium

For a desktop terminal, install the pinned browser with `npx playwright install --only-shell chromium`. Run `npm run e2e` for both sizes or `npm run e2e -- --project=phone` for the phone layout.

Some macOS shells cannot reach the launchd session. If `launchctl managername` fails, Chromium can exit at `MachPortRendezvousServer` with error 141 before opening a page. The test runner automatically uses local Docker in this case. Start Docker Desktop and pull the [official Playwright image](https://playwright.dev/docs/docker) matching the installed package once.

```sh
docker pull "mcr.microsoft.com/playwright:v$(node -p "require('playwright/package.json').version")-noble"
npm run e2e
```

The container has no external network or live character database access. It writes screenshots and failure traces to `test-results/docker/results/`. Set `TALLYCLOAK_E2E_RUNTIME=native` or `TALLYCLOAK_E2E_RUNTIME=docker` to select a runtime. Selecting a browser channel with `TALLYCLOAK_TEST_BROWSER` defaults to native execution.

The [catalog workflows](tests/catalog.e2e.ts) exercise the timing filters, condition-specific fields and incoming defenses for every local entry in those groups. They check what the interface displays for each choice. The play, spell, feat, downtime and environment workflows test outcomes, persistence and undo.

Run `npm run e2e:coverage -- test-results/docker/results` to read only Docker reports. The default report folder is `test-results`. Rebuild and rerun the full browser suite if the bundle changes. Use `reload(page)` from `tests/browser.ts` in workflows that refresh a sheet. It saves Chromium’s counters before the old document is discarded and merges them with the counters for the new page. The report rejects mismatched bundle hashes and exits unsuccessfully if a declared page or panel was missed. It includes a per-file count of lines reached in the production web bundle based on Chromium execution ranges and the local source map. Each line counts once when any mapped code ran. Use `TALLYCLOAK_MISSING=rest.tsx npm run e2e:coverage` to list uncovered mappings for a particular component. Use `TALLYCLOAK_MISSING=all npm run e2e:coverage -- test-results/docker/results` for a line-by-line report across all components in the Docker run. A visited screen or executed line can still contain untested behavior.

### DOM tests

The optional DOM suite needs jsdom. Install it outside the workspace with the following commands. These tests exercise controls and API calls. Playwright checks browser layout, keyboard and pointer behavior separately.

```sh
ui_deps=$(mktemp -d)
npm install --prefix "$ui_deps" --ignore-scripts --no-save jsdom@20.0.3
NODE_PATH="$ui_deps/node_modules" npm run test:ui
```

See the [implementation plan](docs/superpowers/plans/2026-12-20-solo.md), [architecture decisions](docs/decisions/001-local-play.md), [automation limits](docs/rules-coverage.md), [source inventory](docs/content-licenses.md) and [artwork prompts](docs/artwork.md).
