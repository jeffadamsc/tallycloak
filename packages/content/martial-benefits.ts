// Short table reminders. Individual source links and level gates live in feat-facts.ts.
export const martialBenefits: Record<string, string> = {
  "Furious Focus":
    "A Vicious Swing with a two-handed grip on a melee weapon advances your attack penalty by one attack.",
  "Quick Shield Block":
    "At turn start, refresh one extra reaction reserved for Shield Block.",
  "Disorienting Opening":
    "A Reactive Strike hit makes the target off-guard until your next turn starts.",
  "Tactical Reflexes":
    "When you regain actions at turn start, gain one extra reaction for Reactive Strike.",
  "Weapon Supremacy":
    "Permanent quickened gives you a Strike-only action each turn.",
  "Boundless Reprisals":
    "Each enemy turn grants one reaction expiring at turn end. Spend it only on a reaction from the granting class.",
  "Monster Hunter":
    "Recall Knowledge during Hunt Prey. Critical identification grants a +1 circumstance bonus on the next attack against that prey. Share with informed allies once daily per foe.",
  "Animal Companion":
    "Add a young animal companion and choose its species. Command it for two actions.",
  "Initiate Warden":
    "Choose an initial warden focus spell. Each further selection grants a different initial spell.",
  "Monster Warden":
    "Monster Hunter beneficiaries also get +2 circumstance against that prey on their next applicable AC or save, whichever comes first.",
  "Favored Terrain":
    "Choose a terrain and ignore its nonmagical difficult terrain. Unimpeded Journey adds another benefit there.",
  "Animal Empathy":
    "Use Diplomacy to impress an animal or ask it for something simple.",
  "Snap Shot":
    "Against an adjacent target, substitute a ranged weapon for a reaction’s melee weapon Strike. Treat its reach as 5 feet and meet all remaining requirements.",
  "Mature Animal Companion":
    "Advance your companion to mature. Without a command, it can take one action between yours to Strike or move using a Speed it has.",
  "Incredible Companion":
    "Choose nimble or savage for your mature animal companion and apply that advancement.",
  "Favored Prey":
    "Select a prey category. On initiative, Hunt Prey for free against a visible qualifying enemy. Check disguises.",
  "Swift Tracker":
    "Track at full Speed. Master Survival removes hourly rechecks and legendary allows simultaneous exploration. Check your free opening Stride when tracking prey.",
  "Trap Finder":
    "Gain +1 circumstance to detect traps, AC against trap attacks and saves against traps. Check for traps without Searching, subject to other detection requirements.",
  Mobility:
    "Moving at most half Speed on a Stride avoids reactions. This also works with matching climb, swim or fly Speeds.",
  "Brutal Beating":
    "A damaging critical Strike inflicts frightened 1. Check fear and mental immunity.",
  "Dread Striker": "Frightened enemies are off-guard to your attacks.",
  "Far Throw":
    "Thrown Strikes take only −1 per range increment beyond the first.",
  "Gang Up":
    "You and an ally can flank together from any angle when both threaten the target. Keep the other flanking requirements.",
  "Sly Disarm":
    "Disarm with Thievery. Success leaves that foe off-guard to your next attack this turn.",
  "Alchemical Familiar":
    "Gain an Intelligence-based familiar. Its permanent construct ability costs no ability slot and needs no tough ability.",
  "Far Lobber": "Use a 30-foot range increment when throwing alchemical bombs.",
  "Blowgun Poisoner":
    "Blowgun poison can bypass a zero-damage result from resistance. A poisoned critical hit worsens the initial save by one degree as misfortune. Check Stealth after firing from hiding.",
  "Clotting Elixirs":
    "A living drinker of your infused healing elixir can immediately roll a DC 10 flat check to end persistent bleed.",
  "Pernicious Poison":
    "This additive deals the poison’s level in poison damage on an ordinary initial save success. A critical success avoids it.",
  "Smoke Bomb":
    "Add a 10-foot burst of smoke at impact. Concealment applies both ways for 1 minute or until strong wind clears it.",
  "Enduring Alchemy":
    "Quick Alchemy tools and elixirs keep their potency through the end of your following turn.",
  "Sticky Poison":
    "Use a flat check to retain poison. DC 5 if it would be lost without an initial save, DC 17 after a successful Strike.",
  "Alter Admixture":
    "Spend 10 minutes with your toolkit converting an advanced alchemy creation into a similar known item. Keep the same expiry and do not increase the item level.",
  "Mutant Physique":
    "Apply the benefit for your physical mutagen. Bestial boosts Intimidation, steps up claw and jaw dice and grants deadly d10.",
  "Pinpoint Poisoner":
    "An off-guard target takes −2 circumstance on its first poison save after your poisoned hit or inhaled exposure.",
  "Sticky Bomb":
    "On a hit, add persistent damage matching the bomb’s printed splash amount and type. Combine it with existing persistent damage of that type.",
  "Expanded Splash":
    "Opt into a 10-foot splash radius and add Intelligence as a status bonus to splash. Check the bomber discovery exception.",
  "Unstable Concoction":
    "Step up the initial effect’s dice once. Exclude ongoing damage and later attacks. At activation, fail a DC 10 flat check and take acid damage equal to item level.",
  "Extend Elixir":
    "When drinking your own infused elixir with at least a minute of duration, double it. Quick Alchemy still caps duration at 10 minutes.",
  "Double Poison":
    "Apply two different infused injury poisons separately to one weapon, excluding ammunition. Each must be at least two levels below you. Use the lower DC and shorter stage sequence.",
  "Mutant Innervation":
    "Check your mental mutagen’s additional benefit. Cognitive extends its item bonus to several other skills and allows telepathy.",
  "Raging Intimidation":
    "Demoralize and Scare to Death gain the rage trait during Rage. Gain Intimidating Glare and Scare to Death when you qualify.",
  "Acute Vision": "Gain darkvision while raging.",
  "Raging Thrower":
    "Add your Rage damage to thrown weapon attacks. Brutal Critical and Devastator also apply to thrown attacks.",
  "Acute Scent": "Rage grants imprecise scent out to 30 feet.",
  "Second Wind":
    "Choose to regain Rage temporary HP before the usual interval. Afterward, fatigue lasts until a 10-minute rest.",
  "Invulnerable Rager":
    "Train in heavy armor and advance it with barbarian medium armor proficiency. Quick-Tempered works in heavy armor.",
  "Shattering Blows":
    "While raging, melee Strikes ignore 5 object Hardness, or 10 with Devastator.",
  "Brutal Critical":
    "A melee critical hit adds a damage die after doubling, alongside any fatal or deadly dice. Roll two damage dice for persistent bleed.",
  "Unstoppable Juggernaut":
    "Resist all damage equal to 3 + Constitution. Rage resistance rises to 8 + Constitution. At 0 HP you can react to end Rage at 1 HP and increase wounded by 2.",
  "Deity’s Domain":
    "Choose a deity domain and learn its initial spell as a devotion spell.",
  "Faithful Steed":
    "Gain a young animal companion as a mount. Its Strikes and the mount share your holy or unholy trait.",
  "Divine Health":
    "Add +2 status to disease and poison saves and poison recovery flat checks. Aura allies get +1. Your successful saves against either become critical.",
  "Divine Wall":
    "While wielding a shield, make adjacent spaces difficult terrain for enemies.",
  "Divine Reflexes":
    "Refresh one extra reaction at turn start reserved for your champion’s reaction.",
  "Swift Retribution":
    "An enemy triggering your champion’s reaction grants quickened next turn. Spend it to approach or Strike that enemy.",
  "Sacred Defender":
    "Resist bludgeoning, piercing and slashing by 5, or 10 against opposite sanctification. Incoming natural 20 attack rolls lose the usual degree increase.",
  "Known Weaknesses":
    "Recall Knowledge before your stratagem die. On critical success, share +1 circumstance for allies’ next attack on that foe before your next turn and for your attack stratagem.",
  "That’s Odd":
    "On entering a new area, ask the GM which unusual object or location stands out. Investigate to discover why.",
  "Eliminate Red Herrings":
    "Treat critical failure as failure on Recall Knowledge skill checks tied to an active investigation question.",
  "Flexible Studies":
    "Train temporarily in one skill at daily preparations. Replace it at the next preparations. Permanent choices cannot depend on this training.",
  "Takedown Expert":
    "One-handed club-group attacks qualify for Intelligence and strategic strike with an attack stratagem. You can make any Strike nonlethal without penalty.",
  "Underworld Investigator":
    "Train Underworld Lore and apply your lead’s investigation bonus to relevant Thievery checks.",
  "Shared Stratagem":
    "Hit with a substituted stratagem roll and choose one ally. The target is off-guard to that ally’s next attack against it before your next turn.",
  "Solid Lead":
    "Once daily, set aside a displaced lead. Restore it for one concentrate action, replacing a current lead.",
  "Detective’s Readiness":
    "Apply your investigation bonus to saves and save DCs related to an open question. Clue In can help an ally save against that threat.",
  "Strategic Assessment":
    "After a substituted stratagem Strike hits, the GM reveals a highest weakness or resistance, a lowest save, or an immunity.",
  "Predictive Purchase":
    "Gain Prescient Planner and Prescient Consumable. Two actions let you remove the bag and retrieve the planned item.",
  "Thorough Research":
    "Successful Recall Knowledge yields extra context. On a critical success the GM can instead grant a follow-up question.",
  "Clue Them All In":
    "Clue In also helps allies attempting the same investigation check. In an encounter they have one round.",
  "Defensive Stratagem":
    "After your stratagem roll, forgo Strikes against the target until your next turn for +1 circumstance to defenses against it.",
  "Whodunnit?":
    "On opening a larger mystery, ask the GM two yes-or-no questions. Limit once daily and once per lead. Immaterial answers are possible.",
  "Crushing Grab":
    "A successful Grapple can deal your Strength modifier as bludgeoning damage. Choose nonlethal without a penalty.",
  "Dancing Leaf":
    "Add 5 feet to Leaps and successful High or Long Jumps. Omit distance fallen alongside a wall when calculating fall damage.",
  "Guarded Movement":
    "Gain +4 circumstance to AC against reactions caused by your movement.",
  "Water Step":
    "Stride over liquid or weak surfaces. Finish movement on solid footing or fall through.",
  "Elegant Buckler":
    "A raised buckler gives +2 circumstance to AC. While raised, a foe’s critical Strike miss grants panache through your next turn.",
  "Disarming Flair": "Add bravado to Disarm.",
  Antagonize:
    "After Demoralize succeeds, keep the foe’s end-of-turn frightened at 1 or more until it acts against you with hostility or loses track of you for a round.",
  "Enjoy the Show":
    "Use a bravado oration to Perform against one creature within 30 feet. Success gives −1 circumstance on attacks against others or −2 on critical success. Critical failure gives +1 against you. These last through its next turn.",
  "Finishing Follow-through":
    "Regain panache when a finisher reduces a target to 0 HP.",
  "Derring-do":
    "With panache, take the higher of two rolls on Stylish Combatant checks, including Tumble Through and bravado skills. Fortune applies.",
  "Deadly Grace":
    "Agile or finesse melee weapons gain deadly d8. If already deadly, double their deadly dice instead.",
  "Felicitous Riposte":
    "Roll the Opportune Riposte attack twice and take the better result. Fortune applies.",
  "Sanctified Soul":
    "Choose holy or unholy. Sanctify exemplar abilities that deal spirit damage with your choice.",
  "Energized Spark":
    "Choose a listed element or energy type. You may convert your exemplar spirit damage to the associated type and gain its trait.",
  "Hurl at the Horizon":
    "Immanence gives an imbued melee weapon thrown 15 feet or adds 10 feet to an existing thrown increment.",
  "Leap the Falls":
    "Your body ikon’s immanence grants Quick Jump and Powerful Leap without needing their prerequisites.",
  "Only the Worthy":
    "On releasing an ikon, spend an action to fix it in place. Moving it requires 8,000 pounds of pressure or Force Open against your class DC.",
  "Steel on Steel":
    "Ringing Challenge uses two actions. Choose a 30-foot cone or 15-foot emanation for sonic and spirit damage with a basic Fortitude save.",
  "Through the Needle’s Eye":
    "Two-action transcendence makes an ikon Strike. On a hit, failed Fortitude against class DC blinds for one round or until the target Interacts to clear its vision.",
  "Motionless Cutter":
    "Spend three actions on up to four successive slashing ikon Strikes at distinct targets in reach. Stop on a miss. Increase the attack penalty after the sequence.",
  "Additional Ikon": "Choose a fourth ikon of any type.",
  "Journey of the Sky Chariot":
    "Immanence keeps you airborne without spending an action. One-action transcendence grants a fly Speed of at least 20 feet or your Speed, whichever is higher, for 1 minute.",
  "Destined Victory":
    "An enemy hitting you with a melee weapon triggers the worn ikon’s +2 status to AC against that enemy’s next attack before your turn. Transcendence challenges a foe in reach.",
  "Mark of the Sage":
    "Challenge a foe within 60 feet for 1 minute. Its successful targeted Strikes and spells deal you 10 extra spirit damage. When it deals you spirit damage, allies in melee reach may make Reactive Strikes.",
  "Crown of Rule":
    "Two actions affect enemies in a 15-foot burst within 60 feet. Spirit damage equals your level with a basic Will save. Failed saves also force them prone.",
  Sunwrecker:
    "During immanence, an ikon critical hit centers rank 2 Darkness on the target. Two actions activate Break the Sun’s Legs.",
  "Tactical Expansion":
    "Add two eligible tactics to your folio each time you take this feat.",
  "Observational Analysis":
    "Combat Assessment gets +2 circumstance to Recall Knowledge against a foe targeted by your side’s Strike or spell since your last turn began. A critical assessment Strike raises this to +4.",
  "Efficient Preparation": "Prepare one additional tactic.",
  "Officer’s Education":
    "Train two new skills, raise one trained skill to expert, learn a new common language and choose an eligible general feat. You can take this twice.",
  "Unrivaled Analysis":
    "Rapid Assessment permits up to four Recall Knowledge checks about creatures in view.",
  "Targeting Strike":
    "After Guiding Shot or Set-Up Strike deals damage, the next other creature attacking that foe before your turn adds your Intelligence modifier as precision damage.",
  Bodyguard:
    "Choose an ally during preparations or switch after 10 minutes. Your Taunt imposes −2 against that ally.",
  "Long-Distance Taunt": "Extend Taunt to a target up to 120 feet away.",
  "Area Armor":
    "In medium or heavy armor, give adjacent allies +1 circumstance on area Reflex saves. Mastery in that armor increases the bonus to +2.",
  "Reflexive Shield":
    "A raised shield’s circumstance bonus applies to Reflex saves. Shield Block can reduce damage from these saves, including nonphysical damage.",
  "Get Behind Me!":
    "Intercept Attack can move the willing ally up to 10 feet without triggering reactions. Stay in reach, avoid obstacles and increase distance from the attacker if possible.",
  "Never!":
    "Before confusion or control forces an attack on an ally, retry the original save at +4 circumstance. Success prevents the attack but uses its actions.",
  "Improved Reflexive Shield":
    "When blocking Reflex save damage, share the reduction with adjacent allies taking Reflex damage from that effect.",
  "Shield from Spells":
    "Shield from Arrows also works against ranged spells and other ranged attacks.",
  "Dual-Weapon Reload":
    "With a one-handed weapon in each hand, reload a wielded one-handed ranged weapon without needing a free hand.",
  "Munitions Crafter":
    "Train Crafting. Prepare daily bombs or alchemical ammunition equal to 4 plus half your level rounded up. Gain black powder and four eligible 1st-level formulas.",
  "Sword and Pistol":
    "With one-handed weapons, a close gun or crossbow hit makes that foe off-guard to your next melee attack. A melee hit protects your next shot against that foe from ranged-only triggers. Use by next turn’s end.",
  "Built-In Tools":
    "Fit up to two owned tool sets totaling at most 2 Bulk into the innovation. Access them like worn tools when wielding, wearing or beside it.",
  "Variable Core":
    "Choose acid, cold or electricity for Explode and damage you take when an innovation explodes on a critical failure.",
  "Dual-Form Weapon":
    "Build a second configuration using an accessible level 0 weapon and separate modifications. Switch with two Interacts.",
  "Diving Armor":
    "Your worn armor innovation grants underwater breathing and a swim Speed matching land Speed.",
  "Advanced Construct Companion":
    "Advance your construct. Each round on your turn it can Stride or Strike once even without a command.",
  "Gigaton Strike":
    "An unstable Megaton Strike hit forces Fortitude against class DC. Push the target 0, 5, 10 or 20 feet from critical success through critical failure. This includes minion innovations.",
  "Manifold Modifications":
    "Add one initial modification available to your innovation type.",
  "Incredible Construct Companion":
    "Advance your construct companion to incredible and apply that stage’s attribute increases.",
  "Soaring Armor": "Fly at your land Speed while wearing the armor innovation.",
  "Paragon Companion":
    "Advance the construct companion to paragon and apply its final upgrades.",
  "Kinetic Activation":
    "Activate spell items when the spell shares a kinetic element. Use your impulse attack modifier or DC where permitted.",
  "Versatile Blasts":
    "Add blast options by element. Air and fire can deal cold, earth and wood poison, metal electricity and water acid.",
  "Elemental Familiar":
    "Gain a familiar bearing one of your kinetic elements. With several elements, choose which one applies.",
  "Safe Elements":
    "On channeling or an aura stance, choose up to your Constitution modifier in creatures, minimum one. Exclude them from the aura’s benefits or its harmful effects.",
  "Elemental Overlap":
    "Learn a lower-level composite impulse involving your element. You can use it without channeling every element it requires.",
  "Aura Shaping":
    "Set your aura in 5-foot steps when channeling or using an aura stance. Choose 5–20 feet, increasing the maximum by 5 at levels 15 and 20.",
  "Rapid Reattunement":
    "Spend 10 minutes replacing an impulse as with Reflow Elements. Double Reflow permits two replacements.",
  "Kinetic Pinnacle":
    "Permanent quickened adds one action limited to Channel Elements, a single-action blast or a single-action stance impulse.",
  "Smithing Weapons":
    "Use a hammer, knife or pick to etch without a toolkit. Strikes with those weapons add 1 fire against an enemy bearing your rune.",
  "Unbounded Invocations":
    "Invoke any number of runes within 30 feet together.",
  "Diverse Lore":
    "Recall Knowledge on any subject with Esoteric Lore at −2. After successful Exploit Vulnerability, compare the roll with the foe’s Recall Knowledge DC too.",
  "Haunt Ingenuity":
    "The GM checks secretly for haunts without Search. Trained skills suffice for master-required haunt disarming, and master skills handle legendary requirements.",
  "Esoteric Warden":
    "Successful Exploit Vulnerability grants +1 status against that foe’s next attack and your next save against it, or +2 on a critical success. Once per foe per day. Check when switching targets.",
  "Talisman Esoterica":
    "At preparations make two known temporary talismans up to half your level. They expire at your next preparations.",
  "Paired Link":
    "At preparations share a token with one willing ally. Treat each other as adjacent for targeted spells and your thaumaturge abilities. Both halves must stay in possession.",
  "Scroll Esoterica":
    "At preparations create a temporary rank 1 scroll of any tradition you can access. Add a rank 2 scroll at level 8. Unused scrolls expire at preparations.",
  "Know-It-All":
    "Successful Recall Knowledge yields extra context. A critical success can grant another question at the GM’s discretion.",
  "Elaborate Talisman Esoterica":
    "Prepare four temporary talismans daily. Taking this again from level 14 raises the limit to six.",
  "Shared Warding":
    "When Esoteric Warden activates, extend its status bonuses to allies within 30 feet.",
  "Grand Talisman Esoterica":
    "Designate one item during affixing to support two active talismans. Treating another item ends the first benefit.",
  "Seven-Part Link":
    "Share a seven-piece link with up to six willing allies at preparations. Linked allies can target one another with touch spells within 30 feet.",
  "Binds That Tie":
    "Spend a Mythic Point to Grapple with mythic proficiency when an ally already has the target grabbed. Success adds twice Strength as bludgeoning damage.",
  "Arms That Cut the Waves":
    "Spend a Mythic Point for mythic proficiency to Swim, or buy 10 extra rounds of breath as you begin suffocating.",
  "Ears That Hear the Truth":
    "Spend a Mythic Point for mythic proficiency on Sense Motive or Perception initiative.",
  "Feet That Stride the Sky":
    "Spend a Mythic Point on your or your mount’s High or Long Jump. Use mythic proficiency, Long Jump DCs and a maximum of twice Speed.",
  "Hands That Unweave Disaster":
    "Spend a Mythic Point for mythic proficiency to Grab an Edge with Acrobatics or Disable a Device, including devices requiring a higher rank.",
  "Unending Subsistence":
    "Spend a Mythic Point on Society or Survival to Subsist with mythic proficiency. Success supports you and twelve others. Critical success grants them +2 circumstance on Fortitude for 24 hours.",
  "Unbelievably Believable":
    "Spend a Mythic Point for mythic proficiency to Lie, Gather Information, Request or Make an Impression.",
  "Become Shadow":
    "Spend a Mythic Point to become concealed and roll Hide, Sneak or Stealth initiative at mythic proficiency.",
  "Fling Into Action":
    "Spend a Mythic Point for a mythic Reflex save. Success permits immediate movement up to 30 feet or 60 on a critical success. Check the path restrictions.",
  "Consult Celestial Advisor":
    "Once daily, meditate for 30 minutes to consult your celestial mentor.",
  "Celestial Armaments":
    "At preparations bless one weapon or handwraps with light, critical specialization and +1d8 spirit. Critical hits can blind for 1d4 rounds unless Fortitude meets your higher class or spell DC.",
  "Armored Regiment Training":
    "Count heavy armor as 1 Bulk lighter and rest normally in armor. In exploration, ignore armor Speed penalties when calculating party travel speed.",
  "Follow the Threads of Fate":
    "One-action fortune transcendence lasts 1 minute. Consume the thread when +1 status changes an attack or skill failure to success or success to critical success.",
  "Riddle the Sphinx":
    "One-action transcendence targets one creature within 30 feet. Will against class DC can cause stupefied 1, plus confusion on critical failure. The target gains 1-hour immunity.",
  "Specialized Companion":
    "Choose a specialization for your animal companion. Each selection adds a different one, up to three total.",
  "Flowing Kinetics":
    "Playtest only. With an air, fire or water impulse costing at least two actions, Step or move up to half Speed just before or after the impulse’s effects.",
};
