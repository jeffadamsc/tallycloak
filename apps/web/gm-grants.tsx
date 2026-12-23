import { useState } from "react";
import {
  attributes,
  ranks,
  skillKey,
  type Attribute,
} from "../../packages/content/creation.ts";
import { featFacts } from "../../packages/content/feat-facts.ts";
import {
  spellList,
  eldritchLance,
  grantSpellChoice,
} from "../../packages/content/spells.ts";
import { spellGuide } from "../../packages/content/spell-guides.ts";
import {
  describeGrant,
  playSpells,
  grantDepleted,
} from "../../packages/domain/gm-grants.ts";
import type { GMGrant } from "../../packages/domain/model.ts";
import { Select, SuggestInput } from "./dropdown.tsx";
import { Button, Card, Footer, Num, num, str, useApp } from "./shared.tsx";

const feats = [...featFacts.keys()].sort();

export function GrantForm({ label }: { label?: string }) {
  const {
    v: { state: s },
    run,
  } = useApp();
  const index = label === undefined ? undefined : Number(label);
  const prior = index === undefined ? undefined : s.gmGrants?.[index];
  const [type, setType] = useState<GMGrant["type"]>(prior?.type ?? "Spell");
  const [name, setName] = useState(prior?.label ?? "");
  const [rank, setRank] = useState(prior?.type === "Spell" ? prior.rank : 0);
  const [limited, setLimited] = useState(prior ? !!prior.perRest : true);
  const isSpell = type === "Spell";
  const choices = isSpell
    ? [eldritchLance.label, ...spellList.map((x) => x.label)]
    : type === "Skill"
      ? Object.keys(skillKey)
      : type === "Feat"
        ? feats
        : [];
  const known = isSpell ? grantSpellChoice(name) : undefined;
  const effective = rank || Math.max(1, Math.ceil(s.build.level / 2));
  const guide =
    known === eldritchLance ? spellGuide(name, effective) : undefined;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const common = {
          label: name,
          notes: str(form, "notes") || undefined,
          url: str(form, "url") || undefined,
          perRest: limited ? num(form, "perRest") : undefined,
        };
        const data: GMGrant =
          type === "Spell"
            ? {
                ...common,
                type,
                rank,
                attribute: str(form, "attribute") as Attribute,
              }
            : type === "Skill"
              ? { ...common, type, rank: num(form, "training") }
              : { ...common, type };
        run({ kind: "gmGrant", index, data });
      }}
    >
      <label>
        Grant type
        <Select
          value={type}
          onChange={(e) => {
            const next = e.target.value as GMGrant["type"];
            setType(next);
            setName("");
            setRank(0);
            setLimited(next === "Spell");
          }}
        >
          {["Spell", "Skill", "Trait", "Feat", "Ability", "Other"].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </label>
      <label>
        Grant name
        <SuggestInput
          required
          maxLength={140}
          choices={choices}
          value={name}
          placeholder={
            isSpell
              ? "Eldritch Lance"
              : type === "Skill"
                ? "Arcana or Star Lore"
                : undefined
          }
          onValue={(value) => {
            setName(value);
            if (isSpell) {
              const entry = grantSpellChoice(value);
              if (entry) setRank(entry.rank);
            }
          }}
        />
      </label>
      {isSpell && (
        <>
          <div className="pair">
            <label>
              Spell rank
              <Select
                value={rank}
                disabled={known?.rank === 0}
                onChange={(e) => setRank(+e.target.value)}
              >
                {Array.from({ length: 11 }, (_, i) => (
                  <option key={i} value={i} disabled={i < (known?.rank ?? 0)}>
                    {i ? "Rank " + i : "Cantrip"}
                  </option>
                ))}
              </Select>
            </label>
            <label>
              Spellcasting attribute
              <Select
                name="attribute"
                defaultValue={
                  (prior?.type === "Spell" && prior.attribute) || "Cha"
                }
              >
                {attributes.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </Select>
            </label>
          </div>
          {guide ? (
            <div className="actionbrief">
              <b>2 actions · 30 feet · {guide.damage} mental</b>
              Rank {effective} · Roll a spell attack against AC. Double damage
              on a critical hit.
              <a href={guide.source} target="_blank" rel="noreferrer">
                Eldritch Lance on Demiplane ↗
              </a>
            </div>
          ) : (
            <small>
              Cast from Spells or Actions without using a class slot. Cantrips
              heighten with your level.
            </small>
          )}
        </>
      )}
      {type === "Skill" && (
        <label>
          Proficiency
          <Select
            name="training"
            defaultValue={prior?.type === "Skill" ? prior.rank : 1}
          >
            {ranks.slice(1).map((r, i) => (
              <option key={r} value={i + 1}>
                {r}
              </option>
            ))}
          </Select>
        </label>
      )}
      <div className="pair">
        <label className="row">
          <input
            type="checkbox"
            checked={limited}
            onChange={(e) => setLimited(e.target.checked)}
          />
          Limit uses
        </label>
        {limited && (
          <Num
            name="perRest"
            title="Uses per long rest"
            min={1}
            max={999}
            value={prior?.perRest ?? 1}
          />
        )}
      </div>
      {limited && (
        <small>
          No daily preparations required.
          {!isSpell &&
            " Choose Use to spend one. Apply its effects at the table."}
        </small>
      )}
      {!limited && type === "Skill" && (
        <small>
          Skill checks use the higher of this rank and your existing training.
          For a Lore skill, include “Lore” in its name.
        </small>
      )}
      {!limited && type === "Feat" && (
        <small>
          Find this feat in Actions. Apply any unlisted benefits at the table.
        </small>
      )}
      <details className="adjust" open={!!(prior?.notes || prior?.url)}>
        <summary>Notes and source</summary>
        <div>
          <label>
            Grant notes (optional)
            <textarea
              name="notes"
              maxLength={2000}
              defaultValue={prior?.notes}
              placeholder="What it does or when you can use it"
            />
          </label>
          <label>
            Source link (HTTPS, optional)
            <input
              type="url"
              name="url"
              maxLength={2048}
              defaultValue={prior?.url}
              placeholder="https://…"
            />
          </label>
        </div>
      </details>
      {index !== undefined && (
        <button
          type="button"
          className="link"
          onClick={() => run({ kind: "removeGMGrant", index })}
        >
          Remove grant
        </button>
      )}
      <Footer title="Review" />
    </form>
  );
}

export function GrantNotes({ grant }: { grant: GMGrant }) {
  return (
    <>
      {grant.notes && (
        <small style={{ whiteSpace: "pre-wrap" }}>{grant.notes}</small>
      )}
      {grant.url && (
        <small>
          <a href={grant.url} target="_blank" rel="noreferrer">
            Source ↗
          </a>
        </small>
      )}
    </>
  );
}

export function GrantRow({
  grant: g,
  spellIndex,
}: {
  grant: GMGrant;
  spellIndex?: number;
}) {
  const {
    v: { state: s },
    open,
    run,
  } = useApp();
  const index = s.gmGrants!.indexOf(g);
  const spell = g.type === "Spell";
  const usable =
    spell || g.perRest || g.type === "Ability" || g.type === "Other";
  const text = spell ? "Cast" : "Use";
  return (
    <div className="row entry spellentry">
      <div className="grow">
        <b>{g.label}</b>
        <small>{describeGrant(g)}</small>
        <GrantNotes grant={g} />
      </div>
      <div className="wrap">
        {usable && (
          <button
            aria-label={text + " " + g.label}
            disabled={grantDepleted(g)}
            onClick={() =>
              spell
                ? open(
                    "Cast spell",
                    String(
                      spellIndex ?? playSpells(s).findIndex((x) => x.gm === g),
                    ),
                  )
                : run({ kind: "useGMGrant", index })
            }
          >
            {text}
          </button>
        )}
        <button
          className="link"
          aria-label={"Edit " + g.label}
          onClick={() => open("GM grant", String(index))}
        >
          Edit
        </button>
      </div>
    </div>
  );
}

export function GMGrants() {
  const {
    v: { state: s },
    open,
  } = useApp();
  return (
    <Card
      title="GM granted"
      icon="magic"
      action={
        <Button
          icon="plus"
          text="Add GM grant"
          click={() => open("GM grant")}
        />
      }
    >
      {s.gmGrants?.length ? (
        s.gmGrants.map((g, i) => <GrantRow key={i} grant={g} />)
      ) : (
        <small>
          Add a spell, skill, trait, feat or other gift without spending a build
          choice.
        </small>
      )}
    </Card>
  );
}
