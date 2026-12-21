import { generalFeats, skillFeats } from "./creation.ts";

// Passive feat reminders. See the individual Archives of Nethys IDs in feat-facts.ts.
// These describe choices, timing and checks, including benefits that need GM review.
export const heritageBenefits: Record<string, string> = {
  // Ancestry

  "Natural Ambition":
    "Choose another 1st-level feat from your own class if you qualify.",
  "Natural Skill": "Train in two skills of your choice.",
  "General Training": "Take an eligible 1st-level general feat.",
  "Cooperative Nature": "Add a +4 circumstance bonus to your Aid check.",
  "Haughty Obstinacy":
    "Upgrade a successful save against direct mental control. A failed attempt to Coerce you critically fails.",
  "Unconventional Weaponry":
    "Use simpler proficiency for your chosen uncommon cultural weapon. Full martial training also opens eligible advanced choices.",
  "Sense Allies":
    "Within 60 feet, locate willing allies you know are present as hidden. Target hidden willing allies there with a DC 5 flat check.",
  "Clever Improviser":
    "Gain Untrained Improvisation and attempt skill actions that normally need trained proficiency.",
  "Hardy Traveler":
    "Raise both Bulk limits by 1. Add 10 feet to overland Speed as a circumstance bonus.",
  "Group Aid":
    "After Aiding a non-attack skill check, Aid other allies doing the same task that round for free if your preparation applies.",
  "Cooperative Soul":
    "When expert or better in the skill, either kind of failure on an Aid roll becomes a success.",
  "Advanced General Training":
    "Choose an eligible general feat of level 7 or lower.",
  "Stubborn Persistence":
    "Roll a DC 17 flat check to resist fatigue. If the cause persists, the GM sets repeat intervals.",
  "Dwarven Lore":
    "Train Crafting and Religion and take Additional Lore for Dwarf Lore.",
  "Unburdened Iron":
    "Ignore armor Speed reductions. Reduce other Speed penalties by 5 feet.",
  "Rock Runner":
    "Ignore difficult stony terrain and uneven earth or stone. Check the benefits to Balance on these surfaces.",
  "Defy the Darkness":
    "Gain greater darkvision. Forgo spells, activations and abilities bearing the darkness trait.",
  "Dwarven Doughtiness": "At turn end, reduce frightened by 2 in total.",
  "Dwarven Weapon Familiarity":
    "Gain dwarf weapon access. Use easier proficiency for dwarf weapons, battle axes, picks and warhammers, with critical specialization from level 5.",
  "Mountain Strategy":
    "Add +1 circumstance damage with weapons and unarmed attacks against giants, goblins, hryngars and orcs.",
  "Mountain’s Stoutness":
    "Add your level to maximum HP. Recovery DC is 9 + dying, or 6 + dying with Toughness. Both HP increases apply.",
  "Nimble Elf": "Increase land Speed by 5 feet.",
  "Elven Lore":
    "Train Arcana and Nature and take Additional Lore for Elf Lore.",
  Forlorn:
    "Gain +1 circumstance on saves against emotion effects and upgrade a rolled success to critical success.",
  "Ancestral Longevity":
    "During daily preparations, train temporarily in one skill until you prepare again.",
  "Elven Weapon Familiarity":
    "Gain elf weapon access. Use easier proficiency for elf weapons, rapiers and shortbows or longbows, including composite versions. Check critical specialization at level 5.",
  "Otherworldly Magic":
    "Cast one chosen arcane cantrip innately at will. Heighten to half your level rounded up.",
  "Unwavering Mien":
    "Shorten mental effects lasting at least 2 rounds by 1 round. Improve saves against sleep by one degree.",
  "Ageless Patience":
    "Double the time for an eligible skill or Perception check to gain +2 circumstance and ignore the natural 1 downgrade.",
  "Ancestral Suspicion":
    "Gain +2 circumstance on saves against control and on Sense Motive checks to detect control in others.",
  "Tree Climber": "Use a climb Speed of 10 feet.",
  "Gnome Obsession":
    "Gain Additional Lore and Assurance for the same chosen Lore. Retrain both together when changing subjects.",
  "Gnome Weapon Familiarity":
    "Gain access to gnome weapons and kukris. Check easier proficiency for gnome weapons, glaives and kukris, then critical specialization at level 5.",
  "Animal Accomplice":
    "Choose an animal familiar and select its daily abilities.",
  "Fey Fellowship":
    "Gain +2 circumstance to Perception and saves against fey. You can immediately Make an Impression on meeting a fey socially.",
  "Cautious Curiosity":
    "Cast disguise magic and silence on yourself once each per day at rank 2. Use your ancestry’s arcane or occult tradition.",
  "Illusion Sense":
    "Gain +1 circumstance on Perception and Will against illusions. Ask for a secret disbelief check within 10 feet of eligible illusions.",
  "Vivacious Conduit":
    "A 10-minute rest heals Constitution modifier × half your level in HP. Combine this vitality healing with Treat Wounds.",
  "Homeward Bound":
    "Use innate primal interplanar teleport twice a week between the First World and the Universe.",
  "Goblin Lore":
    "Train Nature and Stealth and take Additional Lore for Goblin Lore.",
  "Rough Rider":
    "Gain Ride and +1 circumstance when commanding a wolf or goblin dog mount. A wolf companion gains the mount special ability.",
  "Very Sneaky":
    "Sneak 5 feet farther, capped by Speed. With consecutive successful Sneaks, regain cover or concealment by turn end.",
  "Junk Tinker":
    "Craft shoddy level 0 items from scrap for one-quarter Price. You ignore shoddy penalties on your own work.",
  "Burn It!":
    "For fire damage, add a status bonus of half spell rank or a quarter of alchemical item level, minimum +1. Add +1 status to persistent fire.",
  "City Scavenger":
    "Gain +1 circumstance to Subsist. In settlements choose Society or Survival, and check for salvage in cities.",
  Vandal:
    "Train Thievery. Strikes against traps or unattended objects bypass 5 Hardness.",
  "Cave Climber": "Use a climb Speed of 10 feet.",
  "Halfling Lore":
    "Train Acrobatics and Stealth and take Additional Lore for Halfling Lore.",
  "Sure Feet":
    "Balance and Climb without becoming off-guard. Upgrade a successful roll on either to critical success.",
  "Unfettered Halfling":
    "Upgrade successes to Escape or save against being grabbed, immobilized or restrained. Failed Grapples against you critically fail.",
  "Watchful Halfling":
    "Gain +2 circumstance to Sense Motive when looking for signs of enchantment or possession.",
  "Distracting Shadows":
    "Use a creature at least one size larger as cover when you Hide or Sneak.",
  "Folksy Patter":
    "Hide a three-word message in casual conversation and check whether listeners understand the code.",
  "Halfling Weapon Familiarity":
    "Gain halfling weapon access. Use easier proficiency for halfling weapons, slings and shortswords, plus critical specialization from level 5.",
  "Cultural Adaptability":
    "Gain Adopted Ancestry and an eligible 1st-level feat from that ancestry.",
  Irrepressible:
    "Successful emotion saves become critical successes. Gutsy halflings also turn critical failures on those saves into failures.",
  "Unhampered Passage":
    "Once per day, cast innate primal unfettered movement on yourself.",
  "Leshy Lore":
    "Train Nature and Stealth and take Additional Lore for Leshy Lore.",
  Seedpod:
    "Gain a 1d4 bludgeoning unarmed ranged attack with a 30-foot increment. A critical hit imposes −10 feet circumstance to Speed until your next turn starts.",
  "Shadow of the Wilds":
    "Outside urban areas, Cover Tracks automatically alongside your chosen exploration activity.",
  "Speak with Kindred":
    "Converse and use Diplomacy with plants and fungi. Gain +2 circumstance with your own kind.",
  "Bark and Tendril":
    "Cast entangling flora and oaken resilience as rank 2 primal innate spells once each per day.",
  "Lucky Keepsake":
    "While you have your keepsake, gain +1 circumstance to saves against spells and other magical effects.",
  "Solar Rejuvenation":
    "Rest outdoors for 10 minutes in daylight to heal Constitution modifier × half your level in HP, alongside Treat Wounds.",
  "Grasping Reach":
    "Interact to extend a qualifying two-handed melee weapon to 10-foot reach. Lower its damage die by one size while extended.",
  "Harmlessly Cute":
    "Gain Shameless Request and +1 circumstance when you use Deception for initiative.",
  Undaunted:
    "Gain +1 circumstance on emotion saves. A successful roll becomes a critical success.",
  "Anchoring Roots":
    "Gain Steady Balance. Anchor on solid ground for 1 action to bolster defenses against Trip, Shove and Reposition until you move.",
  "Orc Lore":
    "Train Athletics and Survival and take Additional Lore for Orc Lore.",
  "Orc Weapon Familiarity":
    "Gain orc weapon access. Use easier proficiency for orc weapons, falchions and greataxes, plus critical specialization from level 5.",
  "Iron Fists": "Your fists lose nonlethal and gain the shove trait.",
  "Beast Trainer": "Train Nature and choose either Pet or Train Animal.",
  "Bloody Blows":
    "A critical hit with a lethal unarmed Strike also inflicts 1d4 persistent bleed.",
  "Undying Ferocity":
    "When using Orc Ferocity, gain temporary HP equal to your level.",
  "Incredible Ferocity": "Orc Ferocity becomes available once per hour.",
  Tusks:
    "Gain a finesse tusk attack in the brawling group dealing 1d6 piercing.",
  "Athletic Might":
    "When you roll a success to Climb or Swim with Athletics, upgrade it to critical success.",
  "Scar-Thick Skin":
    "Recover from persistent bleed at flat DC 10, or DC 5 with effective assistance.",
  "Catfolk Lore":
    "Train Acrobatics and Survival and take Additional Lore for Catfolk Lore.",
  "Catfolk Weapon Familiarity":
    "Gain catfolk weapon access. Check easier proficiency for catfolk weapons, kamas, kukris, scimitars and sickles, plus critical specialization at level 5.",
  "Saber Teeth": "Gain a brawling jaws attack dealing 1d6 piercing.",
  "Climbing Claws": "Use a climb Speed of 10 feet.",
  "Evade Doom":
    "When you would become doomed, a successful DC 17 flat check prevents it.",
  "Hobgoblin Lore":
    "Train Athletics and Crafting and take Additional Lore for Hobgoblin Lore.",
  "Hobgoblin Weapon Familiarity":
    "Gain hobgoblin weapon access. Check easier proficiency for hobgoblin weapons, glaives, longswords and longbows or shortbows including composite versions.",
  "Alchemical Scholar":
    "Gain Alchemical Crafting or an alternate 1st-level Crafting feat. Add a common level 1 alchemical formula, then one of each new level.",
  "Stone Face":
    "Gain +1 circumstance to fear saves and +2 circumstance to Will DC against Intimidation actions.",
  "Vigorous Health":
    "When you would become drained, a successful DC 17 flat check prevents it.",
  "Agonizing Rebuke":
    "After Demoralizing, deal mental damage each enemy turn start while frightened within 30 feet, up to 1 minute. Start at 1d4 and increase with Intimidation rank.",
  "Squad Tactics":
    "An enemy in reach of both you and at least two allies is off-guard to you.",
  "Kholo Lore":
    "Train Stealth and Survival and take Additional Lore for Kholo Lore.",
  "Kholo Weapon Familiarity":
    "Gain kholo weapon access. Check easier proficiency for kholo weapons, flails, khopeshes, mambeles and war flails, plus critical specialization at level 5.",
  Crunch: "Your jaws deal 1d8 piercing and gain grapple.",
  "Pack Hunter":
    "Gain +2 circumstance to Aid checks. Allies also gain +2 circumstance when Aiding you.",
  "Sensitive Nose": "Gain scent as an imprecise sense out to 30 feet.",
  "Affliction Resistance":
    "Gain +1 circumstance to disease and poison saves and upgrade successes. If another ability already upgrades that success, improve critical failures to failures.",
  "Ambush Hunter":
    "You can Scout and Avoid Notice together during exploration.",
  "Grandmother’s Wisdom":
    "Cast rank 2 augury twice per day as an innate occult spell.",
  "Ancestor’s Rage":
    "Once a day, use innate rank 5 occult animal form to assume canine form.",
  "Impaling Bone":
    "Cast innate rank 7 occult impaling spike once per day. Your bone spike has ghost touch and can pin incorporeal creatures.",
  "Kobold Lore":
    "Train Stealth and Thievery and take Additional Lore for Kobold Lore.",
  "Kobold Weapon Familiarity":
    "Gain kobold weapon access. Check easier proficiency for kobold weapons and picks of all three sizes, plus critical specialization from level 5.",
  "Dragon’s Presence":
    "Fear saves turn successes and failures into their critical versions. Gain +1 circumstance to Demoralize foes of your level or lower.",
  "Snare Setter":
    "Train Crafting or another skill if already trained. Gain Snare Crafting with access to uncommon kobold snares and formulas.",
  Winglets:
    "Add 5 feet to horizontal Leaps, overlapping Powerful Leap. Check the extra distance allowed on Long Jumps.",
  "Between the Scales":
    "When striking an off-guard target, gain backstabber with an agile and finesse melee weapon or unarmed attack.",
  "Close Quarters":
    "If you and an ally are both Small or smaller, you can finish moving in their square. Only two creatures can share it.",
  "Lizardfolk Lore":
    "Train Survival and either Nature or Occultism. Take Additional Lore for Lizardfolk Lore.",
  "Iruxi Armaments":
    "Choose 1d6 slashing claws with versatile piercing, 1d8 piercing fangs or a 1d6 bludgeoning tail with sweep. Check critical specialization at level 5.",
  "Gecko’s Grip":
    "Gain Combat Climber and upgrade successful Climb rolls to critical successes. Cliffscale lizardfolk instead gain a 15-foot climb Speed.",
  "Bone Magic":
    "Choose an occult or primal cantrip to cast innately at will. Record the tradition for related ancestry magic.",
  "Reptile Speaker":
    "Speak and use Diplomacy with reptiles the GM identifies as animals.",
  "Flexible Tail":
    "Use your tail for simple Interact actions without a check or fine manipulation. It cannot hold items.",
  "Swift Swimmer":
    "Gain a 15-foot swim Speed, increased to 25 feet for wetlander lizardfolk.",
  "Terrain Advantage":
    "Non-lizardfolk in difficult terrain are off-guard to you. In water the same applies to those without a swim Speed if you have one.",
  "Primal Rampage":
    "Cast innate primal unfettered movement and mountain resilience at rank 4 once each per day. Spend 3 actions to cast both together if available.",
  "Scion Transformation":
    "After the 24-hour transformation, apply enlarge permanently and raise your maximum HP by your level.",
  "Ratfolk Lore":
    "Train Acrobatics and Stealth and take Additional Lore for Ratfolk Lore.",
  "Cheek Pouches":
    "Store four items of light Bulk or less, each at most 1 foot long. Interact to stow or retrieve one. Occupied pouches impede speech.",
  "Pack Rat":
    "Increase mundane container and vehicle capacity by half. Continue counting the actual Bulk carried.",
  "Rat Familiar": "Gain a familiar whose base form is a rat.",
  Ratspeak: "Converse and use Diplomacy with rodents.",
  "Cornered Fury":
    "A larger foe that damages you with a critical hit becomes off-guard to you for 1 round.",
  "Lab Rat":
    "Gain +1 circumstance on saves against disease and poison. A rolled success becomes a critical success.",
  "Rat Magic":
    "Cast innate primal animal messenger once a day using a rat. Without a rat in range the casting is lost.",
  Overcrowd:
    "If Small, you can end movement sharing a square with a Small ally. Limit two creatures in the square.",
  "Skittering Sneak": "Use your full Speed when you Sneak.",
  "Warren Digger": "Gain a burrow Speed of 15 feet.",
  "Tengu Lore":
    "Train Society and Survival and take Additional Lore for Tengu Lore.",
  "Tengu Weapon Familiarity":
    "Gain access and easier proficiency for tengu weapons, katana, khakkara, temple sword and wakizashi. Check critical specialization at level 5.",
  "Scavenger’s Search":
    "Gain +2 circumstance to Seek objects, secret doors or hazards within 30 feet.",
  "Uncanny Agility":
    "Gain Steady Balance and Step into difficult terrain caused by uneven ground.",
  "Tengu Feather Fan":
    "Use Wave Fan for tengu magic, starting with rank 1 gust of wind. Replace a lost or destroyed fan during preparations.",
  "Trickster Tengu":
    "Once per day, cast innate rank 7 primal aerial form as a bird or cursed metamorphosis.",
  "Tripkee Lore":
    "Train Nature and Stealth and take Additional Lore for Tripkee Lore.",
  "Tripkee Weapon Familiarity":
    "Gain tripkee weapon access. Check easier proficiency for tripkee weapons, blowguns, darts, hatchets, scythes and shortbows.",
  "Long Tongue":
    "Extend your tongue 5 feet beyond normal reach for touch spells or simple Interact actions.",
  "Croak Talker": "Converse and use Diplomacy with amphibian animals.",
  "Jungle Strider":
    "Ignore difficult terrain in forests and jungles. Balance on plants without becoming off-guard and upgrade successful rolls.",
  "Nocturnal Tripkee": "Gain darkvision. In darkness, see in black and white.",
  "Tongue Tether":
    "With your mouth free, use your tongue to Disarm, Grab an Edge, Reposition or Trip. Long Tongue adds 5 feet of reach.",
  "Fantastic Leaps":
    "Increase horizontal Leap distance by 10 feet and vertical distance by 5 feet.",
  "Prodigious Climber":
    "Gain a 10-foot climb Speed, increased to 20 feet for stickytoe tripkees.",
  "Unbound Leaper":
    "Leap 30 feet in any direction without Athletics. Land on solid ground or fall after your next action. Fantastic Leaps extends the distance.",

  // Skill

  "Continual Recovery":
    "Your patients can receive your Treat Wounds again after 10 minutes. Other healers track their own immunity.",
  "Ward Medic":
    "Treat Disease or Treat Wounds for up to 2 patients, rising to 4 at master Medicine and 8 at legendary.",
  "Risky Surgery":
    "For Treat Wounds, deal 1d8 slashing before treatment to gain +2 circumstance to Medicine and upgrade a successful roll to critical success.",
  "Cat Fall":
    "Reduce fall distance by 10 feet, 25 at expert Acrobatics or 50 at master. At legendary land upright without falling damage.",
  "Quick Jump":
    "High Jump or Long Jump in 1 action without the opening Stride or its distance requirement.",
  "Hefty Hauler": "Raise both your encumbered and maximum Bulk limits by 2.",
  "Titan Wrestler":
    "Disarm, Grapple, Reposition, Shove or Trip up to two sizes above yours, or three with legendary Athletics.",
  "Intimidating Glare":
    "Make Demoralize visual instead of auditory to ignore the language penalty.",
  "Group Coercion":
    "Compare one Coerce roll with each target’s Will DC. The limit is 5, 10, 25 or 50 targets as Intimidation rank rises.",
  Hobnobber:
    "Halve Gather Information time. At master Diplomacy, turn critical failures on this activity into failures.",
  "Natural Medicine":
    "Use Nature and its proficiency thresholds to Treat Wounds. Keep Medicine for unrelated actions and prerequisites.",
  "Quick Repair":
    "Repair in 1 minute, 3 actions at master Crafting or 1 action at legendary.",
  "Magical Crafting":
    "Craft magical items and add formulas for four common magic items of level 2 or lower.",
  "Alchemical Crafting":
    "Craft alchemical items and add four common 1st-level alchemical formulas.",
  "Experienced Smuggler":
    "Against passive observers, use at least 10 on the die to conceal small items, 15 at master Stealth. At legendary this succeeds automatically.",
  Pickpocket:
    "Ignore the −5 for closely guarded objects when you Steal or Palm an Object. Check limits on conspicuous gear.",
  Forager:
    "Subsist with Survival for at least a success. Provide for 4 additional creatures at trained, increasing with rank and critical success.",
  "Quiet Allies":
    "While allies Follow the Expert as you Avoid Notice, roll once with the lowest Stealth modifier. Roll initiative individually.",
  "Foil Senses":
    "Count as taking precautions against unusual senses whenever you Hide, Sneak or Avoid Notice.",
  "Legendary Sneak":
    "Hide and Sneak without cover or concealment. Keep Avoid Notice benefits during other exploration tactics.",
  "Steady Balance":
    "Upgrade successful Balance rolls to critical successes. Balancing on narrow or uneven ground leaves you protected from off-guard.",
  "Nimble Crawl":
    "Crawl half your Speed, or full Speed with master Acrobatics. At legendary, being prone no longer makes you off-guard.",
  "Combat Climber":
    "Climb without becoming off-guard. You need one free hand and both legs.",
  "Underwater Marauder":
    "Ignore off-guard from water and the water attack penalty for bludgeoning or slashing melee weapons.",
  "Powerful Leap":
    "Leap 5 feet upward and extend horizontal Leaps by 5 feet, including eligible jumps.",
  "Rapid Mantel":
    "Use Athletics to Grab an Edge and pull up to standing. Also pull up when a Climb or Leap reaches within 5 feet below the top.",
  "Quick Climb":
    "Climb 5 feet farther on a success or 10 on a critical success, capped by Speed. Legendary Athletics grants a climb Speed equal to Speed.",
  "Wall Jump":
    "Jump again immediately after reaching a wall to avoid falling. High Jump or Long Jump takes 1 action without a Stride.",
  "Cloud Jump":
    "Triple successful Long Jump distance. Use ordinary Long Jump distances for a successful High Jump. Spend extra actions to raise the Speed cap.",
  "Specialty Crafting":
    "Gain +1 circumstance to Craft within the selected specialty, rising to +2 with master Crafting.",
  "Communal Crafting":
    "Eligible helpers reduce raw material cost using their own rank and level minus 1 on the Earn Income table.",
  Inventor:
    "Use Craft during downtime to invent an unknown common formula, paying the initial half Price in materials.",
  "Craft Anything":
    "With the required crafting feat, level and proficiency, bypass many additional item requirements. Check remaining exceptions with the GM.",
  "Charming Liar":
    "Once per conversation, a critical success on a qualifying Lie improves one target’s attitude by one step.",
  "Lengthy Diversion":
    "A critical Create a Diversion keeps you hidden for at least one more round. The GM sets the duration.",
  "Lie to Me":
    "During conversation, use your Deception DC against a Lie if higher than your Perception DC.",
  Confabulator:
    "Reduce the DC bonus against repeated Lies or attempts to Create a Diversion to +2, +1 at master Deception or zero at legendary.",
  "Quick Disguise":
    "Prepare a disguise in one-tenth the time. A full disguise and Impersonate take 3 actions at master Deception or 1 at legendary.",
  "Slippery Secrets":
    "Roll Deception against magic trying to read thoughts, identify you or detect lies.",
  "Group Impression":
    "Make an Impression with one roll against individual Will DCs. Target 10, 20, 50 or 100 listeners as Diplomacy rank rises.",
  "Glad-Hand":
    "Make an Impression immediately at a social meeting. After failure you can try again following a minute of conversation.",
  "Shameless Request":
    "Reduce an outrageous Request’s DC increase by 2. Turn a critical failure to Request into a failure.",
  "Quick Coercion":
    "Coerce outside combat after a single round of conversation.",
  "Lasting Coercion":
    "A successful Coerce can last up to a week, or a month with legendary Intimidation. The GM determines actual duration.",
  "Terrified Retreat":
    "Critically Demoralizing a lower-level foe also makes it flee for 1 round.",
  "Robust Recovery":
    "When treating disease or poison, or receiving that treatment, a successful treatment grants +4 circumstance and upgrades a successful patient save.",
  "Legendary Medic":
    "Once per patient per day, spend an hour and roll Medicine against the source DC to remove a disease, blinded, deafened, doomed or drained. Powerful sources increase the DC.",
  "Train Animal":
    "Spend downtime teaching an animal a basic action or reinforcing one it knows. Agree on time and difficulty with the GM.",
  "Bonded Animal":
    "Spend 7 downtime days with a friendly or helpful ordinary animal. Roll Nature against Will DC to bond with it.",
  "Oddity Identification":
    "When you notice magic, identify signs of mental influence, fortune, misfortune or detection without a separate check.",
  "Schooled in Secrets":
    "Use Occultism to Gather Information about secret groups or Impersonate a member. Recognize unconcealed members of your own group.",
  "Bizarre Magic":
    "Raise the DC to Recognize your spells or Identify your magic by 5.",
  "Fascinating Performance":
    "Compare Perform against an observer’s Will DC to fascinate for 1 round. In combat or similar danger a critical success is required.",
  "Impressive Performance":
    "Make an Impression using Performance. After performing for at least 10 minutes you can address multiple audience members.",
  "Legendary Performer":
    "People trained in Society usually know your reputation. Their starting attitude can improve by one step.",
  "Student of the Canon":
    "Avoid critical failures on religious texts and doctrine checks. When recalling your own tenets, upgrade failures and successes.",
  "Divine Guidance":
    "Study your faith’s writings for 10 minutes, then roll Religion at the GM’s DC for insight into a chosen problem.",
  "Courtly Graces":
    "Use Society to Make an Impression on nobles or Impersonate a noble role. People generally assume ties to the nobility.",
  "Read Lips":
    "Read visible lips in a known language. For difficult or encounter use, roll Society while fascinated and off-guard.",
  "Sign Language":
    "Gain signed forms of your languages. Use visual communication with both hands for complex ideas.",
  Multilingual:
    "Learn two accessible languages and add another at master Society and again at legendary.",
  "Legendary Linguist":
    "Improvise a shared vocabulary to exchange basic ideas with creatures that use language.",
  "Terrain Stalker":
    "While undetected in your chosen terrain, Sneak up to 5 feet without a roll if you stay more than 10 feet from enemies.",
  "Swift Sneak":
    "Sneak at full Speed and use a suitable burrow, climb, fly or swim Speed.",
  "Experienced Tracker":
    "Track at full pace with −5 to Survival. Master removes the penalty. Legendary removes hourly rechecks unless the trail changes.",
  "Survey Wildlife":
    "Inspect wilderness signs for 10 minutes and roll Survival to identify nearby wildlife.",
  "Terrain Expertise":
    "Gain +1 circumstance to Survival checks in your chosen terrain.",
  "Planar Survival":
    "Use Survival to Subsist on other planes even when ordinary food and resources are missing.",
  "Legendary Survivalist":
    "Survive without food or water and ignore temperature damage from severe, extreme and incredible heat or cold.",
  "Subtle Theft":
    "Observers take −2 circumstance to Perception DC against a successful theft. After a diversion, one theft or palming action preserves undetected.",
  "Quick Unlock": "Pick a Lock in 1 action.",
  "Legendary Thief":
    "Attempt theft of wielded or conspicuous gear while remaining hidden. Allow at least a minute, longer for complicated removals.",

  // General

  Toughness:
    "Add your level to maximum HP and lower your recovery check DC by 1.",
  Fleet: "Increase land Speed by 5 feet.",
  "Incredible Initiative":
    "Add a +2 circumstance bonus to your initiative roll.",
  "Untrained Improvisation":
    "For untrained skills use level minus 2 as proficiency, level minus 1 from level 5 and full level from level 7. Trained actions still require training.",
  "Prescient Planner":
    "Spend 1 minute retrieving previously undeclared common adventuring gear from your pack. Check purchase, encumbrance and half-level limits.",
  "Armor Proficiency":
    "Train in the next armor category from light through heavy. Reach expert in that category at level 13.",
  "Weapon Proficiency":
    "Train in martial weapons, or one advanced weapon if already trained in all martial weapons. Reach expert at level 11.",
  "Breath Control":
    "Hold air for 25 times the usual duration. Gain +1 circumstance to saves against inhaled effects and upgrade successful rolls.",
  "Fast Recovery":
    "Double rest healing. Fortitude successes against ongoing disease or poison reduce 2 stages, critical successes 3. Reduce each benefit by one for virulent cases.",
  "Feather Step": "Step into ordinary difficult terrain.",
  Pet: "Choose two pet abilities. Track 5 HP per level and Speed 25 feet, using swim Speed for an aquatic pet.",
  Ride: "Automatically command a mounted animal to move. It acts on your turn after the initial mounting transition.",
  Diehard:
    "Your usual death threshold rises to dying 5. Apply doomed and any other modifiers.",
  "Adopted Ancestry":
    "Choose an accessible ancestry. Select its feats where the required physiology permits.",

  // Additional entries checked at https://pf2e.fyi/feat/ with the following slugs.
  // clan-protector, sheltering-slab, battleforger, gnome-polyglot, halfling-ingenuity, deaths-drums

  "Clan Protector":
    "Interact to parry with your clan dagger for an adjacent ally. The ally keeps the AC bonus only while adjacent.",
  "Sheltering Slab":
    "Stay on the ground beside a stone wall at least your height to avoid becoming off-guard from flanking.",
  Battleforger:
    "Work for 1 hour on armor or a weapon without potency. Apply +1 potency until your next daily preparations.",
  "Gnome Polyglot":
    "Learn three languages. Each selection of Multilingual grants three languages in place of its usual pair.",
  "Halfling Ingenuity":
    "Attempt trained skill actions without training. Check your level bonus and +4 circumstance on a qualifying Halfling Luck reroll.",
  "Death’s Drums":
    "Gain +2 circumstance to Fortitude saves while wounded or taking persistent damage.",

  // Legacy entries at https://pf2.d20pfsrd.com/feat/ with slugs sharp-fangs and ritual-reservation.
  "Sharp Fangs":
    "Gain an unarmed fangs attack dealing 1d8 piercing. Check whether you already have this option from Iruxi Armaments.",
  "Ritual Reservation":
    "Spend 2 actions to resemble an ordinary plant or fungus. Use tree shape while retaining Small size and your senses.",

  // Names still lacking an exact source. Keep them distinct from similar options.

  "Eat Anything":
    "Unverified feat name. Ask the GM for its source before applying food or poison benefits. Check Irongut Goblin separately.",
  "Hurried Retreat":
    "Unverified feat name. Confirm the action and trigger with the GM before moving. Check the separate kobold feat Scamper.",
  "Tengu Mariner":
    "Unverified feat name. Confirm the source of any swim Speed with the GM. Check the Wavediver Tengu heritage separately.",
};

for (const name of Object.keys(skillFeats)) {
  const skill = name.match(/^Assurance \((.+)\)$/)?.[1];
  if (skill)
    heritageBenefits[name] =
      `For ${skill}, choose a result of 10 + your proficiency bonus without rolling. Ignore all other modifiers.`;
}
for (const name of generalFeats) {
  const defense = name.match(/^Canny Acumen \((.+)\)$/)?.[1];
  if (defense)
    heritageBenefits[name] =
      `Become expert in ${defense}. At level 17, increase that proficiency to master.`;
}
