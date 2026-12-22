import { Select, SuggestInput } from "./dropdown.tsx";
import { CastingStats } from "./spells.tsx";
import { variantList } from "../../packages/domain/variants.ts";
import { nextTrial } from "../../packages/domain/mythic.ts";
import { fields, titles, sheetProfile } from "../../packages/domain/profile.ts";
import { useState } from "react";
import {
  attributes,
  paths,
  attrName,
  skillKey,
  ranks,
  type Attribute,
} from "../../packages/content/creation.ts";
import {
  classInfo,
  missingProfile,
  casting,
  maxRank,
  allowedKeys,
} from "../../packages/domain/builder.ts";
import { initial, type Foundation } from "../../packages/domain/progression.ts";
import { plus } from "../../packages/domain/model.ts";
import { skillCheck, defenses } from "../../packages/domain/engine.ts";
import {
  Button,
  Card,
  Field,
  Footer,
  Num,
  useApp,
  num,
  str,
} from "./shared.tsx";
import { planText } from "../../packages/domain/progression.ts";
import {
  FirstClass,
  LevelUp,
  LevelList,
  Modifiers,
  AttributeSources,
} from "./plan.tsx";
const basics = Object.keys(skillKey);
function Source({ role }: { role: string }) {
  const c = classInfo(role);
  return (
    <a
      target="_blank"
      rel="noreferrer"
      href={"https://2e.aonprd.com/Classes.aspx" + (c ? "?ID=" + c.bookId : "")}
    >
      {c ? role + " advancement table" : "Class reference"} ↗
    </a>
  );
}
function reviewed() {
  return (
    <label className="row">
      <input name="verified" type="checkbox" required />I checked the listed
      choices, prerequisites and any manual class or heritage effects.
    </label>
  );
}
function Setup() {
  const { v, run } = useApp(),
    s = v.state,
    c = classInfo(s.build.role);
  const f = s.candidate;
  const [path, choosePath] = useState(f?.path ?? "");
  const allowed = c ? allowedKeys(s.build.role, path) : attributes;
  const [skills, assign] = useState<Record<string, number>>(f?.skills ?? {});
  const [heritage, setHeritage] = useState(f?.heritage ?? "");
  const keys = [...new Set([...basics, ...Object.keys(skills)])];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const data: Foundation = {
          attributes: { ...initial },
          key: str(d, "key") as Attribute,
          heritage: str(d, "heritage"),
          path: str(d, "path"),
          background: str(d, "background"),
          classSkill: str(d, "classSkill"),
          partial: d.getAll("partial") as Attribute[],
          hpPerLevel: c?.hp ?? num(d, "rate"),
          skills,
          feats: str(d, "feats")
            .split("\n")
            .map((x) => x.trim())
            .filter(Boolean)
            .map(
              (label) =>
                f?.feats.find((k) => k.label === label) ?? {
                  kind: "Confirmed",
                  label,
                  level: s.build.level,
                },
            ),
        };
        for (const k of attributes) data.attributes[k] = num(d, k);
        if (heritage === "Skilled Human" && s.build.level < 5)
          data.heritageSkill = str(d, "heritageSkill");
        run({
          kind: "foundation",
          data,
          perfections: d.getAll("pathChoice") as (
            | "Reflex"
            | "Will"
            | "Fortitude"
          )[],
          reviewed: true,
        });
      }}
    >
      <p>
        {s.build.name} · Level {s.build.level} {s.build.role}. Confirm current
        modifiers and ranks. Existing totals and spent resources stay in place.
      </p>
      <div className="pair">
        <label>
          Heritage
          <input
            name="heritage"
            value={heritage}
            onChange={(e) => setHeritage(e.target.value)}
          />
        </label>
        <Field
          title="Background"
          name="background"
          required={false}
          value={f?.background}
        />
        <label>
          {c?.sub || "Class path"}
          <SuggestInput
            name="path"
            choices={
              Object.hasOwn(paths, s.build.role) ? paths[s.build.role] : []
            }
            required={!!c?.sub}
            value={path}
            onValue={choosePath}
            maxLength={140}
          />
        </label>
        <label>
          Key attribute
          <Select
            name="key"
            key={allowed.join()}
            defaultValue={f && allowed.includes(f.key) ? f.key : allowed[0]}
          >
            {allowed.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </label>
        {!c && (
          <Num
            name="rate"
            title="Class HP before Con"
            min={1}
            max={30}
            value={f?.hpPerLevel}
          />
        )}
        {["Swashbuckler", "Investigator"].includes(s.build.role) && (
          <label>
            Style or methodology skill
            <Select
              name="classSkill"
              defaultValue={f?.classSkill || ""}
              required
            >
              <option value="">Choose…</option>
              {basics.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </Select>
          </label>
        )}
      </div>
      <small>
        Enter modifiers such as +3 or −1. Missing attributes are blank.
      </small>
      <div className="three">
        {attributes.map((k) => (
          <Num
            key={k}
            name={k}
            title={attrName[k]}
            min={-5}
            max={12}
            value={
              s.missingAttributes?.includes(k) ? "" : (f?.attributes[k] ?? "")
            }
          />
        ))}
      </div>
      {s.build.level >= 5 && (
        <fieldset>
          <legend>Partial boosts</legend>
          <div className="wrap">
            {attributes.map((k) => (
              <label className="row" key={k}>
                <input
                  type="checkbox"
                  name="partial"
                  defaultChecked={f?.partial.includes(k)}
                  value={k}
                />
                {k}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <details open>
        <summary>Proficiencies</summary>
        <div className="three">
          {keys.map((k) => (
            <label key={k}>
              {k}
              <Select
                value={skills[k] ?? 0}
                onChange={(e) => assign({ ...skills, [k]: +e.target.value })}
              >
                {ranks.slice(0, maxRank(s.build.level) + 1).map((r, i) => (
                  <option value={i} key={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </label>
          ))}
        </div>
      </details>
      {heritage === "Skilled Human" && s.build.level < 5 && (
        <label>
          Skilled Human training
          <Select name="heritageSkill" required>
            {keys
              .filter((k) => skills[k] > 0)
              .map((k) => (
                <option key={k}>{k}</option>
              ))}
          </Select>
        </label>
      )}
      {s.build.role === "Monk" && (
        <div className="three">
          {[7, 11, 15]
            .filter((n) => s.build.level >= n)
            .map((n) => (
              <label key={n}>
                Path at level {n}
                <Select name="pathChoice" required defaultValue="">
                  <option value="">Choose…</option>
                  <option>Fortitude</option>
                  <option>Reflex</option>
                  <option>Will</option>
                </Select>
              </label>
            ))}
        </div>
      )}
      <label>
        Existing feats · one per line
        <textarea
          name="feats"
          defaultValue={f?.feats.map((x) => x.label).join("\n")}
        />
      </label>
      <small>
        {c
          ? c.hp + " class HP per level plus Con."
          : "Unlisted class · manually verify its schedule and progression."}{" "}
        <Source role={s.build.role} />
      </small>
      {reviewed()}
      <Footer title="Review profile" />
    </form>
  );
}
export function BuilderPanel({ name }: { name: string }) {
  const { v, run } = useApp();

  if (name === "Advancement profile") return <Setup />;
  if (name === "Level up")
    return v.state.build.level === 0 ? <FirstClass /> : <LevelUp />;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run({ kind: "xp", amount: num(new FormData(e.currentTarget), "xp") });
      }}
    >
      <p>{v.state.xp ?? 0} XP · 1,000 per standard level</p>
      <Num title="XP gained or correction" name="xp" min={-99999} />
      <Footer title="Review XP" />
    </form>
  );
}
function Trials() {
  const { v, run, busy } = useApp();
  const { count, choices, options, tier, goal } = nextTrial(v.state.progress!);
  const [selected, choose] = useState("");
  const choice = options.includes(selected) ? selected : options[0];
  return (
    <div className="fieldblock">
      <h3>Mythic trials · {count} completed</h3>
      {choices.length > 0 && (
        <p>
          Tier {tier - 1} · {choices.join(" · ")}
        </p>
      )}
      {goal && (
        <>
          <small>
            {goal - count} more {goal - count === 1 ? "trial" : "trials"} to
            tier {tier}. Record a trial when the GM confirms it.
          </small>
          {!!options.length && (
            <label>
              {tier === 0
                ? "Mythic Calling"
                : tier === 6
                  ? "Mythic destiny"
                  : "Mythic feat"}
              <Select value={choice} onChange={(e) => choose(e.target.value)}>
                {options.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </Select>
            </label>
          )}
          <button
            disabled={busy}
            onClick={() => run({ kind: "mythicTrial", choice })}
          >
            Record mythic trial
          </button>
        </>
      )}
    </div>
  );
}
export function BuildPage() {
  const { v, open } = useApp(),
    s = v.state,
    b = s.build,
    p = s.progress,
    visible = p ?? s.candidate,
    xp = s.xp ?? 0;
  const details = sheetProfile(s);
  const values = visible
    ? casting(
        b.role,
        p ?? { ...visible, source: "confirmed", journal: [], perfections: [] },
        b.level,
      )
    : null;
  const missingPack = missingProfile(p?.origin);
  const canEdit =
    !missingPack &&
    p?.origin &&
    p.journal.length === b.level - 1 &&
    p.journal.every((x) => x.selection);
  return (
    <div className="sheetbuild">
      <Card
        title="Character build"
        icon="layers"
        action={
          <Button
            icon="plus"
            className="link"
            text="Build character"
            click={() => open("Build character")}
          />
        }
      >
        <div className="row progression">
          <div className="grow">
            <b>
              Level {b.level} · {b.role}
              {p?.origin?.dual && " / " + p.origin.dual.role}
            </b>
            <small>
              {[
                b.ancestry,
                visible?.heritage,
                visible?.background,
                visible?.path,
                b.edition,
              ]
                .filter(Boolean)
                .join(" · ")}
            </small>
          </div>
          <Button
            icon="scroll"
            text="Character sheet"
            click={() => open("Character sheet")}
          />
          <Button icon="plus" text="XP" click={() => open("Experience")} />
          {b.edition !== "Remaster" ? (
            <small>Manual progression</small>
          ) : !p ? (
            <Button
              icon="wing"
              className="primary"
              text="Set up leveling"
              click={() => open("Advancement profile")}
            />
          ) : missingPack ? null : b.level >= 20 ? (
            <b>Maximum level</b>
          ) : (
            <Button
              icon="wing"
              className="primary"
              text="Level up"
              click={() => open("Level up")}
            />
          )}
        </div>
        <div className="xpbar">
          <small>{xp} / 1,000 XP</small>
          <div className="meter">
            <div style={{ width: Math.min(100, xp / 10) + "%" }} />
          </div>
        </div>
        {missingPack && (
          <small role="alert">
            Enable this character’s content pack in Settings before editing or
            advancing.
          </small>
        )}
        <div className="wrap baseline">
          <b>Base statistics</b>
          <span>Max HP {b.maxHP}</span>
          <span>AC {b.AC ?? "—"}</span>
          <span>Speed {b.Speed === null ? "—" : b.Speed + " ft"}</span>
          {p?.source !== "guided" &&
            (["Fortitude", "Reflex", "Will", "Perception"] as const).map(
              (key) => (
                <span key={key}>
                  {key} {b[key] === null ? "—" : plus(b[key])}
                </span>
              ),
            )}
          <Button
            icon="edit"
            text="Edit baseline"
            className="link"
            click={() => open("Edit character")}
          />
        </div>
        <Modifiers data={visible} missing={s.missingAttributes} />
        <AttributeSources s={s} />
        {variantList(p?.origin).length > 0 && (
          <small>
            {variantList(p?.origin).join(" · ")}
            {p?.apex && " · Apex " + p.apex.key}
          </small>
        )}
        {p?.source === "guided" && (
          <div className="defensechecks">
            {defenses(s).map((x) => (
              <button
                key={x.name}
                title={"Roll " + x.name}
                disabled={x.total === null}
                onClick={() => open("Roll check", undefined, x.name)}
              >
                <span>
                  {x.name} <b>{b[x.name] === null ? "—" : plus(b[x.name]!)}</b>
                </span>
                <small>
                  {ranks[x.rank]} {plus(x.proficiency)} · {x.attr}{" "}
                  {plus(x.ability)}
                  {x.adjustment ? " · Other " + plus(x.adjustment) : ""}
                </small>
              </button>
            ))}
          </div>
        )}
        {!p && (
          <div className="grant">
            {visible
              ? "Imported values · review training and missing attributes before advancing."
              : "Choose Set up leveling to record attributes, skill training and feats for this existing sheet."}
          </div>
        )}
        <div className="wrap checkinfo">
          {values && b.level > 0 && !s.missingAttributes?.length && (
            <>
              <span>
                Class DC <b>{values.classDC}</b>
              </span>
            </>
          )}
          {visible && !s.missingAttributes?.length && (
            <CastingStats
              s={{
                ...s,
                effects: [],
                progress: p ?? {
                  ...visible,
                  source: "confirmed",
                  journal: [],
                  perfections: [],
                },
              }}
            />
          )}
          {b.level > 0 && (
            <button className="link" onClick={() => open("Stamina", "rules")}>
              Stamina rules
            </button>
          )}
          {b.level === 0 ? (
            <a
              href="https://2e.aonprd.com/Rules.aspx?ID=2739"
              target="_blank"
              rel="noreferrer"
            >
              Level 0 rules ↗
            </a>
          ) : (
            <Source role={b.role} />
          )}
          {p?.origin?.dual && (
            <>
              <Source role={p.origin.dual.role} />
            </>
          )}
        </div>
      </Card>
      <Card
        title="Character details"
        icon="scroll"
        action={
          <Button
            icon="edit"
            className="link"
            text="Edit details"
            click={() => open("Character details")}
          />
        }
      >
        <div className="profilegrid">
          {fields.map(
            (k) =>
              details[k] && (
                <div key={k}>
                  <small>
                    {titles[k]}
                    {s.profile?.[k] ? null : " · suggested"}
                  </small>
                  <b>{details[k]}</b>
                </div>
              ),
          )}
        </div>
        {!Object.keys(details).length && (
          <small>Add languages, senses, abilities and personal details.</small>
        )}
      </Card>
      <div className="buildcolumns">
        <Card
          title="Choices by level"
          icon="scroll"
          action={
            canEdit ? (
              <Button
                icon="edit"
                text="Edit build"
                className="link"
                click={() => open("Revise build", "1")}
              />
            ) : null
          }
        >
          {p?.origin?.mythicTrials && <Trials />}
          {p &&
            !missingPack &&
            b.level > 0 &&
            b.level < 20 &&
            b.edition === "Remaster" && (
              <div className="levelcards">
                <Button
                  text="Plan ahead"
                  icon="plus"
                  click={() => open("Plan ahead")}
                />
              </div>
            )}
          <LevelList
            state={s}
            edit={canEdit ? (n) => open("Revise build", String(n)) : undefined}
          />
          {!!s.future?.length && (
            <div className="levelcards">
              <h3>Planned levels</h3>
              {s.future.map((row, i) => (
                <section key={i}>
                  <button
                    className="link"
                    onClick={() => open("Plan ahead", String(b.level + i + 1))}
                  >
                    Edit planned level {b.level + i + 1}
                  </button>
                  <small>{planText(row)}</small>
                </section>
              ))}
            </div>
          )}
        </Card>
        <Card title="Skills" icon="star">
          <small>
            {p
              ? "Base modifiers. Select a skill to roll with current gear and effects."
              : "Provisional training · confirm your profile to roll."}
          </small>
          <div className="checks">
            {[
              ...new Set([...basics, ...Object.keys(visible?.skills ?? {})]),
            ].map((k) => {
              const rank = visible?.skills[k] ?? 0;
              return (
                <button
                  key={k}
                  disabled={!p}
                  onClick={() => open("Roll check", k)}
                >
                  <span className="grow">
                    {k}
                    <small>
                      {k === "Esoteric Lore" &&
                      (b.role === "Thaumaturge" ||
                        p?.origin?.dual?.role === "Thaumaturge")
                        ? "Cha"
                        : (skillKey[k] ?? "Int")}
                    </small>
                  </span>
                  <span className={"rank rank" + rank}>
                    {visible ? ranks[rank] : "Unknown"}
                    {p?.potency?.[k] && " · Potency +" + p.potency[k]}
                  </span>
                  <b>{p ? plus(skillCheck(s, k)!.base) : "—"}</b>
                </button>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
