import { Select } from "./dropdown.tsx";
import {
  attributeHelp,
  backgroundHelp,
  featHelp,
  heritageHelp,
  pathHelp,
  skillHelp,
} from "./build-help.tsx";
import { CharacterActions } from "./characters.tsx";
import { GMGrants } from "./gm-grants.tsx";
import {
  grantedSkills,
  grantedSkillRank,
} from "../../packages/domain/gm-grants.ts";
import { CastingStats } from "./spells.tsx";
import { variantList } from "../../packages/domain/variants.ts";
import { nextTrial } from "../../packages/domain/mythic.ts";
import { fields, titles, sheetProfile } from "../../packages/domain/profile.ts";
import { useState } from "react";
import {
  attributes,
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
  foundationOptions,
  foundationClassSkills,
  foundationLimits,
  validateFoundation,
} from "../../packages/domain/builder.ts";
import { initial, type Foundation } from "../../packages/domain/progression.ts";
import { plus } from "../../packages/domain/model.ts";
import { skillCheck, defenses } from "../../packages/domain/engine.ts";
import { Button, Card, Footer, Num, useApp, num } from "./shared.tsx";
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
function Setup() {
  const { v, run } = useApp();
  const s = v.state,
    { level, role, ancestry, name } = s.build,
    c = classInfo(role);
  const f = s.candidate;
  const [data, set] = useState<Foundation>(() => ({
    attributes: { ...(f?.attributes ?? initial) },
    skills: f?.skills ?? {},
    feats: f?.feats ?? [],
    heritage: f?.heritage ?? "",
    background: f?.background ?? "",
    path: f?.path ?? "",
    key:
      c && (!f || !allowedKeys(role, f.path).includes(f.key))
        ? allowedKeys(role, f?.path ?? "")[0]
        : (f?.key ?? "Str"),
    classSkill: f?.classSkill ?? "",
    hpPerLevel: c?.hp ?? f?.hpPerLevel ?? 0,
    partial: f?.partial ?? [],
  }));
  const [missing, setMissing] = useState<Attribute[]>(
    f ? (s.missingAttributes ?? []) : [...attributes],
  );
  type Save = "Fortitude" | "Reflex" | "Will";
  const [perfections, choose] = useState<Save[]>([]);
  const [checked, verify] = useState(false);
  const options = foundationOptions(s, data.heritage),
    limits = foundationLimits(s, data);
  const keys = c ? allowedKeys(role, data.path) : attributes;
  const classSkills = foundationClassSkills(role, data.path);
  const skilled = data.heritage === "Skilled Human" && level < 5;
  const skills = [...new Set([...basics, ...Object.keys(data.skills)])];
  function patch(change: Partial<Foundation>) {
    set({ ...data, ...change });
    verify(false);
  }
  let issue = "";
  try {
    validateFoundation(s, data, perfections);
  } catch (e) {
    issue = (e as Error).message;
  }
  if (missing.length)
    issue =
      "Enter the missing modifiers for " +
      missing.map((k) => attrName[k]).join(", ") +
      ".";
  const ready = checked && !issue;
  return (
    <form
      className="level-setup"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready)
          run({ kind: "foundation", data, perfections, reviewed: true });
      }}
    >
      <div className="grant">
        <b>
          {name} · Level {level} {ancestry} {role}
        </b>
        <p>
          Confirm your current attributes, training and feats to calculate skill
          modifiers, spell attacks and spell DCs during play. You can continue
          leveling in Pathbuilder.
        </p>
        <p>
          Confirming keeps your level, HP, defenses and spent resources. Review
          these values before your first level-up in Tallycloak so only new
          bonuses are added.
        </p>
      </div>
      <fieldset>
        <legend>Current character choices</legend>
        <div className="pair">
          <label>
            Heritage
            <Select
              name="heritage"
              value={data.heritage}
              onChange={(e) =>
                patch({ heritage: e.target.value, heritageSkill: undefined })
              }
            >
              <option value="">Unrecorded</option>
              {options.heritages.map((x) => (
                <option key={x} data-detail={heritageHelp(x)}>
                  {x}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Background
            <Select
              name="background"
              value={data.background}
              onChange={(e) => patch({ background: e.target.value })}
            >
              <option value="">Unrecorded</option>
              {options.backgrounds.map((x) => (
                <option key={x} data-detail={backgroundHelp(x)}>
                  {x}
                </option>
              ))}
            </Select>
          </label>
          {!!options.paths.length && (
            <label>
              {c?.sub || "Class path"}
              <Select
                name="path"
                value={data.path}
                required={!!c?.sub}
                onChange={(e) => {
                  const path = e.target.value;
                  const allowed = allowedKeys(role, path);
                  patch({
                    path,
                    classSkill:
                      foundationClassSkills(role, path).length === 1
                        ? foundationClassSkills(role, path)[0]
                        : "",
                    key:
                      allowed.length && !allowed.includes(data.key)
                        ? allowed[0]
                        : data.key,
                  });
                }}
              >
                <option value="">Choose…</option>
                {options.paths.map((x) => (
                  <option key={x} data-detail={pathHelp(role, x)}>
                    {x}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <label>
            Key attribute
            <Select
              name="key"
              value={data.key}
              onChange={(e) => patch({ key: e.target.value as Attribute })}
            >
              {keys.map((x) => (
                <option key={x} value={x} data-detail={attributeHelp(x)}>
                  {attrName[x]}
                </option>
              ))}
            </Select>
          </label>
          {!c && (
            <label>
              Class HP before Constitution
              <input
                type="number"
                required
                min={1}
                max={30}
                value={data.hpPerLevel || ""}
                onChange={(e) => patch({ hpPerLevel: +e.target.value })}
              />
            </label>
          )}
          {!!classSkills.length && (
            <label>
              Style or methodology skill
              <Select
                value={data.classSkill}
                required
                onChange={(e) => patch({ classSkill: e.target.value })}
              >
                <option value="">Choose…</option>
                {classSkills.map((x) => (
                  <option key={x} data-detail={skillHelp(x)}>
                    {x}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>
        <small>
          {c
            ? c.hp + " class HP per level plus your Constitution modifier."
            : "Unlisted class. Verify HP and training with your GM."}{" "}
          <Source role={role} />
        </small>
      </fieldset>
      <fieldset>
        <legend>Current attribute modifiers</legend>
        <small>
          Copy the six modifiers from your sheet. For example, enter 3 for +3.
          At level {level}, the maximum is +{limits.maxModifier}
          {level < 5
            ? " for " + attrName[data.key] + " and +3 for other attributes"
            : ""}
          .
        </small>
        <div className="three">
          {attributes.map((k) => (
            <label key={k}>
              {attrName[k]}
              <input
                type="number"
                name={k}
                min={-1}
                max={level < 5 && k !== data.key ? 3 : limits.maxModifier}
                required
                placeholder="Missing"
                value={missing.includes(k) ? "" : data.attributes[k]}
                onChange={(e) => {
                  const next = +e.target.value;
                  setMissing(
                    e.target.value === ""
                      ? [...missing.filter((x) => x !== k), k]
                      : missing.filter((x) => x !== k),
                  );
                  patch({
                    attributes: { ...data.attributes, [k]: next },
                    partial: data.partial.filter((a) => a !== k || next >= 4),
                  });
                }}
              />
            </label>
          ))}
        </div>
        {level >= 5 && attributes.some((k) => data.attributes[k] >= 4) && (
          <>
            <small>
              Mark a partial boost if you already spent one boost toward
              increasing a modifier of +4 or higher.
            </small>
            <div className="wrap">
              {attributes
                .filter((k) => data.attributes[k] >= 4)
                .map((k) => (
                  <label className="row" key={k}>
                    <input
                      type="checkbox"
                      checked={data.partial.includes(k)}
                      onChange={(e) =>
                        patch({
                          partial: e.target.checked
                            ? [...data.partial, k]
                            : data.partial.filter((x) => x !== k),
                        })
                      }
                    />
                    {attrName[k]}
                  </label>
                ))}
            </div>
          </>
        )}
        {!missing.length && (
          <small>
            Boosts used · {limits.boosts} / {limits.boostLimit} after flaws.
            Each increase above +4 takes two boosts.
          </small>
        )}
      </fieldset>
      <details open>
        <summary>
          Skill training
          {c ? " · " + limits.ranks + " / " + limits.rankLimit + " ranks" : ""}
        </summary>
        <small>
          Match the ranks already on your sheet. Trained counts as one rank,
          Expert as two, Master as three and Legendary as four.
          {c &&
            " Increases above trained · " +
              limits.increases +
              " / " +
              limits.increaseLimit +
              "."}
        </small>
        <div className="three">
          {skills.map((k) => (
            <label key={k}>
              {k}
              <Select
                value={data.skills[k] ?? 0}
                onChange={(e) =>
                  patch({ skills: { ...data.skills, [k]: +e.target.value } })
                }
              >
                {ranks.slice(0, maxRank(level) + 1).map((r, i) => (
                  <option value={i} key={r}>
                    {r}
                  </option>
                ))}
              </Select>
            </label>
          ))}
        </div>
        {skilled && (
          <label>
            Skilled Human training
            <Select
              required
              value={data.heritageSkill ?? ""}
              onChange={(e) => patch({ heritageSkill: e.target.value })}
            >
              <option value="">Choose a trained skill…</option>
              {skills
                .filter((k) => data.skills[k] > 0)
                .map((k) => (
                  <option key={k}>{k}</option>
                ))}
            </Select>
          </label>
        )}
      </details>
      {role === "Monk" &&
        [7, 11, 15]
          .filter((n) => level >= n)
          .map((n, i) => (
            <label key={n}>
              Path at level {n}
              <Select
                required
                value={perfections[i] ?? ""}
                onChange={(e) => {
                  const next = [...perfections];
                  next[i] = e.target.value as Save;
                  choose(next);
                  verify(false);
                }}
              >
                <option value="">Choose…</option>
                <option>Fortitude</option>
                <option>Reflex</option>
                <option>Will</option>
              </Select>
            </label>
          ))}
      <details open>
        <summary>
          Existing feats · {data.feats.length} / {limits.featLimit}
        </summary>
        <small>
          Record only feats you already have. Imported feats are kept even if
          the catalog lacks them. Check prerequisites and additional grants with
          your GM.
        </small>
        {data.feats.map((x, i) => (
          <div className="row" key={i}>
            <span className="grow">{x.label}</span>
            <button
              type="button"
              className="link"
              aria-label={"Remove " + x.label}
              onClick={() =>
                patch({ feats: data.feats.filter((_, j) => i !== j) })
              }
            >
              Remove
            </button>
          </div>
        ))}
        {data.feats.length < limits.featLimit && (
          <label>
            Add existing feat
            <Select
              value=""
              onChange={(e) => {
                const label = e.target.value;
                if (label)
                  patch({
                    feats: [
                      ...data.feats,
                      f?.feats.find((x) => x.label === label) ?? {
                        label,
                        kind: "Confirmed",
                        level,
                      },
                    ],
                  });
              }}
            >
              <option value="">Choose a feat…</option>
              {[
                ...new Set([
                  ...options.feats,
                  ...(f?.feats.map((x) => x.label) ?? []),
                ]),
              ]
                .filter((label) => !data.feats.some((x) => x.label === label))
                .map((x) => (
                  <option key={x} data-detail={featHelp(x, role)}>
                    {x}
                  </option>
                ))}
            </Select>
          </label>
        )}
      </details>
      {issue && (
        <div className="notice" role="alert">
          {issue}
        </div>
      )}
      <label className="row">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => verify(e.target.checked)}
        />
        I checked these values against my current sheet.
      </label>
      <Footer title="Review profile" disabled={!ready} />
    </form>
  );
}
export function BuilderPanel({ name }: { name: string }) {
  const { v, run } = useApp();

  if (name === "Review current level") return <Setup />;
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
      <CharacterActions />
      <Card title="Character build" icon="layers">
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
              text="Review current level"
              click={() => open("Review current level")}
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
        {!p && b.edition === "Remaster" && (
          <div className="grant">
            <b>Provisional modifiers and DCs.</b> Review current level to enable
            calculated skill checks, spell attacks and spell DCs during play.
            You can keep leveling in Pathbuilder. Until you confirm, use your
            own values for these rolls.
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
      <GMGrants />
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
              ...new Set([
                ...basics,
                ...Object.keys(visible?.skills ?? {}),
                ...grantedSkills(s),
              ]),
            ].map((k) => {
              const rank = Math.max(
                visible?.skills[k] ?? 0,
                grantedSkillRank(s, k),
              );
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
