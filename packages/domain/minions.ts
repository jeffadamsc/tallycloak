import { companions, familiarLoad, sheet } from "./companions.ts";
import type { Diff } from "./market.ts";
import type { Op, State } from "./model.ts";
import { spend } from "./turn.ts";

type Act = Extract<Op, { kind: "minion" }>;
export const specialActions = [
  "Familiar Focus",
  "Restorative Familiar",
  "Recall Familiar",
  "Share Senses",
] as const;
const ability = (s: State, name: string) =>
  !!s.familiar && familiarLoad(s, s.familiar).names.includes(name);

export function focusedRejuvenation(s: State, diff: Diff) {
  const f = s.familiar;
  if (!f || !ability(s, "Focused Rejuvenation")) return;
  const next = Math.min(f.hp + s.build.level, f.max);
  diff(f.name + " · Focused Rejuvenation", f.hp, next);
  f.hp = next;
}

export function minionInfo(s: State, actor: Act["actor"]) {
  const familiar = actor === "familiar";
  const pet =
    !familiar &&
    companions(s).find((p) => !["Custom", "Eidolon"].includes(p.template));
  const data = pet && sheet(s, pet);
  const has = (name: string) => s.progress?.feats.some((f) => f.label === name);
  const construct = pet && pet.template === "Construct";
  const independent = familiar
    ? ability(s, "Independent")
    : construct
      ? has("Advanced Construct Companion")
      : [
          "Mature Animal Companion",
          "Mature Beastmaster Companion",
          "Impressive Mount",
        ].some(has);
  const actions = s.turn?.[actor];
  const canAct =
    !s.turn?.ended &&
    !s.turn?.delayed &&
    (familiar ? s.familiar?.hp : data && data.hp);
  const options: Act["action"][] = [];
  if (canAct && s.turn) {
    if (!actions) options.push("Command");
    if (actions?.left || (!actions && independent)) {
      options.push("Move");
      if (!actions?.support) {
        if (!familiar) options.push("Strike");
        if (actions || familiar) options.push("Other");
        if (actions && !actions.other && !construct && !familiar)
          options.push("Support");
      }
    }
  }
  if (canAct && familiar) {
    for (const key of specialActions) {
      if (
        !ability(s, key) ||
        s.effects.some((e) => e.label === "Used · " + key)
      )
        continue;
      if (
        key === "Familiar Focus" &&
        !s.pools.some((p) => p.recovery === "Refocus" && p.current < p.max)
      )
        continue;
      if (
        !s.turn ||
        key === "Recall Familiar" ||
        key === "Share Senses" ||
        actions?.left === 2
      )
        options.push(key);
    }
  }
  return {
    actions,
    independent,
    options,
    construct,
    name: familiar ? s.familiar?.name : pet && pet.name,
  };
}

export function minionAction(s: State, o: Act, diff: Diff, warnings: string[]) {
  const { actor, action } = o;
  const { actions, options, construct, name } = minionInfo(s, actor);
  if (!options.includes(action))
    throw Error(
      "Unavailable minion action. Check HP, daily uses, commands and remaining actions.",
    );
  const t = s.turn;
  if (action === "Command" && t) {
    spend(
      s,
      {
        kind: "activity",
        label:
          actor === "familiar"
            ? "Command familiar"
            : construct
              ? "Command a Construct"
              : "Command an Animal",
        cost: 1,
      },
      diff,
    );
    t[actor] = { left: 2 };
    diff(name + " actions", 0, 2);
    return "Command " + name;
  }
  if (action === "Share Senses" || action === "Recall Familiar") {
    spend(
      s,
      {
        kind: "activity",
        label: action,
        cost: action === "Share Senses" ? 1 : 3,
      },
      diff,
    );
    if (action === "Share Senses") {
      s.effects.push({ label: action, value: 1, until: s.time + 60 });
      warnings.push(
        "Until dismissed, sense through the familiar instead of your body.",
      );
    } else
      warnings.push("Recall fails if the familiar is more than 1 mile away.");
  } else if (t) {
    const cost =
      action === "Familiar Focus" || action === "Restorative Familiar" ? 2 : 1;
    const left = (actions?.left ?? 1) - cost;
    t.begun = true;
    t[actor] = {
      left,
      ...(action === "Support" || actions?.support ? { support: true } : {}),
      ...(action !== "Move" || actions?.other ? { other: true } : {}),
    };
    diff(name + " · " + action, actions?.left ?? "Independent", left);
  }
  if (action === "Familiar Focus") {
    const pool = s.pools.find(
      (p) => p.recovery === "Refocus" && p.current < p.max,
    )!;
    diff(pool.label, pool.current, pool.current + 1);
    pool.current++;
  }
  if (action === "Restorative Familiar")
    warnings.push("Confirm that the familiar is in your space.");
  if (specialActions.some((k) => k === action)) {
    s.effects.push({
      label: "Used · " + action,
      value: 1,
      until: action === "Share Senses" ? s.time + 600 : null,
    });
    diff(action, "Ready", "Used");
  }
  return name + " · " + action;
}
