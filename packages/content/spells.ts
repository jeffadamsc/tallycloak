import type { Tradition } from "./options.ts";
export type SpellChoice = {
  label: string;
  rank: number;
  traditions: Tradition[];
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
  ADO: "Shield",
  AO: "Daze/Message/Figment/Telekinetic Hand/Telekinetic Projectile/Warp Step",
  DO: "Void Warp",
  DOP: "Guidance/Stabilize",
  AP: "Electric Arc/Ignition/Frostbite/Caustic Blast/Gouging Claw/Tangle Vine",
  DP: "Vitality Lash",
  D: "Divine Lance",
  ADP: "Know the Way",
});
add(1, {
  A: "Force Barrage/Summon Construct",
  DP: "Heal",
  D: "Harm",
  DO: "Bless/Bane/Sanctuary",
  O: "Soothe/Phantom Pain/Ill Omen",
  AO: "Sure Strike/Phantasmal Minion/Illusory Object/Sleep/Dizzying Colors/Illusory Disguise/Grim Tendrils",
  ADO: "Command/Spirit Link",
  ADOP: "Fear/Runic Weapon/Runic Body/Mystic Armor",
  AP: "Breathe Fire/Thunderstrike/Hydraulic Push/Fleet Step/Gust of Wind/Jump/Pest Form/Spider Sting/Summon Animal/Grease",
  AOP: "Charm",
  P: "Summon Plant or Fungus/Protector Tree",
  AOPD: "Enfeeble",
});
add(2, {
  ADOP: "Dispel Magic/Darkness/Resist Energy/See the Unseen",
  DO: "Spiritual Armament/Calm/Silence",
  DOP: "Clear Mind/Sound Body",
  AO: "Invisibility/Mirror Image/Illusory Creature/Stupefy/Laughing Fit/Telekinetic Maneuver",
  AP: "Blazing Bolt/Enlarge/Floating Flame/Acid Grip/Water Walk/Mist/Humanoid Form",
  P: "Animal Form/Oaken Resilience/Speak with Animals",
  AOP: "Revealing Light",
});
add(3, {
  AP: "Fireball/Lightning Bolt/Safe Passage/Wall of Thorns",
  AOP: "Haste/Slow",
  D: "Holy Light/Crisis of Faith",
  DP: "Cleanse Affliction",
  DO: "Heroism/Bind Undead",
  ADO: "Vampiric Feast",
  ADOP: "Blindness",
  AO: "Dream Message/Enthrall/Ghostly Weapon/Hypnotize",
  P: "Insect Form",
  O: "Hypercognition",
});
add(4, {
  AP: "Mountain Resilience/Wall of Fire",
  AOP: "Fly",
  ADOP: "Unfettered Movement",
  A: "Translocate",
  AO: "Confusion/Flicker/Suggestion/Vision of Death",
  DO: "Talking Corpse",
  D: "Divine Wrath",
  P: "Hydraulic Torrent/Aerial Form",
});
add(5, {
  AP: "Howling Blizzard/Wall of Stone/Elemental Form/Control Water/Toxic Cloud",
  ADOP: "Banishment",
  AO: "Hallucination/Illusory Scene/Sending/Scouting Eye",
  DO: "Invoke Spirits",
  O: "Dreaming Potential",
  D: "Divine Immolation/Breath of Life",
  P: "Moon Frenzy/Plant Form",
});
add(6, {
  AP: "Chain Lightning/Petrify/Cursed Metamorphosis",
  A: "Disintegrate/Wall of Force",
  AO: "Never Mind/Phantasmal Calamity/Mislead",
  ADOP: "Truesight",
  DO: "Vampiric Exsanguination",
  D: "Blessed Boundary",
  DP: "Field of Life",
});
add(7, {
  AP: "Fiery Body",
  ADOP: "Energy Aegis",
  AO: "Warp Mind/Project Image/Retrocognition",
  A: "Duplicate Foe",
  DP: "Regenerate",
  D: "Divine Decree",
  DO: "Execute",
  P: "Volcanic Eruption",
  O: "Visions of Danger",
});
add(8, {
  AP: "Earthquake/Monstrosity Form",
  AO: "Disappearance/Quandary/Uncontrollable Dance",
  DO: "Canticle of Everlasting Grief",
  DP: "Moment of Renewal",
  D: "Divine Inspiration",
  A: "Unrelenting Observation",
});
add(9, {
  AO: "Foresight/Phantasmagoria",
  AP: "Falling Stars/Metamorphosis",
  A: "Massacre",
  D: "Overwhelming Presence",
  DO: "Wails of the Damned",
  DP: "Implosion",
  P: "Wrathful Storm",
  O: "Unfathomable Song",
});
add(10, {
  AO: "Freeze Time",
  AP: "Cataclysm",
  D: "Remake/Avatar/Revival",
  O: "Fabricated Truth",
  P: "Nature Incarnate/Primal Herd",
  A: "Indestructibility",
});
export const bySpellName = new Map(
  spellList.map((x) => [x.label.toLowerCase(), x]),
);
