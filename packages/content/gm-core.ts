import type { SpellGuide, Effect } from "./spell-guides.ts";
import type { Degree } from "../domain/dice.ts";
// GM Core vehicle stat blocks. A missing speed depends on a pilot or pulling creature.
type Transport = {
  id: number;
  level: number;
  speed?: number;
  ac: number;
  hp: number;
  hardness: number;
  collision: number;
  damage: string;
  piloting: Record<string, number>;
  natureMax?: number;
};
// prettier-ignore
export const vehicles=new Map<string,Transport>([
["Airship",{"id":57,"level":12,"ac":28,"hp":210,"hardness":20,"damage":"9d10","collision":30,"speed":50,"piloting":{"Arcana":32,"Crafting":32,"Nature":32,"Piloting Lore":30}}],
["Bathysphere",{"id":73,"level":5,"ac":18,"hp":80,"hardness":10,"damage":"2d10","collision":20,"speed":20,"piloting":{"Crafting":22,"Engineering Lore":20,"Piloting Lore":20}}],
["Carriage",{"id":63,"level":2,"ac":13,"hp":40,"hardness":5,"damage":"2d8","collision":16,"piloting":{"Driving Lore":16,"Nature":18},"natureMax":26}],
["Cart",{"id":64,"level":0,"ac":10,"hp":14,"hardness":4,"damage":"1d10","collision":14,"piloting":{"Driving Lore":14,"Nature":16},"natureMax":24}],
["Chariot, Heavy",{"id":65,"level":3,"ac":14,"hp":40,"hardness":5,"damage":"2d10","collision":18,"piloting":{"Driving Lore":18,"Nature":20},"natureMax":28}],
["Chariot, Light",{"id":66,"level":0,"ac":10,"hp":14,"hardness":5,"damage":"1d12","collision":14,"piloting":{"Driving Lore":14,"Nature":16},"natureMax":24}],
["Cutter",{"id":74,"level":6,"ac":19,"hp":100,"hardness":10,"damage":"4d10","collision":22,"speed":30,"piloting":{"Nature":24,"Sailing Lore":22}}],
["Galley",{"id":75,"level":10,"ac":25,"hp":170,"hardness":15,"damage":"7d10","collision":27,"speed":30,"piloting":{"Sailing Lore":27,"Diplomacy":29,"Intimidation":29}}],
["Glider",{"id":58,"level":0,"ac":10,"hp":16,"hardness":0,"damage":"2d4","collision":14,"speed":25,"piloting":{"Piloting Lore":14,"Nature":16}}],
["Hot Air Balloon",{"id":59,"level":2,"ac":13,"hp":40,"hardness":0,"damage":"2d8","collision":16,"speed":20,"piloting":{"Piloting Lore":16,"Nature":18}}],
["Longship",{"id":76,"level":8,"ac":21,"hp":140,"hardness":15,"damage":"6d10","collision":24,"speed":40,"piloting":{"Sailing Lore":26,"Diplomacy":28,"Intimidation":28}}],
["Raft",{"id":77,"level":-1,"ac":10,"hp":16,"hardness":1,"damage":"1d4","collision":14,"speed":10,"piloting":{"Athletics":14,"Sailing Lore":12}}],
["Rowboat",{"id":78,"level":0,"ac":10,"hp":16,"hardness":5,"damage":"2d4","collision":14,"speed":20,"piloting":{"Athletics":16,"Sailing Lore":14}}],
["Sailing Ship",{"id":79,"level":9,"ac":23,"hp":150,"hardness":15,"damage":"6d10","collision":26,"speed":40,"piloting":{"Sailing Lore":26,"Diplomacy":28,"Intimidation":28}}],
["Sky Chariot, Heavy",{"id":62,"level":13,"ac":29,"hp":230,"hardness":20,"damage":"9d10","collision":31,"piloting":{"Arcana":33,"Nature":33,"Piloting Lore":31},"natureMax":41}],
["Sky Chariot, Light",{"id":60,"level":7,"ac":20,"hp":80,"hardness":15,"damage":"5d10","collision":23,"piloting":{"Arcana":25,"Nature":25,"Piloting Lore":23},"natureMax":33}],
["Sky Chariot, Medium",{"id":61,"level":10,"ac":25,"hp":160,"hardness":15,"damage":"7d10","collision":27,"piloting":{"Arcana":29,"Nature":29,"Piloting Lore":27},"natureMax":37}],
["Sled",{"id":67,"level":0,"ac":10,"hp":14,"hardness":5,"damage":"1d12","collision":14,"piloting":{"Driving Lore":14,"Nature":16},"natureMax":24}],
["Sleigh",{"id":68,"level":1,"ac":11,"hp":18,"hardness":5,"damage":"2d6","collision":15,"piloting":{"Driving Lore":15,"Nature":17},"natureMax":25}],
["Steam Giant",{"id":69,"level":14,"ac":33,"hp":200,"hardness":20,"damage":"10d10","collision":29,"speed":20,"piloting":{"Driving Lore":32,"Crafting":34}}],
["Strider",{"id":70,"level":7,"ac":24,"hp":120,"hardness":10,"damage":"3d10","collision":24,"speed":30,"piloting":{"Arcana":25,"Crafting":25,"Engineering Lore":23,"Piloting Lore":23}}],
["Velocipede",{"id":71,"level":1,"ac":11,"hp":15,"hardness":5,"damage":"1d8","collision":15,"piloting":{"Athletics":15,"Piloting Lore":17}}],
["Wagon",{"id":72,"level":1,"ac":11,"hp":18,"hardness":5,"damage":"2d6","collision":15,"piloting":{"Driving Lore":15,"Nature":17},"natureMax":25}]
])
type Hazard = Pick<
  SpellGuide,
  "hint" | "defense" | "traits" | "damage" | "type" | "basic"
> & { level: number; id: number; dc?: number; disable?: string };
// The initial effect is separate from the hazard's initiative and repeated routines.
// prettier-ignore
export const traps=new Map<string,Hazard>([
["Armageddon Orb",{"level":23,"id":465,"traits":"rare, magical, trap, death, divine, fire","defense":"Reflex","dc":46,"damage":"10d6","type":"fire","basic":true,"hint":"Check fire immunity. Anyone reduced to 0 HP by the blast dies.","disable":"Thievery legendary DC 48"}],
["Bloodthirsty Urge",{"level":10,"id":466,"traits":"haunt, death, emotion, fear, illusion, mental, occult","defense":"Will","dc":29,"hint":"On success Strike yourself for an automatic hit. On failure it critically hits. On critical failure resolve the additional Fortitude save before applying consequences.","disable":"Religion master DC 29 · Diplomacy expert DC 31"}],
["Bottomless Pit",{"level":9,"id":467,"traits":"magical, mechanical, trap","defense":"None","hint":"Grab an Edge at DC 26 now or again every round. Climb DC 26.","disable":"Thievery trained DC 28"}],
["Confounding Betrayal",{"level":8,"id":487,"traits":"complex, haunt, illusion, occult","defense":"Will","dc":30,"hint":"Initial illusion. For the haunt’s routine use Will DC 26 instead. Check confusion and immunity separately.","disable":"Deception expert DC 28 · Occultism trained DC 28"}],
["Dance of Death",{"level":16,"id":488,"traits":"complex, haunt, auditory, incapacitation, mental, occult","defense":"Will","dc":41,"hint":"Initial dance. Check actions lost, reactions and off-guard. On subsequent rounds use Will DC 37.","disable":"Intimidation expert DC 42 · Performance master DC 40 · Religion master DC 42"}],
["Drowning Pit",{"level":3,"id":489,"traits":"complex, mechanical, trap","defense":"None","hint":"Try Grab an Edge. Otherwise use Fall with the water adjustment, normally 12 bludgeoning. Track breath and water level.","disable":"Thievery trained DC 18 · Thievery trained DC 22 · Athletics DC 22"}],
["Electric Latch Rune",{"level":3,"id":468,"traits":"electricity, magical, trap, arcane","defense":"Reflex","dc":22,"damage":"3d12","type":"electricity","basic":true,"hint":"Resolve the shock on the creature that triggered the latch.","disable":"Thievery expert DC 20"}],
["Eternal Flame",{"level":7,"id":490,"traits":"complex, haunt, mental","defense":"Will","dc":25,"hint":"Initial memory. Critical failure also gives off-guard within the area. The later fire uses a separate basic Will save at DC 23 for 4d6 fire.","disable":"Diplomacy expert DC 27 · Religion trained DC 30"}],
["Fireball Rune",{"level":5,"id":469,"traits":"fire, magical, trap, arcane","defense":"Reflex","dc":22,"damage":"6d6","type":"fire","basic":true,"hint":"Resolve the rank 3 fireball separately for each creature.","disable":"Thievery expert DC 22"}],
["Flensing Blades",{"level":12,"id":491,"traits":"complex, haunt","defense":"Reflex","dc":33,"damage":"2d10+10","type":"slashing","hint":"Damage on failure includes 1d10 persistent bleed. On critical failure also increase wounded by 1.","disable":"Thievery master DC 35 · Religion expert DC 38"}],
["Ghostly Choir",{"level":6,"id":470,"traits":"haunt, auditory, emotion, fear, mental, occult","defense":"Will","dc":24,"damage":"4d8+18","type":"mental","hint":"The song affects living listeners. Resolve fear and, on critical failure, one round of fleeing.","disable":"Performance trained DC 28 · Religion trained DC 28"}],
["Hallucination Powder Trap",{"level":6,"id":471,"traits":"magical, trap, mental, poison","defense":"Will","dc":24,"hint":"Failure also penalizes Perception and saves against mental effects by 2 for 1d4 hours. Double the penalty on critical failure.","disable":"Thievery expert DC 26"}],
["Hammer Of Forbiddance",{"level":11,"id":472,"traits":"magical, mechanical, trap, divine","defense":"AC","damage":"6d8+20","type":"bludgeoning","hint":"Hammer +28. On hit resolve knockback and Will DC 30 against entry restrictions. On a critical hit the save fails.","disable":"Thievery expert DC 28"}],
["Hampering Web",{"level":1,"id":473,"traits":"environmental","defense":"Reflex","dc":20,"hint":"Failure gives −10 feet circumstance to all Speeds until Escape DC 20. On critical failure sickened cannot decrease until you Escape.","disable":"Survival trained DC 17"}],
["Hidden Pit",{"level":0,"id":474,"traits":"mechanical, trap","defense":"None","hint":"Try Grab an Edge. Otherwise enter Fall for the pit depth, normally 10 bludgeoning.","disable":"Thievery DC 12"}],
["Pharaoh's Ward",{"level":7,"id":475,"traits":"magical, trap, curse, divine","defense":"Will","dc":23,"hint":"Failure curses you with −2 status to Fortitude and halves healing until the curse ends.","disable":"Thievery master DC 27"}],
["Planar Rift",{"level":13,"id":476,"traits":"magical, trap, occult, teleportation","defense":"Reflex","dc":33,"hint":"Check forced planar travel with the GM if your save fails.","disable":"Thievery master DC 33"}],
["Poisoned Dart Gallery",{"level":8,"id":492,"traits":"complex, mechanical, trap","defense":"AC","damage":"3d4","type":"piercing","hint":"Dart +21. On exposure check flesset poison, Fortitude DC 22, in one-round stages.","disable":"Thievery expert DC 21"}],
["Poisoned Lock",{"level":1,"id":477,"traits":"mechanical, trap","defense":"AC","damage":"1","type":"piercing","hint":"Spine +13. On exposure check cladis poison, Fortitude DC 19, in hourly stages.","disable":"Thievery trained DC 17"}],
["Poisonous Mold",{"level":2,"id":478,"traits":"environmental, fungus, poison","defense":"Fortitude","dc":18,"damage":"2d6+6","type":"poison","basic":true,"hint":"Check immunity to inhaled spores before taking poison damage.","disable":"Survival trained DC 18"}],
["Polymorph Trap",{"level":12,"id":479,"traits":"magical, trap, primal","defense":"Will","dc":32,"hint":"Apply the appropriate cursed metamorphosis result and check the new form with your GM.","disable":"Thievery master DC 32"}],
["Quicksand",{"level":3,"id":493,"traits":"complex, environmental","defense":"None","hint":"Use Swim or pull someone clear with Athletics DC 20. Track depth and breath if submerged.","disable":"Survival trained DC 18"}],
["Scythe Blades",{"level":4,"id":480,"traits":"mechanical, trap","defense":"AC","damage":"2d12+4","type":"slashing","hint":"Scythe +17. Add deadly d12 separately on a critical hit.","disable":"Thievery trained DC 21"}],
["Slamming Door",{"level":1,"id":481,"traits":"mechanical, trap","defense":"Reflex","dc":17,"damage":"3d8","type":"bludgeoning","hint":"Any success avoids damage. Choose the exit direction on a critical success. Lifting the door needs Athletics DC 25.","disable":"Thievery trained DC 15"}],
["Snowfall",{"level":0,"id":482,"traits":"environmental","defense":"Reflex","dc":18,"damage":"2d6+3","type":"bludgeoning","basic":true,"hint":"Resolve the falling snow for the triggering creature.","disable":"Survival trained DC 19"}],
["Spear Launcher",{"level":2,"id":483,"traits":"mechanical, trap","defense":"AC","damage":"2d6+6","type":"piercing","hint":"Spear +14. Compare the attack total to your AC.","disable":"Thievery trained DC 18"}],
["Spectral Reflection",{"level":5,"id":484,"traits":"haunt","defense":"AC","damage":"4d8+9","type":"void","hint":"Shadow barbs +19. Check Fortitude DC 22 for the additional vitality effect.","disable":"Religion trained DC 23 · Thievery trained DC 23"}],
["Spinning Blade Pillar",{"level":4,"id":494,"traits":"complex, mechanical, trap","defense":"AC","damage":"2d10+5","type":"slashing","hint":"Blade +12. Resolve each attack separately along the pillar’s path.","disable":"Thievery trained DC 21 · Thievery expert DC 19"}],
["Summoning Rune",{"level":1,"id":495,"traits":"complex, magical, trap, arcane","defense":"None","hint":"The summoned creature rolls initiative and remains for 2d6 rounds. Enter its individual attacks separately.","disable":"Thievery trained DC 17"}],
["Titanic Flytrap",{"level":4,"id":485,"traits":"environmental","defense":"AC","hint":"Jaws +17. Escape DC 21. Check the toxin with Fortitude DC 21 and resolve acid separately while held.","disable":"Survival trained DC 22"}],
["Vorpal Executioner",{"level":19,"id":486,"traits":"mechanical, trap","defense":"AC","damage":"6d12+25","type":"slashing","hint":"Saw +40. On critical hit add deadly d12 and make the Fortitude DC 39 save against decapitation.","disable":"Thievery expert DC 41"}],
["Wheel of Misery",{"level":6,"id":496,"traits":"complex, magical, mechanical, trap","defense":"None","hint":"Enter the indicated rank 3 arcane spell with DC 24 or attack +14. In order from 1 to 6 use Sleep, Paralyze, Lightning Bolt, Blindness, Caustic Blast or Enfeeble.","disable":"Thievery expert DC 26 · Thievery master DC 22"}]
])
const lookup = new Map([...traps].map(([name, h]) => [name.toLowerCase(), h]));
export function hazardGuide(
  name: string,
): (SpellGuide & { level: number; dc?: number }) | undefined {
  const key = name.trim().toLowerCase().replaceAll("’", "'");
  const h = lookup.get(key);
  if (!h) return;
  const g: SpellGuide & { level: number; dc?: number } = {
    ...h,
    actions: 0,
    source: "https://2e.aonprd.com/Hazards.aspx?ID=" + h.id,
    atTable: !h.damage,
    reminder: true,
  };
  const adverse = (d: Degree) => d === "Critical failure" || d === "Failure";
  const effect = (label: string, value = 1, seconds = 0): Effect => ({
    label,
    value,
    seconds,
  });
  if (key === "ghostly choir" || key === "eternal flame") {
    const song = key === "ghostly choir";
    if (song) g.scaling = [2, 1, 0.5, 0];
    g.effects = (d) =>
      d === "Critical success"
        ? []
        : [
            effect(
              song ? "Frightened" : "Sickened",
              d === "Critical failure" ? 3 : d === "Failure" ? 2 : 1,
            ),
            ...(song && d === "Critical failure"
              ? [effect("Fleeing", 1, 6)]
              : []),
          ];
  } else if (key === "slamming door") g.scaling = [1, 1, 0, 0];
  else if (key === "flensing blades") g.scaling = [2, 1, 0, 0];
  else if (key === "hallucination powder trap")
    g.effects = (d) => (adverse(d) ? [effect("Confused", 1, 6)] : []);
  else if (key === "bloodthirsty urge")
    g.effects = (d) =>
      d === "Success"
        ? [effect("Frightened")]
        : d === "Failure"
          ? [effect("Frightened", 2)]
          : [];
  else if (key === "titanic flytrap")
    g.effects = (d) => (adverse(d) ? [] : [effect("Grabbed")]);
  else if (key === "hampering web")
    g.effects = (d) => (d === "Critical failure" ? [effect("Sickened")] : []);
  return g;
}
