import { isAmp } from "./spell-grants.ts";

// Base statistics from the individual spell entries
// linked by spellRules. Only fixed, explicitly specified limits go here.
// A missing field does not imply unlimited targets or a range of zero.
export type SpellLimits = {
  feet?: number;
  miles?: number;
  range?: string;
  area?: string;
  targets?: number;
  additional?: number;
};
const base = new Map<string, SpellLimits>();
function group(limits: SpellLimits, ...names: string[]) {
  for (const key of names) base.set(key, limits);
}
group({ range: "touch", targets: 1 }, "claim curse");
group({ area: "10-foot burst" }, "dispelling globe");
group(
  { area: "10-foot emanation" },
  "bane",
  "incendiary aura",
  "noxious vapors",
);
group({ area: "100-foot emanation" }, "impaling briars", "storm lord");
group({ area: "120-foot line" }, "arctic rift", "lightning bolt");
group(
  { area: "15-foot cone" },
  "breathe fire",
  "chilling spray",
  "cry of destruction",
  "dazzling flash",
  "dizzying colors",
  "haunting hymn",
  "pummeling rubble",
  "qi blast",
  "spray of stars",
);
group(
  { area: "15-foot emanation" },
  "angelic halo",
  "bless",
  "captivating adoration",
  "destructive aura",
  "localized quake",
  "protector's sphere",
);
group({ area: "20-foot emanation", targets: 1 }, "rebuke death");
group({ area: "30-foot burst" }, "anointed ground");
group(
  { area: "30-foot cone" },
  "crashing wave",
  "dragon breath",
  "eradicate undeath",
  "vampiric exsanguination",
  "vomit swarm",
  "wave of despair",
  "weapon storm",
);
group({ area: "30-foot emanation", additional: 5 }, "shared invisibility");
group({ area: "30-foot emanation", targets: 2 }, "collective transposition");
group(
  { area: "30-foot emanation" },
  "detect magic",
  "detect scrying",
  "dirge of doom",
  "glimpse the truth",
  "spiral of horrors",
  "spirit sense",
  "synaptic pulse",
);
group({ area: "30-foot line" }, "grim tendrils");
group({ area: "40-foot burst" }, "overwhelming presence");
group({ area: "40-foot emanation" }, "divine decree", "wails of the damned");
group(
  { area: "5-foot emanation" },
  "aberrant whispers",
  "gale blast",
  "pied piping",
  "protective wards",
  "reaper's lantern",
);
group({ area: "60-foot cone" }, "chthonian wrath", "spirit song");
group(
  { area: "60-foot emanation" },
  "counter performance",
  "courageous anthem",
  "ghostly tragedy",
  "rallying anthem",
  "song of marching",
  "song of strength",
  "triple time",
);
group(
  { area: "60-foot line" },
  "gust of wind",
  "hydraulic torrent",
  "massacre",
);
group({ feet: 0 }, "create water", "creation");
group(
  { feet: 10, targets: 1 },
  "prestidigitation",
  "puff of poison",
  "raise dead",
);
group(
  { feet: 100, area: "20-foot burst", targets: 1 },
  "unrelenting observation",
);
group({ feet: 100, area: "20-foot burst" }, "thunderburst");
group({ feet: 100, area: "30-foot radius" }, "punishing winds");
group({ feet: 100, area: "5-foot burst" }, "ranger's bramble");
group({ feet: 100, targets: 1 }, "d\u00e9j\u00e0 vu", "weapon of judgment");
group({ feet: 100, targets: 5 }, "fabricated truth");
group({ feet: 1000, area: "60-foot burst" }, "cataclysm");
group({ feet: 100 }, "commanding lash");
group({ feet: 10 }, "cleanse cuisine", "zeal for battle");
group(
  { feet: 120, area: "10-foot burst" },
  "animated assault",
  "calm",
  "hypnotize",
  "invoke spirits",
  "revealing light",
  "vibrant pattern",
);
group({ feet: 120, area: "2 \u00d7 10-foot burst" }, "corrosive muck");
group(
  { feet: 120, area: "20-foot burst" },
  "confusing colors",
  "darkness",
  "divine immolation",
  "divine wrath",
  "entangling flora",
  "ice storm",
  "lightning storm",
  "mist",
  "slither",
  "sudden blight",
  "toxic cloud",
);
group({ feet: 120, area: "30-foot burst" }, "downpour", "gravity well");
group({ feet: 120, area: "5-foot burst" }, "swamp of sloth");
group({ feet: 120, area: "5-foot radius" }, "volcanic eruption");
group({ feet: 120, area: "500-foot burst", targets: 5 }, "nature's enmity");
group({ feet: 120, area: "60-foot burst" }, "blessed boundary", "planar seal");
group(
  { feet: 120, targets: 1 },
  "acid grip",
  "animal vision",
  "canticle of everlasting grief",
  "chilling darkness",
  "detonate magic",
  "disintegrate",
  "dispel magic",
  "drop dead",
  "dull ambition",
  "earthbind",
  "final sacrifice",
  "force barrage",
  "holy light",
  "message",
  "moonbeam",
  "petrify",
  "spiritual armament",
  "spiritual epidemic",
  "telekinetic haul",
  "tempt fate",
  "thoughtful gift",
  "thunderstrike",
  "vision of death",
  "warp mind",
);
group({ feet: 120, targets: 5 }, "unfathomable song");
group(
  { feet: 120 },
  "animal messenger",
  "arcane countermeasure",
  "enthrall",
  "gate",
  "ghostly carrier",
  "light",
  "phantasmagoria",
  "spiritual guardian",
  "translocate",
  "wall of fire",
  "wall of ice",
  "wall of stone",
  "wall of wind",
);
group({ feet: 15, targets: 1 }, "artistic flourish");
group({ feet: 15, targets: 8 }, "chameleon coat");
group({ feet: 20, additional: 5 }, "migration");
group({ feet: 30, additional: 5 }, "primal herd");
group({ feet: 30, additional: 9 }, "soothing ballad");
group({ feet: 30, area: "10-foot burst" }, "noise blast", "web");
group({ feet: 30, area: "20-foot burst" }, "field of life", "ring of truth");
group({ feet: 30, area: "30-foot burst" }, "fey glamour");
group({ feet: 30, area: "30-foot cone" }, "elemental blast");
group(
  { feet: 30, area: "5-foot burst" },
  "appearance of wealth",
  "caustic blast",
  "creative splash",
  "faerie dust",
  "mad monkeys",
  "sleep",
  "whirling flames",
);
group({ feet: 30, targets: 10 }, "unfettered pack", "zealous conviction");
group(
  { feet: 30, targets: 1 },
  "allegro",
  "banishment",
  "bind undead",
  "bit of luck",
  "blindness",
  "blistering invective",
  "blood vendetta",
  "blood ward",
  "brain drain",
  "celestial brand",
  "champion's sacrifice",
  "charitable urge",
  "charm",
  "charming push",
  "claim undead",
  "clinging ice",
  "cloak of colors",
  "command",
  "confusion",
  "containment",
  "crisis of faith",
  "curse of death",
  "cursed metamorphosis",
  "deafness",
  "delay affliction",
  "delusional pride",
  "detect poison",
  "diabolic edict",
  "discern secrets",
  "disguise magic",
  "dominate",
  "drain life",
  "dreamer's call",
  "duplicate foe",
  "eldritch lance",
  "electric arc",
  "elemental betrayal",
  "elemental toss",
  "enfeeble",
  "enlarge",
  "enlarge companion",
  "evil eye",
  "execute",
  "fatal aria",
  "fear",
  "forbidding ward",
  "force bolt",
  "fortify summoning",
  "glutton's jaws",
  "guidance",
  "hallucination",
  "haste",
  "healer's blessing",
  "hidden mind",
  "hunter's vision",
  "hymn of healing",
  "ignition",
  "ill omen",
  "illusory disguise",
  "impaling spike",
  "implosion",
  "interstellar void",
  "jealous hex",
  "knock",
  "laughing fit",
  "leaden steps",
  "life boost",
  "life link",
  "live wire",
  "loremaster's etude",
  "magic hide",
  "malicious shadow",
  "marvelous mount",
  "mask of terror",
  "mind probe",
  "mind reading",
  "mystic beacon",
  "needle of vengeance",
  "never mind",
  "nudge fate",
  "overstuff",
  "paralyze",
  "paranoia",
  "personal blizzard",
  "phantom pain",
  "planar tether",
  "possession",
  "quandary",
  "read aura",
  "read fate",
  "restorative moment",
  "retributive pain",
  "rewrite memory",
  "scramble body",
  "seize soul",
  "share life",
  "shared nightmare",
  "shatter",
  "shrink",
  "shroud of night",
  "slow",
  "soothe",
  "soothing mist",
  "soothing words",
  "soul siphon",
  "spellwrack",
  "spirit blast",
  "spirit link",
  "stabilize",
  "stoke the heart",
  "stupefy",
  "subconscious suggestion",
  "suggestion",
  "sweet dream",
  "symphony of the unfettered heart",
  "synesthesia",
  "tangle vine",
  "telekinetic hand",
  "telekinetic projectile",
  "tempest surge",
  "translate",
  "trickster's twin",
  "vampiric maiden",
  "veil of dreams",
  "vitality lash",
  "void warp",
  "waking nightmare",
  "wilding word",
  "word of freedom",
  "you're mine",
);
group({ feet: 30, targets: 2 }, "flurry of claws");
group(
  { feet: 30, targets: 5 },
  "moon frenzy",
  "scintillating safeguard",
  "water breathing",
);
group(
  { feet: 30 },
  "concordant choir",
  "cozy cabin",
  "create food",
  "figment",
  "floating flame",
  "grease",
  "infuse vitality",
  "lifewood cage",
  "moonlight bridge",
  "planar palace",
  "project image",
  "protector tree",
  "protector's sacrifice",
  "revival",
  "safeguard secret",
  "scatter scree",
  "schadenfreude",
  "spout",
  "summon animal",
  "summon celestial",
  "summon construct",
  "summon dragon",
  "summon elemental",
  "summon entity",
  "summon fey",
  "summon fiend",
  "summon giant",
  "summon lesser servitor",
  "summon monitor",
  "summon plant or fungus",
  "summon undead",
  "unity",
  "wall of force",
);
group({ feet: 5, targets: 8 }, "interplanar teleport");
group(
  { feet: 500, area: "20-foot burst" },
  "fireball",
  "holy cascade",
  "illusory object",
);
group(
  { feet: 500, area: "30-foot burst" },
  "illusory scene",
  "phantasmal calamity",
  "visions of danger",
);
group({ feet: 500, area: "4 \u00d7 40-foot burst" }, "falling stars");
group({ feet: 500, area: "40-foot burst" }, "tangling creepers");
group({ feet: 500, area: "50-foot burst" }, "mirage");
group(
  { feet: 500, area: "60-foot burst" },
  "earthquake",
  "eclipse burst",
  "sunburst",
);
group(
  { feet: 500, targets: 1 },
  "hand of the apprentice",
  "locate",
  "pushing gust",
);
group(
  { feet: 500 },
  "chain lightning",
  "clairaudience",
  "clairvoyance",
  "control water",
  "desiccate",
  "illusory creature",
  "resplendent mansion",
);
group({ feet: 5 }, "remake");
group(
  { feet: 60, area: "10-foot burst" },
  "rouse skeletons",
  "whispers of the void",
);
group({ feet: 60, area: "10-foot radius" }, "hellfire plume");
group({ feet: 60, area: "15-foot burst" }, "mud pit", "whispering quiet");
group({ feet: 60, area: "20-foot radius" }, "grasping grave");
group({ feet: 60, area: "5-foot burst" }, "earthworks");
group(
  { feet: 60, targets: 1 },
  "air bubble",
  "blinding fury",
  "blister",
  "breath of life",
  "darkened sight",
  "daze",
  "divine lance",
  "fire ray",
  "flame barrier",
  "frostbite",
  "gentle landing",
  "grisly growths",
  "hurtling stone",
  "hydraulic push",
  "ignite ambition",
  "needle darts",
  "ode to ouroboros",
  "phantasmal treasure",
  "phase familiar",
  "telekinetic maneuver",
  "tidal surge",
  "uplifting overture",
);
group({ feet: 60, targets: 4 }, "true target");
group({ feet: 60, targets: 6 }, "dread secret");
group(
  { feet: 60 },
  "aqueous orb",
  "blazing bolt",
  "phantasmal minion",
  "strange geometry",
  "tree of seasons",
  "wall of flesh",
  "wall of thorns",
);
group({ feet: 800, area: "400-foot burst" }, "wrathful storm");
group({ feet: 90 }, "terrain transposition");
group({ miles: 1, targets: 1 }, "beastmaster trance", "familiar's face");
group({ miles: 100, additional: 4 }, "teleport");
group({ miles: 25 }, "pulse of civilization");
group({ range: "planetary", targets: 12 }, "dream council");
group(
  { range: "planetary", targets: 1 },
  "dream message",
  "nightmare",
  "scrying",
  "sending",
  "telepathic demand",
);
group({ range: "touch", additional: 10 }, "umbral journey");
group(
  { range: "touch", area: "100-foot burst" },
  "false vision",
  "peaceful bubble",
);
group({ range: "touch", area: "15-foot cone" }, "fungal infestation");
group({ range: "touch", area: "20-foot burst" }, "alarm");
group(
  { range: "touch", targets: 1 },
  "ancestral touch",
  "ant haul",
  "bestial curse",
  "blur",
  "charming touch",
  "chroma leach",
  "cleanse affliction",
  "clear mind",
  "cloak of shadow",
  "countless eyes",
  "curse of lost time",
  "disappearance",
  "dismantle",
  "divine inspiration",
  "dreaming potential",
  "embed message",
  "energy aegis",
  "environmental endurance",
  "feet to fins",
  "fly",
  "foresight",
  "gecko grip",
  "ghostly weapon",
  "ghoulish cravings",
  "goblin pox",
  "gouging claw",
  "heal animal",
  "heal companion",
  "heroism",
  "imaginary lockbox",
  "imprint message",
  "invisibility",
  "invisible item",
  "item facade",
  "lay on hands",
  "levitate",
  "lock",
  "magic's vessel",
  "malignant sustenance",
  "mariner's curse",
  "mindlink",
  "mountain resilience",
  "oaken resilience",
  "object reading",
  "outcast's curse",
  "peaceful rest",
  "pet cache",
  "precious metals",
  "protection",
  "regenerate",
  "resist energy",
  "runic body",
  "runic weapon",
  "sanctuary",
  "savor the sting",
  "seal fate",
  "shrink item",
  "sigil",
  "silence",
  "sound body",
  "spider sting",
  "status",
  "sure footing",
  "take its course",
  "talking corpse",
  "tempest touch",
  "touch of obedience",
  "touch of undeath",
  "touch of the moon",
  "touch of the void",
  "truespeech",
  "uncontrollable dance",
  "undeath's blessing",
  "unfettered movement",
  "vampiric feast",
  "vapor form",
  "veil of privacy",
  "water walk",
  "weapon surge",
);
group({ range: "touch", targets: 6 }, "moment of renewal");
group(
  { range: "touch" },
  "everlight",
  "liminal doorway",
  "magic passage",
  "mending",
  "safe passage",
  "shape stone",
  "shape wood",
);
group({ range: "unlimited", targets: 1 }, "pinpoint");
group({ targets: 1 }, "harm", "heal");

group(
  { area: "10-foot emanation" },
  "garden of healing",
  "nymph's grace",
  "gift of the anemos",
);
group({ area: "5-foot emanation" }, "discomfiting whisper", "turbulent tide");
group({ area: "15-foot cone" }, "thunderous strike");
group({ area: "20-foot emanation" }, "booming blast", "poltergeist's fury");
group({ area: "30-foot emanation" }, "detect metal");
group({ area: "30-foot emanation", targets: 2 }, "omnidirectional scan");
group({ range: "touch", targets: 1 }, "runic impression");
group(
  { range: "melee reach or first range increment", targets: 1 },
  "force fang",
);
group({ range: "staff reach", targets: 2 }, "spinning staff");
group({ feet: 15, targets: 1 }, "force fling");
group({ feet: 30 }, "create thrall");
group({ feet: 30, area: "5-foot burst" }, "distortion lens");
group({ feet: 30, area: "10-foot burst" }, "earth's bile");
group(
  { feet: 30, targets: 1, area: "10-foot emanation from thrall" },
  "necrotic bomb",
);
group({ feet: 30, targets: 1, area: "15-foot line from thrall" }, "bone spear");
group(
  { feet: 30, targets: 1 },
  "thrall charge",
  "blood infusion",
  "dead weight",
  "life tap",
  "dancing blade",
  "forbidden thought",
  "ghostly shift",
);
group(
  { feet: 60, targets: 1 },
  "glimpse weakness",
  "thermal stasis",
  "phase bolt",
);
group({ feet: 60, targets: 2 }, "foresee the path");
group({ feet: 60, area: "15-foot burst" }, "sea of thought");
group({ feet: 60 }, "momentary recovery");
group(
  { feet: 100, targets: 1 },
  "boost eidolon",
  "reinforce eidolon",
  "evolution surge",
);
group(
  { feet: 120, area: "30-foot radius, 60-foot tall cylinder" },
  "falling sky",
);
group({ feet: 120, area: "20-foot burst" }, "frozen fog");
// Additional targets exclude the caster. Range is to the point of origin
// for bursts, not necessarily the distance to an affected creature.
export function spellLimits(
  key: string,
  rank: number,
  actions: number,
  mode?: string,
): SpellLimits {
  key = key.replaceAll("’", "'");
  const amp = isAmp(mode);
  const value = { ...base.get(key) };
  const targets = (minimum: number, count = 10) => {
    if (rank >= minimum) value.targets = count;
  };
  switch (key) {
    case "crown of prophets":
      return mode === "Serpentine Advice" ? {} : { feet: 15, targets: 1 };
    case "dimensional assault":
      return { range: rank >= 5 ? "your Speed" : "half your Speed" };
    case "telekinetic rend":
      return {
        feet: 60,
        area: (amp && rank >= 3 ? 3 : 2) + " × non-overlapping 5-foot burst",
      };
    case "kinetic ram":
      return actions === 3
        ? { area: "5-foot emanation" }
        : { feet: actions === 1 ? 15 : 30, targets: 1 };
    case "vector screen":
      return { feet: 60, area: (rank >= 5 ? 20 : 10) + "-foot line" };
    case "telekinetic bombardment":
      return {
        feet: 500,
        area: mode === "Line" ? "30-foot line" : "10-foot burst",
      };
    case "redistribute potential":
      return {
        feet: 60,
        area: amp ? "2 adjacent 10-foot bursts" : "2 adjacent 5-foot squares",
      };
    case "shatter mind":
      return {
        area:
          amp && mode?.includes("60")
            ? "60-foot cone"
            : amp
              ? "30-foot cone"
              : "15-foot cone",
      };
    case "contagious idea":
      return { feet: 30, targets: amp ? 3 : 2 };
    case "imaginary weapon":
      return { range: "touch", targets: amp ? 2 : 1 };
    case "astral rain":
      return { feet: 60, area: amp ? "5-foot burst" : "5-foot cube" };
    case "etheric shards":
      return {
        feet: 60,
        area: 20 + 5 * Math.floor((rank - 5) / 2) + "-foot burst",
      };
    case "hologram cage":
      return {
        feet: rank >= 7 ? 80 : 60,
        area: rank >= 7 ? "20- or 25-foot cube" : "20-foot cube",
      };
    case "rally point":
      return {
        range: "touch",
        area: "5-foot square",
        ...(rank >= 7 ? { additional: 4 } : {}),
      };
    case "tesseract tunnel":
      return amp ? { range: "your Speed" } : {};

    case "heal":
    case "harm":
      if (actions === 3) return { area: "30-foot emanation" };
      return actions === 2
        ? { feet: 30, targets: 1 }
        : { range: "touch", targets: 1 };
    case "heal animal":
    case "heal companion":
      return actions === 2
        ? { feet: 30, targets: 1 }
        : { range: "touch", targets: 1 };
    case "blazing bolt":
    case "rebuke death":
    case "infuse vitality":
      value.targets = actions;
      break;
    case "electric arc":
      return { feet: 30, targets: 2 };
    case "ancestral memories":
      return mode === "Enemy save" ? { feet: 60, targets: 1 } : {};
    case "force barrage":
      value.targets = actions * Math.ceil(rank / 2);
      break;
    case "howling blizzard":
      return actions === 3
        ? { feet: 500, area: "30-foot burst" }
        : { area: "60-foot cone" };
    case "concordant choir":
      return actions === 3
        ? { area: "30-foot emanation" }
        : actions === 2
          ? { feet: 30, area: "10-foot burst" }
          : { feet: 30, targets: 1 };
    case "swamp of sloth":
      value.area = 5 * (actions + Math.floor((rank - 3) / 2)) + "-foot burst";
      break;
    case "faerie dust":
      value.area = 5 * (actions + Math.floor((rank - 1) / 3)) + "-foot burst";
      break;
    case "blistering invective":
      value.targets = 1 + 2 * Math.floor((rank - 2) / 2);
      break;
    case "wave of despair":
      if (rank >= 7) value.area = "60-foot cone";
      break;
    case "life link":
      value.targets = 1 + Math.floor(rank / 3);
      break;
    case "synesthesia":
      targets(9, 5);
      break;
    case "whirling flames":
      value.area = 2 + Math.floor((rank - 3) / 2) + " × 5-foot burst";
      break;
    case "corrosive muck":
      value.area = 2 + Math.floor((rank - 5) / 2) + " × 10-foot burst";
      break;
    case "thunderburst":
      value.area = 20 + 5 * Math.floor((rank - 3) / 2) + "-foot burst";
      break;
    case "protection":
      if (rank >= 3) value.area = "optional 10-foot emanation";
      break;
    case "silence":
      if (rank >= 4) value.area = "10-foot emanation";
      break;
    case "hallucination":
      if (rank >= 8) delete value.targets;
      else targets(6);
      break;
    case "elemental blast":
      return {
        area: "10-foot burst within 30 feet, 30-foot cone or 60-foot line",
      };
    case "shadow blast":
      return {
        area: "15-foot burst within 120 feet, 30-foot cone or 50-foot line",
      };
    case "shadow's web":
    case "horrific visage":
      value.area = "30-foot emanation";
      break;
    case "scatter scree":
      value.area = "two adjacent 5-foot cubes";
      break;
    case "spout":
      value.area = "5-foot cube, or 5-foot burst in water";
      break;
    case "lifewood cage":
      value.area = "20-foot cube";
      break;
    case "strange geometry":
      value.area = "4 × 10-foot cube";
      break;
    case "repulsion":
      value.area = "up to a 40-foot emanation";
      break;
    case "earthworks":
      value.area = 5 * actions + "-foot burst";
      break;
    case "aberrant whispers":
      value.area =
        5 * (actions + Math.floor((rank - 3) / 3)) + "-foot emanation";
      break;
    case "qi blast":
      value.area = [15, 30, 60][actions - 1] + "-foot cone";
      break;
    case "grease":
      return mode === "Item"
        ? { feet: 30, targets: 1 }
        : { feet: 30, area: "4 adjoining 5-foot squares" };
    case "web":
      if (rank >= 4) return { feet: 60, area: "20-foot burst" };
      break;
    case "thoughtful gift":
      if (rank >= 5 && actions === 3) return { miles: 1, targets: 1 };
      if (rank >= 3) value.feet = 500;
      break;
    case "message":
      if (rank >= 3) value.feet = 500;
      break;
    case "telekinetic hand":
      if (rank >= 5) value.feet = 60;
      break;
    case "teleport":
      if (rank >= 8)
        return {
          range:
            rank === 8
              ? "planetary"
              : rank === 9
                ? "same solar system"
                : "same galaxy",
          additional: 4,
        };
      if (rank === 7) value.miles = 1000;
      break;
    case "nature's pathway":
      return rank >= 9
        ? { range: "planetary" }
        : { miles: rank >= 8 ? 500 : rank >= 6 ? 50 : 5 };
    case "beastmaster trance":
      if (rank >= 6) value.miles = 100;
      break;
    case "pulse of civilization":
      value.miles = rank >= 7 ? 500 : rank >= 5 ? 100 : 25;
      break;
    case "translocate":
      if (rank >= 5) return { miles: 1 };
      break;
    case "scouting eye":
      return { feet: 500 };
    case "darkvision":
    case "jump":
      if (rank >= 3) return { range: "touch", targets: 1 };
      break;
    case "face in the crowd":
      if (rank >= 3) return { feet: 10, targets: 10 };
      break;
    case "status":
    case "water walk":
      if (rank >= 4) return { feet: 30, targets: 10 };
      break;
    case "vanishing tracks":
      if (rank >= 4) return { feet: 20, targets: 10 };
      break;
    case "read aura":
      if (rank >= 6) delete value.targets;
      else targets(3);
      break;
    case "command":
      targets(5);
      break;
    case "shrink":
    case "slow":
      targets(6);
      break;
    case "charm":
    case "suggestion":
    case "confusion":
      targets(8);
      break;
    case "subconscious suggestion":
    case "banishment":
      targets(9);
      break;
    case "paralyze":
      targets(7);
      break;
    case "translate":
    case "illusory disguise":
    case "dream message":
      targets(4);
      break;
    case "mask of terror":
      targets(8, 5);
      break;
    case "fear":
      targets(3, 5);
      break;
    case "paranoia":
      targets(6, 5);
      break;
    case "resist energy":
      targets(4, rank >= 7 ? 5 : 2);
      break;
    case "haste":
      targets(7, 6);
      break;
    case "discern secrets":
      targets(5, 2);
      break;
    case "symphony of the unfettered heart":
      targets(9, 4);
      break;
    case "collective transposition":
      value.targets = rank - 4;
      break;
    case "shared invisibility":
      if (rank >= 5) value.additional = 10;
      break;
    case "incendiary aura":
      value.area = 10 + 5 * Math.floor((rank - 1) / 2) + "-foot emanation";
      break;
    case "dazzling flash":
      if (rank >= 3) value.area = "30-foot cone";
      break;
    case "earthquake":
      if (rank === 10) return { feet: 2640, area: "1,320-foot burst" };
      break;
    case "wrathful storm":
      if (rank === 10) return { feet: 2000, area: "1,000-foot burst" };
      break;
    case "massacre":
      if (mode === "Backlash") return {};
      break;
  }
  return value;
}
export function checkLimits(
  limits: SpellLimits,
  distance?: number,
  count?: number,
) {
  const errors: string[] = [];
  const max = limits.feet ?? limits.miles;
  if (distance !== undefined && max !== undefined && distance > max)
    errors.push("Outside the listed range");
  const cap = limits.targets ?? limits.additional;
  if (count !== undefined && cap !== undefined && count > cap)
    errors.push("Too many targets");
  return errors;
}
export function describeLimits(limits: SpellLimits) {
  return [
    limits.feet !== undefined
      ? limits.feet + " feet"
      : limits.miles
        ? limits.miles + (limits.miles === 1 ? " mile" : " miles")
        : limits.range,
    limits.area,
    limits.additional
      ? "you + up to " + limits.additional
      : limits.targets
        ? limits.targets === 1
          ? "1 target"
          : "up to " + limits.targets + " targets"
        : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
