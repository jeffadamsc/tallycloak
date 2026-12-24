import { z } from "zod";
import {
  createProject,
  updateProject,
  describe,
  type Step,
  type Setup,
  stepSchema,
  projectSetup,
  projects,
} from "./campaign.ts";
import type { GmState } from "./gm-session.ts";
import { degree } from "./dice.ts";
import { cost } from "./encounters.ts";
import { npcBenchmarks, type Npc } from "./npcs.ts";

function append(state: GmState, entry: string) {
  return [entry.slice(0, 1200), ...state.challengeLog].slice(0, 150);
}

export function startChallenge(
  state: GmState,
  name: string,
  setup: Setup,
): GmState {
  const data = createProject(projectSetup.parse(setup));
  const next = projects.safeParse([...state.challenges, { name, data }]);
  if (!next.success) throw Error(next.error.issues[0].message);
  return {
    ...state,
    challenges: next.data,
    challengeLog: append(state, [name, data.type, describe(data)].join(" · ")),
  };
}

export function advanceChallenge(
  state: GmState,
  name: string,
  input: Step,
  actor = "",
  details = "",
  xp?: number,
): GmState {
  const challenges = structuredClone(state.challenges);
  const index = challenges.findIndex((t) => t.name === name);
  if (index < 0) throw Error("Choose an active challenge.");
  const { data } = challenges[index];
  const step = stepSchema.parse(input);
  const summary = [name, data.type, actor, step.action];
  if (step.action === "Finish") {
    challenges.splice(index, 1);
    if (xp !== undefined)
      summary.push(
        z.number().int().min(0).max(99999).parse(xp) + " XP per character",
      );
  } else {
    const note = updateProject(data, step);
    if ("source" in step) summary.push(step.source);
    if ("grade" in step && step.grade) summary.push(step.grade);
    if (note) summary.push(step.action === "Discover" ? "Secret check" : note);
  }
  summary.push(describe(data), details);
  return {
    ...state,
    challenges: projects.parse(challenges),
    ...(step.action === "Finish" &&
      xp !== undefined && {
        challengeAwards: [
          { id: crypto.randomUUID(), name, xp },
          ...state.challengeAwards,
        ].slice(0, 150),
      }),
    challengeLog: append(state, summary.filter(Boolean).join(" · ")),
  };
}

export function challengeRoll(face: number, modifier: number, dc: number) {
  z.number().int().min(1).max(20).parse(face);
  z.number().int().min(-200).max(200).parse(modifier);
  z.number().int().min(0).max(300).parse(dc);
  return { total: face + modifier, grade: degree(face, modifier, dc) };
}

// GM Core p. 128. The GM chooses when a specialty is relevant. Keep the
// combat card unchanged and suggest high skill and moderate defenses.
export function specialty(npc: Npc, partyLevel: number, pwl: boolean) {
  const level = npc.noncombatLevel ?? npc.level;
  const stats = npcBenchmarks(level);
  return {
    level,
    skill: stats.skill.high,
    willDC: 10 + stats.save.moderate,
    perceptionDC: 10 + stats.save.moderate,
    xp: cost(level, partyLevel, "creature", pwl),
  };
}
