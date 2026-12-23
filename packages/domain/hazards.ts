import { z } from "zod";
import { record, type Battle } from "./battle.ts";

const name = z.string().trim().min(1).max(100);
const note = z.string().max(500);
const amount = z.number().int().min(0).max(99999);
const modifier = z.number().int().min(-100).max(100);
export const hazardSchema = z
  .object({
    id: name,
    name,
    level: z.number().int().min(-1).max(24),
    kind: z.enum(["simple", "complex"]),
    routine: note,
    detection: amount.optional(),
    stealth: modifier.optional(),
    disable: note.optional(),
    reset: note.optional(),
    routineActions: amount.min(1).max(10).optional(),
    ac: amount.max(200).optional(),
    hp: amount.min(1).optional(),
    hazardHardness: amount.optional(),
    breakThreshold: amount.optional(),
    fortitude: modifier.optional(),
    reflex: modifier.optional(),
    will: modifier.optional(),
    immunities: note.optional(),
    credited: z.boolean().optional(),
  })
  .refine(
    (h) =>
      h.breakThreshold === undefined ||
      (h.hp !== undefined && h.breakThreshold < h.hp),
    "Enter HP above the Broken Threshold or leave the threshold blank.",
  );
export type Hazard = z.infer<typeof hazardSchema>;

// Absent object stats mean that effect cannot target the object. Numeric
// combat card defaults alone cannot express this distinction (GM Core p. 99).
export function hazardCard(h: Hazard) {
  const keys = ["ac", "hp", "fortitude", "reflex", "will"] as const;
  return {
    kind: h.kind,
    skill: "Stealth",
    skills:
      h.stealth === undefined ? [] : [{ name: "Stealth", modifier: h.stealth }],
    hazardStats: keys.filter((k) => h[k] !== undefined),
    routineActions: h.routineActions,
    ac: h.ac,
    maxHp: h.hp,
    hp: h.hp,
    fortitude: h.fortitude,
    reflex: h.reflex,
    will: h.will,
    immunities: h.immunities,
    hazardHardness: h.hazardHardness,
    breakThreshold: h.breakThreshold,
    notes: [
      h.detection !== undefined && "Detection DC " + h.detection,
      h.disable && "Disable · " + h.disable,
      h.routine,
      h.reset && "Reset · " + h.reset,
    ]
      .filter(Boolean)
      .join(" · "),
  };
}

export function resolveHazard(
  b: Battle,
  id: string,
  result: "Avoided" | "Disabled",
) {
  const next = structuredClone(b);
  const f = next.fighters.find((x) => x.id === id);
  if (
    b.paused ||
    b.pending ||
    !f ||
    f.out ||
    f.arrival > b.round ||
    (f.kind !== "simple" && f.kind !== "complex")
  )
    throw Error("Choose a present hazard outside an interrupt.");
  if (
    f.exclusive &&
    b.fighters.some(
      (x) => x.id !== id && !x.reserve && x.exclusive === f.exclusive,
    )
  )
    throw Error("Another alternative has already joined.");
  f.out = true;
  f.hazardResult = result;
  f.reserve = false;
  delete f.scheduled;
  f.actions = 0;
  f.reaction = false;
  f.acted = b.round;
  record(next, f.name + " · " + result);
  return next;
}
