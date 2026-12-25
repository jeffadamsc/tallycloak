import { aftermathSchema } from "./aftermath.ts";
import { hazardSchema } from "./hazards.ts";
import { projects } from "./campaign-model.ts";
import { npcSchema } from "./npcs.ts";
import { engagementSchema } from "./engagement.ts";
import { battleSchema, bondSchema } from "./battle.ts";
import { z } from "zod";

export const maxEncounterBytes = 3 * 1024 * 1024;
// The server adds private seat bindings. Never expose them to the browser.
export function encounterBytes(state: GmState) {
  return new TextEncoder().encode(JSON.stringify(state)).length;
}

const id = z.string().min(1).max(100);
const level = z.number().int().min(0).max(20);
const text = z.string().max(500);
const scene = z.object({
  name: text.default(""),
  formation: text.default(""),
  activities: text.default(""),
  terrain: text.default(""),
  effects: text.default(""),
  objective: text.default(""),
  secret: text.default(""),
  countdown: z.number().int().min(1).max(9999).optional(),
});
const pc = z.object({ id, name: id, level });
const slot = z.object({
  id,
  minion: z.object({ controller: id, bond: bondSchema }).optional(),
  round: z.number().int().min(1).max(9999).default(1),
  awaitingSignal: z.boolean().optional(),
  reserve: z.boolean().default(false),
  exclusive: text.default(""),
  reason: text.default(""),
  position: text.default(""),
  batch: text.default(""),
  side: z.enum(["party", "opposition", "neutral"]).default("opposition"),
  hp: z.number().int().min(1).max(99999).optional(),
  ac: z.number().int().min(0).max(100).optional(),
  absent: z.boolean().default(false),
});
export type Slot = z.infer<typeof slot>;
export const planSlot = (info: z.input<typeof slot>): Slot => slot.parse(info);
// Keep the live planner at the top level for existing sessions. Only these
// fields travel with an inactive plan. Combat, sheets and history never do.
export const encounterSchema = z.object({
  mapSetupId: z.string().uuid().optional(),
  latestRosterCheck: z.string().max(1800).optional(),
  engagement: engagementSchema.default({}),
  scene: scene.default({}),
  partyLevel: z.number().int().min(-1).max(20).nullable().default(null),
  pwl: z.boolean().default(false),
  target: z
    .enum(["Trivial", "Low", "Moderate", "Severe", "Extreme"])
    .default("Moderate"),
  hazards: z.array(hazardSchema).max(100).default([]),
  slots: z.array(slot).max(500).default([]),
});
export const encounterLimit = 100;
const savedEncounter = encounterSchema.extend({ id });
export const sessionSchema = z
  .object({
    ...encounterSchema.shape,
    activeEncounter: id.optional(),
    savedEncounters: z
      .array(savedEncounter)
      .max(encounterLimit - 1)
      .optional(),
    original: z
      .object({
        level: z.number().int().min(-1).max(20),
        pwl: z.boolean(),
        expected: z.number().optional(),
        worst: z.number().optional(),
        participants: z
          .array(
            z.object({
              id,
              name: text,
              level: z.number().int(),
              round: z.number().int(),
              reserve: z.boolean(),
              side: slot.shape.side,
            }),
          )
          .max(500),
      })
      .optional(),
    aftermath: aftermathSchema.default({}),
    announcements: z.array(text).max(100).default([]),
    sharedItems: text.default(""),
    encounterAnnouncements: z.array(text).max(100).default([]),
    challengeAwards: z
      .array(
        z.object({ id, name: text, xp: z.number().int().min(0).max(99999) }),
      )
      .max(150)
      .default([]),
    challenges: projects.default([]),
    rulings: z.array(z.string().max(1800)).max(100).optional(),
    challengeLog: z.array(z.string().max(1200)).max(150).default([]),
    guests: z.array(pc).max(100).default([]),
    npcs: z.array(npcSchema).max(500).default([]),
    templates: z.array(npcSchema).max(100).default([]),
    battle: battleSchema.optional(),
    battleSource: z
      .object({
        plan: id,
        instance: z.string().uuid(),
        participants: z
          .array(z.object({ fighter: id, plan: id, participant: id }))
          .max(500),
      })
      .optional(),
  })
  .superRefine((state, ctx) => {
    const others = state.savedEncounters ?? [];
    if (others.length && !state.activeEncounter)
      ctx.addIssue({ code: "custom", message: "Choose an active encounter." });
    const ids = new Set(others.map((plan) => plan.id));
    if (
      ids.size !== others.length ||
      (state.activeEncounter && ids.has(state.activeEncounter))
    )
      ctx.addIssue({ code: "custom", message: "Duplicate encounter ID." });
    const shared = [...state.guests, ...state.npcs];
    function checkIds(entries: { id: string }[]) {
      if (new Set(entries.map((e) => e.id)).size !== entries.length)
        ctx.addIssue({ code: "custom", message: "Duplicate encounter entry." });
    }
    checkIds(state.templates);
    for (const plan of [state, ...others]) {
      if (state.activeEncounter && !plan.scene.name.trim())
        ctx.addIssue({ code: "custom", message: "Enter an encounter name." });
      checkIds(plan.slots);
      checkIds([...shared, ...plan.hazards]);
    }
  });
export type GmState = z.infer<typeof sessionSchema>;
export type PartyMember = z.infer<typeof pc> & {
  alreadyFighting?: boolean;
  backstory?: string;
  stats?: {
    hp: number;
    maxHp: number;
    tempHp: number;
    ac?: number;
    perception?: number;
    fortitude?: number;
    reflex?: number;
    will?: number;
    speed?: number;
  };
};
export function emptySession(): GmState {
  return sessionSchema.parse({});
}
