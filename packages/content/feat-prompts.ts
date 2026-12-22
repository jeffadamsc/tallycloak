export const featPrompts: Record<string, string> = {
  "Blessed Spell":
    "Cast a qualifying spell on one ally next. Use its rank and DC to counteract a condition covered by Mercy.",
  "Cadence Call":
    "Allies in your aura can take a quickened Stride on their next turn. Anyone who does becomes slowed 1 for the following turn.",
  "Cavalier’s Charge":
    "Command your mount to Stride twice. Strike during the ride with +1 circumstance, in reach or within the first range increment.",
  "Clear the Way":
    "Shove each target separately at your current attack penalty. Update it afterward. Stride half Speed without reactions from foes you pushed.",
  "Crossbow Terror":
    "Reload a crossbow, then Demoralize. A crossbow hit this turn adds +2 circumstance to Intimidation.",
  "Disarming Block":
    "After Shield Blocking a melee weapon, attempt to Disarm it. No free hand needed.",
  "Doctor’s Visitation":
    "Stride, then choose Battle Medicine or Treat Poison for one action total. Spend two instead for Administer First Aid or a known Treat Condition.",
  "Dodge Away":
    "Against a visible attack while you can defend yourself, gain +1 circumstance to AC. On a miss you may Step, up to 10 feet at master Acrobatics.",
  "Dread Marshal Stance":
    "Roll Intimidation against an easy DC for your level. Success grants aura damage and frightened 1 on critical Strikes. Wait a minute on critical failure.",
  "Inspiring Marshal Stance":
    "Roll Diplomacy against an easy DC for your level. Success adds +1 status to attacks and mental saves in the aura. Wait a minute on critical failure.",
  "Quick Shot": "Draw a ready bow or crossbow and make a Strike with it.",
  Resuscitate:
    "Use healer’s tools within 3 rounds of death. DC 40 Medicine can restore life and increase wounded by 1. The target is immune for a day.",
  "Shoving Sweep":
    "While wielding a melee weapon in both hands, Shove a moving enemy as it leaves a square. A critical success interrupts movement.",
  "Snap Out of It!":
    "An ally in your aura rerolls Will at +1 circumstance to end a qualifying short mental effect. They are immune to this aid for 10 minutes.",
  "Treat Condition":
    "Treat clumsy, enfeebled or sickened with Medicine and healer’s tools. Reduce by 1 on success or 2 on critical success. Increase by 1 on critical failure.",
  "Tumbling Opportunist":
    "After moving through a foe using Tumble Through or Tumbling Strike, Trip them with Acrobatics or Athletics.",
  "Tumbling Strike":
    "Roll Acrobatics against the adjacent foe’s Reflex DC. On success pass through and Strike, with off-guard on critical success. On failure Strike in place. On critical failure do neither.",
  "To Battle!":
    "Choose an ally in your aura with a reaction. They use it to Stride if you spend one action or Strike if you spend two.",
  "Warding Sign":
    "Before rolling against magic, gain +2 circumstance on the save, or +3 against a curse.",
  "Fey's Fortune":
    "Before a skill check, roll twice and keep the higher result. This is a fortune effect.",
  "Toxic Skin":
    "When touched, release poison. Roll 1d4 per two levels rounded up, basic Fortitude against the higher of class DC and spell DC.",
  "Double Slice":
    "Strike the same foe with each melee weapon at your current attack penalty. Second weapon takes −2 unless agile. Apply precision once and combine damage against defenses.",
  "Vicious Swing":
    "Make a melee Strike with an extra weapon die, increasing to two at level 10 and three at 18. Counts as two attacks.",
  "Point Blank Stance":
    "Hold a ranged weapon. Ignore volley penalties, or add +2 circumstance damage within the first increment for non-volley weapons.",
  "Aggressive Block":
    "After blocking an adjacent foe’s physical melee hit, the foe chooses a 5-foot push or becoming off-guard. Use off-guard if the push is impossible.",
  "Combat Grab":
    "Keep a free hand. A successful melee Strike also grabs until the end of your next turn or an earlier Escape.",
  "Intimidating Strike":
    "Make a melee Strike. A damaging hit gives frightened 1, or frightened 2 on a critical hit.",
  Lunge:
    "Add 5 feet of reach to one melee weapon Strike. A matching weapon trait also permits Trip, Disarm or Shove instead.",
  Swipe:
    "Compare one melee roll to the AC of two adjacent enemies in reach. Count two attacks afterward. Apply sweep to both.",
  "Slam Down":
    "Strike in melee and Trip on a damaging hit. Use the starting penalty for both attacks. A two-handed weapon covers the free hand requirement.",
  "Double Shot":
    "Use a Reload 0 weapon against two different targets. Take −2 on each shot at the starting attack penalty. Count both afterward.",
  "Exacting Strike":
    "Strike after an earlier attack. An ordinary failure leaves your attack penalty unchanged.",
  "Parting Shot":
    "Step, then shoot an off-guard target with your ranged weapon.",
  "Overwhelming Blow":
    "Commit to one melee attack. Check critical and deadly effects. Even on a miss gain stunned 1 and off-guard until your next turn.",
  "Twin Takedown":
    "Strike hunted prey once with each melee weapon. Advance the penalty normally and combine hits for defenses.",
  "Crossbow Ace":
    "Create a Diversion or Take Cover, then reload a crossbow. Check the cover requirements.",
  "Scout’s Warning":
    "When rolling initiative warn allies with voice or gestures. Grant +1 circumstance to their initiative. Check stacking with Scout.",
  "Skirmish Strike": "Choose Step then Strike, or Strike then Step.",
  "Deadly Aim":
    "Fire at your hunted prey at −2. Add +4 circumstance damage, rising to +6 at level 11 and +8 at 15.",
  "Perfect Shot":
    "Shoot hunted prey. Maximize damage on a hit. Your turn ends afterward.",
  "Twin Feint":
    "Strike the same target with two melee weapons, advancing your penalty. The target is off-guard to the second Strike.",
  Mug: "Strike an adjacent enemy. If you deal sneak attack damage, you can also Steal from them.",
  "Poison Weapon":
    "Apply an injury poison to a qualifying weapon. Your special daily poison deals 1d4 poison damage without a save.",
  "Head Stomp":
    "Make an unarmed attack against a prone foe. A hit leaves it off-guard and stupefied 1, or 2 on a critical hit, through your next turn.",
  "Predictable!":
    "Sense Motive against the higher of Deception DC or the foe’s hard level DC. Apply the result only to that foe.",
  Sabotage:
    "With a free hand, target a carried item with moving parts in reach. Apply Thievery proficiency damage as directed by the result.",
  "Delay Trap":
    "When a trap in reach triggers, try to Disable a Device to delay it. Critical failure makes you off-guard until your next turn.",
  "Reach Spell":
    "Add 30 feet to the next qualifying spell’s range. Touch becomes 30 feet.",
  "Widen Spell":
    "Expand the next eligible burst by 5 feet. Extend a cone or line by 5 feet if at most 15 feet long, otherwise 10 feet.",
  "Conceal Spell":
    "Give your next spell the subtle trait. Observable consequences still occur.",
  "Spell Protection Array":
    "Place a 5-foot burst within 30 feet. Occupants gain +1 status on saves against magic through your next turn. Sustain up to 1 minute.",
  "Explosive Arrival":
    "Next summon deals 1d4 fire per spell rank in a 10-foot emanation. Check options from its traits.",
  "Forcible Energy":
    "One target damaged by your next qualifying energy spell gains weakness 5 to that type briefly. Exclude resistant or immune creatures.",
  "Secondary Detonation Array":
    "After the next instantaneous area spell, mark a 5-foot burst inside it. At your next turn roll 1d6 per rank of the applicable damage type.",
  "Premonition of Avoidance":
    "Before saving against a hazard, add +2 circumstance to the save.",
  "Rapid Response":
    "Stride toward the downed ally with +10 feet of circumstance Speed.",
  "Channel Smite":
    "Combine a melee Strike with a one-action Heal or Harm against the same foe. Check the target’s healing affinity and the spell slot.",
  "Divine Infusion":
    "Enhance the recipient of your next Heal or Harm. Check the added damage type and rank 5 and 8 increases.",
  "Raise Symbol":
    "Display your religious symbol. Add +2 circumstance to saving throws until your next turn begins.",
  "Restorative Strike":
    "Heal yourself with a one-action Heal or Harm and Strike. On a hit, extend that healing to a willing creature beside the foe.",
  "Cast Down":
    "Follow with single-target Heal or Harm for damage. A target that takes damage falls prone.",
  "Divine Rebuttal":
    "Strike the adjacent caster with your deity’s weapon. A hit gives allies +2 circumstance on that save, +3 on a critical hit.",
  "Divine Weapon":
    "After spellcasting, add 1d4 spirit damage to your wielded weapon through this turn.",
  Martyr:
    "For the next qualifying healing spell, lose 1d8 HP per spell rank and grant the ally that much extra healing.",
  "Premonition of Clarity":
    "After failing a mental save, reroll with +2 circumstance. Check competing fortune effects.",
  "Swift Banishment":
    "On the qualifying blow expend a prepared Banishment against that target.",
  Remediate:
    "Follow with a three-action font spell and attempt to counteract one divine effect in the area.",
  "Raise Menhir":
    "Erect a primal ward for 1 round. Sustain for up to 1 minute. Check its placement and blocked effects.",
  "Healing Transformation":
    "Follow with a ranked single-creature polymorph spell. The recipient also heals 1d6 per rank.",
  "Overwhelming Energy":
    "Your next eligible spell penetrates some energy resistance. Immunities and ongoing damage still apply.",
  "Melodious Spell":
    "Perform as you cast. Your next eligible spell gains subtle.",
  Accompany:
    "Roll Performance to preserve an ally’s focus point or slot for the triggering spell.",
  "Call and Response":
    "Turn the next composition into a chant that allies can continue.",
  Counterspell:
    "When a foe visibly casts a matching spell, expend your prepared copy to attempt to counteract it.",
  "Quick Bomber":
    "Draw and throw a bomb in one action. Select the carried bomb in Equipment to include its damage and consumption.",
  "Improvise Admixture":
    "Roll Crafting to recover 3, 2, 1 or 0 versatile vials from critical success through critical failure.",
  "Revivifying Mutagen":
    "End your mutagen early to heal 1d6 HP per two character levels.",
  "Furious Finish":
    "Strike with bonus damage for remaining rounds of Rage, up to 10. Rage ends and you become fatigued until a 10-minute rest.",
  "No Escape":
    "Follow an escaping foe up to your Speed while keeping it in reach.",
  "Shake It Off":
    "Reduce frightened by 1 and Retch against the source of sickened.",
  "Oversized Throw":
    "Throw a nearby object as a weapon. Roll 1d10, rising to 2d10 and 3d10 with specialization.",
  "Wounded Rage": "When damaged and eligible, immediately enter Rage.",
  Cleave:
    "After dropping a foe, make a melee Strike against a second adjacent foe.",
  "Follow-up Assault": "Retry the same weapon after a miss. Apply backswing.",
  "Friendly Toss":
    "Throw a willing adjacent ally no larger than you into a free space. They can react to Strike in reach.",
  "Renewed Vigor":
    "Gain temporary HP for half your level plus Constitution, or your full level plus Constitution after attacking this turn.",
  "Share Rage":
    "Extend Rage to a willing ally within 30 feet. Apply the ally exceptions until your Rage ends.",
  Thrash:
    "A foe you hold takes Strength plus specialization and Rage as bludgeoning damage. Basic Fortitude against class DC.",
  "Come and Get Me":
    "Become off-guard during Rage to invite a counterattack. Check incoming damage and the response trigger.",
  "Furious Sprint":
    "Move straight for up to five Strides, or eight for three actions.",
  "Impressive Landing":
    "Reduce the fall by 10 feet, land upright and check adjacent ground effects.",
  Knockback: "Push the struck enemy 5 feet as a successful Shove.",
  "Resounding Blow":
    "A damaging melee hit deafens until your next turn, or for 1 minute on a critical hit.",
  "Perfect Clarity":
    "Reroll the triggering attack or Will save and resolve the end of Rage.",
  "Quaking Stomp":
    "Stomp to produce an Earthquake. Resolve the area, ground and structures with the GM.",
  "Defensive Advance":
    "Raise a Shield and Stride. If you end in reach you can make a melee Strike as part of this advance.",
  "Desperate Prayer":
    "When your turn starts with no Focus Points, gain one for a devotion spell. It expires at turn end.",
  "Divine Grace":
    "When saving against a spell, gain +2 circumstance on that save.",
  Smite:
    "Designate a visible enemy. Apply the Smite damage to that foe and check its hostile actions before extending.",
  "Expand Aura":
    "Your champion aura extends to 30 feet until next turn. At level 10 it lasts 1 minute and at 16 until dismissed.",
  "Exploit Blunder": "When the enemy blunders, Step as the reaction.",
  "Person of Interest":
    "Choose a new lead outside your known investigations. For 1 minute Devise a Stratagem against that creature for free.",
  "Connect the Dots":
    "Ask about a link between clues. The GM checks the connection secretly. Critical failure leaves you stupefied 1 through your next turn.",
  "Just One More Thing":
    "Try to salvage a failed social check. For a longer interaction add half its time, at least 1 round.",
  "Foresee Danger":
    "Compare the incoming Strike to your Perception DC. Being off-guard can still trigger extra damage.",
  "Just As Planned":
    "Roll your next Devise a Stratagem twice and use the higher result.",
  "Reason Rapidly":
    "Recall Knowledge up to five times. Resolve each question separately.",
  "Crane Stance":
    "While unarmored, gain +1 circumstance AC and restrict Strikes to crane wing attacks.",
  "Dragon Stance":
    "While unarmored, unlock a 1d10 bludgeoning dragon tail attack.",
  "Tiger Stance":
    "While unarmored, unlock 1d8 slashing tiger claws. Check critical bleeding and the longer Step.",
  "Wolf Stance":
    "While unarmored, unlock 1d8 piercing wolf jaws. Check the flanking benefit.",
  "Cobra Stance":
    "Restrict Strikes to agile finesse cobra fangs, 1d4 piercing with deadly d10. Check venom on critical hits.",
  "Whirling Throw":
    "Roll Athletics against the Fortitude DC of a creature you hold. Apply size adjustments. A critical success also knocks it prone.",
  "Wall Run":
    "Stride along a vertical surface. Start and finish on solid footing or resolve a fall.",
  "Tangled Forest Stance":
    "While unarmored, gain 1d8 slashing lashing branches and hinder enemies leaving your reach.",
  "Knockback Strike": "Strike unarmed and follow a damaging hit with a push.",
  "Prevailing Position":
    "Leave your stance for +4 circumstance to the triggering save or AC against that attack.",
  "Sleeper Hold":
    "Roll Athletics against a held foe’s Fortitude DC. Success makes it clumsy 1. On a critical success check incapacitation and unconsciousness.",
  "Impossible Technique":
    "Use your reaction against the triggering hit or failed save to improve its result.",
  "Foretell Harm":
    "Mark the creature damaged by your spell. Resolve the delayed damage at the start of its turn.",
  "Glean Lore":
    "Ask for divine information using a Religion check. The GM handles the quality of the answer.",
  "Nudge the Scales":
    "Heal a living or undead target. Check which healing affinity you chose for yourself at preparation.",
  "Oracular Warning":
    "Warn nearby allies at initiative. Check the bonus for your level and cursebound state.",
  "Whispers of Weakness":
    "Study a foe within 60 feet. Learn weaknesses and its lowest save and apply the benefit to your next attack this turn.",
  "Divine Aegis":
    "Until next turn gain +1 circumstance on nondivine magical saves and take −1 on divine saves.",
  "Meddling Futures":
    "Roll 1d4 to determine the action the spirits urge you to take.",
  "Thousand Visions":
    "For 1 minute gain near-field foresight. Check where your senses become imprecise.",
  "Debilitating Dichotomy":
    "The target and you roll Will against mental damage. Improve your own degree by one.",
  "Surging Might":
    "Follow with an eligible spell and reduce the target’s applicable resistance.",
  "Epiphany at the Crossroads":
    "At the crossroads of life and death, resolve the revelation and the resulting curse.",
  "Forestall Curse":
    "Use a cursebound ability next to avoid its normal curse increase.",
  "Portentous Spell":
    "Cast next and check the additional distracting effects around you.",
  "Tap Into Blood":
    "Use the minor magical benefit corresponding to your bloodline tradition.",
  "Anoint Ally":
    "Use a drop of blood to share a blood magic benefit with an ally.",
  "Bleed Out":
    "Make a ranged spell attack within 60 feet. On a hit deal persistent bleed equal to the prior spell’s rank.",
  "Split Shot":
    "Split the next eligible instantaneous ranged spell attack between targets. Check the range and extra roll.",
  "Diverting Vortex":
    "Until next turn gain +1 status AC against ranged weapons and physical ranged unarmed attacks.",
  "Energy Ward":
    "Derive a temporary resistance from the energy spell just cast. It lasts until next turn.",
  "Safeguard Spell": "Protect yourself from the next area spell you cast.",
  "Spell Relay": "Extend an ally’s spell range when they cast beside you.",
  "Terraforming Trickery":
    "Use blood magic to modify the surrounding terrain. Mark the affected squares.",
  "Spell Shroud":
    "Follow with a spell targeting you to create a concealing cloud.",
  "Echoing Spell":
    "Copy a qualifying spell by exploiting the resonance of its casting.",
  "Bloodline Conduit":
    "Cast a qualifying lower-rank spell next without using its usual slot.",
  "Extravagant Parry":
    "Parry with a one-handed weapon for a circumstance bonus to AC. A miss against you can grant panache.",
  "Flashy Dodge":
    "Add +2 circumstance AC against the triggering attack. Check panache if the attack misses.",
  "After You":
    "Yield initiative to gain panache. Resolve the ordering of creatures that also go last.",
  "Brandishing Draw":
    "Draw a weapon and Strike or use the permitted finisher immediately.",
  "Retreating Finisher":
    "Make a melee Strike. An ordinary failure lets you Step for free.",
  "Unbalancing Finisher":
    "A damaging melee hit makes the target off-guard through your next turn.",
  "Dastardly Dash":
    "Stride up to half Speed while using an eligible trick against one foe you pass.",
  "Even the Odds":
    "When the trigger puts you at a disadvantage, gain panache for this turn.",
  "Guardian’s Deflection":
    "Use a weapon to add +2 circumstance to the adjacent ally’s AC against the hit.",
  "Stunning Finisher":
    "Make a melee Strike and have the target roll Fortitude on a hit. Apply the stunned result.",
  "Vivacious Bravado":
    "Gain temporary HP equal to level plus Charisma until next turn.",
  "Buckler Dance":
    "Treat your buckler as continuously raised while you can wield it.",
  "Stumbling Finisher":
    "A hit pushes the target 5 feet. A critical hit pushes it 10 feet.",
  Switcheroo:
    "Attempt to exchange places with an adjacent enemy before the attack. Check panache and off-guard on failure.",
  "Targeting Finisher":
    "Choose a body part before striking. Apply its specific impairment if the hit damages the target.",
  "Cheat Death":
    "Avoid the knockout or death and check your new doomed value. Track the additional effect for 10 minutes.",
  "Mobile Finisher":
    "Stride and Strike. You can substitute a listed special movement if you have its Speed.",
  "The Bigger They Are":
    "Reposition around a larger creature to attack a vulnerable area.",
  "Perfect Finisher":
    "Roll the Strike twice, keeping the better result. Check fortune conflicts.",
  "Spiritual Expansion Spell":
    "Have your attuned apparitions expand the next spell’s area.",
  "Apparition’s Enhancement":
    "Choose a weapon or unarmed attack. Until turn end it gains divine and +1d6 spirit damage.",
  "Grudge Strike":
    "Make a melee Strike enhanced by your attuned apparition’s grudge.",
  "Roaring Heart":
    "Stride twice and resolve the apparition’s additional effect during the movement.",
  "Blazing Spirit":
    "Apply resistance equal to your level against the triggering damage and check the apparition’s countereffect.",
  "Fly on Shadowed Wings":
    "Manifest wings and check the cost, fly Speed and duration from your apparition.",
  "Shadows Within Shadows":
    "Use the attuned apparition to elude detection. Check the trigger and resulting concealment.",
  "Jester’s Gambol":
    "While attuned to an eligible apparition, enter a stance that eases movement through obstacles.",
  "Echoing Channel":
    "Add a smaller area of matching energy to a qualifying channel.",
  "Spirit’s Sacrifice":
    "Disperse an attuned apparition until preparations for protection based on twice your level.",
  "Cycle of Souls": "Step and immediately enter a known animist stance.",
  "Vow of Mortal Defiance":
    "Choose a holy or unholy creature within 60 feet. Track the extra damage against this creature.",
  "Lightning Swap":
    "Change which weapons you wield in a single exchange. Update the held items.",
  "Reactive Strike":
    "When a foe in reach moves, manipulates or makes a ranged attack, Strike without an attack penalty. Check disruption.",
  "Raise Island":
    "Raise a pillar around you, then optionally Strike a foe in reach.",
  "Complete the Hero’s Journey":
    "Invoke the final heroic transformation and record the chosen boon.",
  "Combat Assessment":
    "Strike, then gain tactical information about the target on a hit.",
  "Plant Banner":
    "Plant your banner. Allies within 30 feet gain 4 temporary HP plus 4 per four levels. Refresh each round in the area.",
  "Rapid Assessment": "Recall Knowledge about one creature you can observe.",
  "Set-Up Strike":
    "A hit sets up an ally’s next attack before your turn. Treat the target as off-guard for it.",
  "Guiding Shot":
    "Make a ranged Strike. Grant the next qualifying ally +1 circumstance on a hit or +2 on a critical hit.",
  "Banner Twirl":
    "You and adjacent allies gain concealment against ranged attacks until next turn.",
  "Defiant Banner":
    "Raise the banner to grant physical resistance equal to Intelligence until next turn.",
  "Standard-Bearer’s Sacrifice":
    "Sacrifice your banner’s protection in response to the triggering threat against an ally.",
  "Pennant of Victory":
    "Rally your allies for a round. Apply the printed Speed increase and 40 temporary HP to recipients.",
  "Taunting Strike": "Combine a melee Strike with a Taunt against your foe.",
  "Hampering Stance":
    "Enemies treat squares within 5 feet of you as difficult terrain.",
  "Covering Stance":
    "At turn end choose an adjacent ally. They gain lesser cover until next turn while adjacent.",
  "Shielding Taunt": "Combine a Taunt with raising your shield.",
  "Proud Nail":
    "Make a forceful Strike with one extra weapon die, two at level 10 or three at 18.",
  "Flying Tackle":
    "Advance to tackle the target. Resolve movement and the knockdown check.",
  "Shielded Attrition":
    "Strike with your raised shield to wear down the target.",
  "Retaliating Rescue":
    "Respond to the threat by moving your ally. If safely out of reach, add +2 circumstance to the return attack.",
  "Stomp Ground":
    "Stomp to disrupt nearby footing. Check the area and each affected save.",
  "Juggernaut Charge":
    "Charge through enemies, checking the eligible movement and knockdown targets.",
  "Shield from Arrows":
    "Protect a creature against the triggering ranged attack with your shield.",
  "Tough Cookie": "Gain half your maximum HP as temporary HP for 1 minute.",
  "Scattering Charge":
    "Stride up to Speed, then scatter nearby foes. Check each enemy’s destination.",
  "Bloody Denial": "Strike. A hit forces a Fortitude save to retain reactions.",
  Clobber:
    "Strike with extra damage and check how far the foe is driven back before it falls.",
  "Demolish Defenses":
    "Strike in melee. Check the AC reduction to the foe and the duration.",
  "Cover Fire":
    "Shoot at an enemy and offer it the choice to duck. If it refuses, take +1 circumstance on the shot.",
  "Blast Lock":
    "Shoot a lock. Compare the attack to its opening DC. Critical failure makes later attempts 4 harder.",
  "Fake Out":
    "Aim a loaded weapon in support of an ally. Make an attack roll to Aid without firing.",
  "Pistol Twirl":
    "Feint with a visible firearm. Include ranged attacks when applying off-guard.",
  "Risky Reload":
    "Reload and immediately shoot your firearm. Check for a misfire on failure.",
  "Running Reload": "Stride, Step or Sneak, then reload.",
  "Paired Shots":
    "Fire one loaded ranged weapon in each hand before increasing the attack penalty. Combine damage for defenses.",
  "Alchemical Shot":
    "Consume a bomb and firearm round together. Use the chosen energy type and check persistent damage or misfire.",
  "Black Powder Boost":
    "Spend a shot during your jump for additional distance. Confirm the landing space.",
  "Trick Shot":
    "Target a nearby object using the relevant easy DC as AC. Resolve the object’s secondary effect.",
  "Explosive Leap":
    "Leap up to 30 feet in any direction. Resolve the landing and check unstable.",
  Tamper:
    "Use a free hand to interfere with a weapon or armor. Critical failure deals your level in fire damage to you.",
  "Searing Restoration":
    "Restore HP to a living creature with an unstable innovation. Check the burning recovery benefit.",
  "Collapse Construct":
    "Fold or unfold the construct companion. Check who carries the compact form.",
  "Collapse Armor":
    "Collapse or deploy your armor innovation. Update the equipped armor.",
  "Megaton Strike":
    "Strike through your innovation, adding weapon dice. Decide whether to use the unstable enhancement first.",
  "Clockwork Celerity":
    "Gain quickened for the restricted actions of your innovation. Check unstable.",
  Megavolt:
    "Project an electric line for basic Reflex saves. Choose the normal or unstable power before rolling.",
  "Helpful Tinkering":
    "Temporarily improve an ally’s weapon. Record the applicable damage and duration.",
  "Electrify Armor":
    "For 1 round, resolve electricity damage when a foe touches you or connects with a qualifying attack.",
  "Weapon Infusion":
    "Shape the next Elemental Blast like a weapon. Choose the damage type and allowed weapon traits.",
  "Extended Kinesis":
    "Base Kinesis can expand a natural element, adjust its temperature or shape it into a simple object.",
  "Voice of the Elements":
    "With your aura active, speak your elements’ languages and gain +2 circumstance on Charisma skill checks against matching elementals.",
  "Fearsome Familiar":
    "Exchange your familiar for a summoned elemental. A second use in one day kills the familiar upon its return.",
  "Purify Element":
    "Remove impurities from one cubic foot of your element. Counteract magical pollutants using class DC minus 10.",
  Omnikinesis:
    "Use Reflow Elements in Resources to exchange one eligible impulse in a single action.",
  "Command Elemental":
    "Direct a controlled elemental. Check language, range and which actions it can take.",
  "Counter Element":
    "Attempt to counteract an eligible elemental effect with the matching element.",
  "Two-Element Infusion":
    "Use two elements for your next blast and resolve both junction effects with one damage type.",
  "Effortless Impulse":
    "Sustain one active impulse at the beginning of your turn.",
  "Magus’s Analysis":
    "Recall Knowledge about a foe. Check whether the result recharges Spellstrike.",
  "Distracting Spellstrike":
    "Feint to distract a foe before resolving Spellstrike.",
  "Devastating Spellstrike":
    "Use Spellstrike and apply the extra area damage around the struck creature.",
  "Recharging Flurry":
    "Recharge Spellstrike and make the associated attacks using the reduced follow-up penalties.",
  "Exploding Bullet":
    "Fire a Spellstrike through the projectile and resolve the surrounding blast.",
  "Spell Swipe":
    "Combine Spellstrike with a swipe across two adjacent foes. Roll once and compare each AC.",
  "Split Spellstrike":
    "Deliver the eligible spell and the Strike to separate targets. Resolve each defense.",
  "Killshot’s Report":
    "Use the sound of a gunshot to carry the spell. Avoid applying it twice to a creature.",
  "Draining Strike":
    "Strike and sacrifice a nearby thrall for extra spirit damage. Check the additional thrall limit.",
  "Vampiric Spell":
    "Modify the next eligible spell and check how much stolen vitality you retain.",
  "Sanguine Transference":
    "Cast the grave spell granted by this feat. Check your available thrall and focus cost.",
  "Overburdening Spell": "Shape the next spell to weigh down eligible targets.",
  "Anatomical Quartering":
    "Separate the victim into parts using the listed necromantic effects. Check its saving throw and the thralls required.",
  "Psi Burst":
    "Choose mental damage against Will or bludgeoning against Reflex. Roll 1d4 per half level rounded up.",
  "Violent Unleash":
    "Release psychic energy while unleashing your psyche. Check the area and affected allies.",
  "Astral Tether":
    "Choose a target for your psyche link and observe its range and duration.",
  "Strain Mind":
    "Amp without spending a focus point. Lose HP equal to four times the amped spell’s rank.",
  "Mental Static":
    "When a mental effect targets you, use the interfering psychic response. Check the attacker’s defenses.",
  "Cranial Detonation":
    "When the damage trigger is met, spread the burst around the defeated creature.",
  "Engraving Strike":
    "Strike while inscribing a rune. Check the target of the inscription on a hit.",
  "Remote Detonation":
    "Invoke a rune at a distance. Check the eligible target and range.",
  "Pattern Flight":
    "Travel using your etched pattern. Confirm the destination and rune cost.",
  "Terrifying Invocation":
    "Invoke a rune and frighten witnesses using its effect.",
  "Artist’s Attendance":
    "Use your runic technique to support the next inscription. Check movement and distance.",
  "Tracing Trance":
    "Trace a rune without its ordinary action cost. Do not invoke this turn.",
  "Engraving Maneuver":
    "Combine a qualifying maneuver with a traced rune. Resolve its Athletics check.",
  "Swiping Trace":
    "Attack two eligible targets and trace the rune on qualifying hits.",
  "Drawn in Vital Ink":
    "Pay the blood cost to trace a rune. Record the HP loss.",
  "Clashing Compound Invocation":
    "Resolve the compound rune’s linked invocations together.",
  "Define the Canvas":
    "Mark the canvas for 1 minute. Trace on eligible targets inside it.",
  "Unerring Runic Attraction":
    "Draw the eligible target along the connection to your rune.",
  "Dance of Bloody Ink":
    "Move, strike and trace in sequence. Count the attacks and resolve each invocation.",
  "Glider Form":
    "Spread your eidolon’s gliding appendages to control its descent.",
  "Shrink Down": "Reduce your eidolon’s size. Recheck its reach and space.",
  "Ostentatious Arrival":
    "When manifesting your eidolon, resolve its arrival burst against nearby creatures.",
  "Tandem Strike":
    "You and your eidolon each Strike the same foe. Use the tandem attack penalty rule.",
  "Constricting Hold":
    "Order your eidolon to constrict its held foe. Resolve the Fortitude save.",
  "Protective Bond":
    "Protect the other half of your bond from the triggering effect. Use shared HP only once.",
  "Merciless Rend":
    "Use the eidolon’s qualifying consecutive hits to rend the same target.",
  "Root to Life":
    "Stabilize a dying creature. With the longer version, also assist persistent damage recovery at DC 10.",
  "Divine Disharmony":
    "Choose Deception or Intimidation against Will DC. Success makes the target off-guard to you through this turn, a critical success through your next.",
  "Call Implement":
    "Bring your implement back to your hand. Check range and whether a creature is holding it.",
  "Turn Away Misfortune":
    "Use your implement against a misfortune effect when the trigger occurs.",
  "Instructive Strike":
    "Strike, then attempt to Recall Knowledge about the enemy.",
  "Cursed Effigy":
    "Use the effigy against your exploited enemy. Apply its curse to the listed defenses.",
  "Twin Weakness":
    "Exploit the foe’s weaknesses with two attacks. Apply the selected weakness to each qualifying hit.",
  "Sever Magic":
    "Use your implement to attempt a counteract check against a magical effect.",
  "We’ve Met Before":
    "After a minute of conversation, spend a Mythic Point for 24 hours of mythic Lore about that creature.",
  Godspeed:
    "Spend a Mythic Point for a minute of +10 feet to Speeds and a quickened action for Step, Stride or Leap.",
  Prescience:
    "Spend a Mythic Point on mythic initiative. Gain +1 status to AC and saves through your first turn.",
  "Correct the Story":
    "Spend a Mythic Point to force the attacker or defender to reroll and keep their second result.",
  "Divert Destiny":
    "Spend a Mythic Point to stay standing at 10 + level HP without increasing doomed.",
  "Unrivaled Retort":
    "Use mythic proficiency for the save. On success reload and shoot the source of the effect.",
  "Repel Assault":
    "Mark the attacker. Use mythic proficiency on the first qualifying return Strike through your next turn.",
  "Unbelievable Interception":
    "Redirect the attack to your AC. On a miss, Strike back at mythic proficiency if in reach.",
  "Arc of Destruction":
    "Send the projectile back. Apply your runes to ammunition compatible with your weapon.",
  "Become Destiny":
    "Spend a Mythic Point to escape the impediment, moving to adjacent safety when leaving a hazard.",
  "Mythic Strike":
    "Spend a Mythic Point for a mythic Strike that bypasses mythic resistance and immunity.",
  "Eyes That See Eternity":
    "Spend a Mythic Point for a minute of truesight and mythic Perception.",
  "Army of One":
    "Throw at multiple enemies with one attack penalty. Advance it after all attacks and retrieve the weapon.",
  "Finish Their Story!":
    "Spend a Mythic Point on a mythic Strike. Count two attacks and check the enemy’s level for the finishing effect.",
  "Bounce Back": "Skip the wounded increase when you recover from dying.",
  "Heroic Presence":
    "Inspire up to 10 willing creatures within 30 feet with rank 6 zealous conviction.",
  "Boulder Roll":
    "Step into a foe your size or smaller. It can resist the push with Fortitude against your Athletics DC.",
  "Echoes in Stone":
    "Sense vibrations imprecisely within 20 feet until your next turn.",
  "Elf Step": "Step twice, moving 5 feet each time.",
  "Razzle-Dazzle":
    "Add one round to the blinded or dazzled duration you inflict.",
  "Project Persona":
    "Disguise the appearance of your armor. Observers can test the illusion against your Will DC.",
  "Life Leap":
    "Pass through a living creature to a visible space within Speed without movement reactions.",
  "Goblin Scuttle": "Step when your ally finishes moving next to you.",
  Kneecap:
    "Strike a limb in melee to slow the foe’s land movement. Its Speed cannot drop below 5 feet.",
  Cling:
    "Hold on to your target and choose whether to travel with it when it moves.",
  "Reckless Abandon":
    "Delay the specified dangers until your turn ends. Existing conditions still progress.",
  "Halfling Luck":
    "Reroll the failed check and keep the second result, even if worse.",
  "Step Lively": "Step into another square next to the triggering enemy.",
  "Leshy Superstition":
    "Focus on your charm for +1 circumstance on the triggering save.",
  "Leshy Glide": "Glide up to 25 feet forward as you descend 5 feet.",
  "Orc Ferocity": "Stay conscious at 1 HP and increase wounded by 1.",
  "Orc Superstition":
    "Add +1 circumstance to the triggering save against magic.",
  "Rampaging Ferocity":
    "Strike in melee as you use Orc Ferocity. Dropping a foe preserves the use.",
  "Cat’s Luck": "Reroll the failed Reflex save and keep the higher result.",
  "Catfolk Dance":
    "Roll Acrobatics against an adjacent foe’s Reflex DC to hinder its Reflex saves.",
  "Light Paws":
    "Stride and Step in either order, ignoring difficult terrain as the feat allows.",
  "Silent Step":
    "Step, then Hide or Sneak if you meet the normal requirements.",
  Caterwaul:
    "Keep your ally conscious at 1 HP and increase their wounded by 1.",
  "Elude Trouble":
    "Stride away without reactions from the creature that missed you.",
  "Recognize Ambush": "Draw a weapon when combat begins.",
  "Pride in Arms":
    "Grant your ally temporary HP equal to their Constitution modifier through their next turn.",
  "Can’t Fall Here":
    "Hold your ally upright, apply temporary HP for a minute and increase their wounded by 1.",
  "Rallying Cry":
    "Nearby allies who hear you gain temporary HP and a minute of quickened for Step, Stride or Strike.",
  "Absorb Strength":
    "Gain temporary HP equal to the enemy’s level for one minute.",
  Grovel: "Feint at up to 30 feet using Deception against Will DC.",
  Cringe:
    "Reduce the critical damage by level + 2 after doubling. That attacker is immune for a day.",
  Scamper:
    "Stride with +5 feet and +2 circumstance to AC against reactions to the movement.",
  "Ally’s Shelter": "Substitute an adjacent ally’s save modifier for your own.",
  "Benefactor’s Majesty":
    "Gain temporary HP equal to level for one minute. Check the DC 11 flat check for foes trying to target you.",
  "Shed Tail":
    "End grabbed and Stride away. Track the lost tail attack and −2 to Balance until regrowth.",
  "Rat Form": "Use rank 1 pest form to become a Tiny rat.",
  "One-Toed Hop":
    "Leap vertically without triggering reactions to your movement.",
  "Squawk!": "Turn the triggering social critical failure into a failure.",
  "Eat Fortune":
    "Cancel the triggering fortune or misfortune effect. Its kind still counts against further changes.",
  "Magpie Snatch":
    "Stride twice and pick up one unattended item along the way.",
  "Harbinger’s Claw":
    "Force the creature to roll twice and keep the lower result.",
  "Moisture Bath":
    "Roll a DC 10 flat check to end persistent fire or cold. Gain resistance to both for a minute.",
  "Hop Up": "Stand without triggering reactions to movement.",
  "Battle Medicine":
    "Use Medicine against a Treat Wounds DC. Track the patient’s immunity to your Battle Medicine.",
  "Bon Mot":
    "Roll Diplomacy against Will DC within 30 feet. On success reduce Perception and Will until a retort or one minute.",
  "Kip Up": "Stand without provoking reactions.",
  "No Cause for Alarm":
    "Compare one Diplomacy roll to the Will DC of each frightened creature within 10 feet.",
  "Scare to Death":
    "Roll Intimidation against a living creature’s Will DC within 30 feet. On a critical success check its Fortitude.",
  "Shield Block":
    "Block with your raised shield. Subtract Hardness, then apply the remainder to both you and the shield.",
  "Sudden Charge":
    "Stride twice, then Strike in melee if you finish within reach.",
  "Reactive Shield":
    "Raise your shield against the melee hit and compare the attack with your improved AC.",
  "Hunted Shot":
    "Shoot twice at your hunted prey, applying the attack penalty in sequence. Combine hits for resistance.",
  "Quick Draw": "Draw a weapon and immediately Strike with it.",
  "Hunter’s Aim":
    "Shoot your hunted prey at +2 circumstance, ignoring concealment.",
  "Disrupt Prey":
    "Strike your prey in reach when it triggers the reaction. A critical hit can disrupt a manipulate action.",
  "Nimble Dodge": "Gain +2 circumstance AC against the triggering attack.",
  "Whispers of Warning":
    "Force an attacker who scored a regular hit against you to roll again and keep the lower attack.",
  "Forward Gaze Into Life":
    "Aim opposing 15-foot cones for 5d10 vitality and void. Basic Reflex against class DC. Critical failures also take 5 persistent damage.",
  "Shield Salvation":
    "Check the triggering shield damage and the shield’s broken threshold before resolving the Shield Block.",
  "Flowing Kinetics":
    "Playtest option. Confirm the impulse and movement benefit your table allows.",
  "All Shall End in Flames":
    "Choose a 30-foot burst or emanation. Basic Reflex against class DC for 13d6 fire, rising to 15d6 at level 20. Check the death effect.",
  "Stages of Fate":
    "Spend a Mythic Point and roll mythic Religion for a visible creature’s staged affliction within 30 feet.",
  "Empathetic Plea":
    "Before a non-hostile target rolls its attack, check Diplomacy against its Will DC to avert or soften the blow.",
  "Unexpected Shift":
    "Roll a DC 16 flat check when hit. On success resist your level of damage, gain +2 against the effect and become dazzled for one round.",
  "Torch Goblin":
    "Take 1d6 persistent fire. While burning, adjacent melee hits gain 1 fire per weapon die. Check retaliation for maneuvers.",
  "Threatening Approach":
    "Stride adjacent and Demoralize. A success gives frightened 2.",
  "Legendary Negotiation":
    "Make an Impression and Request a pause for negotiations. Roll Diplomacy with a −5 penalty, usually against the opponent’s Will DC.",
  "Specialized Companion":
    "Choose another specialization for your incredible animal companion. Use a different one with each selection, up to three times.",
  "Cat Nap":
    "Sleep for ten minutes. Gain temporary HP equal to your level for one hour.",
};
