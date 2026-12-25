import { useMemo, useState } from "react";
import { storyLimit } from "../../packages/domain/story.ts";
import { AlignmentMatrix } from "./alignment.tsx";
import { alignmentCues } from "../../packages/content/alignments.ts";
import {
  createClassNpc,
  type NpcBuild,
} from "../../packages/domain/npc-builder.ts";
import { Miniature } from "./map-miniature.tsx";
import { MiniaturePicker } from "./miniature-picker.tsx";
import { NpcBuildFields } from "./npc-builder.tsx";
import {
  classBuilds,
  creatureBuilds,
  starterNpc,
} from "../../packages/domain/npc-starters.ts";
import {
  adjustNpc,
  copyNpcs,
  creatureAction,
  creatureActions,
  cardIssue,
  createNpc,
  maxNpcActions,
  npcArt,
  npcBenchmarks,
  npcRoles,
  npcSchema,
  npcWarnings,
  rebuildNpc,
  updateNpc,
  type Npc,
  type NpcAction,
  type NpcRole,
} from "../../packages/domain/npcs.ts";

const levels = Array.from({ length: 26 }, (_, i) => i - 1);
const pcLevels = levels.filter((n) => n >= 1 && n <= 20);
const signed = (n: number) => (n > 0 ? "+" + n : String(n));
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
const roles = npcRoles.map((r) => (
  <option key={r} value={r}>
    {title(r)}
  </option>
));
const levelOption = (n: number) => (
  <option key={n} value={n}>
    {n}
  </option>
);
const levelOptions = levels.map(levelOption);
const specialSpeeds = {
  flySpeed: "Fly",
  swimSpeed: "Swim",
  climbSpeed: "Climb",
  burrowSpeed: "Burrow",
} as const;
const optionalStats = {
  ...specialSpeeds,
  ammo: "Ammunition",
  spellAttack: "Spell attack",
  spellDC: "Spell DC",
  regeneration: "Regeneration",
  shield: "Shield HP",
  hardness: "Shield Hardness",
  fastHealing: "Fast healing",
};
const features = {
  diehard: "Diehard",
  toughness: "Toughness",
  underwaterMarauder: "Underwater Marauder",
} as const;

function Benchmarks({ level }: { level: number }) {
  const b = npcBenchmarks(level);
  const rows = {
    "Perception and saves": b.save,
    Skills: b.skill,
    AC: b.ac,
    HP: b.hpRange,
    Attack: b.attack,
    "Strike damage": b.damage,
    "Spell DC": b.dc,
  };
  return (
    <details>
      <summary>Level {level} benchmarks</summary>
      {Object.entries(rows).map(([name, bands]) => (
        <p key={name}>
          <b>{name}</b> ·{" "}
          {Object.entries(bands)
            .map(
              ([band, value]) =>
                band + " " + (Array.isArray(value) ? value.join("–") : value),
            )
            .join(" · ")}
        </p>
      ))}
      <p>Limited area damage · {b.limitedArea}</p>
      <a
        href="https://2e.aonprd.com/Rules.aspx?ID=2874"
        target="_blank"
        rel="noreferrer"
      >
        GM Core creature tables
      </a>
    </details>
  );
}

function ActionLine({ action: a }: { action: NpcAction }) {
  const cost =
    a.cost === "reaction"
      ? "Reaction"
      : a.cost === 0
        ? "Free action"
        : a.cost === 1
          ? "1 action"
          : a.cost + " actions";
  return (
    <p>
      <b>{a.name}</b> · {cost}
      {a.attack !== undefined && " · Attack " + signed(a.attack)}
      {a.reach !== undefined && " · Reach " + a.reach + " ft"}
      {a.range !== undefined && " · Range " + a.range + " ft"}
      {a.damage &&
        " · " + a.damage + " " + (a.healing ? "healing" : (a.damageType ?? ""))}
      {a.secondary && " + " + a.secondary.formula + " " + a.secondary.type}
      {a.save && " · " + (a.basic ? "Basic " : "") + a.save}
      {a.dc !== undefined && " DC " + a.dc}
      {a.uses && " · " + a.uses + (a.uses === 1 ? " use" : " uses")}
      {a.pool && " · Pool “" + a.pool + "”"}
      {a.traits && " · " + a.traits}
      {a.recharge && " · Recharge 1d" + a.recharge + " rounds"}
      {a.rider && " · " + a.rider.label + " " + a.rider.value}
      {a.trigger && (
        <>
          {" "}
          · <b>Trigger</b> {a.trigger}
        </>
      )}{" "}
      {a.trigger !== a.effect && a.effect}
    </p>
  );
}

// This card includes private details and is for the GM only.
export function NpcCard({ npc: n }: { npc: Npc }) {
  const other =
    n.noncombatLevel !== undefined && npcBenchmarks(n.noncombatLevel);
  return (
    <div className="notice">
      <div>
        <b>{n.name}</b> · Level {n.level} {n.adjustment?.kind} {n.role} ·{" "}
        {n.size} · {n.traits}
      </div>
      {n.story && (
        <p className="lines">
          <b>GM story notes</b>
          {"\n"}
          {n.story}
        </p>
      )}
      {n.alignment && (
        <p>
          <b>{n.alignment}</b> · {alignmentCues[n.alignment]}
        </p>
      )}
      <p>
        <b>
          AC {n.ac} · {n.hp} max HP
        </b>{" "}
        · Fort {signed(n.fortitude)} · Ref {signed(n.reflex)} · Will{" "}
        {signed(n.will)} · Speed {n.speed} ft
        {(Object.keys(specialSpeeds) as (keyof typeof specialSpeeds)[]).map(
          (key) =>
            n[key] !== undefined &&
            " · " + specialSpeeds[key] + " " + n[key] + " ft",
        )}
        {n.ammo !== undefined && " · Ammunition " + n.ammo}
        {n.spellAttack !== undefined &&
          " · Spell attack " + signed(n.spellAttack)}
        {n.spellDC !== undefined && " · Spell DC " + n.spellDC}
        {(Object.keys(features) as (keyof typeof features)[]).map(
          (key) => n[key] && " · " + features[key],
        )}
      </p>
      <p>
        Perception {signed(n.perception)} · {n.senses} ·{" "}
        {n.skills.map((s) => s.name + " " + signed(s.modifier)).join(", ")}
      </p>
      <p>
        Immunities {n.immunities || "—"} · Weaknesses {n.weaknesses || "—"} ·
        Resistances {n.resistances || "—"}
        {!!n.fastHealing && " · Fast healing " + n.fastHealing}
        {!!n.shield &&
          " · Shield " + n.shield + " HP · Hardness " + (n.hardness ?? 0)}
        {!!n.regeneration && " · Regeneration " + n.regeneration}
        {n.deactivatedBy && " (deactivated by " + n.deactivatedBy + ")"}
      </p>
      <p>
        <b>Goal</b> {n.goal} <b>Opening</b> {n.opening}
      </p>
      {n.actions.map((action, i) => (
        <ActionLine key={i} action={action} />
      ))}
      {other && (
        <p>
          {n.specialty || "Non-combat"} level {n.noncombatLevel} · Suggested
          high skill {signed(other.skill.high)}, Perception and Will{" "}
          {signed(other.save.moderate)} to {signed(other.save.high)}
        </p>
      )}
      {(
        [
          "location",
          "allegiance",
          "orders",
          "motive",
          "surrender",
          "notes",
        ] as const
      ).map(
        (key) =>
          n[key] && (
            <p className="lines" key={key}>
              <b>{key === "notes" ? "Private notes" : title(key)}</b> {n[key]}
            </p>
          ),
      )}
      {npcWarnings(n).map((w, i) => (
        <p key={i}>
          <b>{w}</b>
        </p>
      ))}
      <Benchmarks level={n.level} />
    </div>
  );
}

type Edit = (patch: Partial<Npc>) => void;

function ActionEditor({
  action: a,
  weapons,
  change,
}: {
  action: NpcAction;
  weapons: NpcAction[];
  change: (patch: Partial<NpcAction>) => void;
}) {
  return (
    <>
      <div className="wrap">
        <label>
          Action name
          <input
            maxLength={100}
            value={a.name}
            onChange={(e) => change({ name: e.target.value })}
          />
        </label>
        <label>
          Action cost
          <select
            value={a.cost}
            onChange={(e) =>
              change({
                cost:
                  e.target.value === "reaction"
                    ? "reaction"
                    : (+e.target.value as 0 | 1 | 2 | 3),
              })
            }
          >
            <option value="0">Free action</option>
            <option value="1">1 action</option>
            <option value="2">2 actions</option>
            <option value="3">3 actions</option>
            <option value="reaction">Reaction</option>
          </select>
        </label>
        {(["attack", "reach", "range", "dc", "uses"] as const).map((key) => (
          <label key={key}>
            {key === "dc" ? "DC" : title(key)}
            {(key === "reach" || key === "range") && " (ft)"}
            <input
              type="number"
              value={a[key] ?? ""}
              onChange={(e) =>
                change({
                  [key]: e.target.value === "" ? undefined : +e.target.value,
                })
              }
            />
          </label>
        ))}
        <label>
          Save
          <select
            value={a.save ?? ""}
            onChange={(e) =>
              change({
                save: (e.target.value || undefined) as NpcAction["save"],
              })
            }
          >
            <option value="">None</option>
            <option>Fortitude</option>
            <option>Reflex</option>
            <option>Will</option>
          </select>
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={!!a.basic}
            onChange={(e) => change({ basic: e.target.checked || undefined })}
          />
          Basic save
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={!!a.fixedDC}
            onChange={(e) => change({ fixedDC: e.target.checked || undefined })}
          />
          Keep DC fixed
        </label>
        <label>
          Damage
          <input
            maxLength={140}
            placeholder="1d8+4"
            value={a.damage ?? ""}
            onChange={(e) => change({ damage: e.target.value || undefined })}
          />
        </label>
        <label>
          Damage type
          <input
            maxLength={100}
            value={a.damageType ?? ""}
            onChange={(e) =>
              change({ damageType: e.target.value || undefined })
            }
          />
        </label>
        {a.secondary && (
          <>
            <label>
              Secondary damage
              <input
                maxLength={140}
                value={a.secondary.formula}
                onChange={(e) =>
                  change({
                    secondary: { ...a.secondary!, formula: e.target.value },
                  })
                }
              />
            </label>
            <label>
              Secondary damage type
              <input
                maxLength={100}
                value={a.secondary.type}
                onChange={(e) =>
                  change({
                    secondary: { ...a.secondary!, type: e.target.value },
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() => change({ secondary: undefined })}
            >
              Remove secondary damage
            </button>
          </>
        )}
      </div>
      <details>
        <summary>Attack traits, spells and shared uses</summary>
        <div className="wrap">
          <label>
            Action traits
            <input
              maxLength={500}
              value={a.traits ?? ""}
              onChange={(e) => change({ traits: e.target.value || undefined })}
            />
          </label>
          <label>
            Spell name
            <input
              maxLength={100}
              value={a.spell ?? ""}
              onChange={(e) => change({ spell: e.target.value || undefined })}
            />
          </label>
          <label>
            Spell rank
            <input
              type="number"
              min={1}
              max={10}
              value={a.rank ?? ""}
              onChange={(e) =>
                change({
                  rank: e.target.value === "" ? undefined : +e.target.value,
                })
              }
            />
          </label>
          <label>
            Shared pool
            <input
              maxLength={100}
              value={a.pool ?? ""}
              onChange={(e) => change({ pool: e.target.value || undefined })}
            />
          </label>
        </div>
        <small>
          Use the same pool name and use limit for spells that spend the same
          resource. Leave the pool blank for individually prepared spells.
        </small>
        <div className="wrap">
          {(
            [
              ["agile", "Agile", false],
              ["dexterityAttack", "Dexterity attack", !!a.range],
              ["strengthDamage", "Strength to damage", !a.range],
              ["weaponNonlethal", "Nonlethal weapon", false],
              [
                "ammunition",
                "Uses ammunition",
                !!a.range && !a.spell && a.attack !== undefined,
              ],
              ["area", "Area effect", false],
              ["healing", "Healing", false],
            ] as const
          ).map(([key, label, initial]) => (
            <label className="row" key={key}>
              <input
                type="checkbox"
                checked={a[key] ?? initial}
                onChange={(e) => change({ [key]: e.target.checked })}
              />
              {label}
            </label>
          ))}
        </div>
      </details>
      <div className="gm-fields">
        {a.attack === undefined && !a.spell && !a.reloadId && (
          <label>
            Linked Strike
            <select
              value={a.strikeId ?? ""}
              onChange={(e) =>
                change({ strikeId: e.target.value || undefined })
              }
            >
              <option value="">None</option>
              {weapons.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label>
          Recharge die (rounds)
          <input
            type="number"
            min={1}
            max={100}
            value={a.recharge ?? ""}
            onChange={(e) =>
              change(
                e.target.value
                  ? { recharge: +e.target.value, uses: 1 }
                  : { recharge: undefined },
              )
            }
          />
        </label>
        <label>
          Applied condition
          <input
            maxLength={90}
            value={a.rider?.label ?? ""}
            onChange={(e) =>
              change({
                rider: e.target.value
                  ? { value: 1, ...a.rider, label: e.target.value }
                  : undefined,
              })
            }
          />
        </label>
        {a.rider &&
          (
            [
              ["value", "Condition value or stage"],
              ["rounds", "Rounds until review"],
              ["saveDC", "Affliction save DC"],
              ["immunity", "Temporary immunity (rounds)"],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={1}
                max={key === "saveDC" ? 120 : 99999}
                value={a.rider![key] ?? ""}
                onChange={(e) =>
                  change({
                    rider: {
                      ...a.rider!,
                      [key]: e.target.value
                        ? +e.target.value
                        : key === "value"
                          ? 1
                          : undefined,
                    },
                  })
                }
              />
            </label>
          ))}
      </div>
      {a.rider && (
        <small>
          Apply on a hit or failed save, or directly without a check. Review
          critical outcomes and stage effects.
        </small>
      )}
      <label>
        Trigger
        <input
          maxLength={500}
          value={a.trigger ?? ""}
          onChange={(e) => change({ trigger: e.target.value || undefined })}
        />
      </label>
      <label>
        Effect
        <textarea
          maxLength={500}
          value={a.effect}
          onChange={(e) => change({ effect: e.target.value })}
        />
      </label>
    </>
  );
}

function CardFields({ npc: n, edit }: { npc: Npc; edit: Edit }) {
  return (
    <>
      <details>
        <summary>Identity, orders and private notes</summary>
        <div className="wrap">
          {(
            [
              "allegiance",
              "orders",
              "motive",
              "surrender",
              "specialty",
            ] as const
          ).map((key) => (
            <label key={key}>
              {key === "surrender" ? "Surrender threshold" : title(key)}
              <input
                value={n[key]}
                maxLength={
                  key === "allegiance" || key === "specialty" ? 100 : 500
                }
                onChange={(e) => edit({ [key]: e.target.value })}
              />
            </label>
          ))}
          <label>
            Non-combat level
            <select
              value={n.noncombatLevel ?? ""}
              onChange={(e) =>
                edit({
                  noncombatLevel:
                    e.target.value === "" ? undefined : +e.target.value,
                })
              }
            >
              <option value="">Use combat level</option>
              {levelOptions}
            </select>
          </label>
        </div>
        <label>
          Private notes
          <textarea
            maxLength={4000}
            value={n.notes}
            onChange={(e) => edit({ notes: e.target.value })}
          />
        </label>
      </details>
      <details>
        <summary>Combat statistics and skills</summary>
        <div className="wrap">
          {(
            [
              "size",
              "traits",
              "senses",
              "immunities",
              "weaknesses",
              "resistances",
            ] as const
          ).map((key) => (
            <label key={key}>
              {title(key)}
              <input
                maxLength={key === "size" ? 100 : 500}
                value={n[key]}
                onChange={(e) => edit({ [key]: e.target.value })}
              />
            </label>
          ))}
          {(
            [
              "perception",
              "speed",
              "ac",
              "hp",
              "fortitude",
              "reflex",
              "will",
            ] as const
          ).map((key) => (
            <label key={key}>
              {key === "hp" ? "Max HP" : key === "ac" ? "AC" : title(key)}
              <input
                type="number"
                value={Number.isFinite(n[key]) ? n[key] : ""}
                onChange={(e) => edit({ [key]: e.target.valueAsNumber })}
              />
            </label>
          ))}
        </div>
        <div className="wrap">
          {(Object.keys(optionalStats) as (keyof typeof optionalStats)[]).map(
            (key) => (
              <label key={key}>
                {optionalStats[key]}
                <input
                  type="number"
                  value={n[key] ?? ""}
                  onChange={(e) =>
                    edit({
                      [key]:
                        e.target.value === "" ? undefined : +e.target.value,
                    })
                  }
                />
              </label>
            ),
          )}
          <label>
            Regeneration deactivated by
            <input
              maxLength={500}
              value={n.deactivatedBy ?? ""}
              onChange={(e) =>
                edit({ deactivatedBy: e.target.value || undefined })
              }
            />
          </label>
        </div>
        <div className="wrap">
          {(Object.keys(features) as (keyof typeof features)[]).map((key) => (
            <label className="row" key={key}>
              <input
                type="checkbox"
                checked={!!n[key]}
                onChange={(e) => edit({ [key]: e.target.checked || undefined })}
              />
              {features[key]}
            </label>
          ))}
        </div>
        {n.skills.map((s, i) => (
          <div key={i} className="wrap">
            <label>
              Skill
              <input
                maxLength={100}
                value={s.name}
                onChange={(e) =>
                  edit({
                    skills: n.skills.with(i, { ...s, name: e.target.value }),
                  })
                }
              />
            </label>
            <label>
              Modifier
              <input
                type="number"
                value={Number.isFinite(s.modifier) ? s.modifier : ""}
                onChange={(e) =>
                  edit({
                    skills: n.skills.with(i, {
                      ...s,
                      modifier: e.target.valueAsNumber,
                    }),
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() =>
                edit({ skills: n.skills.filter((_, j) => i !== j) })
              }
            >
              Remove skill
            </button>
          </div>
        ))}
        <button
          type="button"
          disabled={n.skills.length >= 24}
          onClick={() =>
            edit({ skills: [...n.skills, { name: "", modifier: 0 }] })
          }
        >
          Add skill
        </button>
      </details>
      <details>
        <summary>Opening turn, attacks and abilities</summary>
        <label>
          Opening turn
          <textarea
            maxLength={500}
            value={n.opening}
            onChange={(e) => edit({ opening: e.target.value })}
          />
        </label>
        {n.actions.map((a, i) => (
          <details key={i}>
            <summary>
              {i + 1}. {a.name || "New action"}
            </summary>
            <ActionEditor
              action={a}
              weapons={n.actions.filter(
                (w) =>
                  w.id && w.attack !== undefined && !w.spell && !w.maneuver,
              )}
              change={(data) =>
                edit({ actions: n.actions.with(i, { ...a, ...data }) })
              }
            />
            <div className="wrap">
              {i > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    edit({
                      actions: n.actions
                        .with(i - 1, a)
                        .with(i, n.actions[i - 1]),
                    })
                  }
                >
                  Move up
                </button>
              )}
              <button
                type="button"
                disabled={n.actions.length === 1}
                onClick={() =>
                  edit({ actions: n.actions.filter((_, j) => i !== j) })
                }
              >
                Remove action
              </button>
            </div>
          </details>
        ))}
        <button
          type="button"
          disabled={n.actions.length >= maxNpcActions}
          onClick={() =>
            edit({
              actions: [
                ...n.actions,
                { id: crypto.randomUUID(), name: "", cost: 1, effect: "" },
              ],
            })
          }
        >
          Add action
        </button>
        <p>
          Creature abilities · review the suggested numbers, timing and targets
          against your creature.
        </p>
        <div className="wrap">
          {creatureActions.map((name) => (
            <button
              type="button"
              key={name}
              disabled={n.actions.length >= maxNpcActions}
              onClick={() =>
                edit({
                  actions: [
                    ...n.actions,
                    creatureAction(n, name, crypto.randomUUID()),
                  ],
                })
              }
            >
              Add {name}
            </button>
          ))}
        </div>
      </details>
    </>
  );
}

function Tune({ npc, replace }: { npc: Npc; replace: (n: Npc) => void }) {
  const [role, setRole] = useState(npc.role);
  const [level, setLevel] = useState(npc.level);
  const [kind, setKind] = useState<"weak" | "elite" | "rebuild">();
  let preview: Npc | undefined,
    error = "";
  if (kind) {
    try {
      preview =
        kind === "rebuild"
          ? rebuildNpc(npc, role, level)
          : adjustNpc(npc, kind);
    } catch {
      error =
        "This adjustment would put a statistic outside the supported range. Edit the card or rebuild instead.";
    }
  }
  return (
    <details>
      <summary>Weak, Elite or rebuild</summary>
      {npc.adjustment ? (
        <p>
          Already {npc.adjustment.kind} from level {npc.adjustment.from}.
          Rebuild before applying another adjustment.
        </p>
      ) : (
        <div className="wrap">
          <button
            type="button"
            disabled={npc.level < 1}
            onClick={() => setKind("weak")}
          >
            Preview Weak
          </button>
          <button
            type="button"
            disabled={npc.level >= 24}
            onClick={() => setKind("elite")}
          >
            Preview Elite
          </button>
          <small>
            Weak starts at level 1. Elite can raise a card to level 24.
          </small>
        </div>
      )}
      <div className="wrap">
        <label>
          Rebuild role
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as NpcRole)}
          >
            {roles}
          </select>
        </label>
        <label>
          Rebuild level
          <select value={level} onChange={(e) => setLevel(+e.target.value)}>
            {levelOptions}
          </select>
        </label>
        <button type="button" onClick={() => setKind("rebuild")}>
          Preview rebuild
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {kind && preview && (
        <>
          {kind === "rebuild" && (
            <p>
              Rebuilding replaces combat statistics, custom actions and the
              opening turn. The person keeps their identity and orders.
            </p>
          )}
          <b>Before</b>
          <NpcCard npc={npc} />
          <b>After</b>
          <NpcCard npc={preview} />
          <div className="wrap">
            <button
              type="button"
              onClick={() => {
                replace(preview);
                setKind(undefined);
              }}
            >
              Apply {title(kind)} to draft
            </button>
            <button type="button" onClick={() => setKind(undefined)}>
              Dismiss preview
            </button>
          </div>
        </>
      )}
    </details>
  );
}

type LibraryProps = {
  npcs: Npc[];
  templates: Npc[];
  partyLevel: number;
  suggestedLevel?: number;
  save: (npcs: Npc[], templates: Npc[]) => void;
  remove: (n: Npc, template: boolean) => void;
};
type Editor = { kind: "npc" | "template" | "new"; original: Npc; draft: Npc };

function LibraryList({
  items,
  template,
  open,
  remove,
}: {
  remove: LibraryProps["remove"];
  items: Npc[];
  template: boolean;
  open: (edit: Editor) => void;
}) {
  const [id, select] = useState("");
  const [confirm, ask] = useState("");
  const selected = items.find((n) => n.id === id) ?? items.at(-1);
  if (!selected) return null;
  return (
    <div className="notice">
      <div className="npc-selection">
        <Miniature art={npcArt(selected)} />
        <label>
          {template ? "Reusable templates" : "Saved NPCs"} ({items.length})
          <select value={selected.id} onChange={(e) => select(e.target.value)}>
            {items.map((n, i) => (
              <option key={n.id} value={n.id}>
                {i + 1}. {n.name} · Level {n.level} {n.role} {n.location}
                {n.alignment && " · " + n.alignment}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="wrap">
        <button
          type="button"
          onClick={() =>
            open({
              kind: template ? "template" : "npc",
              original: selected,
              draft: selected,
            })
          }
        >
          {template ? "Edit template" : "Edit NPC"}
        </button>
        <button
          type="button"
          onClick={() =>
            open({
              kind: "new",
              original: selected,
              draft: template
                ? selected
                : { ...selected, name: selected.name.slice(0, 95) + " copy" },
            })
          }
        >
          {template ? "Use template" : "Duplicate"}
        </button>
        {confirm === selected.id ? (
          <>
            <button
              type="button"
              onClick={() => {
                remove(selected, template);
                ask("");
              }}
            >
              Confirm removal of {selected.name}
            </button>
            <button type="button" onClick={() => ask("")}>
              Keep {selected.name}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => ask(selected.id)}>
            Remove {template ? "template" : "NPC"}
          </button>
        )}
      </div>
      <details>
        <summary>{selected.name} · Combat card</summary>
        <NpcCard npc={selected} />
      </details>
    </div>
  );
}

type CreateProps = Pick<LibraryProps, "npcs" | "partyLevel"> & {
  create: (npc: Npc) => void;
};

export function NpcLibrary(props: LibraryProps | CreateProps) {
  const { npcs, partyLevel } = props;
  const library = "save" in props ? props : undefined;
  const suggestedLevel = library?.suggestedLevel;
  const [role, setRole] = useState<NpcRole>("guard");
  const [build, setBuild] = useState("");
  const [pc, setPc] = useState<NpcBuild>();
  const [pick, setPick] = useState("relative:0");
  const [quick, setQuick] = useState<
    Partial<
      Pick<Npc, "name" | "goal" | "location" | "alignment" | "story" | "art">
    >
  >({});
  const [quantity, setQuantity] = useState(1);
  const [editor, setEditor] = useState<Editor>();
  const [error, setError] = useState("");
  const availableLevels = pc ? pcLevels : levels;
  const suggestion =
    suggestedLevel !== undefined && availableLevels.includes(suggestedLevel)
      ? suggestedLevel
      : undefined;
  const level =
    pick === "xp"
      ? suggestion
      : pick.startsWith("relative:")
        ? partyLevel + Number(pick.slice(9))
        : Number(pick);
  const inRange = level !== undefined && availableLevels.includes(level);
  const draftLevel = inRange ? level : partyLevel;
  const generated = useMemo(() => {
    if (!pc || !inRange) return;
    try {
      return { card: createClassNpc(pc, level, "draft") };
    } catch (error) {
      return { error: "Could not build this NPC. " + (error as Error).message };
    }
  }, [pc, inRange, level]);
  const base =
    generated?.card ??
    (build
      ? starterNpc(build, draftLevel, "draft")
      : createNpc(role, draftLevel, "draft"));
  const npc = editor?.draft ?? {
    ...base,
    ...quick,
    art: quick.art ?? base.art,
  };
  const valid = npcSchema.safeParse(npc);
  const issue = valid.error?.issues[0];
  const problem = cardIssue(npc);
  const adding = !editor || editor.kind === "new";
  const fits =
    Number.isInteger(quantity) &&
    quantity >= 1 &&
    quantity + npcs.length <= 500;
  const invalidLevel = !editor && !inRange;
  const invalidBuild = invalidLevel || (!editor && !!generated?.error);
  function edit(data: Partial<Npc>) {
    setError("");
    if (editor) setEditor({ ...editor, draft: { ...npc, ...data } });
    else setQuick({ ...quick, ...data });
  }
  function reset() {
    setEditor(undefined);
    setQuantity(1);
    setQuick({});
    setError("");
  }
  function submit(asTemplate: boolean) {
    if (!valid.success || invalidBuild || problem) return;
    const draft = valid.data;
    try {
      if ("create" in props) {
        if (fits) props.create(copyNpcs(draft, [crypto.randomUUID()])[0]);
        return;
      }
      const { save, templates } = props;
      if (editor?.kind === "template")
        save(npcs, updateNpc(templates, editor.original, draft));
      else if (asTemplate)
        save(npcs, [...templates, ...copyNpcs(draft, [crypto.randomUUID()])]);
      else if (editor?.kind === "npc")
        save(updateNpc(npcs, editor.original, draft), templates);
      else if (fits)
        save(
          [
            ...npcs,
            ...copyNpcs(
              draft,
              Array.from({ length: quantity }, () => crypto.randomUUID()),
            ),
          ],
          templates,
        );
      reset();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function open(next: Editor) {
    setEditor(next);
    setQuantity(1);
    setError("");
  }
  return (
    <section className="card">
      {library && <h2>NPC library</h2>}
      {!editor && (
        <label className="row">
          <input
            type="checkbox"
            checked={!!pc}
            onChange={(e) => {
              if (
                e.target.checked &&
                (level === undefined || !pcLevels.includes(level))
              )
                setPick(String(Math.min(20, Math.max(1, partyLevel))));
              setPc(
                e.target.checked
                  ? { role: "Fighter", automaticBonus: true }
                  : undefined,
              );
            }}
          />
          Build with PC rules
        </label>
      )}
      {pc && !editor && <NpcBuildFields build={pc} change={setPc} />}
      {editor ? (
        <p>
          {adding
            ? "New NPC"
            : editor.kind === "npc"
              ? "Editing NPC"
              : "Editing template"}{" "}
          · Level {npc.level} {npc.role} · {editor.original.name}
        </p>
      ) : (
        <div className="wrap">
          {!pc && (
            <label>
              NPC role
              <select
                value={build || role}
                onChange={(e) => {
                  const value = e.target.value;
                  if (npcRoles.includes(value as NpcRole)) {
                    setRole(value as NpcRole);
                    setBuild("");
                  } else setBuild(value);
                }}
              >
                <optgroup label="Combat roles">{roles}</optgroup>
                <optgroup label="Class examples">
                  {classBuilds.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </optgroup>
                <optgroup label="Creature examples">
                  {creatureBuilds.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </optgroup>
              </select>
            </label>
          )}
          <label>
            NPC level
            <select value={pick} onChange={(e) => setPick(e.target.value)}>
              {invalidLevel && (
                <option value={pick} disabled>
                  Choose a new level
                </option>
              )}
              {suggestion !== undefined && (
                <option value="xp">Remaining XP · Level {suggestion}</option>
              )}
              <optgroup label="Relative to party">
                {availableLevels
                  .filter((n) => Math.abs(n - partyLevel) <= 7)
                  .map((n) => (
                    <option key={n} value={"relative:" + (n - partyLevel)}>
                      Party{" "}
                      {n === partyLevel ? "level" : signed(n - partyLevel)} ({n}
                      )
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Exact level">
                {availableLevels.map(levelOption)}
              </optgroup>
            </select>
          </label>
        </div>
      )}
      {build && !pc && !editor && (
        <div className="notice">
          <b>
            {base.name} · {base.traits}
          </b>
          <p>{base.opening}</p>
          <small>
            These are example statistics. Customize the card to set abilities,
            traits, defenses and spells. Check special rules and immunities
            during play.
          </small>
        </div>
      )}
      {generated?.card && !editor && (
        <div className="notice">
          <b>{generated.card.notes.split("\n")[0]}</b>
          <p>
            {npc.hp} HP · AC {npc.ac} · {npc.actions.length} actions and
            abilities
          </p>
          <small>
            Customize the card to edit the suggested statistics and actions.
            {npc.notes.includes("Resolve separately") &&
              " Private notes list additional spells to resolve separately."}
          </small>
        </div>
      )}
      {generated?.error && !editor && <p role="alert">{generated.error}</p>}
      <div className="wrap">
        <label>
          NPC name
          <input
            maxLength={100}
            value={npc.name}
            onChange={(e) => edit({ name: e.target.value })}
          />
        </label>
        <label>
          Location
          <input
            maxLength={100}
            value={npc.location}
            onChange={(e) => edit({ location: e.target.value })}
          />
        </label>
        {adding && library && (
          <label>
            Quantity
            <input
              type="number"
              min={1}
              max={500 - npcs.length}
              value={Number.isFinite(quantity) ? quantity : ""}
              onChange={(e) => setQuantity(e.target.valueAsNumber)}
            />
          </label>
        )}
      </div>
      <MiniaturePicker
        label="NPC art"
        art={npcArt(npc)}
        suggestion={npcArt({ ...npc, art: editor ? undefined : base.art })}
        choose={(art) => edit({ art })}
      />
      <label>
        Tactical goal
        <input
          maxLength={500}
          value={npc.goal}
          onChange={(e) => edit({ goal: e.target.value })}
        />
      </label>
      <label>
        GM story notes
        <textarea
          rows={4}
          maxLength={storyLimit}
          value={npc.story ?? ""}
          placeholder="Who does this creature trust? What happened the last time the party was here?"
          onChange={(e) => edit({ story: e.target.value || undefined })}
        />
      </label>
      <small>
        GM only. Copies and templates inherit these notes. Edit each copy to
        give it its own history.
      </small>
      <details>
        <summary>
          NPC alignment · {npc.alignment ?? "Unassigned"} · GM only
        </summary>
        <AlignmentMatrix
          value={npc.alignment}
          choose={(alignment) => edit({ alignment })}
        />
      </details>
      {editor && (
        <>
          <CardFields npc={npc} edit={edit} />
          {valid.success && (
            <Tune
              npc={valid.data}
              replace={(draft) => setEditor({ ...editor, draft })}
            />
          )}
        </>
      )}
      {problem && <p role="alert">{problem}</p>}
      {issue && (
        <p role="alert">
          {issue.path.join(" › ")} · {issue.message}
        </p>
      )}
      {editor &&
        valid.success &&
        npcWarnings(valid.data).map((warning, i) => <p key={i}>{warning}</p>)}
      {invalidLevel && (
        <p role="alert">The selected level is no longer available.</p>
      )}
      {adding && !fits && (
        <p role="alert">
          {npcs.length === 500
            ? "The library is full."
            : "Choose from 1 to " + (500 - npcs.length) + " NPCs."}
        </p>
      )}
      {adding && !editor && pick === "xp" && quantity > 1 && (
        <p>The XP suggestion covers one NPC. Check the total for this group.</p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="wrap">
        <button
          type="button"
          className="primary"
          disabled={
            !!problem || !valid.success || invalidBuild || (adding && !fits)
          }
          onClick={() => submit(false)}
        >
          {adding
            ? quantity > 1
              ? "Create " + quantity + " NPCs"
              : "Create NPC"
            : editor.kind === "npc"
              ? "Save NPC"
              : "Save template"}
        </button>
        {library && editor?.kind !== "template" && (
          <button
            type="button"
            disabled={
              !!problem ||
              !valid.success ||
              invalidBuild ||
              library.templates.length >= 100
            }
            onClick={() => submit(true)}
          >
            Save as template
          </button>
        )}
        {editor ? (
          <button type="button" onClick={reset}>
            Cancel
          </button>
        ) : (
          <button
            type="button"
            disabled={!valid.success || invalidBuild}
            onClick={() =>
              setEditor({ original: npc, draft: npc, kind: "new" })
            }
          >
            Customize card
          </button>
        )}
      </div>
      {valid.success && !invalidBuild && (
        <details>
          <summary>Preview combat card</summary>
          <NpcCard npc={valid.data} />
        </details>
      )}
      {!editor && library && (
        <>
          <LibraryList
            remove={library.remove}
            items={npcs}
            template={false}
            open={open}
          />
          <LibraryList
            remove={library.remove}
            items={library.templates}
            template
            open={open}
          />
        </>
      )}
    </section>
  );
}
