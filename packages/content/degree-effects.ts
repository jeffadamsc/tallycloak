import { maneuverNamed, maneuverResult } from "./maneuvers.ts";
import type { Effect, SpellGuide } from "./spell-guides.ts";
import type { Degree } from "../domain/dice.ts";

const e = (label: string, value = 1, seconds = 0): Effect => ({
  label,
  value,
  seconds,
});
const penalty = (
  label: string,
  amount: number,
  seconds: number,
  targets: string[],
  type: "status" | "circumstance" = "status",
): Effect => ({
  ...e(label, 1, seconds),
  adjustment: { type, amount, targets },
});
const focus = ["Perception", "Will"];
type Rows = [
  success: Effect[],
  failure: Effect[],
  critical: Effect[],
  avoid?: Effect[],
];
// Saving throw rows use the final degree, after any defensive upgrades.
// A duration of zero lasts until removed. Shorter triggers are described in the prompt.
function rows(key: string, rank: number, variant: string): Rows | undefined {
  const stunned = e("Stunned"),
    sick = e("Sickened"),
    fear = e("Frightened"),
    fascinated = e("Fascinated", 1, 60),
    brief = e("Fascinated", 1, 6);
  const forbid = (seconds: number) => e("No reactions", 1, seconds);
  const timed = (name: string, a: number, b: number, c = b): Rows => [
    [e(name, 1, a)],
    [e(name, 1, b)],
    [e(name, 1, c)],
  ];
  const failed = (...effects: Effect[]): Rows => [[], effects, effects];
  switch (key) {
    case "appearance of wealth":
    case "captivating adoration":
    case "phantasmal treasure":
      return [[brief], [fascinated], [fascinated]];
    case "charming push":
      return [
        [e("Charming Push", 1, 6)],
        [e("No hostility toward caster", 1, 6)],
        [e("No hostility toward caster", 1, 6), stunned],
      ];
    case "charming touch":
      return failed(e("Charmed", 1, 600));
    case "creative splash": {
      const color = Number(variant[0]);
      const name = ["", "Dazzled", "Enfeebled", "Frightened", "Clumsy"][color];
      return [
        [],
        [e(name, 1, color === 3 ? 0 : 6)],
        [e(name, color === 1 ? 1 : 2, color === 1 ? 60 : color === 3 ? 0 : 6)],
      ];
    }
    case "curse of death":
      return [
        [e("Fatigued", 1, 6)],
        [e("Fatigued", 1, 6)],
        [e("Fatigued", 1, 6)],
      ];
    case "delusional pride":
      return timed("Delusional Pride", 6, 600, 86400);
    case "dominate":
      return [[stunned], [e("Controlled")], [e("Controlled")]];
    case "dreamer's call":
      return [[brief], [brief], [brief]];
    case "earthbind":
      return [[], [e("Grounded", 1, 6)], [e("Grounded", 1, 60)]];
    case "goblin pox":
      return [[sick], [sick], [sick, e("Slowed", 1, 6)]];
    case "mariner's curse":
    case "overstuff":
      return [[sick], [sick], [e("Sickened", 2)]];
    case "mind probe":
      return [[], [e("Mind Probe", 1, 60)], [e("Mind Probe", 1, 60)]];
    case "mind reading":
      return [[], [], [e("Mind Reading", 1, 60)]];
    case "nightmare":
      return [
        [],
        [e("Fatigued")],
        [e("Fatigued"), e("Drained", 2)],
        [e("Nightmare immunity", 1, 604800)],
      ];
    case "outcast's curse":
      return timed("Outcast's Curse", 600, 0);
    case "paranoia":
      return timed("Paranoia", 6, 60);
    case "personal blizzard":
      return failed(e("Concealed", 1, 60));
    case "pied piping":
      return [[fascinated], [fascinated], [e("Controlled", 1, 60)]];
    case "planar tether":
      return timed("Planar Tether", 60, 600, 3600);
    case "possession": {
      const seconds = rank >= 9 ? 600 : 60;
      return [
        [e("Possession", 1, seconds)],
        [e("Possession", 1, seconds)],
        [e("Controlled", 1, seconds)],
      ];
    }
    case "pushing gust":
      return [[], [], [e("Prone")]];
    case "repulsion":
      return [
        [e("Difficult terrain toward caster", 1, 60)],
        [e("Cannot approach caster", 1, 60)],
        [e("Cannot approach caster", 1, 60)],
      ];
    case "ring of truth":
      return timed("Ring of Truth", 600, 600);
    case "aqueous orb":
      return [[], [e("Engulfed", 1, 60)], [e("Engulfed", 2, 60)]];
    case "confusing colors": {
      const seconds = 6 * Number(variant[0]);
      return [
        [],
        [e("Confused", 1, seconds)],
        [e("Stunned", 1, seconds), e("Delayed confusion", 1, seconds)],
      ];
    }
    case "rewrite memory":
      return failed(e("Memory alteration", 1, 300));
    case "subconscious suggestion":
      return [[], [e("Pending suggestion")], [e("Pending suggestion", 2)]];
    case "telepathic demand":
      return [
        [e("Telepathic Demand immunity", 1, 86400)],
        [e("Suggested course", 1, 60)],
        [e("Suggested course", 1, 3600)],
        [e("Telepathic Demand immunity", 1, 2592000)],
      ];
    case "scramble body":
      return [[], [sick], [e("Sickened", 2), e("Slowed")]];
    case "scrying":
      return [
        [e("Scrying immunity", 1, 86400)],
        [e("Scrying", 1, 600)],
        [e("Scrying", 1, 600)],
        [e("Scrying immunity", 1, 604800)],
      ];
    case "shared nightmare":
      return [
        [],
        [e("Confused on first action", 1, 60)],
        [e("Confused", 1, 60)],
      ];
    case "shroud of night":
      return failed(e("Shroud of Night", 1, 60));
    case "spellwrack":
      return [
        [e("Spellwrack", 2, 60)],
        [e("Spellwrack", 2)],
        [e("Spellwrack", 4)],
      ];
    case "touch of obedience":
      return [
        [e("Stupefied", 1, 6)],
        [e("Stupefied", 2, 6)],
        [e("Stupefied", 2, 60)],
      ];
    case "trickster's twin":
      return timed("Trickster's Twin", 60, 60);
    case "veil of dreams": {
      const effect = penalty("Veil of Dreams", -1, 60, [...focus, "Attacks"]);
      return [
        [effect],
        [effect, e("Disrupted concentration", 1, 60)],
        [effect, e("Disrupted concentration", 1, 60)],
      ];
    }
    case "vibrant pattern":
      return failed(e("Blinded", 1, 60));
    case "waking nightmare": {
      const sleep = variant === "Asleep" ? [e("Paralyzed", 1, 6)] : [];
      return [
        [fear],
        [e("Frightened", 2), ...sleep],
        [e("Frightened", 3), ...sleep],
      ];
    }
    case "wave of despair":
      return [[forbid(6)], [forbid(60)], [forbid(60), e("Slowed", 1, 60)]];
    case "wilding word":
      return [
        [e("Wilding Word", 1, 60)],
        [e("Wilding Word", 1, 60)],
        [e("Wilding Word", 2, 60)],
      ];
    case "bestial curse":
      return [
        [e("Clumsy", 1, 6)],
        [e("Clumsy", 1, 3600), e("Silver weakness", 1, 3600)],
        [e("Clumsy"), e("Silver weakness")],
      ];
    case "blanket of stars":
      return [
        [],
        [e("Dazzled", 1, 6)],
        [e("Dazzled", 1, 6), e("Confused", 1, 6)],
      ];
    case "blinding fury":
      return timed("Blinding Fury", 6, 60, 0);
    case "blister":
      return variant === "Burst a blister"
        ? undefined
        : [
            [e("Blisters", 1, 60)],
            [e("Blisters", 2, 60)],
            [e("Blisters", 4, 60)],
          ];
    case "blistering invective":
      return [[], [fear], [e("Frightened", 2)]];
    case "charitable urge":
      return [
        [stunned],
        [e("Charitable Urge", 1, 6)],
        [e("Charitable Urge", 1, 24)],
      ];
    case "chroma leach":
      return [
        [e("Enfeebled", 2, 6)],
        [e("Enfeebled", 2, 60), e("Drained")],
        [e("Enfeebled", 2), e("Drained", 2)],
      ];
    case "claim undead":
      return [
        [stunned, e("Confused", 1, 6)],
        [e("Controlled", 1, 600)],
        [e("Controlled", 1, 600)],
      ];
    case "containment": {
      const field = e("Containment HP", 40 + 15 * (rank - 4), 60);
      return [[e("Containment HP", 10 + 5 * (rank - 4), 60)], [field], [field]];
    }
    case "curse of lost time": {
      const aging = (seconds: number) => [
        e("Clumsy", 1, seconds),
        e("Enfeebled", 1, seconds),
      ];
      return variant === "Object"
        ? undefined
        : [variant === "Construct" ? [] : aging(6), aging(3600), aging(0)];
    }
    case "déjà vu":
      return failed(e("Déjà Vu", 1, 12));
    case "dread secret":
      return [[], [fear], [e("Frightened", 3)]];
    case "dull ambition":
      return timed("Dull Ambition", 3600, 86400, 0);
    case "faerie dust": {
      const first = [forbid(6), penalty("Faerie Dust", -2, 6, focus)];
      return [
        [],
        first,
        [...first, penalty("Lingering Faerie Dust", -1, 60, focus)],
      ];
    }
    case "ghoulish cravings":
      return [[sick], [e("Sickened", 2)], [e("Sickened", 2)]];
    case "horrific visage":
      return rank >= 5
        ? [
            [fear],
            [e("Frightened", 2)],
            [e("Frightened", 3), e("Fleeing", 1, 6)],
          ]
        : [[], [fear], [e("Frightened", 2)]];
    case "jealous hex": {
      const name =
        variant === "Strength"
          ? "Enfeebled"
          : variant === "Dexterity"
            ? "Clumsy"
            : variant === "Constitution"
              ? "Drained"
              : "Stupefied";
      return [[], [e(name, 1, 60)], [e(name, 2, 60)]];
    }
    case "leaden steps": {
      const debuff = (seconds: number, extra = 0) => [
        e("Encumbered", 1, seconds),
        e("Electricity weakness", rank + 1 + extra, seconds),
      ];
      return [debuff(6), debuff(60), debuff(60, 1)];
    }
    case "lifewood cage":
      return failed(e("Caged", 1, 60));
    case "schadenfreude":
      return [
        [penalty("Schadenfreude", -1, 6, focus)],
        [e("Stupefied", 1, 6)],
        [e("Stupefied", 2, 6), stunned],
      ];
    case "seal fate": {
      const x = variant + " weakness",
        n = Math.floor(rank / 2);
      return [[e(x, n, 6)], [e(x, n, 60)], [e(x, n)]];
    }
    case "spiritual epidemic": {
      const pair = (value: number, seconds: number) => [
        e("Stupefied", value, seconds),
        e("Enfeebled", value, seconds),
      ];
      return [
        pair(2, 6),
        [
          ...pair(2, 60),
          ...pair(1, 0).map((x) => ({
            ...x,
            origin: "Spiritual Epidemic · lasting",
          })),
        ],
        [
          ...pair(3, 60),
          ...pair(2, 0).map((x) => ({
            ...x,
            origin: "Spiritual Epidemic · lasting",
          })),
        ],
      ];
    }
    case "strange geometry":
      return failed(e("Strange Geometry", 1, 60));
    case "tempest touch": {
      const slow = (n: number) =>
        penalty("Tempest Touch", n, 6, ["Speed"], "circumstance");
      return [[slow(-5)], [slow(-10)], [slow(-10)]];
    }
    case "thunderburst":
      return [[], [e("Deafened", 1, 60)], [e("Deafened", 1, 3600)]];
    case "touch of death":
      return [
        [stunned, e("Touch of Death immunity", 1, 86400)],
        [e("Stunned", 3), e("Touch of Death · death immunity", 1, 86400)],
        [],
      ];
    case "undeath's blessing":
      return [
        [e("Half Heal and Harm", 1, 6)],
        [e("Undeath's Blessing", rank, 60)],
        [e("Undeath's Blessing", rank, 60)],
      ];
    case "reaper's lantern":
      return failed(
        e(variant === "Undead target" ? "Enfeebled" : "Halved healing", 1, 60),
      );
    case "commanding lash": {
      const immunity = e("Commanding Lash immunity", 1, 3600);
      return [
        [immunity],
        [immunity, e("Commanded", 1, 6)],
        [immunity, e("Commanded", 3, 6)],
        [immunity],
      ];
    }
    case "vampiric maiden":
      return failed(e("Immobilized", 1, 6));
    case "whispers of the void":
      return [[], [e("Drained")], [e("Drained", 2), e("Doomed")]];
    case "you're mine":
      return [
        [stunned],
        rank >= 7 ? [e("Controlled", 1, 6)] : [stunned],
        [e("Controlled", 1, rank >= 7 ? 60 : 6)],
      ];
  }
}
export function degreeEffects(
  key: string,
  rank: number,
  variant = "",
): SpellGuide["effects"] {
  const outcomes = rows(key, rank, variant);
  if (!outcomes) return;
  const [success, failure, critical, avoid = []] = outcomes;
  const lookup: Record<Degree, Effect[]> = {
    "Critical success": avoid,
    Success: success,
    Failure: failure,
    "Critical failure": critical,
  };
  return (grade) => lookup[grade].map((x) => ({ ...x }));
}
// These results change positioning, choices or the next check, without
// necessarily placing a condition on the character.
export function spellResult(
  name: string,
  grade: Degree | undefined,
  variant?: string,
) {
  if (!grade) return;
  const crit = grade === "Critical failure",
    fail = crit || grade === "Failure",
    avoid = grade === "Critical success";
  switch (name.trim().toLowerCase()) {
    case "laughing fit":
      return avoid
        ? "Unaffected. No Sustain needed."
        : crit
          ? "No actions or reactions for 1 round. Then slowed 1 and no reactions while sustained."
          : fail
            ? "Slowed 1 and no reactions while sustained."
            : "No reactions while sustained.";
    case "grease":
      if (variant !== "Enter surface") return;
      if (crit) return "Fall prone and end your turn.";
      if (fail)
        return "Stay still and lose the action, or fall prone and end your turn.";
      return avoid
        ? "Move up to your Speed."
        : "Move up to your Speed through difficult terrain.";
    case "tidal surge":
      return fail
        ? "Move up to 10 feet over land or 20 feet through water."
        : "Avoid forced movement.";
    case "telekinetic maneuver":
      return maneuverResult(maneuverNamed(variant ?? "") ?? "Trip", grade);
    case "gravity well":
      return avoid
        ? "Remain in place."
        : "Move " +
            (crit ? 30 : fail ? 15 : 5) +
            " feet toward the center, stopping at obstacles.";
    case "collective transposition":
      return avoid
        ? "Optionally choose your own destination."
        : fail
          ? "The caster chooses your unoccupied destination within the area."
          : "Stay in your space.";
    case "pushing gust":
      return avoid
        ? "Remain in place."
        : "Push " + (fail ? 10 : 5) + " feet away from the caster.";
    case "aqueous orb":
      return fail
        ? crit
          ? "Engulfed. Hold your breath unless you breathe water. Escape against the spell DC."
          : "Engulfed. Swim with Athletics DC 10 or Escape against the spell DC. Check breath."
        : "Let the orb pass, step aside or ride its leading edge.";
    case "ignite ambition":
      return avoid
        ? "Unaffected. You notice the interference."
        : variant !== "Advances ambitions"
          ? "Apply −1 status to defenses against the trigger."
          : crit
            ? "Follow the suggestion advancing your ambitions."
            : "Apply −" +
              (fail ? 4 : 2) +
              " status to defenses against the trigger.";
    case "rewrite memory":
      return fail
        ? "The caster can Sustain to edit 6 seconds of memory per round for 5 minutes."
        : "No memory changes.";
    case "subconscious suggestion":
      return fail
        ? "On the trigger, follow the suggestion for up to " +
            (crit ? "1 hour." : "1 minute.")
        : "Ignore the suggestion.";
    case "take its course":
      return !fail
        ? "Unwilling target resists."
        : variant?.startsWith("Poison")
          ? "Additional persistent poison recovery check at DC " +
            (variant === "Poison · hinder" ? 20 : 5) +
            ". The caster can trigger damage now."
          : "Roll the next affliction save now with " +
            (variant === "Affliction · hinder" ? "−2" : "+2") +
            " status.";
    case "mind reading":
      return avoid
        ? "The target reads a surface thought from the caster."
        : fail
          ? crit
            ? "Compare Intelligence and read surface thoughts again on Sustain."
            : "Compare Intelligence and read a surface thought."
          : "Compare Intelligence modifiers only.";
    case "mind probe":
      return !fail
        ? "The probe fails."
        : "The target can roll Deception against the spell DC on each new question" +
            (crit ? " at −4 circumstance." : ".");
    case "commanding lash":
      return !fail
        ? "No command takes effect."
        : crit
          ? "Obey for the entire next turn."
          : "Use the first action of your next turn to obey.";
    case "earthbind":
      return avoid
        ? "Unaffected."
        : "Descend safely up to 120 feet." +
            (fail ? " Grounded applies only upon landing." : "");
    case "hand of the apprentice":
      return avoid
        ? "Double weapon damage and apply critical specialization."
        : grade === "Success"
          ? "Apply the selected weapon’s damage."
          : "The weapon misses.";
    case "overstuff":
      return grade === "Success"
        ? "Spend an action to end Sickened automatically."
        : undefined;
    case "dominate":
      return !fail
        ? undefined
        : crit
          ? "Save again if ordered to act against your nature."
          : "Attempt another Will save at the end of each turn.";
    case "charming push":
      return grade === "Success"
        ? "Apply −1 circumstance to attacks and damage against the caster."
        : undefined;
    case "wilding word":
      return avoid
        ? undefined
        : "Against the caster, apply −2 status to hostile attacks and skill checks." +
            (fail
              ? " Become sickened " +
                (crit ? 2 : 1) +
                " each time you damage the caster."
              : "");
    case "touch of death":
      if (crit) return "Death effect. Check immunities before resolving death.";
      break;
  }
}
