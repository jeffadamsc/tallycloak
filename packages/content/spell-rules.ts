// Mechanical fields for the local spell list. A positive ID links to the
// individual Archives of Nethys entry. See docs/action-audit.md for sources.
import type { Defense, Save } from "./spell-guides.ts";
import { grantedSpells } from "./spell-grants.ts";
import { coreSpells } from "./core-spells.ts";
export type SpellRule = {
  id: number;
  actions: number;
  variable?: number[];
  minutes?: number;
  defense: Defense;
  basic: boolean;
  traits: string;
};

export const spellRules = new Map<string, SpellRule>(
  [...coreSpells, ...grantedSpells].map((x) => [x.label.toLowerCase(), x]),
);
function record(
  name: string,
  id: number,
  time: 1 | 2 | 3 | -1 | "1–3" | "2–3" | "1 min" | "10 min" | "60 min",
  defense: Defense | `basic ${Save}`,
  traits: string,
) {
  const variable =
    time === "1–3" ? [1, 2, 3] : time === "2–3" ? [2, 3] : undefined;
  const minutes =
    typeof time === "string" && !variable ? parseInt(time) : undefined;
  spellRules.set(name.toLowerCase(), {
    id,
    traits,
    variable,
    minutes,
    actions: typeof time === "number" ? time : minutes ? 0 : 2,
    defense: defense.replace("basic ", "") as Defense,
    basic: defense.startsWith("basic "),
  });
}
record(
  "Detect Magic",
  1485,
  2,
  "None",
  "cantrip, concentrate, detection, manipulate",
);
record("Light", 1585, 2, "None", "cantrip, concentrate, light, manipulate");
record("Prestidigitation", 1639, 2, "None", "cantrip, concentrate, manipulate");
record(
  "Read Aura",
  1646,
  "1 min",
  "None",
  "cantrip, concentrate, detection, manipulate",
);
record("Sigil", 1673, 2, "None", "cantrip, concentrate, manipulate");
record(
  "Needle Darts",
  1375,
  2,
  "AC",
  "attack, cantrip, concentrate, manipulate, metal",
);
record("Shield", 1671, 1, "None", "cantrip, concentrate, force");
record(
  "Daze",
  1482,
  2,
  "basic Will",
  "cantrip, concentrate, manipulate, mental, nonlethal",
);
record(
  "Message",
  1598,
  1,
  "None",
  "auditory, cantrip, concentrate, illusion, linguistic, mental, subtle",
);
record(
  "Figment",
  1528,
  2,
  "None",
  "cantrip, concentrate, illusion, manipulate, subtle",
);
record("Telekinetic Hand", 1715, 2, "None", "cantrip, concentrate, manipulate");
record(
  "Telekinetic Projectile",
  1718,
  2,
  "AC",
  "attack, cantrip, concentrate, manipulate",
);
record("Warp Step", 2583, 2, "None", "cantrip, concentrate, manipulate");
record(
  "Void Warp",
  1745,
  2,
  "basic Fortitude",
  "cantrip, concentrate, manipulate, void",
);
record("Guidance", 1549, 1, "None", "cantrip, concentrate");
record(
  "Stabilize",
  1689,
  2,
  "None",
  "cantrip, concentrate, healing, manipulate, vitality",
);
record(
  "Electric Arc",
  1509,
  2,
  "basic Reflex",
  "cantrip, concentrate, electricity, manipulate",
);
record(
  "Ignition",
  1565,
  2,
  "AC",
  "attack, cantrip, concentrate, fire, manipulate",
);
record(
  "Frostbite",
  1539,
  2,
  "basic Fortitude",
  "cantrip, cold, concentrate, manipulate",
);
record(
  "Caustic Blast",
  1461,
  2,
  "basic Reflex",
  "acid, cantrip, concentrate, manipulate",
);
record(
  "Gouging Claw",
  1546,
  2,
  "AC",
  "attack, cantrip, concentrate, manipulate, morph",
);
record(
  "Tangle Vine",
  1713,
  2,
  "AC",
  "attack, cantrip, concentrate, manipulate, plant, wood",
);
record(
  "Vitality Lash",
  1744,
  2,
  "basic Fortitude",
  "cantrip, concentrate, manipulate, vitality",
);
record(
  "Divine Lance",
  1498,
  2,
  "AC",
  "attack, cantrip, concentrate, manipulate, sanctified, spirit",
);
record(
  "Know the Way",
  1582,
  2,
  "None",
  "cantrip, concentrate, detection, manipulate",
);
record("Force Barrage", 1536, "1–3", "None", "concentrate, force, manipulate");
record("Summon Construct", 1696, 3, "None", "concentrate, manipulate, summon");
record("Heal", 1554, "1–3", "None", "healing, manipulate, vitality");
record("Harm", 1552, "1–3", "None", "manipulate, void");
record("Bless", 1451, 2, "None", "aura, concentrate, manipulate, mental");
record("Bane", 1447, 2, "Will", "aura, concentrate, manipulate, mental");
record("Sanctuary", 1660, 2, "None", "concentrate, manipulate");
record(
  "Soothe",
  1678,
  2,
  "None",
  "concentrate, emotion, healing, manipulate, mental",
);
record(
  "Phantom Pain",
  1632,
  2,
  "Will",
  "concentrate, illusion, manipulate, mental, nonlethal",
);
record(
  "Ill Omen",
  1566,
  2,
  "Will",
  "concentrate, curse, manipulate, misfortune",
);
record("Sure Strike", 1709, 1, "None", "concentrate, fortune");
record("Phantasmal Minion", 1631, 3, "None", "concentrate, manipulate, summon");
record(
  "Illusory Object",
  1569,
  2,
  "None",
  "concentrate, illusion, manipulate, visual",
);
record(
  "Sleep",
  1675,
  2,
  "Will",
  "concentrate, incapacitation, manipulate, mental, sleep",
);
record(
  "Dizzying Colors",
  1500,
  2,
  "Will",
  "concentrate, illusion, incapacitation, manipulate, visual",
);
record(
  "Illusory Disguise",
  1568,
  2,
  "None",
  "concentrate, illusion, manipulate, visual",
);
record("Grim Tendrils", 1548, 2, "Fortitude", "concentrate, manipulate, void");
record(
  "Command",
  1470,
  2,
  "Will",
  "auditory, concentrate, linguistic, manipulate, mental",
);
record(
  "Spirit Link",
  1686,
  2,
  "None",
  "concentrate, healing, manipulate, spirit",
);
record(
  "Fear",
  1524,
  2,
  "Will",
  "concentrate, emotion, fear, manipulate, mental",
);
record("Runic Weapon", 1658, 2, "None", "concentrate, manipulate");
record("Runic Body", 1657, 2, "None", "concentrate, manipulate");
record("Mystic Armor", 1611, 2, "None", "concentrate, manipulate");
record(
  "Breathe Fire",
  1457,
  2,
  "basic Reflex",
  "concentrate, fire, manipulate",
);
record(
  "Thunderstrike",
  1721,
  2,
  "basic Reflex",
  "concentrate, electricity, manipulate, sonic",
);
record(
  "Hydraulic Push",
  1561,
  2,
  "AC",
  "attack, concentrate, manipulate, water",
);
record("Fleet Step", 1531, 2, "None", "concentrate, manipulate");
record("Gust of Wind", 1550, 2, "Fortitude", "air, concentrate, manipulate");
record("Jump", 1580, 1, "None", "manipulate, move");
record("Pest Form", 1626, 2, "None", "concentrate, manipulate, polymorph");
record("Spider Sting", 1684, 2, "Fortitude", "concentrate, manipulate, poison");
record("Summon Animal", 1694, 3, "None", "concentrate, manipulate, summon");
record("Grease", 1547, 2, "Reflex", "concentrate, manipulate");
record(
  "Charm",
  1463,
  2,
  "Will",
  "concentrate, emotion, incapacitation, manipulate, mental, subtle",
);
record(
  "Summon Plant or Fungus",
  1705,
  3,
  "None",
  "concentrate, manipulate, summon",
);
record(
  "Protector Tree",
  2015,
  2,
  "None",
  "concentrate, manipulate, plant, wood",
);
record("Enfeeble", 1513, 2, "Fortitude", "concentrate, manipulate");
record("Dispel Magic", 1493, 2, "None", "concentrate, manipulate");
record("Darkness", 1480, 3, "None", "concentrate, darkness, manipulate");
record("Resist Energy", 1651, 2, "None", "concentrate, manipulate");
record(
  "See the Unseen",
  1663,
  2,
  "None",
  "concentrate, manipulate, revelation",
);
record(
  "Spiritual Armament",
  1687,
  2,
  "AC",
  "concentrate, manipulate, sanctified, spirit",
);
record(
  "Calm",
  1458,
  2,
  "Will",
  "concentrate, emotion, incapacitation, manipulate, mental",
);
record("Silence", 1674, 2, "None", "illusion, manipulate, subtle");
record(
  "Clear Mind",
  1469,
  2,
  "None",
  "concentrate, healing, manipulate, mental",
);
record(
  "Sound Body",
  1679,
  2,
  "None",
  "concentrate, healing, manipulate, vitality",
);
record("Invisibility", 1577, 2, "None", "illusion, manipulate, subtle");
record(
  "Mirror Image",
  197,
  2,
  "None",
  "concentrate, illusion, manipulate, visual",
);
record(
  "Illusory Creature",
  1567,
  2,
  "None",
  "auditory, concentrate, illusion, manipulate, olfactory, visual",
);
record("Stupefy", 1691, 2, "Will", "concentrate, manipulate, mental");
record(
  "Laughing Fit",
  1583,
  2,
  "Will",
  "concentrate, emotion, manipulate, mental",
);
record(
  "Telekinetic Maneuver",
  1717,
  2,
  "None",
  "attack, concentrate, force, manipulate",
);
record(
  "Blazing Bolt",
  1450,
  "1–3",
  "AC",
  "attack, concentrate, fire, manipulate",
);
record("Enlarge", 1514, 2, "None", "concentrate, manipulate, polymorph");
record(
  "Floating Flame",
  1533,
  2,
  "basic Reflex",
  "concentrate, fire, manipulate",
);
record("Acid Grip", 1436, 2, "Reflex", "acid, concentrate, manipulate");
record("Water Walk", 1756, 2, "None", "concentrate, manipulate, water");
record("Mist", 1606, 3, "None", "concentrate, manipulate, water");
record("Humanoid Form", 1560, 2, "None", "concentrate, manipulate, polymorph");
record("Animal Form", 1440, 2, "None", "concentrate, manipulate, polymorph");
record(
  "Oaken Resilience",
  1617,
  2,
  "None",
  "concentrate, manipulate, plant, wood",
);
record("Speak with Animals", 1680, 2, "None", "concentrate, manipulate");
record("Revealing Light", 1653, 2, "Reflex", "concentrate, light, manipulate");
record("Fireball", 1530, 2, "basic Reflex", "concentrate, fire, manipulate");
record(
  "Lightning Bolt",
  1586,
  2,
  "basic Reflex",
  "concentrate, electricity, manipulate",
);
record("Safe Passage", 1659, 3, "None", "concentrate, manipulate");
record(
  "Wall of Thorns",
  1752,
  3,
  "None",
  "concentrate, manipulate, plant, wood",
);
record("Haste", 1553, 2, "None", "concentrate, manipulate");
record("Slow", 1677, 2, "Fortitude", "concentrate, manipulate");
record(
  "Holy Light",
  1557,
  2,
  "AC",
  "attack, concentrate, fire, holy, light, manipulate",
);
record("Crisis of Faith", 1478, 2, "Will", "concentrate, manipulate, mental");
record(
  "Cleanse Affliction",
  1467,
  2,
  "None",
  "concentrate, healing, manipulate",
);
record("Heroism", 1555, 2, "None", "concentrate, manipulate, mental");
record("Bind Undead", 1449, 2, "None", "concentrate, manipulate");
record(
  "Vampiric Feast",
  1736,
  2,
  "basic Fortitude",
  "concentrate, death, manipulate, void",
);
record(
  "Blindness",
  1453,
  2,
  "Fortitude",
  "concentrate, incapacitation, manipulate",
);
record(
  "Dream Message",
  1503,
  "10 min",
  "None",
  "concentrate, manipulate, mental",
);
record(
  "Enthrall",
  1516,
  2,
  "Will",
  "auditory, concentrate, emotion, manipulate",
);
record("Ghostly Weapon", 1544, 2, "None", "concentrate, manipulate");
record("Hypnotize", 1564, 2, "Will", "illusion, manipulate, subtle, visual");
record("Insect Form", 1575, 2, "None", "concentrate, manipulate, polymorph");
record("Hypercognition", 1563, 1, "None", "concentrate");
record(
  "Mountain Resilience",
  1610,
  2,
  "None",
  "concentrate, earth, manipulate",
);
record("Wall of Fire", 1748, 3, "None", "concentrate, fire, manipulate");
record("Fly", 1534, 2, "None", "concentrate, manipulate");
record("Unfettered Movement", 1732, 2, "None", "concentrate, manipulate");
record(
  "Translocate",
  1724,
  2,
  "None",
  "concentrate, manipulate, teleportation",
);
record(
  "Confusion",
  1471,
  2,
  "Will",
  "concentrate, emotion, manipulate, mental",
);
record("Flicker", 1532, 2, "None", "concentrate, manipulate, teleportation");
record(
  "Suggestion",
  1693,
  2,
  "Will",
  "concentrate, incapacitation, linguistic, manipulate, mental, subtle",
);
record(
  "Vision of Death",
  1742,
  2,
  "Will",
  "concentrate, death, emotion, fear, manipulate, mental",
);
record(
  "Talking Corpse",
  1712,
  "10 min",
  "Will",
  "uncommon, concentrate, manipulate",
);
record(
  "Divine Wrath",
  1499,
  2,
  "Fortitude",
  "concentrate, manipulate, sanctified, spirit",
);
record(
  "Hydraulic Torrent",
  1562,
  2,
  "basic Fortitude",
  "concentrate, manipulate, water",
);
record("Aerial Form", 1437, 2, "None", "concentrate, manipulate, polymorph");
record(
  "Howling Blizzard",
  1559,
  "2–3",
  "basic Reflex",
  "air, cold, concentrate, manipulate",
);
record("Wall of Stone", 1751, 3, "None", "concentrate, earth, manipulate");
record("Elemental Form", 1510, 2, "None", "concentrate, manipulate, polymorph");
record("Control Water", 1473, 2, "Fortitude", "concentrate, manipulate, water");
record(
  "Toxic Cloud",
  1722,
  3,
  "basic Fortitude",
  "concentrate, death, manipulate, poison",
);
record(
  "Banishment",
  1448,
  2,
  "Will",
  "concentrate, incapacitation, manipulate",
);
record(
  "Hallucination",
  1551,
  2,
  "Will",
  "illusion, incapacitation, manipulate, mental, subtle",
);
record(
  "Illusory Scene",
  1570,
  "10 min",
  "None",
  "auditory, concentrate, illusion, manipulate, olfactory, visual",
);
record("Sending", 1665, 3, "None", "concentrate, manipulate, mental");
record(
  "Scouting Eye",
  1661,
  "1 min",
  "None",
  "concentrate, manipulate, scrying",
);
record(
  "Invoke Spirits",
  1578,
  2,
  "Will",
  "concentrate, emotion, fear, manipulate, mental, void",
);
record(
  "Dreaming Potential",
  1504,
  "10 min",
  "None",
  "concentrate, manipulate, mental",
);
record(
  "Divine Immolation",
  1496,
  2,
  "Reflex",
  "concentrate, fire, manipulate, sanctified, spirit",
);
record("Breath of Life", 1456, -1, "None", "concentrate, healing, vitality");
record("Moon Frenzy", 1609, 2, "None", "concentrate, manipulate, morph");
record(
  "Plant Form",
  1637,
  2,
  "None",
  "concentrate, manipulate, plant, polymorph, wood",
);
record(
  "Chain Lightning",
  1462,
  2,
  "basic Reflex",
  "concentrate, electricity, manipulate",
);
record("Petrify", 1628, 2, "Fortitude", "concentrate, earth, manipulate");
record(
  "Cursed Metamorphosis",
  1479,
  2,
  "Fortitude",
  "concentrate, curse, incapacitation, manipulate, polymorph",
);
record("Disintegrate", 1492, 2, "AC", "attack, concentrate, manipulate");
record("Wall of Force", 1749, 3, "None", "concentrate, force, manipulate");
record(
  "Never Mind",
  1614,
  2,
  "Will",
  "concentrate, curse, incapacitation, manipulate, mental",
);
record(
  "Phantasmal Calamity",
  1630,
  2,
  "basic Will",
  "concentrate, illusion, manipulate, mental",
);
record("Mislead", 1605, 2, "None", "concentrate, illusion, manipulate");
record("Truesight", 1727, 2, "None", "concentrate, manipulate, revelation");
record(
  "Vampiric Exsanguination",
  1735,
  2,
  "basic Fortitude",
  "concentrate, death, manipulate, void",
);
record(
  "Blessed Boundary",
  1452,
  3,
  "Reflex",
  "concentrate, force, manipulate, sanctified",
);
record(
  "Field of Life",
  1526,
  2,
  "None",
  "concentrate, healing, manipulate, vitality",
);
record(
  "Fiery Body",
  1527,
  2,
  "None",
  "concentrate, fire, manipulate, polymorph",
);
record("Energy Aegis", 1512, "1 min", "None", "concentrate, manipulate");
record(
  "Warp Mind",
  1754,
  2,
  "Will",
  "concentrate, emotion, incapacitation, manipulate, mental",
);
record(
  "Project Image",
  1640,
  2,
  "None",
  "concentrate, illusion, manipulate, mental",
);
record("Retrocognition", 1652, "1 min", "None", "concentrate, manipulate");
record("Duplicate Foe", 1505, 3, "Fortitude", "concentrate, manipulate");
record(
  "Regenerate",
  1648,
  2,
  "None",
  "concentrate, healing, manipulate, vitality",
);
record(
  "Divine Decree",
  1495,
  2,
  "Fortitude",
  "concentrate, manipulate, sanctified, spirit",
);
record(
  "Execute",
  1519,
  2,
  "basic Fortitude",
  "concentrate, death, manipulate, void",
);
record("Volcanic Eruption", 1746, 2, "Reflex", "concentrate, fire, manipulate");
record(
  "Visions of Danger",
  2040,
  3,
  "basic Will",
  "auditory, concentrate, illusion, manipulate, visual",
);
record("Earthquake", 1507, 2, "Reflex", "concentrate, earth, manipulate");
record(
  "Monstrosity Form",
  1608,
  2,
  "None",
  "concentrate, manipulate, polymorph",
);
record("Disappearance", 1490, 2, "None", "illusion, manipulate, subtle");
record(
  "Quandary",
  1644,
  2,
  "None",
  "concentrate, extradimensional, manipulate, teleportation",
);
record(
  "Uncontrollable Dance",
  1730,
  2,
  "Will",
  "concentrate, incapacitation, manipulate, mental",
);
record(
  "Canticle of Everlasting Grief",
  1459,
  2,
  "Will",
  "auditory, concentrate, curse, emotion, fear, manipulate, mental",
);
record(
  "Moment of Renewal",
  1607,
  2,
  "None",
  "concentrate, healing, manipulate",
);
record(
  "Divine Inspiration",
  1497,
  2,
  "None",
  "concentrate, manipulate, mental",
);
record(
  "Unrelenting Observation",
  1734,
  2,
  "Will",
  "concentrate, manipulate, scrying",
);
record(
  "Foresight",
  1537,
  2,
  "None",
  "concentrate, manipulate, mental, prediction",
);
record(
  "Phantasmagoria",
  1629,
  2,
  "Will",
  "concentrate, death, illusion, manipulate, mental",
);
record("Falling Stars", 1521, 2, "basic Reflex", "concentrate, manipulate");
record("Metamorphosis", 1599, 2, "None", "concentrate, manipulate, polymorph");
record(
  "Massacre",
  1596,
  2,
  "Fortitude",
  "concentrate, death, manipulate, void",
);
record(
  "Overwhelming Presence",
  1621,
  2,
  "Will",
  "auditory, concentrate, incapacitation, manipulate, mental, visual",
);
record(
  "Wails of the Damned",
  1747,
  2,
  "Fortitude",
  "auditory, concentrate, death, manipulate, void",
);
record("Implosion", 1572, 2, "basic Fortitude", "concentrate, manipulate");
record("Wrathful Storm", 1759, 3, "None", "air, cold, electricity, manipulate");
record(
  "Unfathomable Song",
  1731,
  2,
  "Will",
  "auditory, concentrate, emotion, fear, incapacitation, manipulate, mental",
);
record("Freeze Time", 1538, 3, "None", "concentrate, manipulate");
record(
  "Cataclysm",
  1460,
  2,
  "basic Reflex",
  "acid, air, cold, concentrate, earth, electricity, fire, manipulate, water",
);
record("Remake", 1649, "60 min", "None", "uncommon, concentrate, manipulate");
record("Avatar", 1446, 2, "None", "concentrate, manipulate, polymorph");
record(
  "Revival",
  1654,
  2,
  "None",
  "concentrate, healing, manipulate, vitality",
);
record(
  "Fabricated Truth",
  1520,
  3,
  "Will",
  "concentrate, incapacitation, manipulate, mental",
);
record(
  "Nature Incarnate",
  1612,
  2,
  "None",
  "concentrate, manipulate, polymorph",
);
record("Primal Herd", 2014, 2, "None", "concentrate, manipulate, polymorph");
record("Indestructibility", 1573, 2, "None", "concentrate, manipulate");
