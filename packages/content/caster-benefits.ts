// Original play reminders. The matching featFacts entry supplies the individual
// Archives of Nethys citation. Autonomic Psychic Action uses Paizo’s FAQ.
export const casterBenefits: Record<string, string> = {
  Familiar: "Gain a familiar and choose its daily abilities.",
  "Cantrip Expansion":
    "Prepare two more cantrips daily or add two to your repertoire.",
  "Enhanced Familiar":
    "Start with four daily familiar or master abilities before extra class benefits.",
  "Irresistible Magic":
    "Against your spells, lower the target’s status bonus against magic by 1.",
  "Split Slot":
    "Prepare two alternatives in one slot below your highest rank. Casting one spends both.",
  "Advanced School Spell": "Learn your curriculum’s advanced focus spell.",
  "Form Retention":
    "Prepare a one-minute battle form two slots higher for ten minutes with its original statistics.",
  "Scroll Adept":
    "Prepare two temporary book scrolls at different ranks at least two below your highest. Make three at master spell DC or four at legendary.",
  "Keen Magical Detection":
    "While Detecting Magic, roll initiative twice and keep the higher if an enemy in range has magic.",
  "Magic Sense":
    "Detect visible magic constantly at rank 1 and at rank 3 when you Seek.",
  "Domain Initiate": "Choose a deity domain and learn its initial focus spell.",
  "Healing Hands": "Use d10s for Heal, including damage to undead.",
  "Harming Hands": "Use d10s for Harm, including healing undead.",
  "Emblazon Armament":
    "In ten minutes mark one religious symbol. Followers gain +1 status to weapon damage or shield Hardness for a year or until replaced.",
  "Communal Healing":
    "When Heal restores one creature, another willing living target in range can recover HP equal to rank.",
  "Panic the Dead":
    "Undead failing against Heal become frightened 1. Critical failure adds fleeing until your next turn. Include mindless undead.",
  "Sap Life":
    "If Harm damages a living target and you’re living, regain HP equal to rank once.",
  "Directed Channel": "Area Heal or Harm can use a 60-foot cone.",
  "Selective Energy": "Exclude up to five creatures from area Heal or Harm.",
  Resurrectionist:
    "Healing a dying creature or restoring life and HP grants fast healing 5 for a minute or until unconscious.",
  "Mature Animal Companion":
    "Your mature companion can move or Strike once on your turn without a command.",
  "Incredible Companion": "Advance your mature companion to nimble or savage.",
  "Order Explorer":
    "Join another order for prerequisites and gain its level 1 feat. Observe its anathema.",
  "Plant Empathy":
    "Ask questions and use Diplomacy with plants and fungi within their understanding.",
  "Verdant Weapon":
    "Spend ten minutes imprinting a trained level 0 weapon without metal or machinery. Interact to change between weapon and seed.",
  "Call of the Wild":
    "Spend ten minutes exchanging one prepared druid spell for Summon Animal or Summon Plant or Fungus of equal rank.",
  "Poison Resistance":
    "Resist poison by half your level and gain +1 status to saves against poison.",
  "Elemental Summons":
    "Spend ten minutes exchanging a prepared druid spell for Summon Elemental of equal rank.",
  "Fey Caller":
    "Treat Illusory Disguise, Illusory Object and Illusory Scene as primal spells.",
  "Lingering Composition":
    "Learn the Lingering Composition focus spell to extend compositions.",
  "Versatile Performance":
    "Use Performance to Make an Impression or Demoralize, and acting to Impersonate.",
  "Bardic Lore":
    "Recall Knowledge on any subject at trained proficiency, or expert with legendary Occultism.",
  "Multifarious Muse":
    "Gain another muse for prerequisites and one of its level 1 feats.",
  "Rallying Anthem":
    "Learn the protective Rallying Anthem composition cantrip.",
  "Triple Time": "Learn Triple Time to increase allied movement for one round.",
  "Dirge of Doom":
    "Learn the Dirge of Doom composition to frighten enemies and sustain fear.",
  "Song of Marching": "Learn Song of Marching for extended travel.",
  "Steady Spellcasting":
    "If a reaction disrupts casting, a DC 15 flat check can prevent disruption.",
  Cackle: "Learn the Cackle hex to Sustain magic.",
  "Basic Lesson":
    "Choose a basic lesson, gain its hex and teach its spell to your familiar.",
  Cauldron:
    "Learn four common level 1 oil or potion formulas. Prepare one temporary item, two at master spell DC or three at legendary.",
  "Witch’s Armaments":
    "Choose a brawling attack. Nails deal 1d6 slashing, jaws 1d8 piercing or hair 1d4 bludgeoning.",
  "Ceremonial Knife":
    "Prepare one personal knife wand from a familiar spell, rank 1 plus one per two levels starting at level 8.",
  "Greater Lesson":
    "Choose a basic or greater lesson. Gain its hex and teach its spell to your familiar.",
  "Witch’s Charge":
    "At preparations link to one willing creature. Track its location and conditions and cast touch spells on it within 30 feet.",
  Murksight:
    "Ignore nonmagical precipitation penalties to ranged attacks and Perception and concealment flat checks caused solely by that weather.",
  "Major Lesson":
    "Choose a lesson of any tier. Gain its hex and teach its spell to your familiar.",
  "Hex Focus": "Refocusing restores every spent Focus Point.",
  "Witch’s Broom":
    "Anoint a daily flying mount. Hold it with one hand for 20-foot flight, 10 above 20 Bulk. Over 30 Bulk it crashes.",
  "Rites of Transfiguration":
    "Teach your familiar Cursed Metamorphosis. Exchange a prepared rank 6 or higher spell for it in ten minutes.",
  "Patron’s Claim":
    "Once hourly, two familiar actions deal 10d10 spirit at 30 feet with basic Fortitude. On damaging failure gain one Focus Point and apply drained 2 or 4 on critical failure.",
  "Domain Acumen":
    "Learn an initial domain spell from your mystery as a revelation spell.",
  "Gifted Power":
    "Gain a highest-rank slot restricted to mystery spells and eligible Divine Access or Mysterious Repertoire spells.",
  "Spiritual Sense":
    "During exploration the GM can secretly check for haunts, spirits and ethereal creatures even outside Search.",
  "Read Disaster":
    "Use ten minutes for danger-only Augury. Legendary Religion reduces this to one minute.",
  "Water Walker":
    "At cursebound 1 Stride across liquid to support. At 2 or higher use Water Walk.",
  "Mysterious Repertoire":
    "Include one spell from outside the divine list as a divine repertoire spell.",
  "Revelation’s Focus": "Regain the full focus pool when you Refocus.",
  "Diverse Mystery":
    "Learn another mystery’s initial or advanced revelation spell and give it cursebound.",
  "Propelling Sorcery":
    "Use blood magic to Step freely or move the target 5 feet.",
  "Bloodline Resistance": "Gain +1 status to saves against magic.",
  "Crossblooded Evolution":
    "Learn another bloodline’s blood magic effect and fix any required choices.",
  "Explosion of Power":
    "Blood magic bursts 5 feet for 1d6 per rank with basic Reflex. Arcane deals force, divine spirit, occult mental and primal fire.",
  "Blood Sovereignty":
    "Lose twice the spell rank in HP to use two distinct blood magic effects.",
  "Reflect Harm":
    "After activating this blood magic, return the first spell damage before your next turn on a spell attack hit. Double on a critical hit.",
  "Bloodline Perfection": "Gain one additional rank 10 spell slot.",
  "Spirit Familiar":
    "Manifest an attuned apparition as a spirit familiar during preparations. Its destruction suspends the apparition’s other benefits.",
  "Walk the Wilds": "Add Animal Form to your apparition repertoire.",
  "Spirit Walk":
    "Within 30 feet grant +2 status to Recall Knowledge about spirits, haunts and undead. First turn grants half-level resistance against spirits and haunts.",
  "Instinctive Maneuvers":
    "When relinquishing control allow Grapple, Reposition, Shove or Trip with +2 status to Athletics.",
  "Monstrous Inclinations":
    "An attuned Forest or Ocean Lore apparition grants Monstrosity Form in your apparition repertoire.",
  "Eternal Guide":
    "Once weekly after 24 hours dead, a free soul can return to its chosen surviving settlement of at least 100 people.",
  "Arcane Fists":
    "Fists deal 1d6. Unarmed attacks become magical and can be lethal without penalty. At level 5 apply brawling specialization with spell DC.",
  "Force Fang": "Learn the Force Fang conflux spell.",
  "Expansive Spellstrike":
    "Keep a burst, cone or line when Spellstriking. Include the target and check the origin and disruption.",
  "Spirit Sheath":
    "Store up to 1 Bulk of weapons. Gain +2 circumstance to conceal them and draw before casting during Spellstrike.",
  "Starlit Eyes":
    "Ranged Strikes use DC 4 for concealed or 10 for hidden, reduced to 3 or 9 in Arcane Cascade.",
  "Runic Impression":
    "Learn Runic Impression to temporarily grant a property rune.",
  "Dimensional Disappearance":
    "Gain Invisibility after Dimensional Assault teleports you. You can skip its Strike to remain invisible.",
  "Fused Staff":
    "Fuse a staff into a weapon during preparations or in ten minutes. The fusion ends after a day apart or another fusion.",
  "Muscle Barrier": "Learn the Muscle Barrier grave spell.",
  "Zombie Horde": "Learn the Zombie Horde grave spell.",
  "Bloody Tendrils": "Learn the Bloody Tendrils grave spell.",
  "Bind Heroic Spirit": "Learn the Bind Heroic Spirit grave spell.",
  "Conglomerate of Limbs": "Learn the Conglomerate of Limbs grave spell.",
  "Thick Skin":
    "Add your level to maximum HP. First thrall destroyed each round forces adjacent enemies to save Fortitude against spell DC or become sickened 1.",
  "Sanguine Mastery":
    "Resist bleed by half your level. Gain that much fast healing near a bleeding enemy within 30 feet unless dying.",
  "Become as Spirit":
    "Ignore natural difficult terrain, move through enemies as difficult terrain and gain +2 circumstance to Escape.",
  "Flesh Tsunami": "Learn the Flesh Tsunami grave spell.",
  "Ancestral Mind":
    "Cast ancestry and heritage innate spells as psychic magic using thoughtforms.",
  "Mental Balm":
    "Replace an ally-only amp to grant +2 status to Will against emotions for one minute and counteract eligible fear or stupefaction.",
  "Warp Space":
    "For a ranged amp, measure range, sight, effect and cover from a visible clear square within 30 feet.",
  "Homing Beacon":
    "For one minute an amped hit or failed save makes an invisible target concealed or clears concealment.",
  Thoughtsense:
    "Sense thinking creatures vaguely within 30 feet, improving to imprecise during Unleash Psyche.",
  "Whispering Steps":
    "On an amped hit or failed save force a safe half-Speed Stride. Grant 24 hours of immunity after movement.",
  "Shatter Space":
    "Amp a spell of at least two actions to create an aura up to 20 feet. Entering or starting inside deals 1d6 slashing per rank with basic Reflex and prone on critical failure.",
  "Target of Psychic Ire":
    "For three rounds one amped target takes 1d4 bludgeoning per rank at turn start with basic Reflex.",
  "Autonomic Psychic Action":
    "You are permanently quickened for psyche actions only.",
  "Advanced Weaponry":
    "Add an eligible maneuver, nonlethal or versatile trait to a starting eidolon melee attack.",
  "Energy Heart":
    "Convert one eidolon attack to acid, cold, electricity or fire and grant matching resistance equal to half level, minimum 1.",
  "Alacritous Action": "Increase your eidolon’s Speed by 10 feet.",
  "Reinforce Eidolon": "Learn the Reinforce Eidolon link cantrip.",
  "Ranged Combatant":
    "Give your eidolon a magical propulsive 1d4 unarmed attack with a 30-foot increment.",
  "Steed Form":
    "Keep your full action count while riding your sufficiently large eidolon.",
  "Lifelink Surge": "Learn the Lifelink Surge link spell.",
  "Hulking Size": "Your eidolon becomes Large with 10-foot reach.",
  "Weighty Impact":
    "Give a shove or trip eidolon attack both traits and the Knockdown and Push actions.",
  "Towering Size": "Your eidolon becomes Huge with 15-foot reach.",
  "Airborne Form": "Your eidolon gains a fly Speed matching its Speed.",
  "Resilient Shell":
    "Your eidolon resists physical damage by 5, increasing to 6 at level 17.",
  "Spell-Repelling Form":
    "Your eidolon gains +1 status to saves against magic.",
  "Ever-Vigilant Senses":
    "Your eidolon gains +2 circumstance to Perception, sees invisible creatures as concealed and can be flanked only by higher-level foes.",
};
