// Local choice data. Individual source links use the corresponding AoN table IDs.
export type Tradition = "Arcane" | "Divine" | "Occult" | "Primal";
export const traditionSkill: Record<Tradition, string> = {
  Arcane: "Arcana",
  Divine: "Religion",
  Occult: "Occultism",
  Primal: "Nature",
};
export const theses = [
  "Spell Substitution",
  "Spell Blending",
  "Experimental Spellshaping",
  "Improved Familiar Attunement",
  "Staff Nexus",
];
type Profile = {
  psi?: string[];
  tradition?: Tradition;
  skills?: string[];
  feats?: string[];
  focus?: string;
  cantrip?: string;
  known?: Record<number, string>;
  lesson?: string;
  reference?: string;
};
const profiles = new Map<string, Profile>();
add("Barbarian", "Superstition", { reference: "Instincts.aspx?ID=13" });
function add(role: string, path: string, profile: Profile) {
  profiles.set(role + "/" + path, profile);
}
function blood(
  id: number,
  path: string,
  tradition: Tradition,
  skill: string,
  focus: string,
  gifts: string,
) {
  add("Sorcerer", path, {
    tradition,
    skills: [traditionSkill[tradition], skill],
    focus,
    reference: "Bloodlines.aspx?ID=" + id,
    known: Object.fromEntries(
      gifts
        .split("/")
        .map((x, i) => [i, x])
        .filter(([, name]) => name),
    ),
  });
}
blood(
  19,
  "Aberrant",
  "Occult",
  "Athletics",
  "Tentacular Limbs",
  "Daze/Phantom Pain/Stupefy/Vampiric Feast/Confusion/Slither/Never Mind/Warp Mind/Uncontrollable Dance/Unfathomable Song",
);
blood(
  20,
  "Angelic",
  "Divine",
  "Diplomacy",
  "Angelic Halo",
  "Light/Heal/Spiritual Armament/Holy Light/Divine Wrath/Divine Immolation/Blessed Boundary/Divine Decree/Moment of Renewal/Foresight",
);
blood(
  21,
  "Demonic",
  "Divine",
  "Intimidation",
  "Glutton’s Jaws",
  "Caustic Blast/Fear/Enlarge/Slow/Divine Wrath/Blister/Disintegrate/Divine Decree/Canticle of Everlasting Grief/Implosion",
);
blood(
  22,
  "Diabolic",
  "Divine",
  "Deception",
  "Diabolic Edict",
  "Ignition/Charm/Floating Flame/Enthrall/Suggestion/Wave of Despair/Truesight/Divine Decree/Divine Inspiration/Falling Stars",
);
blood(
  23,
  "Draconic",
  "Arcane",
  "Intimidation",
  "Flurry of Claws",
  "Shield/Fear//Haste/Fly//Dragon Form/Mask of Terror//Overwhelming Presence",
);
blood(
  24,
  "Elemental",
  "Primal",
  "Intimidation",
  "Elemental Toss",
  "//Resist Energy//Unfettered Movement/Elemental Form//Energy Aegis/Earthquake/Wrathful Storm",
);
blood(
  25,
  "Fey",
  "Primal",
  "Deception",
  "Faerie Dust",
  "Figment/Charm/Laughing Fit/Enthrall/Suggestion/Hallucination/Mislead/Visions of Danger/Uncontrollable Dance/Metamorphosis",
);
blood(
  26,
  "Hag",
  "Occult",
  "Deception",
  "Jealous Hex",
  "Daze/Illusory Disguise/Stupefy/Blindness/Outcast’s Curse/Mariner’s Curse/Cursed Metamorphosis/Warp Mind/Quandary/Phantasmagoria",
);
blood(
  27,
  "Imperial",
  "Arcane",
  "Society",
  "Ancestral Memories",
  "Detect Magic/Force Barrage/Dispel Magic/Haste/Translocate/Scouting Eye/Disintegrate/Retrocognition/Quandary/Implosion",
);
blood(
  28,
  "Undead",
  "Divine",
  "Intimidation",
  "Undeath’s Blessing",
  "Void Warp/Harm/See the Unseen/Bind Undead/Talking Corpse/Invoke Spirits/Vampiric Exsanguination/Execute/Canticle of Everlasting Grief/Wails of the Damned",
);
function patron(
  id: number,
  path: string,
  tradition: Tradition,
  cantrip: string,
  lesson: string,
) {
  add("Witch", path, {
    tradition,
    skills: [traditionSkill[tradition]],
    cantrip,
    lesson,
    reference: "Patrons.aspx?ID=" + id,
  });
}
patron(12, "Faith’s Flamekeeper", "Divine", "Stoke the Heart", "Command");
patron(13, "The Inscribed One", "Arcane", "Discern Secrets", "Runic Weapon");
patron(14, "The Resentment", "Occult", "Evil Eye", "Enfeeble");
patron(15, "Silence in Snow", "Primal", "Clinging Ice", "Gust of Wind");
patron(16, "Spinner of Threads", "Occult", "Nudge Fate", "Sure Strike");
patron(17, "Starless Shadow", "Occult", "Shroud of Night", "Fear");
patron(18, "Wilding Steward", "Primal", "Wilding Word", "Summon Animal");
function mystery(
  id: number,
  path: string,
  skill: string,
  focus: string,
  feat: string,
  known: Record<number, string>,
) {
  add("Oracle", path, {
    tradition: "Divine",
    skills: ["Religion", skill],
    focus,
    feats: [feat],
    known,
    reference: "Mysteries.aspx?ID=" + id,
  });
}
mystery(12, "Ancestors", "Society", "Ancestral Touch", "Whispers of Weakness", {
  0: "Guidance",
  1: "Ill Omen",
  2: "Ghostly Carrier",
  5: "Dreaming Potential",
});
mystery(13, "Battle", "Athletics", "Weapon Trance", "Oracular Warning", {
  0: "Shield",
  1: "Sure Strike",
  2: "Telekinetic Maneuver",
  4: "Weapon Storm",
});
mystery(14, "Bones", "Medicine", "Soul Siphon", "Nudge the Scales", {
  0: "Void Warp",
  1: "Grim Tendrils",
  2: "False Vitality",
  3: "Ghostly Weapon",
});
mystery(15, "Cosmos", "Nature", "Spray of Stars", "Oracular Warning", {
  0: "Light",
  1: "Dizzying Colors",
  2: "Darkness",
  5: "Moon Frenzy",
});
mystery(16, "Flames", "Acrobatics", "Incendiary Aura", "Foretell Harm", {
  0: "Ignition",
  1: "Breathe Fire",
  2: "Blazing Bolt",
  3: "Fireball",
});
mystery(17, "Life", "Medicine", "Life Link", "Nudge the Scales", {
  0: "Vitality Lash",
  1: "Soothe",
  2: "False Vitality",
  5: "Grisly Growths",
});
mystery(18, "Lore", "Occultism", "Brain Drain", "Whispers of Weakness", {
  0: "Read Aura",
  1: "Mindlink",
  3: "Hypercognition",
  6: "Never Mind",
});
mystery(19, "Tempest", "Nature", "Tempest Touch", "Foretell Harm", {
  0: "Electric Arc",
  1: "Thunderstrike",
  4: "Hydraulic Torrent",
  6: "Chain Lightning",
});
add("Bard", "Maestro", {
  feats: ["Lingering Composition"],
  known: { 1: "Soothe" },
  reference: "Muses.aspx?ID=6",
});
add("Bard", "Polymath", {
  feats: ["Versatile Performance"],
  known: { 1: "Phantasmal Minion" },
  reference: "Muses.aspx?ID=7",
});
add("Bard", "Enigma", {
  feats: ["Bardic Lore"],
  known: { 1: "Sure Strike" },
  reference: "Muses.aspx?ID=5",
});
add("Bard", "Warrior", {
  feats: ["Martial Performance"],
  known: { 1: "Fear" },
});
add("Investigator", "Alchemical Sciences", {
  skills: ["Society", "Crafting"],
  feats: ["Alchemical Crafting"],
});
add("Investigator", "Empiricism", {
  skills: ["Society", "Arcana/Crafting/Occultism/Society"],
  feats: ["That’s Odd"],
});
add("Investigator", "Forensic Medicine", {
  skills: ["Society", "Medicine"],
  feats: ["Forensic Acumen", "Battle Medicine"],
});
add("Investigator", "Interrogation", {
  skills: ["Society", "Diplomacy"],
  feats: ["No Cause for Alarm"],
});
add("Wizard", "School of Battle Magic", { focus: "Force Bolt" });
add("Wizard", "School of the Boundary", { focus: "Fortify Summoning" });
add("Wizard", "School of Civic Wizardry", { focus: "Earthworks" });
add("Wizard", "School of Ars Grammatica", { focus: "Protective Wards" });
add("Wizard", "School of Mentalism", { focus: "Charming Push" });
add("Wizard", "School of Protean Form", { focus: "Scramble Body" });
const base = new Map<string, Tradition>([
  ["Magus", "Arcane"],
  ["Animist", "Divine"],
  ["Necromancer", "Occult"],
  ["Psychic", "Occult"],
  ["Cleric", "Divine"],
  ["Bard", "Occult"],
  ["Druid", "Primal"],
  ["Wizard", "Arcane"],
  ["Oracle", "Divine"],
]);
export const localTraditions = new Map<string, Tradition>();
export function optionsFor(role: string, path: string): Profile {
  const normalized =
    role === "Sorcerer" && path === "Angel"
      ? "Angelic"
      : path === "The Spinner of Threads"
        ? "Spinner of Threads"
        : path;
  return {
    tradition: base.get(role) ?? localTraditions.get(role),
    ...profiles.get(role + "/" + normalized),
  };
}

for (const [path, focus] of Object.entries({
  "Inexorable Iron": "Thunderous Strike",
  "Laughing Shadow": "Dimensional Assault",
  "Sparkling Targe": "Shielding Strike",
  "Starlit Span": "Shooting Star",
  "Twisting Tree": "Spinning Staff",
  "Aloof Firmament": "Sky Laughs at Waves",
  "Resurgent Maelstrom": "Turbulent Tide",
  "Twofold Tine": "Force Fling",
  "Unfurling Brocade": "Home Among Mulberry Leaves",
  "Volatile Spark": "Booming Blast",
}))
  add("Magus", path, { focus });
for (const [path, focus] of Object.entries({
  Bone: "Bone Spear",
  Flesh: "Dead Weight",
  Blood: "Blood Infusion",
  Spirit: "Life Tap",
}))
  add("Necromancer", path, { focus });
for (const [path, skill] of Object.entries({
  Sniper: "Stealth",
  Pistolero: "Deception/Intimidation",
  Drifter: "Acrobatics",
  Vanguard: "Athletics",
  Triggerbrand: "Thievery",
}))
  add("Gunslinger", path, { skills: [skill] });
function eidolon(path: string, tradition: Tradition, skill: string) {
  add("Summoner", path, {
    tradition,
    skills: [traditionSkill[tradition], skill],
    focus: "Evolution Surge",
  });
}
eidolon("Beast", "Primal", "Intimidation");
eidolon("Angel", "Divine", "Diplomacy");
eidolon("Demon", "Divine", "Intimidation");
eidolon("Aberrant", "Occult", "Intimidation");
eidolon("Construct", "Arcane", "Crafting");
eidolon("Fey", "Primal", "Deception");
eidolon("Undead", "Divine", "Intimidation");
eidolon("Plant", "Primal", "Survival");
eidolon("Psychopomp", "Divine", "Intimidation");
eidolon("Elemental", "Primal", "Survival");
eidolon("Swarm", "Primal", "Survival");
eidolon("Ooze", "Arcane", "Athletics");
eidolon("Anger Phantom", "Occult", "Intimidation");
eidolon("Devotion Phantom", "Occult", "Medicine");
for (const tradition of Object.keys(traditionSkill) as Tradition[])
  eidolon("Dragon (" + tradition + ")", tradition, "Intimidation");

function psychic(path: string, psi: string, spells: string) {
  add("Psychic", "The " + path, {
    psi: psi.split("/"),
    known: Object.fromEntries(
      spells.split("/").map((label, i) => [i + 1, label]),
    ),
  });
}
psychic(
  "Distant Grasp",
  "Telekinetic Hand/Telekinetic Projectile/Telekinetic Rend/Vector Screen/Dancing Blade",
  "Kinetic Ram/Telekinetic Maneuver/Gravity Well/Fly/Telekinetic Haul/Poltergeist’s Fury/Telekinetic Bombardment/Falling Sky/Implosion",
);
psychic(
  "Infinite Eye",
  "Detect Magic/Guidance/Glimpse Weakness/Omnidirectional Scan/Foresee the Path",
  "Sure Strike/Augury/Locate/Clairvoyance/Scouting Eye/Truesight/True Target/Unrelenting Observation/Foresight",
);
psychic(
  "Oscillating Wave",
  "Frostbite/Ignition/Thermal Stasis/Entropic Wheel/Redistribute Potential",
  "Breathe Fire/Blazing Bolt/Fireball/Ice Storm/Howling Blizzard/Frozen Fog/Volcanic Eruption/Arctic Rift/Falling Stars",
);
psychic(
  "Silent Whisper",
  "Daze/Message/Forbidden Thought/Shatter Mind/Contagious Idea",
  "Mindlink/Stupefy/Heroism/Telepathy/Synaptic Pulse/Sending/Visions of Danger/Uncontrollable Dance/Telepathic Demand",
);
psychic(
  "Tangible Dream",
  "Figment/Shield/Imaginary Weapon/Astral Rain/Hologram Cage",
  "Dizzying Colors/Invisibility/Sea of Thought/Containment/Etheric Shards/Scintillating Safeguard/Project Image/Confusing Colors/Resplendent Mansion",
);
psychic(
  "Unbound Step",
  "Phase Bolt/Warp Step/Distortion Lens/Ghostly Shift/Tesseract Tunnel",
  "Thoughtful Gift/Enlarge/Rally Point/Translocate/Strange Geometry/Collective Transposition/Momentary Recovery/Quandary/Bilocation",
);
