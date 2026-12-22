import { isAmp } from "./spell-grants.ts";

// Spell durations. A zero here means next daily
// preparations. Each spell's catalog entry links to the individual source.
const clocks = new Map<string, number>();
export const sustained = new Set<string>();
function group(seconds: number, names: string[], sustain = false) {
  for (const name of names) {
    clocks.set(name, seconds);
    if (sustain) sustained.add(name);
  }
}
group(300, ["claim curse"]);
group(60, [
  "angel form",
  "daemon form",
  "demon form",
  "devil form",
  "air bubble",
  "animal feature",
  "bit of luck",
  "cloak of shadow",
  "darkened sight",
  "death's call",
  "destructive aura",
  "dinosaur form",
  "downpour",
  "dragon form",
  "earthworks",
  "enlarge companion",
  "entangling flora",
  "face in the crowd",
  "fire shield",
  "gentle landing",
  "ghostly carrier",
  "healer's blessing",
  "infuse vitality",
  "invisibility cloak",
  "knock",
  "magic hide",
  "malignant sustenance",
  "mask of terror",
  "nudge fate",
  "precious metals",
  "protection",
  "ranger's bramble",
  "shifting form",
  "soothing words",
  "stormwind flight",
  "touch of the moon",
  "tree of seasons",
  "untamed shift",
  "veil of confidence",
  "vibrant thorns",
  "vital luminance",
  "wall of ice",
  "wall of wind",
  "whispering quiet",
  "access lore",
  "angelic halo",
  "armor of bones",
  "cloak of colors",
  "corrosive muck",
  "countless eyes",
  "dismantle",
  "dragon wings",
  "elemental motion",
  "embrace nothingness",
  "embrace the pit",
  "flaming fusillade",
  "incendiary aura",
  "life-giving form",
  "mud pit",
  "qi form",
  "revel in retribution",
  "sacred form",
  "tentacular limbs",
  "unusual anatomy",
  "wall of flesh",
  "weapon of judgment",
  "weapon trance",
  "web",
  "wind jump",
]);
group(28800, [
  "alarm",
  "ant haul",
  "false vitality",
  "liminal doorway",
  "marvelous mount",
  "migration",
  "pet cache",
  "pulse of civilization",
  "umbral journey",
  "veil of privacy",
  "carryall",
]);
group(6, [
  "allegro",
  "athletic rush",
  "glimpse the truth",
  "house of imaginary walls",
  "song of strength",
  "triple time",
  "uplifting overture",
  "word of freedom",
  "celestial brand",
  "diabolic edict",
]);
group(600, [
  "artistic flourish",
  "clairaudience",
  "clairvoyance",
  "cornucopia",
  "dispelling globe",
  "feet to fins",
  "gecko grip",
  "honeyed words",
  "hunter's vision",
  "share life",
  "tangling creepers",
  "telepathy",
  "ventriloquism",
  "zealous conviction",
  "bullhorn",
  "chameleon coat",
  "fey glamour",
  "ghostly tragedy",
  "moonlight bridge",
  "nature's enmity",
  "shared invisibility",
  "spirit sense",
]);
group(
  60,
  [
    "competitive edge",
    "discern secrets",
    "elemental betrayal",
    "forbidding ward",
    "gate",
    "impaling briars",
    "mad monkeys",
    "magic's vessel",
    "protective wards",
    "protector's sphere",
    "punishing winds",
    "spiral of horrors",
    "spiritual guardian",
    "stoke the heart",
    "storm lord",
    "summon animal",
    "summon construct",
    "summon plant or fungus",
    "summon celestial",
    "summon dragon",
    "summon elemental",
    "summon entity",
    "summon fey",
    "summon fiend",
    "summon giant",
    "summon monitor",
    "summon undead",
    "telekinetic haul",
    "word of truth",
    "ancestral form",
    "beastmaster trance",
    "drop dead",
    "summon lesser servitor",
    "tempest form",
  ],
  true,
);
group(
  600,
  ["phantasmal minion", "illusory creature", "prestidigitation"],
  true,
);
group(0, [
  "contingency",
  "disguise magic",
  "environmental endurance",
  "false vision",
  "hidden mind",
  "lock",
  "mirage",
  "peaceful rest",
  "planar palace",
  "planar seal",
  "status",
  "vital beacon",
  "resplendent mansion",
  "shrink item",
  "wanderer's guide",
]);
group(43200, ["cozy cabin"]);
group(3600, [
  "creation",
  "deceiver's cloak",
  "detect scrying",
  "ephemeral tracking",
  "item facade",
  "magic passage",
  "rune of observation",
  "safeguard secret",
  "speak with plants",
  "speak with stones",
  "summon instrument",
  "sweet dream",
  "translate",
  "truespeech",
  "unfettered pack",
  "vanishing tracks",
  "water breathing",
  "animal vision",
  "dream council",
  "invisible item",
]);
group(24, ["hymn of healing"], true);
group(300, ["levitate", "shrink", "traveler's transit", "vapor form"]);
group(24, ["life boost"]);
group(6, ["mystic beacon", "true target", "weapon surge"]);
group(86400, ["peaceful bubble"]);
group(3600, ["song of marching"], true);
group(12, ["sudden shift", "fey disappearance"]);
group(18, ["angelic wings"]);
group(0, ["anointed ground"]);
group(0, ["imaginary lockbox", "threefold aspect"]);
group(6, ["shields of the spirit", "extend blood magic", "qi rush"]);
group(60, [
  "darkness",
  "mist",
  "protector tree",
  "wall of force",
  "fortify summoning",
]);
group(60, ["blood ward", "mislead", "safe passage", "project image"], true);
group(
  600,
  [
    "familiar's face",
    "figment",
    "locate",
    "quandary",
    "retrocognition",
    "scouting eye",
  ],
  true,
);
group(28800, ["dreaming potential"]);
group(86400, ["animal messenger", "bind undead"]);
group(0, ["dream message"]);
group(6, [
  "boost eidolon",
  "reinforce eidolon",
  "omnidirectional scan",
  "thermal stasis",
  "vector screen",
]);
group(24, ["lifelink surge"]);
group(60, [
  "runic impression",
  "create thrall",
  "evolution surge",
  "entropic wheel",
  "hologram cage",
  "rally point",
  "contagious idea",
]);
group(600, ["bilocation"]);
group(
  60,
  [
    "garden of healing",
    "traveling workshop",
    "store time",
    "devouring dark form",
    "darkened forest form",
    "river carving mountains",
    "embodiment of battle",
    "wish market",
    "foresee the path",
    "distortion lens",
    "ghostly shift",
    "tesseract tunnel",
  ],
  true,
);
export function spellDuration(key: string, rank: number, mode?: string) {
  key = key.replaceAll("’", "'");
  if (key === "traveling workshop" && mode === "Workshop · 10 minutes")
    return 28800;
  if (isAmp(mode) && (key === "thermal stasis" || key === "vector screen"))
    return 60;
  switch (key) {
    case "project image":
      if (rank >= 9) return 600;
      break;
    case "darkvision":
      return rank >= 5 ? 0 : 3600;
    case "detect scrying":
      if (rank >= 6) return 0;
      break;
    case "feet to fins":
    case "spirit sense":
      if (rank >= 6) return 0;
      break;
    case "invisibility cloak":
      return rank >= 8 ? 3600 : rank >= 6 ? 600 : 60;
    case "item facade":
      return rank >= 3 ? undefined : rank === 2 ? 86400 : 3600;
    case "lock":
      if (rank >= 2) return;
      break;
    case "peaceful rest":
      if (rank >= 5) return;
      break;
    case "song of marching":
      return rank >= 9 ? 14400 : rank >= 6 ? 7200 : 3600;
    case "water breathing":
      return rank >= 4 ? 0 : rank >= 3 ? 28800 : 3600;
    case "speak with plants":
      if (rank >= 4) return 28800;
      break;
    case "speak with stones":
      if (rank >= 6) return 28800;
      break;
    case "truespeech":
      if (rank >= 7) return 28800;
      break;
    case "vanishing tracks":
      if (rank >= 2) return 28800;
      break;
    case "angelic wings":
      if (rank >= 5) return 60;
      break;
    case "beastmaster trance":
      if (rank >= 6) return 600;
      break;
    case "dismantle":
      return rank >= 6 ? 0 : rank >= 4 ? 600 : 60;
    case "dragon wings":
      if (rank >= 8) return 600;
      break;
    case "invisible item":
      return rank >= 7 ? undefined : rank >= 3 ? 0 : 3600;
    case "shared invisibility":
      if (rank >= 5) return 3600;
      break;
    case "gecko grip":
      if (rank >= 5) return 3600;
      break;
    case "ventriloquism":
      if (rank >= 2) return 3600;
      break;
  }
  return clocks.get(key);
}

// Offensive spells and areas need a reminder on the caster's sheet separate
// from any damage or conditions on recipients. A sustained spell without
// another stated limit uses the usual 10-minute maximum.
const casterClocks = new Map<string, number>();
for (const key of [
  "earth's bile",
  "discomfiting whisper",
  "nymph's grace",
  "trickster's mirrors",
  "gift of the anemos",
  "crown of prophets",
  "dancing blade",
  "poltergeist's fury",
  "revival",
  "spiritual armament",
  "calm",
  "floating flame",
  "hypnotize",
  "invoke spirits",
  "field of life",
  "duplicate foe",
  "implosion",
  "wrathful storm",
  "unfathomable song",
  "appearance of wealth",
  "aqueous orb",
  "clinging ice",
  "curse of death",
  "evil eye",
  "malicious shadow",
  "mind probe",
  "needle of vengeance",
  "personal blizzard",
  "shroud of night",
  "veil of dreams",
  "vibrant pattern",
  "wilding word",
  "animated assault",
  "confusing colors",
  "ice storm",
  "interstellar void",
  "leaden steps",
  "lifewood cage",
  "lightning storm",
  "rouse skeletons",
])
  casterClocks.set(key, 60);
for (const key of ["telekinetic hand", "laughing fit", "enthrall", "scrying"])
  casterClocks.set(key, 600);
export function requiresSustain(key: string, mode?: string) {
  if (key === "traveling workshop" && mode === "Workshop · 10 minutes")
    return false;
  if (isAmp(mode) && (key === "distortion lens" || key === "tesseract tunnel"))
    return false;
  return sustained.has(key);
}
export function casterDuration(key: string, rank: number, mode?: string) {
  key = key.replaceAll("’", "'");
  if (key === "astral rain" && isAmp(mode)) return 60;
  if (sustained.has(key) && !requiresSustain(key, mode)) return;
  return sustained.has(key) ? spellDuration(key, rank) : casterClocks.get(key);
}
