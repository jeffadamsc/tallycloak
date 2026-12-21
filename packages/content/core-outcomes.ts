import { coreByName } from "./core-spells.ts";
import type { Effect, SpellGuide } from "./spell-guides.ts";
import type { Degree } from "../domain/dice.ts";

// Initial damage against one target. Secondary packets use separate resistances.
const dice: Record<
  string,
  [
    type: string,
    base: number,
    sides: number,
    increase?: number,
    interval?: number,
  ]
> = {
  "arctic rift": ["cold", 12, 8],
  "chilling darkness": ["cold", 5, 6, 2],
  "clinging ice": ["cold", 1, 4],
  "cry of destruction": ["sonic", 1, 8],
  desiccate: ["void", 10, 10],
  "detonate magic": ["force", 8, 6, 0],
  "eclipse burst": ["cold", 8, 10],
  "eradicate undeath": ["vitality", 4, 12],
  "fire ray": ["fire", 2, 6, 2],
  "hurtling stone": ["bludgeoning", 2, 6],
  "impaling spike": ["piercing", 8, 6, 2],
  "localized quake": ["bludgeoning", 4, 6, 2],
  moonbeam: ["fire", 2, 6],
  "noise blast": ["sonic", 2, 10],
  "pummeling rubble": ["bludgeoning", 2, 4, 2],
  "savor the sting": ["mental", 1, 4],
  slither: ["piercing", 3, 6, 0],
  "spirit blast": ["spirit", 16, 6, 2],
  sunburst: ["fire", 8, 10],
  "tempest surge": ["electricity", 1, 12],
  "touch of undeath": ["void", 1, 6],
  "ancestral touch": ["mental", 2, 4],
  "animated assault": ["bludgeoning", 2, 10, 2, 2],
  "brain drain": ["mental", 1, 8],
  "chilling spray": ["cold", 2, 4, 2],
  "crashing wave": ["bludgeoning", 6, 6, 2],
  "drain life": ["void", 3, 4],
  "final sacrifice": ["fire", 6, 6, 2],
  "gale blast": ["bludgeoning", 1, 6],
  "glutton's jaws": ["piercing", 2, 6, 2],
  "grasping grave": ["slashing", 6, 6, 2],
  "grisly growths": ["piercing", 10, 6, 2],
  "haunting hymn": ["sonic", 1, 8, 1, 2],
  "interstellar void": ["cold", 3, 6],
  "lightning storm": ["electricity", 4, 12, 1, 2],
  "noxious vapors": ["poison", 1, 6],
  "puff of poison": ["poison", 1, 4, 1, 2],
  "rouse skeletons": ["slashing", 2, 6, 1, 2],
  "scatter scree": ["bludgeoning", 2, 4],
  "shadow's web": ["void", 14, 4, 2],
  "soul siphon": ["void", 1, 4],
  "spirit song": ["spirit", 14, 6, 2],
  spout: ["bludgeoning", 2, 4],
  "spray of stars": ["fire", 2, 4],
  "sudden blight": ["void", 2, 10],
  "swamp of sloth": ["poison", 1, 6, 1, 2],
  "vomit swarm": ["piercing", 2, 8],
  "whirling flames": ["fire", 5, 6, 3, 2],
};
const e = (label: string, value = 1, seconds = 0): Effect => ({
  label,
  value,
  seconds,
});
type Result = { failed: boolean; crit: boolean; success: boolean };
const conditions: Record<string, (result: Result) => Effect[]> = {
  moonbeam: ({ failed, success }) =>
    failed ? [] : [e("Dazzled", 1, success ? 6 : 60)],
  "dazzling flash": ({ failed, crit, success }) =>
    failed
      ? [e("Blinded", 1, 6), e("Dazzled", 1, crit ? 3600 : 60)]
      : success
        ? [e("Dazzled", 1, 6)]
        : [],
  deafness: ({ failed, crit, success }) =>
    failed || success ? [e("Deafened", 1, crit ? 0 : failed ? 600 : 6)] : [],
  paralyze: ({ failed, crit, success }) =>
    failed ? [e("Paralyzed", 1, crit ? 24 : 6)] : success ? [e("Stunned")] : [],
  "synaptic pulse": ({ failed, crit, success }) =>
    crit
      ? [e("Stunned", 1, 6)]
      : failed || success
        ? [e("Stunned", failed ? 2 : 1)]
        : [],
  "spray of stars": ({ failed, crit, success }) =>
    failed || success ? [e("Dazzled", 1, crit ? 60 : failed ? 18 : 6)] : [],
  synesthesia: ({ failed, crit, success }) =>
    failed || success
      ? [e("Clumsy", 3, success ? 6 : 60), ...(crit ? [e("Stunned", 2)] : [])]
      : [],
  "arctic rift": ({ failed, crit }) =>
    failed
      ? crit
        ? [e("Immobilized"), e("Slowed")]
        : [e("Slowed", 1, 6)]
      : [],
  "evil eye": ({ failed, crit }) =>
    failed ? [e("Sickened", crit ? 2 : 1)] : [],
  "localized quake": ({ failed }) => (failed ? [e("Prone")] : []),
  "eclipse burst": ({ failed, crit }) =>
    failed ? (crit ? [e("Blinded")] : []) : [],
  sunburst: ({ failed, crit }) => (failed ? (crit ? [e("Blinded")] : []) : []),
  "noise blast": ({ failed, crit }) =>
    failed
      ? [e("Deafened", 1, crit ? 60 : 6), ...(crit ? [e("Stunned")] : [])]
      : [],
  slither: ({ failed, crit }) =>
    failed ? [e(crit ? "Restrained" : "Grabbed", 1, 60)] : [],
  "tempest surge": ({ failed }) => (failed ? [e("Clumsy", 2, 6)] : []),
  "aberrant whispers": ({ failed, crit }) =>
    failed ? [crit ? e("Confused", 1, 6) : e("Stupefied", 2, 6)] : [],
  "ancestral touch": ({ failed, crit }) =>
    failed ? [e("Frightened", crit ? 2 : 1)] : [],
  "haunting hymn": ({ failed, crit }) =>
    failed ? (crit ? [e("Deafened", 1, 60)] : []) : [],
  "soul siphon": ({ failed, crit }) =>
    failed ? [e("Drained", crit ? 2 : 1)] : [],
  "vomit swarm": ({ failed }) => (failed ? [e("Sickened")] : []),
};
export function coreOutcome(
  key: string,
  rank: number,
  actions: number,
  variant?: string,
) {
  const x = coreByName.get(key);
  if (!x) return;
  const delta = Math.max(0, rank - (x.rank || 1));
  const g: Partial<SpellGuide> & { hint: string } = {
    hint: x.hint + (x.scope ? " " + x.scope : ""),
    atTable: true,
  };
  const save = [2, 1, 0.5, 0] as const;
  const setDamage = (type: string, formula: string) => {
    g.damage = formula;
    g.type = type;
    g.atTable = false;
    g.reminder = true;
    if (x.defense !== "None" && x.defense !== "AC" && !x.basic)
      g.scaling = save;
  };
  const condition = conditions[key];
  if (condition) {
    g.effects = (grade: Degree) =>
      condition({
        failed: grade === "Failure" || grade === "Critical failure",
        crit: grade === "Critical failure",
        success: grade === "Success",
      });
    g.atTable = false;
    g.reminder = true;
  }
  const entry = dice[key];
  if (entry) {
    const [type, base, sides, step = 1, interval = 1] = entry;
    const count = base + step * Math.floor(delta / interval);
    setDamage(type, count + "d" + sides);
  }
  switch (key) {
    case "cry of destruction":
      if (variant === "Already dealt damage") g.damage = rank + "d12";
      break;
    case "animated assault":
      if (variant === "Sustained damage")
        g.damage = 1 + Math.floor(delta / 2) + "d10";
      break;
    case "chilling darkness":
      g.hint += " Add " + g.damage + " spirit damage against a holy target.";
      break;
    case "eclipse burst":
      g.hint +=
        " Add " + (8 + delta) + "d4 void damage against living targets.";
      break;
    case "sunburst":
      g.scaling = [1, 1, 0.5, 0];
      g.hint += " Add " + g.damage + " vitality damage against undead.";
      break;
    case "slither":
      g.scaling = [2, 1, 0, 0];
      break;
    case "brain drain":
    case "interstellar void":
    case "rouse skeletons":
      g.basic = true;
      break;
    case "force bolt": {
      const n = Math.ceil(rank / 2);
      setDamage("force", n + "d4+" + n);
      break;
    }
    case "heal animal":
    case "heal companion":
      g.healing =
        rank +
        (key === "heal animal" ? "d8" : "d10") +
        (actions === 2 ? "+" + 8 * rank : "");
      g.hint =
        actions === 2
          ? "Heal at up to 30 feet. The two-action bonus is included."
          : "Touch the recipient to heal it.";
      break;
    case "rebuke death":
      g.healing = 3 + delta + "d6";
      g.hint =
        "Heal up to " +
        actions +
        " dying target(s). Do not increase wounded for this recovery.";
      break;
    case "soothing ballad":
      g.healing = rank + "d8";
      break;
    case "hero's defiance":
      g.healing = "6d8+20";
      break;
    case "life link":
      g.healing = (rank >= 9 ? 9 : rank >= 6 ? 6 : rank >= 3 ? 3 : 1) + "d4";
      break;
    case "delay affliction":
      g.healing = 3 + delta + "d8";
      break;
    case "harmonize self":
      g.healing = String(8 * rank);
      break;
    case "lay on hands":
    case "touch of the void":
    case "soothing mist": {
      const voidTouch = key === "touch of the void",
        mist = key === "soothing mist";
      if ((variant === "Undead target") !== voidTouch) {
        setDamage(voidTouch ? "void" : "vitality", rank + (mist ? "d8" : "d6"));
        g.defense = "Fortitude";
        g.basic = true;
        g.hint = mist
          ? "A failed save adds persistent vitality damage."
          : "A failed save gives −2 status to AC for one round.";
        if (!mist)
          g.effects = (grade) =>
            grade.endsWith("ailure")
              ? [
                  {
                    label: x.label,
                    value: 1,
                    seconds: 6,
                    adjustment: { targets: ["AC"], type: "status", amount: -2 },
                  },
                ]
              : [];
      } else {
        g.healing = mist ? rank + "d8" : String(6 * rank);
        g.hint = mist
          ? "Heal the living target and check removable persistent damage."
          : voidTouch
            ? "If healing yourself, gain +2 status to damage rolls for one round."
            : "Another creature also gains +2 status to AC for one round.";
      }
      break;
    }
    case "shadow blast":
      g.defense = variant === "Will" ? "Will" : "Reflex";
      g.hint += " Roll " + (6 + delta) + "d8 of the selected type.";
      break;
    case "aberrant whispers":
      g.hint =
        5 * (actions + Math.floor(delta / 3)) +
        "-foot emanation. Affect enemies for one round. They then gain immunity for one minute.";
      break;
    case "concordant choir":
      setDamage("sonic", rank * (actions === 1 ? 1 : 2) + "d4");
      g.hint =
        actions === 1
          ? "Choose one enemy within 30 feet."
          : actions === 2
            ? "Affect everyone in a 10-foot burst within 30 feet."
            : "Affect everyone in a 30-foot emanation around you.";
      break;
    case "qi blast":
      setDamage("force", actions + 1 + delta * (actions === 1 ? 1 : 2) + "d6");
      g.hint =
        [15, 30, 60][actions - 1] +
        "-foot cone. Push 5 feet on failure or 10 feet on critical failure.";
      break;
    case "tailwind":
      g.hint =
        "Gain +10 feet status to Speed for " +
        (rank >= 2 ? "8 hours." : "1 hour.");
      break;
    case "blood ward":
      g.hint =
        "Choose a creature trait. Gain +" +
        (rank >= 5 ? 2 : 1) +
        " status to AC and saves against it for one minute.";
      break;
    case "live wire":
      g.hint =
        "Roll " +
        Math.ceil(rank / 2) +
        "d4 slashing and the same dice for electricity separately. On a miss, apply only electricity. On a critical miss, apply neither.";
      break;
  }
  if (g.healing) {
    g.atTable = false;
    g.reminder = true;
  }
  return g;
}
