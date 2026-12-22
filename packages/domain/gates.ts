import {
  elements,
  impulses,
  junctionSkills,
  junctions,
} from "../content/impulses.ts";
import { skillKey } from "../content/creation.ts";
import type { Creation, Progress } from "./progression.ts";
import { dualFeatures } from "./dual.ts";
import type { State } from "./model.ts";

type Choices = Record<string, string>;
const gateFields = (origin?: Creation, fields?: Choices) =>
  origin?.dual?.role === "Kineticist" ? dualFeatures(fields) : (fields ?? {});
const starting = ["First impulse", "Second impulse"];
const granted = [...starting, "Gate impulse", "Composite impulse"];
const unlocked = (
  path: string,
  origin: Creation | undefined,
  taken: string[],
) => {
  const first = gateFields(origin, origin?.features);
  return [
    ...new Set([
      path,
      first["Second element"],
      ...taken.flatMap((name) => {
        const data = impulses.get(name);
        return data?.elements.length === 1 ? data.elements : [];
      }),
    ]),
  ].filter((x) => elements.includes(x));
};
export function kineticGate(s: State) {
  const p = s.progress;
  const origin = p?.origin;
  const path =
    s.build.role === "Kineticist"
      ? p?.path
      : origin?.dual?.role === "Kineticist"
        ? origin.dual.path
        : undefined;
  if (!p || !path || !elements.includes(path) || !s.build.level) return;
  const steps = [
    origin?.features,
    ...p.journal.map((x) => x.selection?.features),
  ].map((x) => gateFields(origin, x));
  const known = new Set(
    [
      ...p.feats.map((x) => x.label),
      ...steps.flatMap((x) => granted.map((k) => x[k])),
    ].filter((x) => impulses.has(x)),
  );
  const active = unlocked(path, origin, [...known]);
  const benefits = steps.map((x) => x["Gate junction"]).filter(Boolean);
  if (steps[0]["Kinetic gate"] === "Single gate")
    benefits.unshift(path + " · Impulse");
  return {
    elements: active,
    known: [...known],
    benefits,
    has: (element: string, key: string) =>
      benefits.includes(element + " · " + key),
  };
}

export function kineticRequirement(
  name: string,
  path: string,
  taken: string[],
  origin?: Creation,
) {
  const active = unlocked(path, origin, taken);
  const impulse = impulses.get(name);
  if (impulse) {
    if (starting.some((k) => gateFields(origin, origin?.features)[k] === name))
      return "a different impulse";
    if (!impulse.elements.every((e) => active.includes(e)))
      return impulse.elements.join(" and ") + " kinetic gate";
  }
  if (
    ["Elemental Overlap", "Counter Element"].includes(name) &&
    active.length !== 1
  )
    return "exactly one kinetic element";
  if (
    name === "Fearsome Familiar" &&
    !taken.some((x) => x.includes("Familiar")) &&
    origin?.role !== "Witch" &&
    origin?.dual?.role !== "Witch"
  )
    return "a familiar";
  if (name === "Two-Element Infusion" && active.length < 2)
    return "two kinetic elements";
}

export function gateChoices(
  path: string,
  level: number,
  p: Progress | undefined,
  picks: string[],
  choice: (label: string, list: string[], repeat?: boolean) => string,
) {
  if (!elements.includes(path)) return;
  const past = [
    p?.origin?.features,
    ...(p?.journal ?? []).map((x) => x.selection?.features),
  ];
  const feats = [
    ...(p?.feats.map((f) => f.label) ?? []),
    ...picks,
    ...past.flatMap((x) => granted.map((k) => x?.[k] ?? "")),
  ];
  const active = unlocked(path, p?.origin, feats);
  const available = [...impulses].filter(
    ([name, rule]) => rule.level <= level && !feats.includes(name),
  );
  const options = (element: string) =>
    available
      .filter(
        ([, rule]) =>
          rule.elements.length === 1 && rule.elements.includes(element),
      )
      .map(([name]) => name);
  if (level === 1) {
    const gate = choice("Kinetic gate", ["Single gate", "Dual gate"]);
    const second =
      gate === "Single gate"
        ? path
        : choice(
            "Second element",
            elements.filter((x) => x !== path),
          );
    // Prefer the original starter plans where they were valid.
    const priority = [
      "Four Winds",
      "Flying Flame",
      "Ocean’s Balm",
      "Timber Sentinel",
    ];
    const starters = (name: string) =>
      options(name).sort(
        (a, b) => Number(priority.includes(b)) - Number(priority.includes(a)),
      );
    choice("First impulse", starters(path));
    choice("Second impulse", starters(second));
  }
  if (picks.includes("Elemental Overlap")) {
    choice(
      "Composite impulse",
      available
        .filter(
          ([, rule]) =>
            rule.elements.length === 2 &&
            rule.level < level &&
            rule.elements.includes(path),
        )
        .map(([name]) => name),
    );
  }
  if (![5, 9, 13, 17].includes(level)) return;
  const expandable = available
    .filter(([, rule]) => rule.elements.every((e) => active.includes(e)))
    .map(([name]) => name);
  const threshold = choice(
    "Gate’s threshold",
    [...(expandable.length ? ["Expand the Portal"] : []), "Fork the Path"],
    true,
  );
  if (threshold === "Fork the Path") {
    const extra = choice(
      "New element",
      elements.filter((e) => !active.includes(e)),
      true,
    );
    choice("Gate impulse", options(extra));
  } else {
    choice("Gate impulse", expandable);
    const prior = past.map((x) => x?.["Gate junction"]);
    if (past[0]?.["Kinetic gate"] === "Single gate")
      prior.push(path + " · Impulse");
    const junction = choice(
      "Gate junction",
      active
        .flatMap((e) => junctions.map((key) => e + " · " + key))
        .filter((x) => !prior.includes(x)),
    );
    if (junction.endsWith(" · Skill")) {
      const [skill] = junctionSkills[junction.split(" · ")[0]];
      if (p?.skills[skill])
        choice(
          "Junction training",
          [
            ...Object.keys(skillKey),
            "Regional Lore",
            "Local Lore",
            "Warfare Lore",
            "Elemental Lore",
            "Planar Lore",
            ...Array.from({ length: 5 }, (_, i) => `Elemental ${i + 1} Lore`),
          ].filter((k) => !p.skills[k]),
          true,
        );
    }
  }
}

export function grantGate(p: Progress, level: number, fields?: Choices) {
  const origin = p.origin;
  if (
    !origin ||
    (origin.role !== "Kineticist" && origin.dual?.role !== "Kineticist")
  )
    return;
  const selected = gateFields(origin, fields);
  const add = (label: string) => {
    if (!p.feats.some((f) => f.label === label))
      p.feats.push({ label, kind: "Kinetic gate", level });
  };
  for (const key of granted) if (selected[key]) add(selected[key]);
  const junction = selected["Gate junction"];
  if (junction?.endsWith(" · Skill")) {
    const [skill, feat] = junctionSkills[junction.split(" · ")[0]];
    const train = selected["Junction training"] ?? skill;
    if (p.skills[train])
      throw Error("Choose an untrained skill for the gate junction.");
    p.skills[train] = 1;
    add(feat);
  }
}
