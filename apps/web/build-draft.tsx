import { useEffect, useRef, useState, type ReactNode } from "react";
import type {
  BuildDraft,
  DraftRecord,
} from "../../packages/domain/build-draft.ts";
import { useAccount } from "./accounts.tsx";
import { api, currentPlayer, useRoster } from "./shared.tsx";

// A quick close and reopen should wait for the last in-flight save.
const writing = new Map<string, Promise<string>>();

export function DraftGate({
  start,
  children,
}: {
  start: number;
  children: (saved: DraftRecord) => ReactNode;
}) {
  const { task, busy } = useRoster();
  const { user } = useAccount();
  const [saved, load] = useState<DraftRecord>();
  const [resume, proceed] = useState(false);
  const [error, fail] = useState("");
  const [retry, retryLoad] = useState(0);
  useEffect(() => {
    let active = true;
    fail("");
    async function read() {
      await writing.get(user.id)?.catch(() => {});
      if (!active) return;
      const record = await api<DraftRecord>("build-draft", { action: "read" });
      if (active) load(record);
    }
    void read().catch((e) => {
      if (active) fail(e.message);
    });
    return () => {
      active = false;
    };
  }, [user.id, retry]);
  if (!saved)
    return (
      <div className="summaryplan">
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={() => retryLoad(retry + 1)}>Retry</button>
          </>
        ) : (
          "Checking for a saved draft…"
        )}
      </div>
    );
  const { draft, revision } = saved;
  if (!draft || resume) return children(saved);
  return (
    <div className="summaryplan">
      <h2>Unfinished character</h2>
      <p>
        {draft.origin.name.trim() || "Unnamed hero"} · Level {draft.target}{" "}
        {draft.origin.role}
      </p>
      <small>
        Saved to your account. Your roster stays unchanged until you confirm
        creation.
        {start !== 1 &&
          start !== draft.target &&
          " This campaign starts at level " +
            start +
            ". Check the starting level after resuming."}
      </small>
      <footer className="planfoot">
        <button
          disabled={busy}
          onClick={() =>
            task(async () => {
              const next = await api<{ revision: string }>("build-draft", {
                action: "discard",
                previous: revision,
              });
              load({ revision: next.revision, draft: null });
            })
          }
        >
          Discard draft
        </button>
        <button
          className="primary"
          disabled={busy}
          onClick={() => proceed(true)}
        >
          Resume draft
        </button>
      </footer>
    </div>
  );
}

export function useBuildDraft(
  data: BuildDraft | undefined,
  saved?: DraftRecord,
) {
  const { user } = useAccount();
  const { busy, close } = useRoster();
  const [writer] = useState(() => crypto.randomUUID());
  const [invite, pending] = useState(location.hash.startsWith("#invite="));
  const [message, status] = useState(
    saved?.draft ? "Draft saved" : "Draft autosaves to your account",
  );
  const [error, fail] = useState("");
  const value = JSON.stringify(data);
  const initial = useRef(
    data?.target === 1 || saved?.draft ? value : undefined,
  );
  const last = useRef<{ value: string; result: Promise<string> }>();
  const sequence = useRef(0);
  const latest = useRef(value);
  const previous = saved?.revision ?? null;
  const finished = useRef(false);
  function flush(text = value) {
    if (!text || currentPlayer() !== user.id)
      return Promise.reject(Error("Sign in again."));
    if (last.current?.value === text) return last.current.result;
    const n = ++sequence.current;
    status("Saving draft…");
    fail("");
    const result = api<{ revision: string }>(
      "build-draft",
      {
        action: "save",
        previous,
        writer,
        sequence: n,
        draft: JSON.parse(text),
      },
      { keepalive: true },
    ).then(({ revision }) => {
      if (n === sequence.current) status("Draft saved");
      return revision;
    });
    last.current = { value: text, result };
    writing.set(user.id, result);
    void result
      .catch((e) => {
        if (n === sequence.current) {
          last.current = undefined;
          fail("Draft not saved. " + e.message);
        }
      })
      .finally(() => {
        if (writing.get(user.id) === result) writing.delete(user.id);
      });
    return result;
  }
  useEffect(() => {
    latest.current = value;
    if (!value) return;
    if (!sequence.current && value === initial.current) {
      status(saved?.draft ? "Draft saved" : "Draft autosaves to your account");
      return;
    }
    if (value === last.current?.value) {
      if (!writing.has(user.id)) status("Draft saved");
      return;
    }
    status("Saving draft…");
    const timer = setTimeout(() => {
      if (!finished.current && currentPlayer() === user.id) void flush();
    }, 180);
    return () => clearTimeout(timer);
  }, [value]);
  useEffect(() => {
    if (!data) return;
    const save = () => {
      if (
        !finished.current &&
        currentPlayer() === user.id &&
        (sequence.current || latest.current !== initial.current)
      )
        void flush(latest.current);
    };
    const changed = () => pending(location.hash.startsWith("#invite="));
    window.addEventListener("pagehide", save);
    window.addEventListener("hashchange", changed);
    return () => {
      window.removeEventListener("pagehide", save);
      window.removeEventListener("hashchange", changed);
      save();
    };
  }, []);
  const notice = data && (
    <div className="draft-notice">
      {error ? (
        <small role="alert">
          {error}{" "}
          <button className="link" onClick={() => void flush()}>
            Retry save
          </button>
        </small>
      ) : (
        <small>{message}</small>
      )}
      {invite && (
        <button
          className="link"
          disabled={busy}
          onClick={() => void flush().then(close, () => {})}
        >
          Save &amp; open invitation
        </button>
      )}
    </div>
  );
  // The build transaction retired this draft. Ignore cleanup from an older
  // render, including a pagehide while the new sheet is opening.
  return {
    flush,
    notice,
    finish: () => {
      finished.current = true;
    },
  };
}
