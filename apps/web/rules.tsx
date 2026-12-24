import { useState } from "react";
import type { RulesAnswer, RulesQuery } from "../../packages/ai/rules.ts";
import { api, useRoster } from "./shared.tsx";
import "./rules.css";

export function AskRules() {
  const { dir } = useRoster();
  const [question, write] = useState("");
  const [edition, choose] = useState<RulesQuery["edition"]>("current");
  const [generate, enable] = useState(false);
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [reply, show] = useState<RulesAnswer>();
  return (
    <details className="rules">
      <summary>Ask about rules</summary>
      <form
        onChange={() => {
          show(undefined);
          fail("");
        }}
        onSubmit={async (e) => {
          e.preventDefault();
          wait(true);
          fail("");
          show(undefined);
          try {
            show(
              await api<RulesAnswer>("rules", { question, edition, generate }),
            );
          } catch (e) {
            fail((e as Error).message);
          } finally {
            wait(false);
          }
        }}
      >
        <label>
          Rules question
          <input
            required
            disabled={busy}
            value={question}
            maxLength={400}
            placeholder="Who wins an initiative tie?"
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <div className="wrap">
          <label>
            Rules edition
            <select
              value={edition}
              disabled={busy}
              onChange={(e) => choose(e.target.value as RulesQuery["edition"])}
            >
              <option value="current">Remaster + supplements</option>
              <option value="legacy">Legacy only</option>
              <option value="all">All editions</option>
            </select>
          </label>
          <button disabled={busy || !question.trim()} className="primary">
            {busy ? "Looking up…" : "Find rule"}
          </button>
        </div>
        {dir.model && (
          <label>
            <input
              type="checkbox"
              disabled={busy}
              checked={generate}
              onChange={(e) => enable(e.target.checked)}
            />{" "}
            Send only the question and matching passages to local {dir.model}{" "}
            for a summary
          </label>
        )}
      </form>
      {error && <p role="alert">{error}</p>}
      {reply && (
        <>
          <div role="status">
            {reply.mode === "fallback" && (
              <small>
                Couldn’t verify the local summary’s citations. Showing the
                closest source.
              </small>
            )}
            {reply.mode === "generated" && (
              <small>
                Local model summary · Check the sources before ruling.
              </small>
            )}
            {reply.mode === "reference" && (
              <small>Closest match · {reply.refs[0].kind}</small>
            )}
            <p className="lines">{reply.answer}</p>
          </div>
          {reply.refs.map((r, i) => (
            <div className="rule-source" key={i}>
              <a href={r.url} target="_blank" rel="noreferrer">
                [{i + 1}] {r.title}
              </a>
              <small>
                {r.edition} · {r.page} · {r.kind}
              </small>
              {(i > 0 || reply.mode === "generated") && (
                <details>
                  <summary>Read excerpt</summary>
                  <p className="lines">{r.detail}</p>
                </details>
              )}
            </div>
          ))}
          <small>
            Available library · {reply.catalog.toLocaleString()} catalog entries
            · {reply.passages.toLocaleString()} imported passages. Coverage
            varies by book.
          </small>
        </>
      )}
    </details>
  );
}
