import {
  Help,
  HintButton,
  ancestryHelp,
  attributeHelp,
  backgroundHelp,
  choiceHelp,
  featHelp,
  pathHelp,
  skillHelp,
} from "./build-help.tsx";
import {
  apprentice,
  apprenticeCantrips,
  apprenticeBenefit,
  martialWeapons,
} from "../../packages/domain/apprentice.ts";
import { prerequisiteSkills } from "../../packages/domain/skill-options.ts";
import { Select } from "./dropdown.tsx";
import { DraftGate, useBuildDraft } from "./build-draft.tsx";
import { BuildDetails } from "./build-details.tsx";
import type {
  BuildDraft,
  DraftRecord,
} from "../../packages/domain/build-draft.ts";
import {
  profile as validProfile,
  titles,
  type Profile,
} from "../../packages/domain/profile.ts";
import {
  domainOptions,
  domainSpell,
  deityDomains,
} from "../../packages/content/domains.ts";
import {
  versatile,
  heritageNote,
  localHeritages,
  mixed,
} from "../../packages/content/heritages.ts";
import { Treasure, Loadout, GearSummary } from "./starting.tsx";
import { stockByName } from "../../packages/content/gear.ts";
import { gearRating } from "../../packages/domain/gear-browser.ts";
import { stats } from "../../packages/domain/engine.ts";
import {
  variants,
  variantKeys,
  boosted,
  assignments,
  skillOptions,
  automatic,
} from "../../packages/domain/variants.ts";
import { useState, useRef } from "react";
import {
  attributes,
  attrName,
  ancestries,
  backgrounds,
  backgroundInfo,
  classes,
  paths,
  skillKey,
  skillFeats,
  ranks,
  flexibleLore,
  loreChoices,
  type Attribute,
} from "../../packages/content/creation.ts";
import {
  applyArchetypeRanks,
  unavailableDedications,
  dedicationPrereqs,
  dedicationOptions,
  grantOptions,
  archetypeEntry,
} from "../../packages/domain/archetypes.ts";
import { optionsFor, theses } from "../../packages/content/options.ts";
import {
  decisions,
  missingRequirement,
  selectionOf,
} from "../../packages/domain/decisions.ts";
import { classFeature } from "../../packages/content/features.ts";
import { qiSpells } from "../../packages/domain/qi.ts";
import {
  staminaFeats,
  simpleWeapons,
  staminaRequirement,
  allowedKeys,
  advanceNeeds,
  creationSlots,
  classInfo,
  classTraining,
  levelAttributes,
  maxRank,
  skillChoices,
  startingMods,
  slotsAt,
  trainingCount,
  suggestedFeats,
} from "../../packages/domain/builder.ts";
import {
  assemble,
  classOrigin,
  takeClass,
  nextLevel,
  eligible,
  fillSkills,
  firstChoices,
  secondClass,
  savedPlanIssue,
  granted,
  recommend,
  skillPool,
  propose,
  unique,
} from "../../packages/domain/planner.ts";
import type {
  Advancement,
  Creation,
  Slot,
  Foundation,
} from "../../packages/domain/progression.ts";
import { plus, type State } from "../../packages/domain/model.ts";
import type { View } from "../../packages/storage/store.ts";
import { useApp, useRoster, api } from "./shared.tsx";
import { Icon } from "./icons.tsx";

import {
  allowance,
  outfit,
  startingPrice,
  startingCeiling,
  itemGrants,
  treasureSlots,
  permanentItem,
  suggestions,
  type Starting,
} from "../../packages/domain/starting.ts";
import { moneyText } from "../../packages/domain/economy.ts";
import { SpellPicks, selectedMagic, revisedMagic } from "./spells.tsx";
import {
  spontaneous,
  suggestMagic,
  type MagicRank,
} from "../../packages/domain/spells.ts";
import { groups, strikes, ammoOptions } from "../../packages/domain/strikes.ts";
const basics = Object.keys(skillKey);
const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const toggle = <T,>(xs: T[], x: T) =>
  xs.includes(x) ? xs.filter((v) => v !== x) : [...xs, x];
export function Modifiers({
  data,
  missing = [],
}: {
  data?: Pick<Foundation, "attributes" | "partial" | "key"> & {
    origin?: Creation;
  };
  missing?: Attribute[];
}) {
  return (
    <div className="abilitystrip">
      {attributes.map((k) => {
        const unknown = !data || missing.includes(k);
        const pending = !unknown && data.partial.includes(k);
        const key =
          !data?.origin?.levelZero &&
          (data?.key === k || data?.origin?.dual?.key === k);
        return (
          <div key={k} className={key ? "keyability" : ""}>
            <span>{attrName[k]}</span>
            <strong>{unknown ? "—" : plus(data.attributes[k])}</strong>
            <small>
              {[key ? "Key" : "", pending ? "Partial boost" : ""]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
        );
      })}
    </div>
  );
}
export function AttributeSources({ s }: { s: State }) {
  const p = s.progress;
  if (!p?.origin && s.importedBoosts?.length) {
    const entries = [
      ...s.importedBoosts,
      ...(p?.journal ?? []).flatMap((x) =>
        x.selection?.boosts.length
          ? [{ source: "Level " + x.level, attributes: x.selection.boosts }]
          : [],
      ),
    ];
    return (
      <details className="sourcebreak">
        <summary>Attribute history from import</summary>
        <div className="sourcegrid">
          {entries.map((row, i) => (
            <div key={i}>
              <span>{row.source}</span>
              <b>
                {row.attributes
                  .map((k) => (row.source === "Flaws" ? "−1 " + k : k))
                  .join(" · ")}
              </b>
            </div>
          ))}
        </div>
        <small>
          Imported totals and confirmed corrections take precedence. The history
          includes boosts through the current level.
        </small>
      </details>
    );
  }
  if (!p?.origin) return null;
  const d = p.origin,
    a = ancestries[d.ancestry];
  const sources = [
    ["Ancestry", d.ancestryBoosts],
    ["Background", d.backgroundBoosts],
    ...(d.levelZero
      ? []
      : [
          [
            "Class",
            [
              d.key,
              ...(d.dual?.boost && d.dual.key !== d.key ? [d.dual.key] : []),
            ],
          ] as const,
        ]),
    ["Free", d.freeBoosts],
    ...p.journal
      .filter((i) => i.selection?.boosts.length)
      .map((i) => ["Level " + i.level, i.selection!.boosts] as const),
  ] as const;
  const flaws = [
    ...(d.flaws ?? []),
    ...(!d.alternate && a?.flaw ? [a.flaw] : []),
  ];
  return (
    <details className="sourcebreak">
      <summary>How attributes were calculated</summary>
      <div className="sourcegrid">
        {sources.map(([tag, ks]) => (
          <div key={tag}>
            <span>{tag}</span>
            <b>{ks.join(" · ")}</b>
          </div>
        ))}
        {!!flaws.length && (
          <div>
            <span>Flaws</span>
            <b>{flaws.map((k) => "−1 " + k).join(" · ")}</b>
          </div>
        )}
      </div>
      <small>
        Each boost adds 1 up to +4. Beyond that, two boosts add 1. A pending
        boost has no effect on rolls.
      </small>
    </details>
  );
}
function Pick({
  label,
  value,
  options,
  change,
  other = false,
  locked = [],
  revisit,
  group,
  disabled = false,
  describe,
}: {
  label: string;
  value: string;
  options: readonly string[];
  change: (s: string) => void;
  other?: boolean;
  locked?: { name: string; reason: string; revisit?: boolean }[];
  revisit?: () => void;
  group?: (name: string) => string;
  disabled?: boolean;
  describe?: (name: string) => string;
}) {
  const groups = new Map<string, string[]>();
  if (group)
    for (const x of options) {
      const label = group(x);
      if (!groups.has(label)) groups.set(label, []);
      groups.get(label)!.push(x);
    }
  const manual = other && !!value && !options.includes(value);
  const detail = (name: string) => describe?.(name) ?? choiceHelp(label, name);
  const selectedHelp = manual
    ? "This is a custom choice. Verify its benefits and prerequisites with your GM."
    : detail(value);
  const reason = disabled
    ? "This choice belongs to the original character. Start a new build to change it."
    : undefined;
  const [write, setWrite] = useState(false);
  const [term, setTerm] = useState("");
  const search = useRef<HTMLDetailsElement>(null);
  const control = useRef<HTMLSelectElement>(null);
  const byDescription = ["Class", "Second class", "Apprentice class"].includes(
    label,
  );
  const words = term.toLowerCase().trim().split(/\s+/);
  const matches = (o: string) => {
    if (!words[0]) return true;
    const searchable = [o, group?.(o), byDescription ? detail(o) : ""]
      .join(" ")
      .toLowerCase();
    return words.every((word) => searchable.includes(word));
  };
  const filtered = options.filter(matches),
    unavailable = locked.filter((x) => matches(x.name));
  return (
    <div className="pickfield">
      <label>
        <span className="pick-label">{label}</span>
        <Select
          ref={control}
          aria-label={label}
          disabled={disabled}
          value={manual || (write && !value) ? "!" : value}
          onChange={(e) => {
            const free = e.target.value === "!";
            setWrite(free);
            change(free ? "" : e.target.value);
          }}
        >
          {!value && <option value="">Choose…</option>}
          {group
            ? Array.from(groups).map(([name, list]) => (
                <optgroup label={name} key={name}>
                  {list.map((o) => (
                    <option key={o} value={o} data-detail={detail(o)}>
                      {o}
                    </option>
                  ))}
                </optgroup>
              ))
            : options.map((o) => (
                <option key={o} value={o} data-detail={detail(o)}>
                  {o}
                </option>
              ))}
          {other && <option value="!">Other · verify manually</option>}
        </Select>
        {other && (manual || (write && !value)) && (
          <input
            aria-label={label + " name"}
            placeholder="Enter choice"
            maxLength={140}
            value={value}
            onChange={(e) => change(e.target.value)}
          />
        )}
      </label>
      {(selectedHelp || reason) && (
        <Help
          label={label}
          hint={[value || label, reason, selectedHelp]
            .filter(Boolean)
            .join("\n")}
        />
      )}
      {reason && <small>{reason}</small>}
      {value &&
        !reason &&
        selectedHelp &&
        (["Class", "Second class", "Ancestry", "Heritage", "Domain"].includes(
          label,
        ) ||
          label.endsWith(" feat")) && <small>{selectedHelp}</small>}
      {!disabled &&
        (options.length > 12 ||
          locked.length > 0 ||
          label.endsWith(" feat")) && (
          <details
            className="findchoice"
            ref={search}
            onToggle={(e) => {
              if (!e.currentTarget.open) setTerm("");
            }}
          >
            <summary aria-label={"Browse " + label}>
              Browse {options.length} choices
              {locked.length > 0 ? " · " + locked.length + " unavailable" : ""}
            </summary>
            <input
              type="search"
              aria-label={"Find " + label}
              value={term}
              onChange={(e) => setTerm(e.target.value)}
              placeholder={
                byDescription
                  ? "Find by name or description"
                  : group
                    ? "Find by name or group"
                    : "Find by name"
              }
            />
            <div>
              {filtered.map((x) => (
                <button
                  type="button"
                  aria-pressed={x === value}
                  aria-label={x}
                  aria-description={detail(x)}
                  key={x}
                  onClick={() => {
                    setWrite(false);
                    change(x);
                    setTerm("");
                    if (search.current) search.current.open = false;
                    control.current?.focus();
                  }}
                >
                  {x}
                  {group && <small>{group(x)}</small>}
                  {detail(x) && <small>{detail(x)}</small>}
                </button>
              ))}
              {unavailable.map((x) => (
                <p key={x.name}>
                  {x.name}
                  <small>{x.reason}</small>
                  <small>{detail(x.name)}</small>
                  {revisit && x.revisit && (
                    <button type="button" className="link" onClick={revisit}>
                      Review level 1
                    </button>
                  )}
                </p>
              ))}
              {!filtered.length && !unavailable.length && (
                <small>
                  {byDescription
                    ? "No matching classes. Try a different name or description."
                    : "No matches for this level."}
                </small>
              )}
            </div>
          </details>
        )}
    </div>
  );
}
function DomainPick({
  deity,
  value,
  change,
}: {
  deity?: string;
  value?: string;
  change: (name: string) => void;
}) {
  const { known, options, missing } = domainOptions(deity);
  return (
    <div>
      <Pick
        label="Domain"
        value={value && options.includes(value) ? value : ""}
        options={options}
        change={change}
        describe={(name) =>
          name
            ? domainSpell.get(name) +
              " · Spend 1 Focus Point. Refocus to recover it."
            : "Choose a domain for Domain Initiate."
        }
      />
      <small>
        {known
          ? "Domains granted by " + known + "."
          : "Confirm your deity’s domains with your GM."}
        {missing.length > 0 && " Outside this catalog · " + missing.join(", ")}
      </small>
    </div>
  );
}
function Picks({
  origin,
  stamina,
  slots,
  attrs,
  role: primary,
  dual,
  ancestry,
  heritage,
  level,
  skills,
  taken,
  choices,
  update,
  style,
  multiclass = [],
  unavailable = [],
  revisit,
  path: primaryPath,
}: {
  origin?: Creation;
  stamina?: { unlimited: boolean };
  dual?: Creation["dual"];
  slots: Slot[];
  attrs: Record<Attribute, number>;
  role: string;
  ancestry: string;
  heritage: string;
  level: number;
  skills: Record<string, number>;
  taken: string[];
  choices: Advancement["choices"];
  update: (selection: Advancement["choices"]) => void;
  style?: string;
  multiclass?: string[];
  unavailable?: ReturnType<typeof unavailableDedications>;
  revisit?: () => void;
  path: string;
}) {
  return (
    <div className="pickgrid">
      {slots.map((slot) => {
        const owner = slot === "Second class" ? dual : undefined;
        const role = owner?.role ?? primary,
          path = owner?.path ?? primaryPath;
        const chosen = [
          ...taken,
          ...slots.filter((k) => k !== slot).map((k) => choices[k] || ""),
        ];
        const options = eligible(
          slot,
          role,
          ancestry,
          level,
          skills,
          chosen,
          style,
          path,
          attrs,
          heritage,
          origin,
        );
        if (stamina)
          options.push(
            ...staminaFeats.filter(
              (x) =>
                !chosen.includes(x) &&
                !(x === "Steel Your Resolve" && stamina.unlimited) &&
                !staminaRequirement(
                  x,
                  slot,
                  level,
                  prerequisiteSkills(
                    skills,
                    chosen,
                    origin ?? { role, path },
                    true,
                  ),
                  style,
                ),
            ),
          );
        if (slot === "Class" || slot === "Second class" || slot === "Archetype")
          options.push(
            ...multiclass.filter(
              (x) =>
                !slots.some(
                  (other) =>
                    other !== slot &&
                    choices[other] &&
                    (choices[other] === x ||
                      (archetypeEntry(choices[other]!)?.feat ??
                        choices[other]) === archetypeEntry(x)?.feat),
                ),
            ),
          );
        const locked = unique(
          suggestedFeats(slot, role, ancestry, level, heritage),
        )
          .filter((x) => !options.includes(x))
          .map((name) => {
            const needed = missingRequirement(name, role, path, chosen, attrs, {
              skills,
              slot,
              classSkill: style,
              level,
              origin,
            });
            const skill = skillFeats[name];
            const reason = chosen.some(
              (x) =>
                x.toLowerCase() === name.toLowerCase() ||
                archetypeEntry(x)?.feat === name,
            )
              ? "Already selected or granted"
              : needed
                ? "Requires " + needed
                : skill && (skills[skill[0]] ?? 0) < skill[1]
                  ? "Requires " + ranks[skill[1]] + " in " + skill[0]
                  : name === "Snare Setter" && !skills.Crafting
                    ? "Requires trained in Crafting"
                    : ["Natural Skill", "Nocturnal Tripkee"].includes(name) &&
                        level > 1
                      ? "Choose at level 1"
                      : "Unavailable in this slot";
            return { name, reason };
          });
        if (
          slot === "Archetype" ||
          slot === "Class" ||
          slot === "Second class"
        ) {
          locked.push(...unavailable);
        }
        const earlier = new Set(
          level > 1
            ? suggestedFeats(slot, role, ancestry, level - 1, heritage)
            : [],
        );
        function group(name: string) {
          if (staminaFeats.includes(name)) return "Stamina";
          const entry = archetypeEntry(name);
          if (entry) return entry.path.role + " archetype";
          const skill = skillFeats[name];
          if (skill) return skill[0];
          if (slot === "General" || slot === "Bonus general")
            return "General feats";
          return earlier.has(name) ? "Earlier levels" : "Level " + level;
        }
        options.sort(
          (a, b) =>
            Number(!!archetypeEntry(a)) - Number(!!archetypeEntry(b)) ||
            Number(earlier.has(a)) - Number(earlier.has(b)) ||
            a.localeCompare(b),
        );
        return (
          <Pick
            group={group}
            locked={locked}
            revisit={revisit}
            key={slot + role + ancestry}
            label={slot + " feat"}
            describe={(x) => {
              const entry = archetypeEntry(x);
              return entry && !entry.requires
                ? dedicationPrereqs(entry.path)
                : featHelp(x, role);
            }}
            options={options}
            value={choices[slot] ?? ""}
            change={(x) => update({ ...choices, [slot]: x })}
            other
          />
        );
      })}
    </div>
  );
}
function BoostGrid({ d, set }: { d: Creation; set: (d: Creation) => void }) {
  const a = ancestries[d.ancestry],
    b = backgroundInfo(d);
  const fixed = d.alternate ? [] : a.boosts,
    flaw = d.alternate ? undefined : a.flaw;
  const keys = allowedKeys(d.role, d.path),
    mods = startingMods(d);
  const patch = (x: Partial<Creation>) => set(fillSkills({ ...d, ...x }));
  const limits = {
    ancestryBoosts: flaw ? 3 : 2,
    backgroundBoosts: b.boosts,
    freeBoosts: 4,
  };
  const flags = (field: keyof typeof limits, k: Attribute) => {
    const selected = d[field].includes(k),
      lock = field === "ancestryBoosts" && fixed.includes(k);
    const needs =
      field === "backgroundBoosts" &&
      d.backgroundBoosts.length === b.boosts - 1 &&
      !d.backgroundBoosts.some((k) => b.options.includes(k)) &&
      !b.options.includes(k);
    const disabled =
      lock || (!selected && (d[field].length >= limits[field] || needs));
    const label =
      field === "ancestryBoosts"
        ? "Ancestry"
        : field === "backgroundBoosts"
          ? "Background"
          : "Free";
    return (
      <HintButton
        type="button"
        aria-label={label + " " + attrName[k]}
        aria-pressed={selected}
        disabled={disabled}
        hint={
          attributeHelp(k) +
          " " +
          (lock
            ? "Fixed by your " +
              d.ancestry +
              " ancestry. Choose two free ancestry boosts below to replace fixed boosts."
            : selected
              ? "Select this +1 to free a " + label.toLowerCase() + " boost."
              : disabled
                ? needs
                  ? "Reserve the last boost for " +
                    b.options.map((x) => attrName[x]).join(" or ") +
                    "."
                  : "All " +
                    label.toLowerCase() +
                    " boosts are in use. Remove a highlighted +1 in this column first."
                : "Add a +1 " + label.toLowerCase() + " boost.")
        }
        onClick={() => patch({ [field]: toggle(d[field], k) })}
      >
        {selected ? "+1" : "–"}
        {field === "ancestryBoosts" && flaw === k ? " −1" : ""}
      </HintButton>
    );
  };
  const head = (title: string, field: keyof typeof limits) => (
    <span>
      {title}
      <small>
        {d[field].length}/{limits[field]}
      </small>
    </span>
  );
  return (
    <div className="fieldblock" data-section="Attributes">
      <div className="planheading">
        <h3>Attribute boosts</h3>
        <button
          type="button"
          className="link"
          onClick={() => {
            const r = recommend(d);
            patch({
              ancestryBoosts: r.ancestryBoosts,
              backgroundBoosts: r.backgroundBoosts,
              freeBoosts: r.freeBoosts,
              flaws: [],
            });
          }}
        >
          Suggest boosts
        </button>
      </div>
      <small>
        {d.background} grants{" "}
        {b.boosts === 3
          ? "two free boosts and a third assigned by the GM"
          : b.options.map((x) => attrName[x]).join(" or ") +
            (b.boosts === 2 ? " and one free boost" : "")}
        . Select a highlighted boost to move it.
      </small>
      <div className="boostmatrix">
        <div className="boosthead">
          <span>Attribute</span>
          {head("Ancestry", "ancestryBoosts")}
          {head("Background", "backgroundBoosts")}
          <span>
            Class<small>Key</small>
          </span>
          {head("Free", "freeBoosts")}
          <span>Total</span>
        </div>
        {attributes.map((k) => (
          <div key={k}>
            <span>{attrName[k]}</span>
            {flags("ancestryBoosts", k)}
            {flags("backgroundBoosts", k)}
            <HintButton
              hint={
                attributeHelp(k) +
                " " +
                (d.levelZero
                  ? "Level 0 characters have no class boost."
                  : keys.length === 1
                    ? "Your " +
                      d.role +
                      " class fixes the boost in " +
                      attrName[keys[0]] +
                      "."
                    : !keys.includes(k)
                      ? "Your class allows " +
                        keys.map((x) => attrName[x]).join(" or ") +
                        "."
                      : "Choose this as your key attribute.")
              }
              type="button"
              aria-label={"Class " + attrName[k]}
              aria-pressed={
                !d.levelZero &&
                (k === d.key || !!(d.dual?.boost && d.dual.key === k))
              }
              disabled={!!d.levelZero || !keys.includes(k) || keys.length === 1}
              onClick={() => patch({ key: k })}
            >
              {!d.levelZero &&
              (d.key === k || (d.dual?.boost && d.dual.key === k))
                ? "+1"
                : "–"}
            </HintButton>
            {flags("freeBoosts", k)}
            <strong>{plus(mods[k])}</strong>
          </div>
        ))}
      </div>
      {!!a.boosts.length && (
        <label className="row">
          <input
            type="checkbox"
            checked={d.alternate}
            onChange={(e) => {
              const r = recommend({ ...d, alternate: e.target.checked });
              patch({
                alternate: r.alternate,
                ancestryBoosts: r.ancestryBoosts,
                flaws: [],
              });
            }}
          />
          Use two free ancestry boosts
        </label>
      )}
      <details>
        <summary>Voluntary flaws {d.flaws?.join(", ")}</summary>
        <small>
          Each lowers its modifier by one and grants no extra boost.{" "}
          {flaw && attrName[flaw] + " already has an ancestry flaw."}
        </small>
        <div className="wrap">
          {attributes.map((k) => (
            <label className="row" key={k}>
              <input
                type="checkbox"
                checked={d.flaws?.includes(k) ?? false}
                disabled={k === flaw}
                onChange={() => patch({ flaws: toggle(d.flaws ?? [], k) })}
              />
              {attrName[k]}
            </label>
          ))}
        </div>
      </details>
    </div>
  );
}
function Origin({
  d,
  set,
  locked,
  promoting,
}: {
  d: Creation;
  set: (v: Creation) => void;
  locked: boolean;
  promoting?: Creation;
}) {
  const a = ancestries[d.ancestry],
    b = backgroundInfo(d),
    c = classes[d.role];
  const fixed = [...skillPool(d), ...(promoting?.trained ?? [])],
    quota = trainingCount(d);
  const [topic, write] = useState("");
  const patch = (fields: Partial<Creation>) => set({ ...d, ...fields });
  const missingUpgrade =
    d.heritageSkill && !d.trained.includes(d.heritageSkill);
  const revise = (fields: Partial<Creation>) =>
    set(firstChoices({ ...d, ...fields }));
  function setDual(dual: Creation["dual"]) {
    const choices = { ...d.choices };
    delete choices["Second class"];
    const next = { ...d, dual, choices };
    const active = [d.role, dual?.role];
    if (!active.includes("Cleric")) delete next.font;
    if (!active.includes("Wizard")) delete next.thesis;
    if (!active.includes("Champion")) delete next.devotion;
    if (!active.includes("Witch")) delete next.hex;

    set(
      firstChoices({
        ...next,
        features: selectionOf(decisions(next, 1, undefined, d.features)),
      }),
    );
  }
  const trainee = d.apprentice ?? d;
  function changeApprentice(role: string, path?: string) {
    const next = role === "None" ? undefined : apprentice(role, path);
    const classSkills = next
      ? recommend({ ...d, apprentice: next }).classSkills
      : [];
    revise({ apprentice: next, classSkills });
  }
  const other = d.dual;
  function reset(fields: Partial<Creation>) {
    if (promoting && (fields.role || fields.path || fields.key)) {
      const next = classOrigin(
        promoting,
        fields.role ?? d.role,
        fields.role ? undefined : (fields.path ?? d.path),
      );
      set(fields.key ? fillSkills({ ...next, key: fields.key }) : next);
      return;
    }
    const input = { ...d, ...fields };
    if (fields.role === input.dual?.role && fields.role) input.dual = undefined;
    const autoBackground =
      fields.role &&
      d.background ===
        recommend({ role: d.role, key: d.key, path: d.path }).background &&
      !d.backgroundSkill &&
      !d.lore;
    const r = recommend(
      autoBackground ? { ...input, background: undefined } : input,
    );
    const changedRole = fields.role !== undefined || fields.path !== undefined;
    const changeAncestry = fields.ancestry !== undefined;
    const resetBoosts =
      fields.key !== undefined || fields.role !== undefined || r.key !== d.key;
    const choices = { ...d.choices };
    if (changedRole) {
      delete choices.Class;
      delete choices["Bonus class"];
    }
    if (changeAncestry) {
      choices.Ancestry = r.choices.Ancestry;
      delete choices["Bonus ancestry"];
    }
    const next = {
      ...input,
      key: r.key,
      background: r.background,
      font: r.font,
      devotion: r.devotion,
      thesis: r.thesis,
      hex: r.hex,
      heritage: r.heritage,
      path: r.path,
      features: r.features,
      choices,
      trained: fields.role
        ? d.trained.filter((k) => !fixed.includes(k))
        : d.trained,
      classSkills: changedRole ? r.classSkills : d.classSkills,
      ancestryBoosts:
        changeAncestry || resetBoosts ? r.ancestryBoosts : d.ancestryBoosts,
      alternate: changeAncestry || resetBoosts ? r.alternate : d.alternate,
      backgroundBoosts:
        fields.background || resetBoosts
          ? r.backgroundBoosts
          : d.backgroundBoosts,
      freeBoosts: resetBoosts ? r.freeBoosts : d.freeBoosts,
    };
    set(firstChoices(next));
  }
  return (
    <>
      <div className="fieldblock" data-section="Character">
        <h3>Character</h3>
        <small>
          Hover, focus or tap a question mark for help. Open a list to compare
          choices. Dimmed boosts and skills explain what is locked.
        </small>
        <div className="pickgrid">
          <label>
            Character name
            <input
              aria-label="Character name"
              disabled={!!promoting}
              value={d.name}
              maxLength={140}
              placeholder="Name your character"
              onChange={(e) => patch({ name: e.target.value })}
            />
          </label>
          {d.levelZero ? (
            <>
              <Pick
                label="Apprentice class"
                value={d.apprentice?.role ?? "None"}
                options={["None", ...Object.keys(classes).sort()]}
                change={(role) => changeApprentice(role)}
              />
              {d.apprentice && (
                <>
                  {!!paths[trainee.role]?.length && (
                    <Pick
                      label={"Apprentice " + classes[trainee.role].sub}
                      value={trainee.path}
                      options={paths[trainee.role]}
                      change={(path) => changeApprentice(trainee.role, path)}
                    />
                  )}
                  {d.apprentice.weapon && (
                    <Pick
                      label="Trained martial weapon"
                      options={martialWeapons}
                      value={d.apprentice.weapon}
                      change={(weapon) =>
                        patch({ apprentice: { ...d.apprentice!, weapon } })
                      }
                    />
                  )}
                  {d.apprentice.attribute && (
                    <Pick
                      label="Spellcasting attribute"
                      options={["Int", "Cha"]}
                      value={d.apprentice.attribute}
                      change={(attribute) =>
                        patch({
                          apprentice: {
                            ...d.apprentice!,
                            attribute: attribute as Attribute,
                          },
                        })
                      }
                    />
                  )}
                  {d.apprentice.cantrips?.map((spell, i) => (
                    <Pick
                      key={i}
                      label={"Apprentice cantrip " + (i + 1)}
                      value={spell}
                      options={apprenticeCantrips(d.apprentice!).filter(
                        (x) => x !== d.apprentice!.cantrips![1 - i],
                      )}
                      change={(label) =>
                        patch({
                          apprentice: {
                            ...d.apprentice!,
                            cantrips: d.apprentice!.cantrips!.map((x, j) =>
                              i === j ? label : x,
                            ),
                          },
                        })
                      }
                    />
                  ))}
                  <small>{apprenticeBenefit(d.apprentice)}</small>
                </>
              )}
              <Pick
                label="Trained simple weapon"
                value={d.levelZero}
                options={simpleWeapons}
                change={(levelZero) => patch({ levelZero })}
              />
            </>
          ) : (
            <Pick
              label="Class"
              disabled={locked && !promoting}
              value={d.role}
              options={Object.keys(classes).sort()}
              change={(role) =>
                reset({
                  role,
                  path: undefined,
                  key: undefined,
                  alternate: undefined,
                })
              }
            />
          )}
          <Pick
            label="Ancestry"
            describe={(x) => ancestryHelp(x, x === d.ancestry && d.alternate)}
            disabled={locked}
            value={d.ancestry}
            options={Object.keys(ancestries).sort()}
            change={(ancestry) =>
              reset({
                ancestry,
                heritage: undefined,
                alternate: undefined,
                flaws: [],
              })
            }
          />
          <Pick
            label="Heritage"
            disabled={!!promoting}
            key={d.ancestry}
            value={d.heritage}
            options={[
              ...a.heritages,
              ...Array.from(versatile.keys()).filter(
                (h) => mixed.get(h) !== d.ancestry,
              ),
            ]}
            group={(h) =>
              versatile.has(h) ? "Versatile heritages" : d.ancestry
            }
            other
            change={(heritage) => {
              const choices = { ...d.choices };
              if (mixed.has(d.heritage) && d.heritage !== heritage) {
                for (const key of ["Ancestry", "Bonus ancestry"] as const)
                  if (
                    choices[key] &&
                    !suggestedFeats(
                      key,
                      d.role,
                      d.ancestry,
                      1,
                      heritage,
                    ).includes(choices[key]!)
                  )
                    delete choices[key];
              }
              revise({ heritage, choices });
            }}
          />
          <Pick
            label="Background"
            describe={(x) => backgroundHelp(x, d)}
            disabled={!!promoting}
            options={Object.keys(backgrounds).sort()}
            value={d.background}
            change={(background) =>
              reset({ background, backgroundSkill: undefined, lore: undefined })
            }
          />
          {c?.sub && (
            <Pick
              key={d.role}
              label={c.sub}
              describe={(x) => pathHelp(d.role, x)}
              value={d.path}
              options={paths[d.role] ?? []}
              change={(path) => reset({ path })}
              other
            />
          )}
          {!d.levelZero && (
            <Pick
              label="Key attribute"
              options={allowedKeys(d.role, d.path)}
              value={d.key}
              change={(key) =>
                reset({ key: key as Attribute, alternate: undefined })
              }
            />
          )}
          {decisions(d, 1, undefined, d.features)
            .filter((f) => f.label !== "Mythic Calling")
            .map((f) =>
              f.label === "Domain" ? (
                <DomainPick
                  key={f.label}
                  deity={d.deity}
                  value={d.features?.Domain}
                  change={(Domain) =>
                    revise({ features: { ...d.features, Domain } })
                  }
                />
              ) : (
                <Pick
                  key={f.label}
                  {...f}
                  change={(value) =>
                    revise({
                      features: selectionOf(
                        decisions(d, 1, undefined, {
                          ...d.features,
                          [f.label]: value,
                        }),
                      ),
                    })
                  }
                />
              ),
            )}
          {(d.role === "Wizard" || other?.role === "Wizard") && (
            <Pick
              label="Arcane thesis"
              value={d.thesis ?? theses[0]}
              options={theses}
              change={(thesis) => revise({ thesis })}
              other
            />
          )}
          {(["Cleric", "Champion"].includes(d.role) ||
            ["Cleric", "Champion"].includes(other?.role ?? "")) && (
            <label>
              Deity
              <input
                maxLength={140}
                list="deity-options"
                value={d.deity ?? ""}
                placeholder="Confirm deity and granted skill"
                onChange={(e) => {
                  const next = { ...d, deity: e.target.value };
                  set({
                    ...next,
                    features: selectionOf(
                      decisions(next, 1, undefined, d.features),
                    ),
                  });
                }}
              />
              <datalist id="deity-options">
                {[...deityDomains.keys()].map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </label>
          )}
          {(d.role === "Cleric" || other?.role === "Cleric") && (
            <Pick
              label="Divine font"
              value={d.font ?? "Heal"}
              options={["Heal", "Harm"]}
              change={(font) => patch({ font: font as Creation["font"] })}
            />
          )}
          {(d.role === "Champion" || other?.role === "Champion") && (
            <Pick
              label="Devotion spell"
              value={d.devotion ?? "Shields of the Spirit"}
              options={[
                "Shields of the Spirit",
                "Lay on Hands",
                "Touch of the Void",
              ]}
              change={(devotion) =>
                patch({ devotion: devotion as Creation["devotion"] })
              }
            />
          )}
          {(d.role === "Witch" || other?.role === "Witch") && (
            <Pick
              label="Initial hex"
              value={d.hex ?? "Phase Familiar"}
              options={["Phase Familiar", "Patron’s Puppet"]}
              change={(hex) => patch({ hex: hex as Creation["hex"] })}
            />
          )}
          {b.alternatives && (
            <Pick
              label="Background skill"
              value={b.skill}
              options={[backgrounds[d.background].skill, ...b.alternatives]}
              change={(backgroundSkill) => revise({ backgroundSkill })}
            />
          )}
          {flexibleLore.includes(d.background) && (
            <label>
              Background Lore topic
              <input
                value={d.lore ?? b.lore}
                maxLength={100}
                onChange={(e) => patch({ lore: e.target.value })}
              />
            </label>
          )}
          {loreChoices[d.background] && (
            <Pick
              label="Background Lore"
              options={loreChoices[d.background]}
              value={b.lore}
              change={(lore) => patch({ lore })}
            />
          )}
          {skillChoices(trainee.role, trainee.path).map((k, i) =>
            k === "*" || k.includes("/") ? (
              <Pick
                key={i}
                label={"Class skill " + (i + 1)}
                value={d.classSkills[i]}
                options={k === "*" ? basics : k.split("/")}
                change={(v) =>
                  revise({
                    classSkills: d.classSkills.map((x, j) => (i === j ? v : x)),
                  })
                }
              />
            ) : null,
          )}
        </div>
        {locked && (
          <small>
            Class, ancestry and campaign variants are fixed when you edit a
            saved build. To change them, build a new character.
          </small>
        )}
        {d.levelZero && (
          <small>
            Dual Class and level-based Mythic choices unlock when you have a
            class.
          </small>
        )}
        <label className="row">
          <input
            type="checkbox"
            disabled={locked || !!d.levelZero}
            checked={!!other}
            onChange={(e) =>
              setDual(
                e.target.checked
                  ? secondClass(d.role === "Fighter" ? "Wizard" : "Fighter")
                  : undefined,
              )
            }
          />
          Dual Class
        </label>
        {other && (
          <>
            <small>
              With GM approval. Take the better HP and proficiencies. Both
              classes advance together.{" "}
              <a
                href="https://2e.aonprd.com/Rules.aspx?ID=1328"
                target="_blank"
                rel="noreferrer"
              >
                Dual-Class PCs ↗
              </a>
            </small>
            <div className="pickgrid">
              <Pick
                label="Second class"
                disabled={locked}
                value={other.role}
                options={Object.keys(classes)
                  .filter((x) => x !== d.role)
                  .sort()}
                change={(role) => setDual(secondClass(role))}
              />
              {!!paths[other.role]?.length && (
                <Pick
                  disabled={locked}
                  label={"Second · " + (classes[other.role].sub || "Path")}
                  describe={(x) => pathHelp(other.role, x)}
                  options={paths[other.role]}
                  value={other.path}
                  change={(path) =>
                    setDual({
                      ...secondClass(other.role, path),
                      boost: other.boost,
                    })
                  }
                />
              )}
              <Pick
                label="Second key attribute"
                disabled={locked}
                options={allowedKeys(other.role, other.path)}
                value={other.key}
                change={(x) => setDual({ ...other, key: x as Attribute })}
              />
              {skillChoices(other.role, other.path).map((k, i) =>
                k === "*" || k.includes("/") ? (
                  <Pick
                    key={i}
                    disabled={locked}
                    label={"Second class skill " + (i + 1)}
                    value={other.skills[i]}
                    options={k === "*" ? basics : k.split("/")}
                    change={(v) =>
                      setDual({
                        ...other,
                        skills: other.skills.map((x, j) => (i === j ? v : x)),
                      })
                    }
                  />
                ) : null,
              )}
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={other.boost && d.key !== other.key}
                disabled={locked || other.key === d.key}
                onChange={(e) => setDual({ ...other, boost: e.target.checked })}
              />
              Apply a second key attribute boost
            </label>
            <small>
              {other.key === d.key
                ? "Shared key attribute gets one boost."
                : "Confirm the extra boost with your GM."}{" "}
              {other.role} · {classFeature(other.role, 1)}
            </small>
          </>
        )}
        <div className="grant">
          {optionsFor(d.role, d.path).tradition && (
            <small>
              {optionsFor(d.role, d.path).tradition} spellcasting ·{" "}
              {d.role === "Animist"
                ? "Prepared and spontaneous"
                : spontaneous(d.role)
                  ? "Spontaneous"
                  : "Prepared"}
              {d.path === "Draconic" ? " · Assumes an arcane exemplar" : ""}
            </small>
          )}
          {optionsFor(d.role, d.path).reference && (
            <a
              href={
                "https://2e.aonprd.com/" + optionsFor(d.role, d.path).reference
              }
              rel="noreferrer"
              target="_blank"
            >
              {d.path} rules ↗
            </a>
          )}
          <b>
            {[...b.trained, b.lore ? b.lore + " Lore" : "", b.feat]
              .filter(Boolean)
              .join(" · ")}
            {b.id && (
              <small>
                {b.note}{" "}
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={"https://2e.aonprd.com/Backgrounds.aspx?ID=" + b.id}
                >
                  {b.id >= 463 ? "Rare background" : "Background rules"} ↗
                </a>
              </small>
            )}
          </b>
          <small>
            {d.levelZero
              ? "Level 0 · No class boost. Train in Perception, all saves, unarmored defense, unarmed attacks and your simple weapon."
              : d.role + " · " + classFeature(d.role, 1)}
          </small>
        </div>
      </div>
      {!promoting && <BoostGrid d={d} set={set} />}
      <div className="fieldblock" data-section="Skills">
        <div className="planheading">
          <h3>
            Trained skills · {d.trained.length}/{quota}
          </h3>
          <button
            type="button"
            className="link"
            onClick={() => set(fillSkills({ ...d, trained: [] }))}
          >
            Suggest skills
          </button>
        </div>
        <small>
          Class and background training stays selected. Deselect an optional
          skill to replace it.
        </small>
        <div className="skillgrid">
          {unique([...basics, ...d.trained]).map((k) => (
            <HintButton
              hint={
                skillHelp(k) +
                " " +
                (fixed.includes(k)
                  ? "Required by your " +
                    (b.trained.includes(k)
                      ? "background."
                      : d.classSkills.includes(k) || d.dual?.skills.includes(k)
                        ? "class."
                        : "heritage or earlier training.")
                  : d.trained.includes(k)
                    ? "Select to free this training slot."
                    : d.trained.length >= quota
                      ? "No slots left. Deselect an optional trained skill first."
                      : "Select to train this skill.")
              }
              type="button"
              key={k}
              aria-pressed={d.trained.includes(k)}
              disabled={
                fixed.includes(k) ||
                (!d.trained.includes(k) && d.trained.length >= quota)
              }
              onClick={() => patch({ trained: toggle(d.trained, k) })}
            >
              {k}
            </HintButton>
          ))}
        </div>
        {d.trained.length < quota && (
          <div className="row">
            <input
              placeholder="Lore specialty"
              maxLength={120}
              value={topic}
              onChange={(e) => write(e.target.value)}
            />
            <HintButton
              hint={
                topic.trim()
                  ? "Train in this Lore specialty."
                  : "Enter a Lore specialty first."
              }
              type="button"
              disabled={!topic.trim()}
              onClick={() => {
                patch({
                  trained: unique([
                    ...d.trained,
                    topic.trim().replace(/ lore$/i, "") + " Lore",
                  ]),
                });
                write("");
              }}
            >
              Train Lore
            </HintButton>
          </div>
        )}
        {d.heritage === "Skilled Human" && (
          <>
            {missingUpgrade && (
              <small role="status">
                {d.heritageSkill} is no longer trained. Restore that skill or
                choose another for the level 5 upgrade.
              </small>
            )}
            <Pick
              label="Skilled Human · expert at level 5"
              options={d.trained}
              value={missingUpgrade ? "" : (d.heritageSkill ?? "")}
              change={(heritageSkill) => patch({ heritageSkill })}
            />
          </>
        )}
      </div>
      <div className="fieldblock" data-section="Feats">
        <h3>Optional rules</h3>
        {!d.levelZero && !locked && (
          <>
            <label className="row">
              <input
                type="checkbox"
                checked={!!d.stamina}
                onChange={(e) =>
                  patch({ stamina: e.target.checked ? "Standard" : undefined })
                }
              />
              Start with Stamina
            </label>
            {d.stamina && (
              <Pick
                label="Resolve rules"
                value={d.stamina}
                options={["Standard", "Stabilize", "No limit"]}
                change={(value) =>
                  patch({ stamina: value as Creation["stamina"] })
                }
              />
            )}
          </>
        )}
        {(d.mythic || d.mythicTrials) && (
          <small>
            Choose one Mythic progression. Clear the current option to switch
            between levels and trials.
          </small>
        )}
        <label className="row">
          <input
            type="checkbox"
            disabled={locked || !!d.mythic}
            checked={!!d.mythicTrials}
            onChange={(e) => patch({ mythicTrials: e.target.checked })}
          />
          {variants.mythicTrials}
        </label>
        {d.mythicTrials && (
          <small>
            Record trials in Build. Earn a Calling at the first trial, then
            feats and a destiny independently of character level.{" "}
            <a
              href="https://2e.aonprd.com/Rules.aspx?ID=3343"
              target="_blank"
              rel="noreferrer"
            >
              Trial rules ↗
            </a>
          </small>
        )}
        <label className="row">
          <input
            type="checkbox"
            disabled={locked}
            checked={!!d.freeArchetype}
            onChange={(e) => patch({ freeArchetype: e.target.checked })}
          />
          Free Archetype variant
        </label>
        <small>
          With GM approval, add a dedicated archetype slot every even level. A
          normal class slot can also be used for an eligible dedication.
        </small>
        <label className="row">
          <input
            type="checkbox"
            disabled={locked || !!d.mythicTrials || !!d.levelZero}
            checked={!!d.mythic}
            onChange={(e) => {
              const next = { ...d, mythic: e.target.checked };
              patch({
                mythic: next.mythic,
                features: selectionOf(
                  decisions(next, 1, undefined, d.features),
                ),
              });
            }}
          />
          {variants.mythic}
        </label>
        {d.mythic && (
          <>
            <small>
              Start with three Mythic Points in place of Hero Points. Rewrite
              Fate rerolls a skill check or saving throw. Choose a feat each
              even level and a destiny at 12.{" "}
              <a
                target="_blank"
                rel="noreferrer"
                href="https://2e.aonprd.com/Rules.aspx?ID=3320"
              >
                Mythic rules ↗
              </a>
            </small>
            {decisions(d, 1, undefined, d.features)
              .filter((f) => f.label === "Mythic Calling")
              .map((f) => (
                <Pick
                  key={f.label}
                  {...f}
                  change={(value) =>
                    patch({ features: { ...d.features, [f.label]: value } })
                  }
                />
              ))}
          </>
        )}
        {(
          ["paragon", "gradual", "withoutLevel", "automaticBonus"] as const
        ).map((k) => (
          <div key={k}>
            <label className="row">
              <input
                type="checkbox"
                disabled={locked}
                checked={!!d[k]}
                onChange={(e) => revise({ [k]: e.target.checked })}
              />
              {variants[k]}
            </label>
            <small>
              {
                {
                  paragon:
                    "Start with two ancestry feats and add one at each odd level.",
                  gradual:
                    "Choose one distinct attribute per level in each four-boost set.",
                  withoutLevel:
                    "Use rank bonuses only, with −2 when untrained.",
                  automaticBonus:
                    "Gain potency, damage dice and an apex attribute by level. Fundamental runes won’t add to those benefits.",
                }[k]
              }
            </small>
          </div>
        ))}
        <h3>Level {d.levelZero ? 0 : 1} feats</h3>
        {(versatile.has(d.heritage) || localHeritages.has(d.heritage)) && (
          <small>
            {d.heritage} · {heritageNote(d.heritage)}{" "}
            <a
              href={
                localHeritages.has(d.heritage)
                  ? "https://2e.aonprd.com/Heritages.aspx?ID=" +
                    localHeritages.get(d.heritage)!.id
                  : "https://2e.aonprd.com/Ancestries.aspx?ID=" +
                    versatile.get(d.heritage)
              }
              target="_blank"
              rel="noreferrer"
            >
              Check access & feats ↗
            </a>
          </small>
        )}
        <small>Granted · {granted(d).join(" · ")}</small>
        <Picks
          origin={d}
          slots={creationSlots(d).filter((slot) => !promoting?.choices[slot])}
          attrs={startingMods(d)}
          path={d.path}
          role={d.role}
          dual={d.dual}
          ancestry={d.ancestry}
          heritage={d.heritage}
          level={1}
          skills={Object.fromEntries(d.trained.map((k) => [k, 1]))}
          taken={[...granted(d), ...Object.values(promoting?.choices ?? {})]}
          choices={d.choices}
          update={(choices) => revise({ choices })}
        />
      </div>
    </>
  );
}
function AdvanceFields({
  s,
  data,
  set,
  play = false,
  revisit,
}: {
  s: State;
  data: Advancement;
  set: (d: Advancement) => void;
  play?: boolean;
  revisit?: () => void;
}) {
  const level = s.build.level + 1,
    role = s.build.role,
    p = s.progress!,
    needs = advanceNeeds(role, level, data.choices, p.origin);
  const patch = (x: Partial<Advancement>) => set({ ...data, ...x });
  const growth = levelAttributes(p, data.boosts),
    learn = growth.attributes.Int > p.attributes.Int;
  const count =
    needs.increases +
    Number(learn) +
    Number(needs.slots.includes("Stylish tricks"));
  const trained = { ...p.skills },
    slots = slotsAt(role, level);
  const second = p.origin?.dual;
  for (const owner of second ? [role, second.role] : [role]) {
    const auto = classTraining(owner, level);
    if (p.source === "guided" && auto)
      trained[auto.auto] = Math.max(auto.rank, trained[auto.auto] ?? 0);
  }
  if (level === 5 && p.heritageSkill)
    trained[p.heritageSkill] = Math.max(2, trained[p.heritageSkill] ?? 0);
  applyArchetypeRanks({ ...p, skills: trained }, level);
  const upgraded = { ...trained };
  for (const k of data.skills) if (k) upgraded[k] = (upgraded[k] ?? 0) + 1;
  const hp =
    p.hpPerLevel +
    growth.attributes.Con +
    (growth.attributes.Con - p.attributes.Con) * s.build.level;
  const progress = { ...p, attributes: growth.attributes, skills: upgraded };
  const multiclass =
    level % 2 === 0 ? dedicationOptions(role, progress, level) : [];
  const dedication = Object.values(data.choices)
    .map((x) => x && archetypeEntry(x))
    .find((x) => x && !x.requires);
  const picks = dedication
    ? grantOptions(dedication.path, upgraded, data.dedicationSkills ?? [])
    : [];
  const source = classInfo(role);
  const featureChoices = (
    choices: Advancement["choices"],
    selected = data.features,
    skills = upgraded,
  ) =>
    decisions(
      { role, key: p.key, path: p.path, choices },
      level,
      { ...p, skills },
      selected,
    );
  function revisedSkills(skills: string[]) {
    const ranks = { ...trained };
    for (const k of skills) if (k) ranks[k] = (ranks[k] ?? 0) + 1;
    return {
      skills,
      features:
        p.source === "guided"
          ? selectionOf(featureChoices(data.choices, data.features, ranks))
          : undefined,
    };
  }
  const update = (choices: Advancement["choices"]) => {
    const next = advanceNeeds(role, level, choices, p.origin);
    const retained = Object.fromEntries(
      next.slots.filter((k) => choices[k]).map((k) => [k, choices[k]]),
    );
    patch({
      dedicationSkills:
        dedication && Object.values(choices).includes(dedication.label)
          ? data.dedicationSkills
          : undefined,
      choices: retained,
      features:
        p.source === "guided"
          ? selectionOf(featureChoices(retained))
          : undefined,
    });
  };
  return (
    <>
      <div className="fieldblock">
        <div className="planheading">
          <h3>
            {role} · Level {level}
          </h3>
          <button
            type="button"
            className="link"
            onClick={() => set(propose(s))}
          >
            Reset suggestions
          </button>
        </div>
        <div className="grant">
          <b>
            +{hp} base HP before feats{" "}
            {!p.origin?.withoutLevel && "· +1 to trained proficiencies"}
          </b>
          <small>{classFeature(role, level)}</small>
          {second && (
            <small>
              {second.role} · {classFeature(second.role, level)}{" "}
              {slotsAt(second.role, level).join(" / ")}
            </small>
          )}
          {p.heritageSkill && level === 5 && (
            <small>Skilled Human · {p.heritageSkill} becomes expert</small>
          )}
          {!!slots.length && (
            <small>Daily slots by rank · {slots.join(" / ")}</small>
          )}
        </div>
        {(role === "Fighter" || second?.role === "Fighter") &&
          [5, 13].includes(level) && (
            <Pick
              label="Weapon group"
              value={data.weaponGroup ?? "Sword"}
              options={groups}
              change={(weaponGroup) => patch({ weaponGroup })}
            />
          )}
        {play && (
          <label>
            Advancement
            <Select
              value={data.method}
              onChange={(e) =>
                patch({ method: e.target.value as Advancement["method"] })
              }
            >
              <option value="xp" disabled={(s.xp ?? 0) < 1000}>
                Spend 1,000 XP · {s.xp ?? 0} available
              </option>
              <option value="milestone">GM milestone · keep XP</option>
            </Select>
          </label>
        )}
      </div>
      {p.origin?.automaticBonus && (
        <div className="fieldblock">
          <h3>Automatic bonuses</h3>
          <small>
            Attack +{automatic(p, level, "Weapon potency")} ·{" "}
            {(automatic(p, level, "Striking") ?? 0) + 1} damage dice · AC +
            {automatic(p, level, "Armor potency")} · Saves +
            {automatic(p, level, "Resilient")} · Perception +
            {automatic(p, level, "Perception")}
          </small>
          <div className="pickgrid">
            {assignments(p, level).map((v, i) => (
              <Pick
                key={i}
                label={"Skill potency +" + v}
                options={skillOptions(p, v)}
                value={data.potency?.[i] ?? ""}
                change={(key) => {
                  const potency = [...(data.potency ?? [])];
                  potency[i] = key;
                  patch({ potency });
                }}
              />
            ))}
            {level === 17 && (
              <Pick
                label="Apex attribute"
                options={attributes}
                value={data.apex ?? ""}
                change={(k) => patch({ apex: k as Attribute })}
              />
            )}
          </div>
        </div>
      )}
      {!!needs.boosts && (
        <div className="fieldblock" data-section="Attributes">
          <h3>
            Attribute boosts · {data.boosts.length}/{needs.boosts}
          </h3>
          <div className="growth">
            {attributes.map((k) => (
              <HintButton
                hint={
                  attributeHelp(k) +
                  " " +
                  (boosted(p, level).includes(k)
                    ? "Already boosted in this set. Choose another attribute."
                    : !data.boosts.includes(k) &&
                        data.boosts.length === needs.boosts &&
                        needs.boosts > 1
                      ? "Remove a selected boost first."
                      : "A boost at +4 or higher counts as half an increase.")
                }
                type="button"
                key={k}
                disabled={
                  !data.boosts.includes(k) &&
                  (boosted(p, level).includes(k) ||
                    (needs.boosts > 1 && data.boosts.length === needs.boosts))
                }
                aria-pressed={data.boosts.includes(k)}
                onClick={() => {
                  const boosts =
                      needs.boosts === 1 ? [k] : toggle(data.boosts, k),
                    next = propose(s, boosts);
                  patch({
                    boosts,
                    ...(next.skills.length !== data.skills.length
                      ? {
                          ...revisedSkills(next.skills),
                          language: next.language,
                        }
                      : {}),
                  });
                }}
              >
                <span>{attrName[k]}</span>
                <b>
                  {plus(p.attributes[k])} → {plus(growth.attributes[k])}
                </b>
                <small>
                  {boosted(p, level).includes(k)
                    ? "Used this set"
                    : growth.partial.includes(k)
                      ? "Partial boost"
                      : data.boosts.includes(k)
                        ? "Selected"
                        : ""}
                </small>
              </HintButton>
            ))}
          </div>
          <small>
            {needs.boosts === 1
              ? "Choose one unused attribute in this set."
              : "Choose four different attributes."}{" "}
            From +4 onward, two boosts give you the next +1.
          </small>
        </div>
      )}
      {(count > 0 || needs.perfection) && (
        <div className="fieldblock" data-section="Skills">
          <h3>Skill and save increases</h3>
          <div className="pickgrid">
            {range(count).map((n) => {
              const i = n - 1,
                style = needs.slots.includes("Stylish tricks") && n === count,
                extra = learn && n === 1;
              const title = style
                ? "Style skill"
                : extra
                  ? "Intelligence training"
                  : "Skill increase";
              const options = unique([
                ...basics,
                ...Object.keys(trained),
              ]).filter(
                (k) =>
                  (!style || k === p.classSkill || k === "Acrobatics") &&
                  (trained[k] ?? 0) < (extra ? 1 : maxRank(level)) &&
                  !data.skills.some((v, j) => j !== i && v === k),
              );
              const skill = data.skills[i] ?? "";
              const other =
                !style &&
                (!skill ||
                  (!options.includes(skill) && skill.endsWith(" Lore")));
              const write = (v: string) =>
                patch(
                  revisedSkills(
                    range(count).map((x) =>
                      x === n ? v : (data.skills[x - 1] ?? ""),
                    ),
                  ),
                );
              return (
                <label key={i}>
                  {title}
                  <Select
                    aria-label={title}
                    value={other ? "custom" : skill}
                    onChange={(e) =>
                      write(e.target.value === "custom" ? "" : e.target.value)
                    }
                  >
                    {options.map((k) => (
                      <option key={k} value={k} data-detail={skillHelp(k)}>
                        {k} → {ranks[(trained[k] ?? 0) + 1]}
                      </option>
                    ))}
                    {!style && <option value="custom">New Lore…</option>}
                  </Select>
                  {other && (
                    <input
                      aria-label="Lore topic"
                      placeholder="Topic"
                      value={skill.replace(/ Lore$/, "")}
                      onChange={(e) =>
                        write(e.target.value ? e.target.value + " Lore" : "")
                      }
                    />
                  )}
                </label>
              );
            })}
            {learn && (
              <label>
                New language
                <input
                  aria-label="New language"
                  value={data.language ?? ""}
                  maxLength={140}
                  onChange={(e) => patch({ language: e.target.value })}
                />
              </label>
            )}
            {needs.perfection && (
              <Pick
                label="Path to perfection"
                value={data.perfection ?? ""}
                options={["Fortitude", "Reflex", "Will"].filter(
                  (k) => p.perfections.some((x) => x === k) === (level === 15),
                )}
                change={(v) =>
                  patch({ perfection: v as Advancement["perfection"] })
                }
              />
            )}
          </div>
        </div>
      )}
      {!!needs.slots.length && (
        <div className="fieldblock" data-section="Feats">
          <h3>Level {level} feats</h3>
          <Picks
            origin={p.origin}
            slots={needs.slots}
            stamina={s.stamina}
            attrs={growth.attributes}
            path={p.path}
            role={role}
            dual={p.origin?.dual}
            ancestry={s.build.ancestry}
            heritage={p.heritage}
            level={level}
            skills={upgraded}
            taken={[...p.feats.map((f) => f.label), ...qiSpells(p).labels]}
            choices={data.choices}
            update={update}
            style={p.classSkill}
            multiclass={multiclass}
            unavailable={
              level % 2 === 0
                ? unavailableDedications(role, progress, level)
                : []
            }
            revisit={level === 2 ? revisit : undefined}
          />
          {multiclass.length > 0 && (
            <details>
              <summary>
                Eligible archetype choices · {multiclass.length}
              </summary>
              <small>
                Choose from the feat menus. After a dedication, take two feats
                from that archetype to unlock another dedication. Use notes for
                deity, school, tradition and other class-specific selections.
              </small>
            </details>
          )}
          {dedication && (
            <>
              <a
                href={
                  "https://2e.aonprd.com/Archetypes.aspx?ID=" +
                  dedication.path.id
                }
                target="_blank"
                rel="noreferrer"
              >
                {dedication.label} rules ↗
              </a>
              <div className="pickgrid">
                {picks.map((f, i) => (
                  <Pick
                    key={i}
                    options={f.choices}
                    value={f.value}
                    label={"Dedication skill " + (i + 1)}
                    change={(value) =>
                      patch({
                        dedicationSkills: grantOptions(
                          dedication.path,
                          upgraded,
                          picks
                            .slice(0, i)
                            .map((x) => x.value)
                            .concat(value),
                        ).map((x) => x.value),
                      })
                    }
                  />
                ))}
              </div>
            </>
          )}
          {needs.slots.includes("Archetype") && !multiclass.length && (
            <small>
              Check the attribute and dedication prerequisites. For a verified
              option outside this list, select Other and start the name with
              “Custom · ”.
            </small>
          )}
        </div>
      )}
      {p.source === "guided" &&
        featureChoices(data.choices).map((f) =>
          f.label === "Domain" ? (
            <DomainPick
              key={f.label}
              deity={p.origin?.deity}
              value={data.features?.Domain}
              change={(Domain) =>
                patch({ features: { ...data.features, Domain } })
              }
            />
          ) : (
            <Pick
              key={f.label}
              {...f}
              change={(value) =>
                patch({
                  features: selectionOf(
                    featureChoices(data.choices, {
                      ...data.features,
                      [f.label]: value,
                    }),
                  ),
                })
              }
            />
          ),
        )}
      <label>
        Class features and other notes
        <textarea
          rows={2}
          maxLength={500}
          value={data.notes}
          onChange={(e) => patch({ notes: e.target.value })}
        />
        {!!slots.length && (
          <small>
            These notes do not add spells. Use any available spell choices or
            add spells on the Spells page.
          </small>
        )}
      </label>
      {play && (
        <label className="row">
          <input
            type="checkbox"
            checked={data.heal}
            disabled={s.hp === 0}
            onChange={(e) => patch({ heal: e.target.checked })}
          />
          Increase current HP by the increase in maximum HP
        </label>
      )}
      <small>
        Check prerequisites and special effects in the{" "}
        {source ? (
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://2e.aonprd.com/Classes.aspx?ID=" + source.bookId}
          >
            {role} advancement table ↗
          </a>
        ) : (
          "class rules"
        )}
        . Other choices require manual verification.
      </small>
    </>
  );
}
export function Forecast({ start }: { start: number }) {
  const { v, run, busy, close } = useApp(),
    s = v.state,
    first = s.build.level + 1;
  const [target, setTarget] = useState(
    s.future?.length
      ? s.build.level + s.future.length
      : Math.min(20, Math.ceil(first / 5) * 5),
  );
  const [active, setActive] = useState(start || first);
  const [draft, setDraft] = useState<Advancement[]>(s.future ?? []);
  const pane = useRef<HTMLDivElement>(null);
  const rows: Advancement[] = [],
    states: State[] = [s];
  let issue = "";
  for (let i = 0; i <= target - first; i++) {
    const prev = states[i];
    rows.push(draft[i] ?? propose(prev));
    issue = explain(() => states.push(nextLevel(prev, rows[i])));
    if (issue) break;
  }
  const last = first + rows.length - 1,
    level = Math.min(active, last),
    i = level - first;
  const shown = states[i + 1] ?? states[i];
  function jump(n: number) {
    setActive(n);
    if (pane.current) pane.current.scrollTop = 0;
  }
  function review(levels: Advancement[]) {
    run({ kind: "forecast", levels, reviewed: true });
  }
  return (
    <div className="workshop">
      <aside>
        <div className="sidehead">
          <label>
            Plan through
            <Select
              value={target}
              aria-label="Plan through"
              onChange={(e) => {
                const n = Number(e.target.value);
                setTarget(n);
                jump(Math.min(n, level));
              }}
            >
              {range(20)
                .slice(first - 1)
                .map((n) => (
                  <option key={n} value={n}>
                    Level {n}
                  </option>
                ))}
            </Select>
          </label>
        </div>
        <div className="levelrail">
          {range(target)
            .slice(first - 1)
            .map((n) => (
              <HintButton
                hint={
                  n > last
                    ? "Resolve level " + last + " first. " + (issue ?? "")
                    : "Review choices for level " + n + "."
                }
                key={n}
                disabled={n > last}
                aria-current={n === level ? "step" : undefined}
                onClick={() => jump(n)}
              >
                <span>Level {n}</span>
                {n === last && issue ? (
                  <span>Check</span>
                ) : n <= last ? (
                  <Icon name="check" size={15} />
                ) : null}
              </HintButton>
            ))}
        </div>
      </aside>
      <div className="stepbody" ref={pane}>
        <div className="pinned">
          <div className="planheading">
            <b>
              {s.build.name} · Projected level {shown.build.level}
            </b>
            <small>
              {shown.build.maxHP} HP · AC {shown.build.AC}
            </small>
          </div>
          <Modifiers data={shown.progress} />
        </div>
        <div className="stepfields">
          <small>
            Plan future choices here. Your sheet stays at level {s.build.level}{" "}
            until you level up.
          </small>
          <AdvanceFields
            key={level}
            s={states[i]}
            data={rows[i]}
            set={(d) => {
              const next = draft.slice();
              next[i] = d;
              setDraft(next);
            }}
          />
          <LevelMagic
            s={states[i]}
            data={rows[i]}
            set={(d) => {
              const next = draft.slice();
              next[i] = d;
              setDraft(next);
            }}
          />
        </div>
      </div>
      <footer className="planfoot">
        {!!s.future?.length && (
          <button className="link" disabled={busy} onClick={() => review([])}>
            Clear plan
          </button>
        )}
        <div className="grow">
          {issue && (
            <button className="link problem" onClick={() => jump(last)}>
              Level {last} · {issue}
            </button>
          )}
        </div>
        <button onClick={close}>Cancel</button>
        {level < last && (
          <button onClick={() => jump(level + 1)}>Next level</button>
        )}
        <button
          className="primary"
          disabled={busy || !!issue}
          onClick={() => review(rows)}
        >
          Review plan
        </button>
      </footer>
    </div>
  );
}
function projectedMagic(s: State, data: Advancement) {
  let projected: State | undefined;
  const issue = explain(() => {
    projected = nextLevel(s, { ...data, magic: undefined });
  });
  if (issue || !projected) return;
  const next: State = projected;
  const defaults = suggestMagic(next, s);
  return { next, defaults };
}
function LevelMagic({
  s,
  data,
  set,
}: {
  s: State;
  data: Advancement;
  set: (d: Advancement) => void;
}) {
  const projection = projectedMagic(s, data);
  if (!projection) return null;
  const { next, defaults } = projection;
  const picks = defaults.map((g) => ({
    ...g,
    labels: g.labels.map((_, i) =>
      data.magic === undefined
        ? g.labels[i]
        : (data.magic.find(
            (x) =>
              x.rank === g.rank &&
              x.mode === g.mode &&
              !!x.second === !!g.second,
          )?.labels[i] ?? ""),
    ),
  }));
  if (!picks.length)
    return data.magic?.length ? (
      <button type="button" onClick={() => set({ ...data, magic: undefined })}>
        Clear saved spells
      </button>
    ) : null;
  return (
    <>
      <small>
        New spells at level {next.build.level}. Open slots can be filled later
        in Spells.
      </small>
      <SpellPicks
        s={next}
        picks={picks}
        defaults={defaults}
        set={(rows) => set({ ...data, magic: selectedMagic(rows) })}
      />
    </>
  );
}
export function FirstClass() {
  const { v, run, busy, close } = useApp();
  const s = v.state,
    prior = s.progress!.origin!;
  const [origin, set] = useState<Creation>(() => classOrigin(prior));
  const [method, choose] = useState<"xp" | "fast" | "milestone">("milestone");
  const op = {
    kind: "takeClass" as const,
    origin,
    method,
    reviewed: true as const,
  };
  const issue = explain(() => takeClass(structuredClone(s), op, () => {}));
  return (
    <>
      <h3>Choose your first class</h3>
      <p>
        Keep your skills, feats, boosts, equipment and money. Gain the class
        boost, additional skills and class features.
      </p>
      <Pick
        label="Advancement"
        value={method}
        options={["milestone", "xp", "fast"]}
        change={(value) => choose(value as typeof method)}
      />
      <small>
        Standard advancement costs 1,000 XP. Fast advancement costs 800 XP. A GM
        milestone keeps existing XP.
      </small>
      <Origin d={origin} set={set} promoting={prior} locked />
      <footer className="planfoot">
        {issue && <small role="alert">{issue}</small>}
        <button onClick={close}>Cancel</button>
        <button
          disabled={busy || !!issue}
          className="primary"
          onClick={() => run(op)}
        >
          Review level up
        </button>
      </footer>
    </>
  );
}
export function LevelUp() {
  const { v, run, busy, close } = useApp(),
    s = v.state;
  const [data, set] = useState(() => {
    const defaults = propose(s);
    const choice = s.future?.[0]
      ? { ...s.future[0], method: defaults.method, heal: defaults.heal }
      : defaults;
    return {
      ...choice,
      magic: choice.magic ?? projectedMagic(s, choice)?.defaults,
    } as Advancement;
  });
  const problem = explain(() => nextLevel(s, data));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!problem) run({ kind: "levelUp", data });
      }}
    >
      {s.future?.length ? (
        <small>
          Using your saved level {s.build.level + 1} plan. You can change any
          choice.
        </small>
      ) : null}
      <AdvanceFields s={s} data={data} set={set} play />
      <LevelMagic s={s} data={data} set={set} />
      <footer className="planfoot">
        {problem && <small role="alert">{problem}</small>}
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button className="primary" disabled={!!problem || busy}>
          Review level up
        </button>
      </footer>
    </form>
  );
}
function explain(fn: () => void) {
  try {
    fn();
    return "";
  } catch (error) {
    return error instanceof Error && error.message[0] !== "["
      ? error.message
      : "Finish the highlighted level and check required choices.";
  }
}
function equipmentAdvice(s: State) {
  if (!s.progress?.feats.some((f) => f.label === "Hunted Shot")) return;
  const bows = strikes(s).filter((x) => x.ranged && x.reload === 0);
  if (!bows.length)
    return "Hunted Shot needs an equipped ranged weapon with reload 0. Choose a bow or add one later.";
  if (
    !bows.some(
      (x) =>
        !x.ammo ||
        ammoOptions(s, x.ammo).reduce(
          (total, source) => total + source.item.quantity,
          0,
        ) >= 2,
    )
  )
    return "Hunted Shot needs enough ammunition for two shots. Add ammunition now or before play.";
}

export function Planner({ edit, start }: { edit: boolean; start: number }) {
  if (edit) return <Workshop edit start={start} />;
  return (
    <DraftGate start={start}>
      {(saved) => <Workshop edit={false} start={start} saved={saved} />}
    </DraftGate>
  );
}
function Workshop({
  edit,
  start,
  saved,
}: {
  edit: boolean;
  start: number;
  saved?: DraftRecord;
}) {
  const draft = saved?.draft;
  const { v, task, save, close, busy, run } = useRoster(),
    existing = edit ? v?.state : undefined,
    p = existing?.progress;
  const [origin, change] = useState<Creation>(() =>
    p?.origin && existing
      ? { ...p.origin, name: existing.build.name }
      : (draft?.origin ??
        recommend(start === 0 ? { levelZero: "Dagger" } : {})),
  );
  const [retrain, train] = useState(false),
    [days, duration] = useState("7"),
    [cost, fee] = useState("0");
  const [target, select] = useState(
      existing?.build.level ?? draft?.target ?? start,
    ),
    [focus, show] = useState(edit ? start : (draft?.focus ?? 1));
  const [story, changeStory] = useState(
    draft?.story ?? { shared: "", private: "" },
  );
  const [profile, changeProfile] = useState<Profile>(draft?.profile ?? {});
  const details = Object.fromEntries(
    Object.entries(profile).filter(([, text]) => text?.trim()),
  );
  const [starting, equip] = useState<Starting>(
    draft?.starting ?? {
      funds: "standard",
      purchases: [],
    },
  );
  const gear = suggestions(origin, starting.purchases);
  const suggested = suggestions(origin).map((x) => x.label);
  const [changes, setChanges] = useState<string[]>([]);
  const hasGear =
    starting.purchases.length ||
    starting.extras?.length ||
    starting.permanent?.some(Boolean);
  const caster = [origin, origin.dual].some(
    (x) => x && optionsFor(x.role, x.path).tradition,
  );
  const price = gear
    .filter((x) => starting.purchases.includes(x.label))
    .reduce((sum, x) => sum + x.price, 0);
  const balance =
    allowance(target, starting.funds) * 100 -
    price -
    (starting.extras ?? []).reduce((sum, id) => {
      const item = stockByName.get(id);
      return sum + (item ? startingPrice(item, origin) : 0);
    }, 0);
  function resize(n: number) {
    select(n);
    if ((target === 0) !== (n === 0)) {
      apply({});
      change(
        n === 0
          ? recommend({
              ...origin,
              levelZero: "Dagger",
              dual: undefined,
              mythic: undefined,
              stamina: undefined,
            })
          : classOrigin(origin),
      );
      equip({ funds: "standard", purchases: [] });
      return;
    }
    const permanent =
      n === 1
        ? []
        : treasureSlots(n).map((cap, i) => {
            const id = starting.permanent?.[i];
            const x = id && stockByName.get(id);
            return x && permanentItem(x, cap) ? x.label : "";
          });
    const spells: Record<string, string> = {};
    permanent.forEach((id, i) => {
      if (id && starting.spells?.["gift" + i])
        spells["gift" + i] = starting.spells["gift" + i];
    });
    const extras: string[] = [];
    starting.extras?.forEach((k, i) => {
      const item = stockByName.get(k);
      if (!item || item.level > startingCeiling(n)) return;
      const spell = starting.spells?.["buy" + i];
      if (spell) spells["buy" + extras.length] = spell;
      extras.push(k);
    });
    equip({
      ...starting,
      permanent: starting.funds === "standard" ? permanent : [],
      extras,
      spells,
    });
  }

  const [steps, apply] = useState<Record<number, Advancement>>(
    () =>
      draft?.steps ??
      Object.fromEntries(
        (p?.journal ?? []).flatMap((j) =>
          j.selection ? [[j.level, j.selection]] : [],
        ),
      ),
  );
  const [magic, setMagic] = useState<MagicRank[]>(draft?.magic ?? []);
  const [casters, setCasters] = useState<BuildDraft["casters"]>(draft?.casters);
  const [removedSpells, setRemovedSpells] = useState<string[]>([]);
  const [stage, setStage] = useState<"build" | "spells" | "review">("build");
  const [key] = useState(() => draft?.key ?? crypto.randomUUID()),
    [review, preview] = useState<State>();
  const { flush, notice, finish } = useBuildDraft(
    edit
      ? undefined
      : {
          key,
          origin,
          target,
          focus,
          steps,
          starting,
          story,
          profile,
          magic,
          casters,
        },
    saved,
  );
  const rail = useRef<HTMLDivElement>(null);
  const pane = useRef<HTMLDivElement>(null);
  const jump = (n: number) => {
    show(n);
    window.requestAnimationFrame?.(() =>
      rail.current
        ?.querySelector("[aria-current]")
        ?.scrollIntoView?.({ block: "nearest", inline: "nearest" }),
    );
    if (pane.current) pane.current.scrollTop = 0;
  };
  const states: State[] = [],
    levels: Advancement[] = [];
  const issue = explain(() => {
    states.push(
      assemble({ ...origin, name: origin.name.trim() || "New hero" }, []),
    );
    for (let i = 2; i <= target; i++) {
      const previous = states[i - 2],
        pick = steps[i] ?? propose(previous);
      if (origin.freeArchetype && !(i % 2) && !pick.choices.Archetype)
        levels.push({
          ...pick,
          choices: {
            ...pick.choices,
            Archetype: propose(previous).choices.Archetype,
          },
        });
      else levels.push(pick);
      states.push(nextLevel(previous, levels[i - 2]));
    }
  });
  const pending = states.length + 1,
    level = Math.min(focus, pending, target);
  const current = states[Math.max(0, level - 1)],
    d = levels[level - 2],
    last = states.at(-1);
  let displayed = current;
  let outfitted: State | undefined;
  const gearError = explain(() => {
    if (edit || !last || !hasGear || balance < 0) return;
    outfitted = outfit(last, starting, target);
    if (current)
      displayed =
        current === last ? outfitted : outfit(current, starting, target);
  });
  const chooseSpells =
    !edit && caster && (!last || suggestMagic(last).length > 0);
  const blockers: { reason: string; level: number; selector: string }[] = [];
  const first = target === 0 ? 0 : 1;
  if (!origin.name.trim())
    blockers.push({
      reason: "Enter a character name.",
      level: first,
      selector: '[aria-label="Character name"]',
    });
  if (issue) {
    const level = Math.min(pending, target);
    const step = levels[level - 2];
    const slots = step
      ? advanceNeeds(origin.role, level, step.choices, origin).slots
      : creationSlots(origin);
    const missing = slots.filter(
      (slot) => !(step ?? origin).choices[slot]?.trim(),
    );
    const selector = /domain/i.test(issue)
      ? '[aria-label="Domain"]'
      : /boost|modifier/i.test(issue)
        ? '[data-section="Attributes"]'
        : /language/i.test(issue)
          ? '[aria-label="New language"]'
          : /feat/i.test(issue)
            ? '[data-section="Feats"]'
            : /skill|train|lore/i.test(issue)
              ? '[data-section="Skills"]'
              : '[data-section="Character"]';
    if (missing.length)
      for (const slot of missing)
        blockers.push({
          reason:
            "Level " + level + " · Choose a " + slot.toLowerCase() + " feat.",
          level,
          selector: 'select[aria-label="' + slot + ' feat"]',
        });
    else
      blockers.push({
        reason: "Level " + level + " · " + issue,
        level,
        selector: step?.skills.includes("")
          ? '[aria-label="Lore topic"]'
          : selector,
      });
  }
  if (!edit && (balance < 0 || gearError))
    blockers.push({
      reason: balance < 0 ? "Over budget by " + moneyText(-balance) : gearError,
      level: first,
      selector: '[data-section="Equipment"]',
    });
  const checked = validProfile.safeParse(details);
  if (!checked.success)
    for (const problem of checked.error.issues) {
      const key = problem.path[0] as keyof Profile;
      blockers.push({
        reason: "Check " + titles[key] + " for invalid characters.",
        level: first,
        selector: 'textarea[name="' + key + '"]',
      });
    }
  function visit(selector: string) {
    const root = pane.current;
    if (!root) return;
    const header = root.querySelector<HTMLElement>(".pinned")!;
    const field =
      root.querySelector<HTMLElement>(selector) ??
      root.querySelector<HTMLElement>(".stepfields");
    if (!field) return;
    const details = field.closest("details");
    if (details) details.open = true;
    const focus = field.querySelector<HTMLElement>("h3") ?? field;
    if (focus.tabIndex < 0) focus.tabIndex = -1;
    focus.focus({ preventScroll: true });
    root.scrollTop +=
      field.getBoundingClientRect().top -
      root.getBoundingClientRect().top -
      (window.getComputedStyle(header).position === "sticky"
        ? header.offsetHeight
        : 0) -
      10;
  }
  const update = (o: Creation) => {
    if (
      o.role !== origin.role ||
      JSON.stringify(o.dual) !== JSON.stringify(origin.dual) ||
      variantKeys.some((k) => k !== "freeArchetype" && !!o[k] !== !!origin[k])
    )
      apply({});
    else if (!!o.freeArchetype !== !!origin.freeArchetype) {
      const revised = { ...steps };
      for (const [n, step] of Object.entries(steps)) {
        if (Number(n) % 2) continue;
        const choices = { ...step.choices };
        delete choices.Archetype;
        revised[Number(n)] = { ...step, choices, dedicationSkills: undefined };
      }
      apply(revised);
    }
    if (
      o.role !== origin.role ||
      o.key !== origin.key ||
      o.path !== origin.path ||
      o.heritage !== origin.heritage ||
      o.ancestry !== origin.ancestry ||
      o.levelZero !== origin.levelZero
    ) {
      const available = suggestions(o, starting.purchases);
      const purchases = starting.purchases.filter((id) =>
        available.some((x) => x.label === id),
      );
      const dropped = gear.filter(
        (x) =>
          starting.purchases.includes(x.label) && !purchases.includes(x.label),
      );
      const lost = origin.trained.filter(
        (k) =>
          !o.trained.includes(k) && (review || !skillPool(origin).includes(k)),
      );
      const notes: string[] = [];
      if (lost.length) notes.push("Training removed · " + lost.join(", "));
      if (
        origin.heritageSkill &&
        o.heritageSkill &&
        origin.heritageSkill !== o.heritageSkill
      )
        notes.push(
          "Skilled Human upgrade changed from " +
            origin.heritageSkill +
            " to " +
            o.heritageSkill +
            ".",
        );
      if (dropped.length) {
        notes.push(
          "Gear removed · " +
            dropped.map((x) => x.label).join(", ") +
            " · Refunded " +
            moneyText(dropped.reduce((sum, x) => sum + x.price, 0)),
        );
        equip({ ...starting, purchases });
      }
      if (o.role !== origin.role && Object.keys(steps).length)
        notes.push(
          "Later levels were suggested again for " +
            o.role +
            ". Review their choices.",
        );
      if (notes.length) setChanges((previous) => [...previous, ...notes]);
    }
    change(o);
  };
  function submit() {
    if (blockers.length) return;
    if (edit)
      run({
        kind: "rebuild",
        origin,
        levels,
        reviewed: true,
        retrain: retrain
          ? { days: Number(days), cost: Number(cost) }
          : undefined,
      });
    else
      task(async () => {
        const proposed = await api<State>("build", {
          data: origin,
          profile: details,
          story,
          levels,
          starting,
        });
        const { rows, removed } = revisedMagic(proposed, casters, magic);
        setCasters({ first: origin.role, second: origin.dual?.role });
        setMagic(rows);
        setRemovedSpells(removed);
        preview(proposed);
        setStage(rows.length ? "spells" : "review");
        jump(first);
      });
  }
  const notices = changes.length > 0 && (
    <div className="notice" role="status">
      <b>Changes during this build</b>
      {changes.map((note, i) => (
        <small key={i}>{note}</small>
      ))}
    </div>
  );
  if (review && stage !== "build") {
    const advice = equipmentAdvice(review);
    const focusPool = review.pools.find((x) => x.label === "Focus Points");
    const selecting = stage === "spells";
    return (
      <div className="summaryplan" key={stage}>
        <h2>
          {selecting ? "Choose spells" : "Review build"} · {review.build.name}
        </h2>
        <p>
          Level {review.build.level} · {origin.heritage} · {origin.background} ·{" "}
          {origin.role} {origin.path}{" "}
          {origin.dual && " / " + origin.dual.role + " " + origin.dual.path}
        </p>
        {notices}
        {!selecting && <Modifiers data={review.progress} />}
        <p>
          <b>
            {review.hp} HP · AC {stats(review, "AC").total} ·{" "}
            {stats(review, "Speed").total} ft · {moneyText(review.copper)}
            {review.stamina &&
              " · " +
                review.stamina.current +
                " Stamina · " +
                (review.stamina.unlimited
                  ? "Unlimited Resolve"
                  : review.stamina.resolve + " Resolve")}
          </b>
        </p>
        {!selecting && (
          <p>
            Trained or better ·{" "}
            {Object.keys(review.progress!.skills).join(", ")}
          </p>
        )}
        {!selecting && review.items.length > 0 && (
          <div className="grant">
            <b>
              Gear ·{" "}
              {moneyText(allowance(target, starting.funds) * 100 - balance)}
            </b>
            <GearSummary state={review} list />
          </div>
        )}
        {!selecting && target > 1 && starting.funds === "standard" && (
          <small>
            Permanent item allowance ·{" "}
            {starting.permanent?.filter(Boolean).length ?? 0} chosen ·{" "}
            {itemGrants(target)}
          </small>
        )}
        {review.spells.length > 0 && (
          <div className="grant">
            <b>Class spells</b>
            <small>
              {review.spells
                .map(
                  (sp) =>
                    sp.label +
                    " · " +
                    (sp.rank ? "Rank " + sp.rank : "Cantrip") +
                    (sp.cost === "Focus Points" ? " · 1 Focus Point" : ""),
                )
                .join(", ")}
            </small>
            {focusPool && (
              <small>
                Focus Points · {focusPool.current} / {focusPool.max} · Refocus
                to recover a point.
              </small>
            )}
          </div>
        )}
        {advice && <p className="notice">{advice}</p>}
        {removedSpells.length > 0 && (
          <div className="notice" role="status">
            <b>Review changed spell choices</b>
            <small>
              These selections no longer fit the build. Check open slots before
              saving.
            </small>
            {removedSpells.map((name, i) => (
              <small key={i}>{name}</small>
            ))}
          </div>
        )}
        {selecting ? (
          <SpellPicks s={review} picks={magic} set={setMagic} />
        ) : (
          <>
            {!!magic.length && (
              <div className="grant">
                <b>Selected spells</b>
                {magic.map((row, i) => (
                  <small key={i}>
                    {origin.dual &&
                      (row.second ? origin.dual.role : origin.role) + " · "}
                    {row.mode === "curriculum"
                      ? "Curriculum · "
                      : row.mode === "study"
                        ? "Study · "
                        : ""}
                    {row.rank ? "Rank " + row.rank : "Cantrips"} ·{" "}
                    {row.labels.map((x) => x || "Open").join(", ")}
                  </small>
                ))}
              </div>
            )}
            <small>
              Use Backstory beside your name on the finished sheet.{" "}
              {story.shared
                ? "The GM of every campaign where you select this character will see your shared backstory."
                : "You have no backstory to share with the GM."}
              {story.private && " Your private backstory stays with you."}
            </small>
            <LevelList state={review} />
            <small>
              Check manual choices and class exceptions before saving. Add gear
              in Inventory and manage additional spells in Spells.
            </small>
          </>
        )}
        <footer className="planfoot">
          {notice}
          <button onClick={() => setStage("build")}>Edit</button>
          {selecting ? (
            <button className="primary" onClick={() => setStage("review")}>
              Review build
            </button>
          ) : (
            <>
              {!!magic.length && (
                <button onClick={() => setStage("spells")}>
                  Choose spells
                </button>
              )}
              <button
                className="primary"
                disabled={busy}
                onClick={() =>
                  task(async () => {
                    const created = await api<View>("build", {
                      data: origin,
                      profile: details,
                      story,
                      draftRevision: await flush(),
                      starting,
                      magic: selectedMagic(magic).length
                        ? selectedMagic(magic)
                        : undefined,
                      levels,
                      key,
                      confirm: true,
                    });
                    finish();
                    save(created);
                  })
                }
              >
                Confirm &amp; create
              </button>
            </>
          )}
        </footer>
      </div>
    );
  }
  return (
    <div className="workshop">
      <aside>
        <div className="sidehead">
          {edit ? (
            <b>{origin.name}</b>
          ) : (
            <label>
              Starting level
              <Select
                aria-label="Starting level"
                value={target}
                onChange={(e) => {
                  resize(+e.target.value);
                  jump(Math.min(+e.target.value, Math.max(1, level)));
                }}
              >
                <option value="0">0 · Commoner</option>
                {range(20).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
        <div className="levelrail" ref={rail}>
          {(target === 0 ? [0] : range(target)).map((n) => (
            <HintButton
              hint={
                n > pending
                  ? "Resolve level " + pending + " first. " + (issue ?? "")
                  : "Review choices for level " + n + "."
              }
              key={n}
              aria-label={"Level " + n}
              aria-current={n === level ? "step" : undefined}
              disabled={n > pending}
              onClick={() => jump(n)}
            >
              <span>Level {n}</span>
              {n === pending && issue ? (
                <span>Check</span>
              ) : n < pending ? (
                <Icon name="check" size={15} />
              ) : null}
            </HintButton>
          ))}
        </div>
        {!edit && target < 20 && (
          <button
            className="link"
            onClick={() => {
              resize(target + 1);
              jump(target + 1);
            }}
          >
            + Add level
          </button>
        )}
      </aside>
      <div className="stepbody" ref={pane}>
        <div className="pinned">
          <div className="planheading">
            <b>
              {origin.name.trim() || "New hero"} · Level {level} {origin.role}
              {origin.dual && " / " + origin.dual.role}
            </b>
            <small>
              {displayed
                ? displayed.hp +
                  " HP · AC " +
                  stats(displayed, "AC").total +
                  " · " +
                  stats(displayed, "Speed").total +
                  " ft" +
                  (edit ? " · before gear" : "")
                : "Check selections"}
            </small>
          </div>
          <Modifiers
            data={
              level <= 1
                ? {
                    attributes: startingMods(origin),
                    partial: [],
                    key: origin.key,
                    origin,
                  }
                : (current?.progress ?? last?.progress)
            }
          />
          {level <= 1 && (
            <nav className="sectionjump" aria-label="Creation sections">
              {[
                "Character",
                "Attributes",
                "Skills",
                "Feats",
                ...(!edit ? ["Equipment", "Backstory"] : []),
              ].map((section) => (
                <button
                  type="button"
                  key={section}
                  onClick={() => visit('[data-section="' + section + '"]')}
                >
                  {section === "Feats" ? "Rules & feats" : section}
                </button>
              ))}
            </nav>
          )}
        </div>
        <div className="stepfields" key={level}>
          {level <= 1 ? (
            <>
              {notices}
              <Origin d={origin} set={update} locked={edit} />
              {!edit && (
                <div className="fieldblock" data-section="Equipment">
                  <div className="planheading">
                    <h3>
                      Starting equipment · {moneyText(Math.abs(balance))}{" "}
                      {balance < 0 ? "over budget" : "left"}
                    </h3>
                    <button
                      className="link"
                      onClick={() =>
                        equip({
                          ...starting,
                          purchases: price ? [] : suggested,
                        })
                      }
                    >
                      {price ? "Clear gear" : "Select suggested gear"}
                    </button>
                  </div>
                  {target > 1 && (
                    <>
                      <label>
                        Starting wealth
                        <Select
                          value={starting.funds}
                          onChange={(e) =>
                            equip({
                              ...starting,
                              funds: e.target.value as Starting["funds"],
                              permanent: [],
                            })
                          }
                        >
                          <option value="standard">
                            {allowance(target, "standard")} gp plus permanent
                            items
                          </option>
                          <option value="lump">
                            {allowance(target, "lump")} gp lump sum
                          </option>
                          <option value="base">Level 1 funds · 15 gp</option>
                        </Select>
                      </label>
                      <small>
                        {starting.funds === "standard"
                          ? "Permanent items with GM approval · " +
                            itemGrants(target)
                          : starting.funds === "lump"
                            ? "With GM approval, buy common items up to level " +
                              (target - 1) +
                              "."
                            : "Use the original level 1 budget."}{" "}
                        <a
                          target="_blank"
                          rel="noreferrer"
                          href="https://2e.aonprd.com/Rules.aspx?ID=2662"
                        >
                          Starting treasure ↗
                        </a>
                      </small>
                    </>
                  )}
                  <Treasure
                    origin={origin}
                    target={target}
                    starting={starting}
                    equip={equip}
                    balance={balance}
                  />
                  <small>
                    Suggested purchases · Weapons, armor and shields start
                    equipped. Adjust what you wear and carry below.
                    {gear.filter((x) => x.category === "Armor").length > 1 &&
                      " Selecting another armor replaces your current armor and refunds its price."}
                    {starting.purchases.length >= 8 &&
                      " Uncheck a purchase to change your eight selections."}
                  </small>
                  <div className="pickgrid">
                    {gear.map((x) => (
                      <label className="row" key={x.label}>
                        <input
                          type="checkbox"
                          checked={starting.purchases.includes(x.label)}
                          disabled={
                            starting.purchases.length >= 8 &&
                            !starting.purchases.includes(x.label)
                          }
                          onChange={() =>
                            equip({
                              ...starting,
                              purchases: toggle(
                                starting.purchases,
                                x.label,
                              ).filter(
                                (id) =>
                                  x.category !== "Armor" ||
                                  id === x.label ||
                                  stockByName.get(id)?.category !== "Armor",
                              ),
                            })
                          }
                        />
                        <span>
                          {x.label}
                          {x.pack > 1 ? " × " + x.pack : ""}
                          <small>
                            {moneyText(x.price)} · Item level {x.level}
                            {gearRating(x) && " · " + gearRating(x)}
                            {!suggested.includes(x.label) &&
                              " · Kept from earlier kit"}
                          </small>
                        </span>
                      </label>
                    ))}
                  </div>
                  <Loadout
                    base={last}
                    target={target}
                    state={outfitted}
                    starting={starting}
                    equip={equip}
                    error={gearError}
                  />
                </div>
              )}
              {!edit && (
                <BuildDetails
                  s={last}
                  story={story}
                  changeStory={changeStory}
                  profile={profile}
                  changeProfile={changeProfile}
                />
              )}
            </>
          ) : (
            <AdvanceFields
              data={d}
              s={states[level - 2]}
              revisit={() => jump(1)}
              set={(data) => apply({ ...steps, [level]: data })}
            />
          )}
        </div>
      </div>
      {edit && (
        <div className="retraining">
          <label className="row">
            <input
              type="checkbox"
              checked={retrain}
              onChange={(e) => train(e.target.checked)}
            />
            Downtime retraining
          </label>
          {retrain && (
            <>
              <small>
                Change one feat, skill or feature at its original level. Check
                eligibility and duration with your GM.{" "}
                <a
                  href="https://2e.aonprd.com/Rules.aspx?ID=2447"
                  target="_blank"
                  rel="noreferrer"
                >
                  Rules ↗
                </a>
              </small>
              <div className="pair">
                <label>
                  Downtime days
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={days}
                    onChange={(e) => duration(e.target.value)}
                  />
                </label>
                <label>
                  Fee in copper
                  <input
                    type="number"
                    min="0"
                    max="1000000000"
                    value={cost}
                    onChange={(e) => fee(e.target.value)}
                  />
                </label>
              </div>
            </>
          )}
        </div>
      )}
      <footer className="planfoot">
        <div className="grow">
          {notice}
          {blockers.length ? (
            <div id="build-blockers">
              {blockers.map(({ reason, level, selector }) => (
                <button
                  key={reason}
                  className="link problem"
                  onClick={() => {
                    jump(level);
                    window.requestAnimationFrame?.(() => visit(selector));
                  }}
                >
                  {reason}
                </button>
              ))}
            </div>
          ) : (
            <small>
              {edit
                ? "Review changes before applying."
                : "Level " +
                  target +
                  " · " +
                  last?.hp +
                  " HP · " +
                  moneyText(balance) +
                  " · Remaster"}
              {!edit && !hasGear && " · No gear selected"}
            </small>
          )}
        </div>
        <button onClick={close}>Cancel</button>
        {level < target && level < pending && (
          <button onClick={() => jump(level + 1)}>Next level</button>
        )}
        <button
          aria-describedby={blockers.length ? "build-blockers" : undefined}
          disabled={
            busy ||
            blockers.length > 0 ||
            (retrain &&
              (!Number.isInteger(+days) ||
                +days < 1 ||
                +days > 365 ||
                !Number.isInteger(+cost) ||
                +cost < 0 ||
                +cost > 1e9))
          }
          className="primary"
          onClick={submit}
        >
          {edit
            ? retrain
              ? "Review retraining"
              : "Review changes"
            : chooseSpells
              ? "Choose spells"
              : "Review build"}
        </button>
      </footer>
    </div>
  );
}
export function LevelList({
  state: s,
  edit,
}: {
  state: State;
  edit?: (n: number) => void;
}) {
  const p = s.progress ?? s.candidate,
    b = s.build;
  const first = s.progress?.origin;
  const issue = edit ? savedPlanIssue(s) : undefined;
  return (
    <div className="levelcards">
      {issue && (
        <p role="alert">
          Review saved level {issue.level}. {issue.reason} Your saved choices
          are unchanged.
        </p>
      )}
      {first?.levelZero && (
        <section>
          <h3>
            Level 0 ·{" "}
            {first.apprentice
              ? first.apprentice.role + " apprentice"
              : "Commoner"}
          </h3>
          {first.apprentice && <p>{apprenticeBenefit(first.apprentice)}</p>}
          <p>Trained weapon · {first.levelZero}</p>
          <p>{p?.feats.map((x) => x.label).join(" · ")}</p>
        </section>
      )}
      {range(b.level).map((n) => {
        const journal = s.progress?.journal.find((x) => x.level === n),
          selection = journal?.selection;
        const feats = p?.feats.filter((f) => f.level === n) ?? [];
        const feature = [
          classFeature(b.role, n),
          first?.dual &&
            first.dual.role + " · " + classFeature(first.dual.role, n),
        ]
          .filter(Boolean)
          .join(" · ");
        const learned = selection?.skills ?? [];
        const boosts = n === 1 ? first?.freeBoosts : selection?.boosts;
        return (
          <section key={n}>
            <div className="planheading">
              <h3>Level {n}</h3>
              {edit && (
                <button
                  aria-label={"Edit level " + n}
                  className="link"
                  onClick={() => edit(n)}
                >
                  Edit
                </button>
              )}
            </div>
            {n === 1 && (
              <p>
                {[
                  b.ancestry,
                  p?.heritage,
                  p?.background,
                  b.role,
                  p?.path,
                  first?.dual?.role,
                  first?.dual?.path,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            {feature && <small>{feature}</small>}
            {Object.entries(
              (n === 1 ? first?.features : selection?.features) ?? {},
            ).map(([label, value]) => (
              <div className="choicepair" key={label}>
                <span>{label}</span>
                <b>{value}</b>
              </div>
            ))}
            {n === 1 &&
              first &&
              [
                first.thesis,
                first.hex,
                first.font,
                first.devotion,
                first.deity,
              ].some(Boolean) && (
                <div className="choicepair">
                  <span>Class choices</span>
                  <b>
                    {[
                      first.thesis,
                      first.hex,
                      first.font,
                      first.devotion,
                      first.deity,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </b>
                </div>
              )}
            {feats.map((f, j) => (
              <div className="choicepair" key={j}>
                <span>{f.kind}</span>
                <b>{f.label}</b>
              </div>
            ))}
            {n === 1 && first && (
              <div className="choicepair">
                <span>Training</span>
                <b>{first.trained.join(", ")}</b>
              </div>
            )}
            {!!boosts?.length && (
              <div className="choicepair">
                <span>{n === 1 ? "Free boosts" : "Boosts"}</span>
                <b>{boosts.join(" · ")}</b>
              </div>
            )}
            {n === 1 && p?.heritageSkill && (
              <div className="choicepair">
                <span>Skilled Human</span>
                <b>{p.heritageSkill} becomes expert at level 5</b>
              </div>
            )}
            {!!selection?.dedicationSkills?.length && (
              <div className="choicepair">
                <span>Dedication</span>
                <b>{selection.dedicationSkills.join(", ")}</b>
              </div>
            )}
            {!!learned.length && (
              <div className="choicepair">
                <span>Skill increase</span>
                <b>{learned.join(", ")}</b>
              </div>
            )}
            {selection?.weaponGroup && (
              <div className="choicepair">
                <span>Weapon group</span>
                <b>{selection.weaponGroup}</b>
              </div>
            )}
            {selection?.language && (
              <div className="choicepair">
                <span>Language</span>
                <b>{selection.language}</b>
              </div>
            )}
            {selection?.perfection && (
              <div className="choicepair">
                <span>Save</span>
                <b>{selection.perfection}</b>
              </div>
            )}
            {selection?.notes ? (
              <p>{selection.notes}</p>
            ) : !selection && journal?.details ? (
              <p>{journal.details}</p>
            ) : null}
            {!feature && !feats.length && !journal && n > 1 && (
              <small>Choices unavailable from this sheet.</small>
            )}
          </section>
        );
      })}
    </div>
  );
}
