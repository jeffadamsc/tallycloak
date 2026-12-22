# Character creation UX scenarios

Can a player turn a character idea into a sheet they trust enough to bring to the table? These 48 scenarios cover the decisions along that path. See the [first desktop and phone review](character-creation-ux-review.md) for the ten agent attempts, follow-up checks and findings.

Continue with the [character workflow library](character-play-ux.md) for the Imperial sorcerer, first sessions for every class and ancestry, actions, conditions and overlapping effects.

## First pass with two agents

Run **10 attempts across 8 scenarios**. Both agents start with the same first character and later build the same prepared caster. That gives us two points of comparison across screen sizes. The other tasks cover different ways of getting stuck.

| Order | Agent A · desktop, 1366 × 900 | Agent B · phone, 390 × 844, touch |
| --- | --- | --- |
| 1 | 01 · First sword-and-shield character | 01 · First sword-and-shield character |
| 2 | 04 · Reproduce a specific druid | 02 · Build a burglar from a concept |
| 3 | 26 · Change class after picking gear | 19 · Equip an archer on a budget |
| 4 | 13 · Prepare a wizard for day one | 13 · Prepare a wizard for day one |
| 5 | 34 · Qualify for Medic with Free Archetype | 37 · Bring in a wounded character |

Give each agent **only the player brief**, its starting materials and the rules below. Keep the observation column for review. Give the second part of a staged brief only after the first decision. Let the two agents finish independently before sharing findings. A difference between agents is a reason to retry on the other device.

For later passes, divide the remaining IDs among the available agents. Prioritize 03, 08, 10, 15, 20, 25, 28, 32, 38 and 45. Reserve a fresh agent for a new first-impression test. A new account clears saved state, but the same tester still knows the interface.

### Session rules

- Use an isolated loopback test server with a temporary or in-memory database, separate browser sessions and disposable password accounts. Start 01 signed out. Otherwise start signed in with an empty roster unless the brief specifies an existing character. Create any prerequisites through the UI. Use only synthetic data and the supplied test files.
- Use what a player can see and operate in the browser. In-app help is fair game. Avoid source code, test selectors, API shortcuts, external walkthroughs and coaching. Record any point where you would need to ask the GM or consult a rulebook.
- Unless a brief says otherwise, start at level 1 with ordinary rules. Choose unspecified details yourself. For a completed character, find the requested result on the saved sheet and check that it survives a reload. Stop before spending resources or playing an encounter.
- At the first surprise, record what you expected and what appeared. Capture the relevant screen before trying a workaround. If two distinct approaches fail, record where you stopped and continue to the next task. Call out browser or tooling limitations separately.
- Return one row per attempt using the table below. Attach a separate note for each issue so a smooth finish doesn’t hide a difficult step.

| ID and device | Outcome | Proof on screen | Where I backtracked or needed help | Screenshot or note |
| --- | --- | --- | --- | --- |
| | | | | |

## 01–06 · Turn an idea into a first character

| ID | Player brief | What to observe |
| --- | --- | --- |
| 01 | I’ve never played Pathfinder. Make Rowan, a human who protects friends with a sword and shield. I’ll take reasonable suggestions. Show me my health, armor class and how I’d attack. | Can a new player get from sign-up to a usable weapon? Which defaults did they assume were already applied? |
| 02 | I want Pip, a small, sneaky burglar who can scout, pick locks and get away. I don’t know the class names. Bring the tools for the job. | What helps translate the concept into choices? Check Stealth, Thievery and the actual toolkit. |
| 03 | Our party needs someone who can patch people up without magic. Make a front-line character who can help both during and after a fight. | Can the player connect background, Medicine, Battle Medicine and equipment? Can they find both uses? |
| 04 | Recreate the dwarf druid on the supplied paper sheet. Keep the build faithful even when suggestions differ. Explain any mismatch before saving. | Where does copying the reference become difficult? Compare modifiers, hit points, training, Lore and focus spells individually. |
| 05 | I want a charming scoundrel who can talk past a guard and still fight with a rapier. Compare two approaches, pick one and show me my chances at lying and persuading. | Can the player compare class paths and understand the trade-off between social and combat attributes? |
| 06 | My human character has elven family. The GM approved Aiuvarin and I want Nimble Elf. Keep my human ancestry and show me the effect on Speed. | Can the player distinguish ancestry from heritage, discover inherited feats and explain the final Speed? |

## 07–12 · Make the build personal

| ID | Player brief | What to observe |
| --- | --- | --- |
| 07 | I want an elf who is unusually tough. Compare the usual ancestry attributes with taking two free boosts. Keep the version that favors Constitution and explain what I gave up. | Can the player distinguish fixed boosts, movable boosts and flaws? Does the comparison require memorizing the old totals? |
| 08 | My fighter already has a full set of skills. I want to keep Athletics, replace one optional skill with Medicine and explain why I can’t swap every skill. | Does the interface tell the player which picks can move and how to make room? |
| 09 | I’ve finished choosing skills. Now make my character smarter by moving a boost to Intelligence. Spend any extra training on Clockmaking Lore. | Does the player notice the change in available training and find a way to add a specialty? |
| 10 | I’m making a level 2 fighter with no Medicine training. I’ve heard of Battle Medicine. Find out why I can’t take it and make the smallest change that lets me get it. | Can someone discover an unavailable feat by name, understand its prerequisite and return to the right level? |
| 11 | Make a human fighter with Natural Ambition. I want both Sudden Charge and Reactive Shield on my starting sheet. | Is the extra choice obvious? Can the player identify which feat came from which choice? |
| 12 | My ranger used to be a Scout. Both jobs involve Survival. Keep that story and use any spare training on a skill that helps the party. | Can the player account for overlapping training and tell how many distinct skills they have? |

## 13–18 · Set up spells and companions

| ID | Player brief | What to observe |
| --- | --- | --- |
| 13 | Make Quill, a School of Battle Magic wizard. I want to cast Fear twice today, use my school’s special preparation and keep another spell in my book for a different day. Show what I can cast now. | Can the player discover spell choices before committing, distinguish daily copies from learned spells and explain the school restriction? |
| 14 | Make a bard who knows Soothe and Fear. I may need to heal twice in a row. Show whether I can decide during the game and how many rank 1 casts I have. | Does the player understand a shared pool without trying to prepare duplicate copies? |
| 15 | Make a warpriest of Sarenrae who can heal from a divine font and also prepare a different rank 1 spell. Show what comes from the deity and what I still need to confirm. | Are deity entry, granted training, chosen preparations and extra healing uses distinguishable? |
| 16 | Start an Imperial sorcerer and pick a favorite spell. **Then** change to an Angelic bloodline and make the final spell list fit the new character. | What happens to the tradition, old selections and new grants? Can the player tell what needs revisiting? |
| 17 | Make a witch with a familiar called Moth. Choose a patron, a spell Moth knows and a different spell to use today. Find the familiar and the witch’s hex. | Can the player tell what the patron supplies, what the familiar knows and what still needs setup? |
| 18 | Make an Animal druid with a bear called River. I want to know River’s health and attacks separately from mine. | Can the player discover and personalize the granted companion without accidentally adding a second one? |

## 19–24 · Arrive equipped

| ID | Player brief | What to observe |
| --- | --- | --- |
| 19 | Make a ranger who fights with a shortbow. I have 15 gp for armor, arrows, a backup blade and the bow. Show what’s ready to fire, how many shots I have and what I spent. | Do the attribute choice and suggested gear fit the concept? Can the player verify ammunition quantity, equipped state and change? |
| 20 | Outfit a fighter with a breastplate, sword and steel shield. I also want a healer’s toolkit and a travel pack. If 15 gp won’t stretch, keep the combat gear and drop the least important extras. | When does the player learn they are over budget? Can they fix one line and verify the balance? |
| 21 | Make a fighter who uses Double Slice with a longsword and a shortsword. Skip the shield. Show me both weapons and where I’d start that attack. | Can the player mix suggested and individual purchases and tell owning a weapon from having it ready? |
| 22 | I’m a wizard with a little money left. Buy a rank 1 scroll of Force Barrage. Make sure I can distinguish the scroll from my own spell preparations. | Is the spell choice discoverable when buying the scroll? Check item name, price and location after saving. |
| 23 | Make a Bomber alchemist ready for a first outing. I need tools, a bomb I can make and a way to tell how many supplies I start with. | Which supplies, formulas and resources appear automatically? Can the player identify any manual setup? |
| 24 | My GM hands out equipment at the table. Make a champion, buy nothing and show me how much money I’m keeping and which defenses still depend on gear. | Does skipping purchases feel safe? Can the player tell suggestions from actual inventory and interpret the unarmored sheet? |

## 25–30 · Change course without losing work

| ID | Player brief | What to observe |
| --- | --- | --- |
| 25 | I never name a character until the end. Finish the other decisions and try to see the final sheet. **Then** name the character Ash and finish. | Does the player know why progress stopped, where to go and whether the other decisions survived? |
| 26 | Make an elf fighter with a sword, armor and training in Diplomacy. Get as far as the final check. **Then** the party needs a bow ranger instead. Keep the name, elf ancestry and Diplomacy. | Which changes are explained? Check for lost skills, obsolete gear, regenerated feats and unexpected charges. |
| 27 | Build a wizard, customize two daily spells and get ready to save. **Then** correct the character’s surname. Keep both spells. | Can the player predict what going back will do? Compare the two spell choices before and after the correction. |
| 28 | Halfway through making a rogue, I need to leave. Pick a name, heritage and unusual skill. Try to put the work aside, reload and resume. | What does the UI promise before leaving? Distinguish a clear limitation from unexpected loss or a stray saved character. |
| 29 | My GM hasn’t approved this idea yet. Inspect the finished character, then discard it. Come back and create the approved version exactly once. | Where does the player believe saving happens? Check the roster after cancellation and again after confirmation. |
| 30 | I’ve customized a level 5 character, including a level 2 feat. **Then** the GM changes the starting level to 3. Keep my early choices and leave higher-level benefits off the sheet. | Is it clear which levels, gear allowances and custom choices survive the change? |

## 31–36 · Join a campaign with specific rules

| ID | Player brief | What to observe |
| --- | --- | --- |
| 31 | Our prologue starts at level 0. I’m a wizard’s apprentice with two different cantrips and a simple weapon. Show what I can do before gaining my first full class level. | Can the player distinguish an apprentice from a commoner and a level 1 wizard? |
| 32 | I’m joining at level 5 as a fighter. Take Toughness at level 3, boost Constitution at level 5 and choose a permanent item in addition to ordinary purchases. Explain my HP and remaining cash. | Can the player navigate earlier levels, separate grants from purchases and trace the final total? |
| 33 | Start a level 5 replacement hero with an allowed permanent item. **Then** the GM offers 270 gp instead of the usual package. Switch to that deal and rebuild my shopping list. | Can the player see what was removed, avoid counting the free item twice and reconcile the wallet? |
| 34 | Start a level 4 fighter under Free Archetype. I want Medic Dedication at 2 and Doctor’s Visitation at 4 while keeping my ordinary fighter feats. Work out what I need at level 1. | Can the player find the variant, satisfy the training and feat prerequisites, and tell the extra slots from regular ones? |
| 35 | Our GM allows Dual Class. Make a level 3 fighter and wizard with only one class attribute boost. Show me my weapon training, wizard spells and final attributes. | Can the player distinguish a second class from a dedication and apply the table’s boost rule? |
| 36 | I’m playing a level 1 rogue today. Plan choices through level 5 for the GM, but leave my current HP, level, skills and equipment alone. | Can the player distinguish a future plan from a higher starting level and find the plan again? |

## 37–42 · Bring an existing character

| ID | Player brief | What to observe |
| --- | --- | --- |
| 37 | I have Mira’s Pathbuilder text on my clipboard. She’s joining mid-session with 19 of 29 HP. Bring her in and check her armor class, coins and torches against the export. | Can the player paste the data, inspect the preview, keep current HP below maximum and identify missing information? |
| 38 | I received Mira’s incomplete export as a file. Her paper sheet says human with 29 maximum HP. Fill the gaps, keep unknown saves unknown and flag anything the app couldn’t carry over. | Are required fixes, optional blanks, estimates and unmapped details easy to distinguish? |
| 39 | My first copy of Mira’s export was cut off. Try it, then use the complete text when it arrives. I want a single character. | Does the error explain how to recover? Can the player retry without duplicate saves or starting the session over? |
| 40 | I already have Mira at 19 HP. My GM sent a corrected export with AC 20. Compare it with my sheet before making any changes, then keep the original and add the correction as a separate character. | Can the player inspect differences without committing and identify both versions afterward? |
| 41 | I only have paper notes for Tor, a level 3 dwarf fighter with 42 maximum HP, AC 20 and Speed 20 feet. Enter those totals without rebuilding his history. I don’t know his saves yet. | From the empty roster, can the player find a manual path? If blocked, repeat from a populated roster and compare. Do unknown values look like zeros? |
| 42 | I’m moving to a different installation. Use my Tallycloak backup to make Mira my first character there. Keep her current health, equipment and coins. | Can the player distinguish a backup from a Pathbuilder export, inspect the restore and recognize the recovered character? |

## 43–48 · Finish the sheet before session one

| ID | Player brief | What to observe |
| --- | --- | --- |
| 43 | My new elf grew up speaking an extra language the GM approved. Record it and a personal detail. Check which senses came from my ancestry. | Can the player add a detail while keeping suggested values and find the result on the sheet? |
| 44 | Give my new character the supplied portrait. Frame the face, try another crop, cancel the second attempt and find the character by picture. | Can the player predict which crop is saved and recognize it at small size? |
| 45 | I just saved a fighter with Sudden Charge. Before we play, the GM lets me replace it with Reactive Shield for free. Keep my gear and money. | Can the player correct a creation choice without spending downtime, buying gear again or creating a duplicate? |
| 46 | My regular character is ready. Create a second hero for a one-shot, then return to the regular one. Show which character I am editing and check each wallet. | Can the player tell “add another” from “edit this one” and switch safely? |
| 47 | I saved my new hero on a shared computer. Sign out, let another test player start their own hero, then return to mine. | Are account identity and active character obvious at each transition? Verify that each player sees only their own roster. |
| 48 | My GM wants a paper copy of my finished wizard. Find a printable sheet and locate the character’s defenses, trained skills, gear and spells before printing. Stop at preview. | Can the player find a useful print view and identify omissions or clipped content without sending anything externally? |

## Starting materials

- **04** · Level 1 Rock Dwarf, Nomad with Cave Lore, Untamed druid, Rock Runner. Strength +1, Dexterity +2, Constitution +3, Intelligence +0, Wisdom +4, Charisma −1. Trained in Nature, Survival, Intimidation, Medicine and Religion, plus Cave Lore. 21 HP, AC 15 before buying gear. Untamed Shift and Untamed Form.
- **37–40** · Use the synthetic export below. For 38, supply a file with `ancestry` and `maxHP` omitted and `"tableNote":"Blue cloak"` added inside `build`. For 39, withhold the last two braces on the first attempt. For 40, start with 37 saved and change only the exported AC to 20.
- **42** · Download a backup of the disposable character from 37 through the UI. Restore to a separate empty test installation.
- **44** · Use the bundled test image `dist/elara.png` after building the app. Use a second disposable character for comparison.
- **45–48** · Start with a saved test character matching the brief. For 47 use a second disposable account in the same browser. For 48 reuse Quill from 13.

```json
{"build":{"name":"Mira","level":3,"class":"Bard","ancestry":"Human","maxHP":29,"acTotal":{"acTotal":19},"focusPoints":1,"money":{"gp":3},"equipment":[["Torch",2]]}}
```

## Review each attempt

Record **ID, device, starting state, outcome and visible proof** even for a smooth run. Use **completed**, **completed with friction**, **blocked** or **inconclusive**. A saved sheet can still miss the player’s goal. Include any missing or unintended choice.

For each friction point, give the shortest reproducible sequence, the player’s expectation, the exact text or behavior observed, its impact, any workaround and a screenshot reference. Keep test artifacts under `test-results/` and omit credentials. Record repeated searches, backtracking and manual re-entry when they occur. Avoid assigning human feelings or timing estimates to an agent run.

| Severity | Impact |
| --- | --- |
| Critical | Lost work with serious consequences, a wrong character changed or another player’s data visible. |
| High | The player cannot finish or saves a materially different character without realizing it. |
| Medium | The player succeeds after a detour, repeated work or outside help. |
| Low | A momentary ambiguity or interaction problem with an obvious recovery. |

Group repeated findings by the interaction that caused them and retain the scenario IDs and devices. Report observed attempts separately from suspected causes. Retry important findings on the other device. Repeat 08 using only the keyboard, 13 at 200% desktop zoom and 20 with touch to check whether help, choices and totals stay reachable.

These tasks draw on [building and advancing](../README.md#building-and-advancing), the [worked druid example](../tests/attributes.test.ts), [documented automation limits](rules-coverage.md#character-creation-and-advancement), the [import guide](import-format.md) and the [browser configurations](../playwright.config.ts). They test how well players can make and verify choices. Rules questions that need a GM ruling should be recorded separately.
