// Additional spells granted by class, feat, or heritage. IDs link to the
// individual remastered entries via spellGuide. A class-only cantrip has
// focus: true to keep it out of ordinary spellbooks and rank 0 to cast at will.
import type { SpellChoice } from "./spells.ts";
import type { SpellRule } from "./spell-rules.ts";
import type { SpellGuide, Effect } from "./spell-guides.ts";
import type { Degree } from "../domain/dice.ts";

type GrantedSpell = SpellChoice & SpellRule;
// prettier-ignore
export const grantedSpells: GrantedSpell[] = [
  {"label":"Angel Form","rank":7,"traditions":["Divine"],"id":2629,"traits":"concentrate, holy, manipulate, polymorph","actions":2,"defense":"None","basic":false},
  {"label":"Claim Curse","rank":3,"traditions":["Divine","Occult"],"id":2656,"traits":"concentrate, manipulate","actions":2,"defense":"None","basic":false},
  {"label":"Daemon Form","rank":6,"traditions":["Arcane","Divine"],"id":2668,"traits":"concentrate, manipulate, polymorph, unholy","actions":2,"defense":"None","basic":false},
  {"label":"Demon Form","rank":6,"traditions":["Arcane","Divine"],"id":2674,"traits":"concentrate, manipulate, polymorph, unholy","actions":2,"defense":"None","basic":false},
  {"label":"Devil Form","rank":6,"traditions":["Arcane","Divine"],"id":2675,"traits":"concentrate, manipulate, polymorph, unholy","actions":2,"defense":"None","basic":false},
  {"label":"Astral Rain","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2560,"traits":"uncommon, cantrip, concentrate, force, manipulate, psychic","actions":2,"defense":"Reflex","basic":true},
  {"label":"Bilocation","rank":9,"traditions":["Arcane","Occult"],"id":2566,"traits":"concentrate, manipulate","actions":2,"defense":"None","basic":false},
  {"label":"Blood Infusion","rank":1,"traditions":[],"focus":true,"id":2887,"traits":"uncommon, concentrate, focus, manipulate, necromancer","actions":2,"defense":"Fortitude","basic":false},
  {"label":"Bone Spear","rank":1,"traditions":[],"focus":true,"id":2890,"traits":"uncommon, concentrate, focus, manipulate, necromancer","actions":2,"defense":"Reflex","basic":true},
  {"label":"Booming Blast","rank":1,"traditions":[],"focus":true,"id":2875,"traits":"uncommon, concentrate, emotion, fear, focus, magus, mental","actions":1,"defense":"Will","basic":false},
  {"label":"Boost Eidolon","rank":0,"traditions":[],"focus":true,"id":2913,"traits":"uncommon, cantrip, concentrate, summoner","actions":1,"defense":"None","basic":false},
  {"label":"Contagious Idea","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2558,"traits":"uncommon, cantrip, concentrate, emotion, manipulate, mental, psychic","actions":2,"defense":"None","basic":false},
  {"label":"Create Thrall","rank":0,"traditions":[],"focus":true,"id":2895,"traits":"uncommon, cantrip, concentrate, manipulate, necromancer, thrall","actions":1,"defense":"None","basic":false},
  {"label":"Crown of Prophets","rank":1,"traditions":[],"focus":true,"id":2521,"traits":"uncommon, animist, focus, morph","actions":1,"defense":"Fortitude","basic":true},
  {"label":"Dancing Blade","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2549,"traits":"uncommon, cantrip, concentrate, manipulate, psychic","actions":2,"defense":"AC","basic":false},
  {"label":"Darkened Forest Form","rank":1,"traditions":[],"focus":true,"id":2143,"traits":"uncommon, animist, focus, polymorph","actions":1,"defense":"None","basic":false},
  {"label":"Dead Weight","rank":1,"traditions":[],"focus":true,"id":2896,"traits":"uncommon, concentrate, focus, manipulate, necromancer","actions":2,"defense":"Fortitude","basic":false},
  {"label":"Detect Metal","rank":0,"traditions":["Arcane","Divine","Occult","Primal"],"id":1368,"traits":"cantrip, concentrate, detection, manipulate, metal","actions":2,"defense":"None","basic":false},
  {"label":"Devouring Dark Form","rank":1,"traditions":[],"focus":true,"id":2140,"traits":"uncommon, animist, focus, morph","actions":1,"defense":"None","basic":false},
  {"label":"Dimensional Assault","rank":1,"traditions":[],"focus":true,"id":2877,"traits":"uncommon, concentrate, focus, magus, teleportation","actions":1,"defense":"None","basic":false},
  {"label":"Discomfiting Whisper","rank":1,"traditions":[],"focus":true,"id":2139,"traits":"uncommon, animist, aura, focus, misfortune, void","actions":1,"defense":"Will","basic":false},
  {"label":"Distortion Lens","rank":0,"traditions":[],"focus":true,"id":2562,"traits":"uncommon, cantrip, concentrate, psychic","actions":1,"defense":"None","basic":false},
  {"label":"Earth's Bile","rank":1,"traditions":[],"focus":true,"id":2144,"traits":"uncommon, animist, earth, fire, focus","actions":1,"defense":"Reflex","basic":true},
  {"label":"Embodiment of Battle","rank":1,"traditions":[],"focus":true,"id":2146,"traits":"uncommon, animist, focus","actions":1,"defense":"None","basic":false},
  {"label":"Entropic Wheel","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2554,"traits":"uncommon, cantrip, cold, concentrate, fire, psychic","actions":-1,"defense":"None","basic":false},
  {"label":"Etheric Shards","rank":5,"traditions":["Arcane","Occult"],"id":2569,"traits":"concentrate, force, manipulate","actions":2,"defense":"Reflex","basic":true},
  {"label":"Evolution Surge","rank":1,"traditions":[],"focus":true,"id":2915,"traits":"uncommon, concentrate, focus, manipulate, morph, summoner","actions":2,"defense":"None","basic":false},
  {"label":"Falling Sky","rank":8,"traditions":["Arcane","Occult"],"id":2570,"traits":"concentrate, incapacitation, manipulate","actions":2,"defense":"Fortitude","basic":false},
  {"label":"Forbidden Thought","rank":0,"traditions":[],"focus":true,"id":2556,"traits":"uncommon, cantrip, concentrate, manipulate, mental, psychic","actions":2,"defense":"Will","basic":true},
  {"label":"Force Fang","rank":1,"traditions":[],"focus":true,"id":2878,"traits":"uncommon, focus, force, magus, manipulate","actions":1,"defense":"None","basic":false},
  {"label":"Force Fling","rank":1,"traditions":[],"focus":true,"id":2879,"traits":"uncommon, concentrate, focus, force, magus","actions":1,"defense":"None","basic":false},
  {"label":"Foresee the Path","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2552,"traits":"uncommon, cantrip, concentrate, psychic","actions":1,"defense":"None","basic":false},
  {"label":"Frozen Fog","rank":6,"traditions":["Arcane","Primal"],"id":2506,"traits":"cold, concentrate, manipulate","actions":2,"defense":"Fortitude","basic":true},
  {"label":"Garden of Healing","rank":1,"traditions":[],"focus":true,"id":2166,"traits":"uncommon, animist, aura, emotion, focus, healing, mental","actions":1,"defense":"None","basic":false},
  {"label":"Ghostly Shift","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2563,"traits":"uncommon, cantrip, concentrate, psychic","actions":1,"defense":"None","basic":false},
  {"label":"Gift of the Anemos","rank":1,"traditions":[],"focus":true,"id":2522,"traits":"uncommon, air, animist, aura, focus","actions":1,"defense":"Reflex","basic":false},
  {"label":"Glimpse Weakness","rank":0,"traditions":[],"focus":true,"id":2550,"traits":"uncommon, cantrip, concentrate, psychic","actions":1,"defense":"None","basic":false},
  {"label":"Hologram Cage","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2561,"traits":"uncommon, cantrip, concentrate, illusion, light, manipulate, psychic","actions":3,"defense":"None","basic":false},
  {"label":"Home Among Mulberry Leaves","rank":1,"traditions":[],"focus":true,"id":2134,"traits":"uncommon, magus, manipulate","actions":1,"defense":"None","basic":false},
  {"label":"Imaginary Weapon","rank":0,"traditions":[],"focus":true,"id":2559,"traits":"uncommon, attack, cantrip, concentrate, force, manipulate, psychic","actions":2,"defense":"AC","basic":false},
  {"label":"Kinetic Ram","rank":1,"traditions":["Arcane","Occult"],"id":2573,"traits":"concentrate, force","actions":2,"variable":[1,2,3],"defense":"Fortitude","basic":false},
  {"label":"Life Tap","rank":1,"traditions":[],"focus":true,"id":2900,"traits":"uncommon, concentrate, focus, manipulate, necromancer","actions":2,"defense":"Fortitude","basic":false},
  {"label":"Lifelink Surge","rank":2,"traditions":[],"focus":true,"id":2917,"traits":"uncommon, focus, healing, manipulate, summoner, vitality","actions":1,"defense":"None","basic":false},
  {"label":"Momentary Recovery","rank":7,"traditions":["Arcane","Occult"],"id":2574,"traits":"concentrate, manipulate, teleportation","actions":2,"defense":"None","basic":false},
  {"label":"Necrotic Bomb","rank":1,"traditions":[],"focus":true,"id":2903,"traits":"uncommon, concentrate, focus, manipulate, necromancer, void","actions":2,"defense":"Fortitude","basic":true},
  {"label":"Nymph's Grace","rank":1,"traditions":[],"focus":true,"id":2141,"traits":"uncommon, animist, aura, emotion, focus, incapacitation, mental, visual","actions":1,"defense":"Will","basic":false},
  {"label":"Omnidirectional Scan","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2551,"traits":"uncommon, cantrip, concentrate, psychic, scrying","actions":1,"defense":"None","basic":false},
  {"label":"Phase Bolt","rank":0,"traditions":["Arcane","Occult"],"id":2576,"traits":"attack, cantrip, concentrate, manipulate","actions":2,"defense":"AC","basic":false},
  {"label":"Poltergeist's Fury","rank":6,"traditions":["Arcane","Occult"],"id":2577,"traits":"concentrate, manipulate","actions":3,"defense":"Reflex","basic":true},
  {"label":"Rally Point","rank":3,"traditions":["Arcane","Occult"],"id":2578,"traits":"uncommon, concentrate, manipulate, teleportation","actions":2,"defense":"None","basic":false},
  {"label":"Redistribute Potential","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2555,"traits":"uncommon, cantrip, cold, concentrate, fire, manipulate, psychic","actions":2,"defense":"Fortitude","basic":true},
  {"label":"Reinforce Eidolon","rank":0,"traditions":[],"focus":true,"id":2918,"traits":"uncommon, cantrip, concentrate, summoner","actions":1,"defense":"None","basic":false},
  {"label":"River Carving Mountains","rank":1,"traditions":[],"focus":true,"id":2145,"traits":"uncommon, animist, focus, water","actions":1,"defense":"None","basic":false},
  {"label":"Runic Impression","rank":4,"traditions":[],"focus":true,"id":2881,"traits":"uncommon, focus, magus, manipulate","actions":1,"defense":"None","basic":false},
  {"label":"Sea of Thought","rank":3,"traditions":["Arcane","Occult"],"id":2579,"traits":"concentrate, manipulate","actions":2,"defense":"Fortitude","basic":false},
  {"label":"Shatter Mind","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2557,"traits":"uncommon, cantrip, concentrate, manipulate, mental, psychic","actions":2,"defense":"Will","basic":true},
  {"label":"Shielding Strike","rank":1,"traditions":[],"focus":true,"id":2882,"traits":"uncommon, concentrate, focus, magus","actions":1,"defense":"None","basic":false},
  {"label":"Shooting Star","rank":1,"traditions":[],"focus":true,"id":2883,"traits":"uncommon, concentrate, focus, magus","actions":1,"defense":"None","basic":false},
  {"label":"Sky Laughs at Waves","rank":1,"traditions":[],"focus":true,"id":2135,"traits":"uncommon, magus, manipulate","actions":1,"defense":"None","basic":false},
  {"label":"Spinning Staff","rank":1,"traditions":[],"focus":true,"id":2884,"traits":"uncommon, concentrate, focus, magus","actions":1,"defense":"None","basic":false},
  {"label":"Store Time","rank":1,"traditions":[],"focus":true,"id":2138,"traits":"uncommon, animist, focus","actions":1,"defense":"None","basic":false},
  {"label":"Telekinetic Bombardment","rank":7,"traditions":["Arcane","Occult"],"id":2582,"traits":"concentrate, manipulate","actions":2,"defense":"Reflex","basic":false},
  {"label":"Telekinetic Rend","rank":0,"traditions":[],"focus":true,"id":2547,"traits":"uncommon, cantrip, concentrate, manipulate, psychic","actions":2,"defense":"Fortitude","basic":true},
  {"label":"Tesseract Tunnel","rank":0,"minimum":5,"traditions":[],"focus":true,"id":2564,"traits":"uncommon, cantrip, concentrate, manipulate, psychic, teleportation","actions":2,"defense":"None","basic":false},
  {"label":"Thermal Stasis","rank":0,"traditions":[],"focus":true,"id":2553,"traits":"uncommon, cantrip, concentrate, psychic","actions":1,"defense":"None","basic":false},
  {"label":"Thrall Charge","rank":0,"traditions":[],"focus":true,"id":2911,"traits":"uncommon, cantrip, concentrate, manipulate, necromancer","actions":2,"defense":"None","basic":false},
  {"label":"Thunderous Strike","rank":1,"traditions":[],"focus":true,"id":2885,"traits":"uncommon, concentrate, focus, magus, sonic","actions":1,"defense":"Fortitude","basic":true},
  {"label":"Traveling Workshop","rank":1,"traditions":[],"focus":true,"id":2137,"traits":"uncommon, animist, focus, manipulate","actions":1,"defense":"None","basic":false},
  {"label":"Trickster's Mirrors","rank":1,"traditions":[],"focus":true,"id":2142,"traits":"uncommon, animist, focus, illusion, mental, visual","actions":1,"defense":"Will","basic":true},
  {"label":"Turbulent Tide","rank":1,"traditions":[],"focus":true,"id":2311,"traits":"uncommon, concentrate, focus, magus, water","actions":1,"defense":"Fortitude","basic":false},
  {"label":"Vector Screen","rank":0,"minimum":3,"traditions":[],"focus":true,"id":2548,"traits":"uncommon, cantrip, concentrate, manipulate, psychic","actions":2,"defense":"None","basic":false},
  {"label":"Wish Market","rank":1,"traditions":[],"focus":true,"id":2620,"traits":"uncommon, animist, focus","actions":1,"defense":"None","basic":false},
];
export const grantedByName = new Map(
  grantedSpells.map((x) => [x.label.toLowerCase(), x]),
);

// An Amp is an alternative use of a psi cantrip. Incoming effects may
// describe either version. A caster only sees the version they paid for.
const standardAmp = ["Standard", "Amp"];
export const grantVariants = new Map<string, string[]>([
  ["angel form", ["Balisse", "Choral", "Kuribu", "Tennin"]],
  ["daemon form", ["Lacridaemon", "Leukodaemon", "Meladaemon", "Venedaemon"]],
  ["demon form", ["Abrikandilu", "Brimorak", "Kithangian", "Vloriak"]],
  ["devil form", ["Coarti", "Levaloch", "Sarglagon", "Vordine"]],
  ["create thrall", ["Two thralls", "One thrall and Command"]],
  ["thrall charge", ["Keep thrall", "Destroy thrall"]],
  ["telekinetic rend", ["Bludgeoning", "Slashing", "Amp"]],
  [
    "dancing blade",
    [
      "Slashing",
      "Bludgeoning",
      "Piercing",
      "Amp · Slashing",
      "Amp · Bludgeoning",
      "Amp · Piercing",
      "Amp · Guard",
      "Amp · Push",
    ],
  ],
  ["telekinetic bombardment", ["Burst", "Line"]],
  ["poltergeist's fury", ["Enemy", "Ally"]],
  ["redistribute potential", ["Cold", "Fire", "Amp · Cold", "Amp · Fire"]],
  ["shatter mind", ["Standard", "Amp · 30-foot cone", "Amp · 60-foot cone"]],
  [
    "contagious idea",
    ["Pleasant", "Terrifying", "Amp · Pleasant", "Amp · Terrifying"],
  ],
  [
    "astral rain",
    ["Bludgeoning", "Piercing", "Amp · Bludgeoning", "Amp · Piercing"],
  ],
  ["phase bolt", ["Standard", "Psi", "Amp"]],
  ["crown of prophets", ["Toxic Prophecy", "Serpentine Advice"]],
  ["traveling workshop", ["Toolkit", "Workshop · 10 minutes"]],
  ["devouring dark form", ["Tentacles", "Shark", "Water elemental"]],
  ["darkened forest form", ["Pest Form", "Animal Form", "Elemental Form"]],
  [
    "wish market",
    ["Acrobatics", "Athletics", "Nature", "Occultism", "Religion"],
  ],
]);
for (const key of [
  "vector screen",
  "glimpse weakness",
  "omnidirectional scan",
  "foresee the path",
  "thermal stasis",
  "entropic wheel",
  "forbidden thought",
  "imaginary weapon",
  "hologram cage",
  "distortion lens",
  "ghostly shift",
  "tesseract tunnel",
])
  grantVariants.set(key, standardAmp);
export function psiModes(key: string, psi: boolean, amp: boolean) {
  const modes = grantVariants.get(key);
  if (!modes?.some(isAmp)) return;
  return modes.filter(
    (mode) =>
      isAmp(mode) === amp &&
      (key !== "phase bolt" || amp || mode === (psi ? "Psi" : "Standard")),
  );
}
export function isAmp(mode?: string) {
  return mode === "Amp" || !!mode?.startsWith("Amp · ");
}

type Result = Partial<SpellGuide> & { hint: string };
const e = (label: string, value = 1, seconds = 0): Effect => ({
  label,
  value,
  seconds,
});
const failure = (grade: Degree) =>
  grade === "Failure" || grade === "Critical failure";
const prone = () => e("Prone");
const strike = (hint: string): Result => ({ hint, atTable: true });
const damage = (type: string, damage: string, hint: string): Result => ({
  type,
  damage,
  hint,
});
const proficiencyBonus = (rank: number) => (rank >= 7 ? 3 : rank >= 4 ? 2 : 1);

// Subordinate Strikes use the chosen weapon's statistics and attack penalty.
// Never substitute a spell attack for them, or roll a second weapon's damage.
export function grantOutcome(
  key: string,
  rank: number,
  actions: number,
  mode?: string,
): Result | undefined {
  const amp = isAmp(mode);
  const choice = mode?.replace(/^Amp · /, "");
  const half = Math.ceil(rank / 2);
  switch (key) {
    case "claim curse":
      return {
        hint: "Touch a cursed creature. Take one curse you lack for 5 minutes at its current stage, which stays fixed. The original creature regains the curse when the spell ends unless the curse expired first.",
      };
    case "thunderous strike":
      return {
        ...damage(
          "sonic",
          String(rank + 1),
          "Strike in melee with a weapon held in both hands. Include the target in the cone or the wave fails. Resolve each creature’s save separately from the Strike. A critical failure knocks it prone.",
        ),
        effects: (g) => (g === "Critical failure" ? [prone()] : []),
      };
    case "force fang":
      return damage(
        "force",
        half + "d4+" + half,
        "Deal force damage automatically within melee reach. With ranged Spellstrike, you can use the first range increment instead.",
      );
    case "runic impression":
      return {
        hint:
          "For 1 minute, add corrosive, flaming, frost, ghost touch, returning, shock or thundering to your held weapon or unarmed attacks." +
          (rank >= 8
            ? " Keen and the greater energy runes are also available."
            : "") +
          " Suppress a property rune if over capacity. Releasing the weapon ends the effect except when throwing a returning weapon.",
      };
    case "dimensional assault":
      return strike(
        "Teleport alone to a visible space within " +
          (rank >= 5 ? "your Speed" : "half your Speed") +
          " from which you can reach an enemy. Make a melee Strike against that enemy. Bringing another creature disrupts the spell.",
      );
    case "shielding strike":
      return strike(
        "Raise a wielded shield or cast Shield if you know it, then make a melee Strike. Track the chosen defense through the start of your next turn.",
      );
    case "shooting star":
      return strike(
        "Make a ranged or thrown Strike. Ignore concealment and lower cover by one step. On a hit, all attacks against that target benefit until your next turn starts.",
      );
    case "spinning staff":
      return strike(
        "Strike two different foes in melee with your staff, in order. Increase the multiple attack penalty normally between Strikes.",
      );
    case "sky laughs at waves":
      return strike(
        "Fly up to your Speed and Strike an adjacent enemy with a one-handed sword. Without another fly Speed you then fall. Failing to reach an enemy disrupts the spell.",
      );
    case "home among mulberry leaves":
      return strike(
        "Make a melee Strike with qi-infused fabric. A hit immobilizes until your next turn starts (Escape against spell DC). A critical hit also inflicts your choice of clumsy 1 or enfeebled 1 for that time.",
      );
    case "turbulent tide":
      return {
        hint: "Make an improvised melee Strike, breaking the weapon. Skip the break and saves for Hardness above your level or protected items. Push adjacent creatures 5 feet on failure or 10 on critical failure. You can Stride after the Strike target the same distance and direction.",
      };
    case "force fling":
      return strike(
        "Hold two melee weapons separately or one with the other hand empty. Strike in melee up to 15 feet away. Convert physical damage to force. For a foe you haven’t attacked this turn, use –4/–8 for later attacks (–3/–6 agile).",
      );
    case "booming blast":
      return {
        hint: "Make a ranged Strike with a loaded firearm. Hit or miss, enemies in the emanation save against becoming frightened.",
        effects: (g) =>
          failure(g) ? [e("Frightened", g === "Failure" ? 1 : 2)] : [],
      };
    case "create thrall":
      return {
        hint:
          mode === "Two thralls"
            ? "Place two thralls in empty squares in range. Track them for 1 minute or until destroyed."
            : "Place one thrall in an empty square and immediately Command it. Track it for 1 minute or until destroyed.",
      };
    case "thrall charge": {
      const dice = rank >= 10 ? 4 : rank >= 6 ? 3 : rank >= 2 ? 2 : 1;
      return strike(
        "Command your thrall to Stride then Strike. Add " +
          dice +
          "d6 to its damage" +
          (mode === "Destroy thrall"
            ? " and destroy it for another +" + rank + " status to damage."
            : ". The thrall survives."),
      );
    }
    case "necrotic bomb":
      return damage(
        "void",
        rank + "d12",
        "Destroy your thrall and resolve void damage against every creature within 10 feet of it.",
      );
    case "bone spear":
      return damage(
        "piercing",
        2 * rank + "d6",
        "Destroy your thrall. Resolve a piercing line starting in its former square.",
      );
    case "blood infusion":
      return {
        hint: "Destroy your thrall and choose a creature within 15 feet of it. Except on a critical success, count it as having blood and suppress bleed immunity for 1 minute. Roll persistent bleed at turn end.",
        effects: (g) =>
          g === "Critical success" ? [] : [e("Blood Infusion", 1, 60)],
      };
    case "dead weight":
      return {
        hint: "Destroy your thrall against a creature within 15 feet of it. A critical success avoids the effect. Otherwise apply off-guard for 1 round, plus slowed 1 on failure or 2 on critical failure.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                e("Off-guard", 1, 6),
                ...(failure(g)
                  ? [e("Slowed", g === "Failure" ? 1 : 2, 6)]
                  : []),
              ],
      };
    case "life tap":
      return {
        hint: "A creature within 30 feet of your thrall saves. Destroy the thrall. Except on critical success, heal yourself or an ally within 30 feet of it for twice the HP actually lost to drained. Each recipient can benefit once per 10 minutes.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [e("Drained", g === "Success" ? 1 : g === "Failure" ? 2 : 3, 60)],
      };
    case "boost eidolon":
      return {
        hint: "For 1 round, add +2 status per weapon damage die (maximum +8) to the eidolon’s unarmed damage. Replace Reinforce Eidolon.",
      };
    case "reinforce eidolon":
      return {
        hint:
          "Replace Boost Eidolon. For 1 round your eidolon gains +1 status to AC and saves and resistance " +
          Math.max(1, Math.floor(rank / 2)) +
          " to all damage.",
      };
    case "lifelink surge":
      return {
        hint:
          "For 4 rounds, your eidolon restores " +
          2 * rank +
          " HP through fast healing at the start of each turn. Update the shared HP pool once.",
      };
    case "evolution surge":
      return {
        hint:
          "Choose one evolution for 1 minute. Grant low-light vision and darkvision, imprecise scent 30 feet, +20 status to Speed, or amphibious with matching swim or land Speed capped at 30 feet." +
          (rank >= 3
            ? " You can also grant a climb Speed or Large size with 10-foot reach and allow riding."
            : "") +
          (rank >= 5
            ? " You can also grant a fly Speed or Huge size with 15-foot reach."
            : ""),
      };
    case "detect metal":
      return {
        hint:
          "Sense metal nearby, optionally ignoring known sources. False metal registers as absent. Concealing illusions must be lower rank to see through them." +
          (rank >= 3
            ? " Identify types of metal and expose lower-rank substitutions."
            : " You learn only whether metal is present."),
      };
    case "garden of healing":
      return {
        healing: rank + "d4",
        hint: "Heal each creature in the area now and on the first Sustain each later round. After the spell ends, healed creatures gain +1 circumstance to saves against emotion and cannot benefit from another garden for 10 minutes.",
      };
    case "earth's bile":
      return damage(
        "fire + bludgeoning",
        half + "d4+" + half + "d4",
        "Choose a burst now and on the first Sustain each later round. Apply both damage types and persistent fire. A successful save prevents persistent fire.",
      );
    case "traveling workshop":
      return {
        hint:
          "Become " +
          (rank >= 9
            ? "legendary"
            : rank >= 5
              ? "master"
              : rank >= 3
                ? "expert"
                : "trained") +
          " in Crafting and Thievery with magical tools. " +
          (mode === "Toolkit"
            ? "Sustain for up to 1 minute. Keep the alchemist’s, repair and thieves’ kits in your possession."
            : "Spend 10 minutes for an 8-hour lab and forge, repair materials and a day of setup. No Earn Income. Crafted items vanish when released. Keep the apparition attuned until using those items in combat."),
      };
    case "store time":
      return {
        hint: "Gain an extra reaction now and on your first Sustain each round. Spend it only on an animist or apparition reaction before the start of your next turn.",
      };
    case "discomfiting whisper":
      return {
        hint:
          "Creatures starting their turn in the aura save. On failure roll their first attack that round twice and use the worse result. Only a failed attack modified this way deals " +
          half +
          "d6 void damage to its attacker.",
      };
    case "devouring dark form":
      return {
        hint:
          mode === "Tentacles"
            ? "Gain a 10-foot reach tentacle with grapple and 1d8 bludgeoning damage. On the first Sustain each round you can Grapple with it."
            : "Use the rank " +
              rank +
              " " +
              (mode === "Shark"
                ? "Animal Form shark and Strike with its jaws"
                : "Elemental Form water elemental and make an unarmed Strike") +
              " when you Sustain.",
      };
    case "nymph's grace":
      return {
        hint: "An enemy saves when first entering each round or starting its turn here. On failure it is confused for 1 round but cannot harm you through that confusion.",
        effects: (g) => (failure(g) ? [e("Confused", 1, 6)] : []),
      };
    case "trickster's mirrors":
      return damage(
        "mental",
        rank + "d4",
        "Begin with one mirror and add one per Sustain, up to three. Randomize hits equally between you and the mirrors. A normal miss or mirror hit destroys one. Area damage destroys all. Resolve this save per broken mirror for an attacker within 5 feet.",
      );
    case "darkened forest form":
      return {
        hint:
          "Use a shape available to " +
          mode +
          " at rank " +
          rank +
          ". You may choose a new eligible shape each time you Sustain.",
      };
    case "river carving mountains":
      return {
        hint: "Gain lesser cover against ranged attacks and +10 status to all Speeds. When casting or Sustaining you can move up to the appropriate Speed. Squares crossed become difficult terrain until your next turn starts.",
      };
    case "embodiment of battle":
      return {
        hint:
          "Use simple proficiency for martial weapons, gain Reactive Strike and add +" +
          proficiencyBonus(rank) +
          " status to weapon and unarmed attacks and damage. Take –2 status to spell attacks and spell DCs.",
      };
    case "crown of prophets":
      return mode === "Serpentine Advice"
        ? {
            defense: "None",
            basic: false,
            hint: "Gain agile finesse fangs (1d6 piercing, versatile poison). When casting or Sustaining, use Dubious Knowledge until turn end and Recall Knowledge as a free action.",
          }
        : damage(
            "poison",
            rank + 1 + "d4",
            "Gain agile finesse fangs (1d6 piercing, versatile poison). When casting or Sustaining, spit poison for free at a creature within 15 feet that damaged you since your last turn ended.",
          );
    case "gift of the anemos":
      return {
        hint: "On cast or Sustain, Step, jump 10 feet to solid ground or Shove in the aura using your spell attack modifier. An enemy in it that critically misses you with a Strike saves or becomes off-guard through your next turn.",
        effects: (g) => (failure(g) ? [e("Off-guard", 1, 12)] : []),
      };
    case "wish market":
      return {
        hint:
          "Gain +" +
          proficiencyBonus(rank) +
          " status to Perception and " +
          mode +
          ". Seek or Recall Knowledge for free now and on the first Sustain each round. Roll d4 for a –2 status penalty. 1 Diplomacy/Society, 2 Deception/Stealth, 3 Crafting/Thievery, 4 Arcana/Medicine. On Sustain you can instead suppress it for 1 round.",
      };
  }
  return psychicOutcome(key, rank, actions, choice, amp);
}

function psychicOutcome(
  key: string,
  rank: number,
  actions: number,
  choice: string | undefined,
  amp: boolean,
): Result | undefined {
  const half = Math.ceil(rank / 2);
  switch (key) {
    case "telekinetic rend": {
      const dice = half + "d6";
      return amp
        ? {
            ...damage(
              "bludgeoning + slashing",
              dice + "+" + dice,
              "Roll both damage types. A creature in multiple bursts is affected once. A critical failure also stuns it.",
            ),
            effects: (g) => (g === "Critical failure" ? [e("Stunned")] : []),
          }
        : damage(
            choice!.toLowerCase(),
            dice,
            "Choose non-overlapping bursts. A creature in multiple bursts saves and takes damage only once.",
          );
    }
    case "kinetic ram":
      return actions === 2
        ? {
            hint: "Push the creature 20 feet on failure. A critical failure pushes it 40 feet, knocks it prone and deals 1d6 bludgeoning damage.",
            type: "bludgeoning",
            damageByDegree: { "Critical failure": "1d6" },
            effects: (g) => (g === "Critical failure" ? [prone()] : []),
          }
        : {
            hint:
              "Push " +
              (actions === 1
                ? "one creature"
                : "each creature in the emanation") +
              " 10 feet on failure or 20 feet on critical failure.",
          };
    case "vector screen":
      return {
        hint:
          "Catch small ammunition. Apply –2 circumstance to attacks through the screen with larger projectiles except massive weapons." +
          (rank >= 6
            ? " Also penalize spell attacks and grant standard cover against areas crossing the screen."
            : "") +
          (amp
            ? " Lasts 1 minute. Dismiss to fire caught ammunition with Telekinetic Projectile from the screen."
            : " Ends at the start of your next turn."),
      };
    case "dancing blade": {
      const hint =
        "Animate a carried or unattended weapon. It follows one creature. Sustain to act again or change targets within 30 feet.";
      if (choice === "Guard")
        return {
          defense: "None",
          hint:
            hint +
            " Guard grants +2 circumstance to melee AC until your next turn starts or the weapon changes targets.",
        };
      if (choice === "Push")
        return {
          defense: "None",
          atTable: true,
          hint:
            hint +
            " Push using your spell attack modifier in place of Athletics. Count this attack against your multiple attack penalty.",
        };
      return damage(
        choice!.toLowerCase(),
        half + (amp ? "d10" : "d6"),
        hint +
          " Strike with your spell attack modifier, sharing your attack penalty. Choose a damage type the weapon supports.",
      );
    }
    case "poltergeist's fury":
      return {
        ...damage(
          "piercing",
          rank + "d4",
          "Loose objects up to 1 Bulk swirl around you. Gain lesser cover except to Hide or Sneak. Each Sustain can expand the radius 10 feet up to 100 feet. An ally’s success counts as a critical success.",
        ),
        ...(choice === "Ally" ? { scaling: [2, 1, 0, 0] as const } : {}),
      };
    case "telekinetic bombardment":
      return {
        ...damage(
          "bludgeoning",
          rank * 2 + "d6",
          "Throw terrain. Long objects use a line entirely in range. Rubble leaves difficult terrain. Failure knocks prone and critical failure also stuns.",
        ),
        scaling: [2, 1, 0.5, 0],
        effects: (g) =>
          failure(g)
            ? [prone(), ...(g === "Critical failure" ? [e("Stunned")] : [])]
            : [],
      };
    case "falling sky":
      return {
        hint: "Force fliers to the cylinder’s bottom for double falling damage, up to 60 bludgeoning even in midair. Only grounded creatures then save. A critical success prevents prone, never the fall damage.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                prone(),
                ...(g === "Failure"
                  ? [e("Stunned", 2)]
                  : g === "Critical failure"
                    ? [e("Stunned", 1, 6)]
                    : []),
              ],
      };
    case "glimpse weakness":
      return damage(
        "precision",
        amp ? half + "d4+" + half : String(1 + rank),
        "Add this precision damage only to the first ally’s successful Strike against the target, then end the spell.",
      );
    case "omnidirectional scan":
      return {
        hint:
          "Optionally Seek the whole area. Choose an ally and foe, ignoring targeting flat checks. Prepare to Aid the ally’s attack using spell attack proficiency and modifier. Treat a critical Aid failure as failure." +
          (amp
            ? " Learn the foe’s best and worst saves. You and allies within 30 feet gain +1 circumstance to attacks and damage against it. For the aided attack this rises to +2 on success, +3 on critical success (+4 legendary)."
            : ""),
      };
    case "foresee the path":
      return {
        atTable: true,
        hint:
          "Roll Perception against the enemy’s higher Will or Deception DC, or another higher DC chosen by the GM. The enemy is then immune for 1 minute. Success gives your ally a melee Strike reaction when that enemy leaves a square in reach, or +1 status to existing melee reaction Strikes (+2 on critical success)." +
          (amp
            ? " Failure counts as success. Add another ally per Sustain."
            : ""),
      };
    case "thermal stasis":
      return {
        hint:
          "Gain resistance " +
          2 * rank +
          " to cold and fire " +
          (amp ? "for 1 minute." : "until your next turn starts."),
      };
    case "entropic wheel":
      return {
        hint:
          "React to dealing cold or fire damage to an enemy. Gain " +
          (amp ? "two motes" : "one mote") +
          " now and on later cold or fire use or damage, once per turn, maximum " +
          rank +
          ". For 1 minute add the mote count in opposite damage to the initial hit of cold or fire spells.",
      };
    case "redistribute potential": {
      const cold = choice === "Cold";
      return {
        ...damage(
          cold ? "cold" : "fire",
          amp ? 2 * (rank - 2) + "d6" : rank - 1 + "d4",
          "Choose adjacent areas, one cold and one fire. Resolve only one for a creature in both. A failure inflicts " +
            (cold ? "clumsy" : "enfeebled") +
            " 1 " +
            (amp ? "for 1 minute." : "until your next turn starts."),
        ),
        effects: (g) =>
          failure(g) ? [e(cold ? "Clumsy" : "Enfeebled", 1, amp ? 60 : 6)] : [],
      };
    }
    case "frozen fog":
      return {
        ...damage(
          "cold",
          6 + 3 * Math.floor((rank - 6) / 2) + "d8",
          "The mist conceals for 1 minute. Sustain once per round to move it 10 feet. Resolve damage on each creature’s turn start inside. On failure reduce Speeds while clumsy.",
        ),
        effects: (g) =>
          failure(g)
            ? [
                e("Clumsy", g === "Failure" ? 1 : 2, 60),
                {
                  ...e("Frozen Fog", 1, 60),
                  adjustment: {
                    targets: ["Speed"],
                    type: "status",
                    amount: -10,
                  },
                },
              ]
            : [],
      };
    case "forbidden thought":
      return {
        ...damage(
          "mental",
          rank + 1 + "d6",
          "Name Strike, Stride, Cast a Spell or one known specific action. Resolve this save only if the target attempts it on its next turn, then grant immunity for 1 minute." +
            (amp ? " Failure also stuns." : ""),
        ),
        effects: (g) => (amp && failure(g) ? [e("Stunned")] : []),
      };
    case "shatter mind":
      return {
        ...damage(
          "mental",
          rank + (amp ? "d10" : "d4"),
          "Only enemies in the cone save." +
            (amp
              ? " Failure inflicts stupefied 1 until your next turn starts, or 2 on critical failure."
              : ""),
        ),
        effects: (g) =>
          amp && failure(g) ? [e("Stupefied", g === "Failure" ? 1 : 2, 6)] : [],
      };
    case "contagious idea": {
      const hint =
        "Plant the same thought in up to " +
        (amp ? "three" : "two") +
        " different creatures other than yourself, each within 30 feet of the previous target.";
      return choice === "Pleasant"
        ? {
            hint:
              hint +
              " Grant " +
              rank * (amp ? 2 : 1) +
              " temporary HP for 1 minute.",
          }
        : {
            defense: "Will",
            hint:
              hint +
              " Success or better grants immunity for 1 minute. Apply frightened 1 on success, 2 on failure or 3 on critical failure.",
            effects: (g) =>
              g === "Critical success"
                ? [e("Contagious Idea immunity", 1, 60)]
                : g === "Success"
                  ? [e("Frightened"), e("Contagious Idea immunity", 1, 60)]
                  : [e("Frightened", g === "Failure" ? 2 : 3)],
          };
    }
    case "imaginary weapon":
      return damage(
        "force",
        (amp ? rank * 2 : rank + 1) + "d6",
        "Make a melee spell attack. A critical hit can also push the target 10 feet." +
          (amp
            ? " Attack up to two creatures separately. Apply both attack penalty increases after the rolls."
            : ""),
      );
    case "sea of thought":
      return {
        hint: "Difficult terrain for 1 minute. Save at turn start within it. On failure remove the Speed penalty upon leaving. A critical failure also knocks prone.",
        effects: (g) =>
          failure(g)
            ? [
                {
                  ...e("Sea of Thought", 1, 60),
                  adjustment: {
                    targets: ["Speed"],
                    type: "circumstance",
                    amount: -10,
                  },
                },
                ...(g === "Critical failure" ? [prone()] : []),
              ]
            : [],
      };
    case "astral rain":
      return damage(
        choice!.toLowerCase(),
        rank + 1 + "d4",
        "Resolve damage for creatures inside or entering the area before your next turn starts." +
          (amp
            ? " Sustain up to 1 minute. Move the burst up to 20 feet on the first Sustain each round."
            : ""),
      );
    case "etheric shards": {
      const extra = Math.floor((rank - 5) / 2);
      return damage(
        "piercing",
        "1d4" + (extra ? "+" + extra : ""),
        "Difficult terrain even for fliers and incorporeal creatures for 1 minute. Roll this damage per square crossed and make one save against the total at the end of each move action.",
      );
    }
    case "hologram cage":
      return {
        hint:
          "Walls block sight, shedding bright light for 10 feet and dim for another 20 feet. Lasts 1 minute, until Dismissed or recast." +
          (amp
            ? " Walls become physical. Each 10-foot section has AC 10, Hardness " +
              rank * 2 +
              " and " +
              rank * 4 +
              " HP. The spell fails if a wall intersects a creature."
            : ""),
      };
    case "phase bolt":
      return damage(
        "piercing",
        (amp ? 2 * rank + 1 : rank + 2) + "d4",
        "Make a ranged spell attack. Reduce circumstance bonuses to AC by 2 for this attack." +
          (choice !== "Standard"
            ? " On a hit, reduce those bonuses by 1 until your next turn starts."
            : "") +
          (amp
            ? " The target is off-guard to this attack. Ignore " +
              Math.floor(rank / 2) +
              " Hardness or piercing resistance. A critical hit prevents teleportation until your next turn starts."
            : ""),
      );
    case "distortion lens":
      return {
        hint:
          "Ranged attacks through the lens gain " +
          (10 + 5 * Math.floor((rank - 1) / 3)) +
          " feet of range for you and allies. Enemies lose that much unless overlapping the lens. Recasting ends it." +
          (amp
            ? " Fixed for 1 minute. Medium or smaller allies ignore the distance through once per move. Enemies treat it as difficult terrain."
            : " Move it on the first Sustain each round."),
      };
    case "rally point":
      return {
        hint:
          "Mark a square for 1 minute. Spend one concentrate action within 120 feet to teleport there alone if unoccupied." +
          (rank >= 7
            ? " Also choose up to four others within 30 feet. Each of you can return once."
            : " Returning ends the spell."),
      };
    case "ghostly shift":
      return {
        hint:
          "Resist " +
          half +
          " damage of every type except force." +
          (amp
            ? " Once per round while Striding, Burrowing, Swimming or Flying, pass through one creature without a check. Move beyond its space and resolve the force damage separately."
            : ""),
      };
    case "tesseract tunnel":
      return {
        hint: amp
          ? "Open a two-way tunnel to a square within your Speed and optionally teleport through. Lasts 1 minute or until Dismissed."
          : "Create the entrance, Stride or use another available movement type, and leave the exit there. Anyone moving into the entrance can teleport through. Sustain the link, up to 1 minute. Recasting closes the old link.",
      };
    case "momentary recovery":
      return {
        hint: "Teleport alone to a visible, open destination. Before arriving, take up to two actions (at most the casting cost) without targeting others or objects. Effects with durations end on arrival. You are slowed 1 through your next turn.",
      };
    case "bilocation":
      return {
        hint: "Place another self adjacent for 10 minutes. Choose which acts each time. Both can move on a move action. Share HP, actions and effects, resolving shared hits once. Dismiss to choose the remaining self.",
      };
  }
}
