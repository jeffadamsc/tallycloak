# Map artwork

Open **GM mode → Maps**, edit a design, and choose **Spawn**. Pick **NPC** or **Creature**, then open **Token art**. A search such as `elemental` covers every group. The same picker appears under **NPC art** when creating or editing campaign cards. [Map controls and visibility](maps.md) explains how to place a token, override its name and reserve it for later.

![A party crosses a wooden bridge at a riverside trading post. A dragon and troll wait on the far bank.](map-trading-post.webp)

This GM view shows 19 figures from all eight categories on one map. The gold ring marks the selected innkeeper. Green identifies NPCs and coral identifies creatures. The colors describe token types and say nothing about allegiance.

## Miniature index

Each link opens a sheet of 16 figures. The names below follow reading order from the upper left.

| Sheet | Figures |
| --- | --- |
| [Essentials](../assets/miniatures.webp) | guard, archer, mage, adventurer, dwarf, healer, rogue, merchant, goblin, orc, skeleton, golem, wolf, bear, spider, drake |
| [Classes](../assets/miniatures-classes.webp) | fighter, ranger, wizard, cleric, druid, bard, witch, alchemist, barbarian, champion, investigator, monk, oracle, sorcerer, swashbuckler, warpriest |
| [Specialists](../assets/miniatures-specialists.webp) | animist, exemplar, commander, guardian, gunslinger, inventor, kineticist, magus, necromancer, psychic, runesmith, summoner, thaumaturge, scout, brute, duelist |
| [Peoples](../assets/miniatures-peoples.webp) | elf, gnome, halfling, leshy, catfolk, hobgoblin, kholo, kobold, lizardfolk, ratfolk, tengu, tripkee, athamaru, centaur, merfolk, minotaur |
| [Townsfolk](../assets/miniatures-townsfolk.webp) | human, surki, awakened animal, blacksmith, innkeeper, baker, farmer, sailor, noble, queen, king, scholar, priest, beggar, bandit, assassin |
| [Animals](../assets/miniatures-animals.webp) | dog, cat, horse, boar, fox, deer, rabbit, giant rat, snake, bat, raven, eagle, giant crab, crocodile, tiger, mammoth |
| [Monsters](../assets/miniatures-monsters.webp) | beast, dragon, clockwork, zombie, ooze, water elemental, swarm, mimic, troll, ogre, hydra, griffin, basilisk, giant scorpion, werewolf, wyvern |
| [Supernatural](../assets/miniatures-supernatural.webp) | ghost, vampire, lich, wraith, demon, devil, imp, angel, fire elemental, air elemental, earth elemental, ice elemental, dryad, treant, fairy, mushroom |

## How the art works

- [The catalogue](../packages/domain/map-miniatures.ts) defines both the order on each sheet and the identifiers stored with NPCs and tokens. Preserve existing names when adding to the library. Add a full 4 × 4 sheet for each new category. The server and picker use the same list.
- [NPC suggestions](../packages/domain/npcs.ts) use the chosen art first. Built cards get a class or ancestry figure. Other suggestions use complete words in a name, creature traits and the NPC role. The GM can replace the suggested figure on the card or on an individual token. Only the token name and art are public when in sight. The private card link stays with the GM.
- [Scenery](../assets/map-props.webp) and [ground textures](../assets/map-terrain.webp) use the same layout. [Map art](../apps/web/map-art.tsx) mirrors neighboring terrain samples, joins adjacent walls and draws the stairs and rope. A single fence uses the complete sprite. Connected fences reuse its post and rails, so check the crops in `FenceParts` when replacing the scenery sheet. The renderer uses a shortened vertical axis and upright figures to give depth. The map camera converts pointer positions back to square units before movement and distance calculations.
- The built-in OpenAI image generator produced original 1254 × 1254 PNGs with transparency for figures and scenery. The repository ships WebP files encoded with `cwebp -q 90 source.png -o assets/filename.webp`. All art is served locally. The application needs no generation service or API key.
- Run `npm run e2e -- tests/map-npcs.e2e.ts tests/map-selection.e2e.ts` to exercise the picker and board. The desktop test captures each category and checks that each sheet decodes. Review the captures for clipped silhouettes and misplaced labels when replacing artwork.

## Generation prompts

<details>
<summary>Miniature sheets</summary>

Each prompt combines the shared opening, one set of rows and its closing line.

```text
Create a single square transparent PNG sprite atlas of exactly 16 original fantasy tabletop RPG miniatures arranged as a strict 4-column × 4-row contact sheet for a game developer. Each identical square cell contains exactly ONE separate, completely visible, centered, isolated character with clear transparent gutters (15% padding on every side of every cell). Character centers at 12.5%, 37.5%, 62.5%, 87.5% of width and of height. No drawn grid, no background, NO bases, no lettering, no labels, absolutely no overlap. Elevated orthographic camera looking DOWN from 45 degrees at the front of each figure, three-quarter overhead, body turned slightly right. Detailed lovingly painted 3D game pieces. Vivid rich color, crisp silhouette, warm light upper left, chunky readable heads, short foreshortened bodies and expressive poses readable even at 48 pixels. No cast shadows. All adult people fully clothed. Each has a unique silhouette. Exact row order left-to-right:
```

**Essentials**

```text
Row 1: steel helmeted town guard in blue with round shield; green hooded forest archer with bow; purple robed mage with glowing crystal staff; auburn-haired leather-clad woman adventurer with red cape and sword.
Row 2: stocky bearded dwarf in bronze with axe; light-haired elven woman healer wearing ivory gold robes; masked midnight blue rogue with a dagger; brown robed traveling merchant with large backpack.
Row 3: small green goblin with orange scarf; tall olive orc brute with club; undead skeleton swordsman with broken armor; bulky animated gray iron golem with glowing cyan runes.
Row 4: snarling dark gray wolf; brown grizzly bear; purple giant spider with red markings; little red winged drake.
The asset must be a precisely spaced 4 by 4 sprite sheet. Transparent negative space between all figures.
```

**Classes**

```text
Row 1: muscular dark-haired fighter in iron armor with greatsword; dark-skinned woman ranger in mossy cape wielding a longbow; elderly wizard with broad blue pointed hat & book; brown-skinned woman cleric in white and gold with sun medallion.
Row 2: green-cloaked druid with antlers and gnarled staff; flamboyant young adult male bard in a red feather hat playing a lute; pale witch with bent black hat, midnight purple robe, broom; goggled alchemist in leather apron holding a glowing green flask.
Row 3: fur-clad red-haired barbarian with heavy two handed axe; fully armored white and gold champion carrying a sun shield; detective investigator in long brown coat and magnifying lens; bald dark-skinned martial monk in flowing orange robes striking a pose.
Row 4: blindfolded woman oracle wearing elaborate golden headdress; copper-skinned sorcerer in red robes with fire in his palms; woman swashbuckler in blue pirate hat wielding a silver rapier; grizzled heavy armored war priest with iron mace and red tabard.
```

**Specialists**

```text
Row 1: spirit mask animist woman draped in feathers and skull talismans; athletic adult man heroic bronze exemplar with radiant gold spear; commander in blue armor with red banner; heavy guardian nearly hidden behind a tall teal tower shield.
Row 2: leather duster gunslinger with wide brim hat and antique pistol; inventor in chunky steam brass armor with goggles and wrench; barehanded elemental kineticist woman conjuring spiraling water; dark-haired magus in scale mail with bright electric blue sword.
Row 3: necromancer in black skull robes holding a glowing green skull; woman psychic levitating a pink crystal in violet silks; armored dwarven runesmith wielding a luminous hammer; female summoner in deep indigo coat wielding a conjuring circle.
Row 4: occult thaumaturge in crimson coat holding chained lantern and relics; woodland scout with green scarf and spyglass; bald tattooed human brute with studded leather and giant hammer; dark skinned rapier duelist with a wide red sash.
```

**Peoples**

```text
Row 1: tall amber-skinned pointed ear elf with long white hair green cloak; tiny gnome tinkerer with lavender hair and goggles; short curly-haired halfling in green traveling clothes with a sling; tiny sentient sapling with leaf cape, cute wooden face and sprout on head.
Row 2: catfolk humanoid orange tabby with light leather armor; red-skinned tall hobgoblin in lamellar armor; hyena-headed gnoll warrior wearing fur armor; small rusty red reptilian kobold with spear.
Row 3: green lizardfolk humanoid warrior with crest and tribal shield; small gray ratfolk merchant with a long tail and backpack; black crow-headed swordsman in a robe; small bright green frogfolk adventurer with a mushroom hat.
Row 4: aquatic humanoid blue fishfolk with fins and trident; centaur with human upper body in leather tunic, horse lower body; merfolk woman in full shell armor with teal fish tail curled under; powerful bull-headed minotaur with heavy axe.
```

**Townsfolk**

```text
Row 1: plain traveling human man with brown hair and green tunic; insectoid beetle folk humanoid armored adventurer with antennae; talking woodland badger with spectacles and traveling cloak; dark-skinned blacksmith in leather apron with smithing hammer.
Row 2: redheaded innkeeper woman with apron and ale tankard; plump baker in white holding bread basket; weathered farmer in straw hat with pitchfork; tanned sailor with navy neckerchief and coil of rope.
Row 3: rich young adult noble in purple brocade coat with cane; dark skinned queen in flowing teal gown and gold crown; older white bearded king with red ermine cape and crown; gray-haired scholar holding books and scrolls in blue robe.
Row 4: bald priest in long cream cassock with pendant; ragged older beggar in patched robe with bowl; masked highway bandit in worn red leather with short sword; dark hooded assassin in black and purple with two daggers.
```

**Animals**

```text
Row 1: golden shepherd dog; black and white cat; chestnut riding horse with saddle; wild boar with tusks.
Row 2: orange fox with white tail tip; antlered stag; white rabbit; gray giant rat with tail.
Row 3: coiled emerald viper; purple brown giant bat wings extended; black raven; golden brown eagle.
Row 4: giant orange crab with two claws; green crocodile with curled tail; orange black striped tiger; woolly mammoth ivory tusks.
```

**Monsters**

```text
Row 1: fantasy horned four-legged blue beast with shaggy mane and sabre teeth; enormous ancient green dragon with wings horns and coiled spiked tail; brass clockwork automaton with gears and blue glowing eye; shambling gray zombie in tattered clothing.
Row 2: translucent luminous green ooze blob with skull suspended inside; swirling blue water elemental with wave arms and foamy crest; one tight centered cluster swarm of tiny black and gold wasps; mimic treasure chest with teeth, tongue and brass trim.
Row 3: gangly green troll with long arms and orange mohawk; potbellied ogre in hide armor with giant club; serpentine three-headed green hydra; gold brown eagle lion griffin with folded wings.
Row 4: six legged bright teal scaled basilisk; giant dark scorpion stinger raised; hulking black werewolf standing on two legs; winged two-legged blue wyvern with pointed stinger tail.
```

**Supernatural**

```text
Row 1: pale aqua flowing translucent ghost with human face; pale vampire noble in elegant red-lined black cape; regal skeletal lich with purple glowing eyes and a crown; black shadow wraith hooded with ghostly cyan trails.
Row 2: massive muscular red horned demon in iron armor; elegant crimson devil with horns in black suit and trident; small red leathery winged imp with curled tail; radiant armored angel with bright white feathered wings.
Row 3: blazing orange fire elemental; white whirlwind air elemental with a luminous face; rocky earth elemental boulder body with moss; jagged blue ice elemental with icicle fists.
Row 4: dryad woman in full leafy gown with branch antlers; walking ancient oak tree with bearded face and roots; tiny winged adult fairy in glowing green robes; sentient mushroom creature with red cap, spots and tiny boots.
```

**Closing line for all sheets except Essentials**

```text
A strict square 4-by-4 layout, evenly spaced front 3/4 elevated view, a full figure inside each cell with visible padding between, soft painted shading and pristine transparent alpha. Unique original designs, no text, no cell borders or shadows.
```

</details>

<details>
<summary>Props</summary>

```text
Create ONE square 4 by 4 transparent PNG spritesheet of 16 small, exquisite original fantasy dungeon props for a tactical RPG map. STRICT FOUR rows of FOUR equal cells. Center each object in its own cell with 12 percent transparent padding on every side for easy slicing, no touching. Centers x and y 12.5%, 37.5%, 62.5%, 87.5%. Game-ready isolated props, view FROM ABOVE at a 55 degree angle, three-quarter overhead orthographic view. Align straight along the square grid, show top and front faces. Richly hand-painted stylized realism like expensive dimensional miniatures, chunky readable shapes and high contrast highlights, vibrant warm colors, golden upper-left lighting and deep cool ambient occlusion. No ground except the object itself, no big drop shadow, no floor tiles, no text, no numbers, no outlines around cells. Crisp at small sizes. Order is critically important.
First row left to right: closed arched wooden dungeon door in stone arch, brass-banded closed wooden treasure chest, cube of stacked brown wooden crates, large jagged gray boulder.
Second row: bushy emerald green oak tree with visible trunk, broken fluted ivory stone column, rustic two rail wooden fence, dark black round hole rimmed with rough stones.
Third row: low pile of broken stone rubble, wooden tavern table with candles and mugs, stone statue of hooded woman on tiny plinth, glowing blue rune circle etched on stone.
Fourth row: red handled metal lever on small stone foot, open steel jaw trap, short wooden ladder, magic purple stone gateway filled with swirling violet light.
Each of the 16 objects is fully isolated on real transparent background. NO characters, no frames, no ground plane, no grid lines.
```

</details>

<details>
<summary>Terrain</summary>

```text
Generate one large square texture atlas of SIXTEEN seamless game ground textures, a perfectly regular 4 columns by 4 rows grid of equal square materials placed edge-to-edge, NO margins NO outlines NO borders NO spacing NO dividers NO typesetting. Texture fills every cell edge to edge. All ground viewed straight down, uniform lighting with subtle ambient occlusion, no perspective, no scenes, no objects. For professional fantasy tabletop game maps. Rich hand painted finely textured 3D fantasy terrain, beautifully weathered, natural brush strokes, medium contrast with legible fine detail, varied balanced mid-tone colors. Each square is a sample of a LARGE AREA of ground 20 ft wide, capturing multiple small details, designed to repeat seamlessly.
Row 1 from left to right: dark bluish gray flagstone dungeon paving with irregular rectangular stones each about 1/5 width; deep green forest clearing grass with a few ferns and scattered little leaves; honey brown weathered oak tavern floorboards with iron nails; deep teal rippled shallow sea water with sunlit caustics.
Row 2: warm dune sand with wind ripples; snow-dusted fractured blue ice; dark volcanic basalt with bright orange molten fissures; muddy mossy swamp earth with small puddles.
Row 3: ancient dark purplish-gray cracked crypt stone pavers with moss; ivory marble palace floor with subtle fine gold inlay; indigo rocky cave floor with tiny violet crystals; sunny green meadow grass with scattered tiny yellow white flowers.
Row 4: lighter gray weathered old cobblestones; dry earthy brown dirt path with scattered tiny gravel; rough gray masonry wall stone blocks with chiselled edges and deep joints; blue-gray swirled cloudy mysterious fog.
Precise 4x4 square contact sheet aligned exactly on quarter lines, straight cuts, only textures, full bleed.
```

</details>
