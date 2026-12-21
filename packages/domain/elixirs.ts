// Only the named saving throws benefit. Keep the individual doses separate
// so a weaker long-lived bonus can resume when a stronger one expires.
const doses = new Map<
  string,
  { bonus: number; seconds: number; trait?: "poison" | "disease" }
>([
  ["Antidote (lesser)", { bonus: 2, seconds: 21600, trait: "poison" }],
  ["Antiplague (lesser)", { bonus: 2, seconds: 86400, trait: "disease" }],
]);
for (const [i, grade] of [
  "minor",
  "lesser",
  "moderate",
  "greater",
  "major",
  "true",
].entries()) {
  doses.set("Elixir of life (" + grade + ")", {
    bonus: [1, 1, 2, 2, 3, 4][i],
    seconds: 600,
  });
}
export function elixirProtection(label: string) {
  const dose = doses.get(label);
  if (!dose) return;
  const { bonus, seconds, trait } = dose;
  const target = trait
    ? "Fortitude against " + trait
    : "saves against poison and disease";
  const summary = "+" + bonus + " item bonus to " + target;
  return {
    bonus,
    trait,
    summary,
    effect: { label, value: 1, seconds },
    hint:
      "Drink or administer. " +
      summary +
      " for " +
      (seconds === 600 ? "10 minutes" : seconds / 3600 + " hours") +
      ". Check whether you need to draw it first.",
  };
}
