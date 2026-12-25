import type { MapInstance } from "../../packages/domain/maps.ts";
import { locationLineup } from "../../packages/domain/location-combat.ts";
import { useEffect, useState } from "react";
import type { CampaignList } from "../api/campaigns.ts";
import type { GmSession } from "../api/gm-session.ts";
import {
  encounterBytes,
  maxEncounterBytes,
  type GmState,
} from "../../packages/domain/gm-session.ts";
import {
  beginEncounter,
  mergeThreat,
  prepare,
  updateLibrary,
  removeNpc,
} from "../../packages/domain/encounter-plan.ts";
import { describeThreat } from "../../packages/domain/encounters.ts";
import { api, useRoster } from "./shared.tsx";
import { PartyPanel, OppositionPanel } from "./encounter-plan.tsx";
import { EncounterMap } from "./encounter-map.tsx";
import { EncounterBook } from "./encounter-book.tsx";
import { CombatStaging } from "./combat-staging.tsx";
import { EncounterRoster } from "./encounter-roster.tsx";
import { GmGroups } from "./gm-groups.tsx";
import { GmInbox } from "./table.tsx";
import { Publish } from "./participation.tsx";
import { BattlePanel } from "./battle.tsx";
import { AftermathPanel } from "./aftermath.tsx";
import { GmChallenges } from "./gm-challenges.tsx";
import { NpcLibrary } from "./npcs.tsx";
import { GmRuling, RulingContext } from "./gm-ruling.tsx";
import "./gm-console.css";

type Campaign = CampaignList["managed"][number];
const tabs = [
  "Encounter list",
  "Party",
  "NPCs",
  "Groups",
  "Deployment",
  "Challenges",
  "Combat",
  "Table",
  "History",
] as const;
type Tab = (typeof tabs)[number];

function useCombatLocation(
  id: string,
  session: GmSession | undefined,
  tab: Tab,
) {
  const [generation, refresh] = useState(0);
  const [result, set] = useState<{
    key: string;
    location?: MapInstance;
    error?: string;
  }>();
  const state = session?.state;
  const pinned = state?.battleSource?.instance;
  const attach = state?.battle ? pinned : state?.mapSetupId;
  const plan = state?.activeEncounter;
  const key = JSON.stringify([
    id,
    plan,
    attach,
    session?.revision,
    generation,
    tab,
  ]);
  const needed =
    !(state?.battle && tab === "Combat") &&
    !!attach &&
    !!plan &&
    ["Deployment", "Encounter list", "Combat"].includes(tab);
  useEffect(() => {
    if (!needed) return;
    let live = true;
    async function read() {
      const instance =
        pinned ??
        (
          await api<{ instance: string }>("maps", {
            id,
            action: "readSetup",
            plan,
          })
        ).instance;
      const location = await api<MapInstance>("maps", {
        id,
        action: "inspectInstance",
        instance,
      });
      if (live)
        set({
          key,
          location:
            pinned ||
            location.occurrences.some(
              (o) => o.status === "active" && o.plan === plan,
            )
              ? location
              : undefined,
        });
    }
    void read().catch((e) => {
      if (live) set({ key, error: e.message });
    });
    return () => {
      live = false;
    };
  }, [key, id, plan, pinned, needed]);
  const current = needed && result?.key === key ? result : undefined;
  return {
    location: current?.location,
    error: current?.error,
    pending: needed && !current,
    reload: () => refresh((n) => n + 1),
  };
}
export function GmConsole({ campaign }: { campaign: Campaign }) {
  const { busy, task } = useRoster();
  const [session, update] = useState<GmSession>();
  const [ruling, open] = useState<"Story" | "Challenge" | "Encounter">();
  const [challenge, selectChallenge] = useState("");
  const [tab, choose] = useState<Tab>("Encounter list");
  const [error, fail] = useState("");
  const [attempt, reload] = useState(0);
  const [include, toggle] = useState(true);
  const [reset, remount] = useState(0);
  const id = campaign.id;
  const source = useCombatLocation(id, session, tab);
  useEffect(() => {
    let live = true;
    fail("");
    api<GmSession>("gm-session", { action: "read", id })
      .then((data) => {
        if (!live) return;
        update(data);
        choose(data.state.battle ? "Combat" : "Encounter list");
      })
      .catch((e) => {
        if (live) fail(e.message);
      });
    return () => {
      live = false;
    };
  }, [id, attempt]);
  const [partyRefresh, refreshParty] = useState(0);
  useEffect(() => {
    if (tab !== "Party" || busy) return;
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const latest = await api<GmSession>("gm-session", {
          action: "read",
          id,
        });
        if (current)
          update(
            (previous) => previous && { ...previous, party: latest.party },
          );
      } catch (e) {
        if (current) fail((e as Error).message);
      } finally {
        if (current) timer = setTimeout(poll, 4000);
      }
    }
    void poll();
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [id, tab, busy, partyRefresh]);
  const refresh = () => {
    update(undefined);
    reload(attempt + 1);
  };
  if (!session)
    return (
      <div className="wrap">
        {error ? (
          <>
            <span role="alert">{error}</span>
            <button onClick={refresh}>Retry</button>
          </>
        ) : (
          <p>Loading encounter…</p>
        )}
      </div>
    );
  const { state, revision, undo } = session;
  const { battle } = state;
  const request = (change: object, next?: Tab) =>
    task(async () => {
      fail("");
      try {
        const saved = await api<GmSession>("gm-session", {
          id,
          revision,
          ...change,
        });
        update(saved);
        open(undefined);
        if (next) choose(next);
        if (!saved.state.battle && tab === "Combat") choose("Deployment");
        if ("action" in change && change.action === "undo") remount(reset + 1);
      } catch (e) {
        fail((e as Error).message);
        source.reload();
        if (
          "action" in change &&
          change.action === "importStats" &&
          "seat" in change
        )
          update({
            ...session,
            party: session.party.map((p) =>
              p.id === change.seat ? { ...p, stats: undefined } : p,
            ),
          });
      }
    });
  const save = (state: GmState, reason: string, next?: Tab) =>
    request({ action: "save", reason, state }, next);
  const players = session.party;
  const plan = prepare(state, players, campaign.level);
  const props = { plan, state, save };
  const location = source.location;
  const lineup =
    location && locationLineup(state, location, players, campaign.level);
  const local = location || source.pending || source.error;
  const stage = location
    ? (selected: string[]) =>
        request(
          {
            action: "stageLocation",
            instance: location.id,
            instanceRevision: location.revision,
            selected,
          },
          "Combat",
        )
    : undefined;
  const { last } = plan;
  const merged = mergeThreat(state, plan);
  const overlap = merged ?? last;
  const danger =
    overlap.worst === undefined || overlap.worst >= overlap.limits.Severe;
  const canStart =
    plan.deployable.length > 0 ||
    plan.opposition.some((o) => !o.slot.awaitingSignal);
  let deployment: GmState | undefined;
  let problem = "";
  if (
    tab === "Deployment" &&
    !local &&
    canStart &&
    !battle?.pending &&
    !battle?.paused
  ) {
    try {
      deployment = beginEncounter(state, plan);
    } catch (e) {
      problem = (e as Error).message;
    }
  }
  const additions =
    battle &&
    deployment?.battle?.fighters.filter(
      (f) => !battle.fighters.some((old) => old.id === f.id),
    );
  const bytes = encounterBytes(deployment ?? state);
  const full = bytes > maxEncounterBytes;
  const begin = () =>
    deployment &&
    save(
      deployment,
      battle ? "Update reinforcements" : "Start initiative",
      "Combat",
    );
  const commands = (
    <div className="wrap gm-actions">
      <small className="grow">
        {busy ? "Saving…" : "Saved · revision " + revision}
      </small>
      <button
        type="button"
        className="gm-call"
        disabled={busy}
        onClick={() => {
          fail("");
          open(
            tab === "Challenges" && state.challenges.length
              ? "Challenge"
              : battle
                ? "Encounter"
                : "Story",
          );
        }}
      >
        GM ruling
      </button>
      <button disabled={busy} onClick={refresh}>
        Reload encounter
      </button>
      <button
        disabled={busy || !undo}
        title={undo ?? undefined}
        onClick={() => request({ action: "undo" })}
      >
        Undo{undo && " · " + undo}
      </button>
    </div>
  );
  return (
    <RulingContext.Provider value={open}>
      <div className="gm-console">
        {ruling && (
          <GmRuling
            initial={ruling}
            selected={challenge}
            state={state}
            busy={busy}
            close={() => open(undefined)}
            save={save}
            problem={error}
          />
        )}
        {tab !== "Encounter list" && state.scene.name && (
          <h2>{state.scene.name}</h2>
        )}
        <div className="wrap gm-tabs" role="group" aria-label="GM tools">
          {tabs.map((t) => (
            <button key={t} onClick={() => choose(t)} aria-pressed={tab === t}>
              {t}
              {t === "Combat" && battle
                ? battle.phase === "initiative"
                  ? " · Initiative"
                  : " · R" + battle.round
                : ""}
            </button>
          ))}
        </div>
        {tab !== "Encounter list" && commands}
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <fieldset className="gm-panel" disabled={busy} key={reset}>
          {tab === "Encounter list" && (
            <>
              <EncounterBook key={revision} {...props} />
              {state.activeEncounter && (
                <EncounterMap
                  key={"map-" + state.activeEncounter}
                  id={id}
                  session={session}
                  onSaved={update}
                  onTransition={source.reload}
                />
              )}
              <EncounterRoster
                key={state.activeEncounter}
                {...props}
                openNpcs={() => choose("NPCs")}
                openGroups={() => choose("Groups")}
              />
            </>
          )}
          {source.error && (
            <p role="alert">
              {source.error}{" "}
              <button onClick={source.reload}>Reload location</button>
            </p>
          )}
          {(tab === "Encounter list" ||
            (tab === "Combat" && !battle) ||
            (tab === "Deployment" && local)) &&
            (source.pending ? (
              <p>Checking location…</p>
            ) : (
              !source.error && (
                <CombatStaging
                  state={lineup?.state ?? state}
                  plan={lineup?.plan ?? plan}
                  players={lineup?.players ?? players}
                  location={location?.name}
                  stage={stage}
                  reinforcing={tab === "Deployment" && !!battle}
                  startingLevel={campaign.level}
                  save={(next, reason) => save(next, reason, "Combat")}
                  openCombat={() => choose("Combat")}
                />
              )
            ))}
          {tab !== "Combat" &&
            tab !== "History" &&
            tab !== "Table" &&
            tab !== "Challenges" && (
              <div className="gm-overview wrap">
                <div className="grow">
                  <small>
                    Plan · {plan.party.length} PC
                    {plan.party.length !== 1 ? "s" : ""} · Party level{" "}
                    {plan.level} · {plan.foes.length} opponent
                    {plan.foes.length !== 1 && "s"}
                  </small>
                  <b>
                    {last.expected === undefined
                      ? "Review levels"
                      : last.expected +
                        " XP · " +
                        describeThreat(last.expected, last.limits)}
                  </b>
                  {last.worst !== last.expected && (
                    <small>With reserves · {last.worst ?? "unknown"} XP</small>
                  )}
                </div>
                {!!additions?.length && (
                  <div className="grow">
                    <b>Joining combat</b>
                    <p>{additions.map((f) => f.name).join(" · ")}</p>
                    <small>
                      Exclude anyone staying out in Party or Deployment before
                      confirming.
                    </small>
                  </div>
                )}
                {tab !== "Deployment" ? (
                  <button onClick={() => choose("Deployment")}>
                    Review encounter
                  </button>
                ) : local ? null : (
                  <button
                    className="primary"
                    disabled={!deployment || full}
                    onClick={begin}
                  >
                    {battle ? "Confirm reinforcements" : "Set initiative"}
                  </button>
                )}
              </div>
            )}
          {problem && <p role="alert">{problem}</p>}
          {bytes > maxEncounterBytes * 0.8 && (
            <p role={full ? "alert" : "status"}>
              {deployment ? "Estimated deployment" : "Encounter"} ·{" "}
              {(bytes / 1048576).toFixed(2)} of 3 MiB before seat information.{" "}
              {full
                ? "Reduce the deployment or remove unused cards before starting."
                : "Leave space for rolls and encounter history."}
            </p>
          )}
          {tab === "Groups" && (
            <GmGroups
              state={state}
              players={players}
              startingLevel={campaign.level}
              save={save}
              review={(next) => save(next, "Apply engagement", "Deployment")}
            />
          )}
          {tab === "Table" && <Publish id={id} {...props} />}
          {(tab === "Table" ||
            ((tab === "Combat" || tab === "History") &&
              session.party.length > 0)) && (
            <GmInbox
              decisionsOnly={tab !== "Table"}
              session={session}
              id={id}
              acceptRoll={(message) => request({ action: "accept", message })}
            />
          )}
          {tab === "Combat" && battle && (
            <>
              <button
                disabled={!!battle.pending || battle.paused}
                onClick={() => choose("History")}
              >
                Review outcome
              </button>
              <BattlePanel
                {...props}
                players={players}
                refreshStats={() => request({ action: "read" })}
                importStats={(seat, values) =>
                  request({ action: "importStats", seat, values })
                }
              />
            </>
          )}
          {tab === "History" && <AftermathPanel state={state} save={save} />}
          {tab === "Challenges" && (
            <GmChallenges
              {...props}
              selected={challenge}
              select={selectChallenge}
            />
          )}
          {tab === "Party" && (
            <>
              <div className="wrap">
                <small>
                  Saved characters update every 4 seconds. Choose who attends
                  this encounter below.
                </small>
                <button
                  disabled={busy}
                  onClick={() => refreshParty((n) => n + 1)}
                >
                  Refresh party
                </button>
              </div>
              <PartyPanel {...props} />
            </>
          )}
          {tab === "NPCs" && (
            <>
              <label className="row">
                <input
                  type="checkbox"
                  checked={include}
                  onChange={(e) => toggle(e.target.checked)}
                />
                Include new NPCs in this encounter
              </label>
              <NpcLibrary
                npcs={state.npcs}
                templates={state.templates}
                partyLevel={plan.level}
                suggestedLevel={plan.suggestedLevel}
                remove={(card, template) => {
                  try {
                    save(
                      template
                        ? {
                            ...state,
                            templates: state.templates.filter(
                              (t) => t.id !== card.id,
                            ),
                          }
                        : removeNpc(state, card.id),
                      "Remove " + card.name,
                    );
                  } catch (e) {
                    fail((e as Error).message);
                    source.reload();
                  }
                }}
                save={(npcs, templates) =>
                  save(
                    updateLibrary(state, npcs, templates, include),
                    "Update NPC library",
                  )
                }
              />
            </>
          )}
          {tab === "Deployment" && (
            <>
              {merged && (
                <p>
                  Combined opposition · {merged.expected ?? "unknown"} XP
                  expected · {merged.worst ?? "unknown"} XP including reserves
                </p>
              )}
              {danger && canStart && (
                <div className="notice">
                  Review the overlap before combining forces. This could be
                  Severe or worse, or beyond the XP table.
                </div>
              )}
              {battle && (
                <p>
                  Confirming keeps current turns and replaces pending arrivals
                  with this plan. Resume and finish any interrupt before
                  merging.
                </p>
              )}
              <OppositionPanel {...props} />
            </>
          )}
        </fieldset>
        {tab === "Encounter list" && commands}
      </div>
    </RulingContext.Provider>
  );
}
