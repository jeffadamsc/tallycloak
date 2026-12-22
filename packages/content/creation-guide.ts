// Short player-facing introductions. IDs point to the ancestry and heritage
// tables on Archives of Nethys. Numbers for boosts and base stats come from creation.ts.
export const ancestryGuide = new Map<string, [number, string]>([
  [
    "Human",
    [
      64,
      "A human might draw on many cultures, trades and traditions over a short, eventful lifetime.",
    ],
  ],
  [
    "Dwarf",
    [
      59,
      "Many dwarves carry the stories of their clans and underground homelands into the surface world.",
    ],
  ],
  [
    "Elf",
    [
      60,
      "Elves live for centuries. Their surroundings can shape their appearance and senses over generations.",
    ],
  ],
  [
    "Gnome",
    [
      61,
      "Gnomes have roots in the First World. New experiences help keep their colors and spirits bright.",
    ],
  ],
  [
    "Goblin",
    [
      62,
      "Goblin communities pass on history through songs, daring exploits and stories of survival.",
    ],
  ],
  [
    "Halfling",
    [
      63,
      "Halflings often find strength in close communities, even on the road far from home.",
    ],
  ],
  [
    "Leshy",
    [65, "A nature spirit inhabits a living body grown from plants or fungi."],
  ],
  [
    "Orc",
    [
      66,
      "Orcs often earn standing through determination and deeds that protect their communities.",
    ],
  ],
  [
    "Catfolk",
    [
      77,
      "Also known as amurruns, these feline people often see themselves as guardians of the natural world.",
    ],
  ],
  [
    "Hobgoblin",
    [
      78,
      "Hobgoblins have long traditions of military organization, discipline and collective effort.",
    ],
  ],
  [
    "Kholo",
    [
      79,
      "These hyena-like people keep close clan ties. Cooperation and resourcefulness help their families survive.",
    ],
  ],
  [
    "Kobold",
    [
      80,
      "Kobolds build warrens together. Powerful creatures or magic near the nest can shape a hatchling’s gifts.",
    ],
  ],
  [
    "Lizardfolk",
    [
      81,
      "Iruxi preserve knowledge of the stars, the seasons and the ancestors who came before them.",
    ],
  ],
  [
    "Ratfolk",
    [
      82,
      "Ysoki build intricate warrens and share goods, skills and discoveries across trading routes.",
    ],
  ],
  [
    "Tengu",
    [
      83,
      "These birdfolk travel widely, trading stories and techniques. Sailors tell tales of their power over ill luck.",
    ],
  ],
  [
    "Tripkee",
    [
      84,
      "These small, frog-like people make homes among the waterways and trees of tropical forests.",
    ],
  ],
  [
    "Athamaru",
    [
      71,
      "Amphibious people whose communities cultivate the living reefs they call home.",
    ],
  ],
  [
    "Awakened Animal",
    [
      72,
      "Magic has given an animal the ability to reason and speak. Its size and habitat still matter.",
    ],
  ],
  [
    "Centaur",
    [
      73,
      "With a humanoid torso and an equine body, a centaur has a distinctive relationship with travel and terrain.",
    ],
  ],
  [
    "Merfolk",
    [
      74,
      "Merfolk build societies beneath the waves. On land, consider mobility and access to water.",
    ],
  ],
  [
    "Minotaur",
    [
      75,
      "These horned people have a deep connection to winding paths and the mysteries of labyrinths.",
    ],
  ],
  [
    "Surki",
    [
      76,
      "Insect-like people who feed on magic and can develop new physical adaptations.",
    ],
  ],
]);

export const classGuide = new Map<string, string>([
  [
    "Fighter",
    "Specialize in weapons, accurate attacks and reactions that punish openings.",
  ],
  [
    "Ranger",
    "Hunt a particular target and use your edge to track it or bring it down.",
  ],
  [
    "Rogue",
    "Create openings for sneak attacks and develop a wide range of skills.",
  ],
  ["Wizard", "Study a spellbook and prepare arcane spells for the day ahead."],
  [
    "Cleric",
    "Channel a deity’s power through prepared divine spells and a healing or harmful font.",
  ],
  [
    "Druid",
    "Draw on nature for primal spells and follow an order tied to the natural world.",
  ],
  [
    "Bard",
    "Use performances and occult spells to inspire allies and hinder enemies.",
  ],
  [
    "Witch",
    "Learn spells through a familiar and a mysterious patron. Hexes give your magic a personal touch.",
  ],
  [
    "Alchemist",
    "Prepare mixtures and improvise bombs, elixirs or other alchemical tools.",
  ],
  [
    "Barbarian",
    "Enter a rage to deliver powerful attacks shaped by your instinct.",
  ],
  [
    "Champion",
    "Protect allies with reactions and follow the tenets of your cause.",
  ],
  [
    "Investigator",
    "Pursue leads and work out the likely result of an attack before committing to it.",
  ],
  ["Monk", "Combine mobility, stances and rapid unarmed strikes."],
  [
    "Oracle",
    "Draw divine magic from a mystery and weigh the cost of a growing curse.",
  ],
  [
    "Sorcerer",
    "Cast spells spontaneously from a repertoire shaped by your bloodline.",
  ],
  [
    "Swashbuckler",
    "Earn panache with daring maneuvers and spend it on a finisher.",
  ],
  [
    "Animist",
    "Commune with apparitions to change which divine spells and powers you can call on.",
  ],
  [
    "Exemplar",
    "Move a spark of divinity between your ikons to unleash different powers.",
  ],
  ["Commander", "Coordinate allies with tactics and battlefield signals."],
  [
    "Guardian",
    "Draw attacks away from allies and absorb blows meant for them.",
  ],
  [
    "Gunslinger",
    "Combine precise shots with reloads and techniques from your way.",
  ],
  ["Inventor", "Modify a signature invention and push it beyond safe limits."],
  [
    "Kineticist",
    "Channel elemental power through a gate to shape attacks, defenses and terrain.",
  ],
  [
    "Magus",
    "Deliver a spell through a weapon strike, then recharge Spellstrike.",
  ],
  [
    "Necromancer",
    "Create disposable undead thralls to fuel spells and control the battlefield.",
  ],
  ["Psychic", "Empower special cantrips and unleash bursts of occult power."],
  ["Runesmith", "Trace, etch and invoke runes for magical effects."],
  [
    "Summoner",
    "Share actions and Hit Points with a powerful companion called an eidolon.",
  ],
  [
    "Thaumaturge",
    "Find an enemy’s vulnerability and exploit it with esoteric objects and implements.",
  ],
]);

// Heritage descriptions supplement the existing specific records in heritages.ts.
export const heritageGuide = new Map<string, string>([
  [
    "Skilled Human",
    "Devote yourself to a specialty. Train in one extra skill and become Expert in it at level 5.",
  ],
  [
    "Versatile Human",
    "A broad education gives you an extra level 1 general feat.",
  ],
  [
    "Ancient-Blooded Dwarf",
    "Ancestral resistance lets you react to magic with Call on Ancient Blood.",
  ],
  [
    "Death Warden Dwarf",
    "Guardians of the dead turn successful saves against void effects or effects from undead into critical successes.",
  ],
  [
    "Forge Dwarf",
    "Life at the forge grants fire resistance equal to half your level (minimum 1) and better tolerance of heat.",
  ],
  [
    "Rock Dwarf",
    "Plant your feet for a +2 circumstance bonus against attempts to move you or knock you down.",
  ],
  [
    "Strong-Blooded Dwarf",
    "A hardy constitution gives poison resistance and helps you recover from ongoing poisons.",
  ],
  [
    "Arctic Elf",
    "Winters in the far north grant cold resistance equal to half your level (minimum 1) and better tolerance of cold.",
  ],
  ["Cavern Elf", "Years in unlit tunnels have given you darkvision."],
  [
    "Seer Elf",
    "Sense magic with an innate Detect Magic cantrip. Gain +1 circumstance to Identify Magic and decipher magical writing.",
  ],
  [
    "Woodland Elf",
    "Move through the canopy. Climbing vegetation carries you half your Speed on success or full Speed on a critical success.",
  ],
  [
    "Ancient Elf",
    "A long life gave you time to study another class. Choose a qualifying multiclass dedication early.",
  ],
  [
    "Whisper Elf",
    "Sensitive ears grant +2 circumstance when Seeking unseen creatures by sound.",
  ],
  [
    "Chameleon Gnome",
    "Shift the colors and patterns of your skin and hair to suit your surroundings.",
  ],
  [
    "Fey-Touched Gnome",
    "Your ties to the First World grant an innate primal cantrip.",
  ],
  [
    "Sensate Gnome",
    "An unusually sensitive nose helps you locate creatures by scent.",
  ],
  ["Umbral Gnome", "Your connection to shadow grants darkvision."],
  [
    "Wellspring Gnome",
    "Draw innate cantrip magic from an arcane, divine or occult source.",
  ],
  [
    "Charhide Goblin",
    "Fire-hardened skin resists burns and helps you put out persistent flames.",
  ],
  [
    "Irongut Goblin",
    "Scavenge meals from refuse and eat or drink even while sickened.",
  ],
  [
    "Razortooth Goblin",
    "Use your teeth for a finesse jaws attack dealing 1d6 piercing damage.",
  ],
  [
    "Snow Goblin",
    "A thick coat protects you from the cold and grants cold resistance.",
  ],
  [
    "Unbreakable Goblin",
    "A resilient body grants 10 ancestry HP and softens falls.",
  ],
  [
    "Gutsy Halfling",
    "Your nerve turns a successful save against an emotion effect into a critical success.",
  ],
  [
    "Hillock Halfling",
    "A good snack improves recovery during rest and treatment.",
  ],
  [
    "Jinxed Halfling",
    "Twist another creature’s luck with Jinx. You cannot take Halfling Luck.",
  ],
  [
    "Nomadic Halfling",
    "Life on the road teaches you two additional languages and improves Multilingual.",
  ],
  ["Twilight Halfling", "Life at dusk gives you low-light vision."],
  [
    "Wildwood Halfling",
    "Slip through brush and fungi without slowing for ordinary difficult terrain.",
  ],
  ["Fruit Leshy", "Grow a fruit that another creature can eat to recover HP."],
  [
    "Fungus Leshy",
    "Your fungal body grants darkvision and replaces the plant trait with fungus.",
  ],
  [
    "Gourd Leshy",
    "Keep a small object inside your hollow head for quick access.",
  ],
  ["Leaf Leshy", "Drift gently to the ground and take no falling damage."],
  [
    "Cactus Leshy",
    "Use your spines for a finesse attack dealing 1d6 piercing damage.",
  ],
  ["Lotus Leshy", "Walk on still water at half Speed."],
  [
    "Root Leshy",
    "Your roots help you resist forced movement and attempts to knock you down.",
  ],
  [
    "Seaweed Leshy",
    "Breathe underwater and swim 20 feet. Reduce land Speed by 5 feet.",
  ],
  [
    "Vine Leshy",
    "Your tendrils turn a successful Climb check into a critical success.",
  ],
  [
    "Badlands Orc",
    "An arid homeland has taught your body to handle extreme heat.",
  ],
  [
    "Battle-Ready Orc",
    "Battle drills grant training in Intimidation and the Intimidating Glare feat.",
  ],
  [
    "Deep Orc",
    "Underground explorers gain Combat Climber and Terrain Expertise for underground terrain.",
  ],
  [
    "Grave Orc",
    "Familiarity with death grants +1 circumstance on saves against death and void effects.",
  ],
  [
    "Hold-Scarred Orc",
    "Surviving brutal trials gives you 12 ancestry HP and Diehard.",
  ],
  [
    "Winter Orc",
    "Your people thrive in freezing climates. You gain cold resistance.",
  ],
  [
    "Clawed Catfolk",
    "Retractable claws give you an agile, finesse slashing attack.",
  ],
  [
    "Hunting Catfolk",
    "Track nearby creatures with imprecise scent out to 30 feet.",
  ],
  [
    "Jungle Catfolk",
    "Move through dense undergrowth with fewer terrain penalties.",
  ],
  [
    "Nine Lives Catfolk",
    "Remarkable luck improves recovery checks and grants Diehard.",
  ],
  [
    "Winter Catfolk",
    "Insulating fur grants cold resistance and protects against harsh winters.",
  ],
  [
    "Elfbane Hobgoblin",
    "An inherited defense against spellcasters grants the Resist Elf Magic reaction.",
  ],
  [
    "Smokeworker Hobgoblin",
    "Practice in smoky air helps you target creatures obscured by smoke.",
  ],
  [
    "Warmarch Hobgoblin",
    "Long marches let you Hustle for twice the usual duration.",
  ],
  [
    "Great Kholo",
    "A powerful build gives 10 ancestry HP and +1 circumstance to Reposition, Shove or Trip.",
  ],
  [
    "Sweetbreath Kholo",
    "A pleasant scent helps you Make an Impression on anyone who can smell it.",
  ],
  [
    "Witch Kholo",
    "A gift for mimicry grants an innate Figment cantrip and helps with vocal deception.",
  ],
  [
    "Elementheart Kobold",
    "Your warren’s elemental influence grants resistance based on the chosen element.",
  ],
  ["Strongjaw Kobold", "A powerful bite gives you a finesse jaws attack."],
  [
    "Venomtail Kobold",
    "Secrete venom from a tail spur with the Tail Toxin action.",
  ],
  ["Wetlander Lizardfolk", "Life in the marsh grants a swim Speed of 15 feet."],
  [
    "Cliffscale Lizardfolk",
    "Gripping scales turn a successful Climb check into a critical success.",
  ],
  [
    "Frilled Lizardfolk",
    "Flash a colorful neck frill to menace an opponent with Threatening Approach.",
  ],
  [
    "Desert Rat",
    "Run on all fours at 30 feet with both hands free. Heat is easier to bear and cold is harder.",
  ],
  ["Longsnout Rat", "A keen nose lets you locate nearby creatures by scent."],
  [
    "Sewer Rat",
    "Exposure to filth turns successful saves against disease and poison into critical successes.",
  ],
  [
    "Shadow Rat",
    "An uncanny appearance gives you training in Intimidation or a replacement skill.",
  ],
  [
    "Tunnel Rat",
    "A compact frame helps you squeeze and travel through tight spaces.",
  ],
  [
    "Jinxed Tengu",
    "Your knack for absorbing misfortune can reduce the doomed condition.",
  ],
  ["Skyborn Tengu", "Glide safely down without taking falling damage."],
  [
    "Stormtossed Tengu",
    "Weathering storms lets you target creatures concealed by rain or fog more easily.",
  ],
  [
    "Thickskin Tripkee",
    "Tough skin grants 8 ancestry HP and +1 circumstance on saves against disease and poison.",
  ],
  [
    "Stickytoe Tripkee",
    "Adhesive toe pads turn a successful Climb check into a critical success.",
  ],
]);
