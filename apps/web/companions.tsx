import { minionInfo } from "../../packages/domain/minions.ts";
import { familiarMagicOptions } from "../../packages/domain/familiar-magic.ts";
import { Select } from "./dropdown.tsx";
import { useState } from "react";
import {
  companions,
  eidolonChoices,
  eidolonStrike,
  meleeTraits,
  energyTypes,
  rangedTypes,
  sheet,
  petDefaults,
  templates,
  specializations,
  grantedTemplate,
  familiarStats,
  abilitiesOf,
  abilityOptions,
  familiarLoad,
  forms,
  abilityRules,
  type Pet,
} from "../../packages/domain/companions.ts";
import { plus, type State } from "../../packages/domain/model.ts";
import { active, unavailable } from "../../packages/domain/turn.ts";
import { damageFactor } from "../../packages/domain/play.ts";
import { useApp, Card, Button, Footer } from "./shared.tsx";
import { D20, Dice, useD20, useDice } from "./rolls.tsx";

export function FamiliarPicks({ s }: { s: State }) {
  const [text, setText] = useState(s.familiar?.abilities ?? "");
  const [form, choose] = useState(s.familiar?.form ?? "");
  const [search, filter] = useState("");
  const load = familiarLoad(s, { form, abilities: text });
  const { sources, batteries } = familiarMagicOptions(s);
  const picks = abilitiesOf(text),
    { limit } = familiarStats(s);
  return (
    <>
      <label>
        Specific familiar
        <Select
          value={form}
          name="form"
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Standard familiar</option>
          {[...forms].map(([label]) => (
            <option key={label} value={label}>
              {label} · {familiarLoad(s, { form: label, abilities: "" }).cost}{" "}
              abilities
            </option>
          ))}
        </Select>
      </label>
      {load.form && (
        <div className="actionbrief">
          <b>
            {form} · uses {load.cost} of {limit} abilities
          </b>
          <small>Included · {load.form.grants}</small>
          <small>
            Special · {load.form.special}
            {form === "Spellslime" && " · Requires spell slots"}
          </small>
          <a
            href={
              "https://2e.aonprd.com/Familiars.aspx?ID=" +
              load.form.id +
              "&Specific=true"
            }
            target="_blank"
            rel="noreferrer"
          >
            Check familiar rules ↗
          </a>
        </div>
      )}
      <div className="planheading">
        <h3>
          Daily abilities · {load.used}/{limit}
        </h3>
      </div>
      {s.build.role === "Witch" && (
        <small>Your patron ability is separate from these choices.</small>
      )}
      <label>
        Find ability
        <input
          type="search"
          value={search}
          onChange={(e) => filter(e.target.value)}
          placeholder="Search familiar or master abilities"
        />
      </label>
      <div className="petchoices">
        {abilityOptions
          .filter(
            (k) =>
              !load.grants.includes(k) &&
              k.toLowerCase().includes(search.toLowerCase()),
          )
          .map((k) => {
            const checked = picks.includes(k);
            return (
              <button
                key={k}
                type="button"
                aria-pressed={checked}
                onClick={() =>
                  setText(
                    (checked
                      ? picks.filter((x) => x !== k)
                      : [...picks, k]
                    ).join(", "),
                  )
                }
              >
                {k}
              </button>
            );
          })}
      </div>
      <label>
        Selected abilities
        <textarea
          name="abilities"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={500}
        />
      </label>
      <small>
        Separate abilities with commas. Keep innate abilities and check
        prerequisites with the GM.
      </small>
      {picks.includes("Cantrip Connection") && (
        <label>
          Cantrip Connection · casting class
          <Select
            name="cantripSource"
            required
            defaultValue={s.familiar?.cantripSource ?? sources[0]}
          >
            {!sources.length && (
              <option value="">
                Requires cantrip preparation or a repertoire
              </option>
            )}
            {sources.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
          <small>
            Choose the extra cantrip in Spells. For a repertoire, keep the same
            selection until retrained.
          </small>
        </label>
      )}
      {picks.includes("Spell Battery") && (
        <label>
          Spell Battery · extra daily slot
          <Select
            name="batterySlot"
            required
            defaultValue={s.familiar?.batterySlot ?? batteries[0]}
          >
            {!batteries.length && (
              <option value="">Requires rank 4 spell slots</option>
            )}
            {batteries.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
          <small>
            At least 3 ranks below your highest slot. Prepare the extra copy in
            Spells.
          </small>
        </label>
      )}
      {load.names.map((name, i) => {
        const rule = abilityRules.get(name.split(" (")[0]);
        return (
          rule && (
            <small key={i}>
              {rule.master ? "Master" : "Familiar"} ·{" "}
              <a
                target="_blank"
                rel="noreferrer"
                href={"https://2e.aonprd.com/Familiars.aspx?ID=" + rule.id}
              >
                {name} ↗
              </a>
            </small>
          )
        );
      })}
      {load.used > limit && (
        <small role="alert">
          Above the usual limit. Confirm a GM override before saving.
        </small>
      )}
    </>
  );
}
function Numbers({ data }: { data: ReturnType<typeof sheet> }) {
  return (
    <>
      {data.attributes && (
        <>
          <div className="abilitystrip">
            {Object.entries(data.attributes).map(([k, v]) => (
              <div key={k}>
                <span>{k}</span>
                <strong>{plus(v)}</strong>
              </div>
            ))}
          </div>
          <div className="choicepair">
            <b>AC {data.ac}</b>
            <span>{data.speed}</span>
          </div>
        </>
      )}
      {data.support && (
        <small>
          <a href={data.source} target="_blank" rel="noreferrer">
            Support ↗
          </a>{" "}
          · Until your next turn, within reach. {data.support}
        </small>
      )}
      {data.maneuver && <small>Advanced maneuver · {data.maneuver}</small>}
    </>
  );
}
function MinionActions({ actor }: { actor: "companion" | "familiar" }) {
  const { v, run } = useApp();
  const s = v.state;
  const { actions, options, independent, name } = minionInfo(s, actor);
  const [heal, setHeal] = useState("");
  const dice = Math.max(1, Math.floor(s.build.level / 2));
  if (!s.turn && !options.length) return null;
  return (
    <div className="stepfields">
      {s.turn && (
        <small>
          {name} ·{" "}
          {actions
            ? actions.left +
              (actions.left === 1 ? " action left" : " actions left")
            : independent
              ? "Command or take one independent action"
              : "Command for 2 actions"}
        </small>
      )}
      {options.includes("Restorative Familiar") && (
        <label>
          In your space · healing rolled ({dice}d8)
          <input
            type="number"
            min={dice}
            max={dice * 8}
            value={heal}
            onChange={(e) => setHeal(e.target.value)}
          />
        </label>
      )}
      <div className="wrap">
        {options.map((action) => (
          <button
            key={action}
            disabled={
              action === "Restorative Familiar" &&
              (!Number.isInteger(+heal) || +heal < dice || +heal > dice * 8)
            }
            onClick={() => {
              const op = { kind: "minion" as const, actor, action };
              run(
                action === "Restorative Familiar"
                  ? [op, { kind: "heal", amount: +heal }]
                  : op,
              );
            }}
          >
            {action === "Command"
              ? "Command " + name + " · 1 action"
              : action === "Recall Familiar"
                ? "Recall Familiar · 3 actions"
                : action === "Share Senses"
                  ? "Share Senses · 1 action"
                  : action === "Strike"
                    ? "Strike without a roll"
                    : action === "Other"
                      ? "Other action"
                      : action}
          </button>
        ))}
      </div>
      {actor === "companion" && s.turn && (
        <small>
          Rolling a Strike below spends one action. Support permits only basic
          moves into position.
        </small>
      )}
    </div>
  );
}

export function EidolonStrike() {
  const {
    v: { state: s },
    run,
  } = useApp();
  const [attack, choose] = useState("Primary");
  const [modifier, setModifier] = useState("");
  const [agile, setAgile] = useState(false);
  const [dice, setDice] = useState(1);
  const [damage, setDamage] = useState("");
  const { penalty, boost } = eidolonStrike(s, agile, dice);
  const roll = useD20(+modifier - penalty, "", "Eidolon Strike");
  const factor = damageFactor("AC", false, roll.grade);
  const formula = damage.trim() && damage.trim() + (boost ? " + " + boost : "");
  const result = useDice(formula);
  const blocked = unavailable(s, 1, "Eidolon Strike");
  const ready =
    !blocked &&
    !!modifier &&
    roll.ready &&
    (!factor || !formula || !!result.value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready) return;
        run([
          {
            kind: "activity",
            label: "Eidolon Strike",
            cost: 1,
            attacks: 1,
            detail: [
              attack,
              agile && "Agile",
              boost && factor && "Boost Eidolon +" + boost,
            ]
              .filter(Boolean)
              .join(" · "),
          },
          roll.op("Eidolon Strike"),
          ...(factor ? result.ops("Eidolon damage", factor) : []),
        ]);
      }}
    >
      <b>Eidolon Strike · 1 shared action</b>
      <small>
        Use your eidolon’s attack and damage modifiers. You share the multiple
        attack penalty.
      </small>
      <div className="pair">
        <label>
          Unarmed attack
          <Select
            value={attack}
            onChange={(e) => {
              choose(e.target.value);
              setAgile(e.target.value === "Secondary");
              roll.changeFace("");
            }}
          >
            <option>Primary</option>
            <option>Secondary</option>
            {eidolonChoices(s).ranged && <option>Ranged</option>}
          </Select>
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={agile}
            onChange={(e) => {
              setAgile(e.target.checked);
              roll.report(undefined);
            }}
          />
          Agile
        </label>
      </div>
      <label>
        Attack modifier before penalties
        <input
          type="number"
          required
          min={-999}
          max={999}
          value={modifier}
          onChange={(e) => {
            setModifier(e.target.value);
            roll.report(undefined);
          }}
        />
      </label>
      {penalty > 0 && <small>Multiple attack penalty −{penalty}</small>}
      {modifier && (
        <D20
          title="Eidolon Strike"
          modifierSource="Entered at the table"
          roll={roll}
          dcLabel="Target AC (optional)"
          report="attack"
        />
      )}
      {!!factor && (
        <>
          {boost > 0 && (
            <>
              <label>
                Weapon damage dice
                <Select value={dice} onChange={(e) => setDice(+e.target.value)}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n === 4 ? "4 or more" : n}
                    </option>
                  ))}
                </Select>
              </label>
              <small>
                Boost Eidolon · +{boost} status to damage, included below.
              </small>
            </>
          )}
          <label>
            Base damage (optional)
            <input
              placeholder="1d8 + 4 or physical total"
              maxLength={130}
              value={damage}
              onChange={(e) => setDamage(e.target.value)}
            />
          </label>
          {formula && (
            <Dice
              title="Eidolon damage"
              preset
              editable={false}
              dice={result}
              factor={factor}
            />
          )}
        </>
      )}
      {blocked && <small role="alert">{blocked}</small>}
      <Footer title="Review" disabled={!ready} />
    </form>
  );
}

export function Companions() {
  const { v, open } = useApp(),
    s = v.state,
    list = companions(s),
    f = s.familiar,
    stats = familiarStats(s),
    load = f && familiarLoad(s, f);
  return (
    <div className="sheetbuild">
      <div className="planheading">
        <div>
          <h2>Companions</h2>
          <small>
            {s.build.name} · Level {s.build.level}
          </small>
        </div>
        <Button
          icon="plus"
          text="Add companion"
          click={() => open("Add companion")}
        />
      </div>
      <div className="petgrid">
        {list.map((pet, i) => {
          const data = sheet(s, pet),
            shared = pet.template === "Eidolon";
          return (
            <Card
              key={i}
              title={pet.name}
              icon="wing"
              action={
                <Button
                  text="Edit"
                  icon="edit"
                  click={() => open("Edit companion", String(i))}
                />
              }
            >
              <div className="stepfields">
                <div className="planheading">
                  <b>{data.stage}</b>
                  <strong>
                    {data.hp} / {data.max} HP
                  </strong>
                </div>
                <Numbers data={data} />
                {data.evolutions?.map((text) => (
                  <small key={text}>{text}</small>
                ))}
                {data.attributes && <MinionActions actor="companion" />}
                {shared ? (
                  <>
                    <small>
                      Use the same HP pool as {s.build.name}. For a single
                      effect that hits both, apply the greater amount once.
                    </small>
                    <div className="row">
                      <button onClick={() => open("Damage")}>Damage</button>
                      <button onClick={() => open("Heal")}>Heal</button>
                    </div>
                    <button
                      onClick={() => open("Use action", "Eidolon Strike")}
                    >
                      Eidolon Strike
                    </button>
                    <small>
                      1 shared action
                      {s.turn &&
                        !s.turn.manualActions &&
                        " · " + s.turn.actions + " left"}
                      {active(s, "Boost Eidolon") && " · Boost Eidolon active"}
                    </small>
                  </>
                ) : (
                  <button onClick={() => open("Edit companion", String(i))}>
                    {pet.template === "Construct"
                      ? "Damage or repair"
                      : "Adjust HP"}
                  </button>
                )}
                {data.attacks.map((a, j) => (
                  <div key={j} className="strike row">
                    <div className="grow">
                      <b>{a.label}</b>
                      <small>{a.damage}</small>
                    </div>
                    {[0, 1, 2].map((n) => (
                      <button
                        key={n}
                        disabled={
                          !!s.turn &&
                          !minionInfo(s, "companion").options.includes("Strike")
                        }
                        aria-label={
                          pet.name + " " + a.label + " attack " + (n + 1)
                        }
                        onClick={() =>
                          open("Roll check", ["pet", i, j, n].join("/"))
                        }
                      >
                        {plus(a.bonus - n * a.step)}
                      </button>
                    ))}
                  </div>
                ))}
                <div className="checks">
                  {Object.entries(data.checks).map(([k, v]) => (
                    <button
                      key={k}
                      onClick={() =>
                        open("Roll check", ["pet", i, k].join("/"))
                      }
                    >
                      {k}
                      <b>{plus(v)}</b>
                    </button>
                  ))}
                </div>
                {pet.notes && <p>{pet.notes}</p>}
                {data.attributes && (
                  <small>
                    Gear ·{" "}
                    {data.gear?.join(", ") ||
                      "Assign items to Companion in Inventory."}
                    <br />
                    {data.barding
                      ? "Wearing " + data.barding
                      : "Unarmored. Assign one intact suit of standard barding for an animal."}
                  </small>
                )}
              </div>
            </Card>
          );
        })}
        <Card
          title={f?.name ?? "Familiar"}
          icon="magic"
          action={
            <Button
              text={f ? "Edit familiar" : "Add familiar"}
              icon={f ? "edit" : "plus"}
              click={() => open("Familiar")}
            />
          }
        >
          {f ? (
            <div className="stepfields">
              <div className="planheading">
                <b>
                  {f.hp} / {f.max} HP
                </b>
                <b>AC {s.build.AC ?? "—"}</b>
              </div>
              <small>
                Base saves ·{" "}
                {(["Fortitude", "Reflex", "Will"] as const)
                  .map(
                    (k) =>
                      k + " " + (s.build[k] === null ? "—" : plus(s.build[k])),
                  )
                  .join(" · ")}
              </small>
              <b>Perception, Acrobatics and Stealth {plus(stats.check)}</b>
              <small>
                Selected abilities · {load!.used}/{stats.limit}
                {s.build.role === "Witch" ? " plus patron ability" : ""}
              </small>
              {load?.form && (
                <small>
                  {f.form} · {load.form.grants} · {load.form.special}
                </small>
              )}
              <div>{f.abilities || "Choose daily abilities"}</div>
              <MinionActions actor="familiar" />
              <p>{f.notes}</p>
            </div>
          ) : (
            <small>
              Name a familiar, select daily abilities and keep its HP separate
              from yours.
            </small>
          )}
        </Card>
      </div>
    </div>
  );
}
export function CompanionForm({ label }: { label?: string }) {
  const { v, run, close, busy } = useApp(),
    s = v.state,
    list = companions(s),
    index = label === undefined ? list.length : Number(label),
    old = list[index];
  const [pet, set] = useState<Pet>(old ?? petDefaults("Custom", ""));
  const patch = (d: Partial<Pet>) => set({ ...pet, ...d });
  const data = sheet(s, pet),
    shared = pet.template === "Eidolon",
    granted =
      old && old.template !== "Custom" && (shared || !!grantedTemplate(s));
  const [amount, setAmount] = useState("");
  const choices = eidolonChoices(s);
  const save = (d: Pet | null) => run({ kind: "companion", index, data: d });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(pet);
      }}
    >
      <div className="pair">
        <label>
          Companion name
          <input
            required
            maxLength={100}
            value={pet.name}
            onChange={(e) => patch({ name: e.target.value })}
          />
        </label>
        <label>
          Type
          <Select
            value={pet.template}
            disabled={shared || (granted && old.template === "Construct")}
            onChange={(e) => {
              const t = e.target.value as Pet["template"];
              const next = {
                ...pet,
                template: t,
                name: !pet.name || pet.name === pet.template ? t : pet.name,
              };
              set({
                ...next,
                wounds: Math.min(pet.wounds, sheet(s, next).max),
              });
            }}
          >
            {templates
              .filter((t) =>
                shared
                  ? t === "Eidolon"
                  : t !== "Eidolon" &&
                    (!granted ||
                      (t !== "Custom" && t !== "Construct") ||
                      (old?.template === "Construct" && t === "Construct")),
              )
              .map((t) => (
                <option key={t}>{t}</option>
              ))}
          </Select>
        </label>
      </div>
      {data.attributes && pet.template !== "Construct" && (
        <div className="pair">
          <label>
            Incredible growth
            <Select
              value={pet.growth}
              onChange={(e) =>
                patch({ growth: e.target.value as Pet["growth"] })
              }
            >
              <option>Nimble</option>
              <option>Savage</option>
            </Select>
          </label>
          <label>
            Specialization
            <Select
              value={pet.specialty}
              onChange={(e) =>
                patch({ specialty: e.target.value as Pet["specialty"] })
              }
            >
              {specializations.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          </label>
        </div>
      )}
      <small>
        {data.stage} · {data.hp} / {data.max} HP
        {data.attributes
          ? " · Growth applies when the corresponding feats are taken."
          : ""}
      </small>
      <Numbers data={data} />
      {shared && choices.weaponry && (
        <div className="pair">
          <label>
            Advanced Weaponry · attack
            <Select
              required
              value={pet.weaponry?.attack ?? ""}
              onChange={(e) =>
                patch({
                  weaponry: {
                    attack: e.target.value as "Primary" | "Secondary",
                    trait: pet.weaponry?.trait ?? "disarm",
                  },
                })
              }
            >
              <option value="" disabled>
                Choose attack
              </option>
              <option>Primary</option>
              <option>Secondary</option>
            </Select>
          </label>
          <label>
            Added trait
            <Select
              disabled={!pet.weaponry}
              value={pet.weaponry?.trait ?? "disarm"}
              onChange={(e) =>
                patch({
                  weaponry: {
                    ...pet.weaponry!,
                    trait: e.target.value as (typeof meleeTraits)[number],
                  },
                })
              }
            >
              {meleeTraits.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </label>
        </div>
      )}
      {shared && choices.heart && (
        <div className="pair">
          <label>
            Energy Heart · attack
            <Select
              required
              value={pet.heart?.attack ?? ""}
              onChange={(e) =>
                patch({
                  heart: {
                    attack: e.target.value as
                      | "Primary"
                      | "Secondary"
                      | "Ranged",
                    type: pet.heart?.type ?? "acid",
                  },
                })
              }
            >
              <option value="" disabled>
                Choose attack
              </option>
              <option>Primary</option>
              <option>Secondary</option>
              {choices.ranged && <option>Ranged</option>}
            </Select>
          </label>
          <label>
            Damage and resistance
            <Select
              disabled={!pet.heart}
              value={pet.heart?.type ?? "acid"}
              onChange={(e) =>
                patch({
                  heart: {
                    ...pet.heart!,
                    type: e.target.value as (typeof energyTypes)[number],
                  },
                })
              }
            >
              {energyTypes.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </label>
        </div>
      )}
      {shared && choices.ranged && (
        <label>
          Ranged Combatant · damage
          <Select
            required
            value={pet.ranged ?? ""}
            onChange={(e) =>
              patch({ ranged: e.target.value as (typeof rangedTypes)[number] })
            }
          >
            <option value="" disabled>
              Choose type
            </option>
            {rangedTypes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </Select>
        </label>
      )}
      {!shared && (
        <>
          <div className="pair">
            <label>
              Current HP
              <input
                type="number"
                min={0}
                max={data.max}
                value={data.hp}
                onChange={(e) =>
                  patch({
                    wounds: Math.max(0, data.max - Number(e.target.value)),
                  })
                }
              />
            </label>
            {pet.template === "Custom" && (
              <label>
                Maximum HP
                <input
                  type="number"
                  required
                  min={1}
                  max={99999}
                  value={pet.maximum || ""}
                  onChange={(e) => patch({ maximum: Number(e.target.value) })}
                />
              </label>
            )}
          </div>
          <div className="row">
            <label>
              Amount
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </label>
            {[-1, 1].map((sign) => (
              <button
                key={sign}
                type="button"
                disabled={!Number.isInteger(+amount) || +amount <= 0}
                onClick={() => {
                  patch({
                    wounds: Math.min(
                      data.max,
                      Math.max(0, pet.wounds - sign * Number(amount)),
                    ),
                  });
                  setAmount("");
                }}
              >
                {sign === -1
                  ? "Damage"
                  : pet.template === "Construct"
                    ? "Repair"
                    : "Heal"}
              </button>
            ))}
          </div>
        </>
      )}
      <label>
        Notes and abilities
        <textarea
          maxLength={1200}
          value={pet.notes}
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
      <footer className="planfoot">
        {old && !granted && (
          <button type="button" className="link" onClick={() => save(null)}>
            Remove companion
          </button>
        )}
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button className="primary" disabled={busy || !!amount}>
          Review companion
        </button>
      </footer>
    </form>
  );
}
