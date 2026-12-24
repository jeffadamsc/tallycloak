import { RepeatSave } from "./repeat-save.tsx";
import { Persistent } from "./persistent.tsx";
import { Stamina } from "./stamina.tsx";
import { Rituals } from "./rituals.tsx";
import { Projector } from "./participation.tsx";
import { Campaigns } from "./campaigns.tsx";
import { Campaign } from "./campaign.tsx";
import { Travel } from "./travel.tsx";
import { Affliction } from "./affliction.tsx";
import { Rest } from "./rest.tsx";
import { GrantForm } from "./gm-grants.tsx";
import { Incoming } from "./incoming.tsx";
import { CopyRoll, DicePanel } from "./rolls.tsx";
import { UseAction } from "./use-action.tsx";
import { stats } from "../../packages/domain/engine.ts";
import { explain } from "../../packages/domain/play.ts";
import { SheetPreview, PrintLayer } from "./sheet.tsx";
import { loadPacks, Packs } from "./packs.tsx";
import { Companions, CompanionForm } from "./companions.tsx";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { timeText, type Op } from "../../packages/domain/model.ts";
import { roundNumber } from "../../packages/domain/turn.ts";
import type { View, Preview } from "../../packages/storage/store.ts";
import {
  Action,
  Context,
  api,
  pages,
  useApp,
  useRoster,
  type DialogState,
  type Directory,
  type Page,
  type Panel,
} from "./shared.tsx";
import { Icon, type IconName } from "./icons.tsx";
import { Dashboard, Collection } from "./dashboard.tsx";
import {
  Importer,
  Edit,
  Roster,
  CharacterList,
  Settings,
  FirstCharacter,
} from "./characters.tsx";
import { ActionForm, Assistant } from "./actions.tsx";
import { Inventory, TradePanel } from "./inventory.tsx";
import { BuildPage, BuilderPanel } from "./builder.tsx";
import "./style.css";
import { AccountGate, useAccount } from "./accounts.tsx";
import { Portrait, PortraitEditor } from "./portrait.tsx";
import "./play.css";
import { ChooseSpells } from "./spells.tsx";
import { Forecast, Planner } from "./plan.tsx";
import "./plan.css";
import "./dropdown.css";
function Modal({
  title,
  children,
  error,
}: {
  title: string;
  children: ReactNode;
  error: string;
}) {
  const { close, busy } = useRoster(),
    ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    if (title !== "Confirm changes")
      d.querySelector<HTMLElement>(
        "input:not([type=file]),textarea,select",
      )?.focus();
    d.scrollTop = 0;
    return () => d.close();
  }, [title]);
  return (
    <dialog
      className={
        ["Build character", "Revise build", "Plan ahead"].includes(title)
          ? "planmodal"
          : title === "Shop"
            ? "wide shopdialog"
            : title === "Incoming effect" || title === "Travel & hazards"
              ? "wide threatdialog"
              : [
                    "Choose spells",
                    "Review current level",
                    "Character sheet",
                    "Level up",
                  ].includes(title)
                ? "wide"
                : ""
      }
      ref={ref}
      aria-labelledby="dialogtitle"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      aria-busy={busy}
    >
      <div className="modalhead">
        <h2 id="dialogtitle">{title}</h2>
        <Action icon="close" label="Close" click={close} disabled={busy} />
      </div>
      <div className="formbody">{children}</div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </dialog>
  );
}
function Content({ panel }: { panel: DialogState }) {
  const { v, go } = useRoster();
  switch (panel.name) {
    case "Statistic": {
      if (!v) return null;
      const key = panel.stat!;
      const result = stats(v.state, key);
      return (
        <>
          <b>
            {key} · {result.total ?? "Unknown"}
          </b>
          <p>
            {explain(
              "Base " + (result.base ?? "unknown"),
              result.applied,
              result.suppressed,
            )}
          </p>
          <button onClick={() => go("Build")}>View baseline in Build</button>
        </>
      );
    }
    case "Short Rest":
    case "Long Rest":
      return <Rest night={panel.name === "Long Rest"} />;
    case "Repeat save":
      return <RepeatSave origin={panel.label} />;
    case "Persistent damage":
      return <Persistent label={panel.label} />;
    case "Travel & hazards":
      return <Travel initial={panel.label} />;
    case "Stamina":
      return <Stamina setup={panel.label === "rules"} />;
    case "Rituals":
      return <Rituals />;
    case "Campaign":
      return <Campaign label={panel.label} />;
    case "Affliction":
      return <Affliction label={panel.label} />;
    case "Incoming effect":
      return <Incoming initial={panel.label} />;
    case "Roll dice":
      return <DicePanel />;
    case "Use action":
    case "Cast spell":
    case "Use equipment":
      return <UseAction panel={panel} />;
    case "Add companion":
    case "Edit companion":
      return <CompanionForm label={panel.label} />;
    case "Coins":
    case "Shop":
    case "Add item":
    case "Manage item":
    case "Sell item":
      return <TradePanel name={panel.name} label={panel.label} />;
    case "Plan ahead":
      return <Forecast start={Number(panel.label)} />;
    case "Build character":
    case "Revise build":
      return (
        <Planner
          edit={panel.name === "Revise build"}
          start={Number(panel.label ?? 1)}
        />
      );
    case "Choose spells":
      return <ChooseSpells />;
    case "GM grant":
      return <GrantForm label={panel.label} />;
    case "Review current level":
    case "Level up":
    case "Experience":
      return <BuilderPanel name={panel.name} />;
    case "Assistant":
      return <Assistant />;
    case "Characters":
      return <Roster />;
    case "Select character":
      return <CharacterList />;
    case "Edit portrait":
      return <PortraitEditor />;
    case "Content packs":
      return <Packs />;
    case "Character sheet":
      return <SheetPreview />;
    case "Settings":
      return <Settings />;
    case "New character":
    case "Import JSON":
    case "Restore backup":
      return <Importer name={panel.name} />;
    case "Edit character":
      return <Edit />;
    default:
      return <ActionForm panel={panel} />;
  }
}
function Review({ plan, back }: { plan: Preview; back?: () => void }) {
  const { v, close, task, save, busy } = useApp();
  return (
    <>
      <b>
        {v.state.build.name} · {plan.summary}
      </b>
      <div className="diff">
        {plan.changes.map((c, i) => (
          <div key={i}>
            <span>{c.field}</span>
            <div>
              {c.before} → <b>{c.after}</b>
            </div>
          </div>
        ))}
      </div>
      {plan.rollSummary && <CopyRoll text={plan.rollSummary} />}
      {plan.warnings.map((w, i) => (
        <small key={i}>{w}</small>
      ))}
      <footer>
        <button onClick={close}>Cancel</button>
        {back && (
          <button disabled={busy} onClick={back}>
            Edit
          </button>
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={() =>
            task(async () =>
              save(await api<View>("confirm", { key: plan.id, confirm: true })),
            )
          }
        >
          Confirm
        </button>
      </footer>
    </>
  );
}
const navIcons: Record<Page, IconName> = {
  Overview: "grid",
  Companions: "wing",
  Build: "users",
  Spells: "book",
  Inventory: "bag",
  Reference: "scroll",
  History: "history",
};
function App() {
  const { user } = useAccount();
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const navigate = () => {
      setRoute(location.hash);
      window.scrollTo?.(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const inCampaigns =
    route === "#gm" || route === "#campaigns" || route.startsWith("#invite=");
  const activeKey = "wayfinder-active:" + user.id;
  const [v, setView] = useState<View>(),
    [dir, setDir] = useState<Directory>();
  const [page, setPage] = useState<Page>("Overview"),
    [panel, setPanel] = useState<DialogState>(),
    [plan, setPlan] = useState<Preview>();
  const [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [toast, tell] = useState(""),
    locked = useRef(false);
  function task(fn: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    wait(true);
    fail("");
    fn()
      .catch((e) => fail(e.message || "Could not reach Tallycloak."))
      .finally(() => {
        wait(false);
        locked.current = false;
      });
  }
  function close() {
    if (locked.current) return;
    if (plan) void api("cancel", { key: plan.id }).catch(() => {});
    setPlan(undefined);
    setPanel(undefined);
    fail("");
  }
  function open(
    name: Panel,
    label?: string,
    stat?: DialogState["stat"],
    origin?: string,
  ) {
    if (!locked.current) {
      fail("");
      setPanel({ name, label, stat, origin });
    }
  }
  function go(p: Page) {
    if (locked.current) return;
    close();
    setPage(p);
  }
  function save(next: View) {
    const switching = next.id !== v?.id;
    const portraitChanged = !switching && next.portrait !== v.portrait;
    if (switching && panel?.name !== "Select character") setPage("Overview");
    setView(next);
    setPanel(undefined);
    setPlan(undefined);
    localStorage.setItem(activeKey, next.id);
    if (v)
      tell(
        switching
          ? "Switched to " + next.state.build.name
          : portraitChanged
            ? next.portrait
              ? "Portrait saved"
              : "Portrait removed"
            : next.events.at(-1)!.summary,
      );
    if (
      switching ||
      portraitChanged ||
      next.state.build.name !== v.state.build.name ||
      next.state.build.role !== v.state.build.role ||
      next.state.build.level !== v.state.build.level
    )
      void api<Directory>("roster")
        .then(setDir)
        .catch(() => fail("Roster refresh failed. Reload to retry."));
  }
  function select(id: string) {
    task(async () => save(await api<View>("view?id=" + id)));
  }
  useEffect(() => {
    task(async () => {
      const [directory] = await Promise.all([
        api<Directory>("roster"),
        loadPacks(),
      ]);
      setDir(directory);
      const last = directory.roster.find(
        (r) => r.id === localStorage.getItem(activeKey),
      );
      const selected = last ?? directory.roster[0];
      if (selected) save(await api<View>("view?id=" + selected.id));
    });
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => tell(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  function reverse(direction: "undo" | "redo") {
    if (!v || !v[direction] || plan || panel) return;
    task(async () =>
      save(
        await api<View>("reverse", {
          actor: v.id,
          revision: v.revision,
          direction,
          key: crypto.randomUUID(),
        }),
      ),
    );
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        inCampaigns ||
        panel ||
        plan ||
        !v ||
        e.repeat ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable]"))
      )
        return;
      if (
        (e.metaKey || e.ctrlKey) &&
        ["z", "y"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        reverse(e.shiftKey || e.key.toLowerCase() === "y" ? "redo" : "undo");
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });
  if (!dir || (!v && dir.roster.length > 0))
    return (
      <main>
        <p>{error || "Loading your characters…"}</p>
        {error && <button onClick={() => location.reload()}>Retry</button>}
      </main>
    );
  const run = (op: Op | Op[]) => {
    if (!v) return;
    task(async () =>
      setPlan(
        await api<Preview>("preview", {
          actor: v.id,
          revision: v.revision,
          ops: Array.isArray(op) ? op : [op],
        }),
      ),
    );
  };
  const ctx = {
    v,
    dir,
    open,
    go,
    run,
    select,
    close,
    save,
    review: setPlan,
    task,
    busy,
  };
  const back = () => {
    if (plan) void api("cancel", { key: plan.id }).catch(() => {});
    setPlan(undefined);
    fail("");
  };
  const modal = (panel || plan) && (
    <Modal
      title={
        plan
          ? "Confirm changes"
          : panel?.name === "Roll check" && panel.label?.startsWith("strike/")
            ? panel.label.endsWith("/reload")
              ? "Reload weapon"
              : "Weapon attack"
            : panel!.name
      }
      error={error}
    >
      {panel && (
        <div hidden={!!plan} data-panel={panel.name} key={panel.name}>
          <Content panel={panel} />
        </div>
      )}
      {plan && <Review plan={plan} back={panel ? back : undefined} />}
    </Modal>
  );
  if (inCampaigns)
    return (
      <Context.Provider value={ctx}>
        <Campaigns key={route} route={route} error={panel ? "" : error} />
        {modal}
      </Context.Provider>
    );
  if (!v)
    return (
      <Context.Provider value={ctx}>
        <FirstCharacter error={panel ? "" : error} />
        {modal}
      </Context.Provider>
    );
  const s = v.state,
    b = s.build;
  return (
    <Context.Provider value={ctx}>
      <PrintLayer s={s} />
      <header>
        <div className="container top">
          <button className="brand" onClick={() => go("Overview")}>
            <Icon name="logo" size={34} />
            Tallycloak
          </button>
          <nav aria-label="Main">
            {pages.map((p) => (
              <button
                key={p}
                aria-current={page === p ? "page" : undefined}
                onClick={() => go(p)}
              >
                <Icon name={navIcons[p]} size={17} />
                {p}
              </button>
            ))}
          </nav>
          <div className="tools">
            {(["undo", "redo"] as const).map((d) => (
              <button
                className="tool"
                key={d}
                title={(d === "undo" ? "Undo" : "Redo") + " " + (v[d] || "")}
                aria-label={d === "undo" ? "Undo" : "Redo"}
                disabled={!v[d] || busy}
                onClick={() => reverse(d)}
              >
                <Icon name={d} />
                <span>{d === "undo" ? "Undo" : "Redo"}</span>
              </button>
            ))}
            <Action
              label="Settings"
              icon="settings"
              click={() => open("Settings")}
            />
            <button
              className="assistant"
              aria-label="Assistant"
              onClick={() => open("Assistant")}
            >
              <Icon name="magic" />
              <span>Assistant</span>
            </button>
          </div>
        </div>
      </header>
      <div className="hero">
        <div className="container heroBody">
          <div className="portrait-stack">
            <button
              className="portrait"
              onClick={() => open("Characters")}
              aria-label="Switch character"
            >
              <Portrait version={v.portrait} sample={s.sample} />
            </button>
            <Action
              className="portrait-edit"
              label="Edit portrait"
              icon="camera"
              click={() => open("Edit portrait")}
            />
          </div>
          <div className="identity">
            <div className="campaign-links">
              <button
                aria-label="Manage characters"
                className="eyebrow"
                onClick={() => open("Characters")}
              >
                <Icon name="users" size={16} />
                Characters <Icon name="down" size={14} />
              </button>
              <button
                className="eyebrow"
                onClick={() => {
                  location.hash = "campaigns";
                }}
              >
                <Icon name="compass" size={16} /> Campaigns
              </button>
            </div>
            <h1>
              <button onClick={() => open("Characters")}>{b.name}</button>
            </h1>
            <div className="meta">
              <button
                title="View build and advancement"
                className="level link"
                onClick={() => go("Build")}
              >
                Level {b.level} <Icon name="right" size={14} />
              </button>
              <i />
              {b.ancestry}
              <i />
              {b.role}
              {s.progress?.origin?.dual && " / " + s.progress.origin.dual.role}
              <button
                className="alignment-tag"
                title={
                  s.profile?.alignment ? "Edit alignment" : "Set alignment"
                }
                onClick={() => open("Character details")}
              >
                <span>{s.profile?.alignment || "Set alignment"}</span>
              </button>
              <button
                className="alignment-tag"
                onClick={() => open("Character details", "Backstory")}
              >
                Backstory
              </button>
              {s.sample && <span className="sample">Sample</span>}
            </div>
          </div>
          <button className="clock" onClick={() => open("Time & recovery")}>
            <Icon
              name={
                s.time % 86400 < 64800 && s.time % 86400 >= 21600
                  ? "sun"
                  : "clock"
              }
              size={24}
            />
            <div>
              <strong>{timeText(s.time)}</strong>
              <small>
                {s.mode}
                {s.turn && " · Round " + roundNumber(s.turn)}
              </small>
            </div>
            <Icon name="down" size={16} />
          </button>
        </div>
      </div>
      <main className="container">
        {error && !panel && !plan && (
          <div className="error" role="alert">
            {error} <button onClick={() => select(v.id)}>Refresh</button>
          </div>
        )}
        {page === "Companions" ? (
          <Companions />
        ) : page === "Inventory" ? (
          <Inventory key={v.id} />
        ) : page === "Build" ? (
          <BuildPage key={v.id} />
        ) : page === "Overview" ? (
          <Dashboard key={v.id} />
        ) : (
          <Collection key={page} page={page} />
        )}
        <div className="end">
          <Icon name="check" size={15} />
          {busy ? "Working…" : "Saved to your account"} · {b.edition}
        </div>
      </main>
      {modal}
      <div role="status" className={toast ? "toast" : ""}>
        {toast}
      </div>
    </Context.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <AccountGate>
    {location.hash.startsWith("#display=") ? (
      <Projector id={location.hash.slice(9)} />
    ) : (
      <App />
    )}
  </AccountGate>,
);
