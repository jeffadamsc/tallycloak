import { z } from "zod";
import { ancestries, backgrounds, classes } from "../content/creation.ts";
import { advancement, creation } from "./progression.ts";
import { starting } from "./starting.ts";
import { characterStory } from "./story.ts";
import { profile } from "./profile.ts";

// A partially filled form can contain empty picks and incomplete skill
// training. Final creation always goes through the full build validators.
const entry = z.string().max(140);
const picks = z.record(entry, entry);
const level = z.number().int().min(0).max(20);
export const buildDraft = z
  .object({
    key: z.string().uuid(),
    target: level,
    focus: level,
    origin: creation.extend({
      role: entry.refine((x) => x === "Commoner" || Object.hasOwn(classes, x)),
      ancestry: entry.refine((x) => Object.hasOwn(ancestries, x)),
      background: entry.refine((x) => Object.hasOwn(backgrounds, x)),
      name: entry,
      lore: entry.optional(),
      deity: entry.optional(),
      choices: picks,
      features: picks.optional(),
    }),
    steps: z.record(
      z.string().regex(/^(?:[2-9]|1\d|20)$/),
      advancement.extend({
        choices: picks,
        features: picks.optional(),
        skills: z.array(entry).max(4),
      }),
    ),
    starting,
    story: characterStory,
    profile: z.record(profile.keySchema, z.string().max(4000)),
    magic: z
      .array(
        z.object({
          second: z.boolean().optional(),
          rank: level.max(10),
          mode: z.enum(["study", "curriculum"]).optional(),
          labels: z.array(entry).max(24),
        }),
      )
      .max(66),
    casters: z.object({ first: entry, second: entry.optional() }).optional(),
  })
  .strict();
export type BuildDraft = z.infer<typeof buildDraft>;
export type DraftRecord = { revision: string | null; draft: BuildDraft | null };
