import type { MapFloor, MapKind } from "./maps.ts";

// Rows run north to south. Each symbol is one tile. A sized piece starts
// in its upper-left tile and covers plain floor to the right and below.
// # wall, + door, ! locked door, | fence, ^ stairs to the next level.
// . default surface, ~ water, : dirt, _ wood, , grass, = stone.
type Legend = Record<string, MapKind | readonly [MapKind, number, number?]>;
export type PresetFloor = {
  level: number;
  name: string;
  material: MapFloor;
  rows: string[];
  legend: Legend;
};
type Section = [left: number, top: number, width: number, height: number];
type Cover = { material: "roof" | "stone" | "dirt"; sections?: Section[] };
export type MapPreset = { name: string; floors: PresetFloor[]; cover?: Cover };

// Sections are in the original diagram's coordinates. Leave gardens,
// courtyards and open-air scenes uncovered.
const roof: Cover = { material: "roof" };
const stoneCover: Cover = { material: "stone" };
const earthCover: Cover = { material: "dirt" };
const openSky = undefined;
function roofSections(...sections: Section[]): Cover {
  return { ...roof, sections };
}

function floor(
  level: number,
  name: string,
  material: MapFloor,
  plan: string,
  legend: Legend,
): PresetFloor {
  return { level, name, material, rows: plan.trim().split(/\s+/), legend };
}
function building(
  name: string,
  cover: Cover | undefined,
  ...floors: PresetFloor[]
): MapPreset {
  return { name, cover, floors };
}
function scene(
  name: string,
  cover: Cover | undefined,
  material: MapFloor,
  plan: string,
  legend: Legend,
): MapPreset {
  return building(name, cover, floor(0, name, material, plan, legend));
}

export const presetGroups = {
  Inn: [
    building(
      "The Copper Kettle",
      roof,
      floor(
        0,
        "Taproom",
        "wood",
        `
############
#kabw..F..^#
#..........#
#B...#.c..a#
#....#.....#
#sss.+.t..c#
#....#.....#
#cT..#..r..#
#....#.....#
###+########
`,
        {
          k: "ale-keg",
          a: "barrel",
          b: "bottle-shelf",
          w: "wine-rack",
          F: ["fireplace", 2, 2],
          B: ["bar-counter", 3, 2],
          s: "bar-stool",
          t: ["card-table", 2, 2],
          T: ["feast-table", 2, 1],
          c: "chair",
          r: "rug",
        },
      ),
      floor(
        1,
        "Guest rooms",
        "wood",
        `
############
#b.w#b.w#..#
#...#...#..#
#c..#..c#..#
##+###+##..#
#.........p#
##+####+####
#..b.#....b#
#w..c#B.w..#
############
`,
        {
          b: "bed",
          w: "wardrobe",
          c: "chest",
          p: "potted-plant",
          B: "double-bed",
        },
      ),
    ),
    building(
      "The Stag and Star",
      roof,
      floor(
        -1,
        "Wine cellar",
        "stone",
        `
##########
#ww....wa#
#w..kk..a#
#...kk...#
###.###.##
#..^#..ba#
#a..+...a#
#b..#...b#
##########
`,
        { w: "wine-rack", k: "ale-keg", a: "barrel", b: "crate" },
      ),
      floor(
        0,
        "Common room",
        "wood",
        `
##########
#F.t..w.a#
#.....b..#
#...B....#
#c..s.s..#
#.......^#
#.T...T..#
#..c...c.#
####+#####
`,
        {
          F: "fireplace",
          t: "stew-pot",
          w: "wine-rack",
          b: "bottle-shelf",
          a: "ale-keg",
          c: "chair",
          B: ["bar-counter", 3],
          s: "bar-stool",
          T: ["feast-table", 2],
        },
      ),
      floor(
        1,
        "Sleeping loft",
        "wood",
        `
##########
#b.b.#w.B#
#....#...#
#c...+...#
###+####+#
#........#
###+##...#
#wb..#..c#
##########
`,
        { b: "bed", w: "wardrobe", B: "double-bed", c: "chest" },
      ),
    ),
    building(
      "The Wayfarer",
      roof,
      floor(
        0,
        "Roadside hall",
        "wood",
        `
########
#^..k.F#
#......#
#B...c.#
#..s.t.#
#..s.c.#
#a.....#
####+###
`,
        {
          k: "ale-keg",
          F: "fireplace",
          B: ["bar-counter", 2, 2],
          c: "chair",
          s: "bar-stool",
          t: "table",
          a: "barrel",
        },
      ),
      floor(
        1,
        "Bunkroom",
        "wood",
        `
########
#..#b.b#
#..#...#
#c.+...#
##+#r..#
#w.#...#
#B.#b.b#
########
`,
        { b: "bed", B: "double-bed", c: "chest", w: "wardrobe", r: "rug" },
      ),
    ),
  ],
  Tavern: [
    scene(
      "The Fox's Den",
      roof,
      "wood",
      `
##########
#kaw..f.p#
#........#
#B...ct.c#
#........#
#sss..ct.#
#d.......#
####+#####
`,
      {
        k: "ale-keg",
        a: "barrel",
        w: "wine-rack",
        f: "fireplace",
        p: "stew-pot",
        B: ["bar-counter", 3, 2],
        s: "bar-stool",
        c: "chair",
        t: ["table", 2],
        d: "dartboard",
      },
    ),
    scene(
      "Longhouse",
      roof,
      "wood",
      `
#############
#aF..b...kbw#
#...........#
#.c.c...B...#
#.T......s.s#
#.....#.....#
#.c.c.#.t..c#
#.....+.....#
###+#########
`,
      {
        a: "firewood",
        F: ["fireplace", 2],
        b: "bottle-shelf",
        k: "ale-keg",
        w: "wine-rack",
        B: ["bar-counter", 3],
        s: "bar-stool",
        c: "chair",
        T: ["feast-table", 3, 2],
        t: ["card-table", 2],
      },
    ),
    scene(
      "The Crooked Die",
      roof,
      "wood",
      `
########
#d..B..#
#.c..s.#
#ct...a#
#...c..+
#..t..c#
#f..c.l#
########
`,
      {
        d: "dartboard",
        B: ["bar-counter", 2],
        s: "bar-stool",
        a: "ale-keg",
        c: "chair",
        t: ["card-table", 2],
        f: "fireplace",
        l: "lute",
      },
    ),
  ],
  House: [
    building(
      "Townhouse",
      roof,
      floor(
        0,
        "Living rooms",
        "wood",
        `
#########
#f...#^c#
#a.r.+..#
#....#..#
##+####+#
#..t.#..#
#c...+ws#
####+####
`,
        {
          f: "fireplace",
          c: "cupboard",
          a: "armchair",
          r: "rug",
          t: ["dining-table", 2],
          w: "wood-stove",
          s: "grain-sacks",
        },
      ),
      floor(
        1,
        "Bedrooms",
        "wood",
        `
#########
#w.B.#..#
#....+..#
#m.r.#.d#
###+##+##
#b...#..#
#..c.#.t#
#########
`,
        {
          w: "wardrobe",
          B: ["double-bed", 2],
          m: "standing-mirror",
          d: "chest-of-drawers",
          r: "rug",
          b: "bed",
          c: "cradle",
          t: "bathtub",
        },
      ),
    ),
    building(
      "Merchant's residence",
      roof,
      floor(
        0,
        "Parlor",
        "marble",
        `
###########
#^..#f...p#
#...+..a..#
##+##..r..#
#s..#d....#
#..t###+###
#k..+....c#
######+####
`,
        {
          f: "fireplace",
          p: "potted-plant",
          a: "armchair",
          r: "rug",
          d: "sofa",
          s: "wood-stove",
          t: "dining-table",
          k: "cupboard",
          c: "chest",
        },
      ),
      floor(
        1,
        "Family rooms",
        "wood",
        `
###########
#....#w..b#
#..r.+....#
##+###.m..#
#....####+#
#B..c+....#
#...w#...t#
###########
`,
        {
          w: "wardrobe",
          b: "bed",
          r: "rug",
          m: "standing-mirror",
          B: ["double-bed", 2, 2],
          c: "cradle",
          t: "bathtub",
        },
      ),
    ),
  ],
  Cottage: [
    scene(
      "Hearthside",
      roof,
      "wood",
      `
#######
#b..wf#
#.....#
#r..t.#
#p..c.#
###+###
`,
      {
        b: "bed",
        w: "cupboard",
        f: "fireplace",
        r: "rug",
        p: "potted-plant",
        t: "table",
        c: "chair",
      },
    ),
    scene(
      "Herbalist's cottage",
      roofSections([0, 0, 7, 5]),
      "wood",
      `
#######,h,
#b.#ac#,|h
#..+..#,|h
#w.#.s#,,,
##+####,|,
,,::,,,p|,
,m,:::::,,
`,
      {
        h: "wildflowers",
        b: "bed",
        a: "drying-herbs",
        c: "cupboard",
        w: "wardrobe",
        s: "wood-stove",
        p: "berry-bush",
        m: "mushrooms",
      },
    ),
  ],
  Bank: [
    building(
      "Royal Exchange",
      roof,
      floor(
        -1,
        "Vault",
        "stone",
        `
###########
#c..g...gc#
#..gg.c...#
#......c..#
####!######
#h.......^#
#..a...a..#
###########
`,
        { c: "chest", g: "treasure-hoard", h: "torch", a: "suit-of-armor" },
      ),
      floor(
        0,
        "Banking hall",
        "marble",
        `
###########
#b.c...b.c#
#.........#
#T...T..#.#
#...+...#!#
#.p...p.#.#
#s.....s#.#
####+######
`,
        {
          b: "balance-scales",
          c: "coin-box",
          T: ["shop-counter", 3],
          p: "pillar",
          s: "statue",
        },
      ),
    ),
    building(
      "Guild Treasury",
      roof,
      floor(
        -1,
        "Safe deposit vault",
        "stone",
        `
#########
#ccc#..^#
#...#...#
#...!..a#
#c..#####
#...!.gg#
#cc.#ggg#
#########
`,
        { c: "chest", a: "suit-of-armor", g: "treasure-hoard" },
      ),
      floor(
        0,
        "Counting room",
        "wood",
        `
#########
#d..#c..#
#..b+...#
##+##t..#
#..p###!#
#..r....#
#s.....s#
####+####
`,
        {
          d: "writing-desk",
          b: "bookcase",
          c: "coin-box",
          t: ["shop-counter", 2],
          p: "pillar",
          r: "rug",
          s: "suit-of-armor",
        },
      ),
    ),
  ],
  Crypt: [
    scene(
      "Hall of ancestors",
      stoneCover,
      "stone",
      `
###########
#u..S....u#
#.c.....c.#
#..p...p..#
##+#####+##
#..g...g..#
#c.......c#
#####+#####
`,
      {
        u: "funerary-urn",
        S: ["sarcophagus", 2, 2],
        c: "coffin",
        g: "ghost-flame",
        p: "cobwebbed-pillar",
      },
    ),
    building(
      "Sunken ossuary",
      stoneCover,
      floor(
        -1,
        "Ossuary",
        "stone",
        `
#########
#os.#.oo#
#...+..k#
#...#...#
##+###+##
#..g#...#
#.^.#.S.#
#########
`,
        {
          o: "ossuary",
          s: "skull-pile",
          k: "skeleton-alcove",
          g: "ghost-flame",
          S: "sarcophagus",
        },
      ),
      floor(
        0,
        "Mausoleum",
        "marble",
        `
#########
#g..a..g#
#.p...p.#
#...r...#
#.p...p.#
#.......#
#..u.u..#
####+####
`,
        {
          g: "ghost-flame",
          a: "burial-slab",
          p: "pillar",
          r: "mosaic",
          u: "funerary-urn",
        },
      ),
    ),
  ],
  "Throne room": [
    scene(
      "Lion court",
      roof,
      "marble",
      `
###########
#b..t....b#
#..a..a...#
#.p..r..p.#
#....r....#
#.p..r..p.#
#....r....#
#s.......s#
#####+#####
`,
      {
        b: "lion-banner",
        t: ["throne", 2],
        a: "suit-of-armor",
        p: "pillar",
        r: "carpet",
        s: "statue",
      },
    ),
    scene(
      "Council of war",
      roof,
      "stone",
      `
#############
#b.t.b.#w..a#
#......#....#
#.c..c.+.T..#
#......#....#
##+##+####+##
#s...r.....s#
#####+#######
`,
      {
        b: "lion-banner",
        t: "throne",
        w: "weapon-rack",
        a: "suit-of-armor",
        c: "candelabra",
        T: ["war-table", 2, 2],
        r: "carpet",
        s: "pillar",
      },
    ),
  ],
  "Castle grounds": [
    scene(
      "Fortified courtyard",
      roofSections([0, 0, 5, 4], [10, 0, 5, 4]),
      "grass",
      `
###############
#b..#...f.#..b#
#..a+:::::+.a.#
##+##..:..##+##
#......:......#
#.t..::F:::..t#
#......:......#
#d..b..:..b..d#
#......:......#
#######G#######
`,
      {
        a: "weapon-rack",
        b: "lion-banner",
        f: "fountain",
        F: "statue",
        t: "archery-target",
        d: "training-dummy",
        G: "portcullis",
      },
    ),
    building(
      "Keep and drill yard",
      roofSections([3, 2, 9, 5]),
      floor(
        0,
        "Bailey",
        "grass",
        `
###############
#^..#p.t.p#w.a#
#...+.....+...#
###.###+###.###
#......:......#
#x.x...:..|||.#
#......:..d.d.#
#a..b..:....s.#
#######G#######
`,
        {
          p: "pillar",
          t: "throne",
          w: "weapon-rack",
          a: "suit-of-armor",
          x: "archery-target",
          d: "training-dummy",
          s: "shield-rack",
          b: "lion-banner",
          G: "portcullis",
        },
      ),
      floor(
        1,
        "Battlements",
        "stone",
        `
###############
#..b...x...b..#
#..#########..#
#..+.......+..#
#x.#...s...#.x#
#..#.......#..#
#..####+####..#
#b...x.......b#
###############
`,
        { b: "lion-banner", x: "ballista", s: "war-table" },
      ),
    ),
  ],
  "Wizard's tower": [
    building(
      "Starwatch spire",
      roofSections([1, 0, 7, 8], [0, 1, 9, 6]),
      floor(
        0,
        "Arcane study",
        "stone",
        `
.#######.
##b...^##
#..d....#
#b....l.#
#...r...#
#..p..p.#
##.....##
.###+###.
`,
        {
          b: "bookcase",
          d: "writing-desk",
          l: "spell-lectern",
          r: "rune",
          p: "pillar",
        },
      ),
      floor(
        1,
        "Summoning room",
        "marble",
        `
.#######.
##a....##
#..c....#
#..s..m.#
#.......#
#^....p.#
##....a##
.#######.
`,
        {
          a: "arcane-brazier",
          c: "crystal-ball",
          s: ["summoning-circle", 2, 2],
          m: "magic-mirror",
          p: "crystal-obelisk",
        },
      ),
      floor(
        2,
        "Observatory",
        "stone",
        `
.#######.
##t...m##
#...a...#
#.......#
#...o...#
#......b#
##g....##
.#######.
`,
        {
          t: "telescope",
          m: "moon-pedestal",
          a: "armillary-sphere",
          o: "orrery",
          b: "floating-books",
          g: "globe",
        },
      ),
    ),
    building(
      "Mirror tower",
      roof,
      floor(
        0,
        "Hall of mirrors",
        "marble",
        `
########
#m..m.^#
#..p...#
#m...s.#
#..r...#
#a...ma#
###+####
`,
        {
          m: "magic-mirror",
          p: "crystal-obelisk",
          s: "scrying-pool",
          r: "rune",
          a: "arcane-brazier",
        },
      ),
      floor(
        1,
        "Enchanter's loft",
        "wood",
        `
########
#b.d...#
#....r.#
#..t...#
#....e.#
#s...wb#
########
`,
        {
          b: "bookcase",
          d: "writing-desk",
          r: "staff-rack",
          t: "ritual-table",
          e: "watchful-eye",
          s: "spell-lectern",
          w: "floating-books",
        },
      ),
    ),
  ],
  Dungeon: [
    scene(
      "Jailer’s block",
      stoneCover,
      "stone",
      `
#############
#s..#s..#s..#
#...#...#...#
##g###g###g##
#h.........h#
#..c.#r..t..#
#....#.....a#
###+#########
`,
      {
        s: "straw-pallet",
        g: "cell-door",
        h: "torch",
        c: "chain-and-hook",
        r: "torture-rack",
        t: "stocks",
        a: "shackles",
      },
    ),
    scene(
      "The lever maze",
      stoneCover,
      "stone",
      `
###########
#l..#...#c#
#.#.#.#.#!#
#.#p..#...#
#.#####.#.#
#...t.#.#h#
###.#.#.#.#
#h..#...#.#
##+########
`,
      { l: "lever", p: "pressure-plate", c: "chest", h: "torch", t: "trap" },
    ),
  ],
  Ship: [
    scene(
      "River barge",
      openSky,
      "wood",
      `
~~~~~~~~~~~~~
~|a|||m|||w|~
~|..c......|~
~|.......b.|~
~|s.rr..bb.|~
~||h||_|||||~
~~~~~~_~~~~~~
`,
      {
        a: "anchor",
        m: "mast",
        w: "ships-wheel",
        c: "capstan",
        s: "furled-sail",
        r: "rope-coil",
        b: "barrel",
        h: "ships-bell",
      },
    ),
    building(
      "Privateer",
      openSky,
      floor(
        -1,
        "Cargo hold",
        "wood",
        `
~~~~~~~~~~~~~~~
~~############~
~##bb....#wcs#~
~#..a....#...#~
~#...c.^.+..t#~
~#......a#...#~
~##bb....#h.h#~
~~############~
~~~~~~~~~~~~~~~
`,
        {
          b: "barrel",
          a: "powder-keg",
          c: "crate",
          w: "wine-rack",
          s: "chest",
          t: "chart-table",
          h: "hammock",
        },
      ),
      floor(
        0,
        "Gun deck",
        "wood",
        `
~~~~~~~~~~~~~~~
~~||c||c||c|||~
~||...b......|~
~|a..m...m...|~
~|..r.......w|~
~|s......h...|~
~||...b......|~
~~||c||_||c|||~
~~~~~~~_~~~~~~~
`,
        {
          c: "cannon",
          b: "cannonballs",
          a: "anchor",
          m: "mast",
          r: "rope-coil",
          s: "furled-sail",
          w: "ships-wheel",
          h: "ships-bell",
        },
      ),
    ),
  ],
  Graveyard: [
    scene(
      "Willow rest",
      openSky,
      "grass",
      `
|||||||||||
|c..a....c|
|.h.h:h.h.|
|....:....|
|.h.x:h.x.|
|....:....|
|w.g.:.g.w|
|||||G|||||
`,
      {
        c: "cypress-tree",
        a: "weeping-angel",
        h: "headstone",
        x: "stone-cross",
        w: "wreath",
        g: "grave-mound",
        G: "cemetery-gate",
      },
    ),
    scene(
      "The last vigil",
      openSky,
      "mud",
      `
d...|.|.c.
.h..:::..h
...g.:.s..
.x...:...w
....c:..o.
.a...::...
..d...:..h
`,
      {
        d: "dead-tree",
        c: "memorial-candles",
        h: "crooked-gravestone",
        g: "open-grave",
        s: "shovel",
        x: "stone-cross",
        w: "earth-cart",
        o: "grave-obelisk",
        a: "gargoyle",
      },
    ),
  ],
  Mine: [
    scene(
      "Copper cut",
      earthCover,
      "dirt",
      `
###g###i###
#...r....p#
#c..r..o..#
##..m...###
#h..r..g.i#
#...r.b...#
####u.#####
`,
      {
        g: "gold-vein",
        i: "iron-ore",
        r: "straight-track",
        m: "mine-cart",
        p: "pickaxe",
        c: "coal-heap",
        o: "crystal-cluster",
        b: "timber-stack",
        u: "mine-support",
        h: "miners-lamp",
      },
    ),
    building(
      "The deep works",
      earthCover,
      floor(
        -1,
        "Crystal seam",
        "stone",
        `
####oo####
#o......g#
#..p..c..#
#..##....#
#..^#..o.#
##..#..###
#d..l...g#
##########
`,
        {
          o: "crystal-cluster",
          g: "gold-vein",
          p: "pickaxe",
          c: "mine-cart",
          d: "dynamite",
          l: "miners-lamp",
        },
      ),
      floor(
        0,
        "Winch house",
        "dirt",
        `
##########
#t..h..bc#
#w.......#
###.###.##
#a...l#..#
#p....+..#
#...m.#..#
###+######
`,
        {
          t: "timber-stack",
          h: "winch",
          b: "barrel",
          c: "crate",
          w: "wheelbarrow",
          a: "mine-lift",
          l: "miners-lamp",
          p: "pickaxe",
          m: "mine-support",
        },
      ),
    ),
  ],
  Blacksmith: [
    scene(
      "Hearth and hammer",
      roof,
      "stone",
      `
##########
#f..b..sh#
#....a...#
#g.a...q.#
#..w.....#
#c....i.r#
####+#####
`,
      {
        f: ["forge", 2, 2],
        b: "bellows",
        s: "sword-rack",
        h: "hammer-rack",
        a: "anvil",
        g: "grindstone",
        q: "quenching-trough",
        w: "smiths-workbench",
        c: "charcoal-bin",
        i: "steel-ingots",
        r: "armor-stand",
      },
    ),
    scene(
      "Ironworks",
      roof,
      "stone",
      `
############
#f..c.#ss.a#
#..m..+....#
#..b..#w...#
#i..q.###+##
#...a..h...#
##+#####.###
`,
      {
        f: "smelting-furnace",
        c: "crucible",
        s: "shield-rack",
        a: "anvil",
        m: "casting-molds",
        b: "bellows",
        w: "smiths-workbench",
        i: "steel-ingots",
        q: "quenching-trough",
        h: "hammer-rack",
      },
    ),
  ],
  Carpenter: [
    scene(
      "Timber yard",
      openSky,
      "dirt",
      `
||||||||||
|tt..ll..|
|....l.s.|
|w..h....|
|..h..b..|
|c.....a.|
||||..||||
`,
      {
        t: "timber-stack",
        l: "lumber",
        s: "sawhorse",
        w: "wheelbarrow",
        h: "chopping-block",
        b: "carpentry-bench",
        c: "crate",
        a: "handcart",
      },
    ),
    scene(
      "Joiner's shop",
      roof,
      "wood",
      `
#########
#l..#..t#
#...+..t#
#w..#s..#
#..b#...#
#h....a.#
####+####
`,
      {
        l: "lathe",
        t: "timber-stack",
        w: "carpentry-bench",
        s: "sawhorse",
        b: "lumber",
        h: "hammer-rack",
        a: "handcart",
      },
    ),
  ],
  Tailor: [
    scene(
      "Silk and spindle",
      roof,
      "wood",
      `
########
#ff...l#
#..m...#
#d...s.#
#..c...#
#r....d#
###+####
`,
      {
        f: "fabric-rack",
        l: "loom",
        m: "standing-mirror",
        d: "dress-form",
        s: "spinning-wheel",
        c: "shop-counter",
        r: "rug",
      },
    ),
    scene(
      "Dyers' hall",
      roof,
      "stone",
      `
###########
#d.d.#f..f#
#....#..s.#
#b...+....#
#....#.l.l#
#d.d.#....#
##+####+###
`,
      {
        d: "dye-vat",
        f: "fabric-rack",
        s: "spinning-wheel",
        l: "loom",
        b: "bucket",
      },
    ),
  ],
  Bakery: [
    scene(
      "Morning loaf",
      roof,
      "wood",
      `
########
#o..g.c#
#..t...#
#b...b.#
#..s...#
#h....a#
####+###
`,
      {
        o: ["bread-oven", 2],
        g: "grain-sacks",
        c: "cupboard",
        t: "table",
        b: "bread-basket",
        s: ["shop-counter", 2],
        h: "honey-jars",
        a: "apple-basket",
      },
    ),
    scene(
      "The flour mill",
      roof,
      "stone",
      `
###########
#og..#gggc#
#....#....#
#ot..+..b.#
##+###..t.#
#..s...b..#
#h....a..h#
#####+#####
`,
      {
        o: "bread-oven",
        g: "grain-sacks",
        c: "crate",
        t: "table",
        b: "bread-basket",
        s: ["shop-counter", 2],
        h: "honey-jars",
        a: "handcart",
      },
    ),
  ],
  "Craft workshop": [
    scene(
      "Potter's kiln",
      roof,
      "stone",
      `
########
#k...u.#
#..p...#
#b...p.#
#...t..#
#c....u#
###+####
`,
      {
        k: ["kiln", 2, 2],
        u: "funerary-urn",
        p: "pottery-wheel",
        b: "bucket",
        t: "table",
        c: "crate",
      },
    ),
    scene(
      "Cobbler and tanner",
      roof,
      "wood",
      `
##########
#t.t.#..s#
#....#c..#
#..d.+...#
#b...#.w.#
#..t.#..c#
##+###+###
`,
      {
        t: "tanning-rack",
        s: "shop-shelves",
        c: "cobblers-bench",
        d: "dye-vat",
        b: "bucket",
        w: "leatherworking-table",
      },
    ),
  ],
  "Alchemy lab": [
    scene(
      "Apothecary",
      roof,
      "wood",
      `
#########
#hc.r..b#
#.....d.#
#.t..m..#
#....#..#
#p.s.#.a#
##+######
`,
      {
        h: "drying-herbs",
        c: "reagent-cabinet",
        r: "test-tubes",
        b: "blue-potion",
        d: "distillery",
        t: ["lab-table", 2],
        m: "mortar-and-pestle",
        p: "red-potion",
        s: "balance-scales",
        a: "alembic",
      },
    ),
    scene(
      "Unstable experiments",
      roof,
      "stone",
      `
###########
#v..s.#.jc#
#..p..+...#
#.q...#b..#
#####.##+##
#a..t.....#
#d....r..s#
###+#######
`,
      {
        v: "acid-vat",
        s: "sulfur-crystals",
        j: "specimen-jar",
        c: "reagent-cabinet",
        p: "potion-spill",
        q: "cauldron",
        b: "beaker",
        a: "alembic",
        t: ["lab-table", 2],
        d: "distillery",
        r: "test-tubes",
      },
    ),
  ],
  Shop: [
    scene(
      "General store",
      roof,
      "wood",
      `
#########
#ss..gbc#
#..T....#
#f....h.#
#..d....#
#a.....w#
####+####
`,
      {
        s: "shop-shelves",
        g: "grain-sacks",
        b: "barrel",
        c: "coin-box",
        T: ["shop-counter", 2],
        f: "fabric-rack",
        h: "honey-jars",
        d: "display-case",
        a: "apple-basket",
        w: "cheese-wheels",
      },
    ),
    scene(
      "Riverside market",
      openSky,
      "stone",
      `
~===h===h===
~.m..v:.m..s
~.f...:...w.
~..:::::::::
~.b...:...g.
~a.m..:.t..p
~.....:....s
`,
      {
        h: "handcart",
        m: ["market-stall", 2],
        v: "vegetable-crate",
        s: "shop-sign",
        f: "fish-tray",
        w: "cheese-wheels",
        b: "bread-basket",
        g: "grain-sacks",
        a: "apple-basket",
        t: "trade-goods",
        p: "spice-display",
      },
    ),
  ],
  Library: [
    scene(
      "Reading room",
      roof,
      "wood",
      `
###########
#bbbl.bbbb#
#....g....#
#s..t..t..#
#...c..c..#
#s........#
#d...r...a#
#####+#####
`,
      {
        b: "bookcase",
        l: "library-ladder",
        g: "globe",
        s: "scroll-rack",
        t: ["reading-table", 2],
        c: "reading-chair",
        d: "writing-desk",
        r: "rug",
        a: "floor-lamp",
      },
    ),
    building(
      "Restricted archives",
      roof,
      floor(
        -1,
        "Rare books",
        "stone",
        `
#########
#s.....s#
#..l.m..#
#b..b..b#
###!#####
#d.....^#
#i.....h#
#########
`,
        {
          s: "scroll-rack",
          b: "bookcase",
          m: "map-cabinet",
          l: "lectern",
          d: "writing-desk",
          i: "inkwell",
          h: "floor-lamp",
        },
      ),
      floor(
        0,
        "Stacks",
        "wood",
        `
#########
#bb..bbl#
#..t....#
#s...ss.#
#.......#
#d..r...#
#g....c.#
####+####
`,
        {
          b: "bookcase",
          l: "library-ladder",
          t: "reading-table",
          s: "low-bookshelf",
          d: "writing-desk",
          r: "rug",
          g: "globe",
          c: "reading-chair",
        },
      ),
    ),
  ],
  Forest: [
    scene(
      "Brook crossing",
      openSky,
      "grass",
      `
to...~~..tf.
.b...~~....o
..r..~~.m..t
:::::__:::::
s....~~..r..
.t.f.~~....o
o..b.~~.t..s
`,
      {
        t: "tree",
        o: "birch-tree",
        b: "berry-bush",
        f: "fern",
        r: "mossy-rock",
        m: "mushrooms",
        s: "stump",
      },
    ),
    scene(
      "The old grove",
      openSky,
      "grass",
      `
tt.d.c.tt
b.f...f.o
t..mmm..t
..m...m..
t.m.r.m.t
..m...m..
b..mmm..o
t.l...f.t
ot..:..to
`,
      {
        t: "spruce-tree",
        o: "maple-tree",
        d: "dead-tree",
        c: "tree",
        b: "berry-bush",
        f: "fern",
        m: "mushrooms",
        r: "rune",
        l: "fallen-log",
      },
    ),
  ],
  "Forest camp": [
    scene(
      "Ranger bivouac",
      openSky,
      "grass",
      `
t...f...t
..a...b..
..r...b.t
....c....
.s....w..
t.l...p.t
..t.:..f.
`,
      {
        t: "spruce-tree",
        f: "fern",
        a: ["tent", 2],
        b: "bedroll",
        r: "backpack",
        c: "campfire",
        s: "stump",
        w: "firewood",
        l: "fallen-log",
        p: "stew-pot",
      },
    ),
    scene(
      "Caravan halt",
      openSky,
      "grass",
      `
t...p...h.ht
.w....b...a.
....:::.c...
.g..:f:...b.
....:::..s..
.w....:..k.t
..t...:..t..
`,
      {
        t: "tree",
        p: ["pavilion", 2, 2],
        h: "hitching-post",
        w: ["covered-wagon", 2],
        b: "bedroll",
        a: "hay-bale",
        c: "crate",
        g: "trade-goods",
        f: "campfire",
        s: "spit-roast",
        k: "bucket",
      },
    ),
  ],
  "Ancient ruin": [
    scene(
      "The lost forum",
      openSky,
      "grass",
      `
rw..a...wr
w.======.w
..p....p..
..==mm==.c
f.==mm==..
..p....p..
w.======.w
hr..u...rr
`,
      {
        r: "rubble",
        w: "ruined-wall",
        a: "ruined-altar",
        p: "vine-column",
        m: "mosaic",
        c: "fallen-column",
        f: "broken-pottery",
        h: "stone-head",
        u: "ruined-arch",
      },
    ),
    scene(
      "Drowned temple",
      openSky,
      "mud",
      `
~~w..g..ww~
~.r..=..p.~
~..=====..~
~~.==s==.~~
~~.=====.~~
~p...=..r.~
~..h.u...w~
~~~..=..~~~
`,
      {
        w: "ruined-wall",
        g: "stele",
        r: "broken-statue",
        p: "vine-column",
        s: "sundial",
        h: "stone-head",
        u: "ruined-arch",
      },
    ),
  ],
  Church: [
    scene(
      "Wayside chapel",
      roof,
      "stone",
      `
#########
#w.a..cw#
#.......#
#pp...pp#
#...r...#
#pp...pp#
#...r...#
#f.....v#
####+####
`,
      {
        w: "stained-glass",
        a: ["altar", 2],
        c: "chalice",
        p: "pew",
        r: "carpet",
        f: "baptismal-font",
        v: "votive-candles",
      },
    ),
    building(
      "Abbey of dawn",
      roof,
      floor(
        0,
        "Sanctuary",
        "marble",
        `
#############
#s.w..a..w.s#
#...p...c...#
###+#####+###
#o....r....^#
#.b.b...b.b.#
#.....r.....#
#.b.b...b.b.#
#f....r....v#
######+######
`,
        {
          s: "angel-statue",
          w: "stained-glass",
          a: "altar",
          p: "pulpit",
          c: "candelabra",
          o: "pipe-organ",
          r: "carpet",
          b: "pew",
          f: "baptismal-font",
          v: "votive-candles",
        },
      ),
      floor(
        1,
        "Bell gallery",
        "wood",
        `
#############
#b...#s#...b#
#....#.#....#
#..p..r..p..#
#...........#
##+##...##+##
#..c#...#c..#
#...#...#...#
#w..#...#..w#
#############
`,
        {
          b: "church-bell",
          s: "sun-banner",
          p: "pillar",
          r: "rug",
          c: "chest",
          w: "stained-glass",
        },
      ),
    ),
  ],
  "Animal den": [
    scene(
      "Wolf hollow",
      earthCover,
      "dirt",
      `
##b##..##
#s..h..g#
#...##..#
#.p..b..#
##..n..n#
.t.p...##
....p.#..
`,
      {
        b: "boulder",
        s: "bearskin",
        h: "cave-mouth",
        g: "gnawed-bones",
        p: "paw-prints",
        n: "straw-nest",
        t: "scratched-tree",
      },
    ),
    scene(
      "Spider nursery",
      earthCover,
      "stone",
      `
###w###w##
#e.w.c..e#
#...w....#
#c###..###
#..s....w#
#w....c.e#
##...#####
`,
      { e: "spider-eggs", w: "spider-web", c: "cocoon", s: "skeleton" },
    ),
  ],
  Sewer: [
    scene(
      "Floodgates",
      stoneCover,
      "stone",
      `
####G######
#v..~...p.#
#..d~.b...#
o~~~=~~~~~o
#s..~..r..#
#..g~....t#
##+#####.##
`,
      {
        G: "sluice-gate",
        v: "valve",
        p: "bent-pipe",
        d: "drain",
        b: "waste-barrel",
        o: "outflow-pipe",
        s: "slime",
        r: "rat-nest",
        g: "sewer-grate",
        t: "trash-heap",
      },
    ),
    scene(
      "Smugglers' conduit",
      stoneCover,
      "stone",
      `
###o######
#b.~..c..#
#..~....r#
##.~~~~~##
#..#..=..#
#m.#..~..G
#..+..~.s#
##+###o###
`,
      {
        o: "outflow-pipe",
        b: "waste-barrel",
        c: "crate",
        r: "rat-nest",
        m: "manhole",
        G: "sewer-gate",
        s: "slime",
      },
    ),
  ],
  Castle: [
    building(
      "Gatehouse",
      roof,
      floor(
        0,
        "Checkpoint",
        "stone",
        `
###########
#w..#.#..a#
#.^.#.#...#
#...+.+...#
#####.#####
#d..#.#..d#
#...+.+..s#
#####G#####
`,
        {
          w: "weapon-rack",
          a: "suit-of-armor",
          d: "training-dummy",
          s: "shield-rack",
          G: "portcullis",
        },
      ),
      floor(
        1,
        "Guard walk",
        "stone",
        `
###########
#b..x..x.b#
#.........#
###.###.###
#...#w#...#
#...+.+...#
#a..#.#..a#
###########
`,
        { b: "lion-banner", x: "ballista", w: "weapon-rack", a: "battlement" },
      ),
    ),
    building(
      "The red keep",
      roof,
      floor(
        -1,
        "Armory",
        "stone",
        `
#############
#ww..#.....s#
#....+..a...#
#ss..#..w...#
######!######
#c......#..^#
#.t..t..+...#
#############
`,
        {
          w: "weapon-rack",
          s: "shield-rack",
          a: "armor-stand",
          c: "chest",
          t: "treasure-hoard",
        },
      ),
      floor(
        0,
        "Great hall",
        "stone",
        `
#############
#^..#b.t.b..#
#...+.......#
#...#p...p..#
##+####+#####
#w..#....s#.#
#...+.....+.#
#######G#####
`,
        {
          b: "lion-banner",
          t: "throne",
          p: "pillar",
          w: "weapon-rack",
          s: "suit-of-armor",
          G: "portcullis",
        },
      ),
      floor(
        1,
        "Royal chambers",
        "marble",
        `
#############
#...#c..B..c#
#...+.......#
#p..#..r...w#
##+####+#####
#a..#......m#
#..d+..s....#
#############
`,
        {
          c: "candelabra",
          B: ["canopy-bed", 2, 2],
          p: "potted-plant",
          w: "wardrobe",
          r: "rug",
          a: "armchair",
          d: "writing-desk",
          m: "standing-mirror",
          s: "sofa",
        },
      ),
    ),
  ],
  Stable: [
    scene(
      "Roadside stalls",
      roof,
      "dirt",
      `
###########
#a.|a.|a..#
#..|..|...#
#|..|..|..#
#....h....#
#w.......b#
####..#####
`,
      { a: "hay-bale", h: "hitching-post", w: "wheelbarrow", b: "bucket" },
    ),
    scene(
      "Coach house",
      roof,
      "wood",
      `
############
#t..#a..|.h#
#...+...|..#
#.w.#a..|..#
#...##.##.##
#c.......b.#
###..#######
`,
      {
        t: "timber-stack",
        a: "hay-bale",
        h: "hitching-post",
        w: ["covered-wagon", 2, 2],
        c: "handcart",
        b: "bucket",
      },
    ),
  ],
} satisfies Record<string, MapPreset[]>;
