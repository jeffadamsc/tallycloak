import { wildFeatures } from "./wild.ts";
import { domainSpell } from "../content/domains.ts";
import { otherState } from "./dual.ts";
import { reconcilePets, familiarLoad } from "./companions.ts";
import { qiSpells } from "./qi.ts";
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
  if (d.apprentice?.cantrips) {
    const a = d.apprentice;
    for (const label of a.cantrips ?? [])
      emitted.push({
        label,
        rank: 0,
        cost: null,
        grant: "Class",
        source:
          a.role + " · " + optionsFor(a.role, a.path).tradition + " apprentice",
        attribute: a.attribute,
      });
  }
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
    owner = role,
  ) {
    emitted.push({
      label,
      source: owner + " · " + source,
      rank,
      cost,
      grant: "Class",
    });
  }
  const focus = (label: string, owner = role) =>
    grant(label, "Focus", highest, "Focus Points", owner);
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
  if (!secondary) {
    const choices = wildFeatures(p);
    const source = (tradition: string) =>
      d.ancestry + " · " + tradition + " innate";
    const innate = (
      label: string,
      tradition: string,
      rank = 0,
      pool = label,
    ) => {
      if (!label) return;
      if (rank) daily(pool, 1);
      grant(label, source(tradition), rank, rank ? pool : null);
    };
    if (p.heritage === "Ghost Bull Minotaur") innate("Know the Way", "Occult");
    const speaker = choices["Speaker tradition"];
    const magiphage = choices["Magiphage tradition"];
    if (p.heritage === "Budding Speaker Centaur")
      innate(choices["Speaker cantrip"], speaker);
    if (feats.has("Sequestered Spell"))
      innate(choices["Sequestered cantrip"], magiphage);
    if (feats.has("Pantheon Magic"))
      innate(choices["Pantheon cantrip"], "Divine");
    if (feats.has("Awakened Magic"))
      innate(choices["Awakened cantrip"], "Primal");
    if (feats.has("Emissary Assistance")) {
      innate("Feet to Fins", "Primal", 3);
      innate("Water Breathing", "Primal", 3);
    }
    if (feats.has("Animal Summoner"))
      innate("Summon Animal", "Primal", highest);
    if (feats.has("Fearsome Form")) innate("Mask of Terror", "Primal", 7);
    if (feats.has("Speaker in Training"))
      innate(speaker === "Divine" ? "Bless" : "Fleet Step", speaker, 1);
    if (feats.has("Mentor of Legends")) innate("Heroism", "Divine", 3);
    if (feats.has("Speaker's Defense"))
      for (const name of speaker === "Divine"
        ? ["Share Life", "Status"]
        : ["Entangling Flora", "Environmental Endurance"])
        innate(name, speaker, 2);
    if (feats.has("Miraculous Medic")) innate("Breath of Life", "Primal", 5);
    if (feats.has("Merge with the Source"))
      innate(choices["Speaker form"], speaker, 7);
    if (feats.has("Apprentice Sea Witch")) {
      innate("Create Water", "Primal", 1, "Apprentice Sea Witch");
      innate("Hydraulic Push", "Primal", 1, "Apprentice Sea Witch");
    }
    if (feats.has("Sea Witch")) {
      innate("Aqueous Orb", "Primal", 5);
      innate("Control Water", "Primal", 5);
    }
    if (feats.has("Labyrinthine Echoes"))
      innate("Ventriloquism", "Occult", level >= 7 ? 2 : 1);
    if (feats.has("Siphon Torment")) innate("Claim Curse", "Divine", 3);
    if (feats.has("Into the Labyrinth")) innate("Quandary", "Occult", 8);
    if (feats.has("Nodal Regeneration")) innate("Regenerate", magiphage, 7);
    if (Object.values(choices).includes("Glowing wings"))
      innate("Fly", magiphage, 4);
  }
  const oldLevel = previous?.build.level ?? 0;
  if (!secondary && feats.has("Domain Initiate")) {
    const domain =
      d.features?.Domain ??
      p.journal.find((j) => j.selection?.features?.Domain)?.selection?.features
        ?.Domain;
    const spell = domain && domainSpell.get(domain);
    // Older clerics may already have added the spell and a custom Refocus
    // resource by hand. Keep those records and the points already spent.
    if (
      spell &&
      !s.spells.some(
        (x) =>
          !x.grant &&
          x.label.trim().replaceAll("’", "'").toLowerCase() ===
            spell.toLowerCase() &&
          s.pools.some(
            (pool) => pool.label === x.cost && pool.recovery === "Refocus",
          ),
      )
    )
      focus(spell, "Cleric");
  }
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
    focus("Lay on Hands", "Blessed One");
  if (!secondary && feats.has("Blessed Sacrifice"))
    focus("Protector’s Sacrifice", "Blessed One");
  if (
    !secondary &&
    feats.has("Heal Animal") &&
    !(role === "Druid" && path === "Animal") &&
    !(d.dual?.role === "Druid" && d.dual.path === "Animal")
  )
    focus("Heal Animal", "Beastmaster");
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
  if (role === "Animist") {
    const primary = d.features?.["Primary apparition"];
    if (primary && Object.hasOwn(vessels, primary)) focus(vessels[primary]);
    for (let i = 1; i <= highest; i++) {
      const capacity = (n: number) =>
        n >= 10 && i <= Math.ceil(n / 2) - 2 ? 2 : 1;
      const label = "Apparition · Rank " + i;
      // Older generated pools granted a second slot one rank too high.
      const legacy =
        oldLevel >= 10 &&
        i === Math.ceil(oldLevel / 2) - 1 &&
        s.pools.some((x) => x.label === label && x.max === 2);
      daily(label, capacity(level), legacy ? 2 : capacity(oldLevel));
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
  if (!secondary) {
    const qi = qiSpells(p);
    if (qi.tradition)
      for (const label of qi.labels)
        grant(label, qi.tradition + " Focus", highest, "Focus Points", "Monk");
  }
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
      if (!s.pools.includes(pool)) s.pools.push(pool);
    }
    emitted.push(...other.spells.filter((x) => x.grant === "Class"));
  }
  const prior = s.spells.filter((x) => x.grant === "Class");
  if (!secondary) {
    // Count spells from both classes and dedications once. Psychic amps and
    // additional apparitions can grant capacity beyond the spells displayed.
    const focusCapacity = (spells: Spell[], n: number) => {
      const focus = spells.filter((x) => x.cost === "Focus Points");
      let count = focus.length;
      for (const owner of [role, d.dual?.role]) {
        const minimum =
          owner === "Psychic"
            ? n >= 5
              ? 3
              : 2
            : owner === "Animist"
              ? n >= 15
                ? 3
                : n >= 7
                  ? 2
                  : 1
              : 0;
        if (minimum && n) {
          const displayed = focus.filter((x) =>
            x.source.startsWith(owner + " · "),
          ).length;
          count += Math.max(0, minimum - displayed);
        }
      }
      return Math.min(3, count);
    };
    const manual = s.spells.filter((x) => x.grant !== "Class");
    const before = focusCapacity(
      previous?.spells ?? s.spells,
      oldLevel || level,
    );
    const max = focusCapacity([...manual, ...emitted], level);
    const pool = s.pools.find((x) => x.label === "Focus Points");
    if (!pool && max) {
      s.pools.push({
        label: "Focus Points",
        current: max,
        max,
        recovery: "Refocus",
      });
      diff("Focus Points", 0, max);
    } else if (pool && max !== pool.max && before !== max) {
      if (pool.max !== before || pool.recovery !== "Refocus")
        warnings.push(
          "Custom focus resources preserved. Check their spells and capacity.",
        );
      else if (max) {
        diff("Focus capacity", pool.max, max);
        pool.current = Math.max(0, pool.current + max - pool.max);
        pool.max = max;
      } else {
        s.pools = s.pools.filter((x) => x !== pool);
        diff("Focus Points", pool.max, 0);
      }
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
    } else advanceFamiliar(s, oldLevel, diff);
  }
}

export function advanceFamiliar(s: State, oldLevel: number, diff: Diff) {
  const f = s.familiar;
  if (!f || !oldLevel || oldLevel === s.build.level) return;
  const rate = familiarLoad(s, f).names.includes("Tough") ? 7 : 5;
  if (f.max !== rate * oldLevel) return;
  const max = rate * s.build.level;
  const hp = f.hp ? Math.max(0, f.hp + max - f.max) : 0;
  diff("Familiar maximum HP", f.max, max);
  diff("Familiar HP", f.hp, hp);
  f.max = max;
  f.hp = hp;
}
