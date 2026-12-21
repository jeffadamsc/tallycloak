// Player Core, pp. 389–395. IDs link to the individual remastered entries.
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
  assists: secondary.split(",").map((x) => x.split("/")),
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
];
const creation = [
  15, 60, 105, 180, 300, 480, 750, 1080, 1500, 2100, 3000, 4200, 6000, 9000,
  13500, 19500, 30000, 45000,
];
export function profile(id: number) {
  const found = rituals.find((x) => x.id === id);
  if (!found) throw Error("Unknown ritual.");
  return found;
}
export const levelBased = [107, 108, 109, 110, 117, 118, 120, 122, 123];
export function recipe(
  id: number,
  rank: number,
  skill: string,
  target: number,
  retry = false,
) {
  const r = profile(id);
  if (rank < r.rank || rank > 10 || !Number.isInteger(rank))
    throw Error("Choose a legal ritual rank.");
  if (!r.skills.includes(skill)) throw Error("Choose a listed primary skill.");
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
