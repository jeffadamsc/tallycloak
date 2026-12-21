import { Select } from "./dropdown.tsx";
import { useState } from "react";
import {
  companions,
  sheet,
  petDefaults,
  templates,
  specializations,
  grantedTemplate,
  familiarStats,
  abilitiesOf,
  abilityOptions,
  type Pet,
} from "../../packages/domain/companions.ts";
import { plus, type State } from "../../packages/domain/model.ts";
import { useApp, Card, Button } from "./shared.tsx";

export function FamiliarPicks({ s }: { s: State }) {
  const [text, setText] = useState(s.familiar?.abilities ?? "");
  const picks = abilitiesOf(text),
    { limit } = familiarStats(s);
  return (
    <>
      <div className="planheading">
        <h3>
          Daily abilities · {picks.length}/{limit}
        </h3>
      </div>
      {s.build.role === "Witch" && (
        <small>Your patron ability is separate from these choices.</small>
      )}
      <div className="petchoices">
        {abilityOptions.map((k) => {
          const checked = picks.includes(k);
          return (
            <button
              key={k}
              type="button"
              aria-pressed={checked}
              onClick={() =>
                setText(
                  (checked ? picks.filter((x) => x !== k) : [...picks, k]).join(
                    ", ",
                  ),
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
      {picks.length > limit && (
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
      {data.maneuver && <small>Advanced maneuver · {data.maneuver}</small>}
    </>
  );
}
export function Companions() {
  const { v, open } = useApp(),
    s = v.state,
    list = companions(s),
    f = s.familiar,
    stats = familiarStats(s);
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
                    Unarmored values. Apply barding, modifications and
                    situational effects before rolling.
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
                Selected abilities · {abilitiesOf(f.abilities).length}/
                {stats.limit}
                {s.build.role === "Witch" ? " plus patron ability" : ""}
              </small>
              <div>{f.abilities || "Choose daily abilities"}</div>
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
