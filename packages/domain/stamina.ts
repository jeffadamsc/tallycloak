import { active, staminaLimits, currentMaxHP } from "./health.ts";
import { canRecover, wake, wounded, recoveryInfo } from "./knockout.ts";
import type { Op, State } from "./model.ts";
import type { Diff } from "./market.ts";
import { spend } from "./turn.ts";
export { staminaLimits };
export const wordsBonus = [0, 0, 5, 15, 25];
export const wordsDC = [0, 15, 20, 30, 40];
type Limits = ReturnType<typeof staminaLimits>;
function set(s: State, delta: number, diff: Diff) {
  const t = s.stamina!;
  const next = Math.max(0, Math.min(staminaLimits(s).max, t.current + delta));
  diff("Stamina", t.current, next);
  t.current = next;
}
export function refreshStamina(s: State, diff: Diff) {
  const t = s.stamina;
  if (!t) return;
  const caps = staminaLimits(s);
  set(s, caps.max, diff);
  if (!t.unlimited) {
    diff("Resolve", t.resolve, caps.resolve);
    t.resolve = caps.resolve;
  }
  delete t.immune;
}
export function adjustStamina(
  s: State,
  was: Limits,
  diff: Diff,
  gain: boolean,
) {
  const t = s.stamina!;
  const now = staminaLimits(s);
  if (now.max !== was.max) {
    diff("Maximum Stamina", was.max, now.max);
    set(s, gain && s.hp ? now.max - was.max : 0, diff);
  }
  if (!t.unlimited && now.resolve !== was.resolve) {
    const next = Math.max(0, t.resolve + now.resolve - was.resolve);
    diff("Resolve", t.resolve, next);
    t.resolve = next;
  }
}
export function wakeFromResolve(s: State, diff: Diff) {
  if (!s.stamina?.wake) return;
  delete s.stamina.wake;
  if (canRecover(s)) {
    diff("HP", 0, 1);
    s.hp = 1;
    wake(s, diff);
  }
}
export function staminaAction(
  s: State,
  o: Extract<Op, { kind: "stamina" | "staminaRules" }>,
  diff: Diff,
  advance: (n: number) => void,
) {
  const t = s.stamina;
  const { max, resolve } = staminaLimits(s);
  if (o.kind === "staminaRules") {
    if (
      !s.progress ||
      ![6, 8, 10, 12].includes(s.progress.hpPerLevel) ||
      s.build.maxHP <= max
    )
      throw Error("Confirm class HP, attributes and level in Build first.");
    if (s.turn || !s.hp)
      throw Error("Change Stamina rules outside encounters while conscious.");
    if (o.enabled === !!t) throw Error("These rules are already selected.");
    const before = s.hp;
    if (t) {
      if (!t.unlimited && t.resolve < resolve)
        throw Error("Restore spent Resolve before disabling Stamina.");
      s.hp += t.current;
      delete s.stamina;
    } else {
      const unlimited = !!o.unlimited;
      s.stamina = {
        current: 0,
        resolve: unlimited ? 0 : resolve,
        unlimited,
        stabilize: !!o.stabilize && !unlimited,
      };
      const cap = currentMaxHP(s);
      if (!cap) throw Error("Resolve the reduced maximum HP first.");
      s.hp = Math.min(s.hp, cap);
      s.stamina.current = Math.min(max, before - s.hp);
    }
    diff("HP", before, s.hp);
    diff("Stamina", t?.current, s.stamina?.current);
    diff("Resolve", t?.resolve, s.stamina?.resolve);
    diff(
      "Stamina rules",
      t ? "On" : "Off",
      t
        ? "Off"
        : o.unlimited
          ? "No-limit"
          : s.stamina?.stabilize
            ? "With Stabilize"
            : "Standard",
    );
    return "Stamina rules";
  }
  if (!t) throw Error("Enable Stamina in Build first.");
  const action = o.action;
  function pay() {
    if (!t || t.unlimited) return;
    if (!t.resolve) throw Error("No Resolve Points left.");
    diff("Resolve", t.resolve, t.resolve - 1);
    t.resolve--;
  }
  if (action === "Stabilize") {
    const { dying, threshold } = recoveryInfo(s);
    if (
      !t.stabilize ||
      !dying ||
      s.hp ||
      dying >= threshold ||
      !s.turn ||
      s.turn.begun ||
      s.turn.ended ||
      !active(s, "Unconscious")
    )
      throw Error(
        "Resolve stabilization requires a dying character at the start of their turn.",
      );
    pay();
    s.effects = s.effects.filter((e) => e.label.toLowerCase() !== "dying");
    wounded(s, diff);
    t.wake = true;
    diff("Dying", dying, "Stable · wake at next turn if still stable");
    return action;
  }
  if (action === "Steel Your Resolve") {
    if (t.unlimited || !s.progress?.feats.some((f) => f.label === action))
      throw Error("Requires the feat and limited Resolve.");
    if (t.current >= max) throw Error("Stamina is full.");
    spend(s, { kind: "activity", label: action, cost: 1 }, diff);
    pay();
    set(s, Math.floor(max / 2), diff);
    return action;
  }
  const rally = action === "Receive Rally",
    words = action === "Receive Encouraging Words";
  if (!words && s.turn)
    throw Error("End the encounter before this exploration activity.");
  if (words && t.immune)
    throw Error("Already immune until a breather or a night’s rest.");
  if (words || rally) {
    const grade = o.grade;
    if (!grade) throw Error("Enter the ally’s check result.");
    diff(action, undefined, grade);
    if (words) t.immune = true;
    if (grade === "Critical failure") {
      if (!o.amount || o.amount > 8)
        throw Error("Enter the 1d8 mental damage total.");
      set(s, -o.amount, diff);
    } else if (grade !== "Failure") {
      if (words) {
        const extra = wordsBonus[o.tier ?? 1],
          dice = grade === "Success" ? 1 : 2;
        if (!o.amount || o.amount < dice + extra || o.amount > 8 * dice + extra)
          throw Error("Check the recovery dice total.");
        set(s, o.amount, diff);
      } else {
        pay();
        set(s, max, diff);
      }
    }
    if (rally && o.advance) advance(grade === "Success" ? 600 : 60);
    return action;
  }
  if (!s.hp || active(s, "Unconscious"))
    throw Error("You must be conscious to Take a Breather.");
  if (t.current >= max && !t.immune) throw Error("Stamina is full.");
  pay();
  set(s, max, diff);
  if (t.immune) diff("Encouraging Words", "Immune", "Available");
  delete t.immune;
  if (o.advance) advance(600);
  return action;
}
