import { z } from "zod";
import { label } from "./model.ts";
import type { Battle } from "./battle.ts";
import { openingActor, setInitiative } from "./initiative.ts";

const count = z.number().int().min(0).max(99999);
const amount = count.min(1);
export const offerSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("damage"),
      amount,
      impact: z.enum(["critical", "nonlethal"]).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("heal"),
      amount,
      magical: z.literal(true).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("condition"),
      label,
      value: count,
      seconds: z.number().int().min(0).max(31536000).default(0),
    })
    .strict(),
  z
    .object({ kind: z.literal("xp"), amount, reason: label.optional() })
    .strict(),
]);
const total = z.number().int().min(-100).max(200);
const roll = z
  .object({ kind: z.literal("initiative"), skill: label.max(100), total })
  .strict();
const choice = z
  .object({
    kind: z.enum(["action", "reaction", "alert", "join"]),
    details: z.string().trim().min(1).max(500),
  })
  .strict();
export const decisionSchema = z.union([
  roll
    .partial({ total: true })
    .extend({
      adjustment: z.number().int().min(-100).max(100).optional(),
    })
    .refine(
      (r) => r.total === undefined || r.adjustment === undefined,
      "A physical total already includes adjustments.",
    ),
  choice,
]);
export const messageSchema = z.union([
  roll.extend({ rolled: z.boolean() }),
  choice,
  offerSchema,
]);
export const statusSchema = z.enum([
  "pending",
  "reviewed",
  "closed",
  "withdrawn",
  "dismissed",
  "confirmed",
  "correction",
  "resolved",
]);
export type TableItem = {
  id: string;
  early?: true;
  status: z.infer<typeof statusSchema>;
  body: z.infer<typeof messageSchema>;
};
export type GmItem = TableItem & {
  seat: string;
  battle: string | null;
  round: number | null;
};
export type PlayerMail = {
  stamp: string;
  items: TableItem[];
  submitted?: string;
};
export type GmMail = { revision: number; items: GmItem[] };

// GM only. Comparing a proposal must never return a private roll to a player.
export function recordedInitiative(
  battle: Battle | undefined,
  item: Pick<GmItem, "battle" | "body" | "seat">,
) {
  if (!battle || battle.id !== item.battle || item.body.kind !== "initiative")
    return;
  const actor = battle.fighters.find(
    (f) => f.id === item.seat && f.kind === "pc",
  );
  if (actor && actor.initiative !== null)
    return { skill: actor.skill, total: actor.initiative };
}

// Keep polling cheap. Only clone and sort the battle when the GM accepts.
export function initiativeProposal(battle: Battle | undefined, item: GmItem) {
  const { seat, body } = item;
  if (
    !battle ||
    battle.paused ||
    battle.pending ||
    battle.id !== item.battle ||
    item.status !== "pending" ||
    body.kind !== "initiative"
  )
    return;
  const actor = battle.fighters.find((f) => f.id === seat);
  if (
    !actor ||
    actor.kind !== "pc" ||
    actor.out ||
    (actor.initiative === body.total && actor.skill === body.skill) ||
    (battle.phase === "initiative"
      ? !openingActor(battle, actor)
      : !actor.reserve || actor.arrival > battle.round)
  )
    return;
  return () => {
    const next = setInitiative(battle, seat, {
      skill: body.skill,
      total: body.total,
      reaction: actor.reaction,
      bonus: actor.skill === body.skill ? actor.initiativeBonus : undefined,
    });
    next.fighters.find((f) => f.id === seat)!.initiativeMessage = item.id;
    return next;
  };
}
