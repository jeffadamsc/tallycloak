import type { State } from "./model.ts";
import type { Creation, Advancement } from "./progression.ts";
import { qiChoices, qiField } from "./qi.ts";

// Ignore object key order, including when an older build came from a backup.
function canonical(x: unknown): string {
  return JSON.stringify(x, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, v[k]]),
        )
      : v,
  );
}
export function retraining(s: State, next: Creation, levels: Advancement[]) {
  const p = s.progress;
  if (
    !p?.origin ||
    p.source !== "guided" ||
    p.journal.length !== levels.length ||
    p.journal.some((x) => !x.selection)
  )
    throw Error("Retraining needs the original guided choices.");
  const changes: string[] = [];
  function compare(
    a: Record<string, string | undefined>,
    b: Record<string, string | undefined>,
    level: number,
  ) {
    for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (a[key] === b[key]) continue;
      if (!a[key] || !b[key]) throw Error("Retrain a choice in the same slot.");
      changes.push("Level " + level + " · " + a[key] + " → " + b[key]);
    }
  }
  function skills(a: string[], b: string[], level: number) {
    if (a.length !== b.length)
      throw Error("Retrain the same number of skills.");
    const remaining = [...b];
    const dropped = a.filter((k) => {
      const i = remaining.indexOf(k);
      if (i < 0) return true;
      remaining.splice(i, 1);
      return false;
    });
    for (const [i, k] of dropped.entries())
      changes.push("Level " + level + " · " + k + " → " + remaining[i]);
  }
  function examine(
    a: Creation | Advancement,
    b: Creation | Advancement,
    level: number,
  ) {
    const rest = (v: Creation | Advancement) => {
      const { choices, features, ...data } = v;
      if ("trained" in data) {
        const { trained, ...others } = data;
        return others;
      }
      const { skills, ...others } = data;
      return others;
    };
    if (canonical(rest(a)) !== canonical(rest(b)))
      throw Error(
        "Retrain a single feat, skill or feature. Use a normal edit for other changes.",
      );
    skills(
      "trained" in a ? a.trained : a.skills,
      "trained" in b ? b.trained : b.skills,
      level,
    );
    // A spell and its tradition belong to the feat which granted them.
    // Swapping the feat also replaces its dependent selections.
    function selections(step: Creation | Advancement) {
      const feats = { ...step.choices };
      const features = { ...step.features };
      for (const [slot, label] of Object.entries(step.choices)) {
        if (!qiChoices(label)) continue;
        const key = qiField(slot);
        feats[slot as keyof typeof feats] = [
          label,
          features[key],
          features["Qi tradition"],
        ]
          .filter(Boolean)
          .join(" · ");
        delete features[key];
        delete features["Qi tradition"];
      }
      return { feats, features };
    }
    const before = selections(a),
      after = selections(b);
    compare(before.feats, after.feats, level);
    compare(before.features, after.features, level);
  }
  examine({ ...p.origin, name: s.build.name }, next, 1);
  for (const [i, level] of levels.entries())
    examine(p.journal[i].selection!, level, i + 2);
  if (changes.length !== 1)
    throw Error("Choose exactly one feat, skill or class feature to retrain.");
  return changes[0];
}
