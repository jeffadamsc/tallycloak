# Optional campaign maps

Use a map for a single room, a whole adventure or only those scenes where positioning matters. Campaign membership, the encounter console, initiative, sheet actions, the projector and the GM's combat log all work without one. Starting a map requires no active encounter. Starting or ending combat leaves the map alone.

## Try the Sunken Archive

1. Open **Maps** from the character sheet, first-character screen or any GM campaign. Check the campaign name, then choose **New map → Use example**. Save and choose **Start map**. Click column 3, row 5 in the hall and choose **Place** for a selected character. Do the same for other party members on nearby tiles.
2. As GM, open **Request a map check** with column 3, row 5 selected. Pick the first character, leave Perception and the 10-foot radius selected and choose **Request check**. In **Player mode**, select **View map** next to that character and choose **Roll Perception**. The GM can review the result under **Search rolls**, reveal the silver inscription on success and **Send ruling**. Selecting column 4, row 5 then shows the revealed clue.
3. Turn on **Center on tile** and move to column 4, row 5. Select the door one tile east and open it. Close it again to see the room behind it in shadow. The warden statue is remembered, but a moving NPC is never drawn from memory.
4. As GM, change **Room look** to **Illusion broken**. Each look has its own door states and discoveries. Open the door in this look. Move through it to column 6, row 5, step south one row and move east to column 14, row 6. Select the stairs one row north. Both ends are connected.
5. To introduce the Archivist and a sentinel, create two campaign NPCs and include them in a named encounter. Choose **Attach map** and select the running Archive. Place the Archivist in the hall. Select the sentinel, choose **Hold in reserve** and give it a post in the flooded vault. Choose **Save map setup**, **Activate**, **Preview changes** and **Confirm changes**. Deploy the sentinel when the party reaches the vault. Players see only figures in sight.

## Return to a location

A design saves scenery. **New location** makes an independent copy with its own doors, discoveries, figures and player memories. Choose **Show location** to return to an existing copy. **Pause map** keeps everything in place while the group plays without a board.

For a narrated visit, click a point and open **Add a visible NPC**. Choose a public name and miniature. **Add NPC here** places a figure without attaching a private campaign card. Use **Map token** to select that figure, then **Place here**, **Withdraw** or **Spawn**. Withdrawing the figure hides it from all players. Its last position stays with the GM.

When the story moves from the garden to the cellar, choose the cellar under **Campaign locations** and **Show location**. Place any arriving heroes who have no position there. An automated GM can supply an entry point with a location change. This places unassigned heroes together and preserves existing positions. A player waiting for a token sees a message until the GM places it. If the scene needs no board, **Pause map** tells players to follow the narration and **Resume map** restores the scene.

For a bank that changes shifts, prepare Day and Night as separate named encounters. Attach both to the same location. Select a roster member and click the board or drag their name to their post. Assign individual starts or choose **Add party entry** for a point you can assign on arrival. A reserve can wait without a post until you select a point during play. Add only the scenery changes that should happen at the start of this shift.

Activate Day when the party arrives. On a later visit, activate Night and select Day for replacement. The preview shows who will leave, who will arrive and any changes to the rooms. Resolve shared assignments and blocked positions before confirming. A door unlocked during Day stays unlocked unless Night changes it. To run a heist alongside Night, activate it without replacing Night.

**Suspend** saves the shift's positions and remaining reserves. **Resume** restores the shift without applying its starting instructions again. **Complete** retires this occurrence. Editing the setup affects future starts. Starting again runs the saved instructions after a new preview. Players already present keep their positions unless the GM chooses to move them.

### Recover older maps

Running maps keep their figures. Open **Resume draft** in the original tab to recover unsaved edits. In encounter setup, use **Import placements** to review the original design and its figures. Choose a current participant for each figure or explicitly omit it. A missing card needs a new link even if another NPC has the same name. **Use placements** replaces this plan's setup using the recovered layout. The original remains available.

## Saving and resuming

The editor saves completed edits to the campaign library in the background. You can keep drawing while **Saving…** is visible. **Autosaved** means the server has confirmed the latest changes, including **Undo** or **Redo**. Choose **Save map** to finish saving immediately and return to the library. Opening a blank map or a duplicate creates a library entry only after the first edit or an explicit save. Moving the camera or selecting a tool leaves the design unchanged.

- If the connection drops, keep the tab open. The editor retries automatically. **Retry save** sends the changes again right away.
- When browser storage is available, the tab keeps a temporary draft until the server confirms the save. After a reload, open **Maps** for the same GM and campaign and choose **Resume draft** if it appears. Wait for **Autosaved** before closing the tab or switching devices.
- If another tab changed or deleted the design, choose **Save as copy** to keep your version separately. Editing a library design never replaces the map currently in play.

During live play, a connection failure leaves the last board on screen and disables changes until a fresh read. After an interrupted save, check the refreshed board for the placement or result before trying again. The browser compares the GM revision or the player's view stamp and never resubmits a move automatically. Losing permission to view the board clears it.

## Build and reuse a map

- New maps start at 32 × 24 tiles. Tap **+** at any map edge to add a row or column there. Shift-click to add up to five at once. Pan to an edge or use **Fit** to see all four buttons. When zoomed in, the view follows the edge as it grows. Growing to the left or above shifts the whole map, including other looks and link destinations. **Undo** reverses the entire extension.
- For an exact size, choose **Resize map** above the board. Pick a preset or use the **−** and **+** beside **Columns** and **Rows**, then **Apply size**. You can also type a value from 4 to 48. This dialog keeps the top left fixed. The right and bottom edges change together across all layers and looks. After applying the size the editor fits the map to the screen. The separate **Zoom** controls change only your view.
- Shrinking past placed items shows the minimum size that keeps everything and counts what would be removed. Choose a larger size, or check **Remove these items from the map** and click **Crop and resize**. This removes outlying floors and objects, plus links to locations that are cut off. The campaign NPC cards stay in the library. **Undo** restores the entire previous layout.
- Change feet per tile and sight distance under **Map settings**. Edit **Layer name** beside the stack. Each layer has its own background. Choose from Dungeon, Forest, Tavern, Coast, Desert, Tundra, Volcano, Marsh, Crypt, Palace, Underdark and Meadow. The default surface is walkable.
- Choose **Floor** and select a material. Choosing a tool or swatch takes you out of Pan. Press to preview the texture, drag to extend it, and release to apply it. Escape cancels a drag. **Area** fills a rectangle. With **Wall** or **Object**, select a swatch and drag on the map to preview the full stroke. Release to place it in one undo step. You can also drag the **Wall** or **Object** button or a swatch directly onto one tile. For a room, choose **Wall → Outline** and drag between opposite corners. Stamp a door over a wall tile. **Line** connects two points. Use **Erase** to remove a single category or clear a tile.
- Use **Object** to [furnish a scene](#furnish-a-scene). Each tile holds one floor and can be part of one object. Configure passage and sight independently. Void always stops movement. Water and lava are visual surfaces, so add a suitable object to require a crossing action. Choose **Select** or press **V** to edit a placed item. Drag it to move it. Start a drag on empty ground to select a group, or Shift-click to add and remove items. Use Escape to clear the selection and Delete to remove it. If two items share a tile, choose the one to edit in the side panel. Each marked secret shows an H for the GM and each visible mystery shows a question mark.
- Choose **Object → Fence** and drag a line, or choose **Outline** to fence a yard. Fences that share a tile edge join automatically into straight runs, corners, T junctions and four-way crossings. Diagonal neighbors stay separate. Move or erase a section to open a gap. Each tile keeps its own passage, sight and discovery settings.
- **Copy look** duplicates the current layer's tiles. Keep the rest of the layer intact and change the room that transforms. Choose which look starts active. Switching looks replaces the layer's tiles and objects, preserving token positions. The GM can use **Place here** to move a token out of a newly formed wall.
- Editing or removing a library design leaves running locations alone. **End map** discards a standalone session, including its checks and observations. Pause a location that has saved encounter setups.

The editor supports 4–48 columns and rows, 1–50 feet per tile, 5–500 feet of sight, eight layers with eight looks each, and a 1 MiB design. Tiles are numbered from 1 at the upper left. Use **Fit** for the entire layout, **+** and **−** for a closer or wider view, or Ctrl/⌘ and scroll to zoom toward a point. Use the hand button, hold Space while dragging or drag with the middle mouse button to pan. Choose **Expand** (the four corners icon on small screens) to fill the window with the board. The toolbar and layer picker stay available. Use **Tool options** to open or hide the palette, then **Exit** to return to the normal editor. Arrow keys aim at tile centers and Enter selects the point. A click or tap can pick a fractional position.

## Place a building or scene

1. Select the layer for the entrance, then choose **Presets**. Pick a **Building or scene** and a **Variation**. All 60 layouts fit on a blank Small map in their starting orientation.
2. Choose a floor in the preview to inspect its rooms. **Here** marks the floor that goes on the current layer, even when the preview shows a different floor. The list names each existing layer to be used and marks missing floors **New layer**.
3. Use **Rotate left** or **Rotate right** to turn the entire layout in 90° steps. With the board focused, press **R** to turn right or **Shift + R** to turn left, even during a drag. The upper-left tile stays fixed. Check the new dimensions before placing. A 12 × 10 inn becomes 10 × 12, so you may need to resize the map.
4. Point at the upper-left tile, or press and drag to position the layout. Release to place it. You can also aim with the arrow keys and press Enter. A red outline means something is in the way or the layout will not fit. Escape cancels a drag.
5. Use **Select** to move furnishings, edit a lock or follow a staircase. Every floor, wall and object can be changed with the usual tools.

![The Copper Kettle’s taproom positioned on the board with its upstairs guest rooms in the preview.](map-presets.webp)

Try **Inn → The Stag and Star** for a common room with a cellar below and a sleeping loft above. If you place it on the second floor of an existing map, the cellar goes on the floor directly below. The map’s ground level stays fixed. Stairs connect both ways. Placement uses your current look here and each neighboring layer’s starting look. Other looks stay unchanged.

For a single story, try a tavern, cottage, throne room or forest camp. Both banks include a locked underground vault. Combine several layouts on a larger map to build a town with a bakery, tailor, blacksmith, stable, shops and homes.

Rotation applies to every floor, including stair landings and large furnishings. Tables, counters and other directional pieces turn with the room while their legs and contents stay upright. You can rotate the preview freely without using an undo step. After placement the individual pieces are editable. To turn the whole building again, undo the placement and choose **Presets**.

The entire rectangle must be clear on every occupied story. **Replace painted floors** lets the placement cover existing ground textures, such as grass in a field. Objects and link destinations still block placement. If any floor cannot be placed, the whole map stays as it was.

### Outside the walls

The map works out which spaces are outside by tracing inward from its edges. A room enclosed by walls and doors keeps the layer’s background inside, even while the door is open. The ground marker determines what fills the space outside.

| Level | Default outside rooms | Effect in play |
| --- | --- | --- |
| Above ground (+1 and higher) | Void | Blocks movement. Players can see across gaps. |
| Ground (G) | The selected background | Open terrain. |
| Below ground (−1 and lower) | Solid wall | Blocks movement and sight. |

| Wine cellar (−1) | Sleeping loft (+1) |
| --- | --- |
| ![Masonry surrounds the wine cellar.](map-inn-cellar.webp) | ![Void surrounds the guest rooms.](map-inn-loft.webp) |

Paint **Floor → Stone** to dig a tunnel or **Floor → Wood** to build a walkway between towers. Use **Erase → Floor** to restore the default on an empty tile. You can place a preset over the default surface without enabling **Replace painted floors**. Growing the map extends the exterior on every layer. Painted floors, roofs and scenery stay in place.

### Roofs and solid ground

New building presets include a tiled roof on the layer immediately above their highest story. Courtyards and gardens can stay open. A sewer, dungeon or crypt gets a stone surface instead. Mines and dens get earth. For a sewer under a street, choose **Add below**, then place the sewer. Empty and void tiles above become stone. Existing painted surfaces, objects and links on the street stay in place.

The editor reuses the layer above or adds one if needed. That layer counts toward the eight-layer limit. Preview the roof or surface like any other floor. Clear **Include roof** or **Include solid ground above** if you want to finish the top yourself. There is no automatic stair through the ceiling. For roof access, add a ladder or stairs with **Stairs & links**.

For a building already on the map, switch to the layer above it and paint **Floor → Roof**. Use **Area** for rectangular sections. Existing designs keep their original layout until edited.

### Undo and redo

Use **Undo** (Ctrl/⌘ + Z) or **Redo** (Ctrl/⌘ + Shift + Z or Ctrl + Y). Placing a building is one edit, including new layers, stairs, its roof or surface and any replaced floors. A new edit clears Redo. Previewing a layout, a failed placement or erasing empty space leaves Redo available. The editor remembers up to 20 edits until you close it. The resulting design autosaves.

## Furnish a scene

Open **Object** and choose a setting from the list above the swatches. **Essentials** has the original brushes. **Search all** looks across every setting. Try `table`, `tavern table`, `anvil` or `pine`. Clear the search to return to the previous setting. You can also use the grouped **Object type** list. See the [scenery index](map-art.md#scenery-index) for all 20 new sets.

![A furnished tavern with a long bar, a feast table, a card table and a guest room.](map-tavern.webp)

To build a table like the one in the lower left, choose **Tavern → Feast table**. Set **Width (tiles)** to 3 and **Height (tiles)** to 2. Tap the upper-left tile or drag the preview into position and release. The picture scales to fill the rectangle. Long tables and counters align with the longer side of their footprint. Leave all six tiles free of other objects. Add chairs on neighboring tiles.

![The Stag and Star turned 90 degrees with upright chairs, tankards and feast tables.](map-inn-rotation.webp)

- Use **Artwork view** on a [directional piece](map-art.md#directional-scenery) to choose Front, Left, Back or Right. This changes the picture within its current tiles. **Auto** chooses an end view for a table, counter or bench that runs north to south. Older maps have no saved facing, so they use Auto. Select an existing piece to correct its facing without replacing the room.
- Pick **Select** and tap any part of the table to edit its size, name, passage, sight or discovery. Resizing keeps the upper-left tile fixed. Drag from any part to move the entire table. **Erase → Object** removes the whole piece while keeping the floors. Cropping across an object removes it as one piece after confirmation.
- A 1 × 1 brush paints repeated objects with **Line**, **Area** or **Outline**. A larger brush places one object per gesture. Walls and fences still join one tile at a time. Stairs, ladders, ropes and portals still use **Stairs & links**. A library ladder or a set of ruined steps is scenery.
- Passage and sight settings apply to every tile the object covers. The GM can change the defaults. A bookcase initially blocks sight and movement, a table blocks movement, and a rug allows both. Players can interact with any visible part in reach. A search can match a large object only once per roll. Players see and remember only the parts of the picture on observed tiles.

## Connect floors

1. On a new map, choose **Stairs & links** and leave **Stairs** and **Up** selected. Tap a clear tile once. A gold up arrow appears there. The editor creates an upper floor with blue down stairs in the same column and row. **Undo** reverses the whole placement.
2. Choose **View landing** to see the other end. The **Layers** stack, **Destination layer** list and GM’s **View layer** list all run from highest to lowest. Select the highest floor to **Add above**, or the lowest floor to **Add below**. A single floor offers both. Middle floors offer neither. New floors inherit the selected background and share the same grid and zoom.
3. To connect existing floors, choose **Up** or **Down**. The editor uses the nearest floor in that direction. Use **Destination layer** to skip a floor. **+ New** means the editor will create a floor in that direction. A staircase can open a landing in the default wall or void. Paint a floor out from the stairs to connect the landing to a room. A manually painted void blocks placement.
4. After placement the stairs stay selected. To edit them later, choose **Select** and click either end. Change **Destination layer** to move the return, or choose **Change landing** and tap a different tile. For stairs, ropes and ladders aligned on the same tile, dragging either end moves both. Erasing the last aligned connection removes its return. Each preserves the floor underneath.
5. For an offset staircase or a ladder that reaches across a gap, enable **Pick a different landing tile** before placement. Tap the start, then the landing. Portals always use two taps and can stay on the same layer. Clear **Two-way link** for a one-way trip. Offset links and portals have independently movable ends. Removing one end leaves the other in place.

A new one-way link creates a stone landing if the destination would otherwise be solid wall or void. A new return goes on the destination layer’s starting look. Check the landing in any alternate looks you use during play. If copied looks share the same return, dragging the aligned stairs moves the matching copies together. Removing one copy preserves the shared return. To make just one copy one-way, give it a separate landing first.

The stack marks ground level **G**. The floor above it is **+1** and the floor below it is **−1**. Adding a basement or renaming a floor keeps the ground marker in place. To choose a different ground level, select that floor and use **Map settings → Set as ground**. This updates the labels and the default exterior on each layer. All painted tiles stay in place.

Older designs keep their existing links, including custom offsets. Live sessions without a ground marker retain their original backgrounds. For older designs, the editor looks for a floor named **Ground floor**, then the first player start, then the lowest floor. The editor reads their saved layer order from lowest to highest. If an arrow points the wrong way, use **Map settings → Move layer up** or **Move layer down**. The links keep their destinations as the arrows update. In play, a player sees only the direction of a visible stairway, ladder or rope. The destination floor and coordinates stay private until the player travels.

## Choose and display miniatures

The [art index](map-art.md) lists 128 original miniatures. Open **NPC art** on a campaign card or **Miniature** in encounter setup. Search across all categories or browse one at a time. For example, type `dragon` for a dragon or `elemental` to see several elements. **Use automatic art** restores the suggestion.

Choose an alias and miniature for a disguised NPC in encounter setup. Players see the public name and art only while the figure is in sight. The campaign card, its ID and its notes stay private.

Use **Aa** to show names on the map. In a crowd, point to a tile to read the names together. In GM play, click a figure to select it or choose it under **Map token**. A dashed ring indicates a reserve or unassigned start.

Players start with different miniature suggestions. The **YOU** marker identifies your own figure even with names off. Choose **My miniature** to pick public art or restore the automatic choice. The choice follows your current character selection between locations and reloads. Changing selection starts a new seat.

## Move and investigate

Choose a point and review the distance before **Move here**. A warning names visible occupants and flags blocked destinations. A player sees only information available on the current layer in live sight. Ask the GM before sharing a tile. The GM can still place a token on a blocked or occupied tile.

For mapped encounters, agree who will move each token and operate doors. Apply changes on the live map and verify them before ending the turn. If narration gets ahead of the map, update the position without spending the same action twice.

The map measures the straight line between positions in feet. For example, 3 tiles east and 4 south at 5 feet per tile is 25 feet. Make another move to turn a corner. The server checks the path against the edges of every crossed tile and checks sight to the destination. A player can select Climb, Leap, Swim, Squeeze or Fly where the GM permits it. The GM adjudicates ability eligibility, costs, speed, terrain penalties, occupied spaces and consequences. Movement uses a point for each token. The map never spends an action or edits a character sheet.

Select a visible door, gate, portcullis, chest, lever or link within one tile width of its center. The GM unlocks locked objects. The GM may toggle an object directly or move a token anywhere, including across layers. Player interaction requires line of sight.

**Discovery** can be Public, Mystery or Hidden. A mystery shows the object but withholds its clue. A hidden object stays invisible and inactive. Set the skill, DC and range.

1. The player describes where they search. As GM, select a tile, open **Request a map check** and choose the character on this floor, skill, search radius in feet and secrecy. Zero checks only the selected tile. The server tests each matching object once, only inside the search area, within the object's range and in sight. A nearby secret outside that area stays out of the roll.
2. Only that character can respond. For an open check, choose **Roll** or type the face of a physical d20 and choose **Enter result**. The server adds the character's current modifier. For a secret check, **Roll** uses a server die. The player sees only that the result was sent and awaits a ruling.
3. The GM can **Cancel check** until the roll arrives. A new floor, changed room look or reassignment ends the pending request. Reloading shows the current status. A retry cannot spend a second roll on the same request.
4. As GM, review the die, total and matches under **Search rolls**. The last 50 rolls are available. Matches, DCs and degrees stay private. A successful check enables an explicit reveal for that room look. A revealed clue is public to everyone with sight. Unlocking is separate.
5. Choose **Send ruling** to tell the requesting character what they notice, including when they discover nothing. Keep secret dice, degrees and undiscovered details out of this text. Finish the current request before asking that character for another. Ordinary checks on a solo sheet remain independent.

## Lighting and sight

Set **Map settings → Layer lighting** in the editor before placing figures to start a floor in darkness. During play, the GM can change **Layer lighting** for the current floor. Existing maps start in bright light. Select a figure and open **Vision and carried light** to set a player's vision or a figure's bright light radius in feet. A carried light moves with its figure, sheds dim light out to twice the bright radius and goes out at zero. Reserves and unassigned starts emit no light.

The server marks dim tiles for ordinary vision. Low-light vision treats dim light as bright. Neither reveals unlit tiles. Darkvision reveals unlit tiles within sight. Walls and closed opaque doors still obstruct vision and light. Darkness can leave a player with only their own marker and remembered terrain. The GM handles special senses, magical darkness, concealment, light costs and movement without sight.

## Visibility and storage

The player sees their current layer. The server tests sight to tile centers, including the near surface of an opaque obstacle, and separately to each token's exact position. Fog covers unseen tiles. Shadows contain each seat's last observation of static surfaces and objects. Stepping back into sight refreshes those observations. Offscreen changes, moving figures and reserves stay out of memory. A different player can see the same room differently. The public encounter projector never receives a map.

Saved designs, live sessions and observations are separate SQLite records. The server checks campaign ownership, active membership and the currently selected character. Switching characters retires the old seat and its memory. The GM must assign the new selection. Open maps refresh about every 2.5 seconds. Conflicting changes require review before retrying.

## Verification

Run `node --test tests/maps.test.ts tests/map-play.test.ts tests/map-editor.test.ts` and `npm run e2e -- tests/maps.e2e.ts tests/map-editor.e2e.ts tests/map-selection.e2e.ts tests/map-npcs.e2e.ts tests/map-stairs.e2e.ts tests/map-paint.e2e.ts tests/map-autosave.e2e.ts`. The browser tests cover phone and desktop, including simultaneous GM and player sessions. For design comparisons, see [map creation and play tools](map-tools.md).
