// School-specific access. Do not infer full tradition or rarity from school access.
const tables: Record<string, string[]> = {
  "Battle Magic": [
    "Shield/Telekinetic Projectile",
    "Breathe Fire/Force Barrage/Mystic Armor",
    "Mist/Resist Energy",
    "Fireball/Earthbind",
    "Wall of Fire/Weapon Storm",
    "Howling Blizzard/Impaling Spike",
    "Chain Lightning/Disintegrate",
    "Energy Aegis/True Target",
    "Arctic Rift/Desiccate",
    "Falling Stars",
  ],
  "Civic Wizardry": [
    "Prestidigitation/Read Aura",
    "Hydraulic Push/Pummeling Rubble/Summon Construct",
    "Revealing Light/Water Walk",
    "Cozy Cabin/Safe Passage",
    "Creation/Unfettered Movement",
    "Control Water/Wall of Stone",
    "Disintegrate/Wall of Force",
    "Retrocognition/Planar Palace",
    "Earthquake/Pinpoint",
    "Foresight",
  ],
  Mentalism: [
    "Daze/Figment",
    "Dizzying Colors/Sleep/Sure Strike",
    "Illusory Creature/Stupefy",
    "Dream Message/Mind Reading",
    "Nightmare/Vision of Death",
    "Hallucination/Illusory Scene",
    "Never Mind/Phantasmal Calamity",
    "Project Image/Warp Mind",
    "Disappearance/Uncontrollable Dance",
    "Phantasmagoria",
  ],
  "Protean Form": [
    "Gouging Claw/Tangle Vine",
    "Jump/Pest Form/Spider Sting",
    "Enlarge/Humanoid Form",
    "Feet to Fins/Vampiric Feast",
    "Mountain Resilience/Vapor Form",
    "Elemental Form/Toxic Cloud",
    "Cursed Metamorphosis/Petrify",
    "Duplicate Foe/Fiery Body",
    "Desiccate/Monstrosity Form",
    "Metamorphosis",
  ],
  "the Boundary": [
    "Telekinetic Hand/Void Warp",
    "Grim Tendrils/Phantasmal Minion/Summon Undead",
    "Darkness/See the Unseen",
    "Bind Undead/Ghostly Weapon",
    "Flicker/Translocate",
    "Banishment/Invoke Spirits",
    "Vampiric Exsanguination/Teleport",
    "Eclipse Burst/Interplanar Teleport",
    "Quandary/Unrelenting Observation",
    "Massacre",
  ],
  "Ars Grammatica": [
    "Message/Sigil",
    "Command/Disguise Magic/Runic Body/Runic Weapon",
    "Dispel Magic/Translate",
    "Enthrall/Veil of Privacy",
    "Suggestion/Dispelling Globe",
    "Sending/Truespeech",
    "Repulsion/Spellwrack",
    "Contingency/Planar Seal",
    "Quandary/Unrelenting Observation",
    "Detonate Magic",
  ],
};
export const curricula = new Map(
  Object.entries(tables).map(([name, rows]) => [
    "School of " + name,
    rows.map((row) => row.split("/")),
  ]),
);
export function course(path: string, rank: number) {
  return (curricula.get(path) ?? [])
    .flatMap((row, n) =>
      n <= rank && !!rank === !!n
        ? row.map((label) => ({ label, rank: n }))
        : [],
    )
    .sort((a, b) => b.rank - a.rank);
}
