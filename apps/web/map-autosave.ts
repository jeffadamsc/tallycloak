import { useEffect, useState } from "react";
import type { MapDraft } from "../api/maps.ts";
import type { MapPlan } from "../../packages/domain/maps.ts";
import { api } from "./shared.tsx";

export type EditorDraft = MapDraft & { resume?: boolean; prior?: MapPlan };
type Backup = EditorDraft & { map: string; plan: MapPlan };
type Status = {
  label: string;
  closing?: boolean;
  error?: string;
  conflict?: boolean;
};

const prefix = (player: string, campaign: string) =>
  "tallycloak-map:" + player + ":" + campaign + ":";

// Keep unconfirmed edits only in this tab, scoped to the signed-in GM and
// campaign. The library is still usable if browser storage is unavailable.
export function mapBackups(player: string, campaign: string) {
  const keys = prefix(player, campaign);
  const drafts: Backup[] = [];
  try {
    for (const key of Object.keys(sessionStorage)) {
      if (!key.startsWith(keys)) continue;
      const draft: Backup = JSON.parse(sessionStorage.getItem(key)!);
      if (draft?.plan && keys + draft.map === key)
        drafts.push({ ...draft, resume: true });
    }
  } catch {
    // A blocked or full storage area must never prevent server saves.
  }
  return drafts;
}

// Preserve both versions of an interrupted write before the editor can
// replace the tab's original backup. The normal revision check still applies.
export async function recoverBackup(id: string, source: Backup) {
  const recover = (plan: MapPlan) =>
    plan.tokens.length
      ? api<MapPlan>("maps", {
          id,
          map: source.map,
          revision: source.revision,
          action: "recoverDraft",
          plan,
        })
      : plan;
  return {
    ...source,
    prior: source.prior && (await recover(source.prior)),
    plan: await recover(source.plan),
  };
}

// A single writer owns the revision for the lifetime of an editor. Drafts
// are immutable, so a late response can only acknowledge its own snapshot.
function mapWriter(
  player: string,
  id: string,
  source: EditorDraft,
  report: (status: Status) => void,
  close: () => void,
) {
  let map = source.map ?? crypto.randomUUID();
  let revision = source.revision;
  let pending = source.resume ? source.plan : undefined;
  let prior = source.prior;
  let writing = false;
  let closing = false;
  let mounted = false;
  let timer: number | undefined;
  let retry = 1000;
  let stored: string | undefined;
  const key = () => prefix(player, id) + map;

  function backup() {
    try {
      // An old editor may finish a save after the user has reopened the map.
      if (!mounted && stored && sessionStorage.getItem(key()) !== stored)
        return false;
      if (!pending) {
        sessionStorage.removeItem(key());
        stored = undefined;
        return true;
      }
      const snapshot = JSON.stringify({
        map,
        revision,
        plan: pending,
        prior: prior !== pending ? prior : undefined,
      });
      sessionStorage.setItem(key(), snapshot);
      stored = snapshot;
    } catch {
      stored = undefined;
    }
    return true;
  }

  function schedule(delay: number) {
    window.clearTimeout(timer);
    timer = window.setTimeout(flush, delay);
  }

  async function flush() {
    window.clearTimeout(timer);
    timer = undefined;
    if (writing || !pending) return;
    writing = true;
    if (mounted) report({ label: "Saving…", closing });
    // On a lost response retry exactly the same request before advancing
    // to the most recent changes, even if the user kept drawing.
    const plan = prior ?? pending;
    prior = plan;
    try {
      const saved = await api<MapDraft>(
        "maps",
        {
          id,
          action: "autosave",
          map,
          revision,
          plan,
        },
        {
          signal: AbortSignal.timeout(15000),
          keepalive: true,
        },
      );
      revision = saved.revision;
    } catch (error) {
      writing = closing = false;
      const { status, message } = error as Error & { status?: number };
      const transient =
        !status || status >= 500 || status === 429 || status === 408;
      if (!transient) prior = undefined;
      backup();
      if (!mounted) return;
      if (!transient && pending !== plan) {
        void flush();
        return;
      }
      const explanation = transient
        ? "Could not save the map. Retrying automatically."
        : message;
      report({
        label: "Not saved",
        error: stored
          ? explanation
          : explanation + " Keep this tab open until the map saves.",
        conflict: status === 409,
      });
      if (transient) {
        schedule(retry);
        retry = Math.min(30000, retry * 2);
      }
      return;
    }
    retry = 1000;
    writing = false;
    prior = undefined;
    if (pending === plan) pending = undefined;
    // Leaving for another campaign screen must drain edits queued while
    // the first write was in flight. Stop if a new editor took ownership.
    if (!backup()) return;
    if (pending) void flush();
    else if (mounted) {
      if (closing) close();
      else report({ label: "Autosaved" });
    }
  }

  function change(plan: MapPlan) {
    pending = plan;
    backup();
    if (writing) return;
    report({ label: "Saving…" });
    // Bound the wait from the first edit, even during continuous drawing.
    if (timer === undefined) schedule(650);
  }

  function finish(plan: MapPlan) {
    if (!pending && revision) return close();
    if (!pending) change(plan);
    closing = true;
    report({ label: "Saving…", closing });
    void flush();
  }

  function copy() {
    if (writing || !pending) return;
    const old = key();
    map = crypto.randomUUID();
    revision = 0;
    prior = undefined;
    backup();
    if (stored) sessionStorage.removeItem(old);
    void flush();
  }

  function mount() {
    mounted = true;
    const hidden = () => {
      if (document.hidden) void flush();
    };
    const warn = (event: BeforeUnloadEvent) => {
      if (!pending) return;
      event.preventDefault();
      event.returnValue = true;
    };
    const online = () => void flush();
    window.addEventListener("beforeunload", warn);
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", hidden);
    if (pending) {
      backup();
      void flush();
    }
    return () => {
      mounted = false;
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", hidden);
      void flush();
    };
  }
  return { change, finish, copy, flush, mount };
}

export function useMapAutosave(
  player: string,
  id: string,
  source: EditorDraft,
  close: () => void,
) {
  const [status, report] = useState<Status>({ label: "" });
  const [writer] = useState(() => mapWriter(player, id, source, report, close));
  useEffect(writer.mount, [writer]);
  return { ...writer, status };
}
