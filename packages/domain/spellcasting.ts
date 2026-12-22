import { classes, type Attribute } from "../content/creation.ts";
import type { Spell } from "./model.ts";
import type { Progress } from "./progression.ts";
import { hasQi } from "./qi.ts";

const innate = (spell: Spell) => /\binnate\b/i.test(spell.source);
const keys: Partial<Record<string, Attribute>> = {
  Champion: "Cha",
  Ranger: "Wis",
  Monk: "Wis",
  Magus: "Int",
  "Blessed One": "Cha",
  Beastmaster: "Cha",
};

// Remaster spell attacks and DCs share proficiency across sources. An
// attribute, in contrast, belongs to the source of the particular spell.
export function spellcasting(
  role: string,
  p: Progress,
  level: number,
  spell?: Spell,
  known: Spell[] = [],
) {
  const has = (label: string) => p.feats.some((f) => f.label === label);
  const dual = p.origin?.dual;
  const all = spell ? [...known, spell] : known;
  const trained = (owner: string, path: string) => {
    const fromClass = all.some(
      (x) =>
        x.source.startsWith(owner + " · ") &&
        x.cost === "Focus Points" &&
        (owner === "Monk"
          ? /Focus|Qi/.test(x.source)
          : x.source.includes("Warden")),
    );
    const track =
      (owner === "Ranger" && (has("Initiate Warden") || fromClass)) ||
      (owner === "Monk" && (hasQi(p) || fromClass)) ||
      ["Champion", "Magus", "Summoner"].includes(owner)
        ? [9, 17]
        : owner === "Cleric" && /warpriest/i.test(path)
          ? [11, 19]
          : Object.hasOwn(classes, owner) && classes[owner].slots
            ? [7, 15, 19]
            : [];
    return 1 + track.filter((n) => n <= level).length;
  };
  const rank = Math.max(
    trained(role, p.path),
    dual ? trained(dual.role, dual.path) : 0,
    level >= 12 && all.some(innate) ? 2 : 0,
    ...p.feats.map((f) =>
      /^Master .* Spellcasting$/.test(f.label)
        ? 3
        : /^Expert .* Spellcasting$/.test(f.label)
          ? 2
          : 0,
    ),
  );
  const psychicKey =
    role === "Psychic"
      ? p.key
      : dual?.role === "Psychic"
        ? dual.key
        : p.attributes.Int >= 2
          ? "Int"
          : "Cha";
  if (spell && innate(spell)) {
    const ancestral =
      has("Ancestral Mind") &&
      (/\b(ancestry|heritage)\b/i.test(spell.source) ||
        (spell.grant === "Class" && !spell.source.includes("Blessed ·")));
    const thoughtform =
      ancestral &&
      p.attributes[psychicKey] > p.attributes.Cha &&
      !spell.attribute;
    return {
      rank,
      source: thoughtform ? "Ancestral Mind" : "Innate",
      attr: spell.attribute ?? (thoughtform ? psychicKey : "Cha"),
    };
  }
  const pool = spell?.cost?.match(/^(.+) · (?:Rank |R)\d+/)?.[1];
  const source = (pool ?? spell?.source.split(" · ")[0] ?? role).replace(
    / (?:Dedication|Archetype|\d+)$/,
    "",
  );
  let owner =
    source === "Curriculum"
      ? "Wizard"
      : source === "Apparition"
        ? "Animist"
        : source;
  // Older rosters prefixed every class grant with the primary class.
  if (spell?.grant === "Class" && spell.cost === "Focus Points") {
    if (
      has("Blessed One Dedication") &&
      ["Lay on Hands", "Protector’s Sacrifice"].includes(spell.label) &&
      owner !== "Champion"
    )
      owner = "Blessed One";
    if (has("Heal Animal") && spell.label === "Heal Animal")
      owner = "Beastmaster";
  }
  const ownerKey =
    owner === role
      ? p.key
      : owner === dual?.role
        ? dual.key
        : owner === "Psychic"
          ? psychicKey
          : Object.hasOwn(classes, owner) && classes[owner].slots
            ? classes[owner].keys[0]
            : p.key;
  return {
    rank,
    source: owner,
    attr:
      spell?.attribute ??
      (Object.hasOwn(keys, owner) ? keys[owner]! : ownerKey),
  };
}
