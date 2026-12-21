import type { State, Op } from "./model.ts";
import { casting } from "./builder.ts";
import { skillCheck, penalties } from "./engine.ts";
import { hasFeat } from "./feat-rules.ts";
import { unavailable } from "./turn.ts";
import { snares } from "../content/snares.ts";

export function snareSetup(s: State, name: string) {
  const rule = snares.get(name);
  if (!rule) return;
  const p = s.progress;
  const fast = hasFeat(s, "Snarecrafter Dedication");
  const cost = hasFeat(s, "Lightning Snares") ? 1 : fast ? 3 : 0;
  const skill = skillCheck(s, "Crafting");
  const classDC =
    fast && p
      ? casting(s.build.role, p, s.build.level).classDC +
        penalties(s, p.key, "Class DC").total
      : 0;
  const dc = rule.dc ? Math.max(classDC, rule.dc) : undefined;
  const detection = skill ? skill.total + 10 : undefined;
  const trained =
    fast ||
    hasFeat(s, "Snare Crafting") ||
    p?.heritage === "Snare Genius Kobold";
  const blocked = unavailable(s, cost, name, cost ? undefined : "Exploration");
  return {
    cost,
    dc,
    detection,
    trained,
    blocked,
    search: !!skill && skill.rank >= 2,
    rule,
  };
}
export function setSnare(s: State, index: number, location: string): Op[] {
  const item = s.items[index];
  if (!item) throw Error("Choose a snare.");
  location = location.trim();
  if (!location || location.length > 60) throw Error("Enter a location.");
  const name = item.stockId ?? item.label;
  const setup = snareSetup(s, name);
  if (!setup) throw Error("Choose a snare.");
  const { cost, dc, blocked } = setup;
  if (blocked) throw Error(blocked);
  const label = "Set · " + name;
  if (s.effects.some((e) => e.label === label && e.origin === location))
    throw Error("Choose a distinct location.");
  return [
    { kind: "use", index },
    {
      kind: "activity",
      label,
      cost,
      timing: cost ? undefined : "Exploration",
      detail: location,
    },
    ...(!cost ? [{ kind: "advance" as const, seconds: 60 }] : []),
    {
      kind: "condition",
      label,
      origin: location,
      value: 1,
      seconds: 0,
      sourceDC: dc,
    },
  ];
}
export function setSnares(s: State) {
  return s.effects.flatMap((e) => {
    const label = e.label.slice(6);
    const rule = snares.get(label);
    return rule && e.label.startsWith("Set · ") && e.origin
      ? [
          {
            label,
            rule,
            name: "Trigger " + label + " · " + e.origin,
            dc: e.sourceDC,
            remove: {
              kind: "condition" as const,
              label: e.label,
              value: 0,
              seconds: 0,
              origin: e.origin,
            },
          },
        ]
      : [];
  });
}
