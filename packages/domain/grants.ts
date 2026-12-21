import { otherState } from "./dual.ts";
import { reconcilePets, abilitiesOf } from "./companions.ts";
import { vessels } from "./decisions.ts";
import { optionsFor } from "../content/options.ts";
import type { Creation } from "./progression.ts";
import type { State, Spell } from "./model.ts";
import type { Diff } from "./market.ts";

export function pathFeats(d: Creation) {
  const list = [...(optionsFor(d.role, d.path).feats ?? [])];
  if (
    ["Exemplar", "Commander", "Guardian", "Inventor", "Runesmith"].includes(
      d.role,
    )
  )
    list.push("Shield Block");
  if (d.role === "Inventor") list.push("Inventor");
  if (d.role === "Thaumaturge") list.push("Dubious Knowledge");
  if (d.role === "Alchemist") list.push("Alchemical Crafting");
  if (d.role === "Cleric" && d.path === "Cloistered Cleric")
    list.push("Domain Initiate");
  if (d.role === "Wizard" && d.thesis === "Improved Familiar Attunement")
    list.push("Familiar");
  if (d.ancestry === "Lizardfolk") list.push("Breath Control");
  return list;
}
export function curriculum(path: string) {
  return (
    path.startsWith("School of ") && path !== "School of Unified Magical Theory"
  );
}
export function grants(
  s: State,
  previous?: State,
  diff: Diff = () => {},
  warnings: string[] = [],
  secondary = false,
) {
  const p = s.progress,
    d = p?.origin;
  if (!p || !d || p.source !== "guided") return;
  if (previous && !secondary) reconcilePets(s, previous, diff, warnings);
  const { role, level } = s.build,
    path = p.path,
    highest = Math.ceil(level / 2);
  const profile = optionsFor(role, path);
  const feats = new Set(p.feats.map((f) => f.label));
  const emitted: Spell[] = [];
  if (!secondary && p.background === "Blessed")
    grant("Guidance", "Blessed · Divine innate", 0, null);
  if (!secondary && p.heritage === "Liminal Catfolk")
    grant("Detect Magic", "Catfolk · Occult innate", 0, null);
  if (!secondary && p.heritage === "Mountainkeeper Tengu")
    grant("Vitality Lash", "Tengu · Primal innate", 0, null);
  if (!secondary && p.heritage === "Talos")
    grant("Detect Metal", "Talos · Arcane innate", 0, null);
  function grant(
    label: string,
    source: string,
    rank: number,
    cost: string | null,
  ) {
    emitted.push({
      label,
      source: role + " · " + source,
      rank,
      cost,
      grant: "Class",
    });
  }
  const focus = (label: string) =>
    grant(label, "Focus", highest, "Focus Points");
  const daily = (label: string, max: number, was?: number) => {
    const pool = s.pools.find((x) => x.label === label);
    if (!pool && max > 0) {
      s.pools.push({ label, current: max, max, recovery: "Daily" });
      diff(label, null, max);
    } else if (pool && pool.max !== max) {
      if (pool.max === was && pool.recovery === "Daily") {
        const spent = pool.max - pool.current;
        diff(label + " capacity", pool.max, max);
        pool.max = max;
        pool.current = Math.max(0, max - spent);
      } else warnings.push("Check custom resource " + label + ".");
    }
  };
  const oldLevel = previous?.build.level ?? 0;
  if (role === "Cleric") {
    const size = (n: number) => (n >= 15 ? 6 : n >= 5 ? 5 : 4);
    daily("Divine font", size(level), size(oldLevel));
    grant(d.font ?? "Heal", "Font", highest, "Divine font");
  }
  if (role === "Bard") {
    focus("Counter Performance");
    grant("Courageous Anthem", "Composition", 0, null);
    if (feats.has("Lingering Composition")) focus("Lingering Composition");
  }
  if (
    !secondary &&
    feats.has("Blessed One Dedication") &&
    d.devotion !== "Lay on Hands"
  )
    focus("Lay on Hands");
  if (!secondary && feats.has("Blessed Sacrifice"))
    focus("Protector’s Sacrifice");
  if (
    !secondary &&
    feats.has("Heal Animal") &&
    !(role === "Druid" && path === "Animal") &&
    !(d.dual?.role === "Druid" && d.dual.path === "Animal")
  )
    focus("Heal Animal");
  if (role === "Champion") focus(d.devotion ?? "Shields of the Spirit");
  if (role === "Witch") {
    focus(d.hex ?? "Phase Familiar");
    if (feats.has("Cackle")) focus("Cackle");
  }
  if (role === "Wizard") {
    const unified = path === "School of Unified Magical Theory";
    daily(
      "Drain Bonded Item",
      unified ? Math.min(9, highest) : 1,
      previous?.progress?.path === "School of Unified Magical Theory"
        ? Math.min(9, Math.ceil(oldLevel / 2))
        : 1,
    );
    for (let i = 1; i <= Math.min(9, highest); i++) {
      const label = "Curriculum · Rank " + i;
      if (curriculum(path)) daily(label, 1);
      else if (
        previous &&
        curriculum(previous.progress?.path ?? "") &&
        s.pools.some((x) => x.label === label)
      ) {
        if (s.spells.some((x) => x.cost === label))
          throw new Error(
            "Remove spells assigned to " + label + " before changing schools.",
          );
        s.pools = s.pools.filter((x) => x.label !== label);
        diff(label, 1, null);
      }
    }
  }
  if (
    role === "Alchemist" ||
    (role === "Investigator" && path === "Alchemical Sciences")
  ) {
    const offset = role === "Alchemist" ? 2 : 0;
    daily(
      "Versatile vials",
      Math.max(1, offset + p.attributes.Int),
      offset + (previous?.progress?.attributes.Int ?? 0),
    );
  } else if (
    role === "Investigator" &&
    previous?.progress?.path === "Alchemical Sciences"
  ) {
    s.pools = s.pools.filter((x) => x.label !== "Versatile vials");
    diff("Versatile vials", "Alchemical Sciences", null);
  }
  if (role === "Psychic" || role === "Animist") {
    const capacity = (n: number) =>
      role === "Psychic" ? (n >= 5 ? 3 : 2) : n >= 15 ? 3 : n >= 7 ? 2 : 1;
    const pool = s.pools.find((x) => x.label === "Focus Points");
    const max = capacity(level);
    if (!pool) {
      s.pools.push({
        label: "Focus Points",
        current: max,
        max,
        recovery: "Refocus",
      });
      diff("Focus Points", 0, max);
    } else if (pool.max === capacity(oldLevel) && max > pool.max) {
      diff("Focus capacity", pool.max, max);
      pool.current += max - pool.max;
      pool.max = max;
    }
  }
  if (role === "Animist") {
    const primary = d.features?.["Primary apparition"];
    if (primary && Object.hasOwn(vessels, primary)) focus(vessels[primary]);
    for (let i = 1; i <= highest; i++) {
      const capacity = (n: number) => (n >= 10 && i < Math.ceil(n / 2) ? 2 : 1);
      daily("Apparition · Rank " + i, capacity(level), capacity(oldLevel));
    }
  }
  if (role === "Necromancer") {
    grant("Create Thrall", "Grave", 0, null);
    grant("Thrall Charge", "Grave", 0, null);
    focus("Necrotic Bomb");
  }
  if (role === "Summoner") {
    grant("Boost Eidolon", "Link", 0, null);
    if (feats.has("Reinforce Eidolon"))
      grant("Reinforce Eidolon", "Link", 0, null);
    if (feats.has("Lifelink Surge")) focus("Lifelink Surge");
  }
  if (role === "Magus") {
    if (feats.has("Force Fang")) focus("Force Fang");
    if (feats.has("Runic Impression")) focus("Runic Impression");
  }
  if (profile.psi)
    for (const label of profile.psi.slice(
      0,
      level >= 10 ? 5 : level >= 6 ? 4 : 3,
    ))
      grant(label, "Psi", 0, null);
  if (profile.focus) focus(profile.focus);
  if (profile.cantrip) grant(profile.cantrip, "Hex", 0, null);
  for (const [raw, label] of Object.entries(profile.known ?? {})) {
    const rank = Number(raw);
    if (rank <= highest)
      grant(label, "Repertoire", rank, rank ? role + " · Rank " + rank : null);
  }
  let secondFocus = 0;
  if (d.dual) {
    const other = otherState(s);
    other.spells = s.spells.filter((x) => x.grant !== "Class");
    other.pools = s.pools.filter((x) => x.label !== "Focus Points");
    grants(
      other,
      previous?.progress?.origin?.dual ? otherState(previous) : undefined,
      (name, a, b) => {
        if (!name.startsWith("Focus") && name !== "Class spells")
          diff(name, a, b);
      },
      warnings,
      true,
    );
    s.familiar = other.familiar;
    for (const pool of other.pools) {
      if (pool.label === "Focus Points") secondFocus = pool.max;
      else if (!s.pools.includes(pool)) s.pools.push(pool);
    }
    emitted.push(...other.spells.filter((x) => x.grant === "Class"));
  }
  const prior = s.spells.filter((x) => x.grant === "Class");
  const before = prior.filter((x) => x.cost === "Focus Points").length;
  const after = emitted.filter((x) => x.cost === "Focus Points").length;
  if (d.dual) {
    const pool = s.pools.find((x) => x.label === "Focus Points");
    const extra = s.spells.filter(
      (x) => x.grant !== "Class" && x.cost === "Focus Points",
    ).length;
    const primary =
      role === "Psychic"
        ? level >= 5
          ? 3
          : 2
        : role === "Animist"
          ? level >= 15
            ? 3
            : level >= 7
              ? 2
              : 1
          : 0;
    const count = (owner: string) =>
      emitted.filter(
        (x) => x.cost === "Focus Points" && x.source.startsWith(owner + " · "),
      ).length;
    const max = Math.min(
      3,
      extra +
        Math.max(primary, count(role)) +
        Math.max(secondFocus, count(d.dual.role)),
    );
    if (max && !pool) {
      s.pools.push({
        label: "Focus Points",
        max,
        current: max,
        recovery: "Refocus",
      });
      diff("Focus Points", 0, max);
    } else if (max && pool && max > pool.max) {
      diff("Focus capacity", pool.max, max);
      pool.current += max - pool.max;
      pool.max = max;
    }
  } else if (after !== before) {
    const pool = s.pools.find((x) => x.label === "Focus Points");
    if (!pool && after > 0) {
      s.pools.push({
        label: "Focus Points",
        current: Math.min(3, after),
        max: Math.min(3, after),
        recovery: "Refocus",
      });
      diff("Focus Points", 0, Math.min(3, after));
    } else if (pool && pool.max === Math.min(3, before) && after > 0) {
      const spent = pool.max - pool.current;
      diff("Focus capacity", pool.max, Math.min(3, after));
      pool.max = Math.min(3, after);
      pool.current = Math.max(0, pool.max - spent);
    } else if (
      pool &&
      before &&
      after === 0 &&
      !s.spells.some((x) => x.grant !== "Class" && x.cost === pool.label)
    ) {
      s.pools = s.pools.filter((x) => x !== pool);
      diff("Focus Points", pool.max, 0);
    }
  }
  const summary = (xs: Spell[]) =>
    xs.map((x) => x.label + " (" + (x.rank || "cantrip") + ")").join(", ");
  diff("Class spells", summary(prior), summary(emitted));
  for (const x of emitted)
    if (
      prior.some(
        (y) =>
          x.source === y.source &&
          x.label === y.label &&
          y.rank === x.rank &&
          y.signature,
      )
    )
      x.signature = true;
  s.spells = [...s.spells.filter((x) => x.grant !== "Class"), ...emitted];
  if (
    role === "Witch" ||
    [
      "Familiar",
      "Alchemical Familiar",
      "Leshy Familiar",
      "Elemental Familiar",
      "Animal Accomplice",
      "Rat Familiar",
    ].some((x) => feats.has(x))
  ) {
    if (!s.familiar) {
      s.familiar = {
        name: "Familiar",
        hp: 5 * level,
        max: 5 * level,
        abilities: "",
        notes: "",
      };
      diff("Familiar", null, 5 * level + " HP");
    } else if (
      oldLevel &&
      s.familiar.max ===
        (abilitiesOf(s.familiar.abilities).includes("Tough") ? 7 : 5) *
          oldLevel &&
      oldLevel !== level
    ) {
      const rate = s.familiar.max / oldLevel;
      diff("Familiar maximum HP", s.familiar.max, rate * level);
      s.familiar.max = rate * level;
      if (s.familiar.hp) s.familiar.hp += rate * (level - oldLevel);
    }
  }
}
