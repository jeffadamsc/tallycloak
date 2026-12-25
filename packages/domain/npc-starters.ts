import {
  classStarters,
  creatureStarters,
  physicalResistance,
  unlimitedArea,
} from "../content/npc-starters.ts";
import {
  buildArt,
  createNpc,
  npcBenchmarks,
  npcSchema,
  type NpcAction,
} from "./npcs.ts";

export const classBuilds = Object.keys(classStarters);
export const creatureBuilds = Object.keys(creatureStarters);

export function starterNpc(build: string, level: number, id: string) {
  const profile = classBuilds.includes(build)
    ? classStarters[build]
    : creatureBuilds.includes(build)
      ? creatureStarters[build]
      : undefined;
  if (!profile) throw Error("Choose a class or creature example.");
  const n = createNpc(profile.role, level, id, build);
  n.art = buildArt(build);
  const values = npcBenchmarks(level);
  for (const key of ["perception", "fortitude", "reflex", "will"] as const) {
    const band = profile[key];
    if (band) n[key] = values.save[band];
  }
  if (profile.hp) n.hp = values.hp[profile.hp];
  if (profile.ac) n.ac = values.ac[profile.ac];
  n.opening = profile.guidance;
  const strike = n.actions[0];
  if (profile.attack) strike.attack = values.attack[profile.attack];
  if (profile.damage) strike.damage = values.damage[profile.damage];
  if (profile.strike) {
    const [name, damageType, range] = profile.strike;
    Object.assign(strike, {
      name,
      damageType,
      effect: "Make a " + (range ? "ranged" : "melee") + " Strike.",
      reach: range ? undefined : 5,
      range,
    });
  }
  if (profile.traits !== undefined) {
    n.traits = profile.traits;
    n.immunities = profile.immunities ?? "";
    n.senses = profile.senses ?? n.senses;
    n.skills = [];
    n.goal = "Protect its territory.";
    n.actions = [strike];
    if (build === "River elemental") n.swimSpeed = 40;
    if (build === "Flying dragon") {
      n.size = "Large";
      n.flySpeed = 40;
      n.actions.push({
        id: "breath",
        name: "Storm breath",
        recharge: 4,
        cost: 2,
        area: true,
        save: "Reflex",
        basic: true,
        damageType: "electricity",
        damage: values.limitedArea,
        dc: values.dc.moderate,
        uses: 1,
        range: 30,
        effect: "Select creatures in a 30-foot cone.",
      });
    }
    if (build === "Cave ooze") {
      n.hp = 2 * values.hp.moderate;
      n.speed = 15;
    }
    if (build === "Biting swarm") {
      n.size = "Large";
      const amount = physicalResistance[level + 1];
      n.resistances = "physical " + amount;
      n.weaknesses = "area " + amount + ", splash " + amount;
      n.actions = [
        {
          id: "bites",
          name: "Swarming bites",
          cost: 1,
          area: true,
          save: "Reflex",
          basic: true,
          damageType: "piercing",
          damage: unlimitedArea[level + 1],
          dc: values.dc.moderate,
          effect: "Select every creature sharing the swarm’s space.",
        },
      ];
    }
  } else {
    // Class abilities are a prompt for the GM. Generic role reactions, spells
    // and feats would otherwise look like abilities granted by the class.
    n.goal = "Defend an ally or objective.";
    const spell: NpcAction = {
      ...n.actions[1],
      name: "Example spell",
      spell: "Example spell",
      traits: "concentrate, manipulate",
      range: 60,
      area: true,
      dc: values.dc.high,
      effect:
        "Example only. Select creatures in a 10-foot burst. Replace with a spell from the chosen tradition.",
    };
    n.actions =
      profile.role === "caster" || build === "Warpriest"
        ? [strike, spell]
        : [strike];
    if (build === "Monk")
      Object.assign(strike, {
        weaponNonlethal: true,
        agile: true,
        traits: "attack, agile, finesse, nonlethal, unarmed",
      });
    if (build === "Barbarian")
      n.actions.push({
        ...strike,
        id: "rage-strike",
        name: "Strike during Rage",
        damage: values.damage.extreme,
      });
    if (build === "Ranger")
      n.skills.push({ name: "Nature", modifier: values.skill.moderate });
    if (["Champion", "Warpriest"].includes(build))
      n.skills.push({ name: "Religion", modifier: values.skill.moderate });
  }
  for (const name of profile.skills) {
    n.skills = n.skills.filter((s) => s.name !== name);
    n.skills.push({ name, modifier: values.skill.high });
  }
  return npcSchema.parse(n);
}
