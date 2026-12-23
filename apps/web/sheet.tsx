import { currentMaxHP } from "../../packages/domain/health.ts";
import {
  describeGrant,
  grantedSkills,
  grantedSkillRank,
} from "../../packages/domain/gm-grants.ts";
import { conditionTitle } from "../../packages/content/play.ts";
import { CastingStats } from "./spells.tsx";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import {
  attributes,
  attrName,
  skillKey,
  ranks,
} from "../../packages/content/creation.ts";
import { sheetProfile, titles, fields } from "../../packages/domain/profile.ts";
import {
  type State,
  plus,
  selectors,
  modifierText,
  timeText,
} from "../../packages/domain/model.ts";
import { planText } from "../../packages/domain/progression.ts";
import { variantList } from "../../packages/domain/variants.ts";
import { stats, skillCheck, penalties } from "../../packages/domain/engine.ts";
import { strikes } from "../../packages/domain/strikes.ts";
import { casting, classInfo } from "../../packages/domain/builder.ts";
import { companions, sheet } from "../../packages/domain/companions.ts";
import { wallet, heldBulk } from "../../packages/domain/market.ts";
import { coinsText } from "../../packages/domain/economy.ts";
import { useApp } from "./shared.tsx";
import { Portrait } from "./portrait.tsx";
import "./sheet.css";
const join = (parts: unknown[]) => parts.filter((x) => !!x).join(" · ");
export function Sheet({ s }: { s: State }) {
  const { v } = useApp();
  const b = s.build,
    p = s.progress ?? s.candidate,
    d = sheetProfile(s),
    bulk = heldBulk(s);
  const magic =
    s.progress && classInfo(b.role) && casting(b.role, s.progress, b.level);
  const future = s.future ?? [],
    pets = companions(s);
  return (
    <article className="printed">
      {v.portrait && (
        <span className="sheet-portrait">
          <Portrait version={v.portrait} sample={s.sample} />
        </span>
      )}
      <h1>{b.name}</h1>
      <p>
        {join([
          "Level " + b.level,
          b.ancestry,
          p?.heritage,
          p?.background,
          b.role,
          p?.path,
          b.edition,
        ])}
      </p>
      <small>
        {join([
          timeText(s.time),
          s.mode,
          (s.xp ?? 0) + " XP",
          ...variantList(s.progress?.origin),
          s.candidate && !s.progress && "Provisional training",
        ])}
      </small>
      <div className="printstrip">
        {attributes.map((k) => (
          <div key={k}>
            {attrName[k]}
            <strong>
              {p && !s.missingAttributes?.includes(k)
                ? plus(p.attributes[k])
                : "—"}
              {p?.partial.includes(k) ? " ½" : ""}
            </strong>
          </div>
        ))}
      </div>
      <p>
        <b>
          HP {s.hp} / {currentMaxHP(s)} · Temp {s.temp}
          {s.stamina &&
            " · " +
              s.stamina.current +
              " SP · " +
              s.stamina.resolve +
              " Resolve"}{" "}
        </b>
        {magic &&
          s.progress &&
          " · Class DC " +
            (magic.classDC + penalties(s, s.progress.key, "Class DC").total)}
      </p>
      <CastingStats s={s} />
      <div className="printstrip">
        {selectors.map((k) => {
          const total = stats(s, k).total;
          return (
            <div key={k}>
              {k}
              <strong>
                {total === null
                  ? "—"
                  : k === "AC" || k === "Speed"
                    ? total
                    : plus(total)}
              </strong>
            </div>
          );
        })}
      </div>
      {!!s.effects.length && (
        <p>
          Conditions ·{" "}
          {join(
            s.effects.map(
              (x) =>
                conditionTitle(x.label, x.value, !!x.until) +
                (x.adjustment ? " · " + modifierText(x.adjustment) : ""),
            ),
          )}
        </p>
      )}
      <div className="printcols">
        <h2>Profile</h2>
        {fields
          .filter((k) => d[k])
          .map((k) => (
            <p key={k}>
              <b>{titles[k]}</b> {d[k]}
            </p>
          ))}
        {!!s.gmGrants?.length && (
          <>
            <h2>GM granted</h2>
            {s.gmGrants.map((g, i) => (
              <p key={i}>
                <b>{g.label}</b> {join([describeGrant(g), g.notes, g.url])}
              </p>
            ))}
          </>
        )}
        <h2>Skills</h2>
        {[
          ...new Set([
            ...Object.keys(skillKey),
            ...Object.keys(p?.skills ?? {}),
            ...grantedSkills(s),
          ]),
        ]
          .sort()
          .map((k) => {
            const check = skillCheck(s, k);
            return (
              <div className="printline" key={k}>
                <span>{k}</span>
                <span>
                  {p
                    ? ranks[Math.max(p.skills[k] ?? 0, grantedSkillRank(s, k))]
                    : "—"}{" "}
                  <b>{check ? plus(check.total) : "—"}</b>
                </span>
              </div>
            );
          })}
        <h2>Strikes</h2>
        {strikes(s).map((a, i) => (
          <p key={i}>
            <b>{a.name}</b> {a.attacks.map(plus).join(" / ")} · {a.damage}
          </p>
        ))}
        <h2>Resources</h2>
        {s.pools.map((x) => (
          <div className="printline" key={x.label}>
            <b>{x.label}</b> {x.current} / {x.max} · {x.recovery}
          </div>
        ))}
        <h2>Inventory</h2>
        <p>
          {coinsText(wallet(s))} · Bulk {bulk.light / 10}
          {bulk.unknown ? " plus unlisted" : ""}
        </p>
        {s.items.map((x, i) => (
          <p key={i}>
            {x.quantity} × <b>{x.label}</b>{" "}
            {join([
              x.equipped && "equipped",
              x.invested && "invested",
              x.charges && x.charges.current + "/" + x.charges.max + " charges",
              x.spent && "expended",
              x.broken && "broken",
              x.staff && x.staff.charges + " staff charges",
              x.location,
              ...(x.runes ?? []),
              x.notes,
            ])}
          </p>
        ))}
        {!!s.spells.length && (
          <>
            <h2>Spells</h2>
            {[...s.spells]
              .sort(
                (a, b) => a.source.localeCompare(b.source) || a.rank - b.rank,
              )
              .map((x, i) => (
                <p key={i}>
                  <b>
                    {x.rank || "C"} · {x.label}
                  </b>{" "}
                  {join([
                    x.source,
                    x.signature && "signature",
                    x.spent ? "spent" : x.prepared && "prepared",
                  ])}
                </p>
              ))}
          </>
        )}
        {!!s.spellbook?.length && (
          <>
            <h2>Spellbook</h2>
            <p>
              {join(s.spellbook.map((x) => (x.rank || "C") + " " + x.label))}
            </p>
          </>
        )}
        {(s.familiar || pets.length > 0) && <h2>Companions</h2>}
        {s.familiar && (
          <p>
            {join([
              s.familiar.name,
              s.familiar.hp + "/" + s.familiar.max + " HP",
              s.familiar.abilities,
              s.familiar.notes,
            ])}
          </p>
        )}
        {pets.map((x, i) => {
          const a = sheet(s, x);
          return (
            <p key={i}>
              {join([
                x.name,
                a.stage,
                a.hp + "/" + a.max + " HP",
                a.ac && "AC " + a.ac,
                a.speed,
                ...(a.gear ?? []),
                ...(a.evolutions ?? []),
                ...a.attacks.map(
                  (w) => w.label + " " + plus(w.bonus) + " " + w.damage,
                ),
                x.notes,
              ])}
            </p>
          );
        })}
        {p && (
          <>
            <h2>Advancement</h2>
            {Array.from({ length: b.level }, (_, i) => i + 1).map((n) => {
              const step = s.progress?.journal.find((j) => j.level === n);
              const detail = step?.selection
                ? planText(step.selection)
                : join([
                    ...p.feats.filter((x) => x.level === n).map((x) => x.label),
                    step?.details,
                  ]);
              return detail ? (
                <p key={n}>
                  <b>Level {n}</b> {detail}
                </p>
              ) : null;
            })}
          </>
        )}
        {!!future.length && (
          <>
            <h2>Planned levels</h2>
            {future.map((x, i) => (
              <p key={i}>
                <b>Level {b.level + i + 1}</b> {planText(x)}
              </p>
            ))}
          </>
        )}
        {s.notes && (
          <>
            <h2>Notes</h2>
            <div className="printnotes">{s.notes}</div>
          </>
        )}
      </div>
    </article>
  );
}
export function SheetPreview() {
  const { v } = useApp();
  return (
    <>
      <button className="primary" onClick={() => window.print()}>
        Print or save PDF
      </button>
      <Sheet s={v.state} />
    </>
  );
}
export function PrintLayer({ s }: { s: State }) {
  const [printing, print] = useState(false);
  useEffect(() => {
    const before = () => flushSync(() => print(true)),
      after = () => print(false);
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);
  return printing ? (
    <div id="printlayer">
      <Sheet s={s} />
    </div>
  ) : null;
}
