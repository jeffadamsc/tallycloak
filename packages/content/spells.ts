import { grantedSpells } from "./spell-grants.ts";
import { coreSpells } from "./core-spells.ts";
import type { Tradition } from "./options.ts";
export type SpellChoice = {
  label: string;
  rank: number;
  traditions: Tradition[];
  focus?: boolean;
  minimum?: number;
};
export const spellList: SpellChoice[] = [];
const keys: Record<string, Tradition> = {
  A: "Arcane",
  D: "Divine",
  O: "Occult",
  P: "Primal",
};
function add(rank: number, lists: Record<string, string>) {
  for (const [codes, names] of Object.entries(lists))
    for (const label of names.split("/")) {
      const traditions = [...codes].map((x) => keys[x]);
      spellList.push({ label, rank, traditions });
    }
}
// Locally curated standard choices. Spell rank zero denotes a cantrip.
add(0, {
  ADOP: "Detect Magic/Light/Prestidigitation/Read Aura/Sigil/Needle Darts",
  ADO: "Shield/Daze/Message/Void Warp",
  AO: "Figment/Telekinetic Hand/Telekinetic Projectile/Warp Step",
  DOP: "Guidance/Know the Way",
  AP: "Electric Arc/Ignition/Frostbite/Caustic Blast/Gouging Claw/Tangle Vine",
  DP: "Stabilize/Vitality Lash",
  D: "Divine Lance",
});
add(1, {
  A: "Summon Construct",
  DP: "Heal",
  D: "Harm",
  DO: "Bless/Bane/Sanctuary/Spirit Link",
  O: "Soothe/Phantom Pain/Ill Omen",
  AO: "Force Barrage/Sure Strike/Phantasmal Minion/Illusory Object/Sleep/Dizzying Colors/Illusory Disguise/Grim Tendrils",
  ADO: "Command/Enfeeble",
  ADOP: "Fear/Runic Weapon/Runic Body/Mystic Armor",
  AP: "Breathe Fire/Thunderstrike/Hydraulic Push/Fleet Step/Gust of Wind/Jump/Pest Form/Spider Sting/Summon Animal/Grease",
  AOP: "Charm",
  P: "Summon Plant or Fungus/Protector Tree",
});
add(2, {
  ADOP: "Dispel Magic/Darkness/Resist Energy/Revealing Light",
  ADO: "See the Unseen",
  DO: "Spiritual Armament/Calm/Silence",
  DOP: "Clear Mind/Sound Body/Cleanse Affliction",
  AO: "Invisibility/Mirror Image/Illusory Creature/Stupefy/Laughing Fit/Telekinetic Maneuver",
  AP: "Blazing Bolt/Enlarge/Floating Flame/Acid Grip/Mist/Oaken Resilience",
  ADP: "Water Walk",
  P: "Animal Form/Speak with Animals",
  AOP: "Humanoid Form",
});
add(3, {
  AP: "Fireball/Lightning Bolt/Wall of Thorns/Insect Form",
  ADP: "Safe Passage",
  AOP: "Haste/Slow",
  D: "Crisis of Faith",
  DP: "Holy Light",
  DO: "Heroism",
  ADO: "Vampiric Feast/Bind Undead/Dream Message",
  ADOP: "Blindness",
  AO: "Enthrall/Ghostly Weapon/Hypnotize",
  O: "Hypercognition",
});
add(4, {
  AP: "Mountain Resilience/Wall of Fire/Aerial Form",
  ADOP: "Fly",
  ADP: "Unfettered Movement",
  AO: "Translocate/Confusion/Flicker/Suggestion/Vision of Death",
  DO: "Talking Corpse",
  D: "Divine Wrath",
  P: "Hydraulic Torrent",
});
add(5, {
  AP: "Howling Blizzard/Wall of Stone/Elemental Form/Control Water/Toxic Cloud",
  ADOP: "Banishment",
  AO: "Hallucination/Illusory Scene",
  ADO: "Sending/Scouting Eye/Invoke Spirits",
  O: "Dreaming Potential",
  D: "Divine Immolation/Breath of Life",
  P: "Moon Frenzy/Plant Form",
});
add(6, {
  AP: "Chain Lightning/Petrify",
  AOP: "Cursed Metamorphosis",
  A: "Disintegrate",
  AO: "Never Mind/Phantasmal Calamity/Mislead/Wall of Force",
  ADOP: "Truesight",
  ADO: "Vampiric Exsanguination",
  D: "Blessed Boundary",
  DP: "Field of Life",
});
add(7, {
  AP: "Fiery Body",
  ADOP: "Energy Aegis",
  AO: "Warp Mind/Project Image/Retrocognition/Duplicate Foe",
  DP: "Regenerate/Execute",
  D: "Divine Decree",
  P: "Volcanic Eruption",
  O: "Visions of Danger",
});
add(8, {
  AP: "Earthquake/Monstrosity Form",
  AO: "Disappearance/Quandary/Uncontrollable Dance/Unrelenting Observation",
  DO: "Canticle of Everlasting Grief",
  DP: "Moment of Renewal",
  D: "Divine Inspiration",
});
add(9, {
  ADO: "Foresight",
  AO: "Phantasmagoria",
  AP: "Falling Stars/Metamorphosis/Implosion",
  ADP: "Massacre",
  DO: "Wails of the Damned/Overwhelming Presence",
  P: "Wrathful Storm",
  O: "Unfathomable Song",
});
add(10, {
  AO: "Freeze Time",
  AP: "Cataclysm",
  D: "Avatar",
  DP: "Revival",
  O: "Fabricated Truth",
  P: "Nature Incarnate/Primal Herd",
  ADOP: "Remake/Indestructibility",
});
spellList.push(
  ...[...coreSpells, ...grantedSpells].map(
    ({ label, rank, traditions, focus, minimum }) => ({
      label,
      rank,
      traditions,
      focus,
      minimum,
    }),
  ),
);
export const bySpellName = new Map(
  spellList.map((x) => [x.label.toLowerCase(), x]),
);

// Crossover option for GM grants. Keep it out of ordinary class selections.
export const eldritchLance = {
  label: "Eldritch Lance",
  rank: 0,
  source: "https://app.demiplane.com/nexus/pathfinder2e/spells/eldritch-lance",
};
export function grantSpellChoice(name: string) {
  const key = name.trim().toLowerCase();
  return key === eldritchLance.label.toLowerCase()
    ? eldritchLance
    : bySpellName.get(key);
}
