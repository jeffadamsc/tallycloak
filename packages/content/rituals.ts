// Player Core, pp. 389–395 and Player Core 2, pp. 266–271. IDs link to the individual remastered entries.
type Profile = {
  id: number;
  name: string;
  rank: number;
  training: number;
  skills: string[];
  count: number;
  assists: string[][];
  outcomes: string[];
};
const r = (
  id: number,
  name: string,
  rank: number,
  training: number,
  primary: string,
  count: number,
  secondary: string,
  outcomes: string,
): Profile => ({
  id,
  name,
  rank,
  training,
  skills: primary.split("/"),
  count,
  assists: !secondary ? [] : secondary.split(",").map((x) => x.split("/")),
  outcomes: outcomes.split("|"),
});
const all = "Arcana/Nature/Occultism/Religion";
const servitor =
  "The power is offended. Ask about consequences.|No aid arrives.|Negotiate payment for service.|Negotiate at half price.";
export const rituals = [
  r(
    107,
    "Animate Object",
    2,
    2,
    "Arcana",
    1,
    "Crafting",
    "A hostile object attacks.|Object unchanged.|Animate it. Check eligibility for a minion and limits on orders.|Animate it with improved cooperation.",
  ),
  r(
    108,
    "Atone",
    4,
    2,
    "Nature/Religion",
    1,
    "same",
    "Divine rejection. Consult the GM before trying again.|No absolution. For the same offense, halve the next cost and add +4 circumstance to checks.|Restore standing.|Restore standing and receive insight.",
  ),
  r(
    109,
    "Awaken Animal",
    6,
    3,
    "Nature",
    3,
    "Lore,Society,Survival",
    "The awakened beast hates you.|No awakening.|Raise mental modifiers to at least +0. It ceases to be a companion or minion.|The beast is helpful and mental modifiers rise to at least +2.",
  ),
  r(
    110,
    "Binding Circle",
    6,
    3,
    "Arcana/Occultism",
    3,
    "Diplomacy/Intimidation,other",
    "A dangerous visitor escapes the wards.|No visitor.|Make your offer promptly.|Negotiate while the visitor remains bound.",
  ),
  r(
    111,
    "Blight",
    4,
    2,
    "Nature",
    1,
    "Survival",
    "The GM decides how the plants change.|No change.|Halve the harvest.|Spoil the harvest or halve it across a larger area.",
  ),
  r(
    112,
    "Call Spirit",
    5,
    2,
    "Occultism/Religion",
    1,
    "other",
    "Hostile spirits attack.|No contact.|Call the spirit. An unwilling spirit may save.|The spirit is more cooperative.",
  ),
  r(
    113,
    "Collective Memories",
    7,
    3,
    "Occultism",
    2,
    "Performance,Society",
    "Lose awareness for a week. Afterward one skill may be retrained to a related Lore.|No useful legends.|An hour of memories provides leads.|An hour of memories reveals more precise information.",
  ),
  r(
    114,
    "Commune",
    6,
    3,
    "Nature/Occultism/Religion",
    1,
    "same",
    "Stupefied 4 for a week. Early removal is barred.|No answer.|Ask the contacted entity questions.|A more sympathetic and powerful entity answers.",
  ),
  r(
    115,
    "Consecrate",
    2,
    0,
    "Religion",
    2,
    "Crafting,Performance",
    "The deity expresses displeasure.|No consecration.|The area grants a +1 status bonus on checks to worshippers and −1 to anathema creatures.|Choose an extended duration or area.",
  ),
  r(
    116,
    "Control Weather",
    8,
    3,
    "Nature",
    1,
    "Survival",
    "The GM chooses unexpected weather.|The attempt fails.|Change the weather.|Expand the affected area.",
  ),
  r(
    117,
    "Create Undead",
    2,
    2,
    "Arcana/Occultism/Religion",
    1,
    "Religion",
    "A hostile undead creature rises.|No creature rises.|Raise the selected undead. Check minion eligibility and attitude.|Raise the undead with improved cooperation.",
  ),
  r(
    118,
    "Geas",
    3,
    2,
    "Arcana/Occultism/Religion",
    1,
    "Society/Legal Lore",
    "The command rebounds on you as an unwilling target.|No obligation.|Bind the target to the command.|The target also gains +1 status on relevant skill checks.",
  ),
  r(
    119,
    "Planar Displacement",
    7,
    3,
    all,
    2,
    "Planar Lore,Survival",
    "The GM determines a planar mishap.|No transit.|Arrive 1d10 × 25 miles off course.|Arrive at the chosen destination.",
  ),
  r(120, "Planar Servitor", 5, 2, "Religion", 2, "Diplomacy", servitor),
  r(
    121,
    "Plant Growth",
    4,
    2,
    "Nature",
    1,
    "Farming Lore/Survival",
    "The GM decides how the plants change.|No change.|Increase the harvest by one third.|Double the harvest or expand the radius.",
  ),
  r(
    122,
    "Primal Call",
    6,
    3,
    "Nature",
    4,
    "Crafting,Diplomacy,Survival",
    servitor,
  ),
  r(
    123,
    "Resurrect",
    5,
    2,
    "Religion",
    2,
    "Medicine,Society",
    "Ask the GM about a resurrection mishap.|No return.|Return at 1 HP with empty pools and no prepared spells. Apply the rank’s recovery effects.|Return at full HP with prior spells and pools. Gain +1 status to attacks, saves, skills and Perception for a week.",
  ),
  r(
    124,
    "Rune Trap",
    3,
    2,
    all,
    1,
    "Crafting",
    "Backfire in 10 feet. Roll 4d6 force per stored spell rank.|No rune.|Store the hostile spell in the rune.|The rune gains a +2 circumstance benefit.",
  ),
  r(
    125,
    "Wish",
    10,
    4,
    all,
    2,
    "Crafting,Diplomacy",
    "The GM twists the wish.|No result unless the GM grants a partial wish.|The wish has side effects.|The wish works as intended.",
  ),
  r(
    144,
    "Astral Projection",
    5,
    3,
    "Arcana/Occultism",
    2,
    "other,Survival",
    "All casters become doomed 1 and start dying at 0 HP.|No projection.|Send the chosen casters to the Astral Plane. Bodies remain in stasis.|Travel independently. Gain +4 circumstance on the cord’s Fortitude save.",
  ),
  r(
    145,
    "Clone",
    9,
    4,
    "Crafting",
    3,
    "Arcana,Medicine,Occultism",
    "The duplicate houses a malevolent entity.|No clone forms.|On transfer apply clumsy, drained, doomed and enfeebled 2 for a week.|On transfer apply clumsy, drained, doomed and enfeebled 1 for a week.",
  ),
  r(
    146,
    "Fantastic Facade",
    9,
    4,
    "Arcana/Occultism",
    3,
    "Deception,Society/Survival,Stealth",
    "The GM chooses uncontrolled illusions.|No illusion.|Disguise the settlement and its residents.|Disguise the settlement. Spend a day to change the program.",
  ),
  r(
    147,
    "Fortifying Brew",
    5,
    2,
    "Crafting/Nature/Society",
    1,
    "Alcohol Lore/Crafting/Society",
    "Drinkers are sickened 4 for at least 12 hours.|Spoiled batch.|Brew succeeds.|Brew succeeds.",
  ),
  r(
    148,
    "Gathering Call",
    7,
    2,
    "Arcana/Occultism",
    2,
    "other,Society",
    "A hidden extraplanar link replaces the sanctuary.|No link forms.|Any participant can dismiss the link to offer everyone on this plane a return to the sanctuary.|Any participant can dismiss the link to offer everyone on this plane a return to the sanctuary.",
  ),
  r(
    149,
    "Heartbond",
    2,
    2,
    "Nature/Religion",
    2,
    "Diplomacy,Society",
    "For a week, participants are clumsy 2 and stupefied 2 within 30 feet of each other.|No bond.|Once daily spend two actions to sense another participant’s location and conditions.|Gain the daily check and cast Message at will within the bond.",
  ),
  r(
    150,
    "Inveigle",
    2,
    2,
    "Arcana/Occultism/Religion",
    0,
    "",
    "The target turns hostile for the duration.|No influence.|Gain the target’s favor. Check when a new Will save is allowed.|The target takes a −4 status penalty on saves to break free.",
  ),
  r(
    151,
    "Phantasmal Custodians",
    3,
    2,
    "Arcana/Occultism",
    2,
    "other,Diplomacy",
    "Six hostile minions appear.|No servants.|Create three custodians.|Create six custodians.",
  ),
  r(
    152,
    "Reincarnate",
    3,
    2,
    "Nature",
    2,
    "Occultism,Religion",
    "The GM places the soul in an animal. Intelligence becomes −5 and original abilities are lost.|No return.|A new body has 1 HP, no prepared spells and clumsy, drained and enfeebled 2 for one week.|Return in a new body at full HP with prior preparations.",
  ),
  r(
    153,
    "Rest Eternal",
    4,
    2,
    "Religion",
    2,
    "Occultism,Religion",
    "All casters are doomed 1 for one week.|No protection.|Only higher counteract ranks can reach the spirit.|Seal the spirit in the afterlife.",
  ),
  r(
    154,
    "Shadow Double",
    4,
    3,
    "Arcana/Occultism",
    3,
    "Arcana/Nature/Occultism/Religion/Society,Crafting,Deception",
    "A hostile duplicate pursues the casters.|No duplicate.|Create a level 4 minion. Spend one action to issue commands.|Command the minion mentally at a distance for one action.",
  ),
  r(
    155,
    "Teleportation Circle",
    7,
    3,
    "Arcana/Occultism",
    2,
    "Crafting,Survival",
    "The portal leads to an unpredictable location.|The portal stays closed.|Arrive off course by 1% of the distance, capped at 10 miles.|Arrive precisely on target.",
  ),
  r(
    156,
    "Ward Domain",
    6,
    3,
    "Arcana/Nature/Occultism",
    3,
    "Lore,Survival,Thievery",
    "The area turns against your party.|No ward.|Protect the chosen area.|Double the protected area.",
  ),
];
function expandedRecipe(
  r: Profile,
  rank: number,
  skill: string,
  target: number,
  companions: number[],
) {
  const { id } = r;
  const count = id === 149 ? Math.max(2, target) : r.count;
  const limit =
    id === 152
      ? Math.min(20, rank * 2 + 2)
      : [148, 150].includes(id)
        ? 2 * rank
        : 20;
  if (!Number.isInteger(target) || target < -1 || target > limit)
    throw Error("Maximum target level " + limit + ".");
  if (
    companions.length > 5 ||
    companions.some((x) => !Number.isInteger(x) || x < -1 || x > 20)
  )
    throw Error("Choose at most five additional targets with valid levels.");
  const level = Math.max(1, target);
  const outcomes = [...r.outcomes];
  const assists = r.assists.map((list) =>
    list[0] === "other" ? r.skills.filter((x) => x !== skill) : list,
  );
  let hint = "",
    cost = 0,
    hours = 8;
  switch (id) {
    case 144:
      hours = 1;
      cost =
        5 * (level + companions.reduce((sum, n) => sum + Math.max(1, n), 0));
      hint =
        "Each traveler must participate in the casting circle. Supply one gem per traveler.";
      break;
    case 145:
      hours = 56;
      cost = 100 * level;
      hint =
        "Collect samples from a willing living subject present all seven days. The clone must mature before use.";
      break;
    case 146:
      hours = 56;
      cost = rank === 10 ? 100000 : 20000;
      hint =
        "Maximum radius of " +
        (rank === 10 ? 5 : 1) +
        " mile" +
        (rank === 10 ? "s." : ".");
      break;
    case 147:
      hours = 4;
      cost = 25;
      hint =
        "Brew for three hours. Up to ten people drink during the fourth hour. The helper chooses one listed check or a related Lore.";
      for (const i of [2, 3])
        outcomes[i] =
          "Use your primary modifier to counteract each relevant effect with rank 4 Cleanse Affliction, Clear Mind and Sound Body. Each drinker gains " +
          rank * 2 * (i === 3 ? 2 : 1) +
          " temporary HP" +
          (i === 3
            ? " and +2 status on saves against disease and poison"
            : "") +
          " for 12 hours.";
      break;
    case 148:
      hours = 56;
      cost = (rank - 6) * 5000;
      hint =
        "Secret check. Give the GM your modifier. Bind up to " +
        rank +
        " willing participants to this sanctuary.";
      break;
    case 149:
      hours = 1;
      cost = count * (rank >= 6 ? 300 : 20);
      hint = "Each willing participant assists and wears a matching token.";
      if (rank >= 6)
        for (const i of [2, 3])
          outcomes[i] += " Gain permanent telepathy within the bond.";
      break;
    case 150:
      cost = 10 * Math.max(0, target);
      hint =
        "One creature for up to one year. " +
        (rank >= 6
          ? "A physical connection allows casting within 1 mile."
          : "Stay within 10 feet.");
      break;
    case 151:
      cost = rank >= 6 ? 30 : 15;
      hint =
        "Guard a 100 × 100 × 20 foot area for one year." +
        (rank >= 6 ? " Destroyed servants return the next morning." : "");
      break;
    case 152:
      hours = 4;
      cost = level * [25, 40, 75, 125, 200, 300, 600, 600][rank - 3];
      hint =
        "Bring a fragment from the original body. Death within the past " +
        (rank >= 9
          ? "decade"
          : rank >= 8
            ? "year"
            : rank >= 6
              ? "month"
              : "week") +
        ". Determine the new ancestry with the GM.";
      break;
    case 153:
      cost = 25 * level;
      hint = "Anoint the deceased within 20 feet.";
      break;
    case 154:
      cost = 300;
      hint =
        "Secret check. Give the GM your modifier. Bring a personal object. The first helper uses the Recall Knowledge skill for the subject.";
      break;
    case 155:
      cost = rank === 10 ? 10000 : rank === 9 ? 2000 : 500;
      hint =
        "Choose two clear 10-foot circles. " +
        (rank === 10
          ? "Same planet, permanent."
          : rank === 9
            ? "Same planet, one month."
            : "Same plane within 1,000 miles, one day.");
      break;
    case 156:
      cost = 150;
      hint =
        "For one week protect " +
        (rank - 5) +
        " contiguous 100 × 100 foot section(s), up to 50 feet high.";
      break;
    default:
      throw Error("Unknown ritual.");
  }
  return { ...r, rank, assists, cost, count, hours, hint, limit, outcomes };
}
const creation = [
  15, 60, 105, 180, 300, 480, 750, 1080, 1500, 2100, 3000, 4200, 6000, 9000,
  13500, 19500, 30000, 45000,
];
export function profile(id: number) {
  const found = rituals.find((x) => x.id === id);
  if (!found) throw Error("Unknown ritual.");
  return found;
}
export const levelBased = [
  107, 108, 109, 110, 117, 118, 120, 122, 123, 144, 145, 148, 150, 152, 153,
];
export function recipe(
  id: number,
  rank: number,
  skill: string,
  target: number,
  retry = false,
  companions: number[] = [],
) {
  const r = profile(id);
  if (rank < r.rank || rank > 10 || !Number.isInteger(rank))
    throw Error("Choose a legal ritual rank.");
  if (!r.skills.includes(skill)) throw Error("Choose a listed primary skill.");
  if (id >= 144) return expandedRecipe(r, rank, skill, target, companions);
  const creature = [107, 109, 117].includes(id);
  const limit = creature ? 2 * rank - 3 : 2 * rank;
  if (
    levelBased.includes(id) &&
    (target < -1 || target > limit || !Number.isInteger(target))
  )
    throw Error("Maximum target level " + limit + ".");
  if (id === 124 && (!Number.isInteger(target) || target < 1 || target > 10))
    throw Error("Choose a stored spell rank from 1 to 10.");
  const n = Math.max(1, target);
  const cost = creature
    ? creation[Math.max(0, target)] / (id === 109 ? 5 : 1)
    : id === 108
      ? 20 * (rank - 3) * n * (retry ? 0.5 : 1)
      : id === 110 || id === 120
        ? 2 * rank * n
        : id === 115
          ? (rank >= 7 ? 200 : 20) * rank
          : id === 122
            ? rank * n
            : id === 123
              ? [75, 125, 200, 300, 600, 1000][rank - 5] * n
              : id === 124
                ? 5 * target
                : ((
                    {
                      112: 50,
                      113: 300,
                      114: 150,
                      119: 500,
                      125: 100000,
                    } as Record<number, number>
                  )[id] ?? 0);
  const count =
    id === 123
      ? rank === 10
        ? 16
        : rank >= 9
          ? 8
          : rank >= 7
            ? 4
            : 2
      : r.count;
  const assists = r.assists.map((list) =>
    list[0] === "same"
      ? [skill]
      : list[0] === "other"
        ? r.skills.filter((x) => x !== skill)
        : list,
  );
  const hours = id === 112 || id === 124 ? 1 : id === 115 ? 24 : 8;
  const hint =
    id === 108
      ? "The target must assist and share your faith."
      : id === 115
        ? "Both assistants must worship your deity." +
          (rank >= 7 ? " Planar seal applies." : "")
        : id === 123
          ? (rank >= 7
              ? "Each assistant must be at least level " +
                Math.ceil(n / 2) +
                ". "
              : "") +
            (rank === 10
              ? "No time limit."
              : rank >= 9
                ? "Within a century. Name and previous contact required without a body."
                : rank >= 7
                  ? "Within ten years. A fragment suffices."
                  : "Within one year. Bring the intact body.") +
            (rank < 9
              ? " Success imposes clumsy, drained and enfeebled 1 for a week."
              : " No penalties on success.")
          : id === 118
            ? rank < 5
              ? "Willing target only."
              : "An unwilling target can save against Will. Duration up to " +
                (rank >= 9
                  ? "your choice."
                  : rank >= 7
                    ? "one year."
                    : "one week.")
            : id === 124
              ? "Cast the hostile spell separately. It must take up to 3 actions and affect one creature or an area. Use its tradition for the primary skill."
              : id === 117
                ? "Learn a separate version for each kind of undead."
                : id === 116 && rank >= 9
                  ? "Out-of-season weather is possible."
                  : "";
  return { ...r, rank, assists, cost, count, hours, hint, limit };
}
