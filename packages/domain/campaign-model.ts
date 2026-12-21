import { z } from "zod";
import { degrees } from "./dice.ts";

const count = z.number().int().min(0).max(99999);
const pos = count.min(1);
const name = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/^[^<>\x00-\x1f]+$/);
const grade = z.enum(degrees);
const size = z.union([z.literal(1), z.literal(2), z.literal(5)]);
const speed = pos.max(1000);
const terrain = z.union([z.literal(1), z.literal(2), z.literal(3)]);
const score = z.number().int().min(-50).max(50);
const followers = count.max(2400);
const points = { goal: pos, points: z.number().int().min(-99999).max(99999) };
const obstacle = { ...points, obstacle: pos };
const vehicle = {
  model: name.optional(),
  piloting: name.optional(),
  speed,
  ac: pos,
  hp: pos,
  hardness: count,
  dc: pos,
  collision: pos,
};
export const school = z.enum(["Arcana", "Nature", "Occultism", "Religion"]);
const initiative = z.union([
  school,
  z.enum(["Deception", "Intimidation", "Perception"]),
]);
export const duelSkills = {
  Arcana: "Arcane",
  Nature: "Primal",
  Occultism: "Occult",
  Religion: "Divine",
  Deception: "Deceptive Sidestep",
  Intimidation: "Bullying Press",
  Perception: "Sense Weakness",
};
const row = <T extends string, F extends z.ZodRawShape>(type: T, fields: F) =>
  z.object({ type: z.literal(type), ...fields }).strict();
const move = <T extends string, F extends z.ZodRawShape>(
  action: T,
  fields: F,
) => z.object({ action: z.literal(action), ...fields }).strict();
const rep = row("Reputation", { score });
const guild = row("Leadership", { followers });
const duel = row("Duel", { magic: z.boolean() });
export const projectSetup = z.discriminatedUnion("type", [
  row("Victory", { goal: pos, defend: z.boolean() }),
  row("Influence", { goal: pos }),
  row("Research", { goal: pos }),
  row("Chase", { goal: pos }),
  row("Infiltration", { goal: pos, alarm: pos, edge: count }),
  rep,
  guild,
  row("Hexploration", { speed }),
  row("Vehicle", vehicle),
  duel,
]);
const data = z.discriminatedUnion("type", [
  row("Victory", { ...points, defend: z.boolean() }),
  row("Influence", points),
  row("Research", {
    ...points,
    sources: z
      .array(z.object({ source: name, limit: pos, used: count }).strict())
      .max(100),
  }),
  row("Chase", obstacle),
  row("Infiltration", {
    ...obstacle,
    awareness: count,
    alarm: pos,
    edge: count,
    round: pos,
  }),
  rep,
  guild,
  row("Hexploration", {
    speed,
    day: pos,
    left: z.number().multipleOf(0.5).min(0).max(5),
    survey: z.boolean(),
    mapped: z.boolean(),
    camp: z.boolean(),
    pending: z
      .object({
        action: z.enum(["Travel", "Reconnoiter"]),
        remaining: z.number().multipleOf(0.5).min(0.5).max(3),
      })
      .strict()
      .optional(),
  }),
  row("Vehicle", {
    ...vehicle,
    hp: count,
    maximum: pos,
    aboard: z.boolean(),
    pilot: z.boolean(),
    motion: count,
    moved: z.boolean(),
  }),
  row("Duel", {
    magic: z.boolean(),
    skill: initiative.optional(),
    trained: z.boolean().optional(),
  }),
]);
export const projects = z
  .array(z.object({ name, data }).strict())
  .max(64)
  .superRefine((rows, ctx) => {
    if (new Set(rows.map((x) => x.name.toLowerCase())).size !== rows.length)
      ctx.addIssue({ code: "custom", message: "Duplicate project name" });
    for (const { data: d } of rows) {
      if (d.type === "Vehicle" && (d.hp > d.maximum || (d.pilot && !d.aboard)))
        ctx.addIssue({ code: "custom", message: "Invalid vehicle state" });
      if (d.type === "Research" && d.sources.some((x) => x.used > x.limit))
        ctx.addIssue({ code: "custom", message: "Research limit exceeded" });
    }
  });
export const stepSchema = z.discriminatedUnion("action", [
  move("Victory", { grade }),
  move("Influence", { grade }),
  move("Discover", {}),
  move("Research", { grade, source: name, limit: pos }),
  move("Chase", { grade }),
  move("Next obstacle", { goal: pos }),
  move("Infiltrate", { grade, edge: z.boolean().optional() }),
  move("Complication", { grade, edge: z.boolean().optional() }),
  move("End round", {}),
  move("Noise", { amount: pos }),
  move("Gain Edge", { amount: pos }),
  move("Favor", { size }),
  move("Disservice", { size }),
  move("Followers", { amount: z.number().int().min(-2400).max(2400) }),
  move("Travel", { terrain, road: z.boolean() }),
  move("Reconnoiter", { terrain }),
  move("Map the Area", { grade }),
  move("Fortify Camp", { grade }),
  move("Individual activity", {}),
  move("New day", { speed }),
  move("Board", { grade: grade.optional() }),
  move("Take Control", { grade }),
  move("Drive", { cost: terrain, grade, distance: count.optional() }),
  move("Run Over", { grade, distance: count.optional() }),
  move("Coast", {}),
  move("Stop", {}),
  move("Vehicle damage", { amount: pos }),
  move("Repair vehicle", { amount: pos }),
  move("Duel initiative", {
    skill: initiative,
    trained: z.boolean().optional(),
  }),
  move("Change Tradition Focus", {
    skill: school,
    trained: z.boolean().optional(),
  }),
  move("Duel reaction", {
    opponent: initiative.optional(),
    spell: z
      .object({
        slot: name,
        copy: count.optional(),
        grade,
        target: pos.max(99),
      })
      .strict()
      .optional(),
  }),
  move("Adjust points", { amount: z.number().int().min(-9999).max(9999) }),
  move("Finish", {}),
]);
export type Step = z.infer<typeof stepSchema>;
export type Setup = z.infer<typeof projectSetup>;
export type Project = z.infer<typeof data>;
export type Track = z.infer<typeof projects>[number];
export type Vehicle = Extract<Project, { type: "Vehicle" }>;
export const sources: Record<Project["type"], number> = {
  Victory: 3028,
  Influence: 3040,
  Research: 3045,
  Chase: 3049,
  Infiltration: 3059,
  Reputation: 3072,
  Leadership: 3096,
  Hexploration: 3103,
  Duel: 3084,
  Vehicle: 3116,
};
