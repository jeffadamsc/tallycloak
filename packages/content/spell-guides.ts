import { spellRules } from "./spell-rules.ts";
import type { Degree } from "../domain/dice.ts";

export const saves = ["Fortitude", "Reflex", "Will"] as const;
export type Save = (typeof saves)[number];
export type Defense = Save | "AC" | "None";
export type Effect = { label: string; value: number; seconds: number };
export function effect(label: string, value = 1, seconds = 0): Effect {
  return { label, value, seconds };
}
export type SpellGuide = {
  defense: Defense;
  basic?: boolean;
  variable?: number[];
  minutes?: number;
  source?: string;
  // Non-basic saves can have their own initial damage progression.
  scaling?: readonly [
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
    0 | 0.5 | 1 | 2,
  ];
  atTable?: boolean;
  traits: string;
  damage?: string;
  healing?: string;
  type?: string;
  actions: number;
  hint: string;
  // Include a reminder alongside calculated damage or conditions when the
  // spell also needs a table ruling, another roll or a later trigger.
  reminder?: boolean;
  effects?: (grade: Degree) => Effect[];
};

// Let the player describe the situation when it changes the roll.
export const spellVariants = new Map<string, string[]>([
  ["heal", ["Living target", "Undead target"]],
  ["harm", ["Living target", "Undead target"]],
  ["ignition", ["Ranged attack", "Melee attack"]],
  ["earthquake", ["Fissures", "Collapse"]],
  ["wrathful storm", ["Blizzard", "Hail", "Lightning"]],
]);

// Short Remaster prompts for one target. Ranks here are effective casting ranks, including cantrips.
export function spellGuide(
  name: string,
  rank: number,
  actions = 2,
  variant?: string,
): SpellGuide | undefined {
  const key = name.trim().toLowerCase();
  const rule = spellRules.get(key);
  const count = rule?.variable?.includes(actions)
    ? actions
    : (rule?.actions ?? actions);
  const guide = spellDetails(key, rank, count, variant);
  if (!rule) return guide;
  const traits = rule.traits.split(", ");
  if (["heal", "harm"].includes(key) && count > 1) traits.push("concentrate");
  const extra = spellOutcome(key, rank, count);
  return {
    defense: rule.defense,
    basic: rule.basic,
    ...(guide ??
      extra ?? {
        atTable: true,
        hint:
          rule.defense === "None"
            ? "Resolve the spell’s effect at the table. No standard save is listed for this cast."
            : "Use the result with the spell text. Record any additional effects separately.",
      }),
    actions: count,
    traits: [...new Set(traits)].join(", "),
    minutes: rule.minutes,
    variable: rule.variable,
    source: rule.id
      ? "https://2e.aonprd.com/Spells.aspx?ID=" + rule.id
      : undefined,
  };
}

const standard = [2, 1, 0.5, 0] as const;
function spellOutcome(
  key: string,
  rank: number,
  actions: number,
): (Partial<SpellGuide> & { hint: string }) | undefined {
  const hit = (type: string, damage: string, hint: string) => ({
    type,
    damage,
    hint,
  });
  const failure = (g: Degree) => g === "Failure" || g === "Critical failure";
  const special = (type: string, damage: string, hint: string) => ({
    ...hit(type, damage, hint),
    scaling: standard,
    reminder: true,
  });
  switch (key) {
    case "bane":
      return {
        hint: "A failed save gives −1 status to attacks while in the aura. Check the area again when the caster Sustains.",
      };
    case "ill omen":
      return {
        hint: "For one round, roll twice and keep the lower die for the next attack or skill check on failure, or every such roll on critical failure.",
      };
    case "spider sting":
      return {
        ...hit(
          "poison",
          "1d4",
          "Resolve the initial 1d4 piercing separately. Failed saves start spider venom at stage 1 or stage 2 on critical failure. Check it again next round.",
        ),
        scaling: [1, 1, 1, 0],
        reminder: true,
        effects: (g) =>
          failure(g) ? [effect("Enfeebled", g === "Failure" ? 1 : 2, 6)] : [],
      };
    case "charm":
      return {
        hint: "Recent hostility can grant +4 circumstance to the save. Failure changes attitude to friendly or better. Critical failure makes the target helpful.",
      };
    case "calm":
      return {
        hint: "Success gives −1 status to attacks. Failed saves suppress emotions and prevent hostility. Hostile treatment ends this on a failure only.",
      };
    case "laughing fit":
      return {
        hint: "Only critical success keeps reactions. Failure also gives slowed 1. On critical failure fall prone and lose one round of actions before applying the failure result.",
      };
    case "talking corpse":
      return {
        hint: "Use the corpse’s former Will. Success allows silence or lies. On a failure expect truthful but possibly cryptic answers. Critical success also prevents the caster from resting for 24 hours.",
      };
    case "banishment":
      return {
        hint: "Check the target’s home plane and the optional −2 circumstance penalty. Failure sends it home, critical failure also bars return for a week. Critical success stuns the caster 1.",
      };
    case "hallucination":
      return {
        hint: "Only critical success avoids the illusion outright. Check disbelief when interacting with it. Critical failure gives −4 circumstance to disbelieve.",
      };
    case "cursed metamorphosis":
      return {
        hint: "Failure changes the target into an animal for one minute with a chance to revert using Will. Critical failure changes body and mind indefinitely.",
        reminder: true,
        effects: (g) => (g === "Success" ? [effect("Sickened")] : []),
      };
    case "duplicate foe":
      return {
        hint: "Critical success prevents duplication. Success limits the copy to two rounds and halves Strike damage. The copy loses 4d6 HP after acting each turn.",
      };
    case "uncontrollable dance":
      return {
        hint: "Success costs one action dancing per turn for three rounds. For a minute, failure costs two per turn and critical failure costs all actions.",
      };
    case "unrelenting observation":
      return {
        hint: "Only unwilling targets save. Critical success blocks tracking. Success allows one minute and failure one hour.",
      };
    case "overwhelming presence":
      return {
        hint: "Pay tribute with two actions on success or six on failure. Critical failure requires spending every action until paid. All results grant a minute of immunity.",
      };
    case "unfathomable song":
      return {
        hint: "On failure roll 1d4 on the spell table. On critical failure roll 1d4+1 instead. Repeat the save once per sustained round unless immune.",
      };
    case "fabricated truth":
      return {
        hint: "A failed save makes the statement believable for a week or indefinitely on critical failure. Critical success reveals the deception.",
      };
    case "massacre":
      return {
        atTable: true,
        hint:
          "Living targets up to level " +
          (rank === 10 ? 19 : 17) +
          ". Success deals " +
          rank +
          "d6 void damage, failure deals " +
          (rank === 10 ? 115 : 100) +
          ". Check death on critical failure or reaching 0 HP.",
      };
    case "falling stars":
      return {
        atTable: true,
        hint:
          "One save covers the bursts. Use " +
          (14 + 2 * (rank - 9)) +
          "d6 energy in the area and another " +
          (rank - 3) +
          "d10 bludgeoning at the center. Resolve each type separately.",
      };
    case "cataclysm":
      return {
        atTable: true,
        hint: "Use one save for all applicable disasters. Resolve each damage type separately and check whether the target is on land, airborne or swimming.",
      };
    case "sleep":
      return {
        hint:
          rank >= 4
            ? "On a failed save fall prone and drop held items. Normal sleep follows the magic. Success gives −1 status to Perception for one round."
            : "Keep held items and stay upright. Check for waking early. Success gives −1 status to Perception for one round.",
        reminder: true,
        effects: (g) =>
          failure(g)
            ? [
                effect(
                  "Unconscious",
                  1,
                  rank >= 4
                    ? g === "Failure"
                      ? 6
                      : 60
                    : g === "Failure"
                      ? 60
                      : 3600,
                ),
                ...(rank >= 4 ? [effect("Prone")] : []),
              ]
            : [],
      };
    case "gust of wind":
      return {
        ...hit(
          "bludgeoning",
          "2d6",
          "Only a critical failure deals damage and pushes 30 feet. A flying creature treats failure as critical failure. Success prevents movement against the wind.",
        ),
        scaling: [1, 0, 0, 0],
        reminder: true,
        effects: (g) => (failure(g) ? [effect("Prone")] : []),
      };
    case "spiritual armament":
      return {
        ...hit(
          "weapon",
          1 + Math.floor(rank / 2) + "d8",
          "Use the chosen weapon’s damage type or spirit damage if applicable. Roll another attack when Sustaining.",
        ),
        reminder: true,
      };
    case "enthrall":
    case "hypnotize":
      return {
        hint:
          key === "hypnotize"
            ? "On critical failure, reactions are unavailable while fascinated. Remove fascination when the spell ends."
            : "Sustain to hold attention. Check hostility and disagreements for an early end.",
        reminder: true,
        effects: (g) => (failure(g) ? [effect("Fascinated")] : []),
      };
    case "crisis of faith":
      return {
        ...special(
          "mental",
          2 * rank + "d6",
          "For divine casters use d8s and add stupefied 1 on failure for one round. Critical failure also prevents divine casting for one round.",
        ),
        effects: (g) =>
          g === "Critical failure" ? [effect("Stupefied", 1, 6)] : [],
      };
    case "control water":
      return {
        ...spellDetails("slow", rank, actions),
        hint: "Only creatures with the water trait make this save. Apply Slow for the result.",
        reminder: true,
      };
    case "invoke spirits": {
      const n = Math.floor((rank - 1) / 2);
      return {
        ...hit(
          "mental + void",
          n + "d4+" + n + "d4",
          "First group is mental, second is void. Check defenses separately for each damage type.",
        ),
        basic: true,
        reminder: true,
        effects: (g) =>
          g === "Critical failure"
            ? [effect("Frightened", 2), effect("Fleeing", 1, 6)]
            : [],
      };
    }
    case "divine immolation":
      return special(
        "fire",
        rank + 1 + "d6",
        "Use spirit if worse for the target. On failure add " +
          (rank - 3) +
          "d6 persistent damage, doubled on critical failure.",
      );
    case "petrify":
      return {
        hint: "On failure or critical failure, repeat Fortitude at turn end with incapacitation. Update slowed until the stone clears or the target petrifies.",
        reminder: true,
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Slowed",
                  g === "Critical failure" ? 2 : 1,
                  g === "Success" ? 6 : 0,
                ),
              ],
      };
    case "never mind":
      return {
        hint: "Critical failure requires the GM to resolve a permanent loss of mental abilities. Removing this effect requires a curse remedy.",
        reminder: true,
        effects: (g) =>
          g === "Success"
            ? [effect("Stupefied", 2, 6)]
            : g === "Failure"
              ? [effect("Stupefied", 4)]
              : [],
      };
    case "blessed boundary":
      return special(
        "force",
        rank + 1 + "d8",
        "Failure stops movement and pushes up to 10 feet. Critical failure increases the push to 20 feet.",
      );
    case "warp mind":
      return {
        hint: "Success confuses only the first action next turn. All results grant 10 minutes of immunity.",
        reminder: true,
        effects: (g) =>
          failure(g) ? [effect("Confused", 1, g === "Failure" ? 60 : 0)] : [],
      };
    case "divine decree":
      return {
        ...special(
          "spirit",
          rank + "d10",
          "On critical failure check planar banishment and a second Will save for targets up to level " +
            (10 + 2 * (rank - 7)) +
            ".",
        ),
        effects: (g) => (failure(g) ? [effect("Enfeebled", 2, 60)] : []),
      };
    case "volcanic eruption":
      return special(
        "fire",
        rank * 2 + "d6",
        "On a failed save resolve encasement. Add " +
          (rank - 4) +
          "d6 heat damage separately on every result, even a critical success.",
      );
    case "visions of danger":
      return hit(
        "mental",
        rank + 1 + "d8",
        "Check exposure to the illusion on later turns.",
      );
    case "canticle of everlasting grief":
      return {
        ...special(
          "mental",
          "10d6",
          "Suppress status and circumstance bonuses for one round on success, one week on failure or indefinitely on critical failure. Check nearby allies on critical failure.",
        ),
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Frightened",
                  g === "Success" ? 1 : g === "Failure" ? 3 : 4,
                ),
              ],
      };
    case "phantasmagoria":
      return {
        ...special(
          "mental",
          "16d6",
          "Success prevents reactions until the caster’s next turn.",
        ),
        effects: (g) =>
          failure(g) ? [effect("Confused", 1, g === "Failure" ? 6 : 60)] : [],
      };
    case "wails of the damned":
      return {
        ...hit(
          "void",
          "8d10",
          "Success still deals full damage. On failure roll 1d4 separately for drained. Critical failure gives drained 4.",
        ),
        scaling: [2, 1, 1, 0],
        reminder: true,
        effects: (g) =>
          g === "Critical failure" ? [effect("Drained", 4)] : [],
      };
    case "needle darts":
      return hit(
        "piercing",
        rank + 2 + "d4",
        "Use the metal’s properties. Resolve persistent bleed on a critical hit.",
      );
    case "divine lance":
      return hit("spirit", rank + 1 + "d4", "Roll a ranged spell attack.");
    case "void warp":
      return {
        ...hit(
          "void",
          rank + 1 + "d4",
          "A critical failure also causes enfeebled 1 for a round.",
        ),
        effects: (g) =>
          g === "Critical failure" ? [effect("Enfeebled", 1, 6)] : [],
      };
    case "vitality lash":
      return hit(
        "vitality",
        rank + 1 + "d6",
        "Target a creature with void healing.",
      );
    case "gouging claw":
      return hit(
        "slashing",
        rank + 1 + "d6",
        "Use slashing or piercing. Also deal " +
          (rank + 1) +
          " persistent bleed, doubled on a critical hit.",
      );
    case "caustic blast":
      return hit(
        "acid",
        Math.ceil(rank / 2) + "d8",
        "A critical failure adds " +
          Math.ceil(rank / 2) +
          " persistent acid damage.",
      );
    case "tangle vine":
      return {
        hint: "On a hit, apply the spell’s movement restrictions to the target.",
      };
    case "hydraulic push":
      return hit(
        "bludgeoning",
        2 * rank + 1 + "d6",
        "Push the target 5 feet on a hit or 10 on a critical hit.",
      );
    case "blazing bolt":
      return hit(
        "fire",
        rank * (actions > 1 ? 2 : 1) + "d6",
        "Roll once per ray at the same attack bonus. Use a different target for each ray.",
      );
    case "floating flame":
      return hit(
        "fire",
        rank + 1 + "d6",
        "Resolve each creature touched by the flame once per round.",
      );
    case "chain lightning":
      return hit(
        "electricity",
        rank + 2 + "d12",
        "Use the same damage roll for the chain. A critical success stops it.",
      );
    case "howling blizzard":
      return hit(
        "cold",
        rank * 2 + "d6",
        actions === 3 ? "30-foot burst." : "60-foot cone.",
      );
    case "hydraulic torrent":
      return hit(
        "bludgeoning",
        rank * 2 + "d6",
        "Resolve forced movement separately.",
      );
    case "vampiric feast":
    case "vampiric exsanguination":
      return hit(
        "void",
        rank * 2 + "d6",
        "Resolve the caster’s temporary HP separately.",
      );
    case "phantasmal calamity":
      return hit(
        "mental",
        rank * 2 - 1 + "d6",
        "On a critical failure also check Reflex against the illusion.",
      );
    case "wall of fire":
      return hit("fire", rank + "d6", "Apply when exposed to the wall.");
    case "execute":
      return hit(
        "void",
        String(rank * 10),
        "Use vitality damage against a target with void healing.",
      );
    case "implosion":
      return hit(
        "untyped",
        String(75 + (rank - 9) * 10),
        "Choose a different creature each round.",
      );
    case "holy light":
      return hit(
        "fire",
        2 * rank - 1 + "d6",
        "Check for additional spirit damage against an appropriate target.",
      );
    case "grim tendrils":
      return {
        ...hit(
          "void",
          2 * rank + "d4",
          "Resolve persistent bleed separately on a failed save.",
        ),
        scaling: standard,
      };
    case "acid grip":
      return {
        ...hit(
          "acid",
          Math.floor(rank / 2) * 2 + "d8",
          "Resolve forced movement and persistent acid separately.",
        ),
        scaling: standard,
      };
    case "vision of death":
      return {
        ...hit(
          "mental",
          rank * 2 + "d6",
          "Check for death at 0 HP. On a critical failure, fleeing ends when frightened ends.",
        ),
        scaling: standard,
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Critical failure"
              ? [effect("Frightened", 4), effect("Fleeing")]
              : [effect("Frightened", g === "Success" ? 1 : 2)],
      };
    case "phantom pain":
      return {
        ...hit(
          "mental",
          rank * 2 + "d4",
          "Apply persistent mental damage separately on a failed save.",
        ),
        scaling: [1, 1, 1, 0],
        effects: (g) =>
          failure(g) ? [effect("Sickened", g === "Failure" ? 1 : 2)] : [],
      };
    case "divine wrath":
      return {
        ...hit(
          "spirit",
          rank + "d10",
          "On a critical failure, slowed ends when sickened ends.",
        ),
        scaling: [1, 1, 0.5, 0],
        effects: (g) =>
          g === "Critical failure"
            ? [effect("Sickened", 2), effect("Slowed")]
            : g === "Failure"
              ? [effect("Sickened")]
              : [],
      };
    case "stupefy":
      return {
        hint: "The save sets the severity and duration of stupefied.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Stupefied",
                  g === "Success" ? 1 : g === "Failure" ? 2 : 3,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "blindness":
      return {
        hint: "After the save the target is temporarily immune for one minute.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Blinded",
                  1,
                  g === "Success" ? 6 : g === "Failure" ? 60 : 0,
                ),
              ],
      };
    case "dizzying colors":
      return {
        hint: "Use the final Will result for the visual effects.",
        effects: (g) =>
          g === "Critical failure"
            ? [effect("Stunned", 1, 6), effect("Blinded", 1, 60)]
            : g === "Failure"
              ? [
                  effect("Stunned"),
                  effect("Blinded", 1, 6),
                  effect("Dazzled", 1, 60),
                ]
              : g === "Success"
                ? [effect("Dazzled", 1, 6)]
                : [],
      };
    case "revealing light":
      return {
        hint: "Also check concealment and invisibility.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Dazzled",
                  1,
                  g === "Success" ? 12 : g === "Failure" ? 60 : 600,
                ),
              ],
      };
    case "grease":
      return {
        hint: "For a greasy surface, a creature may use Acrobatics instead.",
        effects: (g) => (failure(g) ? [effect("Prone")] : []),
      };
    case "disintegrate":
      return {
        atTable: true,
        // Damage follows a separate Fortitude save. Never multiply a
        // GM-resolved total by the critical attack multiplier.
        scaling: [0, 0, 1, 1],
        hint:
          "On a hit, the target makes a basic Fortitude save against " +
          rank * 2 +
          "d10. A critical hit worsens the save by one degree. Resolve that save at the table and enter the resulting damage.",
      };
  }
}
function spellDetails(
  name: string,
  rank: number,
  actions: number,
  variant?: string,
): SpellGuide | undefined {
  const save = (
    defense: Save,
    type: string,
    damage: string,
    hint: string,
  ): SpellGuide => ({
    defense,
    type,
    damage,
    hint,
    traits: type === "mental" ? "mental, nonlethal" : type,
    actions: 2,
    basic: true,
  });
  const attack = (type: string, damage: string, hint: string): SpellGuide => ({
    defense: "AC",
    type,
    damage,
    hint,
    traits: type === "bludgeoning" ? "attack" : "attack, " + type,
    actions: 2,
  });
  switch (name.trim().toLowerCase()) {
    case "earthquake":
      return variant === "Collapse"
        ? {
            ...save(
              "Reflex",
              "bludgeoning",
              "11d6",
              "On critical failure the target also falls into a fissure.",
            ),
            reminder: true,
            effects: (g) => (g === "Critical success" ? [] : [effect("Prone")]),
          }
        : {
            defense: "Reflex",
            actions: 3,
            traits: "earth",
            hint: "Save at the start of your turn to avoid a 40-foot fissure. Resolve falls separately.",
          };
    case "wrathful storm":
      if (variant === "Hail")
        return save(
          "Fortitude",
          "bludgeoning",
          "4d10",
          "Each creature in or under the cloud saves.",
        );
      if (variant === "Lightning")
        return save(
          "Reflex",
          "electricity",
          "7d6",
          "Resolve up to ten chosen creatures separately.",
        );
      return {
        defense: "None",
        actions: 3,
        traits: "cold",
        damage: "4d8",
        type: "cold",
        hint: "No save. The snow conceals creatures and makes the ground difficult terrain.",
      };
    case "fireball":
      return save(
        "Reflex",
        "fire",
        2 * rank + "d6",
        "20-foot burst. Roll damage once for the area.",
      );
    case "lightning bolt":
      return save(
        "Reflex",
        "electricity",
        rank + 1 + "d12",
        "120-foot line. Resolve each target separately.",
      );
    case "electric arc":
      return save(
        "Reflex",
        "electricity",
        rank + 1 + "d4",
        "One or two targets within 30 feet.",
      );
    case "frostbite":
      return save(
        "Fortitude",
        "cold",
        rank + 1 + "d4",
        "Critical failure also gives weakness " +
          rank +
          " to bludgeoning until the caster’s next turn.",
      );
    case "breathe fire":
      return save(
        "Reflex",
        "fire",
        2 * rank + "d6",
        "15-foot cone. Each creature saves separately.",
      );
    case "harm":
      if (variant === "Undead target")
        return {
          defense: "None",
          actions,
          traits: "void",
          healing: rank + "d8" + (actions === 2 ? "+" + rank * 8 : ""),
          hint: "Restore HP with void energy.",
        };
      return {
        ...save(
          "Fortitude",
          "void",
          rank + "d8",
          "Living targets save against void damage.",
        ),
        actions,
      };
    case "daze":
      return {
        ...save(
          "Will",
          "mental",
          Math.ceil(rank / 2) + "d6",
          "Critical failure also causes stunned 1.",
        ),
        effects: (g) => (g === "Critical failure" ? [effect("Stunned")] : []),
      };
    case "toxic cloud":
      return {
        ...save(
          "Fortitude",
          "poison",
          rank + 1 + "d8",
          "Breathing creatures save when starting a turn in the cloud.",
        ),
        actions: 3,
        traits: "death, poison",
      };
    case "thunderstrike":
      return {
        ...save(
          "Reflex",
          "electricity",
          rank + "d12+" + rank + "d4",
          "Electricity plus sonic. Check each damage type separately for mitigation. Metal armor gives −1 circumstance to the save and clumsy 1 for one round if damaged.",
        ),
        traits: "electricity, sonic",
        type: "electricity + sonic",
      };
    case "command":
      return {
        defense: "Will",
        actions: 2,
        traits: "mental, linguistic, auditory",
        hint: "On failure obey on your first action next turn, on critical failure use all actions. Check restrictions on reactions.",
      };
    case "enfeeble":
      return {
        defense: "Fortitude",
        traits: "manipulate, concentrate",
        actions: 2,
        hint: "Success gives enfeebled 1 for a round. Failure gives enfeebled 2 for one minute, critical failure 3.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Enfeebled",
                  g === "Success" ? 1 : g === "Failure" ? 2 : 3,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "confusion":
      return {
        defense: "Will",
        actions: 2,
        traits: "emotion, mental",
        hint: "Success causes stunned 1. Failure causes confusion for one minute with a new save at turn end. Critical failure prevents that repeat save.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Success"
              ? [effect("Stunned")]
              : [effect("Confused", 1, 60)],
      };
    case "suggestion":
      return {
        defense: "Will",
        actions: 2,
        traits: "incapacitation, linguistic, mental, subtle",
        hint: "On failure follow a valid suggestion for up to a minute, or an hour on critical failure. Check restrictions.",
      };
    case "fear":
      return {
        defense: "Will",
        traits: "emotion, fear, mental",
        actions: 2,
        hint: "Success gives frightened 1, failure 2, critical failure 3 and fleeing for one round.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : g === "Critical failure"
              ? [effect("Frightened", 3), effect("Fleeing", 1, 6)]
              : [effect("Frightened", g === "Failure" ? 2 : 1)],
      };
    case "slow":
      return {
        defense: "Fortitude",
        traits: "manipulate, concentrate",
        actions: 2,
        hint: "Success gives slowed 1 for one round. Failure gives slowed 1 for a minute, critical failure slowed 2.",
        effects: (g) =>
          g === "Critical success"
            ? []
            : [
                effect(
                  "Slowed",
                  g === "Critical failure" ? 2 : 1,
                  g === "Success" ? 6 : 60,
                ),
              ],
      };
    case "ignition":
      return attack(
        "fire",
        rank + 1 + (variant === "Melee attack" ? "d6" : "d4"),
        "On a critical hit add " +
          rank +
          (variant === "Melee attack" ? "d6" : "d4") +
          " persistent fire separately.",
      );
    case "telekinetic projectile":
      return attack(
        "bludgeoning",
        rank + 1 + "d6",
        "Use the object’s damage type, bludgeoning, piercing or slashing.",
      );
    case "force barrage": {
      const n = actions * Math.ceil(rank / 2);
      return {
        defense: "None",
        actions,
        damage: n + "d4+" + n,
        type: "force",
        traits: "force",
        hint:
          "Automatically hits. This total sends all " +
          n +
          " shards to one target.",
      };
    }
    case "heal":
      if (variant === "Undead target")
        return save(
          "Fortitude",
          "vitality",
          rank + "d8",
          "Undead targets save against vitality damage.",
        );
      return {
        defense: "None",
        actions,
        traits: "healing, vitality",
        healing: rank + "d8" + (actions === 2 ? "+" + 8 * rank : ""),
        hint: "Touch for one action, 30 feet for two, 30-foot emanation for three.",
      };
    case "soothe":
      return {
        defense: "None",
        actions: 2,
        traits: "healing, mental, emotion",
        healing: rank + "d10+" + 4 * rank,
        hint: "Also grant +2 status to saves against mental effects for one minute.",
      };
    case "shield":
      return {
        defense: "None",
        actions: 1,
        traits: "force",
        hint:
          "+1 circumstance to AC until next turn. Block with Hardness " +
          5 * Math.ceil(rank / 2) +
          ", including magical damage. Blocking ends the spell and starts a 10-minute cooldown.",
      };
    case "gravity weapon":
      return {
        defense: "None",
        actions: 1,
        traits: "focus, ranger",
        hint: "For one minute, the first weapon Strike each round gains +2 status damage per weapon damage die.",
      };
    case "guidance":
      return {
        defense: "None",
        actions: 1,
        traits: "",
        hint: "+1 status to one eligible check before your next turn. Track the target’s one-hour immunity.",
      };
    case "haste":
      return {
        defense: "None",
        actions: 2,
        traits: "manipulate, concentrate",
        hint: "Quickened for one minute. Use the extra action to Strike or Stride.",
      };
    case "heroism":
      return {
        defense: "None",
        actions: 2,
        traits: "mental",
        hint:
          "For 10 minutes, +" +
          Math.floor(rank / 3) +
          " status to attacks, saves, Perception and skills.",
      };
    case "breath of life":
      return {
        defense: "None",
        actions: -1,
        traits: "healing, vitality",
        healing: 5 + Math.floor((rank - 5) / 2) + "d8",
        hint: "A living creature would die. Check the range, cause of death and exceptions.",
      };
  }
}
