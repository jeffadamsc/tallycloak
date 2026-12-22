import { useAccount } from "./accounts.tsx";
import { useState } from "react";
import { api, useApp } from "./shared.tsx";
import { activatePacks, type Installed } from "../../packages/content/packs.ts";

let active: Installed[] = [];
export async function loadPacks() {
  const next = await api<Installed[]>("packs");
  if (next.length || active.length) activatePacks(next);
  active = next;
}
const example = {
  format: "wayfinder-1",
  title: "Table additions",
  revision: "1",
  source: "My home campaign",
  rights: "original",
  entries: [
    {
      kind: "Spell",
      name: "Glimmer Thread",
      traditions: ["Arcane"],
      rank: 1,
      description: "Mark the end of a rope.",
    },
    {
      kind: "Equipment",
      name: "Tin trail markers",
      category: "Tools",
      level: 0,
      bulk: 1,
      price: 5,
      pack: 10,
    },
    {
      kind: "Class feat",
      role: "Ranger",
      name: "Trail Signals",
      level: 2,
      description: "Check this benefit with the GM.",
    },
    {
      kind: "Rule",
      name: "Trail markers",
      description: "The party leaves markers on the return path.",
    },
  ],
};
type Preview = Pick<Installed, "digest" | "data">;
export function Packs() {
  const { user } = useAccount();
  const { task, busy, open } = useApp();
  const [raw, setRaw] = useState(""),
    [review, setReview] = useState<Preview>(),
    [toggle, setToggle] = useState<boolean>();
  const [ack, agree] = useState(false);
  function show(r: Preview, enabled?: boolean) {
    agree(false);
    setReview(r);
    setToggle(enabled);
  }
  async function commit(p: Preview) {
    await api(toggle === undefined ? "install-pack" : "toggle-pack", {
      ...p,
      enabled: toggle,
      confirm: true,
    });
    await loadPacks();
  }
  const preview = () =>
    task(async () =>
      show(await api<Preview>("review-pack", { data: JSON.parse(raw) })),
    );
  return review ? (
    <>
      <h3>
        {review.data.title} · {review.data.revision}
      </h3>
      <small>
        {review.data.source} · {review.data.rights}
      </small>
      <small className="digest">SHA-256 {review.digest}</small>
      <details>
        <summary>
          {review.data.entries.length} records · Review contents
        </summary>
        {review.data.entries.map((e) => (
          <p key={e.name}>
            {e.kind} · <b>{e.name}</b> {e.description}
          </p>
        ))}
      </details>
      <p>
        {toggle === false
          ? "This hides these options for all local characters. Enable this pack again before revising a build that uses it."
          : "These options will be available to all local characters. Review custom prerequisites and effects at your table."}{" "}
        Refresh other open windows after changes.
      </p>
      {toggle === undefined && (
        <label className="row">
          <input
            type="checkbox"
            checked={ack}
            onChange={(e) => agree(e.target.checked)}
          />
          I created this content or have permission to use it locally.
        </label>
      )}
      <footer className="planfoot">
        <button onClick={() => setReview(undefined)}>Back</button>
        <button
          className="primary"
          disabled={busy || (toggle === undefined && !ack)}
          onClick={() =>
            task(async () => {
              await commit(review);
              setReview(undefined);
              setRaw("");
            })
          }
        >
          {toggle === false ? "Confirm disable" : "Confirm enable"}
        </button>
      </footer>
    </>
  ) : (
    <>
      <p>
        {user.managePacks
          ? "Content packs are shared by all players. Add original or authorized Tallycloak JSON and back it up separately from your characters."
          : "Content packs are shared by all players. Only the pack manager can install, enable or disable them."}
      </p>
      {active.map((p) => (
        <div className="choicepair" key={p.digest}>
          <div>
            <b>
              {p.data.title} · {p.data.revision}
            </b>
            <small>
              {p.data.entries.length} records ·{" "}
              {p.enabled ? "Enabled" : "Disabled"}
            </small>
          </div>
          <button
            onClick={() => {
              const a = document.createElement("a");
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(p.data, null, 2)], {
                  type: "application/json",
                }),
              );
              a.href = url;
              a.download =
                p.data.title.replace(/[^a-z0-9-]+/gi, "-") +
                "-" +
                p.digest.slice(0, 8) +
                ".json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Export
          </button>
          {user.managePacks && (
            <button onClick={() => show(p, !p.enabled)}>
              {p.enabled ? "Disable" : "Enable"}
            </button>
          )}
        </div>
      ))}
      {user.managePacks && (
        <>
          <label>
            Content file
            <input
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file)
                  task(async () => {
                    if (file.size > 3000000)
                      throw new Error("Choose a file under 3 MB.");
                    setRaw(await file.text());
                  });
              }}
            />
          </label>
          <label>
            Pack JSON
            <textarea
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              rows={8}
              placeholder="Paste your content here"
            />
          </label>
          <div className="wrap">
            <button
              className="link"
              disabled={!!raw}
              onClick={() => setRaw(JSON.stringify(example, null, 2))}
            >
              Load example
            </button>
            <button className="link" onClick={() => open("Settings")}>
              Settings
            </button>
            <button
              className="primary"
              disabled={!raw.trim() || busy}
              onClick={preview}
            >
              Review pack
            </button>
          </div>
        </>
      )}
    </>
  );
}
