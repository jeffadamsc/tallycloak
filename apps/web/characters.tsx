import { useAccount } from "./accounts.tsx";
import { Portrait } from "./portrait.tsx";
import { Select } from "./dropdown.tsx";
import { compareBuild } from "../../packages/domain/compare.ts";
import { sheet } from "../../packages/domain/companions.ts";
import { coinsText } from "../../packages/domain/economy.ts";
import { wallet } from "../../packages/domain/market.ts";
import { useState } from "react";
import type { readBuild } from "../../packages/importers/pathbuilder.ts";
import {
  selectors,
  timeText,
  type Build,
  type State,
} from "../../packages/domain/model.ts";
import type { View } from "../../packages/storage/store.ts";
import {
  Button,
  Field,
  Num,
  Footer,
  api,
  useApp,
  useRoster,
  num,
  str,
  type Panel,
} from "./shared.tsx";
import { Modifiers, AttributeSources } from "./plan.tsx";
import { Icon } from "./icons.tsx";
import { stats } from "../../packages/domain/engine.ts";
export function Roster() {
  const { open } = useApp();
  return (
    <>
      <div className="wrap">
        <Button
          text="New character"
          className="primary"
          icon="plus"
          click={() => open("New character")}
        />
        <Button
          text="Import JSON"
          icon="upload"
          click={() => open("Import JSON")}
        />
      </div>
      <CharacterList />
      <Button
        icon="history"
        className="link"
        text="Restore backup"
        click={() => open("Restore backup")}
      />
    </>
  );
}
export function CharacterList() {
  const { dir, v, select } = useApp(),
    [q, filter] = useState("");
  const matches = dir.roster.filter((r) =>
    [r.name, r.role, r.secondClass]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <>
      {dir.roster.length > 4 && (
        <input
          aria-label="Find a character"
          placeholder="Filter by name or class"
          value={q}
          onChange={(e) => filter(e.target.value)}
        />
      )}
      {matches.map((r) => (
        <button key={r.id} className="row choice" onClick={() => select(r.id)}>
          <span className="portrait-thumb">
            <Portrait version={r.portrait} sample={!!r.sample} />
          </span>
          <div className="grow">
            <b>{r.name}</b>
            <small>
              Level {r.level} · {r.role}
              {r.secondClass && " / " + r.secondClass}
              {r.sample ? " · Sample" : ""} · {r.id.slice(0, 6)}
            </small>
          </div>
          {r.id === v.id ? <Icon name="check" /> : <Icon name="right" />}
        </button>
      ))}
      {!matches.length && <p>No matching characters.</p>}
    </>
  );
}
function BackupActions({ compact = false }: { compact?: boolean }) {
  const { v, open } = useApp();
  return (
    <>
      <a
        className={compact ? "button link" : "button"}
        href={"/v1/backup?id=" + v.id}
        download
      >
        <Icon name="download" />
        {compact ? "Download backup" : "Download character backup"}
      </a>
      <Button
        icon="history"
        className={compact ? "link" : ""}
        text={compact ? "Restore from backup" : "Restore backup as a copy"}
        click={() => open("Restore backup")}
      />
    </>
  );
}
export function CharacterActions() {
  const { open } = useApp();
  return (
    <div
      className="character-actions"
      role="group"
      aria-label="Character management"
    >
      <Button
        icon="users"
        text="Select character"
        click={() => open("Select character")}
      />
      <Button
        icon="plus"
        className="primary"
        text="Build character"
        click={() => open("Build character")}
      />
      <Button
        icon="upload"
        text="Import JSON"
        click={() => open("Import JSON")}
      />
      <div className="backup-actions">
        <BackupActions compact />
      </div>
    </div>
  );
}
function AccountControls() {
  const { task, busy, close } = useRoster();
  const { user, logout, claimable, showClaim } = useAccount();
  return (
    <>
      <div className="account-row">
        <div className="grow">
          <small>Signed in as</small>
          <b>{user.name}</b>
        </div>
        <button disabled={busy} onClick={() => task(logout)}>
          Sign out
        </button>
      </div>
      <div className="account-modes">
        <button
          disabled={busy}
          onClick={() => {
            close();
            location.hash = "campaigns";
          }}
        >
          <Icon name="compass" size={17} /> Campaigns
        </button>
        <button
          disabled={busy}
          onClick={() => {
            close();
            location.hash = "gm";
          }}
        >
          <Icon name="fort" size={17} /> GM mode
        </button>
      </div>
      {claimable && (
        <button disabled={busy} onClick={showClaim}>
          Claim existing roster
        </button>
      )}
    </>
  );
}
export function FirstCharacter({ error }: { error: string }) {
  const { open } = useRoster();
  return (
    <main className="account-page">
      <section className="account-panel first-character">
        <div className="account-brand">
          <Icon name="logo" size={36} />
          Tallycloak
        </div>
        <h1>Your first character</h1>
        <p>
          Build a character from scratch or import a JSON export from
          Pathbuilder 2e.
        </p>
        <div className="first-actions">
          <Button
            text="Create character"
            icon="plus"
            className="primary"
            click={() => open("Build character")}
          />
          <Button
            text="Import Pathbuilder 2e JSON"
            icon="upload"
            click={() => open("Import JSON")}
          />
          <Button
            text="Restore a Tallycloak backup"
            icon="history"
            className="link"
            click={() => open("Restore backup")}
          />
        </div>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <AccountControls />
      </section>
    </main>
  );
}
export function Settings() {
  const { open, v, dir } = useApp();
  return (
    <>
      <AccountControls />
      <p>
        {v.state.build.name} · {v.state.build.edition} · solo-1 · notes-1
      </p>
      <Button
        icon="users"
        text="Manage characters"
        click={() => open("Characters")}
      />
      <Button
        icon="edit"
        text="Edit character"
        click={() => open("Edit character")}
      />
      <Button
        icon="camera"
        text="Edit portrait"
        click={() => open("Edit portrait")}
      />
      <Button
        icon="upload"
        text="Import Pathbuilder JSON"
        click={() => open("Import JSON")}
      />
      <Button
        icon="scroll"
        text="Character sheet"
        click={() => open("Character sheet")}
      />
      <Button
        icon="book"
        text="Content packs"
        click={() => open("Content packs")}
      />
      <BackupActions />
      <small>
        Backups include this character’s portrait, full history and original
        import. Keep the file private. Undo with ⌘/Ctrl Z and redo with ⌘/Ctrl
        Shift Z outside text fields.
      </small>
      <small>
        Assistant · {dir.model || "Disabled"} · Your characters are saved to
        this account.
      </small>
    </>
  );
}
function BuildFields({ b, locked = false }: { b: Build; locked?: boolean }) {
  return (
    <>
      <Field name="name" title="Character name" value={b.name} />
      <div className="pair">
        {locked ? (
          <>
            <div className="notice">
              {b.ancestry} · {b.role} · Level {b.level}
              <small>Use Build to advance.</small>
              <input type="hidden" name="level" value={b.level} />
              <input type="hidden" name="ancestry" value={b.ancestry} />
              <input type="hidden" name="role" value={b.role} />
            </div>
          </>
        ) : (
          <>
            <Field name="ancestry" title="Ancestry" value={b.ancestry} />
            <Field name="role" title="Class" value={b.role} />
            <Num name="level" title="Level" min={1} max={30} value={b.level} />
          </>
        )}
        <Num name="maxHP" title="Maximum HP" min={1} value={b.maxHP || ""} />
        <label>
          Rules profile
          {locked && <input type="hidden" name="edition" value={b.edition} />}
          <Select disabled={locked} name="edition" defaultValue={b.edition}>
            <option>Remaster</option>
            <option>Legacy</option>
            <option>Variant</option>
          </Select>
        </label>
      </div>
      <small>
        Use sheet totals including gear. Leave unknown values blank. Legacy and
        variant modifiers are manual.
      </small>
      <div className="three">
        {selectors.map((key) => (
          <Num
            key={key}
            title={key}
            name={key}
            value={b[key]}
            required={false}
            min={key === "Speed" || key === "AC" ? 0 : -999}
          />
        ))}
      </div>
    </>
  );
}
function buildFrom(f: FormData, base: Build) {
  const b = {
    ...base,
    name: str(f, "name"),
    ancestry: str(f, "ancestry"),
    role: str(f, "role"),
    level: num(f, "level"),
    maxHP: num(f, "maxHP"),
    edition: str(f, "edition") as Build["edition"],
  };
  for (const key of selectors) b[key] = str(f, key) === "" ? null : num(f, key);
  return b;
}
export function Edit() {
  const { v, run } = useApp(),
    s = v.state;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run({
          kind: "baseline",
          build: buildFrom(new FormData(e.currentTarget), s.build),
        });
      }}
    >
      <BuildFields b={s.build} locked={!!s.progress} />
      {selectors.map((key) => {
        const r = stats(s, key);
        return r.applied.length ? (
          <small key={key}>
            {key} · {r.base ?? "—"} baseline{" "}
            {r.applied.map((m) => m.source + " " + m.value).join(", ")} →{" "}
            {r.total ?? "—"}
          </small>
        ) : null;
      })}
      <Footer title="Review changes" />
    </form>
  );
}
type Report = ReturnType<typeof readBuild>;
function Comparison({ report, active }: { report: Report; active: State }) {
  const rows = compareBuild(active, report);
  const differences = rows.filter((x) => x.changed);
  const [all, toggle] = useState(false);
  return (
    <details className="sheetdiff">
      <summary>
        Check against {active.build.name} · {differences.length} differences in{" "}
        {rows.length} fields
      </summary>
      <small>
        Only reported fields and recognized entries appear. Compare base
        statistics before temporary effects. Daily slots combine sources. An
        asterisk marks estimates.
      </small>
      <label className="row">
        <input
          type="checkbox"
          checked={all}
          onChange={(e) => toggle(e.target.checked)}
        />
        Include matching values
      </label>
      <table>
        <thead>
          <tr>
            <th>Field</th>
            <th>Current</th>
            <th>Export</th>
          </tr>
        </thead>
        <tbody>
          {(all ? rows : differences).map((x, i) => (
            <tr key={i}>
              <th scope="row">{x.field}</th>
              <td>{x.current}</td>
              <td>
                {x.incoming}
                {x.estimated ? " *" : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}
type Backup = { key: string; state: State; count: number };
export function Importer({ name }: { name: Panel }) {
  const { v, run, save, task, busy, close, open } = useRoster();
  const [raw, setRaw] = useState(""),
    [report, setReport] = useState<Report>(),
    [backup, setBackup] = useState<Backup>(),
    [key] = useState(() => crypto.randomUUID());
  const restore = name === "Restore backup";
  const [full, setFull] = useState(false),
    [maximumHP, setMaximumHP] = useState(false),
    [enteredHP, setEnteredHP] = useState<string>(),
    [update, setUpdate] = useState(false);
  function load(input: string) {
    task(async () => {
      if (restore) setBackup(await api<Backup>("validate", { raw: input }));
      else setReport(await api<Report>("import", { raw: input }));
    });
  }
  if (backup)
    return (
      <>
        <p>
          Restore <b>{backup.state.build.name}</b> as a separate character?
        </p>
        <small>
          {backup.count} events · {backup.state.hp} HP ·{" "}
          {timeText(backup.state.time)}. Your existing saves will be kept.
        </small>
        <footer>
          <button onClick={close}>Cancel</button>
          <button
            className="primary"
            disabled={busy}
            onClick={() =>
              task(async () =>
                save(
                  await api<View>("restore", {
                    key: backup.key,
                    confirm: true,
                  }),
                ),
              )
            }
          >
            Restore copy
          </button>
        </footer>
      </>
    );
  if (!report)
    return (
      <>
        {name === "New character" ? (
          <>
            <p>
              Build at level 1, enter confirmed totals, or use a Pathbuilder
              export.
            </p>
            <Button
              text="Build character"
              className="primary"
              icon="users"
              click={() => open("Build character")}
            />
            <Button text="Blank sheet" icon="plus" click={() => load("")} />
          </>
        ) : null}
        <label>
          {restore ? "Tallycloak backup" : "Pathbuilder JSON file"}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file)
                task(async () => {
                  if (file.size > (restore ? 48 : 1) * 1024 * 1024)
                    throw new Error("File too large");
                  setRaw(await file.text());
                });
            }}
          />
        </label>
        <label>
          Or paste JSON
          <textarea
            value={raw}
            placeholder='{"build": …}'
            rows={6}
            onChange={(e) => setRaw(e.target.value)}
          />
        </label>
        <button
          className="primary"
          disabled={busy || !raw.trim()}
          onClick={() => load(raw)}
        >
          Review {restore ? "backup" : "import"}
        </button>
      </>
    );
  const s = report.state;
  const quantity = s.items.reduce((sum, item) => sum + item.quantity, 0);
  const missingHP = report.evidence?.currentHP === false;
  if (update && v) {
    const current = v.state.build;
    const next = {
      ...s.build,
      edition: current.edition,
      maxHP: s.build.maxHP || current.maxHP,
      role: s.build.role || current.role,
      ancestry: s.build.ancestry || current.ancestry,
    };
    for (const k of selectors) next[k] ??= current[k];
    return (
      <form
        key="update"
        onSubmit={(e) => {
          e.preventDefault();
          run({
            kind: "baseline",
            build: buildFrom(new FormData(e.currentTarget), next),
          });
        }}
      >
        <button className="link" type="button" onClick={() => setUpdate(false)}>
          Back to separate import
        </button>
        <div className="notice">
          <b>
            Update {current.name} · Level {current.level}
          </b>
          <p>
            Only these baseline fields will change. Missing totals start at the
            current values. Review them against the new sheet.
          </p>
          <small>
            Preserves the original export, inventory, spells, conditions,
            familiar, pools and clock. Check capacity changes manually. Lowering
            maximum HP may reduce current HP.
          </small>
        </div>
        {v.state.progress && next.level !== current.level && (
          <p>
            Imported level differs. Advance through Build to apply the new level
            and reconcile your choices first.
          </p>
        )}
        <BuildFields
          b={
            v.state.progress
              ? {
                  ...next,
                  role: current.role,
                  level: current.level,
                  ancestry: current.ancestry,
                }
              : next
          }
          locked={!!v.state.progress}
        />
        <Footer title="Compare changes" />
      </form>
    );
  }
  return (
    <form
      key="new"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          build = buildFrom(f, s.build);
        const full = f.has("full"),
          pools = s.pools.map((p, i) => ({
            ...p,
            current: full ? p.max : num(f, "pool" + i),
          }));
        const t = str(f, "time").split(":").map(Number);
        const state = {
          ...s,
          build,
          hp: full || maximumHP ? build.maxHP : num(f, "hp"),
          temp: num(f, "temp"),
          pools,
          time: (num(f, "day") - 1) * 86400 + t[0] * 3600 + t[1] * 60,
          companions: s.companions?.map((x, i) => ({
            ...x,
            wounds:
              full || x.template === "Eidolon"
                ? 0
                : sheet(s, x).max - num(f, "companion" + i),
          })),
          familiar: s.familiar
            ? {
                ...s.familiar,
                hp: full ? num(f, "petMax") : num(f, "petHP"),
                max: num(f, "petMax"),
              }
            : null,
        };
        task(async () =>
          save(await api<View>("create", { key, raw, state, confirm: true })),
        );
      }}
    >
      {raw && (
        <div className="notice">
          <b>Import review · {report.adapter}</b>
          {s.build.edition === "Remaster" && (
            <small>
              After importing, use Build → Review current level to enable skill
              modifiers, spell attacks and spell DCs. You can still manage
              levels in Pathbuilder.
            </small>
          )}
          <Modifiers data={s.candidate} missing={s.missingAttributes} />
          <AttributeSources s={s} />
          {v && <Comparison report={report} active={v.state} />}
          {v && !v.state.sample && (
            <button
              type="button"
              className="link"
              onClick={() => setUpdate(true)}
            >
              Compare with {v.state.build.name}’s baseline
            </button>
          )}
          <p>
            {quantity} {quantity === 1 ? "item" : "items"}
            {quantity !== s.items.length &&
              " in " +
                s.items.length +
                (s.items.length === 1 ? " stack" : " stacks")}
            {" · "}
            {s.spells.length} {s.spells.length === 1 ? "spell" : "spells"} ·{" "}
            {s.spellbook?.length
              ? s.spellbook.length + " spellbook entries · "
              : ""}{" "}
            {coinsText(wallet(s))}
          </p>
          {report.warnings.map((w) => (
            <small key={w}>{w}</small>
          ))}
          {!!report.unknown.length && (
            <small>Unmapped · {report.unknown.join(", ")}</small>
          )}
          <details>
            <summary>Review items and spells</summary>
            {s.items.map((x, i) => (
              <small key={"i" + i}>
                {x.label} × {x.quantity}
              </small>
            ))}
            {s.spellbook?.map((x, i) => (
              <small key={"b" + i}>
                Spellbook · {x.label} · {x.rank ? "Rank " + x.rank : "Cantrip"}{" "}
                · {x.source}
              </small>
            ))}
            {s.spells.map((x, i) => (
              <small key={i}>
                {x.label} · Rank {x.rank} · {x.cost || "No cost"}
              </small>
            ))}
          </details>
        </div>
      )}
      <BuildFields b={s.build} />
      <b>Starting state</b>
      {missingHP && !full && (
        <>
          <small>
            The export has no current HP. Enter a value, including 0, or use
            maximum HP without refilling resources.
          </small>
          <label className="row">
            <input
              type="checkbox"
              checked={maximumHP}
              onChange={(e) => setMaximumHP(e.target.checked)}
            />
            Use maximum HP
          </label>
        </>
      )}
      <div className="pair">
        <Num name="day" title="Day" min={1} value={1} />
        <Field title="Game time" type="time" name="time" value="08:00" />
        {full || maximumHP ? (
          <small>Full HP</small>
        ) : (
          <label>
            Current HP
            <input
              type="number"
              name="hp"
              min={0}
              max={99999}
              required
              defaultValue={enteredHP ?? (missingHP ? "" : s.hp)}
              onChange={(e) => setEnteredHP(e.target.value)}
            />
          </label>
        )}
        <Num name="temp" title="Temporary HP" value={0} />
        {!full &&
          s.pools.map((p, i) => (
            <Num
              key={i}
              title={p.label + " / " + p.max}
              name={"pool" + i}
              value={p.current}
              max={p.max}
            />
          ))}
        {s.companions?.map((x, i) =>
          x.template === "Eidolon" ? (
            <small key={i}>{x.name} · shares HP</small>
          ) : (
            <div key={i}>
              <small>
                {x.name} · {x.template} · Maximum HP {sheet(s, x).max}
              </small>
              {!full && (
                <Num
                  title={x.name + " HP"}
                  name={"companion" + i}
                  value={sheet(s, x).hp}
                />
              )}
            </div>
          ),
        )}
        {s.familiar && (
          <>
            <Num
              title={s.familiar.name + " maximum HP"}
              name="petMax"
              min={1}
              value={s.familiar.max || ""}
            />
            {!full && (
              <Num title="Familiar HP" name="petHP" value={s.familiar.hp} />
            )}
          </>
        )}
      </div>
      <label className="row">
        <input
          type="checkbox"
          name="full"
          checked={full}
          onChange={(e) => setFull(e.target.checked)}
        />
        Start with full HP and all resource pools full
      </label>
      <small>
        Creates a separate save. Existing characters stay unchanged.
      </small>
      <Footer title="Confirm & create" />
    </form>
  );
}
