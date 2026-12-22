import { callings, destinies, mythicFeats } from "../content/mythic.ts";
import type { Diff } from "./market.ts";
import type { State } from "./model.ts";
import type { Progress } from "./progression.ts";

// War of Immortals, Alternate Mythic Rules p. 2. The first trial unlocks
// tier zero, then each threshold awards one independent mythic selection.
const thresholds = [1, 3, 5, 7, 9, 11, 14, 17, 20, 23, 27];
export function isMythic(p?: Progress) {
  return !!(p?.origin?.mythic || p?.trials);
}
export function mythicOptions(
  level: number,
  calling?: string,
  destiny?: string,
) {
  return mythicFeats
    .filter(
      ([gate, , requirement]) =>
        level >= gate &&
        (!requirement ||
          requirement === destiny ||
          calling === requirement + "’s Calling"),
    )
    .sort((a, b) => b[0] - a[0])
    .map((x) => x[1]);
}
function options(choices: string[]) {
  const tier = choices.length;
  if (tier === 0) return callings;
  if (tier === 6) return destinies;
  return mythicOptions(2 * tier, choices[0], choices[6]).filter(
    (x) => !choices.includes(x),
  );
}
export function nextTrial(p: Progress) {
  const { count, choices } = p.trials ?? { count: 0, choices: [] };
  const tier = choices.length;
  const goal = thresholds[tier];
  return {
    count,
    tier,
    goal,
    choices,
    options: count + 1 === goal ? options(choices) : [],
  };
}
export function validTrials(p?: Progress) {
  if (p?.origin?.mythic && p.origin.mythicTrials) return false;
  if (!p?.trials) return true;
  const { count, choices } = p.trials;
  return (
    p.origin?.mythicTrials &&
    choices.length === thresholds.filter((x) => x <= count).length &&
    choices.every((x, i) => options(choices.slice(0, i)).includes(x))
  );
}
export function completeTrial(
  s: State,
  choice: string | undefined,
  diff: Diff,
) {
  const p = s.progress;
  if (!p?.origin?.mythicTrials)
    throw Error("This character does not use Mythic Trials.");
  const { count, tier, goal, choices, options } = nextTrial(p);
  if (!goal) throw Error("Mythic tier 10 is the highest tier.");
  if (options.length ? !choice || !options.includes(choice) : choice)
    throw Error("Check the selection for this mythic trial.");
  if (!count) {
    const hero = s.pools.find((x) => x.label === "Hero Points");
    if (s.pools.some((x) => x.label === "Mythic Points"))
      throw Error("Reconcile the existing Mythic Points pool first.");
    s.pools = s.pools.filter((x) => x !== hero);
    s.pools.push({
      label: "Mythic Points",
      current: 3,
      max: 3,
      recovery: "Manual",
    });
    diff("Hero Points", hero?.current, undefined);
    diff("Mythic Points", undefined, 3);
  }
  diff("Mythic trials", count, count + 1);
  if (choice) diff("Mythic tier " + tier, undefined, choice);
  p.trials = {
    count: count + 1,
    choices: choice ? [...choices, choice] : choices,
  };
  return choice ? "Reached mythic tier " + tier : "Completed a mythic trial";
}
