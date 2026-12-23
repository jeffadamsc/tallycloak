import { ranks } from "../content/creation.ts";
import { grantSpellChoice } from "../content/spells.ts";
import type { Diff } from "./market.ts";
import type { GMGrant, Op, Spell, State } from "./model.ts";

// Keep grants out of the builder's repertoire and slot calculations. Cast
// indices for the character's ordinary spells are unchanged.
export type PlaySpell = Spell & { gm?: GMGrant };
export function playSpells(s: State): PlaySpell[] {
  if (!s.gmGrants?.length) return s.spells;
  const list: PlaySpell[] = [...s.spells];
  for (const gm of s.gmGrants)
    if (gm.type === "Spell")
      list.push({
        label: gm.label,
        rank: gm.rank,
        attribute: gm.attribute,
        cost: null,
        source: "GM granted",
        grant: "GM",
        spent: grantDepleted(gm),
        gm,
      });
  return list;
}

export function grantDepleted(g: GMGrant) {
  return !!g.perRest && g.spent === g.perRest;
}

export function grantUses(g: GMGrant) {
  return g.perRest
    ? g.perRest -
        (g.spent ?? 0) +
        "/" +
        g.perRest +
        " left · resets on Long Rest"
    : g.type === "Spell"
      ? "At will"
      : "No use limit";
}

export function describeGrant(g: GMGrant) {
  return [
    g.type,
    g.type === "Spell" && (g.rank ? "Rank " + g.rank : "Cantrip"),
    g.type === "Spell" && g.attribute,
    g.type === "Skill" && ranks[g.rank],
    (g.perRest || g.type === "Spell") && grantUses(g),
  ]
    .filter(Boolean)
    .join(" · ");
}

export function spendGrant(g: GMGrant, diff: Diff) {
  if (!g.perRest) return;
  const left = g.perRest - (g.spent ?? 0);
  if (!left) throw Error(g.label + " has no uses left until a long rest.");
  diff(g.label + " uses", left, left - 1);
  g.spent = (g.spent ?? 0) + 1;
}

export function recoverGrants(s: State, diff: Diff) {
  for (const g of s.gmGrants ?? []) {
    if (!g.perRest || !g.spent) continue;
    diff(g.label + " uses", g.perRest - g.spent, g.perRest);
    delete g.spent;
  }
}

export function changeGrant(
  s: State,
  op: Extract<Op, { kind: "gmGrant" | "useGMGrant" | "removeGMGrant" }>,
  diff: Diff,
) {
  const list = (s.gmGrants ??= []);
  const index = op.index ?? list.length;
  const prior = list[index];
  if (op.index !== undefined && !prior) throw Error("Choose a GM grant.");
  if (op.kind === "useGMGrant") {
    if (prior.type === "Spell") throw Error("Cast this spell to spend a use.");
    spendGrant(prior, diff);
    diff("GM granted", undefined, prior.label);
    return "Used " + prior.label;
  }
  const next = op.kind === "gmGrant" ? op.data : undefined;
  if (next) {
    if (next.type === "Spell") {
      const known = grantSpellChoice(next.label);
      if (known && (known.rank > next.rank || (!known.rank && next.rank)))
        throw Error(
          "Check the minimum spell rank. Choose Cantrip for a cantrip.",
        );
    }
    if (prior?.spent && next.perRest)
      next.spent = Math.min(prior.spent, next.perRest);
    list[index] = next;
  } else {
    list.splice(index, 1);
    if (!list.length) delete s.gmGrants;
  }
  diff("GM granted", prior?.label, next?.label);
  diff(
    "Grant details",
    prior && describeGrant(prior),
    next && describeGrant(next),
  );
  diff("Grant notes", prior?.notes, next?.notes);
  diff("Source link", prior?.url, next?.url);
  return (
    (next ? (prior ? "Edited" : "Added") : "Removed") +
    " GM grant · " +
    (next ?? prior).label
  );
}

export const grantedFeats = (s: State) =>
  s.gmGrants
    ?.filter((g) => g.type === "Feat" && !g.perRest)
    .map((g) => g.label) ?? [];

export function grantedSkillRank(s: State, skill: string) {
  const g = s.gmGrants?.find(
    (g) => g.type === "Skill" && g.label === skill && !g.perRest,
  );
  return g?.type === "Skill" ? g.rank : 0;
}

export const grantedSkills = (s: State) =>
  s.gmGrants
    ?.filter((g) => g.type === "Skill" && !g.perRest)
    .map((g) => g.label) ?? [];
